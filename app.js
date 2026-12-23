"use strict";
/* ========== helpers ========== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const DAY = 864e5;
const dayStr = t => { const d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
const today = () => dayStr(Date.now());
const norm = s => String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/[.,!?;:«»"()]/g, " ").replace(/\s+/g, " ").trim();
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}

/* ========== course data ========== */
function storyOf(id) {
  const st = typeof STORIES !== "undefined" && STORIES[id];
  return st ? {
    title: st.title, ru: st.ru,
    lines: st.lines.map(s => { const [who, en, ru] = s.split("|"); return { who, en, ru }; }),
    qs: st.q.map(s => { const [en, ru, a, w] = s.split("|"); return { en, ru, a, wrong: w.split(" / ") }; })
  } : null;
}
const UNITS = COURSE.map((u, n) => ({
  ...u, n,
  words: (u.words || []).map(s => { const [en, ipa, ru] = s.split("|"); return { k: "w:" + en.toLowerCase(), t: "w", en, ipa, ru, u: u.id }; }),
  phrases: (u.phrases || []).map(s => { const [en, ru] = s.split("|"); return { k: "p:" + en.toLowerCase(), t: "p", en, ru, u: u.id }; }),
  gaps: (u.gaps || []).map(s => { const [q, a, w, ru] = s.split("|"); return { q, a, wrong: (w || "").split(",").filter(Boolean), ru: ru || "", u: u.id }; }),
  story: storyOf(u.id)
}));
const UNIT = Object.fromEntries(UNITS.map(u => [u.id, u]));
const ITEMS = new Map();
UNITS.forEach(u => [...u.words, ...u.phrases].forEach(it => { if (!ITEMS.has(it.k)) ITEMS.set(it.k, it); }));
const ALL_WORDS = [...ITEMS.values()].filter(i => i.t === "w");
const ALL_PHRASES = [...ITEMS.values()].filter(i => i.t === "p");
const CORE = UNITS.filter(u => !u.life && !u.final);

const WORDS_PER_LESSON = 5;
function lessonsOf(u) {
  if (u.final) return [{ id: "final-x", kind: "test", title: "Экзамен", icon: "🏆", u }];
  const wl = [];
  for (let i = 0; i < u.words.length; i += WORDS_PER_LESSON) wl.push({ id: u.id + "-w" + (wl.length + 1), kind: "words", title: "Слова " + (wl.length + 1), icon: "🔤", u, words: u.words.slice(i, i + WORDS_PER_LESSON) });
  return [
    { id: u.id + "-t", kind: "theory", title: "Правило", icon: "📘", u },
    ...wl,
    { id: u.id + "-p", kind: "phrases", title: "Фразы", icon: "💬", u },
    { id: u.id + "-g", kind: "grammar", title: "Практика", icon: "✍️", u },
    ...(u.story ? [{ id: u.id + "-s", kind: "story", title: "История", icon: "📖", u }] : []),
    { id: u.id + "-x", kind: "test", title: "Тест темы", icon: "🏁", u }
  ];
}
UNITS.forEach(u => { u.lessons = lessonsOf(u); });
const LESSONS = UNITS.flatMap(u => u.lessons);
const LESSON = Object.fromEntries(LESSONS.map(l => [l.id, l]));

/* ========== users & state ========== */
const API = (location.hostname === "localhost" && new URLSearchParams(location.search).get("api")) || document.documentElement.dataset.api || "";
const PEOPLE = { dima: { name: "Дима" }, anya: { name: "Аня", f: true } };
const OTHER = { dima: "anya", anya: "dima" };
const OLD_KEY = "a1_course_v1";
const SESSION_KEY = "a1_session";
const DEF = { done: {}, srs: {}, xp: 0, streak: 0, best: 0, lastDay: "", day: "", dayXp: 0, wk: "", wkXp: 0, goal: 50, rate: 0.9, voice: "",
  auto: true, sound: true, speakEx: true, unlockAll: false, seenIntro: false, tab: "home", open: "", updatedAt: 0,
  v: 2, newDay: "", newIds: [], newPerDay: 2 };
const fresh = () => JSON.parse(JSON.stringify(DEF));
let ME = null, SESSION = null, BOARD = null, SYNC = { at: 0, ok: true, busy: false };
let S = fresh();
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
/* Свои профили: человек создаёт их сам, без регистрации. Имя и прогресс лежат только на этом телефоне, в таблицу не уходят. */
const cleanName = s => String(s || "").replace(/[<>&"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
const mine = () => !!(ME && PEOPLE[ME] && PEOPLE[ME].own);
const keepOwn = () => lsSet("a1_people", JSON.stringify(Object.fromEntries(Object.entries(PEOPLE).filter(([, p]) => p.own))));
try { Object.entries(JSON.parse(lsGet("a1_people") || "{}")).forEach(([k, p]) => { if (/^u\d+$/.test(k) && p && cleanName(p.name)) PEOPLE[k] = { name: cleanName(p.name), f: !!p.f, own: true }; }); } catch (e) {}
/* Журнал сбоев: что и когда не сработало. Лежит только на телефоне, ключ и слова из разговоров сюда не попадают. */
const oopsList = () => { try { return JSON.parse(lsGet("a1_oops") || "[]"); } catch (e) { return []; } };
function oops(where, e) {
  const m = e instanceof SyntaxError ? "ответ не разобрать" : String(e && e.message || e || "неизвестно").replace(/AIza[\w-]+|AQ\.[\w-]+|key=[^&\s]+/g, "…").slice(0, 160);
  const a = oopsList(), i = a.findIndex(x => x.w === where && x.m === m), old = i < 0 ? null : a.splice(i, 1)[0];
  a.push({ t: Date.now(), w: where, m, ...(old ? { n: (old.n || 1) + 1 } : {}) });
  lsSet("a1_oops", JSON.stringify(a.slice(-30)));
}
addEventListener("error", e => { if (e.message) oops("экран", e.message + " " + String(e.filename || "").split("/").pop() + ":" + e.lineno); });
addEventListener("unhandledrejection", e => oops("экран", e.reason));
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) {} };
// Прогресс версии 1: в теме было два урока слов по 10. Переносим отметки на уроки по 5 слов.
function revive(raw) {
  raw = JSON.parse(JSON.stringify(raw));
  if (!(raw.v >= 2)) {
    const done = raw.done || (raw.done = {});
    UNITS.filter(u => !u.final).forEach(u => {
      const a = done[u.id + "-w1"], b = done[u.id + "-w2"], h = Math.ceil(u.words.length / 2);
      delete done[u.id + "-w1"]; delete done[u.id + "-w2"];
      u.lessons.filter(l => l.kind === "words").forEach((l, i) => {
        const from = i * WORDS_PER_LESSON, to = from + l.words.length;
        const d = to <= h ? a : from >= h ? b : a && b;
        if (d) done[l.id] = { ...d };
      });
    });
    raw.v = 2;
  }
  return Object.assign(fresh(), raw);
}
const stateKey = () => "a1_course_v1:" + ME;
function load() {
  let raw = lsGet(stateKey());
  if (!raw && ME === "dima") raw = lsGet(OLD_KEY);   // прогресс, набранный до появления профилей
  try { if (raw) return revive(JSON.parse(raw)); } catch (e) {}
  return fresh();
}
function save() { S.updatedAt = Date.now(); lsSet(stateKey(), JSON.stringify(S)); queuePush(); }

function weekId(t = Date.now()) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const w1 = new Date(d.getFullYear(), 0, 4);
  const n = 1 + Math.round(((d - w1) / DAY - 3 + (w1.getDay() + 6) % 7) / 7);
  return d.getFullYear() + "-W" + String(n).padStart(2, "0");
}
function streakNow() {
  if (!S.lastDay) return 0;
  return (S.lastDay === today() || S.lastDay === dayStr(Date.now() - DAY)) ? S.streak : 0;
}
function dayXp() { return S.day === today() ? S.dayXp : 0; }
const weekXp = () => S.wk === weekId() ? S.wkXp : 0;
const weekDays = () => (S.wd && S.wd.wk === weekId() ? S.wd.d : [0, 0, 0, 0, 0, 0, 0]);
const MEDAL_DAYS = 5;
function addXp(n) {
  const t = today(), w = weekId();
  if (S.day !== t) { S.day = t; S.dayXp = 0; }
  if (S.wk !== w) { S.wk = w; S.wkXp = 0; }
  if (!S.wd || S.wd.wk !== w) S.wd = { wk: w, d: [0, 0, 0, 0, 0, 0, 0] };
  S.wd.d[(new Date().getDay() + 6) % 7] += n;
  S.dayXp += n; S.wkXp += n; S.xp += n;
  if (S.lastDay !== t) { S.streak = S.lastDay === dayStr(Date.now() - DAY) ? S.streak + 1 : 1; S.lastDay = t; }
  S.best = Math.max(S.best || 0, S.streak);
  save();
}

/* ========== server sync (Google-таблица) ========== */
async function api(action, data) {
  if (!API) throw new Error("no_api");
  // не ждём сеть бесконечно: через 20 с считаем, что связи нет
  const ctl = "AbortController" in window ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), 20000);
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, ...data }), signal: ctl ? ctl.signal : undefined });
    return await r.json();
  } finally { clearTimeout(t); }
}
function summary() {
  const nl = nextLesson();
  return {
    xp: S.xp, wk: weekId(), wkXp: weekXp(), goal: S.goal, days: weekDays(),
    daysMet: weekDays().filter(x => x >= S.goal).length, words: learnedCount("w"), phrases: learnedCount("p"),
    units: UNITS.filter(u => visible(u) && passedBy(u.lessons[u.lessons.length - 1].id)).length,
    streak: streakNow(), best: S.best || 0, current: nl ? nl.u.title + " — " + nl.title : "Курс пройден"
  };
}
function setBoard(b) { if (b && b.users) { BOARD = b; lsSet("a1_board", JSON.stringify(b)); } }
let pushT;
function queuePush() { clearTimeout(pushT); pushT = setTimeout(push, 2000); }
let pushing = false, pushAgain = false;
async function push() {
  if (!SESSION || !API || mine()) return;
  clearTimeout(pushT);
  // одно сохранение за раз: иначе старое могло прийти в таблицу позже нового
  if (pushing) { pushAgain = true; return; }
  pushing = true;
  const who = ME;
  try {
    const j = await api("save", { name: who, token: SESSION.token, summary: summary(), state: S });
    if (who !== ME) return;
    if (j.ok) { SYNC = { at: Date.now(), ok: true }; setBoard(j.board); }
    else if (j.error === "auth") { pushAgain = false; return logout("Войдите снова — вход устарел"); }
    else SYNC = { at: SYNC.at, ok: false };
  } catch (e) { SYNC = { at: SYNC.at, ok: false }; }
  finally {
    pushing = false;
    if (pushAgain && SESSION) { pushAgain = false; push(); }
  }
  refreshLive();
}
async function pull() {
  if (!SESSION || !API || mine()) return;
  try {
    const j = await api("load", { name: ME, token: SESSION.token });
    if (j.ok) {
      setBoard(j.board);
      adopt(j.state);
      SYNC = { at: Date.now(), ok: true };
      if (!j.state || (S.updatedAt || 0) > (j.state.updatedAt || 0)) push();
    } else if (j.error === "auth") return logout("Войдите снова — вход устарел");
  } catch (e) { SYNC = { at: SYNC.at, ok: false }; }
  if (!P) render();
}
// Берём с сервера, если там прогресс новее (например, занимались на другом устройстве).
function adopt(remote) {
  if (remote && (remote.updatedAt || 0) > (S.updatedAt || 0)) {
    S = revive(remote);
    lsSet(stateKey(), JSON.stringify(S));
  }
}
function refreshLive() { if (!P && (S.tab === "race" || S.tab === "me")) render(); }

/* ========== spaced repetition ========== */
const STEPS = [1, 3, 7, 16, 35, 80, 180];
function seed(items) { items.forEach(it => { if (!S.srs[it.k]) S.srs[it.k] = { s: 0, due: Date.now() + DAY * 0.7, l: 0 }; }); }
function grade(k, ok) {
  const r = S.srs[k]; if (!r) return;
  delete r.q;   // слово из темы, пройденной по проверке уровня, впервые спросили по-настоящему
  if (ok) { r.due = Date.now() + STEPS[Math.min(r.s, STEPS.length - 1)] * DAY * 0.95; r.s++; }
  else { r.s = 0; r.l = (r.l || 0) + 1; r.due = Date.now() + DAY * 0.4; }
}
function dueItems() {
  const n = Date.now();
  return Object.entries(S.srs).filter(([k, r]) => r.due <= n && ITEMS.has(k)).sort((a, b) => a[1].due - b[1].due).map(([k]) => ITEMS.get(k));
}
const learnedCount = t => Object.entries(S.srs).filter(([k, r]) => k[0] === t && r.s >= 2 && !r.q).length;
const seenCount = t => Object.keys(S.srs).filter(k => k[0] === t).length;

