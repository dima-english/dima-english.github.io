/* Слух живого переводчика. Получает звук с микрофона кадрами по 0,1 с и решает:
   говорит ли человек, где фраза началась и кончилась, и что отдать переводчику.
   — Шум рынка: порог подстраивается под самый тихий звук последних секунд.
   — Тихий или далёкий голос усиливается.
   — Свой перевод из динамика телефон не слушает (echo.js его вычитает), но если человек заговорил поверх него,
     слышит человека: насколько громок остаток динамика, телефон запоминает сам.
   Фраза целиком остаётся в памяти: если живой канал промолчал, её переведёт другая модель (talk.js). */
const EAR = (() => {
  const PRE = 4, END = 700, JOIN = 1600, LONG = 250;
  // насколько остаток динамика слышен в микрофоне после вычитания (echo.js); первые полсекунды перевода — отдельно:
  // там звук ещё подстраивается, и остаток больше
  let coup = 1.2, coup0 = 1.2;
  const wav = frames => {
    let n = 0; frames.forEach(f => n += f.length);
    const u = new Uint8Array(44 + n * 2), d = new DataView(u.buffer), str = (o, s) => { for (let i = 0; i < s.length; i++) u[o + i] = s.charCodeAt(i); };
    str(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, "data"); d.setUint32(40, n * 2, true);
    let o = 44; frames.forEach(f => { for (let i = 0; i < f.length; i++, o += 2) d.setInt16(o, f[i], true); });
    let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  };
  function make() {
    let calm = [], floor = .003, run = 0, since = 0, over = false, peak = .07, gain = 1, ring = [], u = null;
    // st: now, on — телефон говорит, far — самое громкое, что он сыграл только что, block — слушать нельзя совсем
    function hear(pcm, st) {
      const now = st.now; let sum = 0, top = 1;
      for (let i = 0; i < pcm.length; i += 2) { const v = pcm[i]; sum += v * v; const a = v < 0 ? -v : v; if (a > top) top = a; }
      const rms = Math.sqrt(sum / (pcm.length / 2)) / 32768, r = { level: 0, human: false, barge: false, start: false, end: false, frames: [null], u: null };
      if (st.block) { run = 0; ring = []; over = false; return stop(r, now); }
      const echo = st.far > .003, open0 = Math.max(.0025, floor * 2.4);
      let human = rms > (u && !u.end ? Math.max(.002, floor * 1.7) : open0);
      since = echo ? since + 1 : 0;
      if (echo && !over) {
        const early = since < 8, c = early ? Math.max(coup, coup0) : coup;
        human = rms > Math.max(open0, 2.2 * c * st.far + floor);
        // запоминаем, насколько динамик слышен в микрофоне: растёт быстро, убывает медленно
        if (!human && st.far > .02) {
          const q = Math.max(0, rms - floor) / st.far; if (early) coup0 = Math.min(2, Math.max(.03, q > coup0 ? q : coup0 * .93 + q * .07));
          coup = Math.min(2, Math.max(.02, q > coup ? coup * .6 + q * .4 : coup * .8 + q * .2));
        }
      } else if (!echo) {
        over = false; calm.push(rms); if (calm.length > 50) calm.shift();
        if (calm.length >= 5) floor = Math.max(.0008, [...calm].sort((a, b) => a - b)[Math.floor(calm.length * .12)]);
      }
      run = human ? run + 1 : 0;
      if (human) { peak = Math.max(.004, peak * .85 + rms * .15); gain = gain * .7 + Math.max(1, Math.min(10, .08 / peak)) * .3; }
      const k = Math.min(gain, 30000 / top), out = new Int16Array(pcm.length);
      if (k > 1.02) for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] * k; else out.set(pcm);
      ring.push(out); if (ring.length > PRE) ring.shift();
      let late = false;
      if (echo && !over && run >= (st.on ? 3 : 2)) { over = late = true; r.barge = st.on; }
      const open = !echo || over;
      r.level = open ? rms : 0; r.human = human && open;
      // открылись с опозданием — отдаём и начало слова, которое уже прозвучало
      if (open) r.frames = late ? ring.slice() : [out];
      if (r.human && (!u || u.end) && run >= 2) {
        // короткая заминка посреди фразы — это та же фраза
        if (u && now - u.last < JOIN && !u.done) { u.end = 0; u.last = now; u.frames.push(out); }
        else { u = { from: now - 100 * run, last: now, end: 0, n: run, loud: 0, frames: ring.slice(), done: false }; }
        r.start = true;
      } else if (u && !u.end) {
        if (open) u.frames.push(out); if (u.frames.length > LONG) u.frames.shift();
        if (r.human) { u.last = now; u.n++; }
      }
      if (u) u.loud = Math.max(u.loud, r.human ? rms / Math.max(.0015, floor) : 0);
      r.u = u;
      if (u && !u.end && now - u.last >= END) stop(r, now);
      return r;
    }
    function stop(r, now) { if (u && !u.end) { u.end = now; r.end = true; r.u = u; } return r; }
    return { hear, state: () => ({ floor, coup, coup0, gain }), wav: x => wav(x.frames) };
  }
  return { make, wav };
})();
