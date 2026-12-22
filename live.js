/* Живой перевод без кнопок: Gemini Live Translate (gemini-4-live-translate) по WebSocket.
   Открыты два канала с одним и тем же звуком: один переводит всё на русский, второй — на язык собеседника.
   Канал молчит, если речь уже на его языке, поэтому кто говорит, определяется само.
   Готовый перевод звучит, как только человек замолчал; пока телефон говорит, микрофон не слушает —
   иначе он переводил бы сам себя. */
const LIVE = (() => {
  const URL_ = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
  const MODEL = "models/gemini-4-live-translate";
  const QUIET = 550, HOLD = 20000, IDLE = 5 * 60000, RETRIES = 3;
  const WORKLET = `registerProcessor("mic", class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Int16Array(1600); this.n = 0; }
    process(i) { const c = i[0][0]; if (c) for (let k = 0; k < c.length; k++) {
      this.b[this.n++] = Math.max(-1, Math.min(1, c[k])) * 32767;
      if (this.n === 1600) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } });`;
  /* Проигрыватель в звуковом потоке: куски из сети склеиваются в непрерывную речь, занятый экран звук не рвёт.
     Сначала копится небольшой запас. Если сеть всё же не успела, запас растёт, чтобы следующий раз не заикаться. */
  const PLAYER = `registerProcessor("out", class extends AudioWorkletProcessor {
    constructor(o) { super(); this.q = []; this.p = 0; this.have = 0; this.on = false; this.g = 0; this.since = 1e9; this.dry = 1e9; this.busy = false;
      this.need = (o.processorOptions.need || .35) * sampleRate;
      this.port.onmessage = e => {
        if (!this.on && !this.have && this.dry < sampleRate * .8) { this.need = Math.min(sampleRate * 1.2, this.need * 1.6); this.port.postMessage({ need: this.need / sampleRate }); }
        this.q.push(e.data); this.have += e.data.length; this.since = 0; }; }
    process(i, o) {
      const c = o[0][0], n = c.length;
      if (!this.on && this.have && (this.have >= this.need || this.since > sampleRate * .3)) this.on = true;
      for (let k = 0; k < n; k++) {
        if (!this.on || !this.have) { c[k] = 0; continue; }
        const b = this.q[0];
        // короткое нарастание и спад убирают щелчки на краях
        this.g = this.have < 120 ? Math.min(this.g, this.have / 120) : Math.min(1, this.g + 1 / 120);
        c[k] = b[this.p++] / 32768 * this.g; this.have--;
        if (this.p === b.length) { this.q.shift(); this.p = 0; }
        if (!this.have) { this.on = false; this.g = 0; this.dry = 0; }
      }
      this.since += n; if (!this.on) this.dry += n;
      const busy = this.on || this.have > 0 || this.dry < sampleRate * .5;
      if (busy !== this.busy) { this.busy = busy; this.port.postMessage({ busy }); }
      return true; } });`;
  let need = 0.35; // запас звука в секундах, подстраивается под связь
  const b64 = pcm => btoa(String.fromCharCode.apply(null, new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)));
  const SILENCE = b64(new Int16Array(1600));
  let cur = null;

  /* voice: имя готового голоса; без него Gemini подражает голосу говорящего.
     o: { key, voice, sides: [{ id, code, hint }], onState(name, text), onIn(id, text), onOut(id, text) } */
  // echoCancellation выключен намеренно: с ним Android играет звук как в телефонном звонке, глухо. Эха нет — пока звучит перевод, микрофон закрыт
  async function start(o) {
    stop();
    const me = cur = { o, chans: [], queue: [], busy: false, freeAt: 0, floor: 0.01, voiceAt: 0, heldAt: 0, lastUse: Date.now(), state: "" };
    set(me, "connect");
    try {
      // контексты создаём сразу, пока действует нажатие пользователя
      me.out = new AudioContext({ sampleRate: 24000, latencyHint: "playback" }); me.inp = new AudioContext({ sampleRate: 16000 });
      me.out.resume(); me.inp.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
      if (cur !== me) { stream.getTracks().forEach(t => t.stop()); return; }
      me.stream = stream;
      const load = (ctx, code) => { const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })); return ctx.audioWorklet.addModule(url).then(() => URL.revokeObjectURL(url)); };
      await Promise.all([load(me.inp, WORKLET), load(me.out, PLAYER)]);
      if (cur !== me) return;
      me.play = new AudioWorkletNode(me.out, "out", { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { need } });
      me.play.port.onmessage = e => {
        if (e.data.need) need = e.data.need;
        else { me.busy = e.data.busy; if (!me.busy) me.freeAt = Date.now() + 1000 * Math.min(.4, me.out.outputLatency || 0); }
      };
      me.play.connect(me.out.destination);
      const src = me.inp.createMediaStreamSource(stream), node = new AudioWorkletNode(me.inp, "mic"), mute = me.inp.createGain();
      mute.gain.value = 0; src.connect(node); node.connect(mute); mute.connect(me.inp.destination);
      node.port.onmessage = e => mic(me, e.data);
      stream.getAudioTracks()[0].onended = () => { if (cur === me) end(me, "Микрофон отключился"); };
      o.sides.forEach(s => { const c = { s, wait: [], ready: false, tries: 0 }; me.chans.push(c); open(me, c); });
      me.timer = setInterval(() => tick(me), 100);
      if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { if (cur === me) me.wake = w; else w.release(); }).catch(() => {});
    } catch (e) {
      if (cur === me) end(me, e.name === "NotAllowedError" ? "Разрешите доступ к микрофону в настройках браузера" : e.name === "NotFoundError" ? "Микрофон не найден" : "Живой перевод не запустился: " + (e.message || e.name));
    }
  }
  function open(me, c) {
    const ws = c.ws = new WebSocket(URL_ + encodeURIComponent(me.o.key));
    c.ready = false;
    ws.onopen = () => ws.send(JSON.stringify({ setup: {
      model: MODEL, systemInstruction: { parts: [{ text: c.s.hint }] }, inputAudioTranscription: {}, outputAudioTranscription: {},
      generationConfig: { responseModalities: ["AUDIO"], ...(me.o.voice ? { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: me.o.voice } } } } : {}),
        translationConfig: { targetLanguageCode: c.s.code, echoTargetLanguage: false } } } }));
    let chain = Promise.resolve();
    ws.onmessage = e => {
      // Blob читается асинхронно — цепочка сохраняет порядок звука
      chain = chain.then(async () => { const t = typeof e.data === "string" ? e.data : await e.data.text(); if (cur === me && c.ws === ws) take(me, c, JSON.parse(t)); }).catch(() => {});
    };
    ws.onclose = e => {
      if (cur !== me || c.ws !== ws) return;
      c.ready = false;
      // ключ, лимит, неверный запрос — повтор не поможет
      if (/key|quota|limit|exceed|billing|permission|not found|invalid/i.test(e.reason) || ++c.tries > RETRIES)
        return end(me, /quota|limit|exceed|billing/i.test(e.reason) ? "Бесплатный лимит живого перевода исчерпан. Пока пользуйтесь кнопками" : "Живой перевод прервался: " + (e.reason || "нет связи (" + e.code + ")"));
      set(me, "connect");
      setTimeout(() => { if (cur === me) open(me, c); }, 400 * c.tries);
    };
  }
  function take(me, c, m) {
    if (m.setupComplete) {
      c.ready = true;
      c.wait.forEach(d => send(c, d)); c.wait = [];
      if (me.chans.every(x => x.ready)) set(me, "listen");
    }
    if (m.goAway) { const old = c.ws; open(me, c); setTimeout(() => old.close(1000), 1500); return; }
    const s = m.serverContent; if (!s) return;
    c.tries = 0;
    if (s.inputTranscription && s.inputTranscription.text) { me.lastUse = Date.now(); me.o.onIn(c.s.id, s.inputTranscription.text); }
    if (s.outputTranscription && s.outputTranscription.text) me.o.onOut(c.s.id, s.outputTranscription.text);
    ((s.modelTurn && s.modelTurn.parts) || []).forEach(p => {
      if (!p.inlineData || !p.inlineData.data) return;
      const raw = atob(p.inlineData.data), n = raw.length >> 1, buf = new Int16Array(n);
      if (!n) return;
      for (let i = 0; i < n; i++) buf[i] = raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8;
      if (!me.queue.length) me.heldAt = Date.now();
      me.queue.push(buf);
    });
    pump(me);
  }
  const send = (c, data) => {
    // плохая связь: лучше пропустить кусочек, чем копить отставание
    if (c.ws.readyState === 1 && c.ws.bufferedAmount < 200000) c.ws.send(JSON.stringify({ realtimeInput: { audio: { data, mimeType: "audio/pcm;rate=16000" } } }));
  };
  const talking = me => me.busy || Date.now() < me.freeAt;
  function mic(me, pcm) {
    if (cur !== me) return;
    const closed = talking(me) || (window.speechSynthesis && speechSynthesis.speaking);
    if (!closed) {
      let sum = 0; for (let i = 0; i < pcm.length; i += 4) sum += pcm[i] * pcm[i];
      const rms = Math.sqrt(sum / (pcm.length / 4)) / 32768;
      me.level = rms;
      if (rms > Math.max(0.008, me.floor * 2.5)) me.voiceAt = Date.now();
      me.floor = rms < me.floor ? rms * 0.3 + me.floor * 0.7 : me.floor * 1.01 + 0.00002;
    }
    const data = closed ? SILENCE : b64(pcm);
    me.chans.forEach(c => { if (c.ready) send(c, data); else { c.wait.push(data); if (c.wait.length > 50) c.wait.shift(); } });
  }
  function pump(me) {
    if (!me.queue.length) return;
    const now = Date.now();
    if (!talking(me) && now - me.voiceAt < QUIET && now - me.heldAt < HOLD) return;
    me.lastUse = now;
    me.busy = true; // микрофон закрываем сразу, не дожидаясь ответа звукового потока
    me.queue.splice(0).forEach(buf => me.play.port.postMessage(buf, [buf.buffer]));
  }
  function tick(me) {
    if (cur !== me) return;
    pump(me);
    const sp = talking(me);
    if (me.o.onLevel) me.o.onLevel(sp ? 0.03 + Math.random() * 0.05 : me.state === "listen" ? me.level || 0 : 0);
    if (me.chans.every(c => c.ready)) set(me, me.out.state !== "running" || me.inp.state !== "running" ? "tap" : talking(me) ? "speak" : "listen");
    if (Date.now() - me.lastUse > IDLE) end(me, "Живой перевод выключен: 5 минут тишины");
  }
  function set(me, s, text) { if (me.state !== s || text) { me.state = s; me.o.onState(s, text || ""); } }
  function end(me, text) { stop(); me.o.onState("off", text); }
  function stop() {
    const me = cur; if (!me) return;
    cur = null; clearInterval(me.timer);
    me.chans.forEach(c => { try { c.ws.close(1000); } catch (e) {} });
    if (me.stream) me.stream.getTracks().forEach(t => t.stop());
    [me.inp, me.out].forEach(x => { if (x && x.state !== "closed") x.close().catch(() => {}); });
    if (me.wake) me.wake.release().catch(() => {});
  }
  const wakeAudio = () => { if (cur) { cur.out.resume(); cur.inp.resume(); } };
  return { start, stop, wakeAudio, active: () => !!cur, ok: () => !!(window.AudioWorkletNode && navigator.mediaDevices && window.WebSocket) };
})();
