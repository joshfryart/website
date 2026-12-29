{
const PHOTOS = document.documentElement.dataset.photos || 'sets/', ONE = document.documentElement.dataset.one !== undefined; // ONE: each set is a single file
const $ = i => document.getElementById(i), R = 30, N = 61, START = {hi: 6.5, smooth: 'normal', win: 16, stars: true};
const S = {i: 0, cam: 0, mode: 'add', count: 1, emp: 0, mark: false, play: 0, ...START};
let items = [], quick, job = 0, cur = null; // cur = the camera set on screen: raw photos, cleaned photos, small cut-outs
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, rest = () => new Promise(r => setTimeout(r));
const white = () => 14 - 1.2 * S.hi; // how strong a light must be to show as pure white; 6.5 gives about 6
const ink = document.createElement('canvas'), pen = ink.getContext('2d');
function paint(c, p, w, h, top = white()) { // light to grey, same rule for every spot
  ink.width = w; ink.height = h; const d = pen.createImageData(w, h); for (let i = 0; i < p.length; i++) { const g = 255 * (p[i] + 1) / (top + 1); d.data[4 * i] = d.data[4 * i + 1] = d.data[4 * i + 2] = g; d.data[4 * i + 3] = 255; }
  pen.putImageData(d, 0, 0); const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(ink, 0, 0, c.width, c.height); return x;
}
function corners(x, cx, cy, r) { x.strokeStyle = '#ffd64a'; x.lineWidth = r > 36 ? 5 : 4; x.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { x.moveTo(cx + a * r, cy + b * r * .5); x.lineTo(cx + a * r, cy + b * r); x.lineTo(cx + a * r * .5, cy + b * r); } x.stroke(); }
function tag(x, c, px, py, text) { // label beside a known comet
  const f = Math.max(30, c.width * .042), h = f * 1.35; x.font = `600 ${f}px Archivo,system-ui,sans-serif`; const w = x.measureText(text).width, left = Math.max(4, Math.min(c.width - w - 12, px - w / 2)), top = py > h + 34 ? py - h - 24 : py + 24;
  x.fillStyle = '#0b0b0dcc'; x.fillRect(left - 4, top, w + 12, h); x.fillStyle = '#8fd0ff'; x.fillText(text, left + 2, top + f); x.strokeStyle = '#8fd0ff'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 18, 0, 7); x.stroke();
}
const quickPic = n => Float32Array.from(quick.subarray(n * N * N, (n + 1) * N * N), v => v / 20 - 3);
const words = {easy: 'Easy to see once added up', close: 'You can see it, but look closely', no: 'Hard. Do not trust your eye on this one'}, item = () => items[S.i], cam = () => item().cams[S.cam];
const add = (cubes, n) => { const o = new Float32Array(N * N), c = new Uint8Array(N * N); for (let k = 0; k < n; k++) for (let i = 0; i < o.length; i++) { const v = cubes[k][i]; if (v === v) { o[i] += v; c[i]++; } } for (let i = 0; i < o.length; i++) o[i] = c[i] ? o[i] / Math.sqrt(c[i]) : 0; return o; };
function cut(k, off) { const o = new Float32Array(N * N), z = cur.Z[k], [px, py] = cur.s.p[k]; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) o[i] = look(z, cur.s.W, cur.s.H, px + off[0] + x - R, py + off[1] + y - R); return o; }
const comets = (off, n) => (cur.s.known || []).flatMap(c => { const u = []; for (let k = 0; k < n; k++) if (c[k]) u.push([c[k][0] - cur.s.p[k][0] - off[0], c[k][1] - cur.s.p[k][1] - off[1]]); const m = u.length && [0, 1].map(j => u.reduce((a, b) => a + b[j], 0) / u.length); return m && Math.abs(m[0]) < R + 3 && Math.abs(m[1]) < R + 3 ? [m] : []; });
function say(p, near) { const m = measure(p, R, near), r = m.mid / m.away; return m.mid > m.away ? `Middle is the brightest spot, ${r.toFixed(1)} times the next` : 'Middle is not the brightest spot'; }
const clock = t => new Date(t + 'Z').toLocaleString('en-CA', {timeZone: 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}) + ' UTC';
const place = n => cur.s.empty[n % cur.s.empty.length];
function box() { const x = cur.s.p.map(q => q[0]), y = cur.s.p.map(q => q[1]), a = Math.max(0, Math.floor(Math.min(...x) - R)), b = Math.max(0, Math.floor(Math.min(...y) - R)); return [a, b, Math.min(cur.s.W, Math.ceil(Math.max(...x) + R)) - a, Math.min(cur.s.H, Math.ceil(Math.max(...y) + R)) - b]; }
function draw() {
  if (!cur) return; const n = cur.s.t.length, ready = cur.Z.length, sky = S.mode === 'sky'; $('two').hidden = sky; $('sky').hidden = !sky; $('other').hidden = sky;
  $('cName').textContent = sky ? 'Time' : 'Photos added'; const win = Math.min(S.win, n), most = sky ? Math.max(1, n - win + 1) : n; $('count').max = most; S.count = Math.min(S.count, most, Math.max(1, sky ? ready - win + 1 : ready)); $('count').value = S.count;
  $('hiN').textContent = S.hi; $('winN').textContent = win; if (!ready) return;
  if (!sky) {
    $('cNum').textContent = `${S.count} of ${n}`; const a = [[$('cDot'), $('tDot'), cur.dot, [0, 0]], [$('cEmp'), $('tEmp'), cur.emp, place(S.emp)]];
    for (const [c, t, cubes, off] of a) { const p = add(cubes, S.count), x = paint(c, p, N, N), near = comets(off, S.count), u = c.width / N; for (const q of near) tag(x, c, Math.max(8, Math.min(c.width - 8, (q[0] + R + .5) * u)), Math.max(8, Math.min(c.height - 8, (q[1] + R + .5) * u)), 'Known comet'); if (S.mark && cubes === cur.dot) corners(x, c.width / 2, c.height / 2, 34); t.textContent = say(p, near[0]); }
    $('mark').disabled = false; return;
  }
  if (ready < win) { $('cNum').textContent = 'Getting photos ready'; return; }
  const from = S.count - 1, now = from + (win >> 1), [bx, by, w, h] = box(), o = new Float32Array(w * h), c = new Uint8Array(w * h), s = cur.s;
  for (let k = from; k < from + win; k++) { const z = cur.Z[k], dx = s.p[k][0] - s.p[now][0], dy = s.p[k][1] - s.p[now][1]; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = look(z, s.W, s.H, bx + x + dx, by + y + dy); if (v === v) { o[i] += v; c[i]++; } } }
  for (let i = 0; i < o.length; i++) o[i] = c[i] ? o[i] / Math.sqrt(c[i]) : 0;
  const C = $('cSky'), u = Math.min(4, 900 / Math.max(w, h)); C.width = Math.round(w * u); C.height = Math.round(h * u); const x = paint(C, o, w, h), q = s.p[now];
  for (const k of s.known || []) if (k[now]) { const a = k[now][0] - bx, b = k[now][1] - by; if (a > 0 && b > 0 && a < w && b < h) tag(x, C, a * u, b * u, 'Known comet'); }
  if (S.mark) corners(x, (q[0] - bx + .5) * u, (q[1] - by + .5) * u, 38);
  $('cNum').textContent = clock(s.t[now]); $('tSky').textContent = `${win} photos added at each step. The camera stays still and the dot moves. Other specks flicker, the dot keeps going in a line.`;
}
async function open(i, c = 0) { S.i = (i + items.length) % items.length; S.cam = c; S.count = 1; S.emp = 0; stop(); cur = null; faces(); await load(true); }
async function load(auto) { // photos come in, get cleaned one by one, and the picture grows as they do
  const me = ++job, s = cam(), n = s.t.length, bar = n2 => { $('wait').firstElementChild.style.width = 100 * n2 + '%'; $('wait').hidden = n2 >= 1; };
  bar(.02); $('see').textContent = words2();
  try {
    const raw = []; let b, a = 0; for (let j = 0; j < n; j += 8) {
      if (!ONE || !j) { const r = await fetch(ONE ? `${PHOTOS}${s.id}.webp` : `${PHOTOS}${s.id}/f${String(j).padStart(2, '0')}.webp`); if (!r.ok) throw Error('photo file ' + r.status); b = await r.arrayBuffer(); a = 0; }
      for (const z of s.sizes.slice(j, j + 8)) { const m = await createImageBitmap(new Blob([b.slice(a, a += z)], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), c = document.createElement('canvas'); c.width = s.W; c.height = s.H; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(m, 0, 0); const d = x.getImageData(0, 0, s.W, s.H).data, o = new Uint8Array(s.W * s.H); for (let i = 0; i < o.length; i++) o[i] = d[4 * i]; raw.push(o); }
      if (me !== job) return; bar(.4 * raw.length / n);
    }
    cur = {s, raw}; await work(me, bar, auto);
  } catch (e) { if (me === job) { $('see').textContent = `The photos did not load (${e.message}). Tap the dot again to retry.`; } }
}
async function work(me, bar, auto) { // first time: show each photo as it is ready. Changed settings: keep the old picture until the new one is done
  const s = cur.s, h = s.t.map(t => Date.parse(t + 'Z') / 36e5), to = auto ? cur : {s, raw: cur.raw}; to.Z = []; to.dot = []; to.emp = [];
  const star = S.stars ? starPicture(cur.raw, s.W, s.H, h.map(q => q - h[0]), s.drift) : null, was = cur; if (auto && !still) S.play = 1; if (S.play) run();
  for (let k = 0; k < cur.raw.length; k++) { await rest(); if (me !== job) return; cur = to; to.Z.push(clean(to.raw[k], s.W, s.H, S.smooth, star, k)); to.dot.push(cut(k, [0, 0])); cur = auto ? to : was; bar(Math.min(.99, .4 + .6 * (k + 1) / to.raw.length)); if (auto) { to.emp.push(cut(k, place(S.emp))); if (k === 0) draw(); } }
  cur = to; to.emp = to.Z.map((_, k) => cut(k, place(S.emp))); if (still && auto) S.count = s.t.length; draw(); bar(1);
}
const redo = async () => { if (!cur) return; const me = ++job; await work(me, v => { $('wait').firstElementChild.style.width = 100 * v + '%'; $('wait').hidden = v >= 1; }, false); };
let timer = 0;
function run() { clearTimeout(timer); $('play').textContent = 'Pause'; timer = setTimeout(() => { if (!S.play) return; if (cur?.Z?.length) { const top = +$('count').max, was = S.count; if (S.count < top) { S.count++; draw(); } else if (S.mode === 'sky') { S.count = 1; draw(); } if (S.mode === 'add' && was >= top && cur.Z.length >= top) return stop(); } run(); }, S.mode === 'sky' ? 260 : S.count < 4 ? 500 : 230); }
function stop() { S.play = 0; clearTimeout(timer); $('play').textContent = 'Play'; }
const words2 = () => item().kind === 'dot' ? words[item().see] : item().kind === 'known' ? 'Other people reported this comet. It is here to compare' : 'The search flagged it, then a check threw it out. It is here to compare';
function faces() {
  const t = item(); $('name').textContent = t.title; $('see').textContent = words2(); $('but').textContent = t.kind === 'dot' && t.but ? 'What speaks against it: ' + t.but : ''; if (t.key === 'aug02') $('but').textContent += ' It shows in the first half of the photos and not in the second half.';
  [...$('strip').children].forEach((b, k) => { const on = k === S.i; b.setAttribute('aria-pressed', on); if (on) $('strip').scrollTo?.({left: b.offsetLeft - 60, behavior: still ? 'auto' : 'smooth'}); });
  $('more').hidden = t.kind !== 'dot'; $('to3d').href = `../#map-${t.key}`; $('toOver').href = `../overlay/#${t.key}`; $('toOver').hidden = t.key === 'sep05'; if (t.key && t.kind === 'dot') try { history.replaceState(null, '', '#' + t.key); } catch {}
  $('cams').hidden = t.cams.length < 2; $('cams').replaceChildren(...t.cams.map((c, k) => { const b = document.createElement('button'); b.textContent = `${c.craft}, ${c.mb} MB`; b.setAttribute('aria-pressed', k === S.cam); b.onclick = () => open(S.i, k); return b; }));
  $('twoCams').hidden = t.cams.length < 2; $('both').replaceChildren(...(t.cams.length > 1 ? t.cams : []).map(c => { const f = document.createElement('figure'), k = document.createElement('canvas'), p = quickPic(c.quick); k.width = k.height = 244; paint(k, p, N, N, 6.2); const l = document.createElement('figcaption'), b = document.createElement('b'); b.textContent = c.craft; l.append(b, `${c.t.length} photos. ${say(p, c.known && near0(c))}`); f.append(k, l); return f; }));
}
const near0 = c => { const u = c.known[0].flatMap((q, k) => q ? [[q[0] - c.p[k][0], q[1] - c.p[k][1]]] : []); return [0, 1].map(j => u.reduce((a, b) => a + b[j], 0) / u.length); };
// ---- the game
const G = {round: 0, right: 0, seen: 0, dots: 0, calm: 0, empties: 0, list: []}, mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function newGame() { const all = items.filter(t => t.kind === 'dot').flatMap(t => t.cams.map(c => ({t, c}))).filter(q => q.c.quickN > 6); mix(all); const dots = [], used = new Set(); for (const q of all) if (dots.length < 8 && !used.has(q.t.key)) { used.add(q.t.key); dots.push({...q, dot: true}); } const calm = all.filter(q => !dots.some(d => d.c === q.c)).slice(0, 4).map(q => ({...q, dot: false})); Object.assign(G, {round: 0, right: 0, seen: 0, dots: 0, calm: 0, empties: 0, list: mix([...dots, ...calm])}); deal(); }
function deal() {
  const q = G.list[G.round]; G.at = q.dot ? Math.floor(Math.random() * 6) : -1; const emp = mix([1, 2, 3, 4, 5, 6]); G.done = false; $('go').disabled = true; $('go').textContent = 'Next'; $('none').disabled = false; $('gSay').textContent = `Round ${G.round + 1} of ${G.list.length}. Which one has a dot in the middle?`;
  $('six').replaceChildren(...[0, 1, 2, 3, 4, 5].map(k => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 244; paint(c, quickPic(q.c.quick + (k === G.at ? 0 : emp.pop())), N, N, 6.2); b.setAttribute('aria-label', 'Picture ' + (k + 1)); b.append(c); b.onclick = () => guess(k); return b; }));
}
function guess(k) {
  if (G.done) return; G.done = true; const q = G.list[G.round], ok = k === G.at; if (q.dot) { G.dots++; if (ok) G.seen++; } else { G.empties++; if (ok) G.calm++; }
  const b = $('six').children; if (G.at >= 0) b[G.at].className = 'right'; if (k >= 0 && !ok) b[k].className = 'wrong'; $('none').disabled = true; $('go').disabled = false; G.round++;
  const what = q.dot ? `It was ${q.t.title}, ${q.c.craft}, in picture ${G.at + 1}.` : 'All six were empty sky.'; let end = '';
  if (G.round === G.list.length) { end = ` You found ${G.seen} of ${G.dots} dots, and called ${G.calm} of ${G.empties} empty rounds empty. Guessing gets about 1 in 7.`; $('go').textContent = 'Play again'; }
  $('gSay').textContent = (ok ? 'Right. ' : 'Not this time. ') + what + end;
}
$('none').onclick = () => guess(-1); $('go').onclick = () => G.round === G.list.length ? newGame() : deal();
// ---- controls
$('prev').onclick = () => open(S.i - 1); $('next').onclick = () => open(S.i + 1);
$('play').onclick = () => { if (S.play) return stop(); if (S.mode === 'add' && S.count >= +$('count').max) S.count = 1; S.play = 1; draw(); run(); };
$('count').oninput = e => { stop(); S.count = +e.target.value; draw(); };
$('mark').onclick = () => { S.mark = !S.mark; $('mark').setAttribute('aria-pressed', S.mark); $('mark').textContent = S.mark ? 'Hide the marks' : 'Show me the dot'; draw(); };
$('other').onclick = () => { if (!cur?.Z) return; S.emp++; cur.emp = cur.Z.map((_, k) => cut(k, place(S.emp))); draw(); };
const mode = m => { stop(); S.mode = m; $('mAdd').setAttribute('aria-pressed', m === 'add'); $('mSky').setAttribute('aria-pressed', m === 'sky'); S.count = m === 'add' ? 999 : 1; if (m === 'sky' && !still) { S.play = 1; run(); } draw(); }; $('mAdd').onclick = () => mode('add'); $('mSky').onclick = () => mode('sky');
$('hi').oninput = e => { S.hi = +e.target.value; draw(); }; $('win').oninput = e => { S.win = +e.target.value; draw(); };
$('smooth').onchange = e => { S.smooth = e.target.value; redo(); }; $('stars').onchange = e => { S.stars = e.target.checked; redo(); };
$('reset').onclick = () => { const again = S.smooth !== START.smooth || S.stars !== START.stars; Object.assign(S, START); $('hi').value = S.hi; $('win').value = S.win; $('smooth').value = S.smooth; $('stars').checked = S.stars; again ? redo() : draw(); };
$('tab').innerHTML = [['1', 3, 4, '1.4%'], ['8', 19, 20, '1.5%'], ['16', 21, 24, '1.4%'], ['All', 22, 24, '1.5%']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('');
(async () => {
  try {
    const [a, b] = await Promise.all(['see.json', 'quick.bin'].map(async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return f === 'see.json' ? r.json() : new Uint8Array(await r.arrayBuffer()); })); items = a; quick = b;
    $('strip').replaceChildren(...items.map((t, k) => { const e = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 122; paint(c, quickPic(t.cams[0].quick), N, N, 6.2); e.append(c, t.title); e.onclick = () => open(k); return e; })); newGame(); await open(Math.max(0, items.findIndex(t => t.key === location.hash.slice(1))));
  } catch (e) { $('name').textContent = 'This did not load'; $('see').textContent = e.message; }
})();
}
