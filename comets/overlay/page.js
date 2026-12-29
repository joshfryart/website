{
const $ = i => document.getElementById(i), N = 160, STEP = 20, AS = 206265, FAR = 1000, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const A = [255, 140, 40], B = [60, 150, 255], SAW = {clear: 'clear', weak: 'weak', blank: 'no clear sign', cant: 'can’t tell', no: 'not checked'};
let list = [], cur = null, job = 0, mode = 'star', cam = 'both', rings = true, D = Infinity, flip = 0, anim = 0;
/* ---- numbers only, so a test can run them ---- */
const shift = (m, D) => [m[3] / (D + m[5]) * AS / STEP, m[4] / (D + m[5]) * AS / STEP]; // how far GOES-19 sees a thing at distance D beside where SOLAR-1 sees it, in steps east and north
const slideTo = v => v <= 0 ? Infinity : 1 / (v / FAR * 1.45), toSlide = D => D === Infinity ? 0 : Math.round(FAR / D / 1.45); // the slider runs evenly in 1/distance, so stars are at the left end
function put(sum, cnt, W, tile, ox, oy) { // adds one cut-out into the picture at a place that need not be a whole step
  const x0 = Math.floor(ox), y0 = Math.floor(oy), fx = ox - x0, fy = oy - y0, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
  for (let y = 0; y < N; y++) { const Y = y + y0; if (Y < 1 || Y >= W) continue; for (let x = Math.max(1, 1 - x0); x < N; x++) { const X = x + x0; if (X >= W) break; if (!y) continue; const i = y * N + x; sum[Y * W + X] += a * tile[i] + b * tile[i - 1] + c * tile[i - N] + d * tile[i - N - 1]; cnt[Y * W + X]++; } }
}
function add(rows, tiles, n, W, place) { const s = new Float32Array(W * W), c = new Uint8Array(W * W); for (let k = 0; k < n; k++) { const [x, y] = place(rows[k]); put(s, c, W, tiles[k], x, y); } for (let i = 0; i < s.length; i++) s[i] = c[i] ? s[i] / Math.sqrt(c[i]) : 0; return s; }
const follow = (o, which, D, n) => add(o[which], o.T[which], n, N, m => { if (which === 'a') return [0, 0]; const p = shift(m, D), r = shift(m, o.ref); return [r[0] - p[0], p[1] - r[1]]; }); // the dot's path stays in the middle
const SKY = 300; const sky = (o, which, n) => add(o[which], o.T[which], n, SKY, m => { const r = which === 'b' ? shift(m, o.ref) : [0, 0], q = (SKY - N) / 2; return [q + m[1] / STEP - o.mid[0] + r[0], q - m[2] / STEP + o.mid[1] - r[1]]; }); // the stars stay in place
const SM = [.0545, .2442, .4026, .2442, .0545]; // a light blur, the same for both cameras
function blur(p, W) { const t = new Float32Array(p.length), o = new Float32Array(p.length); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = -2; j < 3; j++) v += SM[j + 2] * p[y * W + Math.max(0, Math.min(W - 1, x + j))]; t[y * W + x] = v; } for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = -2; j < 3; j++) v += SM[j + 2] * t[Math.max(0, Math.min(W - 1, y + j)) * W + x]; o[y * W + x] = v * 2.9; } return o; }
const peak = (p, r = 3) => { let m = -9; const c = (N - 1) / 2; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - c, y - c) <= r) m = Math.max(m, p[y * N + x]); return m; };
window.overlayMath = {shift, follow, sky, peak, N};
/* ---- the picture ---- */
const ink = document.createElement('canvas'), pen = ink.getContext('2d');
function paint() {
  const o = cur; if (!o?.T) return; const all = +$('count').value / +$('count').max, na = Math.max(1, Math.round(all * o.a.length)), nb = Math.max(1, Math.round(all * o.b.length)), dot = mode === 'dot', W = dot ? N : SKY, k = [o.key, mode, na, nb].join();
  if (o.ka !== k) { o.ka = k; o.pa = blur(dot ? follow(o, 'a', 0, na) : sky(o, 'a', na), W); if (!dot) o.pb = blur(sky(o, 'b', nb), W); } if (dot) { const q = k + D; if (o.kb !== q) { o.kb = q; o.raw = follow(o, 'b', D, nb); o.pb = blur(o.raw, W); } } else o.kb = '';
  const wa = cam === 'both' || cam === 'a' || (cam === 'blink' && !flip), wb = cam === 'both' || cam === 'b' || (cam === 'blink' && flip), TOP = 6; ink.width = ink.height = W; const d = pen.createImageData(W, W), px = d.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = y * W + W - 1 - x, j = 4 * (y * W + x), a = wa ? Math.max(0, Math.min(1, o.pa[i] / TOP)) : 0, b = wb ? Math.max(0, Math.min(1, o.pb[i] / TOP)) : 0; for (let c = 0; c < 3; c++) px[j + c] = Math.min(255, a * A[c] + b * B[c]); px[j + 3] = 255; } // east is on the left, as in the sky
  pen.putImageData(d, 0, 0); const C = $('view'), g = C.getContext('2d'), S = C.width; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const crop = dot ? 100 : SKY, f = (W - crop) / 2; g.drawImage(ink, f, f, crop, crop, 0, 0, S, S); const u = S / crop, ring = (e, n, r, c, dash) => { g.strokeStyle = c; g.lineWidth = 3; g.setLineDash(dash || []); g.beginPath(); g.arc(S / 2 - e * u, S / 2 - n * u, r, 0, 7); g.stroke(); g.setLineDash([]); };
  if (rings && dot) { // orange: where SOLAR-1 has the dot. Blue line: the places GOES-19 could have it, from very far to near
    const m = o.b[o.b.length >> 1], at = D2 => { const s = shift(m, D2), p = shift(m, D); return [s[0] - p[0], s[1] - p[1]]; }, p = at(.69), q = at(Infinity); g.strokeStyle = '#8fbfffaa'; g.lineWidth = 2; g.setLineDash([4, 8]); g.beginPath(); g.moveTo(S / 2 - q[0] * u, S / 2 - q[1] * u); g.lineTo(S / 2 - p[0] * u, S / 2 - p[1] * u); g.stroke(); g.setLineDash([]);
    ring(0, 0, 34, '#ff8c28'); if (o.D) { const e = at(o.D); ring(e[0], e[1], 26, '#8fbfff'); }
  }
  const near = D === Infinity ? 'As far as the stars' : `${D.toFixed(2)} times Earth to Sun`; $('distN').textContent = near; $('countN').textContent = `${na} from SOLAR-1, ${nb} from GOES-19`;
  if (!dot) $('what').textContent = o.key === 'empty' ? 'White specks are stars. They show in both cameras, so the photos line up.' : 'White specks are stars. They show in both cameras, so the photos line up. The dot moves, so here it is smeared out along its path.';
  else { const s = peak(o.raw), full = nb === o.b.length; $('what').textContent = `GOES-19’s light in the orange ring: ${s.toFixed(1)}. ` + (!full ? 'Add all the photos to judge it.' : s >= 5 && o.beat ? `Some light, but ${o.beat} lines beside it were as strong.` : s >= 5 && o.goes === 'weak' ? 'Close to strong, but the full photos put it just under our mark.' : s >= 5 ? 'Strong here.' : s >= 3.5 ? 'Some light, but noise reaches this now and then.' : 'About what empty sky gives.') + (o.D ? Math.abs(1 / D - 1 / o.D) < .02 ? ' The two lights meet. White means both cameras show it.' : ' Slide to bring the blue ring onto the orange one.' : ''); }
}
function glide(to) { cancelAnimationFrame(anim); const from = +$('dist').value, t0 = performance.now(), end = toSlide(to); if (still) { $('dist').value = end; D = to; paint(); return; } const f = t => { const w = Math.min(1, (t - t0) / 1800), v = from + (end - from) * (w * w * (3 - 2 * w)); $('dist').value = v; D = w === 1 ? to : slideTo(v); paint(); if (w < 1) anim = requestAnimationFrame(f); }; anim = requestAnimationFrame(f); }
function setMode(m) { mode = m; $('mStar').setAttribute('aria-pressed', m === 'star'); $('mDot').setAttribute('aria-pressed', m === 'dot'); $('far').hidden = m !== 'dot'; paint(); }
let timer = 0; const stop = () => { clearTimeout(timer); timer = 0; $('play').textContent = 'Add them one by one'; };
function play() { if (timer) return stop(); const c = $('count'); if (+c.value >= +c.max) c.value = 1; $('play').textContent = 'Pause'; const go = () => { paint(); if (+c.value >= +c.max) return stop(); timer = setTimeout(() => { c.value = +c.value + 1; go(); }, +c.value < 4 ? 450 : 170); }; go(); }
async function tiles(url, n) { const r = await fetch(url); if (!r.ok) throw Error('photo file ' + r.status); const m = await createImageBitmap(await r.blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(m, 0, 0); return Array.from({length: n}, (_, i) => { const d = x.getImageData(i % 8 * N, Math.floor(i / 8) * N, N, N).data, t = new Float32Array(N * N); for (let j = 0; j < t.length; j++) t[j] = (d[4 * j] - 128) / 30; return t; }); }
const HEAD = {clear: 'Clear in both cameras', weak: 'Clear in one camera, weak in the other', blank: 'No clear sign in GOES-19'}, P = (t, c = '') => Object.assign(document.createElement('p'), {textContent: t, className: c});
function words(o) {
  const dot = o.kind === 'dot'; $('tag').textContent = dot ? 'Flagged by AI, not confirmed as a comet' : o.kind === 'empty' ? 'Empty sky, for comparison. Nothing should show here' : 'Known object, for comparison'; $('tag').style.color = dot ? '' : '#8fd0ff';
  $('verdict').textContent = o.kind === 'empty' ? 'Nothing in either camera, as it should be' : HEAD[o.goes]; const L = [];
  if (o.D) L.push(`They meet at ${o.D.toFixed(2)} times the Earth to Sun distance. It could be ${o.lo.toFixed(2)} to ${o.hi.toFixed(2)}.`, 'So it is not a star and not something close to Earth.');
  else if (o.goes === 'weak') L.push('There is some light where GOES-19 should have it, but not enough to be sure. So no distance is given.'); else if (dot) L.push('No place on the line stands out in GOES-19. That counts against it, but it could also be too faint for that camera.');
  L.push(`Strength: SOLAR-1 ${o.s2.toFixed(1)}, GOES-19 ${o.s1.toFixed(1)}. ${o.beat ? `${o.beat} of ${o.of}` : `None of ${o.of}`} lines beside it reached that. The best of them had ${o.top.toFixed(1)}.`);
  if (o.key === 'oct10') L.push('Here a line beside it came close, so trust this one less.'); if (o.key === 'sep04') L.push('GOES-19 had only 7 photos for this one.');
  if (dot) L.push(`SOHO’s C3 camera: ${SAW[o.soho]}.`); $('facts').replaceChildren(...L.map(t => P(t)));
  $('to3d').parentElement.hidden = !dot; $('to3d').href = `../#map-${o.key}`; $('toPhotos').href = `../#photos-${o.key}`; $('up').href = dot ? `../#dots-${o.key}` : '../#dots';
  $('meet').textContent = o.D ? 'Slide until they meet' : 'Slide to where it should be'; $('mDot').textContent = o.kind === 'empty' ? '2. Follow the empty path' : '2. Follow the dot';
}
async function open(key) {
  const o = list.find(o => o.key === key) || list[0], me = ++job; stop(); cancelAnimationFrame(anim); cur = null; $('pick').value = o.key; words(o); D = Infinity; $('dist').value = 0; $('wait').hidden = false; $('wait').textContent = 'Loading the photos'; $('meet').disabled = true;
  try {
    const j = await (await fetch(`sets/${o.key}.json`)).json(), [a, b] = await Promise.all(['a', 'b'].map(w => tiles(`sets/${o.key}-${w}.webp`, j[w].length))); if (me !== job) return;
    const E = j.a.map(m => m[1]), V = j.a.map(m => m[2]), mid = v => (Math.min(...v) + Math.max(...v)) / 2 / STEP; cur = {...o, ...j, T: {a, b}, mid: [mid(E), mid(V)]}; const c = $('count'); c.max = Math.max(a.length, b.length); c.value = c.max; $('wait').hidden = true; $('meet').disabled = false; paint();
  } catch (e) { console.error(e); if (me === job) $('wait').textContent = `The photos did not load (${e.message}). Pick it again to retry.`; }
}
const to = key => { try { history.replaceState(null, '', '#' + key); } catch {} open(key); }, by = n => to(list[(list.findIndex(o => o.key === $('pick').value) + n + list.length) % list.length].key);
$('pick').onchange = () => to($('pick').value); $('prev').onclick = () => by(-1); $('next').onclick = () => by(1); $('mStar').onclick = () => setMode('star'); $('mDot').onclick = () => setMode('dot'); $('play').onclick = play;
$('dist').oninput = () => { cancelAnimationFrame(anim); D = slideTo(+$('dist').value); paint(); }; $('count').oninput = () => { stop(); paint(); }; $('meet').onclick = () => glide(cur.D || cur.ref); $('rings').onclick = () => { rings = !rings; $('rings').setAttribute('aria-pressed', rings); paint(); };
for (const b of document.querySelectorAll('[data-cam]')) b.onclick = () => { cam = b.dataset.cam; for (const o of document.querySelectorAll('[data-cam]')) o.setAttribute('aria-pressed', o === b); paint(); };
setInterval(() => { if (cam === 'blink' && cur) { flip ^= 1; paint(); } }, 700);
addEventListener('hashchange', () => open(location.hash.slice(1)));
fetch('sets.json?v=20261229a').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(j => {
  const G = [['Clear in both cameras', o => o.kind === 'dot' && o.goes === 'clear'], ['Weak in GOES-19', o => o.kind === 'dot' && o.goes === 'weak'], ['No clear sign in GOES-19', o => o.kind === 'dot' && o.goes === 'blank'], ['To compare: not AI dots', o => o.kind !== 'dot']];
  list = G.flatMap(([, f]) => j.filter(f)); $('pick').replaceChildren(...G.map(([n, f]) => { const g = document.createElement('optgroup'); g.label = n; g.append(...j.filter(f).map(o => Object.assign(document.createElement('option'), {value: o.key, textContent: o.kind === 'dot' ? o.title + ' dot' : o.title}))); return g; }));
  setMode('star'); open(location.hash.slice(1));
}).catch(e => { console.error(e); $('wait').textContent = 'The list did not load. Reload the page to try again.'; });
}