/* ========== unlocking ========== */
const isDone = id => !!S.done[id];
const passedBy = id => !!S.done[id] && !S.done[id].skip;   // пройдено уроком, а не проверкой уровня
function unlocked(l) {
  if (S.unlockAll) return true;
  const u = l.u, i = u.lessons.indexOf(l);
  if (i > 0) return isDone(u.lessons[i - 1].id);
  if (u.n === 0) return true;
  if (u.life) return isDone("u05-x");
  if (u.final) return isDone(CORE[CORE.length - 1].id + "-x");
  return isDone(UNITS[u.n - 1].id + "-x");
}
const visible = u => !u.owner || u.owner === ME;
// история в теме, где тест уже сдан, — по желанию: назад к ней не отправляем
const optional = l => l.kind === "story" && isDone(l.u.id + "-x");
const nextLesson = () => LESSONS.find(l => visible(l.u) && unlocked(l) && !isDone(l.id) && !optional(l));

/* ========== темп: сначала повторение, потом немного нового ========== */
const REVIEW_FIRST = 5;
const newToday = () => S.newDay === today() ? S.newIds.length : 0;
const limitHit = () => !S.unlockAll && newToday() >= S.newPerDay;
function countNew(id) {
  if (S.newDay !== today()) { S.newDay = today(); S.newIds = []; }
  if (!S.newIds.includes(id)) S.newIds.push(id);
}
function openLesson(l) {
  if (!isDone(l.id) && limitHit() && !confirm("Сегодня вы уже прошли новых уроков: " + newToday() + ". Чтобы слова запомнились, лучше продолжить завтра. Всё равно начать?")) return;
  startLesson(l);
}
const unitDone = u => u.lessons.filter(l => isDone(l.id)).length;

/* ========== speech ========== */
const TTS = "speechSynthesis" in window;
let VOICES = [];
function loadVoices() { if (TTS) VOICES = speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang)); }
if (TTS) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function pickVoice() {
  if (!VOICES.length) return null;
  return VOICES.find(v => v.name === S.voice)
    || VOICES.find(v => /en[-_]US/i.test(v.lang) && /Google|Samantha|Natural|Aria|Jenny|Ava/i.test(v.name))
    || VOICES.find(v => /en[-_]US/i.test(v.lang)) || VOICES[0];
}
function utter(text, slow) {
    let t = String(text).replace(/_{2,}/g, " ... ").replace(/[—–]/g, ",");
    // медленно = заметно медленнее текущей скорости + паузы между словами:
    // некоторые голоса (Android, онлайн-голоса Edge/Chrome) почти не меняют rate, а паузы слышны всегда
    if (slow) t = t.trim().split(/\s+/).map((w, i, a) => i < a.length - 1 && !/[.,!?;:]$/.test(w) ? w + "," : w).join(" ");
    const u = new SpeechSynthesisUtterance(t);
    const v = pickVoice(); u.lang = v ? v.lang : "en-US"; if (v) u.voice = v;
    u.rate = slow ? Math.max(0.3, Math.min(0.6, S.rate * 0.6)) : S.rate;
    return u;
}
let sayT, sayRun = 0, sayKeep;
function hush() { clearTimeout(sayT); sayRun++; VOX.stop(); if (TTS) speechSynthesis.cancel(); }
// onLine(i) — какая строка звучит сейчас, onLine(-1) — закончили
// who — кто говорит в истории: у каждого свой голос. Сначала живая запись, голос телефона — запасной
function say(text, slow, onLine, who) {
  if (!text || !text.length) return;
  if (S.vox !== 0) { hush(); if (VOX.say([].concat(text), { lang: "en", slow, rate: S.rate / .9, who: who && [].concat(who) }, onLine, () => sayPhone(text, slow, onLine))) return; }
  sayPhone(text, slow, onLine);
}
function sayPhone(text, slow, onLine) {
  if (!TTS) return;
  try {
    const list = [].concat(text).map(t => utter(t, slow)), run = ++sayRun;
    if (onLine) {
      list.forEach((u, i) => { u.onstart = () => run === sayRun && onLine(i); });
      list[list.length - 1].onend = () => run === sayRun && onLine(-1);
    }
    sayKeep = list;   // без ссылки Chrome может потерять onend
    const start = () => list.forEach(u => speechSynthesis.speak(u));
    clearTimeout(sayT);
    // iPhone озвучивает только прямо в ответ на нажатие, поэтому без задержки, если ничего не звучит
    if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); sayT = setTimeout(start, 40); }
    else start();
  } catch (e) {}
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = () => !!SR && S.speakEx;

let AC;
function beep(ok) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime;
    (ok ? [660, 990] : [260, 200]).forEach((f, i) => {
      const o = AC.createOscillator(), g = AC.createGain(), s = t + i * 0.09;
      o.type = ok ? "sine" : "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.14, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
      o.connect(g).connect(AC.destination); o.start(s); o.stop(s + 0.22);
    });
  } catch (e) {}
  const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  if (navigator.vibrate && touched) try { navigator.vibrate(ok ? 12 : 60); } catch (e) {}
}

