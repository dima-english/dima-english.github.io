// Проверка stories.js: формат и доля знакомых слов. Запуск: node tools/check-stories.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, ".."), ctx = {};
vm.createContext(ctx);
for (const f of ["course.js", "stories.js"]) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx);
const { COURSE, STORIES } = vm.runInContext("({COURSE, STORIES})", ctx);

// имена, роли и служебные слова, которые не считаем незнакомыми
const NAMES = "tom anna kate ben dima linh anya max lily".split(" ");
const BASE = "a an the and but or to of in on at is am are i'm it's do does don't doesn't me him them us with for from by no oh".split(" ");
const toks = s => s.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:[-'][a-z]+)*/g) || [];
const stems = w => {
  const b = w.replace(/'s?$/, ""), out = [w, b];
  [/s$/, /es$/, /ing$/, /ed$/].forEach(r => {
    if (!r.test(b)) return;
    const x = b.replace(r, "");
    out.push(x, x + "e", x.replace(/(.)\1$/, "$1"), x.replace(/i$/, "y"));
  });
  return out;
};

let bad = 0;
const err = m => { bad++; console.log("ОШИБКА " + m); };
const known = new Set([...NAMES, ...BASE]);
for (const u of COURSE) {
  const own = new Set(known);
  const add = s => toks(s).forEach(w => [w, ...w.split("-")].forEach(x => { own.add(x); if (!u.life) known.add(x); }));
  [...(u.words || []), ...(u.phrases || [])].forEach(s => add(s.split("|")[0]));
  (u.gaps || []).forEach(s => { const p = s.split("|"); add(p[0] + " " + p[1]); });
  (u.theory || []).forEach(t => (t.ex || []).forEach(e => add(e[0])));
  if (u.final) continue;
  const st = STORIES[u.id];
  if (!st) { err(u.id + ": нет истории"); continue; }
  if (st.lines.length < 6 || st.q.length !== 3) err(u.id + ": строк " + st.lines.length + ", вопросов " + st.q.length);
  const text = [];
  st.lines.forEach(l => { const p = l.split("|"); if (p.length !== 3 || !p[1] || !p[2]) err(u.id + ": " + l); text.push(p[1]); });
  st.q.forEach(q => {
    const p = q.split("|"), w = (p[3] || "").split(" / ");
    if (p.length !== 4 || w.length !== 2 || new Set([p[2], ...w]).size !== 3) err(u.id + ": " + q);
    text.push(p[0], p[2], ...w);
  });
  const all = toks(text.join(" ")), unk = all.filter(w => !stems(w).some(x => own.has(x)));
  const pct = Math.round((1 - unk.length / all.length) * 100);
  console.log(u.id, pct + "%", [...new Set(unk)].join(", "));
  if (pct < 90) err(u.id + ": знакомых слов меньше 90 %");
}
Object.keys(STORIES).forEach(k => { if (!COURSE.some(u => u.id === k)) err("лишняя история " + k); });
console.log(bad ? "Ошибок: " + bad : "Все истории в порядке");
process.exit(bad ? 1 : 0);
