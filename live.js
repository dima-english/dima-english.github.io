/* Живой перевод без кнопок: Gemini Live Translate (gemini-4-live-translate) по WebSocket.
   Открыты два канала с одним и тем же звуком: один переводит всё на русский, второй — на язык собеседника.
   Канал молчит, если речь уже на его языке, поэтому кто говорит, определяется само.
   Готовый перевод звучит, как только человек замолчал. Пока звучит перевод, переводчику уходит
   тишина: свой голос телефон не слышит никогда. Заговорили поверх — речь запоминается и уходит, как только
   перевод договорил (echo.js). */
const LIVE = (() => {
  const URL_ = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
  const MODEL = "models/gemini-4-live-translate";
  // разговор-роль: у первой модели бесплатный тариф без дневного предела, вторая (20 запросов в день) запасная
  const CHAT = ["models/gemini-4-live", "models/gemini-live-1"];
  const HOLD = 15000, IDLE = 5 * 60000, RETRIES = 9;
  /* Проигрыватель. Голос приходит из сети пачками, иногда медленнее, чем звучит. Поэтому сначала копим запас,
     и только потом играем одним куском; всё, что пришло следом, ставится в очередь встык, без щелей.
     Если запаса не хватило, он растёт и запоминается на телефоне: следующая фраза уже не прервётся.
     Длинная тишина внутри перевода (модель ждала продолжения речи) укорачивается, а обычные паузы и вдохи остаются:
     без них голос звучит как машина.
     Скрипа быть не должно: у каждого канала своя очередь, начало и конец звука плавные, склейки сглажены. */
  const RATE = 24000, FADE = 144, CFG = "a1_live_buf";
  function Player(ctx, now = Date.now, chat = false) {
    // сколько тишины оставлять внутри фразы и что считать тишиной: в разговоре паузы живые, их не трогаем
    const KEEP_SIL = RATE * (chat ? 1.2 : .4), HUSH = chat ? 40 : 90;
    let cfg = { need: 1, gap: .6 };
    try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(CFG) || "{}")); } catch (e) {}
    const lanes = new Map(), vol = ctx.createGain(), LAG = Math.max(.03, Math.min(.2, ctx.baseLatency || 0)) * RATE;
    vol.gain.value = 0; vol.connect(ctx.destination);
    let env = [], past = [], end = 0, fadeAt = 0, on = false, who = null, dry = 0, clean = true;
    const st = { chunks: 0, sec: 0, maxGap: 0, breaks: 0, phrases: 0, cut: 0 };
    const keep = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) {} };
    const lane = id => { if (!lanes.has(id)) lanes.set(id, { q: [], have: 0, sil: 0, last: 0, first: 0, done: false, prev: 0, gap: false, loud: false }); return lanes.get(id); };
    const any = () => { for (const l of lanes.values()) if (l.have) return l; return null; };
    function trim(l, a) {
      const out = new Int16Array(a.length); let n = 0; l.loud = false;
      for (let i = 0; i < a.length; i += 240) {
        const e = Math.min(i + 240, a.length); let loud = false;
        for (let k = i; k < e; k++) if (a[k] > HUSH || a[k] < -HUSH) { loud = true; break; }
        l.sil = loud ? 0 : l.sil + e - i; if (loud) l.loud = true;
        if (!loud && l.sil > KEEP_SIL) { l.gap = true; continue; }
        out.set(a.subarray(i, e), n);
        // после вырезанной тишины волна продолжается с того же места, без ступеньки
        if (l.gap) { const d = l.prev - a[i], m = Math.min(96, e - i); for (let k = 0; k < m; k++) out[n + k] += d * (1 - k / m); l.gap = false; }
        n += e - i; l.prev = out[n - 1];
      }
      st.cut += (a.length - n) / RATE;
      return out.subarray(0, n);
    }
    function flush(l, fresh) {
      if (!l.have) return;
      const have = l.have, buf = ctx.createBuffer(1, have, RATE), ch = buf.getChannelData(0), g = vol.gain; let k = 0;
      // чуть тише предела, чтобы громкие слоги не хрипели в динамике
      l.q.forEach(a => { for (let i = 0; i < a.length; i++) ch[k++] = a[i] * .92 / 32768; });
      // стык считаем в отсчётах, чтобы между кусками не было ни щели, ни щелчка
      for (let i = 0; i < have; i += 1200) { let m = 0; const e = Math.min(have, i + 1200); for (let x = i; x < e; x += 6) m += ch[x] * ch[x]; const v = [end + i, Math.sqrt(m / ((e - i) / 6))]; env.push(v); past.push(v); }
      const n = ctx.createBufferSource(); n.buffer = buf; n.connect(vol); n.start(end / RATE);
      if (fresh) { g.setValueAtTime(0, end / RATE); g.linearRampToValueAtTime(1, (end + FADE) / RATE); }
      else g.cancelScheduledValues((fadeAt - 1) / RATE); // звук продолжается, затухание переносим дальше
      end += have; l.q = []; l.have = 0; fadeAt = Math.max(end - FADE, fadeAt);
      g.setValueAtTime(1, fadeAt / RATE); g.linearRampToValueAtTime(0, end / RATE);
    }
    // после начала затухания дописывать поздно: звук спокойно кончается, продолжение начнётся заново
    function settle() { if (on && ctx.currentTime * RATE >= fadeAt - LAG) { on = false; dry = now() + Math.max(0, end / RATE - ctx.currentTime) * 1000; } }
    return {
      st, cfg, out: vol,
      push(a, id = "") {
        settle();
        const l = lane(id), t = now(), g = l.last ? (t - l.last) / 1000 : 0;
        a = trim(l, a); st.chunks++; st.sec += a.length / RATE;
        // тишина молчащего канала в чужую речь не попадает
        if (!a.length || (!l.loud && !l.have && !(on && who === l))) return;
        if (g && g < 3) st.maxGap = Math.max(st.maxGap, g);
        // запас кончился раньше, чем пришёл следующий кусок, — это и есть «прерывается»
        if (who === l && !on && !l.have && dry && t - dry < 1500) { st.breaks++; clean = false; cfg.need = Math.min(5, cfg.need * 1.8); cfg.gap = Math.min(2.2, Math.max(cfg.gap, g * 1.2)); keep(); }
        if (!l.have) l.first = t;
        l.last = t; l.done = false; l.q.push(a); l.have += a.length;
        if (on && who === l) flush(l);
      },
      tick(free) {
        settle();
        if (on || !free) return;
        // начатую фразу не перебиваем другим каналом
        const l = who && who.have ? who : now() - dry < 900 ? null : any();
        if (!l) return;
        // голос приходит заметно быстрее, чем звучит, или пришёл весь — ждать полного запаса незачем
        const sec = l.have / RATE, fast = l.q.length > 2 && sec > .6 * cfg.need && sec > (now() - l.first) / 1000 * 1.5 + .25;
        if (!l.done && !fast && (sec < cfg.need || l.q.length < 2) && now() - l.last < cfg.gap * 1000) return;
        if (now() - dry > 1500) { if (clean && st.phrases) { cfg.need = Math.max(.8, cfg.need * .96); cfg.gap = Math.max(.5, cfg.gap * .96); keep(); } st.phrases++; clean = true; }
        on = true; who = l; fadeAt = 0; end = Math.max(end, Math.ceil((ctx.currentTime + .05) * RATE + LAG)); flush(l, true);
      },
      // собеседник передумал отвечать: то, что ещё не зазвучало, выбрасываем
      drop(id = "") { const l = lane(id); if (on && who === l) return false; l.q = []; l.have = 0; l.gap = l.done = false; return true; },
      // самое громкое, что динамик сыграл за последние полсекунды с учётом задержки звука
      far() {
        const f = ctx.currentTime * RATE, from = f - (.5 + Math.min(.4, ctx.outputLatency || 0)) * RATE; let m = 0;
        while (past.length && past[0][0] + 1200 < from) past.shift();
        for (const x of past) { if (x[0] > f) break; if (x[1] > m) m = x[1]; } return m;
      },
      on: () => { settle(); return on; },
      // реплика пришла целиком
      done(id = "") { lane(id).done = true; },
      has: () => !!any(),
      // перевод уже звучал и запас кончился на полуслове: продолжение играем сразу, паузы не ждём
      mid: () => { settle(); return !on && !!who && who.have > 0 && dry > 0 && now() - dry < 2500; },
      // громкость того, что звучит прямо сейчас
      level() { const f = ctx.currentTime * RATE; while (env.length && env[0][0] + 1200 <= f) env.shift(); return env.length && env[0][0] <= f ? env[0][1] : 0; },
      busy: () => { settle(); return on || (dry > 0 && now() - dry < (chat ? 500 : 150) + 1000 * Math.min(.4, ctx.outputLatency || 0)); },
      // выключаем мягко, а не обрывом
      close() { const t = ctx.currentTime; vol.gain.cancelScheduledValues(0); vol.gain.setTargetAtTime(0, t, .008); setTimeout(() => vol.disconnect(), 70); }
    };
  }
  let lost = 0, player = null;
  // что было со звуком в последнем разговоре — показываем в настройках
  const report = () => player && player.st.chunks ? { ...player.st, need: player.cfg.need, gap: player.cfg.gap, lost: lost / 10, ear: heardBy } : null;
  const b64 = pcm => btoa(String.fromCharCode.apply(null, new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)));
  const SILENCE = b64(new Int16Array(1600));
  // сколько раз динамику не хватило звука (Chrome считает сам, если умеет): это и есть заикание
  const starve = ctx => { const p = ctx && (ctx.playbackStats || ctx.playoutStats); return p ? p.underrunEvents ?? p.fallbackFramesEvents ?? null : null; };
  let cur = null, heardBy = null; // каким был звук с микрофона в последнем разговоре

  /* Звуковая часть готовится один раз и заранее, а между разговорами спит:
     раньше она создавалась заново при каждом включении, и экран на это время замирал. */
  /* У переводчика микрофон и динамик в одной звуковой части: у двух частей часы под нагрузкой расходятся на секунды,
     и телефон переставал узнавать собственный голос. Запас звука у неё больше обычного, чтобы динамик не заикался. */
  const box = {};
  function audio(chat) {
    const id = chat ? "chat" : "tr"; let a = box[id];
    if (a && a.out.state !== "closed" && a.inp.state !== "closed") return a;
    const out = new AudioContext({ sampleRate: RATE, latencyHint: chat ? "playback" : .1 });
    a = box[id] = { out, inp: chat ? new AudioContext({ sampleRate: 16000 }) : out };
    a.mod = a.inp.audioWorklet.addModule("mic.js"); a.mod.catch(() => {}); if (!chat) desk({ new: true });
    return a;
  }
  /* Вычитание своего голоса считает отдельный поток. Если он не запустился или отстал больше чем на секунду,
     работаем без него: перевод важнее. */
  let wk = null, wkDead = false, wait = 0, deskOut = null;
  function desk(d) {
    if (wkDead) return false;
    if (!wk) {
      try { wk = new Worker("echo.js"); } catch (e) { wkDead = true; return false; }
      wk.onmessage = e => { wait = 0; if (deskOut) deskOut(e.data); };
      wk.onerror = e => { wkDead = true; oops("Звук", "вычитание эха: " + (e.message || "не запустилось")); };
    }
    if (d.pcm && ++wait > 12) { wkDead = true; wk.terminate(); wk = null; oops("Звук", "вычитание эха не успевает, выключено"); return false; }
    wk.postMessage(d); return true;
  }
  function dropAudio(chat) { const id = chat ? "chat" : "tr", a = box[id]; delete box[id]; if (a) [a.inp, a.out].forEach(x => { if (x.state !== "closed") x.close().catch(() => {}); }); }

  /* voice: имя готового голоса; без него Gemini подражает голосу говорящего.
     o: { key, voice, sides: [{ id, code, hint }], onState(name, text), onIn(id, text), onOut(id, text) }
     chat: true — не перевод, а разговор: один канал, hint — функция, first — чем начать, ещё onTurn() и onCut() */
  // echoCancellation выключен намеренно: с ним Android играет звук как в телефонном звонке, глухо. Эхо вычитаем сами (echo.js)
  async function start(o) {
    stop();
    const me = cur = { o, chans: [], floor: 0.01, voiceAt: 0, wordAt: 0, ear: o.chat ? null : EAR.make(), heldAt: 0, lastUse: Date.now(), state: "" };
    set(me, "connect");
    try {
      // звук включаем сразу, пока действует нажатие пользователя
      const a = audio(o.chat); me.out = a.out; me.inp = a.inp;
      me.out.resume(); me.inp.resume();
      // шумоподавление браузера портит далёкую вьетнамскую речь, а в шуме рынка не помогает (сравнивали распознавание), поэтому переводчик слушает чистый звук,
      // а громкость выравнивает ear.js
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: !!o.chat, autoGainControl: !!o.chat } });
      if (cur !== me) { stream.getTracks().forEach(t => t.stop()); return; }
      me.stream = stream;
      await a.mod;
      if (cur !== me) return;
      const src = me.inp.createMediaStreamSource(stream), node = me.node = new AudioWorkletNode(me.inp, "mic", { numberOfInputs: 2 }), mute = me.inp.createGain();
      me.play = player = Player(me.out, Date.now, !!o.chat); lost = 0; me.starve = starve(me.out) || 0;
      mute.gain.value = 0; src.connect(node); node.connect(mute); mute.connect(me.inp.destination);
      if (!o.chat) { me.play.out.connect(node, 0, 1); wait = 0; wkDead = false; desk({ new: true }); deskOut = d => heardBack(me, d); }
      node.port.onmessage = e => { if (o.chat || !desk(e.data)) mic(me, e.data.pcm); };
      me.nodes = [src, node, mute];
      stream.getAudioTracks()[0].onended = () => { if (cur === me) end(me, "Микрофон отключился"); };
      o.sides.forEach(s => { const c = { s, wait: [], ready: false, tries: 0 }; me.chans.push(c); open(me, c); });
      me.timer = setInterval(() => tick(me), 50);
      if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { if (cur === me) me.wake = w; else w.release(); }).catch(() => {});
    } catch (e) {
      if (cur === me) dropAudio(o.chat);
      if (cur === me) end(me, e.name === "NotAllowedError" ? "Разрешите доступ к микрофону в настройках браузера" : e.name === "NotFoundError" ? "Микрофон не найден" : name(me) + " не запустился: " + (e.message || e.name));
    }
  }
  const name = me => me.o.chat ? "Разговор" : "Живой перевод";
  let noFlush = 0;
  let plain = false; // модель не приняла подсказку слов: до перезапуска больше не предлагаем
  function open(me, c) {
    const ws = c.ws = new WebSocket(URL_ + encodeURIComponent(me.o.key));
    c.ready = false; c.half = "";
    // на слабой связи соединение может зависнуть: не ждём, пробуем заново
    const slow = setTimeout(() => { if (cur === me && c.ws === ws && !c.ready) { ws.onclose({ code: "долго нет ответа", reason: "" }); try { ws.close(); } catch (e) {} } }, 8000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: me.o.chat ? {
      model: CHAT[me.spare || 0], systemInstruction: { parts: [{ text: c.s.hint() }] }, inputAudioTranscription: me.o.words && !plain ? { customVocabulary: me.o.words } : {}, outputAudioTranscription: {},
      // ученик подбирает слова: пауза посреди фразы — ещё не конец
      realtimeInputConfig: { automaticActivityDetection: { silenceDurationMs: me.o.pause || 1200, endOfSpeechSensitivity: "END_SENSITIVITY_LOW" } },
      sessionResumption: c.handle ? { handle: c.handle } : {},
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { languageCode: c.s.code, voiceConfig: { prebuiltVoiceConfig: { voiceName: me.o.voice } } } } } : {
      model: MODEL, systemInstruction: { parts: [{ text: c.s.hint }] }, inputAudioTranscription: {}, outputAudioTranscription: {},
      generationConfig: { responseModalities: ["AUDIO"], ...(me.o.voice ? { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: me.o.voice } } } } : {}),
        translationConfig: { targetLanguageCode: c.s.code, echoTargetLanguage: false } } } }));
    let chain = Promise.resolve();
    ws.onmessage = e => {
      // Blob читается асинхронно — цепочка сохраняет порядок звука
      chain = chain.then(async () => { const t = typeof e.data === "string" ? e.data : await e.data.text(); if (cur === me && (c.ws === ws || c.old === ws)) take(me, c, JSON.parse(t)); }).catch(() => {});
    };
    ws.onclose = e => {
      clearTimeout(slow);
      if (cur !== me || c.ws !== ws) return;
      if (c.flushAt && Date.now() - c.flushAt < 1500) noFlush++; // связь рвётся от просьбы договорить — больше не просим
      const was = c.ready; c.ready = false; c.ws = null;
      oops(name(me), "связь закрыта: " + e.code + " " + (e.reason || ""));
      if (me.o.chat) {
        // оборвалось до приветствия: на новой связи собеседник здоровается сначала
        if (!me.hello) { c.hi = false; c.handle = ""; me.play.drop(c.s.id); me.o.onCut(); }
        // подсказка слов для распознавания нужна не всем моделям: не приняли — обходимся без неё
        if (!me.hello && me.o.words && !plain && /invalid|unknown|unsupported|not supported/i.test(e.reason)) { plain = true; return open(me, c); }
        // продолжить прежний разговор не вышло — начинаем связь заново, ход разговора есть в указаниях
        if (!was && c.handle) { c.handle = ""; return open(me, c); }
        if (/quota|limit|exceed|not found|not supported|invalid/i.test(e.reason) && !me.spare) { me.spare = 1; c.handle = ""; return open(me, c); }
      }
      // ключ, лимит, неверный запрос — повтор не поможет
      if (/key|quota|limit|exceed|billing|permission|not found|invalid/i.test(e.reason) || ++c.tries > RETRIES)
        return end(me, /quota|limit|exceed|billing/i.test(e.reason) ? me.o.chat ? "Бесплатный лимит разговоров на сегодня исчерпан" : "Бесплатный лимит живого перевода исчерпан. Пока пользуйтесь кнопками" : name(me) + " прервался: " + (e.reason || "нет связи (" + e.code + ")"));
      set(me, "connect");
      setTimeout(() => { if (cur === me) open(me, c); }, Math.min(3000, 400 * c.tries));
    };
  }
  function take(me, c, m) {
    if (m.setupComplete) {
      c.ready = true;
      c.wait.forEach(d => send(c, d)); c.wait = [];
      if (me.o.chat && !c.hi) { c.hi = true; me.hiAt = Date.now(); c.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: me.o.first }] }], turnComplete: true } })); }
      if (!me.o.chat && me.chans.every(x => x.ready)) set(me, "listen");
    }
    if (m.goAway) {
      // сервер меняет соединение: старое ещё договаривает начатую фразу
      if (c.old) return;
      const old = c.old = c.ws; open(me, c); setTimeout(() => { c.old = null; old.close(1000); }, 5000); return;
    }
    if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.resumable && m.sessionResumptionUpdate.newHandle) c.handle = m.sessionResumptionUpdate.newHandle;
    const s = m.serverContent; if (!s) return;
    c.tries = 0;
    if (s.interrupted && me.o.chat && me.play.drop(c.s.id)) me.o.onCut();
    if (s.inputTranscription && s.inputTranscription.text) { me.lastUse = me.wordAt = Date.now(); me.o.onIn(c.s.id, s.inputTranscription.text, s.inputTranscription.languageCode || ""); }
    if (s.outputTranscription && s.outputTranscription.text && me.o.onOut(c.s.id, s.outputTranscription.text) !== false) { me.wordAt = Date.now(); me.tail = s.outputTranscription.text.trim() || me.tail; }
    ((s.modelTurn && s.modelTurn.parts) || []).forEach(p => {
      if (!p.inlineData || !p.inlineData.data) return;
      if (me.o.deny && me.o.deny(c.s.id)) { c.half = ""; return; }
      // отсчёт из двух байтов может разорваться между пачками: половинку придерживаем, иначе вместо голоса треск
      const raw = (c.half || "") + atob(p.inlineData.data), n = raw.length >> 1, buf = new Int16Array(n);
      c.half = raw.length & 1 ? raw[raw.length - 1] : "";
      if (!n) return;
      for (let i = 0; i < n; i++) buf[i] = raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8;
      if (!me.play.has()) me.heldAt = Date.now();
      me.soundAt = Date.now();
      me.play.push(buf, c.s.id);
    });
    if (s.generationComplete || s.turnComplete) me.play.done(c.s.id);
    if (s.turnComplete && me.o.chat) { me.hello = true; me.o.onTurn(); }
    pump(me);
  }
  const send = (c, data) => {
    // плохая связь: лучше пропустить кусочек, чем копить отставание
    if (!c.ws || c.ws.readyState !== 1) return;
    if (c.ws.bufferedAmount > 200000) lost++; else c.ws.send(JSON.stringify({ realtimeInput: { audio: { data, mimeType: "audio/pcm;rate=16000" } } }));
  };
  const talking = me => me.play.busy();
  // голос телефона (запасной) иногда «звучит» вечно: такому признаку верим не дольше его фразы
  let phoneAt = 0;
  const phone = () => { if (!(window.speechSynthesis && speechSynthesis.speaking)) { phoneAt = 0; return false; } phoneAt = phoneAt || Date.now(); return Date.now() - phoneAt < 15000; };
  const feed = (me, data) => me.chans.forEach(c => { if (c.ready) send(c, data); else { c.wait.push(data); if (c.wait.length > 50) c.wait.shift(); } });
  // тишина вместо звука: телефон говорит сам
  const deaf = me => { me.level = 0; feed(me, SILENCE); const r = me.ear.idle(Date.now()); if (r.end) ended(me, r.u); };
  // пришло из echo.js: hold — звучит перевод, list — что сказали люди, over — сказанное поверх перевода
  function heardBack(me, d) {
    if (cur !== me) return;
    if (d.echo) me.echo = d.echo;
    if (d.hold) return deaf(me);
    const real = Date.now(), n = d.list.length;
    if (d.over) { me.barges = (me.barges || 0) + 1; me.overAt = real; }
    // перевод звучит, а звук всё-таки идёт: часы разошлись, лучше промолчать
    else if (n < 4 && me.play.on() && me.play.level() > .003) return d.list.forEach(() => deaf(me));
    d.list.forEach((f, i) => listen(me, f, real - 100 * (n - 1 - i), real));
  }
  function listen(me, pcm, now, real) {
    // голос телефона (запасной) в echo.js не виден: на это время и ещё чуть-чуть микрофон закрыт
    if (VOX.on() || phone()) me.vox = real;
    const r = me.ear.hear(pcm, { now, real, block: real - (me.vox || 0) < 500 });
    me.level = r.level; if (r.human) me.voiceAt = now;
    r.frames.forEach(f => feed(me, f ? b64(f) : SILENCE));
    if (r.start) me.o.onEar("hear", r.u);
    if (r.end) ended(me, r.u);
  }
  // фраза кончилась: просим договорить перевод сейчас, а не ждать продолжения
  function ended(me, u) {
    if (noFlush < 2) me.chans.forEach(c => { if (c.ready && c.ws && c.ws.readyState === 1) { c.flushAt = Date.now(); c.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } });
    me.o.onEar("end", u);
  }
  // пока собеседник не поздоровался, микрофон закрыт: иначе шум рядом обрывает первую реплику
  const greeting = me => me.o.chat && !me.hello && !(me.hiAt && Date.now() - me.hiAt > 9000);
  function mic(me, pcm) {
    if (cur !== me) return;
    // вычитание эха не работает: пока звучит перевод и чуть дольше, микрофон закрыт
    if (me.ear) return me.play.busy() || me.play.far() > .003 ? deaf(me) : listen(me, pcm, Date.now(), Date.now());
    const closed = talking(me) || greeting(me) || phone() || VOX.on();
    if (!closed) {
      let sum = 0; for (let i = 0; i < pcm.length; i += 4) sum += pcm[i] * pcm[i];
      const rms = Math.sqrt(sum / (pcm.length / 4)) / 32768;
      me.level = rms;
      if (rms > Math.max(0.008, me.floor * 2.5)) me.voiceAt = Date.now();
      me.floor = rms < me.floor ? rms * 0.3 + me.floor * 0.7 : me.floor * 1.01 + 0.00002;
    }
    feed(me, closed ? SILENCE : b64(pcm));
  }
  function pump(me) {
    const now = Date.now();
    if (me.play.has() || talking(me)) me.lastUse = now;
    // в разговоре сервер сам решил, что вы договорили: шум рядом ответ не задерживает
    if (me.o.chat) return me.play.tick(true);
    // перевод: начинаем, когда человек замолчал. Мысль закончена — ждём меньше, оборвана на полуслове — дольше.
    // В шуме тишины не бывает: там верим переводчику — новых слов нет, значит, фраза кончилась
    const quiet = now - me.voiceAt, model = now - Math.max(me.wordAt, me.soundAt || 0);
    me.play.tick(me.play.on() || me.play.mid() || !VOX.on() && !phone() && (!me.o.sure || me.o.sure()) && (quiet >= (/[.!?…。！？]["»)]?$/.test(me.tail || "") ? 450 : 850) || model >= 1400 || now - me.heldAt >= HOLD));
  }
  function tick(me) {
    if (cur !== me) return;
    pump(me);
    const sp = talking(me);
    if (me.o.onLevel) me.o.onLevel(sp ? me.play.level() : me.state === "listen" ? me.level || 0 : 0);
    if (me.chans.every(c => c.ready)) set(me, me.out.state !== "running" || me.inp.state !== "running" ? "tap" : talking(me) ? "speak" : greeting(me) ? "connect" : "listen");
    // звук уснул сам, без нашей просьбы: будим, не дожидаясь касания
    if (me.state === "tap" && !(me.naps = ((me.naps || 0) + 1) % 10)) { me.out.resume(); me.inp.resume(); }
    if (Date.now() - me.lastUse > IDLE) end(me, name(me) + " выключен: 5 минут тишины");
  }
  function set(me, s, text) { if (me.state !== s || text) { me.state = s; me.o.onState(s, text || ""); } }
  function end(me, text) { if (text) oops(name(me), text); stop(); me.o.onState("off", text); }
  function stop() {
    const me = cur; if (!me) return;
    cur = null; clearInterval(me.timer); if (me.ear) { const n = starve(me.out); heardBy = { ...me.ear.state(), echo: me.echo, barges: me.barges || 0, starve: n === null ? null : n - (me.starve || 0), echoOff: wkDead }; }
    me.chans.forEach(c => { [c.ws, c.old].forEach(w => { try { if (w) w.close(1000); } catch (e) {} }); });
    if (me.stream) me.stream.getTracks().forEach(t => t.stop());
    (me.nodes || []).forEach(n => n.disconnect());
    if (me.play) me.play.close();
    // микрофон и динамик отпускаем, но не разбираем: следующее включение будет мгновенным
    setTimeout(() => { if (!cur) Object.values(box).flatMap(a => [a.inp, a.out]).forEach(x => { if (x.state === "running") x.suspend().catch(() => {}); }); }, 120);
    if (me.wake) me.wake.release().catch(() => {});
  }
  const wakeAudio = () => { if (cur) { cur.out.resume(); cur.inp.resume(); } };
  const warm = chat => { try { audio(chat); } catch (e) {} };
  // чужая сторона промолвилась не к месту — её звук не нужен; занято ли ухо человеком
  const drop = id => !cur || cur.play.drop(id);
  // речь, сказанная поверх перевода, могла захватить и сам перевод
  const over = () => !!cur && (Date.now() - (cur.overAt || 0) < 9000 || Date.now() - (cur.vox || 0) < 4000);
  const quiet = () => !cur || Date.now() - cur.voiceAt > 500 && !cur.play.busy() && !cur.play.has() && !VOX.on() && !phone();
  return { start, stop, warm, wakeAudio, report, Player, drop, quiet, over, ear: () => cur && cur.ear, active: () => !!cur, ok: () => !!(window.AudioWorkletNode && navigator.mediaDevices && window.WebSocket) };
})();