/* ========== exercise builders ========== */
function distract(item, field, pool, n = 3) {
  const out = [];
  for (const c of shuffle(pool)) {
    if (c.k === item.k || c.ru === item.ru || norm(c.en) === norm(item.en)) continue;
    const v = c[field];
    if (v !== item[field] && !out.includes(v)) out.push(v);
    if (out.length === n) break;
  }
  return out;
}
function mkChoice(item, mode) {
  const field = mode === "ru2en" ? "en" : "ru";
  const pool = item.t === "w" ? ALL_WORDS : ALL_PHRASES;
  let d = distract(item, field, pool.filter(x => x.u === item.u));
  if (d.length < 3) d = d.concat(distract(item, field, pool).filter(v => !d.includes(v))).slice(0, 3);
  return { type: "choice", mode, item, options: shuffle([item[field], ...d]), answer: item[field] };
}
const tokens = s => s.replace(/[.,!?]/g, "").split(/\s+/).filter(Boolean);
function mkTiles(item, mode) {
  const toks = tokens(item.en), low = toks.map(t => t.toLowerCase());
  const extra = [];
  for (const p of shuffle(ALL_PHRASES)) {
    for (let w of tokens(p.en)) {
      if (!/^I('|$)/.test(w)) w = w.toLowerCase();
      if (!low.includes(w.toLowerCase()) && !extra.some(e => e.toLowerCase() === w.toLowerCase())) { extra.push(w); break; }
    }
    if (extra.length >= (toks.length > 6 ? 2 : 3)) break;
  }
  return { type: "tiles", mode, item, bank: shuffle([...toks, ...extra]) };
}
const mkGap = g => ({ type: "gap", gap: g, options: shuffle([g.a, ...g.wrong]) });
const mkType = item => ({ type: "type", item });
const mkIntro = item => ({ type: "intro", item });
const mkMatch = items => ({ type: "match", items });
const mkAsk = q => ({ type: "choice", mode: "ask", item: { en: q.en, ru: q.ru }, options: shuffle([q.a, ...q.wrong]), answer: q.a });
const mkSpeak = item => ({ type: "speak", item });
const fillGap = g => g.q.replace("___", g.a === "—" ? "" : g.a).replace(/\s+/g, " ").trim();
const reshuffle = st => {
  if (st.type === "choice" || st.type === "gap") return { ...st, options: shuffle(st.options) };
  if (st.type === "tiles") return { ...st, bank: shuffle(st.bank) };
  return { ...st };
};

function buildLesson(l) {
  const u = l.u, steps = [];
  if (l.kind === "theory") {
    (u.theory || []).forEach(b => steps.push({ type: "theory", block: b }));
    pick(u.gaps, 3).forEach(g => steps.push(mkGap(g)));
  } else if (l.kind === "words") {
    const ws = l.words;
    for (let i = 0; i < ws.length; i += 3) {
      const chunk = ws.slice(i, i + 3);
      chunk.forEach(w => steps.push(mkIntro(w)));
      shuffle(chunk).forEach(w => steps.push(mkChoice(w, "en2ru")));
    }
    if (ws.length >= 4) steps.push(mkMatch(pick(ws, 5)));
    shuffle(ws).forEach((w, i) => steps.push(i % 3 === 0 ? mkType(w) : i % 3 === 1 ? mkChoice(w, "audio") : mkChoice(w, "ru2en")));
  } else if (l.kind === "phrases") {
    const ps = u.phrases;
    for (let i = 0; i < ps.length; i += 2) {
      ps.slice(i, i + 2).forEach(p => steps.push(mkIntro(p)));
      ps.slice(i, i + 2).forEach(p => steps.push(mkChoice(p, "en2ru")));
    }
    shuffle(ps).forEach(p => steps.push(mkTiles(p, "ru")));
    pick(ps, 2).forEach(p => steps.push(mkTiles(p, "audio")));
    if (canSpeak()) pick(ps, 2).forEach(p => steps.push(mkSpeak(p)));
  } else if (l.kind === "grammar") {
    shuffle(u.gaps).forEach(g => steps.push(mkGap(g)));
    pick(u.phrases, 3).forEach(p => steps.push(mkTiles(p, "ru")));
    pick(u.phrases, 2).forEach(p => steps.push(mkChoice(p, "ru2en")));
  } else if (l.kind === "story") {
    steps.push({ type: "story", story: u.story });
    u.story.qs.forEach(q => steps.push(mkAsk(q)));
    if (ACT.roles(u.story).length) steps.push(ACT.step(u));
  } else if (l.kind === "test") {
    if (u.final) {
      pick(CORE.flatMap(x => x.gaps), 16).forEach(g => steps.push(mkGap(g)));
      const ws = pick(CORE.flatMap(x => x.words), 10);
      ws.forEach((w, i) => steps.push(i < 4 ? mkType(w) : i < 7 ? mkChoice(w, "ru2en") : mkChoice(w, "audio")));
      const ps = pick(CORE.flatMap(x => x.phrases), 14);
      ps.slice(0, 10).forEach(p => steps.push(mkTiles(p, "ru")));
      ps.slice(10).forEach(p => steps.push(mkChoice(p, "audio")));
    } else {
      pick(u.gaps, 6).forEach(g => steps.push(mkGap(g)));
      pick(u.words, 5).forEach((w, i) => steps.push(i < 2 ? mkType(w) : mkChoice(w, i < 4 ? "ru2en" : "audio")));
      pick(u.phrases, 4).forEach((p, i) => steps.push(i < 3 ? mkTiles(p, "ru") : mkChoice(p, "audio")));
    }
    return shuffle(steps);
  }
  return steps;
}
function buildReview(items) {
  return items.map(it => {
    const r = S.srs[it.k] || { s: 0 };
    let st;
    if (it.t === "w") st = r.s <= 1 ? mkChoice(it, Math.random() < 0.5 ? "en2ru" : "audio") : r.s <= 3 ? (Math.random() < 0.5 ? mkChoice(it, "ru2en") : mkType(it)) : mkType(it);
    else st = r.s <= 1 ? mkChoice(it, Math.random() < 0.5 ? "en2ru" : "audio") : r.s <= 3 ? mkTiles(it, "ru") : mkTiles(it, "audio");
    st.srsKey = it.k;
    return st;
  });
}

/* ========== player ========== */
// что прозвучит в уроке: записи голоса загружаем заранее
const voiced = st => st.story ? st.story.lines.map(l => [l.en, l.who]) : [st.item && st.item.en, st.gap && fillGap(st.gap), st.mode === "ask" && st.answer, ...(st.bank || []), ...(st.items || []).map(i => i.en), ...((st.block && st.block.ex) || []).map(e => e[0])].filter(Boolean).map(t => [t]);
let P = null;
const PRAISE = ["Верно!", "Отлично!", "Супер!", "Так держать!", "Правильно!", "Великолепно!"];
function startLesson(l) {
  const was = partOf(l);
  P = { mode: l.kind === "test" ? "test" : "lesson", lesson: l, steps: buildLesson(l), i: 0, correct: 0, total: 0, ...was };
  openPlayer();
  if (was) toast("Продолжаем с того же места");
}
// недоделанный урок: задания и место в нём хранятся три дня. Тест всегда начинается сначала
const partKey = () => "a1_part:" + ME;
function partOf(l) {
  try {
    const x = JSON.parse(lsGet(partKey()) || "null");
    if (x && l && x.id === l.id && Date.now() - x.at < 3 * DAY && x.i > 0 && x.i < x.steps.length) return { steps: x.steps, i: x.i, correct: x.correct, total: x.total, spoke: x.spoke };
  } catch (e) {}
  return null;
}
function keepPart() { if (P.mode === "lesson" && P.i > 0) lsSet(partKey(), JSON.stringify({ id: P.lesson.id, at: Date.now(), steps: P.steps, i: P.i, correct: P.correct, total: P.total, spoke: P.spoke })); }
function startReview(force) {
  let items = dueItems();
  if (!items.length && force) items = Object.entries(S.srs).filter(([k]) => ITEMS.has(k)).sort((a, b) => a[1].due - b[1].due).map(([k]) => ITEMS.get(k));
  const extra = !dueItems().length;   // тренировка сверх расписания — опыта меньше
  items = items.slice(0, 15);
  if (!items.length) return;
  P = { mode: "review", extra, steps: buildReview(shuffle(items)), i: 0, correct: 0, total: 0 };
  openPlayer();
}
function openPlayer() {
  $("#player").hidden = false; document.body.classList.add("in-player");
  $("#go").onclick = goClick; $("#pAlt").hidden = true; $("#pAlt").textContent = "К курсу";
  renderStep();
  if (S.vox !== 0) VOX.ahead(P.steps.flatMap(voiced));
}
function closePlayer() {
  $("#player").hidden = true; $("#pAlt").hidden = true; document.body.classList.remove("in-player");
  stopRec();
  hush();
  P = null; render();
}
function setGo(text, enabled) { const g = $("#go"); g.textContent = P && P.mode === "check" && text === "Проверить" ? "Дальше" : text; g.disabled = !enabled; }
function audioBtns(text) {
  return `<div class="aud"><button class="round" data-say="${esc(text)}" aria-label="Слушать">${ICON("sound")}</button><button class="round sm" data-slow="${esc(text)}" aria-label="Медленно">${ICON("slow")}</button></div>`;
}

function storyHtml(s) {
  return `<div class="story">${s.lines.map(l => `<div class="st-line"><button class="st-tx" data-line="${esc(l.en)}" data-who="${esc(l.who)}">${l.who ? `<i>${esc(l.who)}</i>` : ""}<b>${esc(l.en)}</b><small hidden>${esc(l.ru)}</small></button><button class="round sm st-slow" data-slow="${esc(l.en)}" data-who="${esc(l.who)}" aria-label="Медленно">${ICON("slow")}</button></div>`).join("")}</div>`;
}
function bindStory(root) {
  $$(".st-tx", root).forEach(b => b.onclick = () => { const t = $("small", b); t.hidden = !t.hidden; if (!t.hidden) say(b.dataset.line, false, null, b.dataset.who); });
}

function renderStep() {
  const st = P.steps[P.i], body = $("#pBody");
  body.className = "p-body t-" + st.type;
  keepPart();
  P.answered = false; P.sel = null; P.ans = []; P.miss = 0;
  $("#sheet").className = "sheet"; $("#sheet").innerHTML = "";
  $("#pFill").style.transform = `scaleX(${P.mode === "check" ? Math.min(.95, P.i / 15) : P.i / P.steps.length})`;
  $("#pTag").textContent = P.mode === "review" ? "Повторение" : P.mode === "check" ? "Проверка уровня" : P.lesson.u.title + " · " + P.lesson.title;
  setGo("Проверить", false);
  let h = "";
  const it = st.item;
  switch (st.type) {
    case "theory": {
      const b = st.block;
      h = `<div class="kicker">Правило</div><h2 class="p-h">${esc(b.h)}</h2><div class="theory">${own(b.t)}</div>
        <div class="exs">${(b.ex || []).map(e => `<button class="ex" data-say="${esc(e[0])}"><span class="ex-ic">${ICON("sound")}</span><span><b>${esc(e[0])}</b><small>${esc(e[1])}</small></span></button>`).join("")}</div>`;
      setGo("Понятно", true); break;
    }
    case "intro":
      h = `<div class="kicker">${it.t === "w" ? "Новое слово" : "Новая фраза"}</div>
        <div class="intro"><div class="${it.t === "w" ? "big-en" : "big-ph"}">${esc(it.en)}</div>
        ${it.ipa ? `<div class="ipa">[${esc(it.ipa)}]</div>` : ""}<div class="big-ru">${esc(it.ru)}</div>${audioBtns(it.en)}</div>
        <p class="hint">${it.ipa && !P.i && !seenCount("w") ? "Послушайте и повторите вслух. В скобках записано звучание: разбирать значки сейчас не нужно" : "Послушайте и повторите вслух 2–3 раза"}</p>`;
      setGo("Дальше", true); if (S.auto) say(it.en); break;
    case "story":
      h = `<div class="kicker">История</div><h2 class="p-h">${esc(st.story.title)}</h2>
        <div class="st-bar"><button class="btn" data-all="0">▶ Слушать всё</button><button class="btn" data-all="1">${ICON("slow")} Медленно</button></div>
        <p class="hint">Сначала послушайте. Нажмите на строку, чтобы увидеть перевод</p>${storyHtml(st.story)}`;
      setGo("К вопросам", true); break;
    case "choice": {
      const top = st.mode === "ask" ? `<div class="kicker">Вопрос по истории</div><div class="q-en">${esc(it.en)}</div><div class="gap-ru">${esc(it.ru)}</div>${audioBtns(it.en)}`
        : st.mode === "en2ru" ? `<div class="kicker">Выберите перевод</div><div class="q-en">${esc(it.en)}</div>${audioBtns(it.en)}`
        : st.mode === "ru2en" ? `<div class="kicker">Как сказать по-английски?</div><div class="q-ru">${esc(it.ru)}</div>`
        : `<div class="kicker">Что вы услышали?</div><div class="listen">${audioBtns(it.en)}</div>`;
      h = `${top}<div class="opts">${st.options.map((o, i) => `<button class="opt" data-opt="${i}"><span class="num">${i + 1}</span>${esc(o)}</button>`).join("")}</div>`;
      if (st.mode === "ask") h += `<button class="link" id="stAgain">Перечитать историю</button>`;
      if (S.auto && st.mode !== "ru2en") say(it.en);
      break;
    }
    case "type":
      h = `<div class="kicker">Напишите по-английски</div><div class="q-ru">${esc(it.ru)}</div>
        <input id="typeIn" class="type-in" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Введите ответ">
        <button class="link" id="hintBtn">Подсказка</button><div id="hintOut" class="hint-out"></div>`;
      break;
    case "tiles":
      h = `<div class="kicker">${st.mode === "ru" ? "Соберите фразу по-английски" : "Соберите то, что услышали"}</div>
        ${st.mode === "ru" ? `<div class="q-ru">${esc(it.ru)}</div>` : `<div class="listen">${audioBtns(it.en)}</div>`}
        <div class="tiles-ans" id="tAns"></div><div class="tiles-bank" id="tBank"></div>`;
      if (st.mode === "audio") say(it.en);
      break;
    case "gap": {
      const g = st.gap, parts = g.q.split("___");
      h = `<div class="kicker">Вставьте пропущенное</div><div class="gap-q">${esc(parts[0])}<span class="blank" id="blank">&nbsp;</span>${esc(parts[1] || "")}</div>
        ${g.ru ? `<div class="gap-ru">${esc(g.ru)}</div>` : ""}
        <div class="chips">${st.options.map((o, i) => `<button class="chip" data-opt="${i}">${esc(o)}</button>`).join("")}</div>`;
      break;
    }
    case "match": {
      const L = shuffle(st.items), R = shuffle(st.items);
      h = `<div class="kicker">Найдите пары</div><div class="match">
        <div>${L.map(x => `<button class="mt" data-side="L" data-k="${esc(x.k)}">${esc(x.en)}</button>`).join("")}</div>
        <div>${R.map(x => `<button class="mt" data-side="R" data-k="${esc(x.k)}">${esc(x.ru)}</button>`).join("")}</div></div>`;
      P.matched = 0; P.pick = { L: null, R: null };
      setGo("Найдите все пары", false); break;
    }
    case "speak":
      h = `<div class="kicker">Скажите вслух</div><div class="q-en">${esc(it.en)}</div><div class="gap-ru">${esc(it.ru)}</div>${audioBtns(it.en)}
        <button class="mic" id="mic" aria-label="Говорить">${ICON("mic")}</button><div class="mic-out" id="micOut">Нажмите на микрофон и произнесите фразу</div>`;
      setGo("Пропустить", true); break;
  }
  if (P.mode === "check") h += `<button class="btn dunno" id="dunno">Не знаю</button>`;
  body.innerHTML = h;
  body.scrollTop = 0;
  if (!CALM.matches) body.animate([{ opacity: 0, transform: "translateX(16px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" });
  bindStep(st);
}

function bindStep(st) {
  const body = $("#pBody"), dn = $("#dunno", body);
  if (dn) dn.onclick = () => levelStep(false);
  if (st.type === "story") {
    bindStory(body);
    $$("[data-all]", body).forEach(b => b.onclick = () => say(st.story.lines.map(l => l.en), b.dataset.all === "1",
      i => $$(".st-line", body).forEach((x, n) => x.classList.toggle("now", n === i)), st.story.lines.map(l => l.who)));
  }
  const ag = $("#stAgain", body);
  if (ag) ag.onclick = () => { modal(`<h2 class="p-h">${esc(P.lesson.u.story.title)}</h2>` + storyHtml(P.lesson.u.story)); bindStory($("#mBody")); };
  if (st.type === "choice") $$(".opt", body).forEach(b => b.onclick = () => {
    if (P.answered) return;
    $$(".opt", body).forEach(x => x.classList.remove("sel")); b.classList.add("sel");
    P.sel = st.options[+b.dataset.opt]; setGo("Проверить", true);
  });
  if (st.type === "gap") $$(".chip", body).forEach(b => b.onclick = () => {
    if (P.answered) return;
    $$(".chip", body).forEach(x => x.classList.remove("sel")); b.classList.add("sel");
    P.sel = st.options[+b.dataset.opt]; $("#blank").textContent = P.sel === "—" ? "∅" : P.sel; $("#blank").classList.add("filled");
    setGo("Проверить", true);
  });
  if (st.type === "type") {
    const inp = $("#typeIn"); setTimeout(() => inp.focus(), 60);
    inp.oninput = () => setGo("Проверить", inp.value.trim().length > 0);
    let hints = 0;
    $("#hintBtn").onclick = () => { hints = Math.min(hints + 1, st.item.en.length); $("#hintOut").className = "hint-out"; $("#hintOut").textContent = st.item.en.slice(0, hints) + "…"; P.hinted = true; };
    P.hinted = false;
  }
  if (st.type === "role") ACT.open(body, st);
  if (st.type === "tiles") drawTiles(st);
  if (st.type === "match") $$(".mt", body).forEach(b => b.onclick = () => matchTap(st, b));
  if (st.type === "speak") $("#mic").onclick = () => listenSpeak(st);
}

function drawTiles(st) {
  const ans = $("#tAns"), bank = $("#tBank");
  ans.innerHTML = P.ans.map((bi, pos) => `<button class="tile" data-pos="${pos}">${esc(st.bank[bi])}</button>`).join("") || `<span class="placeholder">Нажимайте на слова ниже</span>`;
  bank.innerHTML = st.bank.map((w, bi) => `<button class="tile ${P.ans.includes(bi) ? "used" : ""}" data-bi="${bi}">${esc(w)}</button>`).join("");
  $$(".tile[data-pos]", ans).forEach(b => b.onclick = () => { if (P.answered) return; P.ans.splice(+b.dataset.pos, 1); drawTiles(st); });
  $$(".tile[data-bi]", bank).forEach(b => b.onclick = () => {
    if (P.answered || P.ans.includes(+b.dataset.bi)) return;
    P.ans.push(+b.dataset.bi); say(st.bank[+b.dataset.bi]); drawTiles(st);
  });
  setGo("Проверить", P.ans.length > 0);
}

function matchTap(st, b) {
  if (b.classList.contains("done")) return;
  const side = b.dataset.side;
  $$(`.mt[data-side="${side}"]`).forEach(x => x.classList.remove("sel"));
  b.classList.add("sel"); P.pick[side] = b;
  if (side === "L") say(ITEMS.get(b.dataset.k)?.en || b.textContent);
  const { L, R } = P.pick;
  if (L && R) {
    if (L.dataset.k === R.dataset.k) {
      [L, R].forEach(x => { x.classList.remove("sel"); x.classList.add("done"); });
      P.matched++;
      if (P.matched === st.items.length) {
        P.answered = true; beep(true); record(st, P.miss <= 1);
        setGo("Дальше", true);
      }
    } else {
      P.miss++; beep(false);
      [L, R].forEach(x => { x.classList.remove("sel"); x.classList.add("wrong"); setTimeout(() => x.classList.remove("wrong"), 450); });
    }
    P.pick = { L: null, R: null };
  }
}

let REC = null;
function stopRec() { ACT.stop(); if (REC) { try { REC.abort(); } catch (e) {} REC = null; } }
function listenSpeak(st) {
  if (REC || P.answered) return;                       // уже слушаем или фраза уже засчитана
  const out = $("#micOut"), mic = $("#mic");
  const still = () => P && P.steps[P.i] === st && document.body.contains(out);
  try {
    const r = new SR(); REC = r; r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 3;
    mic.classList.add("on"); out.textContent = "Слушаю…"; out.className = "mic-out";
    r.onresult = e => {
      if (!still()) return;
      const alts = [...e.results[0]].map(a => a.transcript);
      const { score, heard } = ACT.match(st.item.en, alts);
      if (score >= 0.7) { beep(true); out.innerHTML = `Отлично! Услышал: «${esc(heard)}»`; out.className = "mic-out good"; setGo("Дальше", true); P.answered = true; P.spoke = (P.spoke || 0) + 1; }
      else { out.innerHTML = `Услышал: «${esc(heard)}». Попробуйте ещё раз — медленнее и чётче.`; }
    };
    r.onerror = e => {
      if (!still()) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        // на iPhone в режиме «на экране Домой» распознавание недоступно — больше не предлагаем
        S.speakEx = false; if (e.error === "service-not-allowed") S.noSR = 1; save();
        out.textContent = "Микрофон недоступен на этом устройстве. Задания на произношение отключены (включить можно в Профиле).";
      } else out.textContent = e.error === "no-speech" ? "Ничего не услышал. Нажмите на микрофон и скажите фразу." : "Не расслышал. Попробуйте ещё раз.";
    };
    r.onend = () => { REC = null; mic.classList.remove("on"); };
    r.start();
  } catch (e) { REC = null; mic.classList.remove("on"); out.textContent = "Распознавание речи недоступно в этом браузере. Нажмите «Пропустить»."; }
}

function record(st, ok) {
  if (!st.retry) { P.total++; if (ok) P.correct++; if (st.srsKey) grade(st.srsKey, ok); }
  // повтор ошибки встаёт в конец, но перед ролью: роль всегда последняя
  if (!ok && P.mode !== "test" && !st.retry) P.steps.splice(P.steps.length - (P.steps[P.steps.length - 1].type === "role"), 0, { ...reshuffle(st), retry: true });
}

function check() {
  const st = P.steps[P.i];
  let ok = false, right = "", note = "", sayText = "";
  if (st.type === "type" && /[а-яё]/i.test($("#typeIn").value)) {
    const h = $("#hintOut"), i = $("#typeIn"); h.className = "hint-out kb"; h.textContent = "Здесь русские буквы. Переключите клавиатуру на английскую и напишите ещё раз";
    i.focus(); i.select(); return;
  }
  $$(".opt.sel, .chip.sel").forEach(b => b.classList.remove("sel"));
  if (st.type === "choice") {
    ok = P.sel === st.answer; right = st.answer; sayText = st.mode === "ask" ? st.answer : st.item.en;
    note = st.mode === "ask" ? "" : st.mode === "ru2en" ? st.item.ru : st.item.en + " — " + st.item.ru;
    $$(".opt").forEach(b => { const v = st.options[+b.dataset.opt]; if (v === st.answer) b.classList.add("right"); else if (v === P.sel) b.classList.add("bad"); });
  } else if (st.type === "type") {
    const v = norm($("#typeIn").value), a = norm(st.item.en);
    ok = v === a; right = st.item.en; sayText = st.item.en; note = st.item.ru;
    // у слова бывает второй верный вариант из курса: return / come back
    if (!ok && ALL_WORDS.some(w => w.ru === st.item.ru && norm(w.en) === v)) { ok = true; note = "Тоже верно! Здесь учим: " + st.item.en; }
    if (!ok && a.length >= 4 && lev(v, a) <= 1) { ok = true; note = "Небольшая опечатка — пишется: " + st.item.en; }
    if (ok && P.hinted) note = (note ? note + " · " : "") + (P.mode === "test" ? "с подсказкой не засчитано" : "с подсказкой, поэтому слово ещё вернётся");
    $("#typeIn").disabled = true; $("#typeIn").classList.add(ok ? "right" : "bad");
  } else if (st.type === "tiles") {
    const v = P.ans.map(i => st.bank[i]).join(" ");
    ok = norm(v) === norm(st.item.en); right = st.item.en; sayText = st.item.en; note = st.item.ru;
    $("#tAns").classList.add(ok ? "right" : "bad");
  } else if (st.type === "gap") {
    ok = P.sel === st.gap.a; right = fillGap(st.gap); sayText = right; note = st.gap.ru;
    $("#blank").classList.add(ok ? "right" : "bad");
    $$(".chip").forEach(b => { const v = st.options[+b.dataset.opt]; if (v === st.gap.a) b.classList.add("right"); else if (v === P.sel) b.classList.add("bad"); });
  }
  if (P.mode === "check") return levelStep(ok);
  P.answered = true; P.checkedAt = Date.now();
  record(st, ok && !(st.type === "type" && P.hinted)); beep(ok);
  const sh = $("#sheet");
  sh.className = "sheet show " + (ok ? "ok" : "bad");
  sh.innerHTML = `<div class="sh-t">${ok ? "✓ " + PRAISE[Math.random() * PRAISE.length | 0] : "✗ Правильный ответ:"}</div>
    ${ok && st.type === "choice" && st.mode !== "ru2en" ? "" : `<button class="sh-a" data-say="${esc(sayText)}">${ICON("sound")} ${esc(right)}</button>`}
    ${note ? `<div class="sh-n">${esc(note)}</div>` : ""}
    ${!ok && P.mode !== "test" ? `<div class="sh-n dim">Это задание вернётся в конце урока</div>` : ""}`;
  if (S.auto && sayText) say(sayText);
  setGo("Дальше", true);
}

function goClick() {
  if (!P || P.finished) return;
  // случайное двойное нажатие не должно проглатывать экран с правильным ответом
  if (P.checkedAt && Date.now() - P.checkedAt < 400) return;
  const st = P.steps[P.i];
  if (st.type === "story") hush();
  if (st.type === "role" && ACT.next()) return;
  const passive = st.type === "story" || st.type === "theory" || st.type === "intro" || st.type === "speak" || st.type === "match" || st.type === "role";
  if (passive || P.answered) { stopRec(); P.checkedAt = 0; P.i++; return P.i >= P.steps.length ? finish() : renderStep(); }
  check();
}

function finish() {
  if (P.mode === "role") {
    const xp = (P.spoke || 0) * 2;
    if (xp) { addXp(xp); save(); toast("+" + xp + " опыта"); }
    push(); return closePlayer();
  }
  if (P.mode === "lesson") lsDel(partKey());
  const pct = P.total ? Math.round(P.correct / P.total * 100) : 100;
  const again = P.mode !== "review" && passedBy(P.lesson.id);
  let xp = 5 + P.correct + (P.spoke || 0) * 2 + (pct === 100 && P.total >= 5 && !again ? 10 : 0);
  let title, sub, passed = true;
  if (P.mode === "review") {
    title = "Повторение завершено"; sub = `Правильно с первого раза: ${P.correct} из ${P.total}. Слова, которые вы помните, вернутся реже, а забытые — завтра.`;
    if (P.extra) { xp = Math.max(2, Math.round(xp / 3)); sub += " Это была тренировка сверх расписания — опыта за неё меньше."; }
  } else {
    const l = P.lesson;
    if (l.kind === "test") {
      passed = pct >= 80;
      if (passed && !again) countNew(l.id);
      if (passed) { xp += l.u.final ? 100 : 20; seed([...(l.u.final ? [] : l.u.words), ...(l.u.final ? [] : l.u.phrases)]); }
      title = passed ? (l.u.final ? "Уровень A1 пройден!" : "Тест сдан!") : "Почти! Нужно 80 %";
      sub = passed ? (l.u.final ? "Вы прошли весь курс. Это настоящий уровень A1 — можно объясняться в магазине, кафе, на работе и в дороге. Продолжайте повторять слова каждый день." : "Следующая тема открыта.")
        : "Повторите слова и правило этой темы и попробуйте снова — каждый раз вопросы новые.";
    } else {
      if (l.kind === "words") seed(l.words);
      if (l.kind === "phrases") seed(l.u.phrases);
      if (!again) countNew(l.id);
      title = pct >= 90 ? "Превосходно!" : pct >= 70 ? "Хорошая работа!" : "Урок пройден";
      sub = l.kind === "words" || l.kind === "phrases" ? "Новые слова добавлены в повторение — они вернутся завтра." : "Продолжайте в том же духе.";
    }
    if (passed) { const prev = S.done[l.id]; S.done[l.id] = { best: Math.max(pct, prev ? prev.best || 0 : 0), at: Date.now() }; }
    // за повтор уже пройденного урока опыта меньше — чтобы соревнование было честным
    if (again) { xp = Math.max(2, Math.round(xp / 3)); sub += " Урок пройден повторно — опыта меньше, чем за новый."; }
  }
  addXp(xp); save(); push();
  const nl = nextLesson(), due = dueItems().length;
  $("#pFill").style.transform = "scaleX(1)";
  $("#sheet").className = "sheet";
  $("#pBody").innerHTML = `<div class="result">
    <div class="res-ring" style="--p:${pct}"><span>${pct}%</span></div>
    <h2>${title}</h2><p>${sub}</p>
    <div class="res-stats"><div><b>+${xp}</b>опыта</div><div><b>${P.correct}/${P.total}</b>с первого раза</div><div><b>${streakNow()}</b>${plural(streakNow(), "день", "дня", "дней")} подряд</div></div>
  </div>`;
  const g = $("#go");
  if (P.mode === "lesson" || P.mode === "test") {
    if (!passed) { g.textContent = "Попробовать снова"; g.disabled = false; const l = P.lesson; g.onclick = () => { g.onclick = goClick; startLesson(l); }; }
    else if (due >= REVIEW_FIRST) { g.textContent = "Повторить слова"; g.disabled = false; g.onclick = () => { g.onclick = goClick; startReview(false); }; }
    else if (nl && limitHit()) { g.textContent = "На сегодня хватит"; g.disabled = false; g.onclick = () => { g.onclick = goClick; closePlayer(); }; }
    else if (nl) { g.textContent = "Дальше: " + nl.title; g.disabled = false; g.onclick = () => { g.onclick = goClick; startLesson(nl); }; }
    else { g.textContent = "К курсу"; g.disabled = false; g.onclick = () => { g.onclick = goClick; closePlayer(); }; }
  } else { g.textContent = "Готово"; g.disabled = false; g.onclick = () => { g.onclick = goClick; closePlayer(); }; }
  $("#pAlt").hidden = false;
  P.finished = true;
}

/* ========== проверка уровня ==========
   Ищем первую незнакомую тему делением пополам. Тему человек знает, если ответил верно на 3 вопроса из 3 или из 4;
   после двух промахов считаем, что нет. Всего 10–20 вопросов. */
const coreAt = () => { const i = CORE.findIndex(u => !isDone(u.lessons[u.lessons.length - 1].id)); return i < 0 ? CORE.length : i; };
function startLevel() {
  const from = coreAt(); if (from >= CORE.length) return;
  P = { mode: "check", steps: [], i: 0, correct: 0, total: 0, lv: { from, lo: from, hi: CORE.length } };
  levelBlock(); openPlayer();
}
function levelBlock() {
  const c = P.lv, u = CORE[c.m = (c.lo + c.hi) >> 1], ph = shuffle(u.phrases).sort((a, b) => (tokens(a.en).length > 6) - (tokens(b.en).length > 6));
  c.n = c.ok = 0;
  P.steps.push(mkChoice(pick(u.words, 1)[0], "ru2en"), mkGap(pick(u.gaps, 1)[0]), mkTiles(ph[0], "ru"), mkTiles(ph[1], "ru"));
}
function levelStep(ok) {
  const c = P.lv; c.n++; P.total++;
  if (ok) { c.ok++; P.correct++; }
  hush();
  const knows = c.ok >= 3;
  if (knows || c.n - c.ok >= 2) {
    if (knows) c.lo = c.m + 1; else c.hi = c.m;
    P.steps.length = P.i + 1;
    if (c.lo >= c.hi) return levelEnd();
    levelBlock();
  }
  P.i++; renderStep();
}
function levelEnd() {
  const { from, lo } = P.lv, u = CORE[lo], got = lo - from, g = $("#go"), alt = $("#pAlt");
  P.finished = true;
  $("#pFill").style.transform = "scaleX(1)"; $("#sheet").className = "sheet";
  $("#pBody").innerHTML = `<div class="result lv"><div class="lv-hk">${ART.wide()}${ART.hiker(ME)}</div>
    <div class="kicker">${u ? "Ваша тема" : "Проверка пройдена"}</div><h2>${u ? esc(u.title) : "Все темы курса вам знакомы"}</h2>
    <p>${!got ? (from ? "Вы на своём месте: продолжайте с той же темы." : "Начнём с первой темы: так основа будет крепкой.")
      : `${plural(got, "Знакома", "Знакомы", "Знакомы")} ${got} ${plural(got, "тема", "темы", "тем")}, можно не проходить. Знакомые слова будут понемногу попадаться в повторении: вдруг что-то забылось.`}${u ? "" : " Остался экзамен A1."}</p></div>`;
  g.textContent = got ? (u ? "Начать отсюда" : "К экзамену") : from ? "Продолжить" : "Начать"; g.disabled = false;
  g.onclick = () => { g.onclick = goClick; placeAt(lo); S.tab = "home"; closePlayer(); scrollTo(0, 0); };
  alt.textContent = from ? "Не менять" : "С нуля"; alt.hidden = !got;
}
function placeAt(k) {
  const at = Date.now(), know = [];
  CORE.slice(0, k).forEach(u => u.lessons.forEach(l => {
    if (isDone(l.id)) return;
    S.done[l.id] = { at, skip: 1 };
    know.push(...(l.kind === "words" ? l.words : l.kind === "phrases" ? u.phrases : []));
  }));
  // знакомые слова не сваливаем в один день: по 8 в сутки
  shuffle(know.filter(it => !S.srs[it.k])).forEach((it, i) => { S.srs[it.k] = { s: 3, l: 0, q: 1, due: at + DAY * (1 + Math.floor(i / 8)) }; });
  save(); push();
}

/* ========== screens ========== */
function render() {
  if (S.tab === "talk" && !TALK.on()) S.tab = "home";
  if (S.tab === "race" && mine()) S.tab = "me";
  $("#tabTalk").hidden = !TALK.on();
  $("meta[name=theme-color]").content = ({ talk: 1, home: 1, me: 1 })[S.tab] ? "#FFF4E3" : "#FFFCF6";
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === ({ race: "me", dict: "me", play: "home" }[S.tab] || S.tab)));
  ({ home: homeView, review: reviewView, race: raceView, dict: dictView, me: meView, talk: TALK.view, play: PLAY.view }[S.tab] || homeView)();
}
/* Живой экран: небо по времени суток, глубина при наклоне телефона, моргание, мягкий переход между разделами. */
const CALM = matchMedia("(prefers-reduced-motion: reduce)");
function sky() { const h = new Date().getHours(); document.documentElement.dataset.sky = h >= 5 && h < 10 ? "dawn" : h >= 10 && h < 17 ? "day" : h >= 17 && h < 21 ? "dusk" : "night"; }
sky(); setInterval(sky, 60000);
(() => {
  // датчик наклона дрожит, поэтому картинка плавно догоняет его, а мелочь не замечает
  let base = null, want = 0, now = 0, run = false;
  const step = () => {
    const p = $(".poster"); now += (want - now) * .07;
    if (!p || Math.abs(want - now) < .004) { run = false; return; }
    const b = $(".l-hill", p); if (b) b.style.transform = `translate3d(${(now * 7).toFixed(2)}px,0,0) scale(1.05)`;
    requestAnimationFrame(step);
  };
  addEventListener("deviceorientation", e => {
    if (e.gamma === null || CALM.matches || S.tab !== "home" || document.hidden) return;
    base = base === null ? e.gamma : base + (e.gamma - base) * .01;
    const t = Math.max(-1, Math.min(1, (e.gamma - base) / 20)); if (Math.abs(t - want) < .03) return;
    want = t; if (!run) { run = true; requestAnimationFrame(step); }
  });
  // моргают по очереди, а не хором
  const blink = () => {
    const l = document.hidden || CALM.matches ? [] : $$(".bust"), b = l[Math.random() * l.length | 0];
    if (b) { b.classList.add("blink"); setTimeout(() => b.classList.remove("blink"), 150); }
    setTimeout(blink, (2600 + Math.random() * 3000) / Math.max(1, l.length));
  };
  setTimeout(blink, 1500);
})();
// Пока человек смотрит на первый экран, в паузах готовим остальные: размеры букв и пейзаж профиля.
// Иначе первое открытие каждой вкладки подвисает.
let warmed = false;
function warm() {
  if (warmed || !window.requestIdleCallback) return;
  warmed = true;
  const box = document.createElement("div"); box.className = "warm"; box.setAttribute("aria-hidden", "true"); document.body.append(box);
  const abc = "АБВГДЕабвгдежзийклмнопрстуфхцчшщыьэюя 0123456789 abcdefghijklmnop";
  const jobs = "46/600/-.05 42/600/-.045 40/750/-.025 38/600/-.04 36/600/-.045 34/600/-.045 31/600/-.045 27/600/-.045 27/700/-.03 21/650/0 18/600/0 18/700/0 17/600/0 17/500/0 17/650/0 17/700/0 16/600/0 16/500/0 15/600/0 15/500/0 14/650/0 14/600/0 13/700/0 12/600/0 12/500/0 12/400/0"
    .split(" ").map(k => () => { const [z, w, l] = k.split("/"); box.innerHTML = `<p style="font-size:${z}px;font-weight:${w};letter-spacing:${l}em">${abc}</p>`; });
  jobs.push(() => { ART.warm(["land-h"].concat(mine() ? [] : ME)); }, () => { if (TALK.on()) ART.warm([TALK.lang() + "-f"]); });
  jobs.push(() => { if (TALK.on() && LIVE.ok()) LIVE.warm(); });
  jobs.push(() => { if (TALK.on() && LIVE.ok()) LIVE.warm(true); }); // звук переводчика и разговоров тоже готовим в паузе
  // записи голоса для следующего урока: он откроется сразу со звуком, даже без интернета
  jobs.push(() => { const l = nextLesson(); if (l && S.vox !== 0) VOX.ahead(buildLesson(l).flatMap(voiced)); });
  const next = () => { const j = jobs.shift(); if (!j) return box.remove(); j(); void box.offsetHeight; requestIdleCallback(next, { timeout: 2000 }); };
  document.fonts.ready.then(() => requestIdleCallback(next, { timeout: 2000 }));
}
let gliding = 0;
function glide(tab) {
  if (CALM.matches) return go(tab);
  // Кнопка отвечает сразу, старый экран гаснет, новый собирается, пока его не видно.
  // Прозрачность рисует видеочип, поэтому сборка экрана движению не мешает.
  const me = ++gliding, box = $("#app");
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  const out = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: "ease-in", fill: "forwards" });
  setTimeout(() => {
    if (me === gliding) { go(tab); box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); }
    out.cancel();
  }, 100);
}
function go(tab) {
  if (S.tab === "talk" || S.tab === "play") TALK.stop();
  S.tab = tab; save(); render(); window.scrollTo(0, 0);
  if (tab === "race") push();
}

