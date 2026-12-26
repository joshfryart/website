/* The tools draw only when the browser says it is time for a new picture. On his phone that call never came inside a view, so nothing was drawn. This gives it a timer to fall back on. */
(() => {
  const ask = window.requestAnimationFrame.bind(window), drop = window.cancelAnimationFrame.bind(window), open = new Map(); let n = 0; const beat = window.__beat = {screen: 0, timer: 0};
  window.requestAnimationFrame = f => {
    const k = ++n, go = (how, t) => { const o = open.get(k); if (!o) return; open.delete(k); drop(o.a); clearTimeout(o.b); beat[how]++; f(t); }, o = {}; open.set(k, o);
    o.a = ask(t => go('screen', t)); o.b = setTimeout(() => go('timer', performance.now()), 150); return k;
  };
  window.cancelAnimationFrame = k => { const o = open.get(k); if (o) { open.delete(k); drop(o.a); clearTimeout(o.b); } };
})();
