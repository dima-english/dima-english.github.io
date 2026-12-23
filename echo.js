/* Вычитает из микрофона собственный голос телефона, поэтому человека слышно и поверх перевода.
   Считает в отдельном потоке (Worker): в звуковом потоке тяжёлый счёт мешал динамику, и перевод заикался.
   Что играет динамик, известно точно. Как он слышен в микрофоне, телефон выясняет сам:
   1) find — на сколько звук опаздывает (сравнивает микрофон с тем, что играл);
   2) solve — как он искажается по дороге: подбирает фильтр методом наименьших квадратов
      по последним секундам. Моменты, когда говорит человек, почти не учитываются и подбор не сбивают.
   Режим звонка Android для этого не нужен: он делает звук глухим. */
const B = 512, L = 160, LEAD = 48, RING = 32768, M = 8192, SEE = 1024, FAR = 3400; // SEE, FAR — в отсчётах 4 кГц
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
/* Пока звучит перевод, наружу не выходит ничего: телефон ни разу не должен услышать сам себя, иначе он переводит
   собственные слова обратно. Звук копится здесь, и когда перевод отзвучал, Judge по всей записи решает,
   говорил ли поверх него человек: сравнивает рисунок частот с тем, что играл динамик. Нашёл — отдаёт речь человека
   одним куском, на месте своего голоса тишина. Сомневается — считает, что это динамик. */
const NB = 18, EDGE = Array.from({ length: NB + 1 }, (_, i) => Math.round(8 * Math.pow(200 / 8, i / NB))), HANN = Float32Array.from({ length: B }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / B));
// громкость по полосам частот, 250–6250 Гц
const sr = new Float32Array(B), si = new Float32Array(B);
function bands(x) {
  for (let i = 0; i < B; i++) { let r = 0; for (let k = 0; k < 9; k++) r |= (i >> k & 1) << 8 - k; sr[r] = x[i] * HANN[i]; si[r] = 0; }
  for (let len = 2; len <= B; len <<= 1) { const h = len >> 1, st = M / len; for (let i = 0; i < B; i += len) for (let k = 0, w = 0; k < h; k++, w += st) { const c = COS[w], s = -SIN[w], a = i + k, b = a + h, p = sr[b] * c - si[b] * s, q = sr[b] * s + si[b] * c; sr[b] = sr[a] - p; si[b] = si[a] - q; sr[a] += p; si[a] += q; } }
  const o = new Float32Array(NB); for (let b = 0; b < NB; b++) { let s = 0; for (let k = EDGE[b]; k < EDGE[b + 1]; k++) s += sr[k] * sr[k] + si[k] * si[k]; o[b] = s / (EDGE[b + 1] - EDGE[b]) / B; } return o;
}
const mid = (a, q = .5) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0; };
/* H — блоки по 32 мс: { m, e } полосы микрофона до и после вычитания; F(i) — полосы динамика в тот же момент, noise — шум вокруг.
   Возвращает для каждого блока, насколько он похож на человека. */
