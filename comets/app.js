{
const $ = id => document.getElementById(id), C = { orbit: '#8fd0ee', guess: '#e79bd0', sun: '#ffd64a', meas: '#ff7a59', ink: '#f4f0e8', dim: '#a39d90', rock: '#a5d977' }, M = Model;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, WHO = Object.fromEntries(M.PLANETS.map(p => [p[0], p[1]]));
let tab = 0, ready = false, t = tdb(Date.now()), chosen = null, centre = 'Sun';
const when = (t, how) => { const m = how === 10 ? 6e5 : 6e4, d = new Date(Math.round(utc(t) / m) * m), s = `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()}`; return how ? s + ', ' + d.toISOString().slice(11, 16) + ' UTC' : s; };
const named = n => M.comets.find(c => c.name === n) || M.rocks.find(c => c.name === n);
const au = d => d < .05 ? `${(d * 149597870.7 / 1e6).toFixed(1)} million km` : `${d.toFixed(d < 1 ? 3 : d < 10 ? 2 : 1)} AU`;
const drawn = window.viewer = { model: M, three: [], camera: [], near: [], get t() { return t; }, get picked() { return chosen ? chosen.name : ''; }, set t(v) { t = v; sync(); redraw(); }, choose: n => choose(named(n)), centre: k => { centre = k; redraw(); } }; // what the last drawing put where; read by the checks

/* ---------- a turnable 3D view on a plain canvas ---------- */
function view(id, scale, yaw, pitch, draw) {
  const cv = $(id), g = cv.getContext('2d'), v = { cv, g, scale, yaw, pitch, w: 0, h: 0, moved: 0, o: [0, 0, 0] }; let m;
  v.set = () => { const a = Math.cos(v.yaw), b = Math.sin(v.yaw), c = Math.cos(v.pitch), s = Math.sin(v.pitch); m = [-b, a, 0, -s * a, -s * b, c, c * a, c * b, s]; }; // right, up, towards you
  v.at = (x, y, z) => { x -= v.o[0]; y -= v.o[1]; z -= v.o[2]; return [v.w / 2 + (m[0] * x + m[1] * y) * v.scale, v.h / 2 - (m[3] * x + m[4] * y + m[5] * z) * v.scale, m[6] * x + m[7] * y + m[8] * z]; };
  v.stars = () => {                              // far away, so only the direction you face moves them
    const f = v.starScale ? v.starScale() : Math.max(v.w, v.h) * .75; M.moveStars(v.when()); g.font = '13px Archivo,sans-serif'; g.textAlign = 'left';
    for (const s of M.stars) {
      if (s.mag > 5.3) continue; const u = s.u, d = -(m[6] * u[0] + m[7] * u[1] + m[8] * u[2]); if (d < .1) continue;
      const x = v.w / 2 + (m[0] * u[0] + m[1] * u[1]) / d * f, y = v.h / 2 - (m[3] * u[0] + m[4] * u[1] + m[5] * u[2]) / d * f; if (x < 0 || y < 0 || x > v.w || y > v.h) continue;
      g.globalAlpha = Math.max(.25, .8 - s.mag * .1); v.dot(x, y, Math.max(.5, 2.1 - s.mag * .33), '#fff'); if (s.name && s.mag < 2.2) { g.globalAlpha = .55; g.fillText(s.name, x + 6, y + 4); }
    }
    g.globalAlpha = 1;
  };
  v.label = (s, x, y, c) => { g.font = '600 14px Archivo,sans-serif'; g.textAlign = 'left'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.strokeText(s, x + 8, y + 5); g.fillStyle = c || C.ink; g.fillText(s, x + 8, y + 5); };
  v.dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  v.path = (pts, c, w, dash) => { g.beginPath(); let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } const q = v.at(...p); pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; } g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]); };
  let want = 0; v.now = () => { want = 0; if (!v.w || !ready) return; v.set(); g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, v.w, v.h); v.stars(); draw(v, g); };
  v.draw = () => { if (!want) want = requestAnimationFrame(v.now); };
  watch(cv, v, (dx, dy) => { v.yaw -= dx * .007; v.pitch = Math.max(-1.57, Math.min(1.57, v.pitch + dy * .007)); v.turned?.(); }, f => { v.scale = Math.min(4e6, Math.max(2, v.scale * f)); });
  return v;
}
function watch(cv, v, drag, zoom) {               // size, one finger, two fingers, wheel, tap
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (!r.width) return; v.dpr = Math.min(2, devicePixelRatio || 1); v.w = r.width; v.h = r.height; cv.width = r.width * v.dpr; cv.height = r.height * v.dpr; v.draw(); }).observe(cv);
  const on = new Map(); let gap = 0;
  cv.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (on.size === 1) v.moved = 0; gap = 0; });
  cv.addEventListener('pointermove', e => {
    const o = on.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; on.set(e.pointerId, [e.clientX, e.clientY]); v.moved += Math.hypot(dx, dy);
    if (on.size === 1) drag(dx, dy); else { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap); gap = d; v.moved = 99; } v.draw();
  });
  const up = e => { if (e.type === 'pointerup' && on.size === 1 && v.moved < 8) { const r = cv.getBoundingClientRect(); v.tap?.(e.clientX - r.left, e.clientY - r.top); } on.delete(e.pointerId); gap = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key], z = { '+': 1.35, '=': 1.35, '-': .74 }[e.key]; if (!k && !z) return; e.preventDefault(); k ? drag(...k) : zoom(z); v.draw(); }); // the same moves without a finger: arrows turn or slide, + and - zoom
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015)); v.draw(); }, { passive: false });
}

