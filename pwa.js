// Установка на телефон: кнопка «Установить» и окно с инструкцией (iOS / встроенный браузер).
(function () {
  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const inApp = /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|VKClient|VK\/|VKApp|Threads|MAX\/|YaSearchBrowser|YaApp|Twitter|Snapchat|TikTok|musical_ly|OKApp|Viber|WhatsApp/i.test(ua) || !/Safari\//.test(ua);
  const isChromeIOS = /CriOS/.test(ua);
  let deferred = null, installed = false;

  const SHARE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
  const DOTS = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
  const schema = (icon, label) => `<div class="inst-schema" aria-hidden="true"><span class="inst-btn">${icon}</span><span class="inst-arrow">←</span><span>${label}</span></div>`;

  const canShow = () => !installed && !isStandalone() && (isIOS || !!deferred);

  function ensureDialog() {
    let d = document.getElementById("installDlg");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "installDlg";
    d.className = "install-dialog";
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    document.body.appendChild(d);
    return d;
  }

  function open(html) {
    const d = ensureDialog();
    d.innerHTML = `<button class="p-x inst-x" type="button" aria-label="Закрыть">✕</button>${html}`;
    d.querySelector(".inst-x").onclick = () => d.close();
    if (!d.open) d.showModal();
    return d;
  }

  function copyLink(d) {
    const url = location.href.split("#")[0];
    const msg = d.querySelector(".inst-msg"), box = d.querySelector(".inst-manual"), inp = d.querySelector(".inst-link");
    const ok = () => { msg.textContent = "Ссылка скопирована. Вставьте её в адресную строку Safari."; box.hidden = true; };
    const manual = () => { msg.textContent = "Не удалось скопировать. Выделите ссылку и скопируйте вручную."; box.hidden = false; inp.value = url; inp.focus(); inp.select(); inp.setSelectionRange(0, url.length); };
    const legacy = () => {
      const t = document.createElement("textarea");
      t.value = url; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, url.length);
      let res = false;
      try { res = document.execCommand("copy"); } catch (e) {}
      t.remove();
      res ? ok() : manual();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(ok, legacy);
    else legacy();
  }

  function showInApp() {
    const d = open(`<h3>Откройте сайт в Safari</h3>
      <p class="muted">В этом окне установить приложение нельзя.</p>
      ${schema(DOTS, "кнопка «⋯» в углу окна")}
      <ol><li>Нажмите «⋯» → «Открыть в Safari».</li>
      <li>Или скопируйте ссылку и вставьте её в Safari.</li>
      <li>В Safari снова нажмите «Установить на телефон».</li></ol>
      <button class="btn primary" type="button" id="instCopy">Скопировать ссылку</button>
      <p class="muted inst-msg" role="status"></p>
      <div class="inst-manual" hidden><input class="inst-link" readonly aria-label="Ссылка на сайт"></div>`);
    d.querySelector("#instCopy").onclick = () => copyLink(d);
  }

  function showIOS() {
    const where = isChromeIOS ? "В Chrome кнопка в адресной строке справа." : "В Safari на iPhone кнопка внизу экрана, на iPad — вверху.";
    open(`<h3>Установка на iPhone</h3>
      ${schema(SHARE, "кнопка «Поделиться»")}
      <p class="muted">${where}</p>
      <ol><li>Нажмите «Поделиться».</li>
      <li>Прокрутите список вниз, при необходимости нажмите «Ещё».</li>
      <li>Выберите «На экран «Домой»».</li>
      <li>Нажмите «Добавить».</li></ol>`);
  }

  function onClick() {
    if (deferred) {
      const ev = deferred; deferred = null;
      ev.prompt();
      ev.userChoice.then(update, update);
      return;
    }
    if (!isIOS) return;
    inApp ? showInApp() : showIOS();
  }

  function update() {
    document.querySelectorAll("[data-install]").forEach(b => { b.hidden = !canShow(); });
  }

  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; update(); });
  window.addEventListener("appinstalled", () => { installed = true; deferred = null; update(); });

  window.PWA = {
    // Вызывается после отрисовки экрана: находит кнопку [data-install] и включает её.
    bind(root) {
      (root || document).querySelectorAll("[data-install]").forEach(b => { b.onclick = onClick; });
      update();
    },
    _state: () => ({ isIOS, inApp, isChromeIOS, standalone: isStandalone(), visible: canShow() })
  };
})();