function topBar() {
  const dx = dayXp(), pct = Math.min(100, Math.round(dx / S.goal * 100));
  return `<div class="topbar"><button class="tb-me" id="tbMe" title="Профиль">${ART.face(ME)}</button><div class="tb-hi">${PEOPLE[ME].name}<small>${streakNow() ? streakNow() + " " + plural(streakNow(), "день", "дня", "дней") + " подряд" : "Начнём сегодня"}</small></div>
    <div class="tb-goal" title="Цель дня"><div class="goal-ring" style="--p:${pct}"></div><span>${dx} из ${S.goal}</span></div></div>`;
}

// на главном экране только текущая и следующая тема, остальное по кнопке
let allUnits = false;
function nowUnits() {
  const list = [...CORE, ...UNITS.filter(u => u.life && visible(u)), ...UNITS.filter(u => u.final)], nl = nextLesson();
  const i = nl ? list.indexOf(nl.u) : 0;
  return list.slice(Math.max(0, i), Math.max(0, i) + 2);
}
function homeView() {
  let ph;
  const nl = nextLesson(), due = dueItems().length, rest = limitHit(), revFirst = due >= REVIEW_FIRST;
  const myLessons = LESSONS.filter(l => visible(l.u));
  const doneAll = myLessons.filter(l => passedBy(l.id)).length;
  const floorU = UNITS.filter(visible), doneU = floorU.filter(u => unitDone(u) === u.lessons.length).length;
  const left = S.newPerDay - newToday(), act = ACT.pick(), part = !!partOf(nl);
  const todo = myLessons.filter(l => !isDone(l.id)).length, months = Math.max(1, Math.round(todo / S.newPerDay / 30));
  const sect = (title, list) => `<h3 class="sec">${title}</h3>` + list.map(unitCard).join("");
  $("#app").innerHTML = `<section class="poster${nl && nl.u.title.length > 22 ? " long" : ""}${nl && nl.u.title.length > 36 ? " xl" : ""}">
      ${ART.trail(floorU.map(u => unitDone(u) === u.lessons.length ? 2 : nl && nl.u === u ? 1 : 0), ME, nl ? unitDone(nl.u) / nl.u.lessons.length : 0)}
      ${topBar()}
      <div class="po-t">${nl ? `<div class="kicker">${esc(nl.title)}</div><h1>${esc(nl.u.title).replace(/(\d)–(\d)/g, "$1\u2060–\u2060$2")}</h1>` : `<h1>Вершина ваша: курс пройден</h1>`}</div>
      <div class="po-b"><p>${doneU ? `${floorU.some(u => (S.done[u.lessons[0].id] || {}).skip) ? "Позади" : "Пройдено"} тем: ${doneU} из ${floorU.length}` : left > 0 && !rest ? `${newToday() ? "Сегодня ещё" : "Сегодня"} ${left} ${plural(left, "короткий урок", "коротких урока", "коротких уроков")}, около ${left * 5} минут` : "Каждая тема приближает к вершине"}</p>
      ${revFirst ? `<button class="btn sun big" id="revFirst">Сначала повторить · ${due}</button>` : ""}
      ${nl && rest ? `<p><b>На сегодня нового хватит.</b> Завтра продолжим.</p><button class="link" id="cont">Всё равно продолжить</button>`
        : nl ? `<button class="btn ${revFirst ? "ghost" : "sun"} big" id="cont">${part ? "Закончить урок" : doneAll ? "Продолжить" : "Начать"}</button>` : ""}</div></section>
    ${!S.seenIntro ? `<div class="card tutor"><div class="tutor-h">Как всё устроено</div>
      <ul><li>Каждый день короткое повторение и ${S.newPerDay}\u00a0${plural(S.newPerDay, "новый урок", "новых урока", "новых уроков")}.</li>
      <li>Повторяйте вслух за диктором, можно шёпотом.</li>
      <li>Ошиблись — ничего страшного: слово придёт ещё раз.</li>
      <li>До конца курса ${todo} ${plural(todo, "урок", "урока", "уроков")}. В таком темпе это примерно ${months} ${plural(months, "месяц", "месяца", "месяцев")}.</li></ul>
      <button class="btn" id="introOk">Понятно</button></div>` : ""}
    ${due && !revFirst ? `<div class="card rev-mini" id="revMini"><div><b>${due ? due + " на повторение" : "Повторение сделано ✓"}</b><small>${due ? "Сначала повторите — так слова не забываются" : "Новые слова для повторения появятся завтра"}</small></div><span class="arrow">›</span></div>` : ""}
    ${TALK.on() ? `<button class="duo" id="tTalk">${ART.wide()}<b>${{ vi: "Xin chào", en: "Hello", zh: "你好" }[TALK.lang()]}</b><b>Здравствуйте</b><i>${ICON("mic")}</i></button>` : ""}
    ${TALK.on() && (ph = TALK.phrases()).n ? `<button class="pics ph-home" id="phOpen"><b>Урок из ваших фраз<small>«${esc(ph.ex)}»${ph.n > 1 ? " и ещё " + (ph.n - 1) : ""}</small></b>${ICON("next")}</button>` : ""}
    ${TALK.on() ? `<button class="pics rl-home" id="rlOpen"><b>Поговорить с ИИ<small>Рынок, кафе, аптека: говорите сами, без переводчика</small></b>${ICON("next")}</button>` : ""}
    ${act ? `<button class="pics act-home" id="actOpen"><b>Сыграть роль<small>История «${esc(act.story.title)}»: отвечайте вслух за героя</small></b>${ICON("next")}</button>` : ""}
    ${doneAll ? `<button class="pics inst-home" data-install hidden><b>Поставить на экран телефона<small>Откроется как приложение и будет работать без интернета</small></b>${ICON("next")}</button>` : ""}
    ${doneAll && rest && !S.rem ? `<button class="pics rem-home" id="remOpen"><b>Напоминать о занятии<small>Каждый день в удобное время, в календаре телефона</small></b>${ICON("next")}</button>` : ""}
    <button class="pics" id="plOpen"><b>Слова с картинками</b>${ICON("next")}</button>
    ${allUnits ? sect("Основной курс", CORE) + sect("Моя жизнь", UNITS.filter(u => u.life && visible(u))) + sect("Финал", UNITS.filter(u => u.final))
      : sect("Сейчас учим", nowUnits())}
    <button class="btn" id="allU">${allUnits ? "Свернуть список" : "Все темы курса"}</button>`;
  const tt = $("#tTalk"); if (tt) tt.onclick = () => go("talk");
  const pp = $("#phOpen"); if (pp) pp.onclick = () => TALK.openPhr();
  const rl = $("#rlOpen"); if (rl) rl.onclick = () => TALK.openRole();
  $("#allU").onclick = () => { allUnits = !allUnits; homeView(); };
  $("#plOpen").onclick = () => go("play");
  const ao = $("#actOpen"); if (ao) ao.onclick = () => ACT.play(act);
  const ro = $("#remOpen"); if (ro) ro.onclick = () => { go("me"); $("#sRem").closest("label").scrollIntoView({ block: "center" }); };
  if (window.PWA) PWA.bind($("#app"));
  const io = $("#introOk"); if (io) io.onclick = () => { S.seenIntro = true; save(); render(); };
  const c = $("#cont"); if (c) c.onclick = () => openLesson(nl);
  const rf = $("#revFirst"); if (rf) rf.onclick = () => startReview(false);
  const rm = $("#revMini"); if (rm) rm.onclick = () => go("review");
  $$(".unit-h").forEach(h => h.onclick = () => { S.open = S.open === h.dataset.u ? "" : h.dataset.u; save(); homeView(); setTimeout(() => { const el = document.getElementById("unit-" + h.dataset.u); if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 10); });
  $$(".les").forEach(b => b.onclick = () => { const l = LESSON[b.dataset.l]; if (unlocked(l)) openLesson(l); else toast("Сначала пройдите предыдущий урок"); });
  $$(".act-l").forEach(b => b.onclick = e => { e.stopPropagation(); ACT.play(UNIT[b.dataset.u]); });
  $$(".cheat").forEach(b => b.onclick = e => { e.stopPropagation(); cheatSheet(UNIT[b.dataset.u]); });
}

function unitCard(u) {
  const d = unitDone(u), total = u.lessons.length, open = S.open === u.id || (!S.open && nextLesson() && nextLesson().u === u);
  const firstOpen = unlocked(u.lessons[0]);
  const num = u.final ? "" : u.life ? "Бонус" : "Тема " + (u.n + 1);
  return `<div class="card unit ${d === total ? "complete" : ""} ${firstOpen ? "" : "locked"}" id="unit-${u.id}">
    <div class="unit-h" data-u="${u.id}"><div class="u-ic">${ART.topic(u.icon)}</div>
      <div class="u-txt">${num ? `<div class="kicker">${num}</div>` : ""}<div class="u-t">${esc(u.title)}</div><div class="u-g">${esc(u.goal)}</div></div>
      <div class="u-p">${d === total ? "✓" : d + "/" + total}</div></div>
    ${open ? `<div class="les-list">${u.lessons.map(l => {
      const st = isDone(l.id) ? "done" : unlocked(l) ? "avail" : "lock";
      return `<button class="les ${st}" data-l="${l.id}"><span class="les-ic">${st === "done" ? ICON("check") : st === "avail" ? ICON("next") : ""}</span><span>${esc(l.title)}</span>${isDone(l.id) && S.done[l.id].skip ? "<small>знаете</small>" : isDone(l.id) && S.done[l.id].best != null ? `<small>${S.done[l.id].best}%</small>` : ""}</button>`;
    }).join("")}</div><div class="u-more">${u.theory ? `<button class="btn cheat" data-u="${u.id}">Шпаргалка</button>` : ""}${ACT.can(u) ? `<button class="btn act-l" data-u="${u.id}">Сыграть роль</button>` : ""}</div>` : ""}
  </div>`;
}

// в текстах правил вместо смайликов свои значки
const OWN = { "🔊": "sound", "🐢": "slow", "💡": "bulb", "❌": "close", "✅": "check", "⚠": "warn" };
const own = t => t.replace(/(🔊|🐢|💡|❌|✅|⚠)\uFE0F?/gu, (m, e) => `<span class="in-ic i-${OWN[e]}">${ICON(OWN[e])}</span>`);
function cheatSheet(u) {
  modal(`<div class="kicker">Шпаргалка</div><h2 class="p-h">${esc(u.title)}</h2>` + u.theory.map(b => `<h3 class="m-h">${esc(b.h)}</h3><div class="theory">${own(b.t)}</div>
    <div class="exs">${(b.ex || []).map(e => `<button class="ex" data-say="${esc(e[0])}"><span class="ex-ic">${ICON("sound")}</span><span><b>${esc(e[0])}</b><small>${esc(e[1])}</small></span></button>`).join("")}</div>`).join("")
    + `<h3 class="m-h">Слова темы</h3><div class="wlist">${u.words.map(wordRow).join("")}</div>`);
}

function reviewView() {
  const due = dueItems(), seen = seenCount("w") + seenCount("p");
  const hard = Object.entries(S.srs).filter(([k, r]) => r.l > 0 && ITEMS.has(k)).sort((a, b) => b[1].l - a[1].l).slice(0, 12).map(([k]) => ITEMS.get(k));
  $("#app").innerHTML = topBar() + `<div class="card hero">
    <div class="kicker">Интервальное повторение</div>
    <div class="hero-pct">${due.length}</div><div class="hero-meta-l">${due.length ? "слов и фраз ждут повторения" : seen ? "на сегодня всё повторено" : "пока нечего повторять — пройдите первый урок"}</div>
    ${due.length ? `<button class="btn primary big" id="revGo">Повторить (${Math.min(15, due.length)})</button>` : seen ? `<button class="btn big" id="revForce">Дополнительная тренировка</button>` : ""}
    </div>
    <div class="card"><p class="muted">Каждое слово возвращается тогда, когда вы начинаете его забывать: через 1 день, 3, 7, 16, 35 дней… Если ошиблись — слово начинает путь заново. Так слова переходят в долгую память.</p>
    <div class="stats3"><div><b>${seen}</b>в работе</div><div><b>${learnedCount("w") + learnedCount("p")}</b>закреплено</div><div><b>${Object.values(S.srs).filter(r => r.s >= 4).length}</b>в долгой памяти</div></div></div>
    ${hard.length ? `<h3 class="sec">Трудные слова</h3><div class="card wlist">${hard.map(wordRow).join("")}</div>` : ""}`;
  const g = $("#revGo"); if (g) g.onclick = () => startReview(false);
  const f = $("#revForce"); if (f) f.onclick = () => startReview(true);
}

function wordRow(it) {
  const r = S.srs[it.k];
  const lvl = r ? r.q ? 0 : Math.min(r.s, 5) : -1;
  return `<button class="wrow" data-say="${esc(it.en)}"><span class="w-en">${esc(it.en)}${it.ipa ? ` <i>[${esc(it.ipa)}]</i>` : ""}</span><span class="w-ru">${esc(it.ru)}</span>
    <span class="dots" title="Сила запоминания">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lvl ? "on" : ""}"></i>`).join("")}</span></button>`;
}

let dictQ = "", dictAll = false;
function dictView() {
  const units = UNITS.filter(u => !u.final && visible(u));
  const total = units.reduce((n, u) => n + [...u.words, ...u.phrases].filter(it => ITEMS.get(it.k) === it).length, 0);
  $("#app").innerHTML = topBar() + `<div class="card"><input id="dq" class="type-in" placeholder="Поиск: по-английски или по-русски" value="${esc(dictQ)}">
    <div class="seg"><button data-f="0" class="${dictAll ? "" : "on"}">Мои слова (${seenCount("w") + seenCount("p")})</button><button data-f="1" class="${dictAll ? "on" : ""}">Весь курс (${total})</button></div></div>
    <div id="dlist"></div>`;
  const draw = () => {
    const q = norm(dictQ);
    const out = units.map(u => {
      const list = [...u.words, ...u.phrases].filter(it => ITEMS.get(it.k) === it && (dictAll || S.srs[it.k]) && (!q || norm(it.en).includes(q) || norm(it.ru).includes(q)));
      return list.length ? `<h3 class="sec">${esc(u.title)}</h3><div class="card wlist">${list.map(wordRow).join("")}</div>` : "";
    }).join("");
    $("#dlist").innerHTML = out || `<div class="card muted center">${dictAll || q ? "Ничего не найдено" : "Здесь появятся слова из пройденных уроков"}</div>`;
  };
  draw();
  $("#dq").oninput = e => { dictQ = e.target.value; draw(); };
  $$(".seg button").forEach(b => b.onclick = () => { dictAll = b.dataset.f === "1"; dictView(); });
}

function meView() {
  const passed = UNITS.filter(u => visible(u) && passedBy(u.lessons[u.lessons.length - 1].id)).length;
  const myU = UNITS.filter(u => visible(u) && !u.final), myN = new Set(myU.flatMap(u => [...u.words, ...u.phrases].map(it => it.k))).size;
  const own = mine(), syncTxt = own ? "Прогресс хранится на этом телефоне" : !API ? "Таблица ещё не подключена — прогресс только на этом устройстве"
    : SYNC.ok && SYNC.at ? "Сохранено в таблице · " + new Date(SYNC.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
    : SYNC.ok ? "Соединяюсь с таблицей…" : "Нет связи с таблицей — прогресс сохранится, когда появится интернет";
  $("#app").innerHTML = `<div class="me-top">${ART.wide()}${own ? ART.hiker(ME) : ART.bust(ME)}</div><div class="me-n"><h1>${PEOPLE[ME].name}</h1><p>${syncTxt}</p></div>
    <div class="nums">
    <div class="stats3"><div><b>${S.xp}</b>опыта</div><div><b>${streakNow()}</b>${plural(streakNow(), "день", "дня", "дней")} подряд</div><div><b>${passed}</b>тем сдано</div></div>
    <div class="stats3"><div><b>${learnedCount("w")}</b>слов выучено</div><div><b>${learnedCount("p")}</b>фраз</div><div><b>${LESSONS.filter(l => passedBy(l.id)).length}</b>уроков</div></div></div>
    <button class="btn primary" id="bInst" data-install hidden>Установить на телефон</button>
    <div class="card links">${own ? "" : `<button data-go="race">${ICON("cup")}<span>Соревнование</span>${ICON("next")}</button>`}<button data-go="dict">${ICON("book")}<span>Словарь</span>${ICON("next")}</button>${coreAt() < CORE.length ? `<button id="bLvl">${ICON("check")}<span>Проверить уровень</span>${ICON("next")}</button>` : ""}</div>
    <h3 class="sec">Настройки</h3><div class="card set">
    ${own ? `<label>Имя<input id="sName" class="set-in" maxlength="20" autocomplete="off" value="${PEOPLE[ME].name}"></label>` : ""}
    <label>Цель дня<select id="sGoal">${[20, 30, 50, 100, 150].map(v => `<option value="${v}" ${S.goal === v ? "selected" : ""}>${v} опыта ≈ ${Math.round(v / 3)} мин</option>`).join("")}</select></label>
    <label>Новых уроков в день <span id="npdV">${S.newPerDay}</span><input type="range" id="sNpd" min="1" max="5" step="1" value="${S.newPerDay}"></label>
    <label>Напоминание о занятии<select id="sRem"><option value="">Выберите время</option>${["07:00", "08:00", "09:00", "12:00", "15:00", "18:00", "19:00", "20:00", "21:00", "22:00"].map(v => `<option ${S.rem === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    <button class="btn" id="bRem" ${S.rem ? "" : "disabled"}>Добавить в календарь</button>
    <label>Скорость речи <span id="rateV">${S.rate.toFixed(2)}</span><input type="range" id="sRate" min="0.5" max="1.2" step="0.05" value="${S.rate}"></label>
    <label>Голос<select id="sVoice"><option value="">Живой</option>${VOICES.map(v => `<option value="${esc(v.name)}" ${S.vox === 0 && S.voice === v.name ? "selected" : ""}>Телефон: ${esc(v.name)}</option>`).join("")}</select></label>
    <button class="btn" id="sTest">${ICON("sound")} Проверить голос</button>
    ${toggle("auto", "Автоозвучка слов")}${toggle("sound", "Звуки ответов")}${SR ? toggle("speakEx", "Задания на произношение (микрофон)") : ""}${toggle("unlockAll", "Открыть все уроки (для тех, кто уже знает основы)")}
    </div>
    <h3 class="sec">Прогресс</h3><div class="card set">
    <p class="muted">${own ? "Прогресс хранится только на этом телефоне. Чтобы не потерять его или перейти на другой телефон, сохраните копию, а там загрузите её." : "Прогресс автоматически сохраняется в общей Google-таблице: можно войти с любого телефона по своему PIN. Копия-файл — на всякий случай."}</p>
    <button class="btn" id="bExp">Сохранить копию прогресса</button>
    <label class="btn file">Загрузить копию<input type="file" id="bImp" accept="application/json,.json" hidden></label>
    <button class="btn danger" id="bReset">Сбросить весь прогресс</button>
    ${own ? `<button class="btn danger" id="bDel">Удалить профиль</button>` : ""}</div>
    <button class="btn" id="bOut">${own ? "Сменить профиль" : "Выйти из профиля"}</button>
    ${!TTS ? `<div class="card warn">Этот браузер не умеет озвучивать текст. Откройте сайт в Chrome или Safari.</div>` : ""}
    <p class="muted center small">Курс «С нуля до A1» · ${myU.length} ${plural(myU.length, "тема", "темы", "тем")} и экзамен · ${myN} ${plural(myN, "слово и фраза", "слова и фразы", "слов и фраз")}</p>`;
  if (window.PWA) PWA.bind($("#app"));
  $$("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  $("#sGoal").onchange = e => { S.goal = +e.target.value; save(); };
  $("#sRem").onchange = e => { S.rem = e.target.value; $("#bRem").disabled = !S.rem; save(); };
  $("#bRem").onclick = remind;
  $("#sNpd").oninput = e => { S.newPerDay = +e.target.value; $("#npdV").textContent = S.newPerDay; save(); };
  $("#sRate").oninput = e => { S.rate = +e.target.value; $("#rateV").textContent = S.rate.toFixed(2); save(); };
  $("#sVoice").onchange = e => { S.voice = e.target.value; S.vox = S.voice ? 0 : 1; save(); say("Hello! Nice to meet you."); };
  $("#sTest").onclick = () => say("Hello! My name is Anna. Nice to meet you.");
  $$(".tg input").forEach(i => i.onchange = () => { S[i.dataset.k] = i.checked; save(); });
  $("#bExp").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" }));
    a.download = "english-a1-progress-" + today() + ".json"; a.click();
  };
  $("#bImp").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => { const d = JSON.parse(t); if (!d || typeof d.srs !== "object") throw 0; S = revive(d); save(); toast("Прогресс загружен"); render(); })
      .catch(() => toast("Не удалось прочитать файл"));
  };
  $("#bReset").onclick = () => { if (confirm("Удалить весь прогресс? Это нельзя отменить.")) { S = fresh(); lsDel(partKey()); save(); render(); } };
  const lv = $("#bLvl"); if (lv) lv.onclick = startLevel;
  const nm = $("#sName"); if (nm) nm.onchange = () => { const v = cleanName(nm.value); if (v) { PEOPLE[ME].name = v; keepOwn(); } meView(); };
  const del = $("#bDel"); if (del) del.onclick = () => {
    if (!confirm("Удалить профиль «" + PEOPLE[ME].name + "» вместе со всем прогрессом? Это нельзя отменить.")) return;
    lsDel(stateKey()); lsDel(partKey()); delete PEOPLE[ME]; keepOwn(); logout();
  };
  $("#bOut").onclick = () => { if (own || confirm("Выйти из профиля «" + PEOPLE[ME].name + "»? Чтобы войти снова, понадобится PIN.")) { push(); logout(); } };
}

