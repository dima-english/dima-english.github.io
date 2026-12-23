/* Микрофон живого режима. Звуковой поток только собирает кадры по 0,1 с (16 кГц). У переводчика на второй вход подан звук,
   который прямо сейчас уходит в динамик: микрофон и динамик идут по одним часам, и echo.js знает точно, что звучало в каждый миг.
   Ничего тяжёлого здесь быть не должно: иначе заикается динамик. */
// 24 кГц → 16 кГц: сглаживающее окно, чтобы частоты не накладывались
const WIN = Array.from({ length: 2 }, (_, f) => Float32Array.from({ length: 24 }, (_, i) => { const t = i - 11 - f / 2, s = t * 2 / 3; return (s ? Math.sin(Math.PI * s) / (Math.PI * s) : 1) * 2 / 3 * (.5 + .5 * Math.cos(Math.PI * t / 12.5)); }));
class Down {
  constructor() { this.x = new Float32Array(32); this.i = 0; this.m = 0; this.o = new Float32Array(2400); this.n = 0; }
  add(c, len) {
    for (let j = 0; j < len; j++) {
      const v = c ? c[j] : 0; if (sampleRate !== 24000) { this.o[this.n++] = v; continue; }
      this.x[this.i & 31] = v; const at = this.i - 12; this.i++;
      while (Math.floor(this.m * 1.5) <= at) { const w = WIN[this.m & 1], b = Math.floor(this.m * 1.5) - 11; let s = 0; for (let k = 0; k < 24; k++) s += this.x[b + k & 31] * w[k]; this.o[this.n++] = s; this.m++; }
    }
  }
  take() { const a = this.o.slice(0, 1600); this.o.copyWithin(0, 1600, this.n); this.n -= 1600; return a; }
}
registerProcessor("mic", class extends AudioWorkletProcessor {
  constructor() { super(); this.a = new Down(); this.b = new Down(); this.loud = false; }
  process(inp) {
    const c = inp[0][0], r = inp[1] && inp[1][0]; if (!c) return true;
    this.a.add(c, c.length); this.b.add(r, c.length);
    while (this.a.n >= 1600) {
      const x = this.a.take(), ref = this.b.take(), pcm = new Int16Array(1600);
      for (let i = 0; i < 1600; i++) pcm[i] = Math.max(-1, Math.min(1, x[i])) * 32767;
      this.port.postMessage({ pcm, ref }, [pcm.buffer, ref.buffer]);
    }
    return true;
  }
});