/* ---------- view 1: any date ---------- */
const show = { 0: true, 1: true, fam: false, rock: false }, p = [0, 0, 0]; let rings = null;
const ringFor = k => { const ch = M.solid[k === 'Earth' ? 'EMB' : k], o = chainOrbit(ch, t), yr = 2 * Math.PI * Math.sqrt((o.q / (1 - o.e)) ** 3 / GM), a = []; for (let i = 0; i <= 120; i++) a.push([...placeOf(o, o.tp + yr * i / 120, p)]); return a; };
function trail(c) {                                // the path the comet follows, drawn from its orbit on this date
  const o = M.orbit(c, t), a = c.e, pts = [], P = o.e < .97 ? Math.PI * Math.sqrt((o.q / (1 - o.e)) ** 3 / GM) : 6000, n = 260;
  for (let i = -n; i <= n; i++) { const u = o.tp + Math.sign(i) * (Math.abs(i) / n) ** 2 * P; if (c.end && u > c.end) break; const q = [...placeOf(o, u, p)]; pts.push(Math.hypot(...q) < 60 ? q : null); } return pts;
}
const diamond = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.lineTo(x, y - r); };
const all = view('sky', 62, -1.1, .55, (v, g) => {
  const list = drawn.three = [], E = M.place('Earth', t), put = (kind, name, x, y) => list.push({ kind, name, x, y }), pos = {};
  for (const k of [...M.PLANETS.map(p => p[0]), ...M.CRAFT]) pos[k] = k === 'Earth' ? E : M.place(k, t);
  v.o = centre === 'comet' && chosen ? M.comet(chosen, t) || [0, 0, 0] : centre === 'Earth' ? E : [0, 0, 0];
  if (!rings || Math.abs(rings.t - t) > 400) { rings = { t }; for (const [k] of M.PLANETS) rings[k] = ringFor(k); }
  for (const [k, , a] of M.PLANETS) if (a * v.scale > 9) v.path(rings[k], k === 'Earth' ? '#8a8578' : '#45424a', 1);
  let near = 0, sure = 0; v.hit = [];
  for (const c of M.comets) {
    if (!show[c.par] || (show.fam && !c.fam) || !M.comet(c, t, p)) continue; const r = Math.hypot(...p), ro = M.rough(c, t); if (r < 5.2) { near++; if (!ro) sure++; }
    const [x, y] = v.at(...p); if (x < -5 || y < -5 || x > v.w + 5 || y > v.h + 5) continue;
    v.hit.push([x, y, c, ro]); put('comet', c.name, x, y); const s = ro ? 1.3 : 2; g.globalAlpha = ro ? .38 : 1;
    if (c.par) { g.strokeStyle = C.guess; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); } else v.dot(x, y, s, C.orbit);
  }
  g.globalAlpha = 1;
  if (show.rock) for (const c of M.rocks) { if (!M.comet(c, t, p)) continue; const [x, y] = v.at(...p); if (x < -5 || y < -5 || x > v.w + 5 || y > v.h + 5) continue; v.hit.push([x, y, c, false]); put('asteroid', c.name, x, y); diamond(g, x, y, 4); g.fillStyle = C.rock; g.fill(); }
  const s = v.at(0, 0, 0); put('Sun', 'Sun', s[0], s[1]); v.dot(s[0], s[1], Math.max(6, v.scale * .00465), C.sun);
  const eq = v.at(...E);
  for (const [k, col, a] of M.PLANETS) { const q = v.at(...pos[k]); put('planet', k, q[0], q[1]); if (k !== 'Earth' && a * v.scale < 7) continue; v.dot(q[0], q[1], k === 'Earth' ? 5 : 3.5, col); if (k === 'Earth' || v.scale * a > 40) v.label(k, q[0], q[1], k === 'Earth' ? C.ink : col); }
  let stack = 18; const riders = [];
  for (const k of M.CRAFT) { if (!pos[k]) continue; const q = v.at(...pos[k]); put('craft', k, q[0], q[1]); if (Math.hypot(q[0] - eq[0], q[1] - eq[1]) < 26) { riders.push(k); continue; } g.fillStyle = C.meas; g.fillRect(q[0] - 3.5, q[1] - 3.5, 7, 7); v.label(k, q[0], q[1], C.meas); }
  if (riders.length) v.label('with ' + riders.join(', '), eq[0], eq[1] + stack, C.meas);
  if (chosen && chosen.ch.length) { const c = chosen, h = M.comet(c, t); v.path(trail(c), C.sun, 1.6); if (h) { const q = v.at(...h); g.strokeStyle = C.sun; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.stroke(); v.label(c.name, q[0] + 4, q[1], C.sun); put('chosen', c.name, q[0], q[1]); } }
  $('date0').textContent = when(t, 1); $('count0').textContent = `${near} comets inside Jupiter’s orbit, ${sure} well placed` + (show.rock ? `, and ${M.rocks.length} known asteroids` : ''); facts();
});
all.when = () => t;
all.tap = (x, y) => { let b = null, m = 22; for (const o of all.hit || []) { const d = Math.hypot(o[0] - x, o[1] - y) + (o[3] ? 6 : 0); if (d < m) { m = d; b = o[2]; } } choose(b); };

