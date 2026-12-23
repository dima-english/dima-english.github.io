// Установка на телефон: кнопка «Установить» и окно с инструкцией (iOS / встроенный браузер).
(function () {
  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const inApp = /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|VKClient|VK\/|VKApp|Threads|MAX\/|YaSearchBrowser|YaApp|Twitter|Snapchat|TikTok|musical_ly|OKApp|Viber|WhatsApp/i.test(ua) || !/Safari\//.test(ua);
  const isChromeIOS = /CriOS/.test(ua);
  // окно внутри другого приложения (Telegram, Instagram…): поставить отсюда нельзя, и прогресс из него в Chrome не перейдёт
  const isDroidApp = /Android/.test(ua) && (/; wv\)/.test(ua) || /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|VKClient|VKApp|Threads|MAX\/|Twitter|TikTok|musical_ly|OKApp|Viber|WhatsApp/i.test(ua));
  let deferred = null, installed = false;

  const SHARE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
  const DOTS = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
  const schema = (icon, label) => `<div class="inst-schema" aria-hidden="true"><span class="inst-btn">${icon}</span><span class="inst-arrow">←</span><span>${label}</span></div>`;

  const canShow = () => !installed && !isStandalone() && (isIOS || isDroidApp || !!deferred);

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

  const link = () => `<button class="btn" type="button" id="instCopy">Скопировать ссылку</button>
      <p class="muted inst-msg" role="status"></p>
      <div class="inst-manual" hidden><input class="inst-link" readonly aria-label="Ссылка на сайт"></div>`;
  const bindCopy = d => { const b = d.querySelector("#instCopy"); if (b) b.onclick = () => copyLink(d); };
  const HOW = {
    app: () => `${schema(DOTS, "кнопка «⋯» в углу окна")}
      <ol><li>Нажмите «⋯» → «Открыть в Safari».</li>
      <li>Или скопируйте ссылку и вставьте её в Safari.</li>
      <li>В Safari снова нажмите «${document.body.classList.contains("in-login") ? "Начать" : "Установить на телефон"}».</li></ol>${link()}`,
    droid: () => `<a class="btn primary" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname)};end">Открыть в Chrome</a>
      <p class="muted">Если не открылось, скопируйте ссылку и вставьте её в Chrome.</p>${link()}`,
    ios: () => `${schema(SHARE, "кнопка «Поделиться»")}
      <p class="muted">${isChromeIOS ? "В Chrome кнопка в адресной строке справа." : "В Safari на iPhone кнопка внизу экрана, на iPad — вверху."}</p>
      <ol><li>Нажмите «Поделиться».</li>
      <li>Прокрутите список вниз, при необходимости нажмите «Ещё».</li>
      <li>Выберите «На экран „Домой“».</li>
      <li>Нажмите «Добавить» и откройте приложение со значка.</li></ol>`
  };
  const showInApp = () => bindCopy(open(`<h3>Откройте сайт в Safari</h3><p class="muted">В этом окне установить приложение нельзя.</p>${HOW.app()}`));
  const showDroid = () => bindCopy(open(`<h3>Откройте сайт в Chrome</h3><p class="muted">В этом окне установить приложение нельзя.</p>${HOW.droid()}`));
  const showIOS = () => open(`<h3>Установка на iPhone</h3>${HOW.ios()}`);

  // Новому человеку до создания профиля: где начать, чтобы прогресс потом не пропал. null — можно начинать здесь.
  function gate() {
    if (isStandalone() || !(isIOS || isDroidApp)) return null;
    const why = t => `<p class="inst-why">${t}</p>`;
    if (isDroidApp) return { title: "Откройте в\u00a0Chrome", html: why("Это окно внутри другого приложения. Прогресс из него в Chrome не перейдёт, а поставить приложение отсюда нельзя.") + HOW.droid(), bind: bindCopy };
    if (inApp) return { title: "Откройте в\u00a0Safari", html: why("Это окно внутри другого приложения. Прогресс из него в Safari не перейдёт, а поставить приложение отсюда нельзя.") + HOW.app(), bind: bindCopy };
    return { title: "Сначала поставьте на экран", html: why("На iPhone браузер и значок хранят прогресс отдельно. Начнёте здесь, а в приложении всё придётся проходить заново.") + HOW.ios(), bind: bindCopy };
  }

  function onClick() {
    if (deferred) {
      const ev = deferred; deferred = null;
      ev.prompt();
      ev.userChoice.then(update, update);
      return;
    }
    if (isDroidApp) return showDroid();
    if (!isIOS) return;
    inApp ? showInApp() : showIOS();
  }

  function update() {
    document.querySelectorAll("[data-install]").forEach(b => { b.hidden = !canShow(); });
  }

  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; update(); });
  window.addEventListener("appinstalled", () => { installed = true; deferred = null; update(); });

  window.PWA = {
    gate,
    // Вызывается после отрисовки экрана: находит кнопку [data-install] и включает её.
    bind(root) {
      (root || document).querySelectorAll("[data-install]").forEach(b => { b.onclick = onClick; });
      update();
    },
    _state: () => ({ isIOS, isDroidApp, inApp, isChromeIOS, standalone: isStandalone(), visible: canShow() })
  };
})();
