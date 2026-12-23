/* Живой голос вместо голоса телефона. Слова, фразы и истории записаны заранее (папка voice, список — voice.js).
   VOX.say(["Hello!"], { lang: "en", slow, rate, who }, onLine, fail) — true, если запись есть; fail() — если не загрузилась.
   Чего в записях нет (например, свежий перевод), озвучивает Gemini: talk.js отдаёт готовый звук в VOX.play. */
const VOX = (() => {
  const VOICE_OF = { en: "v", vi: "h", zh: "x" }, SLOW = .74, KEEP = 60;
  const norm = t => String(t).replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[.。]+$/, "").trim();
  // имя файла считается из текста; так же его считает скрипт записи
  const hash = s => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0; return x.toString(36).padStart(7, "0"); };
  const lists = {};
  const list = l => lists[l] || (lists[l] = new Map((SPOKEN[l] || "").split(" ").filter(Boolean).map(x => [x.slice(0, 7), x.length > 7])));
  function find(text, lang, slow, who) {
    const t = norm(text), names = who && lang === "en" ? [SPOKEN.who[who], "v"] : [VOICE_OF[lang]];
    for (const n of names) { const h = n && hash(n + t), m = list(lang); if (h && m.has(h)) return { url: `voice/${lang}/${h}${slow && m.get(h) ? "s" : ""}.mp3`, rate: slow && !m.get(h) ? SLOW : 1 }; }
    return null;
  }
  /* загруженное держим в памяти: слово звучит сразу по нажатию */
  const mem = new Map();
  function load(url) {
    let p = mem.get(url);
    if (p) { mem.delete(url); mem.set(url, p); return p; }
    p = { src: "" };
    p.wait = fetch(url).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => p.src = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })));
    p.wait.catch(() => mem.delete(url));
    mem.set(url, p);
    if (mem.size > KEEP) { const [k, old] = mem.entries().next().value; mem.delete(k); if (old.src && old.src !== el.src) URL.revokeObjectURL(old.src); }
    return p;
  }
  const el = new Audio(); let run = 0, endAt = 0;
  // iPhone разрешает звук только после касания: первое касание «открывает» проигрыватель
  addEventListener("pointerdown", () => { if (!el.src) { el.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; el.play().catch(() => {}); } }, { once: true, capture: true });
  const once = (src, rate) => new Promise((ok, no) => {
    el.onended = ok; el.onerror = () => no(new Error("звук не открылся"));
    el.src = src; el.preservesPitch = true; el.defaultPlaybackRate = el.playbackRate = Math.max(.5, Math.min(1.5, rate)); el.play().catch(no);
  });
  async function play(items, onLine, fail) {
    const me = ++run; if (!el.paused) el.pause();
    try {
      items.slice(0, 3).forEach(x => x.url && load(x.url));
      for (let i = 0; i < items.length; i++) {
        const x = items[i], p = x.url && load(x.url), src = x.src || p.src || await p.wait;
        if (me !== run) return;
        if (items[i + 1] && items[i + 1].url) load(items[i + 1].url);
        if (onLine) onLine(i);
        await once(src, x.rate); if (me !== run) return;
        if (i < items.length - 1) { await new Promise(r => setTimeout(r, 220)); if (me !== run) return; }
      }
      endAt = Date.now(); if (onLine) onLine(-1);
    } catch (e) { if (me === run) { if (fail) fail(e); else if (onLine) onLine(-1); } }
  }
  function say(texts, o, onLine, fail) {
    const items = texts.map((t, i) => find(t, o.lang, o.slow, o.who && o.who[i]));
    if (!items.length || items.some(x => !x)) return false;
    items.forEach(x => x.rate *= o.rate || 1);
    play(items, onLine, fail); return true;
  }
  return {
    say, play, find, hash,
    stop() { run++; if (!el.paused) el.pause(); },
    // звучит прямо сейчас или только что смолкло: микрофон в это время не слушает
    on: () => !el.paused || Date.now() - endAt < 250,
    has: l => list(l).size > 0,
    // заранее: записи урока, чтобы не ждать сеть и заниматься без интернета
    async ahead(lines, lang = "en") { // lines: [текст, кто говорит]
      if (navigator.onLine === false || (navigator.connection && navigator.connection.saveData)) return;
      const urls = new Set(lines.flatMap(([t, who]) => [false, true].map(s => find(t, lang, s, who))).filter(Boolean).map(x => x.url));
      for (const u of urls) if (!mem.has(u)) await fetch(u).then(r => r.arrayBuffer()).catch(() => {});
    }
  };
})();