/* ---------- what we know about the chosen comet ---------- */
const aboutRock = (c, t) => {
  const o = M.pass(c, t), h = M.comet(c, t), e = M.place('Earth', t), d = Math.hypot(h[0] - e[0], h[1] - e[1], h[2] - e[2]), r = Math.hypot(...h), km = d < .0067 ? `${(+(d * 149597870.7).toPrecision(2)).toLocaleString('en-CA')} km` : au(d), k = M.speed(c, t) * 149597870.7 / 86400;
  const L = [`An asteroid, not a comet. ${o.far ? `Closest to the Sun around ${new Date(utc(o.t)).getUTCFullYear()}, roughly ${o.q.toPrecision(2)} AU from it.` : `Closest to the Sun on ${when(o.t)}, ${au(o.q)} from it.`}`, `On this date: ${au(r)} from the Sun, ${km} from Earth’s centre, moving ${k < 10 ? k.toFixed(1) : String(+k.toPrecision(2))} km/s around the Sun.`];
  L.push(`JPL rates how well its orbit is known ${c.code} on a scale from 0, the best, to 9.`);
  if (t > c.last + 365) L.push(`Last sighting used: ${new Date(utc(c.last)).getUTCFullYear()}. After that the place is worked out, not watched.`); else if (t < c.first - 365) L.push(`First sighting used: ${new Date(utc(c.first)).getUTCFullYear()}. Before that the place is worked out, not watched.`);
  if (c.name === '2024 YR4' && t > 13588) L.push('It passes close to Earth and the Moon in December 2032, so its place after that is much less sure.');
  if (c.name === '99942 Apophis' && t > 12240) L.push('Earth bends its path on April 13, 2029, so its place after that is less sure.');
  return L;
};
const about = (c, t) => {
  if (c.rock) return aboutRock(c, t);
  if (!c.ch.length) return [`${c.name} was farther than 60 AU from the Sun for all of 1980 to 2040, so it isn’t drawn.`];
  const o = M.pass(c, t), h = M.comet(c, t), L = [];
  const dist = o.q < .05 ? `${(o.q * 149597870.7 / 695700).toFixed(1)} Sun radii from the Sun’s centre` : au(o.q) + ' from the Sun';
  if (c.gone === 3) L.push('It was circling Jupiter, not going around the Sun on its own.'); else if (c.born != null && o.t < c.born - 400) L.push('A broken-off piece.'); else if (c.end && o.t > c.end + .5) L.push('It was gone before its next pass by the Sun.'); else if (o.far) L.push(`Closest to the Sun ${o.t < -720000 ? 'long ago' : `around ${1996 + Math.floor((o.t - 83.5) / 365.25)}`}, roughly ${o.q.toPrecision(2)} AU from the Sun.`); else L.push(`Closest to the Sun ${o.q < 2 ? (o.q < .05 ? 'on ' + when(o.t, 10).replace(', ', ', about ') : 'on ' + when(o.t)) : 'in ' + when(o.t).replace(/^\d+ /, '')}, ${dist}.`);
  if (h) { const e = M.place('Earth', t), v = M.speed(c, t); L.push(`On this date: ${au(Math.hypot(...h))} from the Sun, ${au(Math.hypot(h[0] - e[0], h[1] - e[1], h[2] - e[2]))} from Earth${c.gone === 3 && t > c.end - 30 ? '' : `, moving ${(k => k < 10 ? k.toFixed(1) : String(+k.toPrecision(2)))(v * 149597870.7 / 86400)} km/s`}.`); }
  else if (c.end && t > c.end) L.push(c.gone === 1 ? 'Not drawn after its closest pass: sungrazers this small don’t come back out.' : c.gone === 3 ? 'Not drawn after this: it hit Jupiter in July 1994.' : 'Not drawn after this: it broke up.');
  else if (c.born != null && t < c.born) L.push(`Not drawn before ${when(c.born)}, when this piece was first told apart.`); else if (c.gone === 3) L.push('Not drawn before July 1992, when it broke apart close to Jupiter.');
  else L.push('It is farther than 60 AU out on this date, or outside the dates JPL gives.');
  const fit = M.fit(c, t), newest = fit == null || fit === c.fits[c.fits.length - 1];
  if (c.gone === 3) { if (h) L.push('JPL gives no error figure for it here.'); }
  else if (h && !c.par && !M.watched(c, t)) L.push(fit != null ? 'This date is years away from the one that orbit is set for, so we can’t say how far off the dot may be.' : 'This date is not near the latest sightings behind its orbit, so we can’t say how far off the dot may be.');
  else if (h && c.sig != null && newest) { const off = c.sig * M.speed(c, t) * 149597870.7; L.push(`JPL’s own timing error could move the dot by ${off < 1000 ? 'less than 1,000' : 'about ' + (+off.toPrecision(2)).toLocaleString('en-CA')} km here.`); } else if (h) L.push('JPL gives no error figure for it here.');
  if (c.par) L.push('Its orbit shape is assumed (a parabola), because it was watched too briefly to measure.');
  if (fit != null) L.push(`This page uses ${c.fits.length} of JPL’s orbits for it. This date uses the one set for ${new Date(utc(fit)).getUTCFullYear()}.`); else if (c.last != null && t > c.last + 365) L.push(`Last sighting used: ${new Date(utc(c.last)).getUTCFullYear()}. After that the place is worked out, not watched.`); else if (c.first != null && t < c.first - 365) L.push(`First sighting used: ${new Date(utc(c.first)).getUTCFullYear()}. Before that the place is worked out, not watched.`);
  if (c.gone === 2) L.push('Listed as lost or gone.'); return L;
};
function facts() { const c = chosen; for (const id of ['pick0', 'pick1']) { const e = $(id); e.replaceChildren(); if (!c) { e.textContent = id === 'pick0' ? 'Tap a dot to see which comet it is.' : 'Tap a comet ring to see which one it is.'; continue; } const part = (tag, s, k) => { const x = document.createElement(tag); x.textContent = s; if (k) x.className = k; e.append(x); }; part('strong', c.name); part('span', '. ', 'vh'); about(c, t).forEach((s, i, a) => part('p', s + (i < a.length - 1 ? ' ' : ''))); } $('tools').hidden = !c || !c.ch.length; strip(); }
const strip = () => { $('picked').hidden = !chosen; $('pname').textContent = chosen ? chosen.name : ''; }; // the pick's name on the picture, and the door to its facts
function choose(c) { chosen = c || null; if (c && c.rock && !show.rock) { show.rock = true; marks(); } if (!c && centre === 'comet') setCentre('Sun'); strip(); redraw(); }
const setCentre = k => { centre = k; document.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === k)); };
document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { setCentre(b.dataset.o); all.draw(); });
$('drop').onclick = () => { note(''); choose(null); };
$('pass').onclick = () => { const o = M.pass(chosen, t); stop(0); t = clamp(Math.max(chosen.born ?? -1e9, chosen.end ? Math.min(chosen.end, o.t) : o.t)); sync(); redraw(); };
$('through').onclick = () => { const id = ['c3', 'c1', 'cor2', 'cor2b', 'c2'].find(id => { if (!M.working(id, t)) return false; const f = M.field(id, t, 0, chosen.rock); return f && [...f.comets, ...f.rocks].some(q => q.c === chosen); }); if (id) { cam = id; look.pan = [0, 0]; look.zoom = 1; note(''); open(1); } else note('No camera here could see it on this date. Try its closest pass.'); };
const note = s => { $('say').textContent = s; };
const SHOW = [['k0', 0], ['k1', 1], ['k2', 'fam'], ['k3', 'rock'], ['m4', 'rock']], marks = () => SHOW.forEach(([id, k]) => $(id).setAttribute('aria-pressed', show[k]));
for (const [id, k] of SHOW) $(id).onclick = () => { show[k] = !show[k]; if (!show.rock && chosen?.rock) choose(null); marks(); redraw(); };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’ʻ`]/g, '');
$('find').oninput = e => {
  const q = plain(e.target.value.trim()), box = $('hits'); box.replaceChildren(); box.hidden = q.length < 2; if (q.length < 2) return;
  const f = [...M.comets, ...M.rocks].filter(c => plain(c.name).includes(q)).sort((a, b) => a.fam - b.fam || a.name.length - b.name.length).slice(0, 8);
  if (!f.length) box.textContent = 'No comet or asteroid by that name on the list.';
  for (const c of f) { const b = document.createElement('button'), o = c.ch.length ? M.pass(c, Math.max(t, c.born ?? t)).t : c.tp; b.textContent = c.rock ? `${c.name}, asteroid` : `${c.name}, ${o < -720000 ? 'ancient' : new Date(utc(o)).getUTCFullYear()}`; b.onclick = () => { box.hidden = true; $('find').value = ''; typing(false); $('find').blur?.(); if (c.ch.length && !M.comet(c, t)) { stop(0); t = clamp(c.end ? c.end - .5 : Math.max(o, c.born ?? o)); sync(); } choose(c); }; box.append(b); }
};

/* ---------- view 2: through a camera ---------- */
let cam = 'c3'; const look = { zoom: 1, pan: [0, 0], w: 0, h: 0, moved: 0 }, on = { stars: true, comets: true, planets: true, pic: true }, img = {};
const frameNow = () => { const P = M.pics[cam]; if (!P || !on.pic) return null; let b = null; for (const f of P.frames) if (Math.abs(f.t - t) < 6 / 1440 && (!b || Math.abs(f.t - t) < Math.abs(b.t - t))) b = f; return b; };
{
  const cv = $('cam'), g = cv.getContext('2d'); let want = 0;
  look.now = () => {
    want = 0; if (!look.w || !ready || tab !== 1) return; const K = M.CAMS[cam], W = look.w, H = look.h, live = M.working(cam, t), P = M.pics[cam], fr = frameNow(), tt = fr ? fr.t : t, sc = Math.min(W, H) / K.half * look.zoom, reach = Math.max(W / sc + Math.abs(look.pan[0]) / 3600, H / sc + Math.abs(look.pan[1]) / 3600), F = live || fr ? M.field(cam, tt, Math.min(17, Math.max(K.half * 1.45, reach * 1.05)), show.rock) : null, list = drawn.camera = [];
    g.setTransform(look.dpr, 0, 0, look.dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const px = Math.min(W, H) / 2 / (K.half * 3600) * look.zoom, bend = fr ? P.bend : 0, cx = W / 2 - look.pan[0] * px, cy = H / 2 + look.pan[1] * px, at = (x, y) => { const k = 1 + bend * (x * x + y * y) / 1e8; return [cx + x * k * px, cy - y * k * px]; }; // north up, west to the right
    if (fr) {
      if (!img[fr.file]) { const i = img[fr.file] = new Image(); i.onload = look.draw; i.src = fr.file; }
      const a = fr.aim, s = px / Math.hypot(a[2], a[3]); g.save(); g.translate(cx, cy); g.rotate(Math.atan2(a[3], a[2])); g.scale(s, s); g.imageSmoothingEnabled = look.zoom < 4; if (img[fr.file].complete && img[fr.file].naturalWidth) g.drawImage(img[fr.file], -.5 - a[0], a[1] - P.h + .5, P.w, P.h); g.restore();
    }
    const ring = (x, y, r, c, w) => { g.strokeStyle = '#000'; g.lineWidth = w + 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, text = (s, x, y, c, b) => { g.font = (b ? '600 ' : '') + '13px Archivo,sans-serif'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
    if (F) {
      if (!fr) { g.fillStyle = '#26242b'; g.beginPath(); g.arc(cx, cy, K.block * 3600 * px, 0, 7); g.fill(); } g.strokeStyle = '#ffd64a'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, Math.max(1.5, F.sun * px), 0, 7); g.stroke(); list.push({ kind: 'Sun', name: 'Sun', x: cx, y: cy });
      if (!fr) { g.strokeStyle = '#4a4650'; g.setLineDash([3, 5]); g.beginPath(); g.arc(cx, cy, K.half * 3600 * px, 0, 7); g.stroke(); g.setLineDash([]); }
      if (on.stars) for (const q of F.stars) { const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const m = q.s.mag; list.push({ kind: 'star', name: q.s.name, x, y, sx: q.x, sy: q.y }); if (fr) { if (m < 6.3 + Math.log2(look.zoom)) ring(x, y, 6, '#fff', 1); } else { g.globalAlpha = Math.max(.35, 1 - m * .08); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, Math.max(.6, 3.2 - m * .38), 0, 7); g.fill(); g.globalAlpha = 1; } if (q.s.name && m < 4.6 + Math.log2(look.zoom)) text(q.s.name, x + 9, y + 4, '#dad5ca'); }
      if (on.planets) for (const q of F.planets) { const [x, y] = at(q.x, q.y); list.push({ kind: 'planet', name: q.name, x, y, sx: q.x, sy: q.y }); fr ? ring(x, y, 9, WHO[q.name], 2) : (g.fillStyle = WHO[q.name], g.beginPath(), g.arc(x, y, 4.5, 0, 7), g.fill()); text(q.name, x + 12, y + 4, WHO[q.name], 1); }
      look.hit = []; if (on.comets) for (const q of F.comets) { if (!show[q.c.par] || (show.fam && !q.c.fam)) continue; const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const me = q.c === chosen, col = me ? C.sun : q.c.par ? C.guess : C.orbit, big = me || (fr && fr.note.includes(q.c.name.split(' (')[0])) || (q.mag != null && q.mag < 9 && !q.rough); look.hit.push([x, y, q.c]); list.push({ kind: 'comet', name: q.c.name, x, y, sx: q.x, sy: q.y }); g.globalAlpha = big ? 1 : q.rough ? .35 : .75; ring(x, y, big ? 9 : 4, col, big ? 2.2 : 1.3); g.globalAlpha = 1; if (big) text(q.c.name, x + 13, y - 7, col, 1); }
      for (const q of F.rocks) { const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > H) continue; const me = q.c === chosen, col = me ? C.sun : C.rock, r = me ? 10 : 7; look.hit.push([x, y, q.c]); list.push({ kind: 'asteroid', name: q.c.name, x, y, sx: q.x, sy: q.y }); diamond(g, x, y, r); g.strokeStyle = '#000'; g.lineWidth = 4; g.stroke(); g.strokeStyle = col; g.lineWidth = me ? 2.2 : 1.5; g.stroke(); if (me || q.mag < 9) text(q.c.name, x + 13, y - 7, col, 1); }
    }
    $('date1').textContent = when(tt, 1); $('count1').textContent = `${K.name}. North is up, west is right.`;
    const B = F && F.comets.filter(q => Math.hypot(q.x, q.y) < K.half * 3600 && show[q.c.par]).sort((a, b) => (a.mag ?? 99) - (b.mag ?? 99));
    $('cap1').textContent = !F ? `${K.at} has no camera view on this date. ${K.name} is covered here from ${when(K.from)} to ${when(K.to)}${K.gaps.length ? ', with a break when the craft was out of touch' : ''}.` : (fr ? `Real picture. Its aim was set with some stars, then tested on ${fr.held} others: ${fr.within} sit within 4 camera pixels of their marks, typically ${fr.miss.toFixed(1)}. Counting all ${fr.all[0]} stars we could test, ${fr.all[1]} do. ` + (fr.ok ? '' : fr.held < 10 ? 'That is too few stars for a fair test, so treat the marks with care. ' : 'Our pass mark is 90% on both counts, so treat the marks with care. ') + (fr.note ? fr.note + '. ' : '') : 'This is worked out, not a photo. ') + (cam === 'c1' && tt > 11429.7 ? 'NASA lists no places for GOES-19 this late, so its place is our estimate. ' : '') + (fr && cam === 'cor2' && tt > M.mapsComet.end ? 'Comet MAPS has no mark here, because it had broken up by then. ' : '') + `${B.length} listed comets are inside the ring${B.length ? ', most too faint to see' : ''}.` + (show.rock ? ` So are ${F.rocks.filter(q => Math.hypot(q.x, q.y) < K.half * 3600).length} of the ${M.rocks.length} asteroids.` : '');
    facts();
  };
  look.draw = () => { if (!want) want = requestAnimationFrame(look.now); };
  watch(cv, look, (dx, dy) => { const px = Math.min(look.w, look.h) / 2 / (M.CAMS[cam].half * 3600) * look.zoom; look.pan[0] -= dx / px; look.pan[1] += dy / px; }, f => { look.zoom = Math.min(60, Math.max(.7, look.zoom * f)); });
  look.tap = (x, y) => { let b = null, m = 22; for (const o of look.hit || []) { const d = Math.hypot(o[0] - x, o[1] - y); if (d < m) { m = d; b = o[2]; } } choose(b); };
}
function cams() { for (const b of document.querySelectorAll('#cams button')) b.setAttribute('aria-pressed', b.dataset.c === cam); const P = M.pics[cam], s = $('pics'); s.replaceChildren(); s.disabled = !P; const o = (v, x) => { const e = document.createElement('option'); e.value = v; e.textContent = x; s.append(e); }; o('', P ? `${P.frames.length} real pictures, pick a date` : 'No real pictures for this camera yet'); P?.frames.forEach((f, i) => o(i, when(f.t, 1) + (f.note ? ', ' + f.note.replace(/\.$/, '') : '') + (f.ok ? '' : ', aim under pass mark'))); $('prev').disabled = $('next').disabled = !P; }
const goPic = f => { if (!f) return; stop(0); on.pic = true; $('m3').setAttribute('aria-pressed', true); t = f.t; sync(); look.draw(); };
$('pics').onchange = e => { if (e.target.value !== '') goPic(M.pics[cam].frames[+e.target.value]); };
$('prev').onclick = () => goPic(M.pics[cam]?.frames.filter(f => f.t < t - .004).pop()); $('next').onclick = () => goPic(M.pics[cam]?.frames.find(f => f.t > t + .004));
$('cams').onclick = e => { const b = e.target.closest('button'); if (!b) return; cam = b.dataset.c; look.pan = [0, 0]; look.zoom = 1; cams(); look.draw(); };
['comets', 'stars', 'planets', 'pic'].forEach((k, i) => $('m' + i).onclick = () => { on[k] = !on[k]; $('m' + i).setAttribute('aria-pressed', on[k]); look.draw(); });
$('onit').onclick = () => { if (!chosen) return note1('Pick a comet or asteroid first.'); const fr = frameNow(), F = M.field(cam, fr ? fr.t : t, M.CAMS[cam].half * 1.45, chosen.rock), q = F && [...F.comets, ...F.rocks].find(q => q.c === chosen); if (!q) return note1('It is outside this camera’s picture.'); const k = fr ? 1 + M.pics[cam].bend * (q.x * q.x + q.y * q.y) / 1e8 : 1; look.pan = [q.x * k, q.y * k]; look.zoom = 6; look.draw(); };
$('whole').onclick = () => { look.pan = [0, 0]; look.zoom = 1; look.draw(); };
const note1 = s => { $('cap1').textContent = s; };

/* ---------- view 3: MAPS falling at the Sun, in Sun radii ---------- */
let t1 = +$('time1').value + 10000; const AU = 149597870.7 / 695700, on1 = [true, true, true], BREAK = 11134.845; let from = ''; const SIDE = -.5; // broke up shortly after 08:15 UTC, April 4; SIDE looks across the comet's path
const rad = q => q.map(x => x * AU), camAt = (k, t) => rad(M.place(k, t));
const near = view('near', 6.2, SIDE, .3, (v, g) => {
  if (from) { const c = camAt(from, t1); v.yaw = Math.atan2(c[1], c[0]); v.pitch = Math.atan2(c[2], Math.hypot(c[0], c[1])); v.set(); }
  const line = (f, a, b) => { const r = []; for (let i = 0; i <= 160; i++) r.push(rad(f(a + (b - a) * i / 160))); return r; }, real = u => chainPlace(M.mapsComet.ch, u, [0, 0, 0]), guess = u => placeOf(M.famOrbit, u, [0, 0, 0]);
  if (on1[2]) v.path(line(guess, 11132.6, 11134.98), C.guess, 2, [7, 6]); if (on1[0]) v.path(line(real, 11132.6, BREAK), C.orbit, 2);
  const now = rad(real(t1)), z = Math.hypot(...now), list = drawn.near = [];
  for (const k of ['GOES-19', 'STEREO-A']) if (k !== from) { const c = camAt(k, t1), d = c.map((x, i) => x - now[i]), L = Math.hypot(...d), e = d.map((x, i) => now[i] + x / L * 45); v.path([now, e], '#77727f', 1, [2, 4]); const q = v.at(...e); v.label('to ' + k, Math.min(v.w - 110, Math.max(4, q[0])), Math.min(v.h - 60, Math.max(70, q[1])), '#aaa5b0'); } // lines of sight, cut off near the picture edge
  if (on1[1]) for (const m of M.maps.tri) { const q = v.at(m[1], m[2], m[3]); g.globalAlpha = Math.abs(m[0] - t1) < .02 ? 1 : .75; v.dot(q[0], q[1], Math.abs(m[0] - t1) < .012 ? 5.5 : 2.6, C.meas); } g.globalAlpha = 1;
  const s = v.at(0, 0, 0); v.dot(s[0], s[1], Math.max(2, v.scale), C.sun);
  if (on1[2]) { const q = v.at(...rad(guess(t1))); g.strokeStyle = C.guess; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.stroke(); }
  const q = v.at(...now); g.strokeStyle = C.orbit; g.lineWidth = 2.5; g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.stroke(); v.label('MAPS', q[0] + 5, q[1], C.orbit); list.push({ kind: 'comet', name: 'MAPS', x: q[0], y: q[1] }, { kind: 'Sun', name: 'Sun', x: s[0], y: s[1] });
  let best = null; for (const m of M.maps.tri) if (!best || Math.abs(m[0] - t1) < Math.abs(best[0] - t1)) best = m; const f = rad(guess(t1)), off = Math.hypot(...f.map((x, i) => x - now[i]));
  $('date2').textContent = when(t1, 1); $('count2').innerHTML = `${z.toFixed(1)} Sun radii from the Sun’s centre<br>` + (best && Math.abs(best[0] - t1) < .03 ? `Two cameras are off by ${best[4].toFixed(2)}<br>` : `No two-camera point at this time<br>`) + `Family guess is off by ${off.toFixed(1)}`;
});
near.when = () => t1; near.turned = () => { if (from) { from = ''; mark(); } };
near.starScale = () => from ? near.scale * Math.hypot(...camAt(from, t1)) : Math.max(near.w, near.h) * .75; // from a camera, stars and comet share one scale
const mark = () => document.querySelectorAll('#stand button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === from));
$('stand').onclick = e => { const b = e.target.closest('button'); if (!b) return; from = b.dataset.c; if (!from) { near.yaw = SIDE; near.pitch = .3; } mark(); near.draw(); }; mark();
$('time1').oninput = e => { t1 = +e.target.value + 10000; near.draw(); };
[0, 1, 2].forEach(i => $('n' + i).onclick = () => { on1[i] = !on1[i]; $('n' + i).setAttribute('aria-pressed', on1[i]); near.draw(); });

/* ---------- the clock, playing, tabs, loading ---------- */
const clamp = x => Math.max(M.T0, Math.min(M.T1, x));
function sync() { const d = new Date(Math.round(utc(t) / 6e4) * 6e4).toISOString(); $('day').value = d.slice(0, 10); $('hour').value = d.slice(11, 16); $('time0').value = Math.floor(t - M.T0); }
const redraw = () => { [all.draw, look.draw, near.draw][tab](); };
const typed = () => { const ms = Date.parse($('day').value + 'T' + ($('hour').value || '00:00') + 'Z'); if (isNaN(ms)) return; stop(0); t = clamp(tdb(ms)); note(''); redraw(); };
$('day').onchange = $('hour').onchange = typed; $('time0').oninput = e => { const f = (t - M.T0) % 1; t = clamp(M.T0 + +e.target.value + f); const v = e.target.value; sync(); e.target.value = v; note(''); redraw(); };
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { t = clamp(t + +b.dataset.s); sync(); redraw(); }); $('today').onclick = () => { stop(0); t = clamp(tdb(Date.now())); sync(); redraw(); };
const run = [0, 0], stop = i => { cancelAnimationFrame(run[i]); run[i] = 0; $('word' + i).textContent = 'Play'; $('play' + i).setAttribute('aria-pressed', false); };
[0, 1].forEach(i => $('play' + i).onclick = () => {
  if (run[i]) return stop(i); $('word' + i).textContent = 'Pause'; $('play' + i).setAttribute('aria-pressed', true); let last = performance.now();
  const step = now => { const dt = Math.min(100, now - last) / 1000; if (still && now - last < 400) { run[i] = requestAnimationFrame(step); return; } last = now;
    if (i) { t1 += dt * .2; if (t1 > 11134.95) t1 = 11132.6; $('time1').value = t1 - 10000; near.draw(); } else { t += dt * +$('speed').value; if (t > M.T1) t = M.T0; sync(); redraw(); }
    run[i] = requestAnimationFrame(step); }; run[i] = requestAnimationFrame(step);
});
document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { const [i, f] = b.dataset.z.split(','); if (i === '1') look.zoom = Math.min(60, Math.max(.7, look.zoom * f)); else (i === '0' ? all : near).scale *= +f; redraw(); });
/* ---------- one panel at a time, opened from the worded row by the picture ---------- */
const doors = [...document.querySelectorAll('[data-door]')], wide = matchMedia('(min-width:900px),(min-width:640px) and (max-height:520px)'), fits = k => doors.some(b => b.dataset.door === k && b.dataset.for.includes(tab)); let panel = '';
const typing = on => $('p-find').setAttribute('data-typing', on ? 'yes' : 'no');      // while typing on a phone the finder sits at the top, clear of the keyboard
const panelTo = k => {                             // on a wide screen one panel is always open; on a phone none need be
  panel = k && fits(k) ? k : wide.matches ? (doors.find(b => fits(b.dataset.door)) || { dataset: {} }).dataset.door || '' : '';
  for (const b of doors) { const d = b.dataset.door; b.setAttribute('aria-expanded', d === panel); $('p-' + d).hidden = d !== panel; }
  $('picked').setAttribute('aria-expanded', panel === 'find'); typing(false);
};
const shut = () => { const b = doors.find(b => b.dataset.door === panel); panelTo(''); b?.focus?.(); };
doors.forEach(b => b.onclick = () => panelTo(panel === b.dataset.door && !wide.matches ? '' : b.dataset.door));
document.querySelectorAll('[data-shut]').forEach(b => b.onclick = shut);
$('picked').onclick = () => panelTo(panel === 'find' && !wide.matches ? '' : 'find');
$('find').addEventListener('focus', () => typing(true));
wide.addEventListener?.('change', () => panelTo(panel));
$('about').onclick = () => { $('notes').scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' }); $('notes').focus?.({ preventScroll: true }); };
$('up').onclick = () => { $('top').scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' }); $('about').focus?.({ preventScroll: true }); };
const unshare = () => { $('sharing').hidden = true; $('share').setAttribute('aria-expanded', false); };
$('unshare').onclick = () => { unshare(); $('share').focus?.(); };
window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sharing').hidden) { unshare(); $('share').focus?.(); } else if ($('p-find').getAttribute('data-typing') === 'yes' || (panel && !wide.matches)) shut(); });
const open = n => { tab = n; [0, 1, 2].forEach(i => { $('t' + i).setAttribute('aria-selected', i === n); $('v' + i).hidden = i !== n; }); document.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.includes(n); }); $('pick0').hidden = n === 1; $('pick1').hidden = n !== 1; if (n === 2) stop(0); else stop(1); panelTo(panel); if (n === 1 && ready) cams(); redraw(); };
[0, 1, 2].forEach(i => $('t' + i).onclick = () => open(i)); drawn.open = open; drawn.setCam = c => { cam = c; look.zoom = 1; look.pan = [0, 0]; cams(); look.draw(); }; drawn.views = { all, look, near };

/* ---------- share links: the whole view as one name of letters, digits and hyphens ---------- */
const slug = n => plain(n).replace(/[^a-z0-9]/g, ''), wrap = (x, n) => ((Math.round(x) % n) + n) % n, cap = (x, a, b) => Math.max(a, Math.min(b, x)), logs = x => Math.round(Math.log(x) * 1000), DEG = Math.PI / 180;
const stamp = t => new Date(Math.round(utc(t))).toISOString().replace(/\D/g, '');
const code = () => { const a = ['v' + tab, 'd' + stamp(t)], b = xs => xs.reduce((s, x, i) => s + (x ? 1 << i : 0), 0), pan = x => cap(Math.round(x), -99999, 99999) + 100000;
  if (chosen) a.push('o' + slug(chosen.name)); if (centre !== 'Sun') a.push('m' + centre.toLowerCase());
  a.push('a' + wrap(all.yaw / DEG * 100, 36000), 'b' + Math.round(all.pitch / DEG * 100 + 9000), 'z' + logs(all.scale), 's' + b([show[0], show[1], show.fam, show.rock, on.comets, on.stars, on.planets, on.pic]));
  if (tab === 1 || cam !== 'c3') a.push('c' + cam, 'e' + (logs(look.zoom) + 1000), 'x' + pan(look.pan[0]), 'w' + pan(look.pan[1]));
  if (b(on1) !== 7) a.push('n' + b(on1));
  if (tab === 2) a.push('t' + Math.round((t1 - 11132) * 1440), 'u' + wrap(near.yaw / DEG * 100, 36000), 'r' + Math.round(near.pitch / DEG * 100 + 9000), 'q' + logs(near.scale));
  if (from) a.push('f' + slug(from));
  return a.join('-'); };
function openCode(h) { h = h.toLowerCase();                             // anything it can't read is left as it was
  if (!/^v[012]-d\d{17}(-[a-z][a-z0-9]+)*$/.test(h)) return false; const f = Object.fromEntries(h.split('-').map(s => [s[0], s.slice(1)])), num = (k, a, b) => /^\d{1,7}$/.test(f[k] || '') ? cap(+f[k], a, b) : null, use = (k, a, b, go) => { const x = num(k, a, b); if (x !== null) go(x); };
  const d = f.d, ms = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +d.slice(8, 10), +d.slice(10, 12), +d.slice(12, 14), +d.slice(14)); stop(0); stop(1); t = clamp(tdb(ms));
  use('s', 0, 255, s => { [show[0], show[1], show.fam, show.rock, on.comets, on.stars, on.planets, on.pic] = [...Array(8)].map((_, i) => !!(s >> i & 1)); });
  chosen = f.o ? [...M.comets, ...M.rocks].find(c => slug(c.name) === f.o) || null : null; if (chosen?.rock) show.rock = true;
  setCentre(f.m === 'earth' ? 'Earth' : f.m === 'comet' ? 'comet' : 'Sun');
  use('a', 0, 35999, x => { all.yaw = x / 100 * DEG; }); use('b', 0, 18000, x => { all.pitch = cap((x - 9000) / 100 * DEG, -1.57, 1.57); }); use('z', 693, 15202, x => { all.scale = cap(Math.exp(x / 1000), 2, 4e6); });
  cam = Object.keys(M.CAMS).includes(f.c) ? f.c : 'c3'; look.zoom = 1; look.pan = [0, 0]; use('e', 643, 5094, x => { look.zoom = cap(Math.exp((x - 1000) / 1000), .7, 60); }); use('x', 1, 199999, x => { look.pan[0] = x - 100000; }); use('w', 1, 199999, x => { look.pan[1] = x - 100000; });
  use('t', 864, 4248, x => { t1 = 11132 + x / 1440; $('time1').value = t1 - 10000; }); [0, 1, 2].forEach(i => { on1[i] = true; $('n' + i).setAttribute('aria-pressed', true); }); use('n', 0, 7, s => { [0, 1, 2].forEach(i => { on1[i] = !!(s >> i & 1); $('n' + i).setAttribute('aria-pressed', on1[i]); }); });
  use('u', 0, 35999, x => { near.yaw = x / 100 * DEG; }); use('r', 0, 18000, x => { near.pitch = cap((x - 9000) / 100 * DEG, -1.57, 1.57); }); use('q', 693, 15202, x => { near.scale = cap(Math.exp(x / 1000), 2, 4e6); }); from = ['GOES-19', 'SOHO', 'STEREO-A'].find(k => slug(k) === f.f) || ''; mark();
  marks(); ['comets', 'stars', 'planets', 'pic'].forEach((k, i) => $('m' + i).setAttribute('aria-pressed', on[k])); note(''); sync(); open(+f.v); return true;
}
const HERE = () => (document.querySelector('meta[name=home]')?.content || location.href.split('#')[0]);
$('share').onclick = async () => { const u = HERE() + '#' + code(), b = $('link'); b.value = u; $('sharing').hidden = false; $('share').setAttribute('aria-expanded', true); let ok = true; try { await navigator.clipboard.writeText(u); } catch { ok = false; b.select(); } $('copied').textContent = ok ? 'Link copied. It opens this same view.' : 'Copy this link. It opens this same view.'; };
window.addEventListener('hashchange', () => { if (ready) openCode(location.hash.slice(1)); }); drawn.code = code; drawn.openCode = openCode;
const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
panelTo('');
drawn.loaded = M.load(get).then(() => { ready = true; t = clamp(t); sync(); cams(); if (!openCode(location.hash.slice(1))) redraw(); }).catch(e => { $('date0').textContent = 'The orbit files did not load. Reload the page to try again.'; console.error(e); });
}
