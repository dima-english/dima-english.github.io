/* Роль в истории: приложение говорит за одного героя, человек вслух отвечает за другого. Сначала видит английский текст, потом по памяти.
   ACT.roles(story) — кого можно сыграть; ACT.play(unit) — сыграть отдельно от урока; ACT.pick() — какую историю предложить на главном.
   Речь слушает распознавание телефона. Где его нет (iPhone со значка, нет интернета), человек записывает себя и сравнивает с образцом.
   Запись остаётся в памяти страницы и пропадает со следующей репликой. */
const ACT = (() => {
  const RU = { Woman: "Женщина", Man: "Мужчина", Doctor: "Врач", Customer: "Клиент", Manager: "Начальник", Landlord: "Хозяин жилья", Cashier: "Кассир", Parent: "Родитель",
    Tom: "Том", Anna: "Анна", Linh: "Линь", Dima: "Дима", Kate: "Кейт", Ben: "Бен", Max: "Макс", Anya: "Аня", Lily: "Лили" };
  const face = w => ART.face({ Dima: "dima", Anya: "anya" }[w] || (/^[ab]$/.test(SPOKEN.who[w]) ? "en-m" : "en-f"));
  function roles(s) {
    const n = {}; if (s) s.lines.forEach(l => { if (l.who) n[l.who] = (n[l.who] || 0) + 1; });
    const k = Object.keys(n); return k.length > 1 ? k.filter(x => n[x] > 1) : [];
  }

  /* сравнение сказанного с фразой: 35 = thirty-five, I'm = I am, имена не считаем — их распознают как попало */
  const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const TENS = "x x twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  const num = n => n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? " " + ONES[n % 10] : "") : n < 1000 ? ONES[n / 100 | 0] + " hundred" + (n % 100 ? " " + num(n % 100) : "")
    : n < 1e6 ? num(n / 1000 | 0) + " thousand" + (n % 1000 ? " " + num(n % 1000) : "") : String(n);
  const SHORT = [[/\b(can't|cannot)\b/g, "can not"], [/\bwon't\b/g, "will not"], [/n't\b/g, " not"], [/'m\b/g, " am"], [/'re\b/g, " are"], [/'ll\b/g, " will"], [/'ve\b/g, " have"], [/'s\b/g, " is"], [/\bok\b/g, "okay"]];
  const plain = t => SHORT.reduce((x, [a, b]) => x.replace(a, b), norm(String(t).replace(/\$\s?(\d+)/g, "$1 dollars").replace(/(\d),(\d{3})/g, "$1$2")).replace(/[-–—"“”]/g, " "))
    .replace(/\d+/g, d => num(+d)).replace(/\s+/g, " ").trim();
  function match(en, alts) {
    const toks = en.split(/\s+/).map(w => ({ w, p: plain(w).split(" ").filter(Boolean), name: !!RU[w.replace(/[^A-Za-z]/g, "")] && !/^(Man|Woman|Doctor|Parent)$/.test(w.replace(/[^A-Za-z]/g, "")) }));
    let best = { score: 0, heard: alts[0] || "", hit: toks.map(() => false) };
    alts.forEach(a => {
      const h = new Set(plain(a).split(" ")), hit = toks.map(t => !t.p.length || t.name || t.p.every(x => h.has(x))), need = toks.filter(t => t.p.length && !t.name);
      const score = need.length ? need.filter(t => hit[toks.indexOf(t)]).length / need.length : 1;
      if (score > best.score) best = { score, heard: a, hit };
    });
    return best;
  }

  let R = null;
  const REC_OK = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  // sr — телефон сам понимает речь; rec — записать себя и сравнить; none — просто вслух
  const howTo = () => !S.speakEx && !S.noSR ? "none" : SR && !S.noSR ? "sr" : REC_OK ? "rec" : "none";
  const HELP = { sr: "Нажмите на микрофон и скажите", rec: "Нажмите, скажите и нажмите ещё раз: послушаете себя и образец", none: "Скажите вслух и нажмите «Дальше»" };

  function open(body, st) {
    const u = UNIT[st.uid], was = (S.role || {})[st.uid];
    R = { u, s: st.story, body, how: howTo(), pays: !was || was.day !== today(), phase: "who", run: 0 };
    body.innerHTML = `<div class="kicker">Ваша очередь говорить</div><h2 class="p-h">Сыграйте роль</h2>
      <p class="act-p">Приложение говорит за одного героя, вы вслух отвечаете за другого. Кем будете?</p>
      <div class="act-who">${roles(R.s).map(r => `<button data-r="${esc(r)}">${face(r)}<b>${RU[r] || esc(r)}</b></button>`).join("")}</div>`;
    $$(".act-who button", body).forEach(b => b.onclick = () => start(b.dataset.r, false));
    setGo(P.mode === "role" ? "Закрыть" : "Пропустить", true);
  }
  function start(me, mem) {
    Object.assign(R, { me, mem, i: 0, said: 0, phase: "play", total: R.s.lines.filter(l => l.who === me).length });
    R.body.innerHTML = `<div class="kicker">${esc(R.s.title)} · ${mem ? "по памяти" : "с текстом"}</div><div class="act-log" id="aLog"></div><div class="act-me" id="aMe"></div>`;
    R.body.scrollTop = 0; step();
  }
  function bubble(l, mine, ok) {
    const b = document.createElement("button");
    b.className = "act-b" + (mine ? " me" : l.who ? "" : " nar");
    b.innerHTML = `${!mine && l.who ? face(l.who) : ""}<span><b>${esc(l.en)}</b><small>${esc(l.ru)}</small></span>${ok ? ICON("check") : ""}`;
    b.onclick = () => { if (R && R.phase === "play" && !R.skip) say(l.en, false, null, l.who); };
    $("#aLog").append(b);
    if (!CALM.matches) b.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
  }
  const down = () => R.body.scrollTo({ top: R.body.scrollHeight, behavior: CALM.matches ? "auto" : "smooth" });
  function step() {
    const l = R.s.lines[R.i], run = ++R.run; R.skip = null; R.busy = false;
    if (P.mode === "role") $("#pFill").style.transform = `scaleX(${R.i / R.s.lines.length})`;
    if (!l) return end();
    if (l.who === R.me) return myLine(l);
    $("#aMe").innerHTML = ""; bubble(l); down(); setGo("Дальше", true);
    let t; const nx = () => { clearTimeout(t); if (R && R.run === run) { R.i++; step(); } };
    R.skip = nx; t = setTimeout(nx, 2500 + l.en.length * 170);   // звук мог не открыться: диалог не должен застрять
    say(l.en, false, i => { if (i === -1) { clearTimeout(t); t = setTimeout(nx, 250); } }, l.who);
  }
  function myLine(l, note) {
    R.tries = 0; R.ok = false; const seen = !R.mem;
    $("#aMe").innerHTML = `<div class="act-ru">${esc(l.ru)}</div><div class="act-en" id="aEn" ${seen ? "" : "hidden"}>${l.en.split(/\s+/).map(w => `<span>${esc(w)}</span>`).join(" ")}</div>
      ${seen ? "" : `<button class="link" id="aHint">Подсказка</button>`}
      <div class="act-row"><button class="round sm" id="aEar" aria-label="Как это звучит" ${seen ? "" : "hidden"}>${ICON("sound")}</button>${R.how === "none" ? "" : `<button class="mic" id="aMic" aria-label="Говорить">${ICON("mic")}</button>`}</div>
      <div class="mic-out" id="aOut">${note || HELP[R.how]}</div>`;
    const h = $("#aHint"); if (h) h.onclick = () => show();
    $("#aEar").onclick = () => { if (!R.busy) say(l.en, false, null, l.who); };
    const m = $("#aMic"); if (m) m.onclick = () => R.how === "sr" ? listen(l) : record(l);
    setGo("Дальше", true); down();
  }
  function show() { $("#aEn").hidden = false; $("#aEar").hidden = false; const h = $("#aHint"); if (h) h.remove(); }
  function good() { if (R.ok) return; R.ok = true; R.said++; if (R.pays && !R.mem) P.spoke = (P.spoke || 0) + 1; }
  function commit() { const l = R.s.lines[R.i]; quiet(); bubble(l, true, R.ok); $("#aMe").innerHTML = ""; R.i++; step(); }

  function change(l, how, note) { if (R.how === how) return; R.how = how; R.busy = false; myLine(l, note); }
  function listen(l) {
    if (R.busy) return; hush();
    const run = R.run, still = () => R && R.run === run && $("#aOut"), out = $("#aOut"), mic = $("#aMic");
    const other = REC_OK ? "rec" : "none", why = REC_OK ? "Телефон не распознаёт речь. Запишите себя и сравните с образцом" : "Телефон не распознаёт речь. " + HELP.none;
    try {
      const r = new SR(); R.sr = r; R.busy = true; r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 4;
      mic.classList.add("on"); out.textContent = "Слушаю…"; out.className = "mic-out";
      r.onresult = e => {
        if (!still()) return;
        const m = match(l.en, [...e.results[0]].map(a => a.transcript));
        if (m.score >= .6) {
          show(); $$("#aEn span").forEach((x, i) => x.className = m.hit[i] ? "ok" : "no");
          good(); beep(true); out.textContent = m.score === 1 ? "Отлично!" : "Хорошо! Подчёркнутое слово прозвучало нечётко"; out.className = "mic-out good";
          setTimeout(() => { if (still()) commit(); }, m.score === 1 ? 900 : 1900);
        } else {
          if (++R.tries > 1 || !R.mem) { show(); $$("#aEn span").forEach((x, i) => x.className = m.hit[i] ? "ok" : "no"); }
          out.textContent = `Услышал: «${m.heard}». ${R.tries > 1 ? "Можно идти дальше" : "Попробуйте ещё раз, медленнее"}`;
        }
      };
      r.onerror = e => {
        if (!still()) return; R.busy = false;
        if (e.error === "service-not-allowed") { S.noSR = 1; save(); change(l, other, why); }
        else if (e.error === "network" || e.error === "language-not-supported") change(l, other, why);
        else if (e.error === "not-allowed" || e.error === "audio-capture") change(l, "none", "Микрофон закрыт. " + HELP.none);
        else out.textContent = "Ничего не услышал. Нажмите и скажите ещё раз";
      };
      r.onend = () => { if (R && R.sr === r) { R.sr = null; R.busy = false; } mic.classList.remove("on"); if (still() && out.textContent === "Слушаю…") out.textContent = "Ничего не услышал. Нажмите и скажите ещё раз"; };
      r.start();
    } catch (e) { R.busy = false; change(l, other, why); }
  }
  async function record(l) {
    if (R.rec) return R.rec.state === "recording" && R.rec.stop();
    if (R.busy) return; hush();
    const run = R.run, still = () => R && R.run === run && $("#aOut"), out = $("#aOut"), mic = $("#aMic"); R.busy = true;
    let ms;
    try { ms = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { if (still()) { R.busy = false; change(l, "none", "Микрофон закрыт. " + HELP.none); } return; }
    if (!still()) return ms.getTracks().forEach(t => t.stop());
    const r = new MediaRecorder(ms), bits = []; R.rec = r; r.ondataavailable = e => bits.push(e.data);
    const stop = setTimeout(() => r.state === "recording" && r.stop(), 9000);
    r.onstop = () => {
      clearTimeout(stop); ms.getTracks().forEach(t => t.stop()); mic.classList.remove("on");
      if (!still()) return; R.rec = null; R.busy = false;
      if (R.url) URL.revokeObjectURL(R.url); R.url = URL.createObjectURL(new Blob(bits, { type: r.mimeType }));
      good(); show();
      out.innerHTML = `<span class="act-cmp"><button class="btn" id="aYou">${ICON("sound")} Вы</button><button class="btn" id="aIt">${ICON("sound")} Образец</button></span>`;
      const sample = () => say(l.en, false, null, l.who);
      $("#aYou").onclick = () => { hush(); mineAt(R.url); }; $("#aIt").onclick = () => { mineOff(); sample(); };
      mineAt(R.url, () => { if (still()) sample(); });
    };
    r.start(); mic.classList.add("on"); out.textContent = "Говорите. Закончили — нажмите ещё раз"; out.className = "mic-out";
  }
  let own = null;
  const mineOff = () => { if (own) { own.onended = null; own.pause(); own = null; } };
  function mineAt(url, then) { mineOff(); own = new Audio(url); own.onended = then || null; own.play().catch(() => then && then()); }

  function end() {
    R.phase = "end"; R.skip = null;
    const all = S.role || (S.role = {}), prev = all[R.u.id] || {}; all[R.u.id] = { day: today(), at: Date.now(), n: (prev.n || 0) + 1 }; save();
    const heard = R.how !== "none", rs = roles(R.s), other = rs.find(r => r !== R.me);
    R.body.innerHTML = `<div class="result act-end">${face(R.me)}<h2>${R.mem ? "Сыграно по памяти" : "Роль сыграна"}</h2>
      <p>${!heard ? "Весь диалог пройден." : R.said ? `Вслух сказано реплик: ${R.said} из ${R.total}.` : "Свои реплики вы пока прочитали."} ${R.mem ? "" : R.said || !heard ? "Попробуйте то же самое, не глядя в английский текст." : "Теперь скажите их вслух: так запоминается лучше."}</p>
      ${R.mem ? "" : R.said || !heard ? `<button class="btn primary big" id="aMem">Теперь по памяти</button>` : `<button class="btn primary big" id="aRe">Сыграть вслух</button>`}
      ${other ? `<button class="btn" id="aSwap">Сыграть за героя «${RU[other] || esc(other)}»</button>` : ""}</div>`;
    const m = $("#aMem"), w = $("#aSwap"); if (m) m.onclick = () => start(R.me, true); const re = $("#aRe"); if (re) re.onclick = () => start(R.me, false); if (w) w.onclick = () => start(other, false);
    if (P.mode === "role") $("#pFill").style.transform = "scaleX(1)";
    R.body.scrollTop = 0; setGo("Готово", true);
  }
  function quiet() {
    hush(); mineOff(); if (!R) return;
    if (R.sr) { const r = R.sr; R.sr = null; try { r.abort(); } catch (e) {} }
    if (R.rec && R.rec.state === "recording") { const r = R.rec; R.rec = null; try { r.stop(); } catch (e) {} }
    R.busy = false;
  }
  return {
    roles, match, open,
    // нажали нижнюю кнопку: true — ведём диалог дальше, false — роль закончена или пропущена
    next() { if (!R || R.phase !== "play") return false; if (R.skip) { const f = R.skip; hush(); f(); } else commit(); return true; },
    stop() { if (!R) return; R.run++; quiet(); if (R.url) URL.revokeObjectURL(R.url); R = null; },
    step: u => ({ type: "role", uid: u.id, story: u.story }),
    play(u) { P = { mode: "role", lesson: u.lessons.find(l => l.kind === "story"), steps: [ACT.step(u)], i: 0, correct: 0, total: 0 }; openPlayer(); },
    can: u => !!u.story && isDone(u.id + "-s") && roles(u.story).length > 0,
    // сначала то, что ещё не играли (самое свежее), потом то, что играли давно
    pick() { const at = u => ((S.role || {})[u.id] || {}).at || 0; return UNITS.filter(u => visible(u) && ACT.can(u)).reverse().sort((a, b) => at(a) - at(b))[0]; }
  };
})();
