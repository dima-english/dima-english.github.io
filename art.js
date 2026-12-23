/* Картинки приложения: люди и пейзаж лежат в папке img, значки тем нарисованы здесь.
   ART.bust("dima", { look: 1 }) — по пояс; look: -1 — смотрит влево. Поверх лица лежат ещё два кадра: закрытые глаза (класс blink) и открытый рот (класс say).
   ART.face("dima") — аватар в круге. Собеседники: vi-f, vi-m, zh-f, zh-m, en-f, en-m (язык и пол).
   ART.hiker("dima") — силуэт путника с рюкзаком, стоит ногами в точке (32, 92) поля 64×96; второй параметр true — идёт влево.
   ART.trail(states, who) — пейзаж главного экрана с тропой к вершине. ART.wide() — широкий пейзаж без тропы. */
const ART = (() => {
  // sync: картинка появляется вместе с экраном, а не кадром позже
  const pic = (f, cls) => `<img class="${cls}" src="img/${f}.webp" alt="" draggable="false" decoding="sync">`;
  const bust = (k, o = {}) => `<span class="bust${o.look < 0 ? " flip" : ""}" data-k="${k}" aria-hidden="true">${pic(k, "b0")}${pic(k + "-b", "lid")}${pic(k + "-m", "mB")}</span>`;
  const face = k => pic(k + "-f", "face f-" + k);
  // пейзаж есть в трёх вариантах: день, вечер, ночь; верх неба прозрачный, под ним цвет времени суток из style.css
  const hour = f => f + ({ dusk: "-dusk", night: "-night" }[document.documentElement.dataset.sky] || "");
  const wide = () => pic(hour("land-h"), "land pnt"), tall = () => pic(hour("land-v"), "pnt");
  // заранее раскодировать, чтобы первое открытие экрана не подвисало
  const warm = list => Promise.all(list.flatMap(k => /^land/.test(k) ? [hour(k)] : [k, k + "-b", k + "-m", k + "-f"]).map(f => { const i = new Image(); i.src = `img/${f}.webp`; return i.decode().catch(() => {}); }));

  // силуэт сбоку, шагает туда, куда ведёт тропа: тёмная фигура и тонкий тёплый край со стороны света
  function hiker(who, left) {
    const st = (d, w) => `<path d="${d}" fill="none" stroke-width="${w}"/>`, girl = who === "anya";
    // ноги: бедро шире, голень уже; ботинки
    const legs = `<path d="M27.500 47c-.500 7-1 12-3.500 18.500L17.500 82l5 2.800L31.500 68c2-5 3.500-10 4.500-15z"/><path d="M32 48c3 7 7.500 11 8.300 18.500L39.800 86h5.600l1.900-19.500C47 59 43.500 53 41.500 46z"/><path d="M16.800 80.500l6.700 3.700-1.700 4.300c-3.300.700-6.700-1-8.500-3.300zM39.300 85h6.600c1.300 1.900 4 2.300 5.700 3.600.900.700.6 2.400-.7 2.400H39.300z"/>`;
    const body = legs + (girl ? `<path d="M27.500 22c4-3 10.500-3 13.800.3 1.700 5.700.200 11 1 16l3.700 12.500c-6 3-15.500 3-21 0l3-12.500c-.500-5-2-11-.5-16.300z"/>` : `<path d="M26 22.300c4.500-3.500 13-3.500 16.500.4 1.500 6.300-.200 13-.200 19.300l.4 8.500c-4.700 2-11.200 2-15.700 0l.5-8.500c-.500-6.500-3.200-13.500-1.500-19.700z"/>`)
      + `<path d="M39 24.500c2-1.800 4.200-1.200 5.200.8l4.600 8.200 6-2.600c2.600-.800 3.700 2.300 1.500 3.500l-7.300 3.700c-1.600.7-3 .2-3.900-1.200L39.300 29z"/>` + st("M55.300 24.500l4.200 66", 1.300)
      + `<path d="M15.500 26c.4-3 2.300-4.500 5.200-4.300l5.800.6c2.300.3 3.300 1.600 3.200 4L28.800 43c-.200 2.700-1.700 4-4.300 3.700l-6.700-.7c-2.600-.3-3.900-1.800-3.700-4.400z"/><rect x="15.500" y="16.500" width="14.500" height="5" rx="2.500" transform="rotate(6 22 19)"/><path d="M32.200 15.500h5.200l1 7.500h-7z"/><path d="M30.200 10.500c.200-4 2.700-6.300 5.800-6.300 3.300 0 5.300 2.300 5.300 5.500 0 .9.900 1.700.8 2.300-.1.500-.8.500-.9.900-.3 2.600-1.600 4.500-4.200 4.500-4 0-7-2.700-6.800-6.900z"/>`
      + (girl ? `<path d="M29.500 11.500C28.500 6 32 2.500 36.300 2.700c3 .1 5 1.900 5.300 4.600-3.300.2-4.700 2-5.400 4.700-.8 3.500-2.400 5-4.200 4.500-1.500-.500-2.200-2.700-2.500-5z"/>` + st("M31 15c-2.500 3.500-1.500 6.500-3.500 10.500s-1 5.500-2.500 9", 3) : `<path d="M29.700 11c-1.200-4.800 1.900-8.700 6.300-8.700 2.800-.900 5.900.7 6.100 3.300.1.900-.200 1.700-.7 2.300-2.800-.400-4.300.6-4.900 2.700-.6 2.700-2.400 4.300-4.200 3.900-1.400-.300-2.200-1.600-2.600-3.500z"/>`);
    const turn = left ? " matrix(-1 0 0 1 64 0)" : "";
    return `<svg class="hk" viewBox="0 0 64 96" aria-hidden="true"><ellipse cx="33" cy="91.500" rx="25" ry="3.600" fill="#0B1F18" opacity=".38"/><g stroke-linecap="round" stroke-linejoin="round"><g fill="#FFDCA6" stroke="#FFDCA6" transform="translate(.9 -.5)${turn}">${body}</g><g fill="#17362C" stroke="#17362C" transform="${turn}">${body}</g></g></svg>`;
  }

  /* Тропа идёт по нарисованной дороге, а за лесом поднимается на гору. Точки сняты с картинки (756×1344).
     Весь курс — одна тропа: каждая тема — шаг, пройденное светится, на текущем шаге путник, наверху флаг. */
  const W = 756, H = 1344, ROAD = [[205, 1022], [262, 1002], [330, 985], [402, 972], [452, 950], [446, 928], [398, 916], [330, 912], [283, 905], [264, 890], [292, 876], [350, 868], [400, 860], [424, 843], [396, 830], [356, 822], [344, 811], [370, 803], [404, 795], [414, 786],
    [416, 760], [402, 728], [418, 696], [396, 664], [424, 632], [392, 602], [420, 574], [388, 548], [408, 522], [380, 500], [396, 478], [386, 462], [391, 449]];
  const line = (() => { // плавная кривая через точки
    const out = [], n = ROAD.length, at = k => ROAD[Math.max(0, Math.min(n - 1, k))];
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < 8; s++) {
      const t = s / 8, [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)], f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
    out.push(ROAD[n - 1]);
    // вблизи шаг длиннее, вдали короче: так тропа уходит вглубь
    let sum = 0; const len = out.map((p, k) => k ? sum += Math.hypot(p[0] - out[k - 1][0], p[1] - out[k - 1][1]) / near(p[1]) : 0);
    return out.map((p, k) => [...p, len[k] / sum]);
  })();
  function near(y) { return .24 + .76 * Math.max(0, Math.min(1, (y - 780) / 240)); }
  const spot = t => { let k = 1; while (k < line.length - 1 && line[k][2] < t) k++; const a = line[k - 1], b = line[k], q = Math.max(0, Math.min(1, (t - a[2]) / (b[2] - a[2] || 1))); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
  const f1 = v => +v.toFixed(1);
  function trail(states, who) {
    const n = states.length, cur = states.indexOf(1), done = cur < 0 ? (states.every(x => x === 2) ? n : 0) : cur; let s = `<path d="M${line.map(p => f1(p[0]) + " " + f1(p[1])).join("L")}" fill="none" stroke="#FFF6E4" stroke-opacity=".5" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>`;
    const cut = t => "M" + line.filter(p => p[2] < t).map(p => f1(p[0]) + " " + f1(p[1])).concat([spot(t).map(f1).join(" ")]).join("L");
    if (done) s += `<path d="${cut(done / n)}" fill="none" stroke="#FF9A52" stroke-opacity=".35" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/><path d="${cut(done / n)}" fill="none" stroke="#FFC58A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
    for (let k = n - 1; k >= 0; k--) if (k !== cur) { const [x, y] = spot(k / n), r = 3.4 + 5.6 * near(y); s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${k < done ? "#FFF3DC" : "#FFFBF2"}" fill-opacity="${k < done ? 1 : .82}" stroke="${k < done ? "#EE7A3A" : "#6B5A3C"}" stroke-opacity="${k < done ? 1 : .55}" stroke-width="${f1(r * .4)}"/>`; }
    const [tx, ty] = ROAD[ROAD.length - 1];
    s += `<path d="M${tx} ${ty}v-46" stroke="#5B4030" stroke-width="4" stroke-linecap="round"/><path d="M${tx + 2} ${ty - 45}c11-5 19 6 33 0l-6 12 6 12c-14 6-22-5-33 0z" fill="#E4513F"/>`;
    const at = cur >= 0 ? spot(cur / n) : null;
    // у самой вершины путник стоит чуть левее и ниже, чтобы не закрывать флаг
    const p = at && at[1] < 505 ? [at[0] - 60, Math.max(at[1], 500)] : at;
    // лицом туда, куда тропа ведёт дальше; у вершины — к флагу
    const to = at && spot(Math.min(1, (cur + .4) / n)), left = at && at[1] >= 505 && to[0] < at[0];
    return `<div class="vista"><div class="l-hill">${tall()}<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}</svg>${p ? `<span class="go" style="left:${f1(p[0] / W * 100)}%;top:${f1(p[1] / H * 100)}%;width:${f1(6.500 + 8.500 * near(p[1]))}%">${hiker(who, left)}</span>` : ""}</div></div>`;
  }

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
  return { bust, face, hiker, wide, tall, trail, warm, topic };
})();