// ежедневное напоминание: на iPhone файл календаря, на остальных Google Календарь с готовой записью
function remind() {
  const d = new Date(), [h, m] = S.rem.split(":").map(Number), z = n => String(n).padStart(2, "0");
  d.setHours(h, m, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1);
  const at = x => `${x.getFullYear()}${z(x.getMonth() + 1)}${z(x.getDate())}T${z(x.getHours())}${z(x.getMinutes())}00`;
  const from = at(d), to = at(new Date(+d + 15 * 6e4)), url = location.origin + location.pathname;
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) return void window.open("https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: "Английский, 15 минут", details: url, dates: from + "/" + to, recur: "RRULE:FREQ=DAILY" }), "_blank", "noopener");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//English A1//RU", "BEGIN:VEVENT", "UID:english-a1-daily", "DTSTAMP:" + from, "DTSTART:" + from, "DTEND:" + to, "RRULE:FREQ=DAILY", "SUMMARY:Английский, 15 минут", "URL:" + url, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Английский", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "english.ics"; a.click();
}

/* ========== соревнование ========== */
function raceView() {
  const wk = weekId(), b = BOARD || { users: {}, weeks: [] }, other = OTHER[ME];
  const dayIdx = (new Date().getDay() + 6) % 7;
  const srv = b.users[other] || {}, os = srv.s || null;
  const me = Object.assign(summary(), { name: PEOPLE[ME].name, updated: Date.now() });
  const op = {
    name: PEOPLE[other].name, xp: srv.xp || 0, words: srv.words || 0, phrases: srv.phrases || 0, units: srv.units || 0,
    best: srv.best || 0, current: srv.current || "", updated: srv.updated || 0,
    wkXp: srv.wk === wk ? srv.wkXp || 0 : 0,
    goal: (os && os.goal) || 50,
    days: os ? (os.wk === wk && Array.isArray(os.days) ? os.days : [0, 0, 0, 0, 0, 0, 0]) : null,   // null — сервер старой версии
    streak: srv.updated && Date.now() - srv.updated < 2 * DAY ? srv.streak || 0 : 0
  };
  const ppl = { [ME]: me, [other]: op };
  const end = k => (PEOPLE[k].f ? "а" : "");
  const met = p => (p.days ? p.days.filter(x => x >= p.goal).length : 0);

  // 1. Общая цель недели — вклад каждого складывается
  const teamXp = me.wkXp + op.wkXp, teamGoal = (me.goal + op.goal) * MEDAL_DAYS;
  const teamDone = teamXp >= teamGoal;
  const teamMsg = teamDone ? "Общая цель недели выполнена! Вы отличная команда."
    : teamXp >= teamGoal * 0.6 ? "Цель уже близко — ещё немного вместе!"
    : teamXp > 0 ? "Каждый урок двигает команду вперёд" : "Новая неделя — начнём вместе!";
  const seg = k => `<i class="seg-${k}" style="width:${Math.min(100, ppl[k].wkXp / teamGoal * 100)}%"></i>`;

  // 2. Дни с выполненной целью: медаль получает каждый, кто занимался 5 дней из 7
  const dots = k => {
    const p = ppl[k];
    if (!p.days) return `<div class="muted small">Дни появятся, когда ${p.name} откроет обновлённое приложение</div>`;
    return `<div class="wdays">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d, i) => {
      const ok = p.days[i] >= p.goal;
      return `<span class="wd ${ok ? "met" : p.days[i] > 0 ? "part" : ""} ${i === dayIdx ? "today" : ""}"><i>${ok ? "✓" : ""}</i>${d}</span>`;
    }).join("")}</div>`;
  };
  const medalTxt = k => {
    const p = ppl[k], m = met(p);
    if (!p.days) return "";
    if (m >= MEDAL_DAYS) return "Медаль недели получена!";
    const left = MEDAL_DAYS - m, daysLeft = 7 - dayIdx - (p.days[dayIdx] >= p.goal ? 1 : 0);
    return left > daysLeft ? `${m} ${plural(m, "день", "дня", "дней")} с целью — хорошая неделя!` : `До медали: ${left} ${plural(left, "день", "дня", "дней")}`;
  };
  const person = k => `<div class="pday ${k === ME ? "mine" : ""}"><div class="pday-h"><span>${ART.face(k)} ${esc(ppl[k].name)}</span><small>цель дня: ${ppl[k].goal}</small></div>${dots(k)}<div class="pday-m">${medalTxt(k)}</div></div>`;

  // медали за все недели
  const medals = { dima: 0, anya: 0 };
  b.weeks.filter(w => w.wk < wk).forEach(w => { if ((w.dimaDays || 0) >= MEDAL_DAYS) medals.dima++; if ((w.anyaDays || 0) >= MEDAL_DAYS) medals.anya++; });
  [ME, other].forEach(k => { if (met(ppl[k]) >= MEDAL_DAYS) medals[k]++; });

  // 3. Мой рост — сравниваю себя с собой, а не с другим
  const pw = b.weeks.find(w => w.wk === weekId(Date.now() - 7 * DAY));
  const prev = pw ? pw[ME] || 0 : 0;
  const growth = !prev ? (me.wkXp ? `На этой неделе уже ${me.wkXp} опыта — так держать!` : "Начни неделю с одного короткого урока")
    : me.wkXp >= prev ? `Уже больше, чем за всю прошлую неделю (${prev})`
    : `На прошлой неделе было ${prev} опыта. Ещё ${prev - me.wkXp} — и рекорд повторён`;

  // 4. Новости партнёра — только хорошее
  const opToday = op.updated && dayStr(op.updated) === today();
  const news = !op.updated ? `${op.name} ещё не начинал${end(other)} — позовите заниматься вместе!`
    : op.days && op.days[dayIdx] >= op.goal ? `${op.name} сегодня выполнил${end(other)} цель дня`
    : opToday ? `${op.name} сегодня занимал${end(other) ? "ась" : "ся"}`
    : `${op.name} последний раз занимал${end(other) ? "ась" : "ся"} ${dayStr(op.updated) === dayStr(Date.now() - DAY) ? "вчера" : new Date(op.updated).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`;

  const row = (label, key) => `<tr><td>${label}</td><td>${ppl[ME][key] || 0}</td><td>${ppl[other][key] || 0}</td></tr>`;
  const hist = b.weeks.filter(w => w.wk < wk).sort((x, y) => (x.wk < y.wk ? 1 : -1)).slice(0, 6);
  const medalMark = d => (d >= MEDAL_DAYS ? "●" : "·");
  $("#app").innerHTML = topBar() + `
    <div class="card hero race">
      <div class="kicker">Общая цель недели · ${7 - dayIdx} ${plural(7 - dayIdx, "день", "дня", "дней")} до конца</div>
      <div class="race-msg">${teamMsg}</div>
      <div class="team-bar ${teamDone ? "done" : ""}">${seg("dima")}${seg("anya")}</div>
      <div class="team-legend"><span><i class="dot seg-dima"></i>${PEOPLE.dima.name}</span><span><i class="dot seg-anya"></i>${PEOPLE.anya.name}</span><b>${teamXp} / ${teamGoal}</b></div>
    </div>
    <div class="card news">${esc(news)}${op.current ? `<small>Сейчас учит: ${esc(op.current)}</small>` : ""}</div>
    <h3 class="sec">Дни с выполненной целью</h3>
    <div class="card">${person(ME)}${person(other)}
      <p class="muted small">Медаль недели получает каждый, кто выполнил свою цель дня ${MEDAL_DAYS} дней из 7 — медаль могут получить оба. Цель дня у каждого своя, её можно поменять в Профиле.</p></div>
    <div class="card trophies"><div><span>${ICON("cup")}</span><b>${medals.dima}</b><small>${PEOPLE.dima.name}</small></div><div class="vs">медали<br>недели</div><div><span>${ICON("cup")}</span><b>${medals.anya}</b><small>${PEOPLE.anya.name}</small></div></div>
    <div class="card growth"><div class="kicker">Мой рост</div>${growth}</div>
    <h3 class="sec">Наши успехи</h3>
    <div class="card"><table class="cmp"><tr><th></th><th>${ART.face(ME)} ${PEOPLE[ME].name}</th><th>${ART.face(other)} ${PEOPLE[other].name}</th></tr>
      ${row("Слов выучено", "words")}${row("Фраз выучено", "phrases")}${row("Тем сдано", "units")}${row("Огонёк сейчас", "streak")}${row("Рекорд огонька", "best")}${row("Опыт всего", "xp")}
    </table></div>
    ${hist.length ? `<h3 class="sec">Прошлые недели</h3><div class="card wlist">${hist.map(w => `<div class="wrow static"><span class="w-en">${weekLabel(w.wk)}</span><span class="w-ru">Вместе: ${(w.dima || 0) + (w.anya || 0)} опыта</span><span class="dots">${PEOPLE.dima.icon}${medalMark(w.dimaDays || 0)} ${PEOPLE.anya.icon}${medalMark(w.anyaDays || 0)}</span></div>`).join("")}</div>` : ""}`;
}
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
}
function weekLabel(wk) {
  const [y, w] = wk.split("-W").map(Number);
  const jan4 = new Date(y, 0, 4), mon = new Date(jan4); mon.setDate(jan4.getDate() - (jan4.getDay() + 6) % 7 + (w - 1) * 7);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const f = d => d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  return f(mon) + " — " + f(sun);
}

