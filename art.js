/* Свои рисунки вместо смайликов: персонажи, сцена главного экрана, значки тем. Всё — SVG, без загрузок из сети.
   ART.person("dima", { look: 1 }) — по пояс, viewBox 120×130; look: -1 смотрит влево, 1 вправо.
   ART.face("dima") — то же в круге, для аватаров. ART.topic("🏠") — значок темы. */
const ART = (() => {
  let uid = 0;
  const INK = "#17252C";
  const LOOK = {
    dima: { skin: "#F2C4A0", shade: "#DFA680", hair: "#6B4630", bg: "#A8DEC8" },
    anya: { skin: "#F6CFB2", shade: "#E3AF8F", hair: "#8A4B32", bg: "#FBE6A6" },
    guest: { skin: "#E3AE84", shade: "#C98F66", hair: "#25303A", bg: "#F9D9E0" }
  };
  const BACK = {
    dima: "",
    anya: c => `<path d="M60 14C35 14 29 36 30 56c1 17-6 27-8 40 12 9 64 9 76 0-2-13-9-23-8-40 1-20-5-42-30-42z" fill="${c.hair}"/>`,
    guest: c => `<circle cx="60" cy="13" r="11" fill="${c.hair}"/><path d="M60 18C38 18 32 36 33 56c0 10 3 18 7 22h40c4-4 7-12 7-22 1-20-5-38-27-38z" fill="${c.hair}"/>`
  };
  const BODY = {
    dima: `<path d="M8 130c0-25 17-37 38-41h28c21 4 38 16 38 41z" fill="#F7FBF9"/><path d="M8 130c0-25 17-37 38-41h2c0 8 5 13 12 13s12-5 12-13h2c21 4 38 16 38 41z" fill="#EAF3EF"/><path d="M34 130v-37l9-3 5 21h24l5-21 9 3v37z" fill="#1F7D8C"/><path d="M34 130v-37l4-1v38z" fill="#17687A"/><rect x="48" y="117" width="24" height="13" rx="3" fill="#17687A"/><circle cx="46" cy="110" r="2.600" fill="#FBE6A6"/><circle cx="74" cy="110" r="2.600" fill="#FBE6A6"/>`,
    anya: `<path d="M12 130c0-24 15-36 35-40h26c20 4 35 16 35 40z" fill="#E98873"/><path d="M47 90l13 17 13-17 6 3-9 22-10-8-10 8-9-22z" fill="#FFF7F2"/><path d="M12 130c0-14 5-24 14-30-3 10-3 20-3 30z" fill="#D67460"/>`,
    guest: `<path d="M10 130c0-24 16-36 36-40h28c20 4 36 16 36 40z" fill="#F3C54F"/><path d="M46 90c2 9 7 14 14 14s12-5 14-14l5 1c-1 13-8 21-19 21s-18-8-19-21z" fill="#E0AC2F"/><path d="M58 112h4v18h-4z" fill="#E0AC2F"/>`
  };
  const TOP = {
    dima: c => `<path d="M36 52c0-6 1-9 2-12h44c1 3 2 6 2 12l-3 4c0-7-2-11-4-13H43c-2 2-4 6-4 13z" fill="${c.hair}"/><path d="M35 41C34 22 45 13 60 13s26 9 25 28c-16-5-34-5-50 0z" fill="#1F9A72"/><path d="M60 13c15 0 26 9 25 28-4-1-8-2-12-3 1-12-4-21-13-25z" fill="#17835F"/><path d="M33 42c17-7 37-7 54 0 4 2 4 6 0 6-18-5-36-5-54 0-4 0-4-4 0-6z" fill="#0F6A4C"/><circle cx="60" cy="25" r="6" fill="#E4F5EB"/><path d="M57 25h6M60 22v6" stroke="#1F9A72" stroke-width="2" stroke-linecap="round"/>`,
    anya: c => `<path d="M37 56c-2-22 8-34 25-34 14 0 23 10 21 34-2-8-5-13-9-16-10 1-22-1-28-7-1 9-4 15-9 23z" fill="${c.hair}"/><path d="M46 29c6-5 14-7 22-5" stroke="#A9654A" stroke-width="2.500" stroke-linecap="round" fill="none"/>`,
    guest: c => `<path d="M36 58c-3-24 8-36 24-36s27 12 24 36c-2-6-3-11-4-15-13 1-27 1-40 0-1 4-2 9-4 15z" fill="${c.hair}"/><path d="M45 31c4-4 9-6 15-6" stroke="#4A5A66" stroke-width="2.500" stroke-linecap="round" fill="none"/>`
  };
  function person(k, o = {}) {
    const c = LOOK[k], d = (o.look || 0) * 2.5, eye = x => `<ellipse cx="${x + d}" cy="57" rx="2.700" ry="3.300" fill="${INK}"/><circle cx="${x + d + .9}" cy="55.800" r=".9" fill="#fff"/>`;
    return `${BACK[k] ? BACK[k](c) : ""}${BODY[k]}
      <path d="M50 74h20v18c0 6-4 10-10 10s-10-4-10-10z" fill="${c.shade}"/>
      <circle cx="37" cy="59" r="5.500" fill="${c.shade}"/><circle cx="83" cy="59" r="5.500" fill="${c.shade}"/>
      <path d="M38 50c0-15 9-23 22-23s22 8 22 23c0 20-9 34-22 34S38 70 38 50z" fill="${c.skin}"/>
      <circle cx="${46 + d}" cy="67" r="4.500" fill="#EE8F7C" opacity=".38"/><circle cx="${74 + d}" cy="67" r="4.500" fill="#EE8F7C" opacity=".38"/>
      ${TOP[k](c)}<g class="eyes">${eye(51)}${eye(69)}</g>
      <path d="M${46 + d} 50q5-3 9-.500M${65 + d} 49.500q4-2.500 9 .500" stroke="${c.hair}" stroke-width="2.200" stroke-linecap="round" fill="none"/>
      ${k === "anya" ? `<g fill="none" stroke="${INK}" stroke-width="1.700"><circle cx="${51 + d}" cy="57" r="7.500"/><circle cx="${69 + d}" cy="57" r="7.500"/><path d="M${58.5 + d} 56q1.500-1.500 3 0"/></g>` : ""}
      <path d="M${60 + d * 1.5} 60q${d >= 0 ? 3 : -3} 5 ${d >= 0 ? -1 : 1} 6" stroke="${c.shade}" stroke-width="2" stroke-linecap="round" fill="none"/>
      ${o.talk ? `<path d="M${53 + d} 71q7 3 14 0-1 8-7 8t-7-8z" fill="#8E3B34"/><path d="M${54.500 + d} 71.800q5.500 2 11 0l-.6 2.200q-5 1-9.800 0z" fill="#fff"/>` : `<path d="M${53 + d} 72q7 6 14 0" stroke="${INK}" stroke-width="2.200" stroke-linecap="round" fill="none"/>`}`;
  }
  const bust = (k, o) => `<svg class="bust" viewBox="0 0 120 130" aria-hidden="true">${person(k, o)}</svg>`;
  const face = k => { const id = "fc" + ++uid; return `<svg class="face" viewBox="0 0 120 120" aria-hidden="true"><clipPath id="${id}"><circle cx="60" cy="60" r="60"/></clipPath><g clip-path="url(#${id})"><path d="M0 0h120v120H0z" fill="${LOOK[k].bg}"/><path d="M0 84q30-16 60 0t60 0v36H0z" fill="#fff" opacity=".35"/><g transform="translate(6 8) scale(.9)">${person(k)}</g></g></svg>`; };

  const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0h4v22h-4z" fill="#5F7F73"/><ellipse cx="0" cy="-8" rx="13" ry="18" fill="${a}"/><path d="M0-26c8 0 13 8 13 18S8 10 0 10z" fill="${b}"/></g>`;
  const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M10 20a10 10 0 0 1 2-20 14 14 0 0 1 26-3 11 11 0 0 1 14 10 7 7 0 0 1-2 13z" fill="#fff"/>`;
  // разговор на фоне холмов: я и собеседник
  const scene = me => `<svg class="scene" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 0h390v300H0z" fill="#DDF3E8"/><circle cx="292" cy="104" r="40" fill="#FBE6A6"/><circle cx="292" cy="104" r="58" fill="#FBE6A6" opacity=".35"/>
    ${cloud(40, 92, 1)}${cloud(214, 74, .7)}
    <path d="M0 182c50-42 96-44 150-14s92 14 132-10 74-24 108-8v150H0z" fill="#C2E9D9"/>
    ${tree(22, 168, .8, "#8FD0B7", "#7CC2A8")}${tree(352, 150, .9, "#8FD0B7", "#7CC2A8")}${tree(374, 158, .65, "#8FD0B7", "#7CC2A8")}
    <path d="M0 226c60-36 120-28 180-8s130 18 210-20v102H0z" fill="#9AD7BE"/>
    ${tree(196, 206, 1, "#4FB18F", "#3E9F7E")}${tree(176, 212, .7, "#4FB18F", "#3E9F7E")}
    <g transform="translate(22 142) scale(1.250)">${person(me, { look: 1, talk: true })}</g>
    <g transform="translate(222 146) scale(1.220)">${person("guest", { look: -1 })}</g>
    <g font-family="Geologica, sans-serif" font-weight="700" font-size="17"><path d="M130 124h74a16 16 0 0 1 16 16v8a16 16 0 0 1-16 16h-52l-15 11 2-12a16 16 0 0 1-13-15v-8a16 16 0 0 1 4-16z" fill="${INK}"/><text x="173" y="150" text-anchor="middle" fill="#fff">Hello!</text></g>
    <path d="M0 278c70-20 130-14 200-2s130 8 190-8v32H0z" fill="#7CC9AB"/></svg>`;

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
  return { bust, face, scene, topic };
})();
