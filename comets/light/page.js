{
const $ = i => document.getElementById(i), W = 720, still = matchMedia('(prefers-reduced-motion:reduce)').matches, cache = {};
let list = [], v = null, st = [], fr = 0, ring = true, blink = 0, tick = 0, timer = 0, job = 0;
const load = f => cache[f] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete cache[f]; no(Error(f)); }; i.src = 'sets/' + f; });
const files = n => v.layers.map((l, k) => l.f || v.fr[n].f[k]);
function tint(img, col, gain) { // the grey picture becomes one color, black stays black
  const c = document.createElement('canvas'); c.width = v.w; c.height = v.h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, v.w, v.h); const d = g.getImageData(0, 0, v.w, v.h), p = d.data, q = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
  for (let i = 0; i < p.length; i += 4) { const a = Math.min(1, p[i] / 255 * gain); p[i] = a * q[0]; p[i + 1] = a * q[1]; p[i + 2] = a * q[2]; } g.putImageData(d, 0, 0); return c;
}
async function paint() {
  const me = ++job, im = await Promise.all(files(fr).map(load)); if (me !== job) return; $('wait').hidden = true;
  const C = $('view'), g = C.getContext('2d'), H = Math.round(W * v.h / v.w), s = W / v.w; if (C.height !== H) C.height = H; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.imageSmoothingQuality = 'high';
  const on = st.map((l, k) => l.on ? k : -1).filter(k => k >= 0), show = blink && on.length > 1 ? [on[tick % on.length]] : on;
  for (const k of show) g.drawImage(tint(im[k], v.layers[k].col, st[k].gain * (v.layers[k].k || 1)), 0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; const r = v.fr ? v.fr[fr].ring : v.ring;
  if (ring && r) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc((r[0] + .5) * s, (r[1] + .5) * s, r[2] * s, 0, 7); g.stroke(); }
  if (v.bar) { g.fillStyle = '#fff'; g.fillRect(24, H - 30, v.bar[0] * s, 4); g.font = '24px Archivo,system-ui,sans-serif'; g.fillText(v.bar[1], 24, H - 40); }
  if (v.fr) { $('frameT').textContent = v.fr[fr].t; $('frameN').textContent = `${fr + 1} of ${v.fr.length}`; }
}
const go = () => paint().catch(e => { $('wait').hidden = false; $('wait').textContent = 'A picture did not load. Pick it again to retry.'; console.error(e); });
function stop() { clearInterval(timer); timer = 0; $('play').textContent = 'Play'; }
function open(key) {
  stop(); v = list.find(o => o.key === key) || list[0]; $('pick').value = v.key; try { history.replaceState(null, '', '#' + v.key); } catch {} fr = v.start || 0; st = v.layers.map(l => ({on: l.on !== 0, gain: 1})); blink = 0; $('blink').setAttribute('aria-pressed', false); $('blink').disabled = v.layers.length < 2;
  $('tag').textContent = v.tag; $('what').textContent = v.what; $('time').hidden = $('play').hidden = !v.fr; if (v.fr) { $('frame').max = v.fr.length - 1; $('frame').value = fr; }
  $('facts').replaceChildren(...v.facts.map(t => Object.assign(document.createElement('p'), {textContent: t})));
  $('layers').replaceChildren(...v.layers.map((l, k) => { const d = document.createElement('div'); d.className = 'layer'; const t = document.createElement('div'), b = document.createElement('b'), i = document.createElement('i'); i.style.background = l.col; b.append(i, l.name); t.append(b, Object.assign(document.createElement('small'), {textContent: l.note}));
    const s = Object.assign(document.createElement('button'), {textContent: st[k].on ? 'On' : 'Off'}); s.setAttribute('aria-pressed', st[k].on); s.setAttribute('aria-label', l.name); s.onclick = () => { st[k].on = !st[k].on; s.textContent = st[k].on ? 'On' : 'Off'; s.setAttribute('aria-pressed', st[k].on); go(); };
    const r = Object.assign(document.createElement('input'), {type: 'range', min: 0, max: 300, value: 100}); r.setAttribute('aria-label', l.name + ' strength'); r.oninput = () => { st[k].gain = r.value / 100; go(); }; d.append(t, s, r); return d; }));
  $('wait').hidden = false; $('wait').textContent = 'Loading'; go(); if (v.fr) v.fr.forEach((_, n) => files(n).forEach(f => load(f).catch(() => {})));
}
const by = n => open(list[(list.indexOf(v) + n + list.length) % list.length].key);
$('pick').onchange = () => open($('pick').value); $('prev').onclick = () => by(-1); $('next').onclick = () => by(1);
$('frame').oninput = () => { stop(); fr = +$('frame').value; go(); };
$('play').onclick = () => { if (timer) return stop(); $('play').textContent = 'Stop'; timer = setInterval(() => { fr = (fr + 1) % v.fr.length; $('frame').value = fr; go(); }, still ? 1200 : 500); };
$('ring').onclick = () => { ring = !ring; $('ring').setAttribute('aria-pressed', ring); go(); };
$('blink').onclick = () => { blink = !blink; $('blink').setAttribute('aria-pressed', blink); go(); };
setInterval(() => { if (blink && v) { tick++; go(); } }, 800);
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (k !== v?.key) open(k); });
fetch('views.json?v=20261230a').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(j => { list = j; $('pick').replaceChildren(...j.map(o => Object.assign(document.createElement('option'), {value: o.key, textContent: o.title}))); open(location.hash.slice(1)); }).catch(e => { console.error(e); $('wait').textContent = 'The list did not load. Reload the page to try again.'; });
}
