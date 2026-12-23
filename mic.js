/* Микрофон живого режима. Звуковой поток только собирает кадры по 0,1 с и ставит на них номер отсчёта, чтобы потом
   точно вычесть перевод (echo.js). Ничего тяжёлого здесь быть не должно: иначе заикается динамик. */
registerProcessor("mic", class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Int16Array(1600); this.n = 0; }
  process(inp) {
    const c = inp[0][0]; if (!c) return true;
    for (let i = 0; i < c.length; i++) {
      this.b[this.n++] = Math.max(-1, Math.min(1, c[i])) * 32767;
      if (this.n === 1600) { this.port.postMessage({ pcm: this.b.slice(), t: Math.round(currentTime * 16000) + i - 1599 }); this.n = 0; }
    }
    return true;
  }
});