function Judge(H, F, noise, norm = null) {
  const n = H.length, S = 34, ref = []; let sm = new Float32Array(NB);
  // отзвук комнаты: полоса затихает не сразу
  for (let i = -S; i < n; i++) { const f = F(i), o = new Float32Array(NB); for (let b = 0; b < NB; b++) o[b] = Math.max(f ? f[b] : 0, sm[b] * .45); ref.push(sm = o); }
  const top = new Float32Array(NB); ref.forEach(f => { for (let b = 0; b < NB; b++) if (f[b] > top[b]) top[b] = f[b]; });
  const lg = (v, b, t) => Math.log(v[b] + t), nz = b => noise[b] * 2 + 1e-9, ez = b => top[b] * 1e-3 + 1e-9;
  const X = H.map(h => Float32Array.from(h.m, (_, b) => lg(h.m, b, nz(b)))), Y = ref.map(f => Float32Array.from(f, (_, b) => lg(f, b, ez(b))));
  // на сколько блоков микрофон опаздывает: где рисунки совпали лучше всего
  let best = -2, D = 0; const all = [];
  for (let d = 0; d < S - 2; d++) {
    let c = 0, xx = 1e-6, yy = 1e-6;
    for (let b = 0; b < NB; b++) { let mx = 0, my = 0; for (let t = 0; t < n; t++) { mx += X[t][b]; my += Y[t + S - d][b]; } mx /= n; my /= n; for (let t = 0; t < n; t++) { const x = X[t][b] - mx, y = Y[t + S - d][b] - my; c += x * y; xx += x * x; yy += y * y; } }
    c /= Math.sqrt(xx * yy); all.push(c); if (c > best) { best = c; D = d; }
  }
  const fm = (t, b) => { let v = 0; for (let k = D - 1; k <= D + 1; k++) { const f = ref[t + S - k]; if (f && f[b] > v) v = f[b]; } return v; };
  // обычная доля динамика в каждой полосе: середина по всей записи
  const hm = [], he = []; for (let b = 0; b < NB; b++) { const a = [], c = []; for (let t = 0; t < n; t++) { const f = fm(t, b); if (f > top[b] * .003) { a.push(H[t].m[b] / f); c.push(H[t].e[b] / f); } } hm.push(mid(a)); he.push(mid(c)); }
  // чистый перевод без людей уже был: доля динамика не может вдруг вырасти, выросла — это человек
  if (norm) for (let b = 0; b < NB; b++) { hm[b] = Math.min(hm[b], norm.hm[b] * 2.5); he[b] = Math.min(he[b], norm.he[b] * 2.5); }
  const mx = new Float32Array(NB), my = new Float32Array(NB); for (let b = 0; b < NB; b++) { for (let t = 0; t < n; t++) { mx[b] += X[t][b] / n; my[b] += Y[t + S - D][b] / n; } }
  const cxy = [], cxx = [], cyy = []; for (let t = 0; t < n; t++) { let c = 0, x2 = 0, y2 = 0; for (let b = 0; b < NB; b++) { const x = X[t][b] - mx[b], y = Y[t + S - D][b] - my[b]; c += x * y; x2 += x * x; y2 += y * y; } cxy.push(c); cxx.push(x2); cyy.push(y2); }
  // телефон двигают в руке: все полосы сразу громче или тише. Общий сдвиг громкости считаем отдельно, рисунок от него не меняется
  const lift = H.map((h, t) => { const a = []; for (let b = 0; b < NB; b++) { const f = fm(t, b) * hm[b]; if (f > noise[b] * 2 + 1e-9) a.push(Math.log((h.m[b] + 1e-9) / f)); } return a.length > 5 ? mid(a) : 0; });
  const sum = (a, t, r) => { let s = 0; for (let k = Math.max(0, t - r); k <= Math.min(n - 1, t + r); k++) s += a[k]; return s; };
  // то же совпадение рисунка, но в окне полсекунды и без оглядки на громкость
  const near = t => {
    const a = Math.max(0, t - 8), e = Math.min(n, t + 9); let c = 0, xx = 1e-6, yy = 1e-6;
    for (let b = 0; b < NB; b++) { let u = 0, v = 0; for (let k = a; k < e; k++) { u += X[k][b]; v += Y[k + S - D][b]; } u /= e - a; v /= e - a; for (let k = a; k < e; k++) { const x = X[k][b] - u, y = Y[k + S - D][b] - v; c += x * y; xx += x * x; yy += y * y; } }
    return c / Math.sqrt(xx * yy);
  };
  return { D, best, hm, he, score: H.map((h, t) => {
    const g = Math.exp(Math.max(-2, Math.min(2.2, sum(lift, t, 6) / (Math.min(n - 1, t + 6) - Math.max(0, t - 6) + 1)))); let sg = 0;
    let sm = 0, se = 0, xm = 0, xe = 0, pm = 0, pe = 0, qm = 0, qe = 0;
    for (let b = 0; b < NB; b++) {
      const f = fm(t, b), z = noise[b] * 4 + 1e-9, um = z + 3 * hm[b] * f, ue = z + 3 * he[b] * f;
      if (h.m[b] > z + 3 * hm[b] * f * g) sg++;
      if (h.m[b] > um) { sm++; xm += Math.min(3, Math.log(h.m[b] / um)); } if (h.e[b] > ue) { se++; xe += Math.min(3, Math.log(h.e[b] / ue)); }
      pm += h.m[b]; qm += um; pe += h.e[b]; qe += ue;
    }
    return [sm / NB, se / NB, xm / NB, xe / NB, Math.max(-2, Math.min(3, Math.log(pm / qm))), Math.max(-2, Math.min(3, Math.log(pe / qe))), sum(cxy, t, 8) / Math.sqrt(sum(cxx, t, 8) * sum(cyy, t, 8) + 1e-6), sg / NB, near(t), best];
  }) };
}
/* Решение по каждому блоку. Веса подобраны на тысяче озвучек со 180 придуманными телефонами: хрип, громкость, автоусиление,
   телефон двигают в руке, скачки задержки, гулкая комната, рынок. Признаки берутся за миг, за 0,35 с и за секунду вокруг. */
