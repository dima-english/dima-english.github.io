// Установка на телефон: кнопка «Установить» и окно с инструкцией (iOS / встроенный браузер).
(function () {
  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const inApp = /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|VKClient|VK\/|VKApp|Threads|MAX\/|YaSearchBrowser|YaApp|Twitter|Snapchat|TikTok|musical_ly|OKApp|Viber|WhatsApp/i.test(ua) || !/Safari\//.test(ua);
  const isChromeIOS = /CriOS/.test(ua);
  // окно внутри другого приложения (Telegram, Instagram…): поставить отсюда нельзя, и прогресс из него в Chrome не перейдёт
  const isDroidApp = /Android/.test(ua) && (/; wv\)/.test(ua) || /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|VKClient|VKApp|Threads|MAX\/|Twitter|TikTok|musical_ly|OKApp|Viber|WhatsApp/i.test(ua));
  const isDroid = /Android/.test(ua);
  // эти браузеры на Android ставят только ярлык, а не приложение: ведём в Chrome
  const notChrome = isDroid && (!/Chrome\//.test(ua) || /YaBrowser|OPR\/|OPT\/|MiuiBrowser|HuaweiBrowser|HonorBrowser|VivoBrowser|HeyTapBrowser|UCBrowser|DuckDuckGo/.test(ua));
  const home = isIOS ? "Safari" : isDroid ? "Chrome" : "";
  let deferred = null, installed = false;

  const SHARE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
  const DOTS = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
  const DOTS_V = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`;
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
    const ok = () => { msg.textContent = home ? `Ссылка скопирована. Вставьте её в адресную строку ${home}.` : "Ссылка скопирована. Отправьте её себе на телефон."; box.hidden = true; };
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
      <li>${wanted() ? "В Safari откроется эта же страница с шагами." : `В Safari снова нажмите «${document.body.classList.contains("in-login") ? "Начать" : "Установить на телефон"}».`}</li></ol>${link()}`,
    droid: () => `<a class="btn primary" href="intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname + location.search)};end">Открыть в Chrome</a>
      <p class="muted">Если не открылось, скопируйте ссылку и вставьте её в Chrome.</p>${link()}`,
    ios: () => `${schema(SHARE, "кнопка «Поделиться»")}
      <p class="muted">${isChromeIOS ? "В Chrome кнопка в адресной строке справа." : "В Safari на iPhone кнопка внизу экрана, на iPad — вверху. Не видно её? Нажмите «⋯» рядом с адресом."}</p>
      <ol><li>Нажмите «Поделиться».</li>
      <li>Прокрутите список вниз, при необходимости нажмите «Ещё».</li>
      <li>Выберите «На экран „Домой“».</li>
      <li>Нажмите «Добавить» и откройте приложение со значка.</li></ol>`,
    chrome: () => `<button class="btn sun big" type="button" id="instGo">Установить</button>
      <div class="inst-menu" hidden>${schema(DOTS_V, "меню «⋮» справа вверху")}
      <ol><li>Нажмите «⋮» в углу Chrome.</li>
      <li>Выберите «Добавить на главный экран» или «Установить приложение».</li>
      <li>Нажмите «Установить» и откройте приложение со значка.</li></ol></div>`,
    done: () => `<p>Значок English A1 появится на главном экране через несколько секунд. Откройте приложение с него.</p>`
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

  // Ссылка «скачать» (/android/, /iphone/) открывает сразу установку. Какой телефон, смотрим сами: перепутать ссылки не страшно.
  function wanted() { return !isStandalone() && new URLSearchParams(location.search).has("get"); }
  function page() {
    const skip = "Продолжить без установки";
    if (isDroidApp) return { title: "Откройте в\u00a0Chrome", html: `<p>Вы сейчас внутри другого приложения, отсюда установить нельзя.</p>` + HOW.droid(), bind: bindCopy, skip };
    if (notChrome) return { title: "Откройте в\u00a0Chrome", html: `<p>Надёжнее всего приложение ставится через Chrome.</p>` + HOW.droid(), bind: bindCopy, skip };
    if (isDroid) return { title: "Установка на\u00a0Android", html: HOW.chrome(), bind: bindGo, skip };
    if (isIOS && inApp) return { title: "Откройте в\u00a0Safari", html: `<p>Вы сейчас внутри другого приложения, отсюда установить нельзя.</p>` + HOW.app(), bind: bindCopy, skip };
    if (isIOS) return { title: "Установка на\u00a0iPhone", html: HOW.ios() + `<p class="muted">Начинайте сразу со значка: прогресс из браузера в приложение не перейдёт.</p>`, bind: bindCopy, skip };
    return { title: "Откройте на\u00a0телефоне", html: `<p>Это приложение для телефона. Отправьте ссылку себе и откройте её там.</p>` + link(), bind: bindCopy, skip: "Открыть на компьютере" };
  }
  // Chrome разрешает своё окно не сразу, поэтому без него показываем путь через меню
  function bindGo(d) {
    const go = d.querySelector("#instGo"), menu = d.querySelector(".inst-menu");
    go.onclick = () => {
      const byMenu = () => { menu.hidden = false; };
      if (!deferred) return byMenu();
      const ev = deferred; deferred = null;
      Promise.resolve(ev.prompt()).catch(byMenu); ev.userChoice.then(update, update);
    };
    addEventListener("appinstalled", () => {
      const c = go.closest(".gt-card, dialog"); if (!c) return;
      const h = c.querySelector("h2, h3"); if (h) h.textContent = "Готово";
      menu.remove(); go.outerHTML = HOW.done();
    }, { once: true });
  }
  const sheet = () => { const p = page(); p.bind(open(`<h3>${p.title}</h3>${p.html}`)); };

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
    gate, wanted, page, sheet,
    // Вызывается после отрисовки экрана: находит кнопку [data-install] и включает её.
    bind(root) {
      (root || document).querySelectorAll("[data-install]").forEach(b => { b.onclick = onClick; });
      update();
    },
    _state: () => ({ isIOS, isDroidApp, inApp, isChromeIOS, standalone: isStandalone(), visible: canShow() })
  };
})();