/* ========== вход по PIN ========== */
let LG = null;
function showLogin(note) {
  ME = null; document.body.classList.add("in-login");
  $("#login").hidden = false;
  LG = { step: "who", note: note || "" };
  drawLogin();
}
function drawLogin() {
  const box = $("#login");
  if (LG.step === "who") {
    // Дима и Аня видны там, где уже занимались; новому человеку их карточки ни к чему
    const list = Object.keys(PEOPLE).filter(k => PEOPLE[k].own || LG.pinned || lsGet("a1_course_v1:" + k)), neu = !list.length;
    box.innerHTML = `<div class="lg-land">${ART.tall()}</div><div class="lg-wrap${neu ? " hi" : ""}"><img class="lg-mark" src="icon.svg" width="76" height="76" alt=""><h1>Английский с нуля до A1</h1><p class="muted">${neu ? "Два коротких урока в день. Примерно через четыре месяца вы сможете объясниться в\u00a0магазине, в\u00a0кафе и в\u00a0дороге." : "Кто сейчас занимается?"}</p>
      ${LG.note ? `<div class="lg-note">${esc(LG.note)}</div>` : ""}
      ${neu ? `<div class="hi-go"><button class="btn sun big" id="whoNew">Начать</button><p>Бесплатно и без регистрации</p></div>`
        : `<div class="who">${list.map(k => `<button class="who-b" data-who="${k}"><span>${ART.face(k)}</span>${PEOPLE[k].name}</button>`).join("")}
        <button class="who-b new" id="whoNew">${ICON("user")}<b>Новый профиль<small>Напишите имя и начинайте</small></b></button></div>`}
      ${LG.pinned || (lsGet("a1_course_v1:dima") && lsGet("a1_course_v1:anya")) ? "" : `<button class="link who-pin" id="whoPin">Войти по PIN-коду</button>`}
      ${!API ? `<p class="muted small center">Таблица не подключена — вход работает только на этом устройстве.</p>` : ""}</div>`;
    $$("[data-who]", box).forEach(b => b.onclick = () => choose(b.dataset.who));
    const pin = $("#whoPin"); if (pin) pin.onclick = () => { LG.pinned = true; drawLogin(); };
    // сначала установка: на iPhone и в окне Telegram начатое здесь в приложение не перейдёт
    $("#whoNew").onclick = () => { LG = { step: !Object.values(PEOPLE).some(p => p.own) && window.PWA && PWA.gate() ? "inst" : "new" }; drawLogin(); box.scrollTop = 0; };
    return;
  }
  if (LG.step === "get") {
    const g = PWA.page();
    box.innerHTML = `<div class="lg-land">${ART.tall()}</div><div class="lg-wrap gt"><div class="gt-h"><img class="lg-mark" src="icon.svg" width="76" height="76" alt=""><h1>Английский с нуля до A1</h1><p>Два коротких урока в\u00a0день. Бесплатно и без регистрации.</p></div>
      <div class="gt-card"><h2>${g.title}</h2>${g.html}</div>
      <button class="link gt-skip" id="getSkip">${g.skip}</button></div>`;
    g.bind($(".gt-card", box));
    $("#getSkip").onclick = () => { LG = { step: Object.keys(PEOPLE).some(k => PEOPLE[k].own || lsGet("a1_course_v1:" + k)) ? "who" : "new" }; drawLogin(); box.scrollTop = 0; };
    return;
  }
  if (LG.step === "inst") {
    const g = PWA.gate();
    box.innerHTML = `<div class="lg-wrap nw"><button class="p-x lg-back" id="lgBack" aria-label="Назад">‹</button><h1>${g.title}</h1>${g.html}
      <button class="btn nw-here" id="instSkip">Продолжить здесь</button></div>`;
    g.bind(box);
    $("#lgBack").onclick = () => { LG = { step: "who" }; drawLogin(); };
    $("#instSkip").onclick = () => { LG = { step: "new" }; drawLogin(); box.scrollTop = 0; };
    return;
  }
  if (LG.step === "new") {
    box.innerHTML = `<div class="lg-wrap nw"><button class="p-x lg-back" id="lgBack" aria-label="Назад">‹</button>
      <h1>Новый профиль</h1>
      <label for="nwName">Как вас зовут?</label><input id="nwName" class="type-in" maxlength="20" value="${esc(LG.name || "")}" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Имя">
      <p class="nw-q">Кто пойдёт к вершине?</p>
      <div class="nw-who">${[0, 1].map(f => `<button data-f="${f}" class="${LG.f === !!f ? "on" : ""}" aria-pressed="${LG.f === !!f}">${ART.walker(f)}<b>${f ? "Путница" : "Путник"}</b></button>`).join("")}</div>
      <button class="btn sun big" id="nwGo" disabled>Дальше</button>
      <p class="muted small">Без регистрации и пароля. Имя и прогресс хранятся только на этом телефоне.</p></div>`;
    const inp = $("#nwName"), start = $("#nwGo"), ready = () => { start.disabled = !cleanName(inp.value) || LG.f === undefined; };
    $("#lgBack").onclick = () => { LG = { step: "who" }; drawLogin(); };
    inp.oninput = ready; ready();
    inp.onkeydown = e => { if (e.key === "Enter") { inp.blur(); if (!start.disabled) start.click(); } };
    $$(".nw-who button", box).forEach(b => b.onclick = () => {
      LG.f = b.dataset.f === "1"; inp.blur(); ready();
      $$(".nw-who button", box).forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    });
    start.onclick = () => { LG = { step: "from", name: cleanName(inp.value), f: LG.f }; drawLogin(); box.scrollTop = 0; };
    return;
  }
  if (LG.step === "from") {
    box.innerHTML = `<div class="lg-wrap nw"><button class="p-x lg-back" id="lgBack" aria-label="Назад">‹</button>
      <h1>${LG.name}, с\u00a0чего начнём?</h1>
      <button class="nw-from" data-lv="0"><b>С самого начала</b><small>Английского почти не знаю</small></button>
      <button class="nw-from" data-lv="1"><b>С моего уровня</b><small>Что-то помню. Короткая проверка на 3 минуты найдёт мою тему</small></button></div>`;
    $("#lgBack").onclick = () => { LG.step = "new"; drawLogin(); };
    $$(".nw-from", box).forEach(b => b.onclick = () => {
      const id = "u" + Date.now(); PEOPLE[id] = { name: LG.name, f: LG.f, own: true }; keepOwn();
      // просим браузер не стирать прогресс, когда на телефоне мало места
      try { navigator.storage.persist().catch(() => {}); } catch (e) {}
      enter(id, "own", null, null);
      S.goal = 30; save(); render();   // два первых урока дают 34 опыта: цель первого дня должна быть достижимой
      if (b.dataset.lv === "1") startLevel();
    });
    return;
  }
  const titles = { pin: "Введите PIN", create: "Придумайте PIN", confirm: "Повторите PIN", wait: "Проверяю…" };
  box.innerHTML = `<div class="lg-wrap"><button class="p-x lg-back" id="lgBack" aria-label="Назад">‹</button>
    <div class="lg-av">${ART.face(LG.who)}</div><h2>${PEOPLE[LG.who].name}</h2>
    <p class="lg-t">${titles[LG.step]}</p>
    ${LG.step === "create" ? `<p class="muted small center">4 цифры. Его будете знать только вы — запомните или запишите.</p>` : ""}
    <div class="pin-dots ${LG.shake ? "shake" : ""}">${[0, 1, 2, 3].map(i => `<i class="${i < LG.pin.length ? "on" : ""}"></i>`).join("")}</div>
    <div class="lg-err">${esc(LG.err || "")}</div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(d => d === "" ? "<span></span>" : `<button class="key" data-k="${d}">${d}</button>`).join("")}</div></div>`;
  LG.shake = false;
  $("#lgBack").onclick = () => { LG = { step: "who", pinned: true }; drawLogin(); };
  $$(".key", box).forEach(b => b.onclick = () => key(b.dataset.k));
}
async function choose(who) {
  if (PEOPLE[who].own) return enter(who, "own", null, null);
  LG = { step: "wait", who, pin: "", err: "" };
  drawLogin();
  if (!API) { LG.step = lsGet("a1_localpin:" + who) ? "pin" : "create"; return drawLogin(); }
  try {
    const j = await api("status", { name: who });
    LG.step = j.ok && j.hasPin ? "pin" : "create";
  } catch (e) { LG = { step: "who", pinned: true, note: "Нет связи с интернетом. Для входа нужен интернет." }; }
  drawLogin();
}
function key(k) {
  if (LG.step === "wait") return;
  if (k === "⌫") { LG.pin = LG.pin.slice(0, -1); return drawLogin(); }
  if (LG.pin.length >= 4) return;
  LG.pin += k; LG.err = "";
  drawLogin();
  if (LG.pin.length === 4) setTimeout(submitPin, 120);
}
async function submitPin() {
  const pin = LG.pin;
  if (LG.step === "create") { LG.first = pin; LG.step = "confirm"; LG.pin = ""; return drawLogin(); }
  if (LG.step === "confirm" && pin !== LG.first) { LG = { ...LG, step: "create", pin: "", err: "PIN не совпал — придумайте заново", shake: true }; return drawLogin(); }
  const create = LG.step === "confirm";
  LG.step = "wait"; drawLogin();
  if (!API) {
    const saved = lsGet("a1_localpin:" + LG.who);
    if (create) lsSet("a1_localpin:" + LG.who, pin);
    if (!create && saved !== pin) { LG = { ...LG, step: "pin", pin: "", err: "Неверный PIN", shake: true }; return drawLogin(); }
    return enter(LG.who, "local", null, null);
  }
  try {
    const j = await api("login", { name: LG.who, pin, create });
    if (j.ok) return enter(LG.who, j.token, j.state, j.board);
    const err = j.error === "wrong_pin" ? `Неверный PIN. Осталось попыток: ${j.left}`
      : j.error === "locked" ? `Слишком много попыток. Попробуйте через ${j.minutes} мин.`
      : j.error === "no_pin" ? "PIN ещё не задан — придумайте его" : "Ошибка входа: " + j.error;
    LG = { ...LG, step: j.error === "no_pin" ? "create" : "pin", pin: "", err, shake: true };
  } catch (e) { LG = { ...LG, step: create ? "create" : "pin", pin: "", err: "Нет связи. Проверьте интернет и попробуйте ещё раз.", shake: true }; }
  drawLogin();
}
function enter(who, token, remote, board) {
  SESSION = { name: who, token };
  lsSet(SESSION_KEY, JSON.stringify(SESSION));
  ME = who; S = load();
  setBoard(board);
  adopt(remote);
  $("#login").hidden = true; $("#login").innerHTML = ""; document.body.classList.remove("in-login");
  S.tab = "home"; render(); warm(); window.scrollTo(0, 0);
  if (API && !mine()) { SYNC = { at: Date.now(), ok: true }; if (!remote || (S.updatedAt || 0) > (remote.updatedAt || 0)) push(); }
}
function logout(note) {
  clearTimeout(pushT);
  SESSION = null; lsDel(SESSION_KEY);
  if (P) { $("#player").hidden = true; P = null; document.body.classList.remove("in-player"); }
  S = fresh(); BOARD = null;
  showLogin(note);
}
const toggle = (k, label) => `<label class="tg"><span>${label}</span><input type="checkbox" data-k="${k}" ${S[k] ? "checked" : ""}><i></i></label>`;

