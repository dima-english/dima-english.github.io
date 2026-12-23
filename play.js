/* Слова по возрасту и профессии (packs.js) на трёх языках.
   Наборы с картинками: «послушай и найди» — ошибка не наказывается, слово просто звучит ещё раз.
   Остальные: вспомнить самому вслух, потом проверить себя; повторы через растущие промежутки (STEPS).
   Прогресс: S.play = { lang, w: { "язык:набор:английское слово": { s, due } } }. */
const PLAY = (() => {
  const IX = { en: 2, vi: 3, zh: 4 }, NEW = 5, ROUND = 10;
  const parse = s => { const f = s.split("|"); return { pic: f[0], ru: f[1], f }; };
  const ALL = PACKS.map(p => ({ ...p, themes: p.themes.map(t => ({ title: t.title, words: t.words.map(parse) })) }));
  const st = () => S.play || (S.play = { lang: ME === "dima" ? "vi" : "en", w: {} });
  const lang = () => st().lang;
  const word = x => x.f[IX[lang()]];
  const rom = x => lang() === "zh" ? x.f[5] : "";
  const key = (p, x) => lang() + ":" + p.id + ":" + x.f[2];
  const rec = (p, x) => st().w[key(p, x)];
  const speak = (x, slow) => TALK.speak(word(x), lang(), slow);
  let pack = null, theme = null, run = 0;

  function mark(p, x, ok) {
    const k = key(p, x), w = st().w, r = w[k] || (w[k] = { s: 0, due: 0 });
    if (ok) { r.due = Date.now() + STEPS[Math.min(r.s, STEPS.length - 1)] * DAY * 0.95; r.s++; }
    else { r.s = 0; r.due = Date.now(); }
    save();
  }
  const known = (p, t) => t.words.filter(x => (rec(p, x) || {}).s > 0).length;
  // сначала то, что пора вспомнить, потом немного нового
  function deck(p, t) {
    const due = t.words.filter(x => rec(p, x) && rec(p, x).due <= Date.now());
    const fresh = t.words.filter(x => !rec(p, x)).slice(0, NEW);
    const list = [...due, ...fresh].slice(0, ROUND);
    return list.length ? shuffle(list) : pick(t.words, Math.min(ROUND, t.words.length));
  }

  function frame(html, back) {
    run++;
    $("#app").innerHTML = `<div class="pl ${pack ? "pl-" + pack.id : ""}"><button class="pl-back" id="plBack" data-n="${back.n}">${ICON("back")}${back.t}</button>${html}</div>`;
    $("#plBack").onclick = () => { TALK.stop(); back.go(); };
    scrollTo(0, 0);
  }
  const langSeg = () => `<div class="seg pl-lang">${Object.entries(TALK.LANGS).map(([k, l]) => `<button data-pl="${k}" class="${k === lang() ? "on" : ""}">${l.name}</button>`).join("")}</div>`;
  const noVoice = () => VOX.has(lang()) || TALK.hasVoice(lang()) ? "" : `<p class="muted small">Голос для этого языка в телефоне не найден. Его можно установить в настройках Android: «Синтез речи».</p>`;
  const bindLang = again => $$("[data-pl]").forEach(b => b.onclick = () => { st().lang = b.dataset.pl; save(); again(); });

  function groups() {
    pack = theme = null;
    frame(`<h2 class="p-h">Слова с картинками</h2>${langSeg()}<div class="pl-groups">${ALL.map(p => {
      const n = p.themes.reduce((a, t) => a + t.words.length, 0), d = p.themes.reduce((a, t) => a + known(p, t), 0);
      return `<button class="pl-g g-${p.id}" data-g="${p.id}"><span>${p.icon}</span><b>${p.group}</b><small>${p.age}</small><small>${d} из ${n}</small></button>`;
    }).join("")}</div>${noVoice()}`, { n: 1, t: "К курсу", go: () => go("home") });
    bindLang(groups);
    $$("[data-g]").forEach(b => b.onclick = () => { pack = ALL.find(p => p.id === b.dataset.g); themes(); });
  }
  function themes() {
    theme = null;
    frame(`<h2 class="p-h">${pack.icon} ${pack.group}</h2>${langSeg()}${pack.themes.map((t, i) => `<button class="pl-t" data-t="${i}"><span class="pl-pics">${t.words.slice(0, 3).map(x => x.pic).join("")}</span><b>${t.title}</b><small>${known(pack, t)} из ${t.words.length}</small></button>`).join("")}${noVoice()}`,
      { n: 2, t: "Группы", go: groups });
    bindLang(themes);
    $$("[data-t]").forEach(b => b.onclick = () => { theme = pack.themes[+b.dataset.t]; cards(); });
  }
  // знакомство: нажал на карточку — услышал
  function cards() {
    const little = pack.id === "k1";
    frame(`<h2 class="p-h">${theme.title}</h2><div class="pl-cards">${theme.words.map((x, i) => `<button class="pl-c" data-c="${i}"><span>${x.pic}</span><b>${esc(word(x))}</b>${rom(x) ? `<i>${esc(rom(x))}</i>` : ""}${little ? "" : `<small>${esc(x.ru)}</small>`}</button>`).join("")}</div>
      <div class="pl-foot"><button class="btn primary big" id="plGo">${pack.pics ? "Послушай и найди" : "Вспомнить вслух"}</button></div>`, { n: 3, t: "Темы", go: themes });
    $$("[data-c]").forEach(b => b.onclick = () => { speak(theme.words[+b.dataset.c]); b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop"); });
    $("#plGo").onclick = () => pack.pics ? find(deck(pack, theme), 0) : recall(deck(pack, theme), 0, 0);
  }
  function find(list, i) {
    if (i >= list.length) return done(list.length);
    const x = list[i], n = pack.id === "k1" ? Math.min(4, 2 + (i >> 1)) : 4;
    const opts = shuffle([x, ...pick(theme.words.filter(y => y !== x), n - 1)]);
    frame(`<div class="pl-dots">${list.map((_, j) => `<i class="${j < i ? "on" : ""}"></i>`).join("")}</div>
      <div class="pl-ask"><button class="round pl-ear" id="plEar" aria-label="Послушать ещё раз">${ICON("sound")}</button>${pack.id === "k1" ? "" : `<b>${esc(word(x))}</b>${rom(x) ? `<i>${esc(rom(x))}</i>` : ""}`}</div>
      <div class="pl-cards two">${opts.map((o, j) => `<button class="pl-c big" data-o="${j}" aria-label="${esc(o.ru)}"><span>${o.pic}</span></button>`).join("")}</div>`, { n: 4, t: "Хватит", go: cards });
    const my = run; let clean = true, over = false;
    speak(x); $("#plEar").onclick = () => speak(x, true);
    $$("[data-o]").forEach(b => b.onclick = () => {
      if (over) return;
      if (opts[+b.dataset.o] !== x) { clean = false; b.classList.add("no"); b.disabled = true; speak(x, true); return; }
      over = true; b.classList.add("yes"); beep(true); mark(pack, x, clean);
      setTimeout(() => { if (run === my) find(list, i + 1); }, 1000);
    });
  }
  function recall(list, i, ok) {
    if (i >= list.length) return done(ok, list.length);
    const x = list[i];
    frame(`<div class="pl-dots">${list.map((_, j) => `<i class="${j < i ? "on" : ""}"></i>`).join("")}</div>
      <div class="card center pl-r"><span>${x.pic}</span><h2>${esc(x.ru)}</h2><p class="muted" id="plHint">Скажите вслух: ${TALK.LANGS[lang()].name.toLowerCase()}</p>
      <div id="plAns" hidden><b>${esc(word(x))}</b>${rom(x) ? `<i>${esc(rom(x))}</i>` : ""}<button class="round" id="plEar" aria-label="Слушать">${ICON("sound")}</button></div></div>
      <button class="btn primary big" id="plShow">Проверить себя</button><div class="pl-two" id="plRate" hidden><button class="btn" data-r="0">Ещё раз</button><button class="btn primary" data-r="1">Помню</button></div>`, { n: 4, t: "Хватит", go: cards });
    $("#plEar").onclick = () => speak(x, true);
    $("#plShow").onclick = () => { $("#plShow").hidden = $("#plHint").hidden = true; $("#plAns").hidden = $("#plRate").hidden = false; speak(x); };
    $$("[data-r]").forEach(b => b.onclick = () => { const y = b.dataset.r === "1"; mark(pack, x, y); recall(list, i + 1, ok + (y ? 1 : 0)); });
  }
  function done(ok, total) {
    frame(`<div class="card center pl-r"><span class="hop">${ART.topic("🏆")}</span><h2>${pack.pics ? "Молодец!" : "Закончили"}</h2>${total ? `<p class="muted">Вспомнили сами: ${ok} из ${total}</p>` : ""}</div>
      <button class="btn primary big" id="plMore">Ещё раз</button><button class="btn" id="plTh">Другая тема</button>`, { n: 3, t: "Темы", go: themes });
    $("#plMore").onclick = () => pack.pics ? find(deck(pack, theme), 0) : recall(deck(pack, theme), 0, 0);
    $("#plTh").onclick = themes;
  }
  // синхронизация вызывает render() в любой момент — игру не сбиваем
  function view() { if (!$("#app > .pl")) groups(); }
  return { view };
})();
