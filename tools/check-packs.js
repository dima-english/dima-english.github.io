// Проверка packs.js: формат, повторы, диакритика. Запуск: node tools/check-packs.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "packs.js"), "utf8"), ctx);
const PACKS = vm.runInContext("PACKS", ctx);
let bad = 0, total = 0;
const err = m => { bad++; console.log("ОШИБКА " + m); };
for (const p of PACKS) {
  const seen = {}, n = p.themes.reduce((k, t) => k + t.words.length, 0);
  total += n;
  console.log(p.icon, p.group, "— тем:", p.themes.length, "слов:", n);
  for (const t of p.themes) for (const s of t.words) {
    const f = s.split("|"), at = p.id + ": " + s;
    if (f.length !== 6 || f.some(x => !x.trim() || x !== x.trim())) { err("поля " + at); continue; }
    const [pic, ru, en, vi, zh, py] = f;
    if (!/[а-яё]/i.test(ru)) err("русский " + at);
    if (!/^[A-Za-z' -]+$/.test(en)) err("английский " + at);
    if (vi !== vi.normalize("NFC") || /[а-яё一-鿿]/i.test(vi)) err("вьетнамский " + at);
    if (!/[一-鿿]/.test(zh)) err("китайский " + at);
    if (!/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(py)) err("пиньинь без тонов " + at);
    // одинаковые картинки или слова в одном наборе сделают вопрос неоднозначным
    [["картинка", pic], ["русский", ru], ["английский", en], ["вьетнамский", vi], ["китайский", zh]].forEach(([k, v]) => { const q = k + ":" + v; if (seen[q]) err("повтор " + q + " в " + p.id); seen[q] = 1; });
  }
}
console.log(bad ? "Ошибок: " + bad : "Всё в порядке, слов: " + total);
process.exit(bad ? 1 : 0);
