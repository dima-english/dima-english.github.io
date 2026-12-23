/* Микрофон живого режима (работает в звуковом потоке, экран не тормозит).
   Вычитает из микрофона собственный голос телефона, поэтому человека слышно и поверх перевода.
   Что играет динамик, известно точно. Как он слышен в микрофоне, телефон выясняет сам:
   1) find — на сколько звук опаздывает (сравнивает микрофон с тем, что играл);
   2) solve — как он искажается по дороге: каждые 32 мс подбирает фильтр методом наименьших квадратов
      по последним секундам. Моменты, когда говорит человек, почти не учитываются и подбор не сбивают.
   Режим звонка Android для этого не нужен: он делает звук глухим. */
const B = 512, L = 160, LEAD = 48, RING = 32768, KEEP = 24000 * 32, M = 8192, SEE = 1024, FAR = 3400; // SEE, FAR — в отсчётах 4 кГц
const COS = new Float32Array(M / 2), SIN = new Float32Array(M / 2), REV = new Uint16Array(M);
for (let i = 0; i < M / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / M); SIN[i] = Math.sin(2 * Math.PI * i / M); }
for (let i = 0; i < M; i++) { let r = 0; for (let b = 0; b < 13; b++) r |= (i >> b & 1) << 12 - b; REV[i] = r; }
function fft(re, im) {
  for (let i = 0; i < M; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= M; len <<= 1) {
    const h = len >> 1, st = M / len;
    for (let i = 0; i < M; i += len) for (let k = 0, w = 0; k < h; k++, w += st) {
      const c = COS[w], s = -SIN[w], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
class Echo {
  constructor() {
    this.ref = new Float32Array(RING); this.t = 0; this.m4 = new Float32Array(M); this.r4 = new Float32Array(M); this.t4 = 0; this.lp = [0, 0]; // звук по кругу: что играло, и всё то же в 4 кГц
    this.lag = -1; this.guess = -1; this.wait = 0; this.act = 0; this.due = false;
    this.R = new Float64Array(L * L); this.Rb = new Float64Array(L * L); this.C = new Float64Array(L * L); this.p = new Float64Array(L); this.w = new Float64Array(L); this.y = new Float64Array(L);
    this.h = new Float32Array(B + L); this.e = new Float32Array(B); this.re = new Float32Array(M); this.im = new Float32Array(M); this.ed = this.ef = 0; this.n = 0;
  }
  // mic — 32 мс микрофона, ref — что в это время уходило в динамик
  run(mic, ref) {
    const { ref: g, m4, r4 } = this; let far = 0;
    for (let i = 0; i < B; i++) { g[(this.t + i) % RING] = ref[i]; far += ref[i] * ref[i]; }
    for (let i = 0; i < B; i += 4) { m4[this.t4] = (mic[i] + mic[i + 1] + mic[i + 2] + mic[i + 3]) / 4; r4[this.t4] = (ref[i] + ref[i + 1] + ref[i + 2] + ref[i + 3]) / 4; this.t4 = (this.t4 + 1) % M; }
    this.t += B;
    this.act = far > B * 1e-5 ? Math.min(48, this.act + 1) : Math.max(0, this.act - .5);
    if (this.act > 5 && ++this.wait >= (this.lag < 0 || this.ef > this.ed * .3 ? 4 : 16)) { this.wait = 0; this.due = true; }
    if (this.lag < 0) return mic;
    const { h, w, e } = this, from = this.t - B - L - this.lag; let ed = 1e-9, ef = 1e-9, x = 0;
    for (let i = 0; i < B + L; i++) { const v = h[i] = from + i < 0 ? 0 : g[(from + i) % RING]; x += v * v; }
    if (x < B * 1e-7) { this.ed = this.ef = 0; return mic; }
    for (let i = 0; i < B; i++) { let y = 0; const o = L + i; for (let k = 0; k < L; k++) y += w[k] * h[o - k]; e[i] = mic[i] - y; ed += mic[i] * mic[i]; ef += e[i] * e[i]; }
    this.ed = this.ed * .7 + ed * .3; this.ef = this.ef * .7 + Math.min(ed, ef) * .3;
    this.learn(mic, 1 / (Math.min(ef, ed) / B + 1e-6));
    return ef < ed ? e : mic;
  }
  learn(mic, wt) {
    const { R, Rb, p, h } = this, lam = .985;
    for (let j = 0; j < L; j++) { let s = 0; for (let i = 0; i < B; i++) s += h[L + i] * h[L + i - j]; Rb[j] = s; }
    for (let i = 1; i < L; i++) { const a = h[L - i], b = h[L + B - i], o = i * L, q = o - L - 1; for (let j = i; j < L; j++) Rb[o + j] = Rb[q + j] + a * h[L - j] - b * h[L + B - j]; }
    for (let i = 0; i < L; i++) { const o = i * L; for (let j = i; j < L; j++) R[o + j] = R[o + j] * lam + wt * Rb[o + j]; let s = 0; for (let k = 0; k < B; k++) s += mic[k] * h[L + k - i]; p[i] = p[i] * lam + wt * s; }
    if (++this.n < 40 || this.n % 3 === 0) this.solve(); // выучил — уточняет реже, телефон не греется
  }
  solve() { // разложение Холецкого
    const { R, C, p, w, y } = this; let tr = 0; for (let i = 0; i < L; i++) tr += R[i * L + i]; const d = tr / L * 3e-4 + 1e-9;
    C.set(R);
    for (let k = 0; k < L; k++) {
      const o = k * L, q = Math.sqrt(Math.max(1e-12, C[o + k] + d)); for (let j = k; j < L; j++) C[o + j] /= q; C[o + k] = q;
      for (let i = k + 1; i < L; i++) { const f = C[o + i], u = i * L; for (let j = i; j < L; j++) C[u + j] -= f * C[o + j]; }
    }
    for (let i = 0; i < L; i++) { let s = p[i]; for (let k = 0; k < i; k++) s -= C[k * L + i] * y[k]; y[i] = s / C[i * L + i]; }
    for (let i = L - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < L; k++) s -= C[i * L + k] * w[k]; w[i] = s / C[i * L + i]; }
    if (!(Math.abs(w[0]) < 1e3)) this.reset();
  }
  // на сколько микрофон опаздывает за динамиком: совпадение фаз, поэтому громкость и тембр не важны
  find() {
    const { m4, r4, re, im } = this, N = 4 * SEE; re.fill(0); im.fill(0);
    // оба сигнала действительные, поэтому считаем одним преобразованием: микрофон (последняя секунда) и динамик (на 0,85 с больше)
    for (let i = 0; i < N; i++) re[FAR + i] = m4[(this.t4 - N + i + 2 * M) % M];
    for (let i = 0; i < N + FAR && i < M; i++) im[i] = r4[(this.t4 - N - FAR + i + 2 * M) % M];
    fft(re, im);
    const ar = new Float32Array(M), ai = new Float32Array(M);
    for (let k = 1; k < M / 2; k++) {
      const n = M - k, xr = (re[k] + re[n]) / 2, xi = (im[k] - im[n]) / 2, yr = (im[k] + im[n]) / 2, yi = (re[n] - re[k]) / 2;
      const cr = xr * yr + xi * yi, ci = xi * yr - xr * yi, a = Math.sqrt(cr * cr + ci * ci) + 1e-6;
      // обратное преобразование через прямое: сопряжённый вход
      ar[k] = cr / a; ai[k] = -ci / a; ar[n] = cr / a; ai[n] = ci / a;
    }
    fft(ar, ai);
    let top = 0, at = -1, sum = 0; for (let i = 0; i < FAR; i++) { const v = Math.abs(ar[i]); sum += v * v; if (v > top) { top = v; at = i; } }
    const sure = top / Math.sqrt(sum / FAR + 1e-9), d = at * 4;
    if (sure < 9) return;
    let tap = LEAD, big = 0; if (this.lag >= 0) for (let i = 0; i < L; i++) { const v = Math.abs(this.w[i]); if (v > big) { big = v; tap = i; } }
    if (this.lag >= 0 && Math.abs(d - tap - this.lag) < 9) { this.guess = -1; return; }
    // сдвиг меняем, когда уверены или когда два замера подряд совпали; выученный фильтр остаётся, а старые секунды почти забываем
    if (sure > 22 || this.guess >= 0 && Math.abs(this.guess - d) <= 8) {
      this.lag = Math.max(0, d - tap); this.guess = -1; this.n = 0;
      for (let i = 0; i < L * L; i++) this.R[i] *= .01; for (let i = 0; i < L; i++) this.p[i] *= .01;
    } else this.guess = d;
  }
  reset() { this.R.fill(0); this.p.fill(0); this.w.fill(0); this.n = 0; }
}
let shared = null; // чему научился, пригодится и при следующем включении
if (typeof registerProcessor !== "undefined") registerProcessor("mic", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.b = new Int16Array(1600); this.n = 0; this.ref = new Float32Array(KEEP); this.off = null; this.last = -1;
    this.m = new Float32Array(B); this.k = 0; this.r = new Float32Array(B); this.echo = shared = shared || new Echo();
    // динамик 24 кГц, микрофон 16 кГц: сглаживающее окно, чтобы частоты не накладывались
    this.win = Array.from({ length: 2 }, (_, f) => Float32Array.from({ length: 24 }, (_, i) => { const t = i - 11 - f / 2, s = t * 2 / 3; return (s ? Math.sin(Math.PI * s) / (Math.PI * s) : 1) * 2 / 3 * (.5 + .5 * Math.cos(Math.PI * t / 12.5)); }));
    this.port.onmessage = e => {
      const d = e.data;
      if (d.off !== undefined) this.off = d.off;
      if (d.a) { for (let i = 0; i < d.a.length; i++) this.ref[(d.at + i) % KEEP] = d.a[i]; this.last = Math.max(this.last, d.at + d.a.length); }
      if (d.cut) { for (let i = d.cut; i < this.last; i++) this.ref[i % KEEP] = 0; this.last = Math.min(this.last, d.cut); }
    };
  }
  put(a) { for (let i = 0; i < a.length; i++) { this.b[this.n++] = Math.max(-1, Math.min(1, a[i])) * 32767; if (this.n === 1600) { this.port.postMessage({ pcm: this.b.slice(), left: this.echo.ed > 1e-3 ? this.echo.ef / this.echo.ed : 1 }); this.n = 0; } } }
  process(inp) {
    const c = inp[0][0]; if (!c) return true;
    if (this.off === null) { this.put(c); return true; } // разговор-роль и начало: без вычитания
    for (let i = 0; i < c.length; i++) {
      this.m[this.k++] = c[i];
      if (this.k === 200 && this.echo.due) { this.echo.due = false; this.echo.find(); } // тяжёлый счёт — в другой момент, чем подбор фильтра
      if (this.k < B) continue;
      this.k = 0;
      // что звучало в эти 32 мс
      const s0 = Math.round((currentTime + (i + 1) / 16000) * 16000 - B + this.off * 16000);
      for (let j = 0; j < B; j++) {
        const t = (s0 + j) * 3, at = t >> 1, w = this.win[t & 1]; let v = 0;
        if (at > 12 && at < this.last + 24) for (let h = 0; h < 24; h++) v += this.ref[(at - 11 + h) % KEEP] * w[h];
        this.r[j] = v;
      }
      this.put(this.echo.run(this.m, this.r));
    }
    return true;
  }
});
if (typeof module !== "undefined") module.exports = { Echo, B };
