/* Свои рисунки вместо смайликов: персонажи, сцена главного экрана, значки тем. Всё — SVG, без загрузок из сети.
   ART.person("dima", { look: 1 }) — по пояс, viewBox 240×260; look: -1 смотрит влево, 1 вправо.
   ART.face("dima") — то же в круге, для аватаров. ART.topic("🏠") — значок темы. */
const ART = (() => {
  let uid = 0;
  const person = PEOPLE_ART, BG = { dima: ["#FFE9C9", "#F9C795"], anya: ["#FBEFD2", "#C9DDB4"], guest: ["#FFE3D0", "#F2B79C"] };
  const bust = (k, o) => `<svg class="bust" viewBox="0 0 240 260" aria-hidden="true">${person(k, o)}</svg>`;
  const face = k => { const id = "fc" + ++uid; return `<svg class="face" viewBox="0 0 120 120" aria-hidden="true"><clipPath id="${id}"><circle cx="60" cy="60" r="60"/></clipPath><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BG[k][0]}"/><stop offset="1" stop-color="${BG[k][1]}"/></linearGradient><g clip-path="url(#${id})"><path d="M0 0h120v120H0z" fill="url(#${id}b)"/><g transform="translate(-18 1) scale(.65)">${person(k)}</g></g></svg>`; };

  /* Горы. Свет падает справа, где солнце: правый склон светлый, левый в тени, чем дальше, тем больше дымки.
     Весь курс — одна тропа к вершине: каждая тема — шаг, пройденное светится, на текущем шаге портрет, наверху флаг.
     Рисунок случайный, но всегда одинаковый. */
  const rnd = seed => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const f1 = v => +v.toFixed(1), P = a => a.map(p => f1(p[0]) + " " + f1(p[1])).join("L");
  // одна гора: x, y — вершина, hw — полуширина, b — подножие
  function mount(x, y, hw, b, c, seed) {
    const R = rnd(seed * 911 + 7), H = b - y, n = 14; for (let k = 0; k < 4; k++) R();
    const side = m => { const a = [[x, y]]; for (let k = 1; k <= n; k++) { const t = k / n; a.push([x + m * hw * (Math.pow(t, 1.12) + (k < n ? (R() - .5) * .07 : 0)), y + H * (t + (k < n ? (R() - .5) * .035 : 0))]); } return a; };
    const L = side(-1), G = side(1), S = [[x, y]];
    for (let k = 1; k <= n; k++) { const t = k / n; S.push([x + hw * ((k % 2 ? .1 : -.05) * (.4 + t) + (R() - .5) * .07 + t * .06), y + H * t]); }
    const at = (a, t) => { const q = t * n, k = Math.min(n - 1, q | 0), d = q - k; return [a[k][0] + (a[k + 1][0] - a[k][0]) * d, a[k][1] + (a[k + 1][1] - a[k][1]) * d]; };
    let o = `<path d="M${P(L)}L${P(S.slice().reverse())}z" fill="${c.shade}"/><path d="M${P(S)}L${P(G.slice().reverse())}z" fill="${c.lit}"/>`;
    // отроги: от гребня вниз, на светлой стороне тень, на тёмной свет
    [[1, .2, .62, .5], [1, .4, .86, .42], [1, .56, 1, .62], [-1, .16, .58, .5], [-1, .36, .84, .45], [-1, .54, 1, .66]].forEach(([m, t0, t1, u]) => {
      const a = at(S, t0), e = at(S, t1), g = at(m > 0 ? G : L, t1), z = [e[0] + (g[0] - e[0]) * u, e[1]], mid = [(a[0] + z[0]) / 2 + m * hw * .03, (a[1] + z[1]) / 2 - H * .02], w = hw * .13;
      o += `<path d="M${P([a, mid, z, [z[0] - m * w * 1.300, z[1] + H * .01], [mid[0] - m * w * .5, mid[1] + H * .06]])}z" fill="${m > 0 ? c.shade : c.lit}" opacity="${m > 0 ? .5 : .28}"/>`;
    });
    if (c.snow) {
      const cap = (E, m) => { const top = [], low = [], K = 7, h = c.snow; for (let k = 0; k <= K; k++) top.push(at(E, k / K * h)); const e = at(E, h), v = at(S, h * .92);
        for (let k = 1; k < 6; k++) { const t = k / 6; low.push([e[0] + (v[0] - e[0]) * t, e[1] + (v[1] - e[1]) * t + H * (k % 2 ? .06 : -.05) * (.7 + R() * .6)]); }
        const sp = []; for (let k = K; k > 0; k--) sp.push(at(S, k / K * h * .92)); return `<path d="M${P(top.concat(low, sp))}z" fill="${m > 0 ? "#FFFBF2" : "#C9D3DF"}"/>`; };
      o += cap(L, -1) + cap(G, 1);
    }
    return o;
  }
  // ель: ярусы с опущенными лапами, правая сторона светлее
  function fir(x, y, h, R) {
    const w = h * (.2 + R() * .06), T = [0, .3, .52, .76, 1]; let l = `M${f1(x)} ${f1(y - h)}`, back = "";
    for (let k = 1; k < 5; k++) { const yy = y - h + h * T[k] * .93, ww = w * (.32 + k * .19); l += `L${f1(x - ww)} ${f1(yy + h * .03)}L${f1(x - ww * .45)} ${f1(yy - h * .02)}`; back = `L${f1(x + ww * .45)} ${f1(yy - h * .02)}L${f1(x + ww)} ${f1(yy + h * .03)}` + back; }
    // справа налево собрано снизу вверх
    let rt = ""; for (let k = 4; k > 0; k--) { const yy = y - h + h * T[k] * .93, ww = w * (.32 + k * .19); rt += `L${f1(x + ww * .45)} ${f1(yy - h * .02)}L${f1(x + ww)} ${f1(yy + h * .03)}L${f1(x + ww * .3)} ${f1(yy - h * .12)}`; }
    const st = `L${f1(x - w * .1)} ${f1(y)}V${f1(y + h * .06)}H${f1(x + w * .1)}V${f1(y)}`;
    return [l + st + rt + "z", `M${f1(x)} ${f1(y - h)}L${f1(x)} ${f1(y - h * .05)}` + rt + "z"];
  }
  // холм: плавная линия, лес по гребню густеет рощами
  function hill(w, h, y, amp, c, seed, th, dens) {
    const R = rnd(seed * 577 + 31); for (let k = 0; k < 4; k++) R();
    const a = R() * 6, b = R() * 6, fy = x => y - amp * (.6 * Math.sin(x / w * 4.1 + a) + .3 * Math.sin(x / w * 9.3 + b) + .1 * Math.sin(x / w * 21 + a)), id = "hl" + ++uid;
    let d = `M-20 ${f1(fy(-20))}`; for (let x = -10; x <= w + 20; x += 10) d += `L${x} ${f1(fy(x))}`;
    let dark = "", lit = "";
    for (let x = -8; x < w + 8; x += th * (.26 + R() * .3)) {
      const g = .5 + .5 * Math.sin(x / w * 13 + b * 2); if (R() > dens * (.25 + g)) continue;
      const q = th * (.55 + R() * .55) * (.7 + g * .4), t = fir(x, fy(x) + th * .16 + R() * th * .2, q, R); dark += t[0]; lit += t[1];
    }
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><path d="${dark}" fill="${c[2]}"/><path d="${lit}" fill="${c[3]}" opacity=".75"/><path d="${d}V${h}H-20z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="#FFF3D0" stroke-opacity=".28" stroke-width="1.200"/>`;
  }
  const haze = (w, y, h, o) => { const id = "hz" + ++uid; return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky2)" stop-opacity="0"/><stop offset="1" style="stop-color:var(--sky2)" stop-opacity="${o}"/></linearGradient><path d="M-20 ${f1(y)}H${w + 20}V${f1(y + h)}H-20z" fill="url(#${id})"/>`; };
  const cloud = (x, y, k, o) => `<path transform="translate(${x} ${y}) scale(${k})" opacity="${o}" d="M-44 8C-52 8-54-2-45-4-45-14-31-18-24-11-19-24 2-25 8-12 16-20 31-15 30-4 41-6 48 6 38 8z" fill="#FFFDF8"/>`;
  const FAR = { lit: "#DCD3BC", shade: "#B9C2B8" }, MID = { lit: "#C3C7A3", shade: "#8FA998" }, TOP = { lit: "#C9B892", shade: "#7F9A90", snow: .36 };
  const H1 = ["#9DBB86", "#BFD0A3", "#7FA578", "#A9C48C"], H2 = ["#6A9C73", "#86AE7E", "#4C8466", "#7FAE77"], H3 = ["#3B7C5F", "#4C8A67", "#2A664F", "#5A9670"], H4 = ["#1F5142", "#1C4A3B", "#1A4537", "#347058"];

  // o: { w, h, top: вершина, ground: передний план, states: [2, 1, 0], sun: [x, y, r], who }
  const memo = new Map();
  function land(o) {
    const k = JSON.stringify(o); if (!memo.has(k)) memo.set(k, draw(o));
    return memo.get(k);
  }
  function draw(o) {
    const { w, h, top, ground } = o, H = ground - top, id = "ld" + ++uid, X = w * .56, y = k => top + H * k, z = Math.max(.5, H / 240);
    let g = mount(w * .1, y(.3), w * .3, y(.8), FAR, 3) + mount(w * .92, y(.24), w * .32, y(.8), FAR, 5) + mount(w * .34, y(.36), w * .22, y(.8), FAR, 8) + haze(w, y(.4), H * .4, .85)
      + mount(w * .24, y(.3), w * .3, y(.86), MID, 11) + mount(w * .86, y(.34), w * .28, y(.86), MID, 14) + mount(X, top, w * .4, y(.9), TOP, 21) + haze(w, y(.42), H * .42, .8)
      + hill(w, h, y(.64), H * .05, H1, 2, 15 * z, .8) + haze(w, y(.66), H * .14, .4) + hill(w, h, y(.76), H * .055, H2, 5, 22 * z, .8) + hill(w, h, y(.88), H * .05, H3, 9, 30 * z, .7);
    const front = hill(w, h, y(1), H * .035, H4, 12, 44 * z, .4);
    let trail = "", pin = "";
    if (o.states) {
      const n = o.states.length, cur = o.states.indexOf(1), done = cur < 0 ? (o.states.every(x => x === 2) ? n : 0) : cur, sub = 10;
      // чем выше, тем меньше шаг и уже петли — так тропа уходит вдаль
      const pt = t => { const v = 1 - Math.pow(1 - t, 1.350); return [w * .3 + (X - w * .3) * v + Math.sin(v * 13.200) * w * .2 * Math.pow(1 - v, .9), y(.985) - (y(.985) - top - 3) * v]; };
      const seg = (a, b) => { const q = []; for (let k = 0; k <= sub; k++) q.push(pt(a + (b - a) * k / sub)); return "M" + P(q); };
      for (let k = 0; k < n; k++) { const t = k / n, sw = f1(4.500 * (1 - t) + 1.300), d = seg(t, (k + 1) / n); trail += `<path d="${d}" fill="none" stroke="#5B4A2C" stroke-opacity=".22" stroke-width="${f1(sw + 2)}" stroke-linecap="round" transform="translate(0 1)"/><path d="${d}" fill="none" stroke="${k < done ? "#FFA25E" : "#FFF6E4"}" stroke-width="${sw}" stroke-linecap="round"/>`; }
      for (let k = 0; k < n; k++) { const q = pt(k / n), rr = 4.200 * (1 - k / n) + 1.300; trail += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(rr)}" fill="${k < done ? "#FFF6E4" : "#D9C8A0"}" stroke="${k < done ? "#F07E3E" : "#8C7B54"}" stroke-width="${f1(rr * .42)}"/>`; }
      trail += `<path d="M${f1(X)} ${f1(top + 2)}v-24" stroke="#5B4030" stroke-width="2" stroke-linecap="round"/><path d="M${f1(X + 1)} ${f1(top - 22)}c6-3 10 3 17 0l-3 6 3 6c-7 3-11-3-17 0z" fill="#E4513F"/>`;
      if (cur >= 0 && o.who) { const q = pt(cur / n), px = Math.max(34, Math.min(w - 34, q[0])); pin = `<ellipse cx="${f1(px)}" cy="${f1(q[1] + 1)}" rx="9" ry="3" fill="#23332B" opacity=".3"/><g transform="translate(${f1(px)} ${f1(q[1])})"><path d="M0 0C-7-10-26-17-26-38a26 26 0 0 1 52 0C26-17 7-10 0 0z" fill="#fff"/><svg x="-22.500" y="-60.500" width="45" height="45" viewBox="0 0 120 120">${face(o.who)}</svg></g>`; }
    }
    const s = o.sun ? `<radialGradient id="${id}g"><stop offset="0" style="stop-color:var(--sun1)" stop-opacity=".8"/><stop offset=".4" style="stop-color:var(--sun1)" stop-opacity=".28"/><stop offset="1" style="stop-color:var(--sun1)" stop-opacity="0"/></radialGradient><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sun1)"/><stop offset="1" style="stop-color:var(--sun2)"/></linearGradient><circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="${o.sun[2] * 3.200}" fill="url(#${id}g)"/><circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="${o.sun[2]}" fill="url(#${id}s)"/>${cloud(o.sun[0] + 34, o.sun[1] + 24, .8, .85)}${cloud(w * .16, top + 20, .75, .7)}<path d="M${f1(w * .3)} ${f1(top - 6)}q5-5 8 0 4-5 8 0M${f1(w * .37)} ${f1(top + 7)}q4-4 6 0 3-4 6 0" fill="none" stroke="#6B6A5C" stroke-width="1.400" stroke-linecap="round" opacity=".7"/>` : "";
    // солнце и горы — разные слои: при наклоне телефона они сдвигаются по-разному, и появляется глубина
    const layer = (cls, x) => `<svg class="land ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${x}</svg>`;
    return (s ? layer("l-sun", s) : "") + layer("l-hill", g + front + trail + pin);
  }
  // пейзаж переводчика: дальние горы за спинами собеседников и лес перед ними
  const strip = x => `<svg viewBox="0 0 390 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${x}</svg>`;
  const live = [
    strip(mount(40, 40, 110, 120, FAR, 3) + mount(330, 34, 120, 120, FAR, 5) + haze(390, 60, 60, .8) + mount(196, 16, 130, 124, TOP, 21) + haze(390, 58, 62, .85) + hill(390, 130, 96, 7, H1, 2, 13, .8)),
    strip(hill(390, 130, 108, 5, H2, 5, 17, .8) + hill(390, 130, 121, 4, ["#2F6E55", "#2F6E55", "#275F4A", "#4C8A67"], 9, 22, .55))
  ];

  // значки тем: линия + мятная заливка (класс m)
  const T = {
    "👋": '<path class="m" d="M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M9 8.500h.01M15 8.500h.01M8.500 11.500q3.500 2.500 7 0"/>',
    "🔤": '<rect class="m" x="3" y="4" width="18" height="16" rx="3"/><path d="M6.500 16l2.500-8 2.500 8M7.500 13.500h3M14.500 8v8M14.500 8h1.500a2 2 0 0 1 0 4h-1.500M16 12a2 2 0 0 1 0 4h-1.500"/>',
    "🙋": '<path class="m" d="M5 21c0-5 2.500-8 7-8s7 3 7 8z"/><circle cx="12" cy="7.500" r="3.500"/><path d="M19 13V5"/>',
    "❓": '<circle class="m" cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.8.400-1 .9-1 1.700M12 16.500h.01"/>',
    "🌍": '<circle class="m" cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.500 6 3.500 9S15 18 12 21M12 3c-3 3-3.500 6-3.500 9S9 18 12 21"/>',
    "🔢": '<rect class="m" x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/>',
    "💵": '<rect class="m" x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.800"/><path d="M6 9.500v5M18 9.500v5"/>',
    "🎒": '<path class="m" d="M5 11a7 7 0 0 1 14 0v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9.500 4.500V3h5v1.500M8 21v-6h8v6M8 17.500h8M10 9.500h4"/>',
    "👨‍👩‍👧": '<path class="m" d="M2.500 20c0-5 2-8 5-8s4.500 2 4.500 4c0-2 1.500-4 4.500-4s5 3 5 8z"/><circle cx="7.500" cy="7" r="3"/><circle cx="16.500" cy="7" r="3"/><circle cx="12" cy="14" r="2"/>',
    "🎨": '<path class="m" d="M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500-.8-1.700.5-3 2-3H18c2 0 3-1.500 3-3.500C21 6.500 17 3 12 3z"/><path d="M8 9h.01M12.500 7h.01M16.500 9.500h.01M7 13.500h.01" stroke-width="2.800"/>',
    "⏰": '<circle class="m" cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M3.500 6.500l3-3M20.500 6.500l-3-3"/>',
    "👩‍💼": '<path class="m" d="M2.500 20c0-5 2-7 5-7s5 2 5 7zM12.500 20c0-5 1-7 4-7s5 2 5 7z"/><circle cx="7.500" cy="8" r="3"/><circle cx="16.500" cy="8" r="3"/><path d="M13.500 7.500c.5-3 5.500-3 6 0"/>',
    "📅": '<rect class="m" x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    "🍜": '<path class="m" d="M3 11h18a9 8.500 0 0 1-6 8.500V21H9v-1.500A9 8.500 0 0 1 3 11z"/><path d="M8.500 8q-1.500-1.500 0-3t0-2.500M12.500 8q-1.500-1.500 0-3t0-2.500M16.500 8q-1.500-1.500 0-3"/>',
    "🏠": '<path class="m" d="M4 11l8-7 8 7v9H4z"/><path d="M2.500 12.500L12 4l9.500 8.500M10 20v-5.500h4V20"/>',
    "💪": '<path class="m" d="M4 8.500h3.500v7H4zM16.500 8.500H20v7h-3.500z"/><path d="M7.500 12h9M2 10.500v3M22 10.500v3"/>',
    "🗺": '<path class="m" d="M3 6.500l6-2.500 6 2.500L21 4v13.500L15 20l-6-2.500L3 20z"/><path d="M9 4v13.500M15 6.500V20"/>',
    "🛍": '<path class="m" d="M5 8h14l1 13H4z"/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>',
    "🎬": '<path class="m" d="M3 10h18v10H3z"/><path d="M3 10l1-5 16-1 1 6M8.500 4.700L7 10M14.500 4.300L13 10M10.500 13v4l3.500-2z"/>',
    "🎣": '<path class="m" d="M3 12c3-5 9-6 13-1l5-3.500v9L16 13c-4 5-10 4-13-1z"/><path d="M7.500 11h.01M11 9.500q1.500 2.500 0 5"/>',
    "⏪": '<circle class="m" cx="12.500" cy="12.500" r="8"/><path d="M12.500 8v4.500H9M4.500 4.500v4h4"/>',
    "📖": '<path class="m" d="M12 6.500C9.500 4.500 6 4 3 4.500v14c3-.5 6.500 0 9 2 2.500-2 6-2.500 9-2v-14c-3-.5-6.500 0-9 2z"/><path d="M12 6.500v14M6 9h3M6 12.500h3M15 9h3M15 12.500h3"/>',
    "🚀": '<path class="m" d="M12 2.500c4 3 5 7 4 12.500H8C7 9.500 8 5.500 12 2.500z"/><circle cx="12" cy="9" r="1.800"/><path d="M8 11l-3 4v3l3.500-2M16 11l3 4v3l-3.500-2M10.500 18.500v2M13.500 18.500v2"/>',
    "🩺": '<path class="m" d="M12 20.500C5 16 3 12.500 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-2 7-9 11.500z"/><path d="M3.500 12H8l1.500-3 3 6 1.500-3h6.500"/>',
    "🌦": '<circle class="m" cx="9" cy="8.500" r="4"/><path d="M9 2v.5M2.500 8.500H3M4.500 4l.4.400M13.500 4l-.4.400"/><path class="w" d="M8 19a3.500 3.500 0 0 1 0-7 5 5 0 0 1 9.500 1 3 3 0 0 1 .5 6z"/>',
    "🎂": '<path class="m" d="M4 12.500h16V20H4z"/><path d="M4 15.500q2 2 4 0t4 0 4 0 4 0M2.500 20h19M8 12.500V9M12 12.500V9M16 12.500V9M8 6h.01M12 6h.01M16 6h.01"/>',
    "💻": '<rect class="m" x="4.500" y="5" width="15" height="10.500" rx="1.500"/><path d="M2.500 19h19M10 8.500L8 10.300l2 1.800M14 8.500l2 1.800-2 1.800"/>',
    "⚙️": '<circle class="m" cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2.300"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
    "🔑": '<circle class="m" cx="8" cy="8.500" r="5"/><path d="M11.500 12l8.500 8.500M16 16.500l2.500-2.500M8 8.500h.01"/>',
    "🧭": '<circle class="m" cx="12" cy="12" r="9"/><path class="w" d="M15.500 8.500l-2 5-5 2 2-5z"/>',
    "🛒": '<path class="m" d="M6 7h15l-2 8H8z"/><path d="M2.500 4H5l3 11h11M9.500 19h.01M17 19h.01" /><path d="M9.500 19h.01M17 19h.01" stroke-width="3"/>',
    "🧸": '<circle class="m" cx="6.500" cy="6.500" r="3"/><circle class="m" cx="17.500" cy="6.500" r="3"/><circle class="m" cx="12" cy="13" r="8"/><path d="M9 11.500h.01M15 11.500h.01M10 15.500q2 1.500 4 0"/>',
    "🍎": '<path class="m" d="M12 8c-3-2-8-1-8 5 0 4 2.500 8 5 8 1.200 0 2-.6 3-.6s1.800.6 3 .6c2.500 0 5-4 5-8 0-6-5-7-8-5z"/><path d="M12 8c0-2 1-4 3-5"/>',
    "📚": '<path class="m" d="M4 16h16v4.500H4z"/><path d="M5.500 11.500h13V16h-13zM4.500 7h12v4.500h-12zM8 16v4.500M9.500 11.500V16M8 7v4.500"/>',
    "🏆": '<path class="m" d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8.500 20.500h7"/>'
  };
  const topic = e => T[e] ? `<svg class="tp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${T[e]}</svg>` : e;
  return { bust, face, land, live, topic };
})();