function modal(html) {
  const m = $("#modal"); $("#mBody").innerHTML = html; m.hidden = false; $("#mBody").scrollTop = 0;
}
let toastT;
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2200); }

/* ========== системная «Назад» ========== */
// В истории браузера столько записей, сколько экранов открыто поверх «Учёбы».
// «Назад» закрывает верхний, а из приложения выходит только с «Учёбы».
const BACK = { at: (history.state && history.state.a1) || 0, own: 0 };
const INNER = { dict: 1, race: 1 }; // открываются из профиля и возвращаются в него
function depth() {
  const m = $("#modal").hidden ? 0 : 1;
  if (!$("#login").hidden) return m + (!LG || LG.step === "who" || LG.step === "get" ? 0 : LG.step === "from" ? 2 : 1);
  if (!S || !ME) return m;
  const t = S.tab, pl = $("#plBack");
  return m + ($("#player").hidden ? 0 : 1)
    + (t === "home" ? (allUnits ? 1 : 0) : t === "talk" ? TALK.depth() : t === "play" ? (pl ? +pl.dataset.n : 1) : INNER[t] ? 2 : 1);
}
function closeTop() {
  const tap = q => { const b = $(q); if (b) b.click(); };
  if (!$("#modal").hidden) return tap("#mClose");
  if (!$("#login").hidden) return tap("#lgBack");
  if (!$("#player").hidden) return tap("#pClose");
  if (S.tab === "talk" && $("#tkB")) return tap("#tkB");
  if (S.tab === "play" && $("#plBack")) return tap("#plBack");
  if (S.tab === "home") { allUnits = false; homeView(); return scrollTo(0, 0); }
  glide(INNER[S.tab] ? "me" : "home");
}
function backSync() {
  if (Date.now() - BACK.own < 1000) return;
  const d = depth();
  if (d < BACK.at) { BACK.own = Date.now(); history.go(d - BACK.at); }
  else while (BACK.at < d) history.pushState({ a1: ++BACK.at }, "");
}
addEventListener("popstate", e => {
  BACK.at = (e.state && e.state.a1) || 0;
  if (BACK.own) { BACK.own = 0; return backSync(); }
  if (depth() > BACK.at) closeTop();
  setTimeout(backSync, 250);
});
document.addEventListener("click", () => setTimeout(backSync, 250), true);

