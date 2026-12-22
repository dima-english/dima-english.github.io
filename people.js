/* Персонажи в духе полнометражных мультфильмов: большие живые глаза, мягкий свет без контуров.
   Дима — русые вихры и тельняшка, Аня — русая коса и сарафан, собеседник — гость из Вьетнама.
   Класс say открывает рот, blink закрывает глаза.
   viewBox 240×260. PEOPLE_ART(kind, { look: -1 | 0 | 1, talk }) → содержимое <svg>. */
const PEOPLE_ART = (() => {
  let uid = 0;
  const C = {
    dima: { hi: "#FFE7D2", skin: "#FFCFAC", lo: "#EDA27C", deep: "#B9694A", hair: "#A06A35", hairHi: "#F0C27C", iris: ["#2A5B86", "#86C4E6"], lip: "#D9705C", brow: "#83542A", cloth: ["#FFFFFF", "#DFE6EA"] },
    anya: { hi: "#FFF0E4", skin: "#FFDAC2", lo: "#F3AE92", deep: "#C06C55", hair: "#AD7437", hairHi: "#FAD08A", iris: ["#35664F", "#93C99A"], lip: "#DE5A5C", brow: "#8E5D2E", cloth: ["#FFFFFF", "#EFE2CC"] },
    guest: { hi: "#FFD9AE", skin: "#F0B683", lo: "#D18A5A", deep: "#985632", hair: "#2A1D22", hairHi: "#75545A", iris: ["#2E1A12", "#94603A"], lip: "#D65F52", brow: "#33221F", cloth: ["#FFD678", "#EC9F36"] }
  };
  const JAW = "M65 100C64 64 86 45 120 45s56 19 55 55c0 16 1 28-3 41-6 20-24 42-39 44h-26c-15-2-33-24-39-44-4-13-3-25-3-41z";
  const OVAL = "M65 104C63 65 87 45 120 45s57 20 55 59c0 10 1 17-1 26-5 24-35 56-54 56s-49-32-54-56c-2-9-1-16-1-26z";
  const st = (d, c, w, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const shine = (list, c, w, o) => list.map(d => st(d, c, w, o)).join("");

  // --- волосы за головой
  const BACK = {
    dima: (c, u) => `<path d="M60 84c-6 16-5 34 2 48 4 4 8 2 10-3V84zM180 84c6 16 5 34-2 48-4 4-8 2-10-3V84z" fill="url(#${u}h)"/>`,
    anya: (c, u) => `<path d="M120 24C74 24 52 58 56 104c1 20 5 36 14 48h100c9-12 13-28 14-48 4-46-18-80-64-80z" fill="url(#${u}h)"/>`,
    guest: (c, u) => `<circle cx="126" cy="21" r="21" fill="url(#${u}h)"/>${shine(["M112 20c2-10 14-15 25-10", "M118 28c4-7 14-9 22-4"], c.hairHi, 3, .7)}<path d="M104 35c12-6 32-6 43 1l-3 9c-11-5-27-5-37-1z" fill="#F2784B"/>
      <path d="M120 34c-44 0-66 30-62 74 1 20 4 36 12 46h100c8-10 11-26 12-46 4-44-18-74-62-74z" fill="url(#${u}h)"/>`
  };
  // --- одежда
  const SHOULD = "M44 260c0-34 14-52 42-59l20-5h28l20 5c28 7 42 25 42 59z";
  const BODY = {
    dima: u => { const d = "M28 260c0-36 16-54 46-61l26-6h40l26 6c30 7 46 25 46 61z"; return `<clipPath id="${u}t"><path d="${d}"/></clipPath><path d="${d}" fill="url(#${u}s)"/>
      <g clip-path="url(#${u}t)">${[206, 220, 234, 248, 262].map(y => st(`M20 ${y + 14}Q70 ${y - 8} 120 ${y + 8} 170 ${y - 8} 220 ${y + 14}`, "#2F5F8F", 6.500)).join("")}</g>
      <path d="M98 193c2 15 10 23 22 23s20-8 22-23l9 2c-2 20-14 31-31 31s-29-11-31-31z" fill="#2F5F8F"/>
      <path d="M66 260v-44c0-7 3-12 9-14l9-3 7 37h58l7-37 9 3c6 2 9 7 9 14v44z" fill="url(#${u}o)"/>${st("M74 204l8 38h76l8-38", "#BFE3E4", 1.600, .6)}
      <path d="M98 246h44v14H98z" fill="#1F5668" opacity=".6"/><path d="M100 249h40" stroke="#BFE3E4" stroke-width="1.200" stroke-dasharray="3 2.500" opacity=".8"/><path d="M130 238h5v12h-5z" fill="#F6B95C"/><path d="M130 238l2.500-6 2.500 6z" fill="#FFE9C8"/><path d="M131.700 234l.800-2 .800 2z" fill="#3A2A22"/>${st("M70 212v46M170 212v46", "#BFE3E4", 1.100, .55)}<circle cx="86" cy="238" r="7" fill="#1F5668" opacity=".5"/><circle cx="154" cy="238" r="7" fill="#1F5668" opacity=".5"/><circle cx="86" cy="238" r="5.500" fill="#FFD27A"/><circle cx="154" cy="238" r="5.500" fill="#FFD27A"/><circle cx="87.500" cy="236.500" r="2" fill="#fff" opacity=".8"/><circle cx="155.500" cy="236.500" r="2" fill="#fff" opacity=".8"/>`; },
    anya: u => `<path d="${SHOULD}" fill="url(#${u}s)"/>${st("M62 258c-1-13 2-23 7-30M178 258c1-13-2-23-7-30M72 226c-3 5-4 10-4 16M168 226c3 5 4 10 4 16", "#CDB894", 2, .55)}${st("M46 246l4-4 4 4 4-4 4 4 4-4 4 4 4-4M166 246l4-4 4 4 4-4 4 4 4-4 4 4 4-4", "#D8434A", 2)}${st("M46 252h30M164 252h30M47 238h28M165 238h28", "#D8434A", 1.300, .8)}
      <path d="M98 195c2 14 10 21 22 21s20-7 22-21l10 3c-2 18-14 30-32 30s-30-12-32-30z" fill="#D8434A"/>${[[93, 205], [99, 215], [108, 221], [120, 223], [132, 221], [141, 215], [147, 205]].map(([x, y]) => `<path d="M${x} ${y - 3.500}l3 3.500-3 3.500-3-3.500z" fill="#FFE3A3"/>`).join("")}
      <path d="M78 260l2-60 12-3 4 37q24 10 48 0l4-37 12 3 2 60z" fill="url(#${u}r)"/>${st("M95 234q25 10 50 0", "#FFD98A", 4)}${st("M84 201l-1 58M156 201l1 58", "#FFD98A", 1.800, .8)}
      ${[246, 258].map(y => `<circle cx="120" cy="${y + 2}" r="2.800" fill="#FFE3A3"/>`).join("")}`,
    guest: u => `<path d="${SHOULD}" fill="url(#${u}s)"/><path d="M98 196c-13 4-20 10-22 19 8 14 25 23 44 23s36-9 44-23c-2-9-9-15-22-19z" fill="#E89A2E"/><path d="M98 196c2 13 10 20 22 20s20-7 22-20l8 3c-3 17-14 27-30 27s-27-10-30-27z" fill="#FFF8EA"/>
      ${st("M84 222c4 10 10 16 18 20M156 222c-4 10-10 16-18 20", "#B9741C", 2, .4)}${st("M120 244v16", "#B9741C", 2.200, .5)}<path d="M96 252h48l-5 8h-38z" fill="#D98A22" opacity=".45"/><circle cx="105" cy="252" r="2" fill="#E07A4F"/><circle cx="135" cy="252" r="2" fill="#E07A4F"/>${shine(["M106 234c-1 7-2 12-1 17", "M134 234c1 7 2 12 1 17"], "#FFF8EA", 3.500, 1)}${st("M68 260c-1-14 1-23 6-31M172 260c1-14-1-23-6-31", "#C97F22", 2.500, .4)}`
  };
  // --- волосы и убор поверх лица
  const TOP = {
    dima: (c, u) => `<path d="M62 112C50 80 54 46 80 28c12-12 32-20 52-18 8-6 20-6 27-1-5 1-8 3-9 6 27 9 42 34 40 62 0 13-5 24-11 35-1-13-4-24-11-33-15 5-36 4-52-7 2 7 6 12 11 15-20 3-37 0-48-7-9 8-14 18-17 32z" fill="url(#${u}h)"/>
      ${shine(["M74 72C70 48 92 26 120 24", "M86 74c4-22 22-38 46-40", "M116 70c6-16 20-28 38-30", "M138 78c10-6 18-16 22-28", "M170 88c6-12 8-24 5-38"], c.hairHi, 3.500, .7)}
      ${shine(["M96 72c4-12 12-20 22-26", "M150 78c6-3 12-8 16-15", "M66 96c-2-14-1-26 4-36", "M80 80c1-20 12-36 30-46", "M126 74c8-10 18-18 28-24", "M178 96c3-12 3-24 0-34"], c.brow, 2, .5)}
      ${shine(["M70 90c-1-22 10-42 28-52", "M100 68c4-14 16-28 36-36", "M124 68c4-10 14-20 24-26", "M148 74c8-6 13-14 16-22", "M176 80c2-10 1-18-2-26", "M92 72c3-12 11-22 22-28"], c.hairHi, 1.300, .8)}
      ${shine(["M130 11c6-5 14-7 21-6", "M60 70c-4 4-5 9-5 14", "M182 72c4 5 4 10 3 15"], c.hair, 2, .9)}
      <path d="M88 38c8-8 18-12 30-13" stroke="#FFF0C4" stroke-width="6" stroke-linecap="round" fill="none" opacity=".55"/>`,
    anya: (c, u) => `<path d="M58 128C44 66 74 22 120 22s76 44 62 106c-3-20-11-36-26-47-15-8-28-18-36-31-8 13-21 23-36 31-15 11-23 27-26 47z" fill="url(#${u}h)"/>
      ${shine(["M116 46c-10 14-26 22-40 32", "M108 40c-18 8-34 20-41 42", "M124 46c10 14 26 22 40 32", "M132 40c18 8 34 20 41 42"], c.hairHi, 3, .7)}
      ${shine(["M112 48c-10 12-24 18-38 32", "M104 38c-16 8-32 20-40 44", "M128 48c10 12 24 18 38 32", "M136 38c16 8 32 20 40 44", "M66 100c0 8-2 14-4 20", "M174 100c0 8 2 14 4 20"], c.brow, 1.500, .5)}
      ${shine(["M118 50c-8 12-20 20-36 30", "M122 50c8 12 20 20 36 30", "M98 44c-14 8-26 22-32 42", "M142 44c14 8 26 22 32 42"], "#FFE3AE", 1.200, .8)}
      <path d="M61 74C64 34 90 15 120 15s56 19 59 59c-12-26-32-37-59-37S73 48 61 74z" fill="url(#${u}r)"/>${st("M62 73C74 47 94 37 120 37s46 10 58 36", "#FFD98A", 2.600)}${st("M62 70C67 34 92 16 120 16s53 18 58 54", "#FFD98A", 1.800)}
      ${[[78, 44], [90, 34], [104, 28], [120, 26], [136, 28], [150, 34], [162, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.300" fill="#FFF8EE"/><circle cx="${x + 1}" cy="${y - 1}" r="1.100" fill="#fff"/>`).join("")}${[[84, 39], [97, 31], [112, 27], [128, 27], [143, 31], [156, 39]].map(([x, y]) => `<path d="M${x} ${y - 3}l2.300 3-2.300 3-2.300-3z" fill="#FFD98A"/>`).join("")}
      <path d="M170 116c8 14 6 30-2 40l14 6c8-14 6-32-4-46z" fill="url(#${u}h)"/>${st("M176 122c4 12 3 24-2 34", c.hairHi, 1.800, .7)}
      ${[0, 1, 2, 3, 4, 5].map(i => { const y = 162 + i * 14, x = 176 - i * 1.200, w = 13 - i * .8; return `<ellipse cx="${x - 6}" cy="${y}" rx="${w}" ry="8.500" transform="rotate(38 ${x - 6} ${y})" fill="${mixH(c.hair, i)}"/><ellipse cx="${x + 6}" cy="${y + 4}" rx="${w}" ry="8.500" transform="rotate(-38 ${x + 6} ${y + 4})" fill="url(#${u}h)"/>${st(`M${x} ${y + 8}q8-2 12-9M${x - 2} ${y + 1}q-6-1-10-6`, c.hairHi, 2, .75)}`; }).join("")}
      <path d="M170 243l-15-9v20zM170 243l15-9v20z" fill="#D8434A"/><circle cx="170" cy="243" r="5" fill="#F2686A"/><path d="M160 256q10-14 20 0l-3 4h-14z" fill="url(#${u}h)"/>`,
    guest: (c, u) => `<path d="M60 116C48 64 76 34 120 34s72 30 60 82c-2-14-6-24-13-32-6 2-12 1-17-2 0 4-1 7-3 9-8-3-14-8-18-14-3 8-8 14-15 17-1-3-1-6 0-9-9 8-20 12-32 12-10 3-18 9-22 19z" fill="url(#${u}h)"/>
      ${shine(["M120 44c-6 16-22 28-42 34", "M110 42c-16 5-30 16-38 32", "M130 44c8 14 22 24 38 28", "M140 44c14 6 24 16 30 28"], c.hairHi, 3, .6)}
      ${shine(["M116 42c-8 14-22 24-40 32", "M104 40c-16 6-30 18-37 36", "M134 42c8 14 22 24 36 30", "M146 44c12 8 20 18 26 32", "M92 82c10-3 18-8 24-16", "M150 76c6 0 11-1 16-3"], "#9C7A80", 1.200, .7)}${shine(["M64 88c-3 8-4 14-4 22", "M176 88c3 8 4 14 4 22"], "#5A3F46", 1.600, .7)}
      <path d="M86 50c7-5 15-8 24-8" stroke="#B08A8C" stroke-width="5" stroke-linecap="round" fill="none" opacity=".55"/>
      <path d="M60 110c-3 16-2 30 4 44 4 3 6 0 5-4-3-14-3-26-9-40zM180 110c3 16 2 30-4 44-4 3-6 0-5-4 3-14 3-26 9-40z" fill="${c.hair}"/>`
  };

  const mixH = (h, i) => i % 2 ? h : "#B98044";
  return (k, o = {}) => {
    const c = C[k], u = "p" + ++uid, L = o.look || 0, dx = L * 4, ix = L * 2.200, fem = k !== "dima";
    const eye = m => {
      const x = 120 + 25 * m, id = u + (m > 0 ? "er" : "el"), X = x + ix;
      const e = `M${x - 15 * m} 122C${x - 16 * m} 106 ${x - 6 * m} 99 ${x + 2 * m} 99 ${x + 12 * m} 99 ${x + 17 * m} 108 ${x + 16 * m} 117 ${x + 15 * m} 129 ${x + 7 * m} 134 ${x - 1 * m} 134 ${x - 9 * m} 134 ${x - 14 * m} 130 ${x - 15 * m} 122z`;
      return `<clipPath id="${id}"><path d="${e}"/></clipPath><path d="${e}" fill="#FFFDF9"/><g clip-path="url(#${id})"><circle cx="${X}" cy="117" r="12.500" fill="url(#${u}i)"/><circle cx="${X}" cy="117" r="12" fill="none" stroke="${c.iris[0]}" stroke-width="1.600"/>${st([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(q => { const g = q * Math.PI / 6 + .2, A = Math.cos(g), B = Math.sin(g); return `M${(X + A * 7).toFixed(1)} ${(117 + B * 7).toFixed(1)}L${(X + A * 10.500).toFixed(1)} ${(117 + B * 10.500).toFixed(1)}`; }).join(""), "#fff", .9, .32)}<path d="M${X - 9} 121a10 10 0 0 0 18 0q-9 5-18 0z" fill="#fff" opacity=".22"/><circle cx="${X}" cy="116.500" r="6.400" fill="#160E0C"/><circle cx="${x - 14 * m}" cy="123" r="2.600" fill="#F4A793"/><path d="M${x - 18} 97h36v10q-18-8-36 0z" fill="${c.deep}" opacity=".3"/><circle cx="${X + 4.500}" cy="111.500" r="4.200" fill="#fff"/><circle cx="${X - 4.500}" cy="122.500" r="2" fill="#fff" opacity=".85"/></g>
        ${st(`M${x - 15 * m} 120C${x - 15 * m} 106 ${x - 6 * m} 98.500 ${x + 2 * m} 98.500 ${x + 11 * m} 98.500 ${x + 17 * m} 106 ${x + 17 * m} 113`, "#2C1812", fem ? 3.800 : 2.800)}
        ${fem ? `<g transform="translate(${x} 0) scale(${m} 1)"><path d="M11 100q6 0 9-5 0 7-5 11zM15.500 107q5 0 8-3-2 6-7 8z" fill="#2C1812"/></g>` : ""}
        <g class="lid"><path d="${e}" fill="${c.skin}" stroke="${c.skin}" stroke-width="5"/>${st(`M${x - 15} 121q15 9 30 0`, "#2C1812", 3.200)}</g>
        ${st(`M${x - 10 * m} 132.500Q${x} 137 ${x + 11 * m} 129.500`, c.deep, 1.300, .5)}${fem ? st(`M${x + 9 * m} 132l${2.500 * m} 3M${x + 12.500 * m} 128.500l${3 * m} 2.200`, "#2C1812", 1.200, .7) : ""}
        ${st(`M${x - 9 * m} 95.500C${x - 3 * m} 92.500 ${x + 7 * m} 92.500 ${x + 13 * m} 97`, c.deep, 1.500, .45)}`;
    };
    const brow = m => { const x = 120 + 26 * m, w = fem ? 0 : 1.500, y = fem ? 86 : 89; return `<path d="M${x - 14 * m} ${y + 1}C${x - 7 * m} ${y - 7 - w} ${x + 6 * m} ${y - 8 - w} ${x + 16 * m} ${y + 1} ${x + 6 * m} ${y - 2.500 + w} ${x - 5 * m} ${y - 1.500 + w} ${x - 13 * m} ${y + 4.500 + w} ${x - 15.500 * m} ${y + 4} ${x - 15.500 * m} ${y + 2} ${x - 14 * m} ${y + 1}z" fill="${c.brow}"/>${st([0, 1, 2, 3, 4].map(q => `M${x + (-10 + q * 5) * m} ${y + 1 - (q < 3 ? q : 4 - q)}l${3 * m} -3.500`).join(""), c.hairHi, .9, .55)}`; };
    const mouth = [0, 1].map(big => { const id = u + "m" + big, m = big ? "M100 151C110 155 130 155 140 151c2 11-7 23-20 23s-22-12-20-23z" : "M99 151c12 5 30 5 42 0 0 9-9 16-21 16s-21-7-21-16z";
      return `<g class="${big ? "mB" : "mA"}"><clipPath id="${id}"><path d="${m}"/></clipPath><path d="${m}" fill="#7A2A28"/><g clip-path="url(#${id})"><path d="M96 146h48v${big ? 11.500 : 12.500}q-24 5-48 0z" fill="#fff"/><ellipse cx="120" cy="${big ? 174 : 171}" rx="13" ry="8" fill="#F08A7C"/></g>
      ${fem ? st(m, c.lip, 2.800) : st("M97 150c14 7 32 7 46 0", "#9A4A36", 2.200, .8)}</g>`; }).join("") + st("M96 152q-3-1-3-4M144 152q3-1 3-4", c.deep, 1.800, .6);
    return `<defs>
      <radialGradient id="${u}f" cx=".6" cy=".42" r=".68"><stop offset="0" stop-color="${c.hi}"/><stop offset=".55" stop-color="${c.skin}"/><stop offset="1" stop-color="${c.lo}"/></radialGradient>
      <linearGradient id="${u}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.deep}"/><stop offset=".7" stop-color="${c.lo}"/><stop offset="1" stop-color="${c.skin}"/></linearGradient>
      <linearGradient id="${u}h" x1=".1" y1=".9" x2=".85" y2=".05"><stop offset="0" stop-color="${c.hair}"/><stop offset=".6" stop-color="${c.hair}"/><stop offset="1" stop-color="${c.hairHi}"/></linearGradient>
      <linearGradient id="${u}s" x1="1" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="${c.cloth[0]}"/><stop offset="1" stop-color="${c.cloth[1]}"/></linearGradient>
      <linearGradient id="${u}r" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2686A"/><stop offset="1" stop-color="#C2353F"/></linearGradient>
      <linearGradient id="${u}o" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4E9DAA"/><stop offset="1" stop-color="#256173"/></linearGradient>
      <linearGradient id="${u}i" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="${c.iris[0]}"/><stop offset="1" stop-color="${c.iris[1]}"/></linearGradient>
      <radialGradient id="${u}k"><stop offset="0" stop-color="#FF7A62" stop-opacity=".5"/><stop offset="1" stop-color="#FF7A62" stop-opacity="0"/></radialGradient></defs>
      ${BACK[k](c, u)}
      <path d="${fem ? "M105 160h30v38c0 12-5 19-15 19s-15-7-15-19z" : "M99 160h42v36c0 13-8 21-21 21s-21-8-21-21z"}" fill="url(#${u}n)"/>
      ${BODY[k](u)}
      <path d="M98 193c2 15 10 23 22 23s20-8 22-23l-6-13h-32z" fill="${c.skin}"/><path d="M${fem ? 105 : 99} 172h${fem ? 30 : 42}v14c-6 9-${fem ? 24 : 36} 9-${fem ? 30 : 42} 0z" fill="${c.lo}"/><path d="M${fem ? 105 : 99} 172h${fem ? 30 : 42}v5q-${fem ? 15 : 21} 10-${fem ? 30 : 42} 0z" fill="${c.deep}" opacity=".45"/>${st("M106 203q7 1 11 5M134 203q-7 1-11 5", c.deep, 1.500, .35)}
      <ellipse cx="62" cy="124" rx="11" ry="15" fill="${c.lo}"/><ellipse cx="178" cy="124" rx="11" ry="15" fill="${c.skin}"/>${st("M57 118c5 0 7 5 6 12M183 118c-5 0-7 5-6 12", c.deep, 2, .45)}
      <path d="${fem ? OVAL : JAW}" fill="url(#${u}f)"/><clipPath id="${u}fc"><path d="${fem ? OVAL : JAW}"/></clipPath><g clip-path="url(#${u}fc)"><path d="${TOP[k](c, u).match(/d="([^"]+)"/)[1]}" transform="translate(-1 6)" fill="${c.deep}" opacity=".3"/><path d="M62 104c-2 30 12 66 40 80h-44z" fill="${c.deep}" opacity=".12"/>${st("M174.500 110c1 14-1 26-5 36-6 13-16 25-28 33", "#FFF3DC", 3, .6)}</g>
      ${fem ? "" : `<path d="M69 138c10 8 22 6 30 4 8-4 34-4 42 0 8 2 20 4 30-4-5 22-23 45-38 47h-26c-15-2-33-25-38-47z" fill="${c.brow}" opacity=".06"/>`}
      <g class="${o.talk ? "say" : ""}" transform="translate(${dx} 0)">
        <circle cx="84" cy="143" r="17" fill="url(#${u}k)"/><circle cx="156" cy="143" r="17" fill="url(#${u}k)"/>
        ${fem ? "" : `<g transform="translate(18 19.500) scale(.85)">`}${eye(-1)}${eye(1)}${fem ? "" : "</g>"}${brow(-1)}${brow(1)}
        <ellipse cx="120" cy="138" rx="8.500" ry="6" fill="${c.lo}" opacity=".6"/><ellipse cx="121.500" cy="135.500" rx="6.500" ry="4.800" fill="${c.hi}"/>${st("M113.500 141q6.500 4 13 0", c.deep, 1.900, .6)}
        ${st("M113 122c-2 4-3 8-3 11", c.deep, 1.600, .28)}<ellipse cx="123" cy="133.500" rx="2.600" ry="1.700" fill="#fff" opacity=".75"/>
        ${mouth}${st("M113 174.500q7 3 14 0", c.deep, 1.700, .32)}<ellipse cx="96" cy="140" rx="5" ry="2.500" fill="#fff" opacity=".16"/><ellipse cx="152" cy="139" rx="6" ry="3" fill="#fff" opacity=".28"/>
        ${k !== "guest" ? [[78, 137], [85, 141], [91, 136], [149, 136], [155, 141], [162, 137]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.300" fill="${c.deep}" opacity=".45"/>`).join("") : ""}
      </g>
      ${TOP[k](c, u)}
      ${fem ? `<circle cx="63" cy="142" r="4.200" fill="#FFC75E"/><circle cx="177" cy="142" r="4.200" fill="#FFDB90"/>` : ""}`;
  };
})();