const WT = [.021, -.302, .265, -.072, -.058, .133, -.409, -.055, .073, -.062, -1.067, .245, -.013, -.024, .183, .078, -.161, -2.369, 1.625, 2.282, .135, 1.481, -.256, .488, -2.842, -2.156, -2.438, -.472, 2.869];
function pick(v) {
  const x = v.score, n = x.length, o = new Uint8Array(n), z = new Float32Array(n);
  for (let t = 0; t < n; t++) { let s = WT[27] * v.best + WT[28]; [0, 5, 14].forEach((r, g) => { const a = Math.max(0, t - r), b = Math.min(n, t + r + 1); for (let f = 0; f < 9; f++) { let m = 0; for (let k = a; k < b; k++) m += x[k][f]; s += WT[g * 9 + f] * m / (b - a); } }); z[t] = s; }
  for (let t = 0; t < n; t++) {
    if (z[t] < 0) continue;
    let e = t, sure = 0; while (e < n && z[e] >= 0) { if (z[e] >= 2) sure++; e++; }
    // четверть секунды уверенной речи; в самом конце, где человек ещё говорит, хватит и меньше
    if (sure >= (e === n ? 5 : 8)) o.fill(1, Math.max(0, t - 5), Math.min(n, e + 5));
    t = e;
  }
  return o;
}
/* Сообщения: { new } — новый разговор, { pcm, ref } — 0,1 с микрофона и динамика (16 кГц).
   В ответ { list } — готовые кадры или { hold } — звучит перевод, копим.
   over — среди кадров есть сказанное поверх перевода, echo — как слышен динамик: совпадение рисунка и задержка. */
function Desk(post) {
  const echo = new Echo(), m = new Float32Array(B), r = new Float32Array(B), out = new Int16Array(1600), FR = 4096, fr = new Array(FR);
  let k = 0, n = 0, q = 0, lastRef = -1e9, held = null, quiet = [], noise = new Float32Array(NB), list = [], norm = null, tail = 34, over = false, info = null, mute = 0;
  const put = e => { for (let j = 0; j < B; j++) { out[n++] = e ? Math.max(-1, Math.min(1, e[j])) * 32767 : 0; if (n === 1600) { n = 0; list.push(out.slice()); } } };
  function release() {
    const H = held, q0 = q - H.length; held = null;
    const v = Judge(H, i => fr[(q0 + i + FR) % FR], noise, norm);
    // перевод звучал, а в микрофоне было тихо: телефон себя не слышит (наушники), любая речь — человека
    const sound = H.filter(h => { let c = 0; for (let b = 0; b < NB; b++) if (h.m[b] > noise[b] * 6 + 1e-9) c++; return c > 5; }).length;
    if (sound < H.length * .08) { mute = Math.min(3, mute + 1); return; }
    if (v.best > .5) mute = 0;
    if (v.best > .5) { tail = Math.min(34, v.D + 12); info = { best: v.best, lag: Math.round(v.D * 32) }; }
    // рисунок динамика в записи не нашёлся, хотя телефон себя слышит, — судить не по чему, молчим
    const keep = v.best < .35 && !mute ? new Uint8Array(H.length) : pick(v);
    if (keep.indexOf(1) < 0 && v.best > .7) norm = { hm: v.hm, he: v.he };
    let i = keep.indexOf(1); if (i < 0) return;
    over = i < lastRef - q0 + v.D - 3;
    for (let gap = 0; i < H.length; i++) { gap = keep[i] ? 0 : gap + 1; if (gap <= 32) put(keep[i] ? H[i].a : null); }
  }
  return d => {
    if (d.new) { k = n = 0; lastRef = -1e9; held = norm = info = null; tail = 34; mute = 0; return; }
    list = []; over = false;
    for (let i = 0; i < d.pcm.length; i++) {
      m[k] = d.pcm[i] / 32768; r[k++] = d.ref ? d.ref[i] : 0;
      if (k < B) continue;
      k = 0; let far = 0; for (let j = 0; j < B; j++) far += r[j] * r[j];
      if (far > B * 1e-6) lastRef = q;
      fr[q % FR] = far ? bands(r) : null; q++;
      if (echo.due) { echo.due = false; echo.find(); }
      const e = echo.run(m, r);
      if (q - lastRef <= tail) { (held = held || []).push({ a: Float32Array.from(e), m: bands(m), e: bands(e) }); if (held.length > 1800) held.shift(); continue; }
      if (held) release();
      quiet.push(bands(m)); if (quiet.length > 90) quiet.shift();
      if (q % 8 === 0) for (let b = 0; b < NB; b++) noise[b] = mid(quiet.map(x => x[b]), .2);
      put(e);
    }
    post(held && !list.length ? { hold: true, echo: info } : { list, over, echo: info });
  };
}
if (typeof importScripts === "function") { const on = Desk(x => postMessage(x)); onmessage = e => on(e.data); }
if (typeof module !== "undefined") module.exports = { Echo, Desk, Judge, pick, B, NB };
