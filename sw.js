// Офлайн-кэш курса. При изменении файлов курса увеличьте версию.
const CACHE = "eng-a1-v21";
const FILES = ["./", "index.html", "style.css", "icons.js", "art.js", "voice.js", "vox.js", "course.js", "stories.js", "packs.js", "ear.js", "mic.js", "echo.js", "live.js", "talk.js", "role.js", "play.js", "act.js", "app.js", "pwa.js", "icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-180.png", "manifest.webmanifest"];

// Картинки меняются редко, поэтому лежат отдельно и при обновлении приложения заново не качаются. Поменяли картинку — увеличьте версию.
const ART = "eng-a1-img-1";
const PEOPLE = ["dima", "anya", "vi-f", "vi-m", "zh-f", "zh-m", "en-f", "en-m"];
const PICS = PEOPLE.flatMap(k => [k, k + "-b", k + "-m", k + "-f"]).concat(["land-v", "land-h"].flatMap(k => [k, k + "-dusk", k + "-night"]), "hk-m", "hk-f").map(k => "img/" + k + ".webp");
// Записи голоса: слово сохраняется, когда прозвучало впервые или когда открыт его урок. Перезаписали голос — увеличьте версию.
const VOICE = "eng-a1-voice-1", KEEP = [ART, VOICE, "eng-a1-tts"];
const pics = () => caches.open(ART).then(c => Promise.all(PICS.map(u => c.match(u).then(r => r || c.add(u)))));

self.addEventListener("install", e => {
  e.waitUntil(Promise.all([caches.open(CACHE).then(c => c.addAll(FILES)), pics()]).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Сначала сеть (чтобы обновления приходили сразу). Если сеть молчит дольше 4 секунд
// или её нет — отдаём из кэша, чтобы приложение не «висело» при плохом интернете.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (/\/img\/[^/]+\.webp$/.test(new URL(req.url).pathname)) return e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
  if (/\/voice\/.+\.mp3$/.test(new URL(req.url).pathname)) return e.respondWith(caches.open(VOICE).then(c => c.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(n => { if (n.ok) c.put(req, n.clone()); return n; }))));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fromCache = () => caches.match(req, { ignoreSearch: true });
    const timer = setTimeout(() => fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }), 4000);
    fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      if (!done) { done = true; clearTimeout(timer); resolve(r); }
    }).catch(() => fromCache().then(r => { if (!done) { done = true; clearTimeout(timer); resolve(r || Response.error()); } }));
  }));
});