/* ========== клавиатура ========== */
// она ложится поверх страницы и закрывает кнопку «Проверить» — поднимаем низ экрана ровно на её высоту
if (window.visualViewport) visualViewport.addEventListener("resize", () => {
  const v = visualViewport, kb = v.scale > 1.05 ? 0 : Math.round(innerHeight - v.height - v.offsetTop);
  document.documentElement.style.setProperty("--kb", (kb > 120 ? kb : 0) + "px");
  document.documentElement.classList.toggle("kb-on", kb > 120);
});

/* ========== global events ========== */
document.addEventListener("click", e => {
  const s = e.target.closest("[data-say]"); if (s) { say(s.dataset.say); }
  const sl = e.target.closest("[data-slow]"); if (sl) { say(sl.dataset.slow, true, null, sl.dataset.who); }
});
$("#tabs").onclick = e => { const b = e.target.closest("button"); if (b) glide(b.dataset.tab); };
$("#app").addEventListener("click", e => { if (e.target.closest("#tbMe")) glide("me"); });
$("#go").onclick = goClick;
$("#pClose").onclick = () => { if (P && P.mode === "review") { save(); push(); }
  if (!P || P.finished || P.i < 2 || P.mode === "lesson" || P.mode === "review" || P.mode === "role" || confirm(P.mode === "check" ? "Прервать проверку уровня?" : "Выйти из теста? В другой раз он начнётся сначала.")) closePlayer(); };
$("#pAlt").onclick = () => closePlayer();
$("#mClose").onclick = () => { $("#modal").hidden = true; };
$("#modal").onclick = e => { if (e.target.id === "modal") $("#modal").hidden = true; };
document.addEventListener("keydown", e => {
  if (!$("#login").hidden && LG && LG.who) {
    if (/^\d$/.test(e.key)) key(e.key); else if (e.key === "Backspace") key("⌫");
    return;
  }
  if (!P) return;
  if (e.key === "Enter" && !$("#go").disabled) { e.preventDefault(); $("#go").click(); return; }
  const st = P.steps[P.i];
  if (st && !P.answered && /^[1-4]$/.test(e.key) && (st.type === "choice" || st.type === "gap") && document.activeElement.tagName !== "INPUT") {
    const b = $$(st.type === "choice" ? ".opt" : ".chip")[+e.key - 1]; if (b) b.click();
  }
});

/* ========== запуск ========== */
(function boot() {
  try { SESSION = JSON.parse(lsGet(SESSION_KEY) || "null"); } catch (e) { SESSION = null; }
  const get = window.PWA && PWA.wanted(); // пришли по ссылке «скачать»
  if (!SESSION || !PEOPLE[SESSION.name]) { SESSION = null; showLogin(); if (get) { LG = { step: "get" }; drawLogin(); } return; }
  ME = SESSION.name; S = load();
  try { BOARD = JSON.parse(lsGet("a1_board") || "null"); } catch (e) {}
  render(); warm();
  if (get) PWA.sheet();
  pull();
  // вернулись в приложение — подтягиваем свежие данные соперника и сохраняем своё
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && SESSION && !P) pull(); });
  window.addEventListener("online", () => { if (SESSION) push(); });
})();
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
