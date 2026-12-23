/* Единый набор линейных иконок: ICON("mic") → <svg>. В HTML — <span data-icon="mic"></span>. */
const ICON = (() => {
  const P = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    talk: '<path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M20 9a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-1v3l-4-3h-3"/>',
    repeat: '<path d="M4 12a8 8 0 0 1 14-5l2 2"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M4 20v-5h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
    ring: '<circle cx="12" cy="12" r="6.500"/>',
    bulb: '<path d="M9 17.500h6M10 20.500h4M8.500 14.500a6 6 0 1 1 7 0c-.6.500-1 1.200-1 2h-5c0-.8-.4-1.500-1-2z"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.500M12 17.200h.01"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',
    faces: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M6 12h12"/><path d="M10 7.5h4M10 16.500h4"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>',
    slow: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l-3 2"/>',
    edit: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
    send: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
    list: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    star: '<path d="M12 4l2.500 5.200 5.500.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.8z"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8.500 20h7"/>'
  };
  const icon = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  document.querySelectorAll("[data-icon]").forEach(e => { e.innerHTML = icon(e.dataset.icon); });
  return icon;
})();

/* Голос — образ приложения: волна на стыке двух цветов (два собеседника) и дорожка прогресса.
   VOICE.bars([2, 1, 0]) — темы курса как запись голоса: 2 пройдена, 1 текущая, 0 впереди. */
const VOICE = (() => {
  const h = i => 26 + 70 * Math.abs(Math.sin(i * 1.7 + 1) * .65 + Math.sin(i * .6) * .35);
  const bars = states => `<svg class="bars" viewBox="0 0 ${states.length * 10 - 4} 100" preserveAspectRatio="none" aria-hidden="true">${states.map((st, i) => {
    const v = st === 1 ? 100 : h(i);
    return `<rect class="b${st}" x="${i * 10}" y="${((100 - v) / 2).toFixed(1)}" width="6" height="${v.toFixed(1)}" rx="3" ry="4"/>`;
  }).join("")}</svg>`;
  // ширина 200 %, 8 одинаковых волн: сдвиг на половину незаметно замыкается
  const wave = `<svg class="wave" viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20${"q25-20 50 0t50 0".repeat(8)}V41H0z"/></svg>`;
  return { bars, wave };
})();
