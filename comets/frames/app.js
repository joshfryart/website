{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const OFF = 64, UNIT = 64, PLAIN = 20000, ASK = new URLSearchParams(window.__ask || location.search), KEY = 'comet-tool-sets-' + (ASK.get('slot') || 1), NOTES = 'comet-frame-viewer-verdicts';
const NOTE = {cmt0082: 'Bright, easy to see', cmt1759: 'Medium, the finder caught it alone', cmt0323: 'Very faint', cmt0072: 'Medium to faint', cmt1256: 'Very bright, with a tail', cmt0034: 'Faint, moves fast'};
const ORDER = ['cmt0082', 'cmt1759', 'cmt0072', 'cmt0323', 'cmt0034', 'cmt1256'];

/* ---- looks ---- */
const BASE = {src: 'sub', blur: 0, wide: 0, sharp: 0, edge: 1.6, despeck: false, map: 'grey', bright: 0, contrast: 1, gamma: 1, hue: 0, span: 300, sat: 1, fade: 0, cut: 0, invert: false, trail: 0, low: -3, top: 12, disc: 0};
const PRESETS = {
  'Plain': {src: 'plain'},
  'Sky removed': {src: 'sub', blur: 0.6, top: 14},
  'Dots only': {src: 'sub', blur: 0.7, wide: 5, cut: 3, top: 16, low: 0},
  'Rainbow trail': {src: 'sub', blur: 0.7, wide: 5, map: 'time', trail: 99, cut: 4, low: 0, fade: 0.25, top: 14},
  'Strength trail': {src: 'sub', blur: 0.7, wide: 5, map: 'rainbow', trail: 99, cut: 4, low: 0, fade: 0.25, top: 14},
  'SOHO orange': {src: 'plain', map: 'orange', gamma: 0.9},
  'Heat': {src: 'sub', blur: 1.2, wide: 12, map: 'heat', low: 0, top: 14},
  'Colour by strength': {src: 'sub', blur: 1, wide: 8, map: 'rainbow', low: 0, top: 10},
  'Frame change': {src: 'diff', blur: 0.8, map: 'grey', top: 10},
};
/* One-tap looks that also black out the suspected stars, and the cameras each one was tested on. */
const SPOT = {
  'Stars blacked out': {look: PRESETS['Sky removed'], on: ['soho', 'ccor1'], say: 'Known comets stood out more often this way in a test on GOES-19 and slightly more often on SOHO. It is not shown to find new comets.'},
  'Your GOES-19 look': {look: {...PRESETS['Sky removed'], map: 'rainbow', contrast: 5}, on: ['ccor1'], say: 'Rainbow by strength, contrast 5, stars blacked out. Known comets stood out more often this way in a test on GOES-19, once zoomed in. It can also hide a faint one, and it is not shown to find new comets.'},
};
/* His own one-tap look, on every camera. Stars stay in, so a bright light can be a star. */
const FAINT = 'Faint comet view';
SPOT[FAINT] = {look: {...PRESETS['Sky removed'], map: 'time', contrast: 5, gamma: 3, span: 105, fade: 1}, stars: false, say: 'Shows weaker light. In a test it brought out the AI dots more often than the normal look, but not known faint comets, and empty sky got about ten times more specks. One speck means little. Follow one that keeps moving.'};
const SRC = {plain: 'Plain', sub: 'Sky removed', diff: 'Change since last frame'};
const MAPS = {grey: 'Grey', orange: 'Orange', heat: 'Heat', rainbow: 'Rainbow by strength', time: 'Rainbow by time'};
const MID = [512, 514], DISC = 160; // middle and size of the disc that blocks the Sun
/* What differs from camera to camera. unit: how many of this set's pixels make one pixel of the scale the test was set
   up on. star: slower than the first stays put, between the other two is star drift, in pixels an hour. */
const CAM = {
  soho: {unit: 1, drift: [8, 17], starAt: '12 to 13', comets: '24 to 100', below: 20, miss: 'The test misses about half of real comets, mostly the faint ones.',
    trust: 'It was checked with drawn shapes on 40 known comets it was not set up on. Shapes drawn close to the comet or along its trail caught 244 of 480. Wide shapes caught 85 of 240. On empty sky it wrongly said comet 1 time in 480 for close shapes and 4 in 240 for wide ones.'},
  ccor1: {unit: 1, fast: [12, 50.4], star: [3, 5, 11], drift: [3, 13], starAt: '7 to 9', comets: '10 to 45', below: 10, slowStart: true, miss: 'On GOES-19 the test misses about 4 of 5 reported comets, because most are too faint for it.', trust: 'It was checked on 27 comets that people reported in GOES-19 pictures, none used to set it up. Background stars are taken out first. Shapes drawn close to the comet or along its trail caught 60 of 324, nearly all from the same 6 comets, so only the brighter ones show. Wide shapes caught 6 of 54. It never said comet on empty sky, in 378 tries.'},
  ccor2: {unit: 1, fast: [12, 50.4], star: [2, 3, 9], drift: [2.5, 10], starAt: '6', comets: '9 to 35', below: 7, slowStart: true, miss: 'The test has not been measured on this camera, so it may miss real comets.', trust: 'Not measured on this camera. It uses the limits set on GOES-19 pictures, with background stars taken out first, so take its answers here as a hint only.'},
  cor2: {unit: 1, fast: [12, 50.4], star: [2, 3, 8], drift: [2.5, 8], starAt: '5', comets: '9 to 40', below: 6, slowStart: true, miss: 'The test has not been measured on this camera, so it may miss real comets.', trust: 'Not measured on this camera. It uses limits set on other cameras, with background stars taken out first, so take its answers here as a hint only.'},
  other: {unit: 1, drift: [2, 20], starAt: '', comets: '', below: 0, miss: 'The test has not been measured on this camera, so it may miss real comets.', trust: 'Not measured on this camera. The limits were set on SOHO C2 pictures, so take its answers here as a hint only.'},
};
// A close-up is cut out at full size but is a small picture, so it brings its own speeds. They are the same real ones as for the whole picture
CAM.cut = {...CAM.soho, fast: [24, 100.8]};
const cam = S => S.cut ? CAM.cut : CAM[S.own ? 'other' : S.cam === 'cor2b' ? 'cor2' : S.cam || 'soho'], unit = S => S.own ? S.W / 1024 : cam(S).unit;
// The GOES-19 numbers were measured on 640 pixel pictures. Bigger ones are cleaned differently, so they don't get those numbers
const tried = S => S.own || S.cam !== 'ccor1' || S.W === 640, missOf = S => S.far ? 'The test has not been measured on these squeezed pictures, so it may miss real comets.' : tried(S) ? cam(S).miss : 'The test has not been measured on GOES-19 pictures of this size, so it may miss real comets.';
const trustOf = S => S.far ? 'Not measured on these squeezed pictures. The limits were set on 52 known comets in cleaner SOHO pictures, so take its answers here as a hint only.' : tried(S) ? cam(S).trust : 'Not measured on GOES-19 pictures of this size. It uses the limits set on smaller GOES-19 pictures, with background stars taken out first, so take its answers here as a hint only.';
const hunts = S => { const n = Math.max(S.W, S.H), q = n >= 700 ? 4 : n >= 350 ? 2 : 1, [a, b] = !S.own && cam(S).fast || [6 * q, 25.2 * q]; return `It looks for things that move ${Math.round(a)} to ${Math.round(b)} pixels an hour. It can miss a comet that is slower or faster than that.`; };
const fresh = S => ({...TEST, star: cam(S).below || TEST.star});
const KIND = {known: 'Known comet', star: 'Star', unexplained: 'Unexplained', ai: 'Flagged by AI, not confirmed as a comet'}, kindOf = S => KIND[S.label] + (S.who ? ', ' + S.who : ''), scoreOf = S => S.ai ? `${S.n} photos` : S.score ? 'Score ' + S.score : 'No score given', low = t => t[0].toLowerCase() + t.slice(1);
const VERDICT = {comet: 'Looks like a comet', not: 'Not a comet', unsure: 'Not sure'};
const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
const DOTS = {src: 'sub', blur: 0.7, wide: 5, sharp: 0, edge: 1.6, despeck: false};
const TEST = {limit: 4.5, reach: 3, need: 5, star: 20};
const look = name => ({...BASE, ...PRESETS[name]});
/* A view is a pile of looks. The bottom one is v.look, with v.base saying how strong it is and whether it shows.
   Each entry of v.over is {look, amt, on, mode} and is laid on top in order. v.lay is the one the tools change. */
const MODES = {add: 'Add its light', cover: 'See-through', both: 'Only where both light up'}, MOST = 4;
const pile = v => [{look: v.look, own: v.base}, ...v.over.map(o => ({look: o.look, own: o}))];
const shown = v => pile(v).filter(a => a.own.on && a.own.amt > 0);
const edited = v => pile(v)[v.lay] || pile(v)[v.lay = 0];
const trails = v => shown(v).some(a => a.look.trail > 0);
const eye = v => shown(v).map(a => a.look).find(L => L.src !== 'plain') || v.look; // the look to measure taps in
const nameOf = L => Object.keys(PRESETS).find(n => { const q = look(n); return Object.keys(q).every(k => k === 'disc' || q[k] === L[k]); }) || `${SRC[L.src]}, ${MAPS[L.map].toLowerCase()}${L.trail ? ', trail' : ''}`;

/* ---- state ---- */
let views = [], picked = 0, scopeAll = true, cols = 0, solo = false, tab = 'Look', nextId = Date.now() % 1e10, marking = false, asking = false, circling = false, testing = null, last = null;
let past = [], notes = {}, finderGone = false;
const sets = new Map();     // id -> {meta, W, H, n, times, truth, range, have[], ...}
const layers = new Map();   // key|frame -> {full, half}, oldest first
let layerBytes = 0;
const BUDGET = ((navigator.deviceMemory || 4) >= 8 ? 520 : 300) * 1e6;
const filterKey = p => [p.src, p.blur, p.src === 'plain' ? 0 : p.wide, p.sharp, p.sharp ? p.edge : 0, +p.despeck].join('|');
const pickedView = () => views[picked];
const save = () => ({v: 2, fix: 2, craft: ASK.get('craft') || '', views: views.filter(v => !sets.get(v.set)?.own).map(({set, look, base, over, lay, frame, speed, zoom, cx, cy, marks, truth, test, finds, sel, stars}) => ({set, look, base, over, lay, frame, speed, zoom, cx, cy, marks, truth, test, finds, sel, stars})), picked, scopeAll, cols});
/* ---- your shapes and marks, kept with their set ----
   One record for the whole tool, by set, so opening another set, spacecraft or view never writes over them. Only
   Remove, Clear marks and undo take something out. Taken-out shapes are listed, so another open view can't put them back. */
const WORK = 'comet-tool-marks', OLDER = ['comet-tool-sets-1', 'comet-tool-sets-2', 'comet-tool-sets-3', 'comet-frame-viewer-2'], SHIFT = {'fresh-ccor1-20261223': 1}, SNOW = 'fresh-cor2b-20140901';
const gone = new Set(), undid = new Set(), wiped = new Set(), LOST = 'This browser will not keep your shapes and marks. Copy your list before you close the page.';
let unkept = '', kept = {}, wrote = '';
function readWork() { let d = null; try { d = JSON.parse(localStorage.getItem(WORK)); } catch {} if (!d || typeof d.sets !== 'object' || !d.sets) return {v: 2, sets: {}}; for (const id in d.sets) d.sets[id] = tidy(d.sets[id] || {}); if (d.v !== 2) { if (d.sets[SNOW]) slide(d.sets[SNOW], -8, 23); d.v = 2; } return d; }
// leave out anything in a record that is not a whole shape or mark, so one bad entry can't stop the rest
const spot = q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]), sound = o => !!o && Number.isFinite(o.id) && !!o.c && Number.isFinite(o.c.x) && Number.isFinite(o.c.y) && Number.isFinite(o.c.r) && [o.c.p, o.path].every(a => !a || Array.isArray(a) && a.every(spot)) && (!o.streak || spot(o.streak.a) && spot(o.streak.b));
function tidy(v) { v.marks = Object.fromEntries(Object.entries(v.marks || {}).filter(([, q]) => spot(q))); v.finds = Array.isArray(v.finds) ? v.finds.filter(sound) : []; if (v.gone && !Array.isArray(v.gone)) delete v.gone; return v; }
// one dot marked in two views, or before and now: join them, unless they follow different dots
const samedot = (a, b) => Object.keys(a).some(f => b[f] && a[f][0] === b[f][0] && a[f][1] === b[f][1]);
const joined = (w, more, out) => { const m = new Map((w || []).filter(o => !out.includes(o.id)).map(o => [o.id, o])); for (const o of more) if (!out.includes(o.id)) m.set(o.id, o); return [...m.values()]; };
function saveWork() {
  const open = new Map(); for (const v of views) if (!sets.get(v.set)?.own) open.set(v.set, [...(open.get(v.set) || []), v]);
  const now = JSON.stringify([[...open].map(([id, a]) => [id, a.map(v => [v.finds.map(o => o.id), v.marks])]), [...gone], [...undid], [...wiped]]); if (now === wrote) return;
  const d = readWork(); let any = false;
  for (const [id, a] of open) {
    const w = d.sets[id] || {}, here = a.flatMap(v => v.finds), held = new Set(here.map(o => o.id)), out = [...new Set([...(w.gone || []).filter(k => !(held.has(k) && undid.has(k))), ...[...gone].filter(k => !held.has(k) && (w.finds || []).some(o => o.id === k))])].slice(-300);
    const p = pickedView(), full = v => Object.keys(v.marks).length, m = a.includes(p) && full(p) ? p : a.find(full);
    const finds = joined(w.finds, here, out), marks = m ? {...m.marks} : wiped.has(id) ? {} : w.marks || {};
    if (m) for (const o of [...a.filter(v => v !== m).map(v => v.marks), ...(wiped.has(id) ? [] : [w.marks || {}])]) if (samedot(marks, o)) for (const f in o) marks[f] ||= o[f];
    if (finds.length || Object.keys(marks).length || out.length) { d.sets[id] = {finds, marks, ...(out.length ? {gone: out} : {})}; any = true; } else if (d.sets[id]) { delete d.sets[id]; any = true; }
    wiped.delete(id);
  }
  try { if (any) localStorage.setItem(WORK, JSON.stringify(d)); wrote = now; undid.clear(); if (unkept) { unkept = ''; warnKeep(); } } catch { cantKeep(); }
}
function cantKeep() { unkept = LOST; warnKeep(); }
function warnKeep() { let e = $('unkept'); if (!e && unkept) { e = el('p', {id: 'unkept', className: 'say'}); e.setAttribute('role', 'status'); $('pbody').before(e); } if (e) { e.textContent = unkept; e.hidden = !unkept; } }
function keepSlot(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { cantKeep(); } }
function bringBack(v) { // what was drawn on this set before
  const S = sets.get(v.set); if (!S || S.own) return; const w = readWork().sets[v.set]; if (!w) return;
  const others = views.filter(o => o !== v && o.set === v.set).flatMap(o => o.finds.map(q => q.id));
  v.finds = joined((w.finds || []).filter(o => !others.includes(o.id)), v.finds, w.gone || []); if (!Object.keys(v.marks).length) v.marks = structuredClone(w.marks || {});
  if (!v.finds.some(o => o.id === v.sel)) v.sel = v.finds.at(-1)?.id || 0;
}
function dropGone() { const d = readWork(); for (const v of views) { const out = d.sets[v.set]?.gone; if (out) v.finds = v.finds.filter(o => !out.includes(o.id) || undid.has(o.id)); const m = d.sets[v.set]?.marks; if (m && !Object.keys(v.marks).length && !wiped.has(v.set)) v.marks = structuredClone(m); } }
// k frames went from the start of a set of now n frames (below 0: that many came in front): move what was drawn along, and leave out what sat on frames that are gone
function slide(v, k, n) {
  const on = f => f >= 0 && f < n, near = f => Math.min(n - 1, Math.max(0, (f | 0) - k)), back = a => a.map(f => f - k).filter(on);
  if (v.frame != null) v.frame = near(v.frame); v.marks = Object.fromEntries(Object.entries(v.marks || {}).filter(([f]) => on(f - k)).map(([f, q]) => [f - k, q]));
  v.finds = (v.finds || []).filter(o => {
    o.frame = near(o.frame); let cut = Math.max(0, k - (o.from | 0)), end;
    if (o.from != null) { o.from = Math.max(0, o.from - k); o.count -= cut; const over = Math.max(0, o.from + o.count - n); o.count -= over; if (over) end = cut + Math.max(0, o.count); if (o.count < 1) return false; }
    if (cut || end != null) { if (o.path) o.path = o.path.slice(cut, end); if (o.own) o.own = o.own.slice(cut, end); }
    if (o.seen) o.seen = back(o.seen); if (o.hits) { o.hits = back(o.hits); if (!o.hits.length) o.hits = null; }
    if (o.streak) { o.streak.f -= k; if (!on(o.streak.f)) o.streak = null; } return !(o.kind === 'hit' && !o.hits || o.kind === 'streak' && !o.streak);
  });
}
/* Three SOHO sets were upside down and are now turned, and one GOES-19 set lost its spoiled first frame (1). One STEREO-B set lost its last 8 frames, full of particle snow, and got 8 earlier ones in front (2). Move what was drawn on them along, once. */
function mend(d) {
  if (!Array.isArray(d?.views)) return d;
  d.views = d.views.filter(v => v && typeof v === 'object').map(tidy); const was = d.fix | 0; if (was > 1) return d;
  d.views = d.views.map(v => {
    if (v.set === SNOW) slide(v, -8, 23); if (was) return v;
    const S = sets.get(v.set); if (S?.turned) {
      const X = S.W - 1, Y = S.H - 1, t = q => [+(X - q[0]).toFixed(1), +(Y - q[1]).toFixed(1)];
      if (v.cx != null) v.cx = 1 - v.cx; if (v.cy != null) v.cy = 1 - v.cy;
      for (const f in v.marks) v.marks[f] = t(v.marks[f]);
      for (const o of v.finds || []) { [o.c.x, o.c.y] = t([o.c.x, o.c.y]); if (o.c.p) o.c.p = o.c.p.map(t); if (o.path) o.path = o.path.map(t); if (o.vx != null) { o.vx = -o.vx; o.vy = -o.vy; } if (o.streak) { o.streak.a = t(o.streak.a); o.streak.b = t(o.streak.b); } }
    }
    if (SHIFT[v.set]) slide(v, SHIFT[v.set], S?.n || 99);
    return v;
  });
  d.fix = 2; return d;
}
function moveOld() { // first visit with the shared record: collect what the older records hold
  try { if (localStorage.getItem(WORK) !== null) return; } catch { unkept = LOST; return; }
  const d = {v: 2, sets: {}};
  for (const key of OLDER) { let r = null; try { r = mend(JSON.parse(localStorage.getItem(key))); } catch {}
    for (const v of Array.isArray(r?.views) ? r.views : []) { if (!sets.has(v.set)) continue; const w = d.sets[v.set] ||= {finds: [], marks: {}}; w.finds = joined(w.finds, v.finds || [], []); if (Object.keys(v.marks || {}).length > Object.keys(w.marks).length) w.marks = v.marks; } }
  for (const id in d.sets) if (!d.sets[id].finds.length && !Object.keys(d.sets[id].marks).length) delete d.sets[id];
  try { localStorage.setItem(WORK, JSON.stringify(d)); } catch { unkept = LOST; }
}
let saveTimer;
const keep = () => { saveWork(); clearTimeout(saveTimer); saveTimer = setTimeout(() => { const d = save(); if (!d.views.length) return; last = d; keepSlot(d); }, 400); };
window.claude?.hot?.snapshot?.(save);

/* ---- workers: each set lives in one of them ---- */
const pool = Array.from({length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 1))}, () => {
  const w = new Worker('worker.js?v=20261229d'); w.busy = 0; w.load = 0;
  w.onmessage = e => heard(w, e.data);
  w.onerror = e => { for (const v of views) v.msg = 'The picture engine stopped: ' + (e.message || 'could not start'); views.forEach(paintMsg); };
  return w;
});
function heard(w, m) {
  const S = sets.get(m.id);
  if (m.type === 'layer') {
    w.busy--; waiting.delete(m.key + '|' + m.f);
    if (S) {
      layers.set(m.key + '|' + m.f, m); layerBytes += m.full.byteLength + m.half.byteLength;
      for (const [k, l] of layers) { if (layerBytes <= BUDGET) break; if (needed.has(k)) continue; layers.delete(k); layerBytes -= l.full.byteLength + l.half.byteLength; }
      for (const v of views) if (v.set === m.id) v.dirty = true;
      if (tab === 'Test' && m.key === `${m.id}|${filterKey(DOTS)}` && pickedView()?.set === m.id) testSoon();
    }
    pump();
  } else if (m.type === 'ready') { S.range = m.range; S.ready = true; pump(); }
  else if (m.type === 'have') { S.have[m.f] = true; views.forEach(v => v.set === m.id && (v.dirty = true)); pump(); if (tab === 'Circle' && pickedView()?.set === m.id) showFind(); if (S.ai && tab === 'Track' && pickedView()?.set === m.id) showAi(); if (S.seek?.wait) seekNext(); }
  else if (m.type === 'judging') { if (testing?.tag === m.tag) { testing.done = m.done; testing.total = m.total; showFind(); } }
  else if (m.type === 'judged') judged(m);
  else if (m.type === 'seeking') { if (S?.seek?.tag === m.tag) { S.seek.what = m.what; S.seek.part = m.part; seekShow(); } }
  else if (m.type === 'sought') sought(m);
  else if (m.type === 'adding') { if (adding?.tag === m.tag) { adding.done = m.done; showTest(); showAi(); } }
  else if (m.type === 'added') { if (adding?.tag === m.tag) { const a = adding; adding = null; if (a.g) a.g.added = {r: m.r}; else a.v[a.ai ? 'aiAdded' : 'added'] = {key: a.key, r: m.r}; showTest(); showAi(); seekShow(); } }
  else if (m.type === 'starring' || m.type === 'stars') {
    if (!S) return;
    if (m.type === 'stars') { S.stars = m; S.finding = null; for (const v of views) if (v.set === m.id) v.dirty = true; } else S.finding = m;
    for (const v of views) if (v.set === m.id) paintMsg(v); starNote?.();
  }
  else if (m.type === 'reading') $('libmsg').textContent = `Reading ${m.done} of ${m.total} files`;
  else if (m.type === 'imported') {
    const t0 = m.times.every(t => t != null) ? m.times : null;
    Object.assign(S, {W: m.W, H: m.H, n: m.n, times: t0 || m.times.map((_, i) => i * 720e3), timed: !!t0, have: Array(m.n).fill(true), truth: [], range: m.range, shrunk: m.shrunk, full: m.full, files: m.files, flip: m.flip, ready: true, busy: false});
    S.note = `${m.n} frames` + (m.shrunk > 1 ? `, shrunk ${m.shrunk} times` : '');
    $('libmsg').textContent = m.skipped ? `Opened. ${m.skipped} left out: ${m.why ? m.why : 'not readable, or a different size'}.` : 'Opened.';
    change(); openView(m.id, m.n > 2 ? 'Sky removed' : 'Plain'); $('lib').close(); drawLib();
  } else if (m.type === 'failed') {
    if (m.was === 'layer') { w.busy--; waiting.delete(m.key + '|' + m.f); pump(); }
    if (m.was === 'stars') { if (S) { S.stars = {v: null, text: m.text}; S.finding = null; for (const v of views) if (v.set === m.id) paintMsg(v); starNote?.(); } }
    else if (m.was === 'judge') { testing = null; findMsg = 'The test stopped: ' + m.text; showFind(); }
    else if (m.was === 'addup') { const a = adding; adding = null; if (a?.g) a.g.added = {bad: m.text}; else if (a) a.v[a.ai ? 'aiAdded' : 'added'] = {key: a.key, bad: m.text}; showTest(); showAi(); seekShow(); }
    else if (m.was === 'import') { sets.delete(m.id); $('libmsg').textContent = m.text + '.'; }
    else for (const v of views) if (v.set === m.id) { v.msg = 'A frame failed to load: ' + m.text; paintMsg(v); }
  }
}

/* ---- loading the built-in sets ---- */
async function load(id) {
  const S = sets.get(id);
  if (S.started || S.own) return;
  S.started = true; S.got = 0;
  S.worker = pool.reduce((a, b) => b.load < a.load ? b : a); S.worker.load++;
  const grab = async (path, size) => {
    for (let t = 0; ; t++) try {
      const r = await fetch(path); if (!r.ok) throw Error(r.status);
      const b = await r.arrayBuffer(); S.got += size; views.forEach(v => v.set === id && paintMsg(v)); return b;
    } catch (e) { if (t > 1) throw e; await new Promise(r => setTimeout(r, 800)); }
  };
  try {
    if (S.far) { await farLoad(S, id, grab); return; }
    const bg = await grab(`${S.dir}/bg.png`, S.sizes[0]);
    S.worker.postMessage({type: 'bg', id, bytes: bg, mx: S.mx, k: S.k}, [bg]);
    let i = 0;
    const lane = async () => { while (i < S.n) { const f = i; i += 8; const sz = S.sizes.slice(f + 1, Math.min(f + 8, S.n) + 1), all = await grab(`${S.dir}/f${String(f).padStart(2, '0')}.webp`, sz.reduce((a, b) => a + b)); let at = 0; if (all.byteLength !== sz.reduce((a, b) => a + b)) throw Error('size'); sz.forEach((n, j) => { const b = all.slice(at, at += n); S.worker.postMessage({type: 'frame', id, f: f + j, bytes: b}, [b]); }); } };
    await Promise.all([lane(), lane(), lane()]);
  } catch (e) { S.started = false; views.forEach(v => { if (v.set === id) { v.msg = S.far ? 'The photo store did not answer. Close this set and add it again.' : 'Could not load this set. Close it and add it again.'; paintMsg(v); } }); }
}
/* ---- pictures kept in the photo store, joshfryart/comet-photos ----
   Two kinds of set are only fetched when asked for: NASA's known comets (kc-0082, and kc-0082-c for the close-up) and the
   photos added each day (day-20261226-0, 6 hours to a set). Each one is a single file: a small sky picture, then the frames. */
const STORE = 'https://joshfryart.github.io/comet-photos/', FARID = /^(kc-\d{4}(-c)?|day-\d{8}-\d)$/, MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
// These say what the test measured, not what a person sees. 'bright' = 12 or more frames and a stack at least 140 times the noise
const FOUND = {bright: 'Strongest in the test', easy: 'Strong in the test', seen: 'Medium in the test', faint: 'Weak in the test', off: 'Light beside the listed place', turned: 'Light on the opposite side', unsure: 'Unsure, empty sky was as bright', none: 'Nothing measured where listed', few: 'Too few frames to check'};
const far = {known: null, days: null, rows: [], show: 'bright', find: '', most: 12, more: false, opening: ''}, sum = a => a.reduce((p, q) => p + q, 0);
const pull = async p => { const r = await fetch(STORE + p, window.AbortSignal?.timeout ? {signal: AbortSignal.timeout(25000)} : {}); if (!r.ok) throw Error(r.status); return r; };
const kind = (k, z, n) => k === 'easy' && z >= 140 && n >= 12 ? 'bright' : k;
const farRows = () => far.known ??= pull('known/index.json').then(r => r.json()).then(j => far.rows = j.rows.map(r => (r[4] = kind(r[4], r[5], r[3]), r)).sort((a, b) => a[6] - b[6])).catch(e => { far.known = null; throw e; });
const farDays = () => { // read again after 10 minutes, since new photos come in
  const now = Math.floor(Date.now() / 6e5); if (far.days?.at === now) return far.days.got;
  const got = pull('daily/index.json?' + now).then(r => r.json()).then(j => { for (const d of j.days) for (const b of d.blocks) {
    const id = `day-${d.day}-${b.h}`, day = `${d.day.slice(0, 4)}-${d.day.slice(4, 6)}-${d.day.slice(6)}`, total = sum(b.sizes), hour = String(b.h * 6).padStart(2, '0'), old = sets.get(id);
    if (old && (old.total === total || old.started)) continue;
    sets.set(id, {name: `${MON[+day.slice(5, 7) - 1]} ${+day.slice(8)}, from ${hour}:00 UTC`, craft: 'soho', camera: 'SOHO C2', fresh: true, far: true, url: `daily/${d.day}-${b.h}.bin?${total}`, note: 'Not searched', n: b.t.length, W: 1024, H: 1024, mx: d.mx, k: d.k, sizes: b.sizes, total, got: 0, have: [], times: b.t.map(t => Date.parse(`${day}T${t.slice(0, 2)}:${t.slice(2)}:00Z`)), truth: [], mid: MID, disc: DISC});
  } }).catch(e => { far.days = null; throw e; });
  far.days = {at: now, got}; return got;
};
async function ensure(id) { // know enough about a set to open it
  if (sets.has(id)) return;
  if (id.startsWith('day-')) { await farDays(); if (!sets.has(id)) throw Error('gone'); return; }
  const c = 'cmt' + id.slice(3, 7), [b, list] = await Promise.all([pull(`known/clips/${c}.bin`).then(r => r.arrayBuffer()), farRows().catch(() => [])]), n = new DataView(b).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  const [x, y, w, h] = m.box, one = {name: c, craft: 'soho', camera: 'SOHO C2', far: true, note: `Already reported. ${FOUND[list.find(r => r[0] === c)?.[4] || m.label] || ''}`, n: m.n, mx: m.mx, k: m.k, got: 0, times: m.t.map(t => Date.parse(t + 'Z')), disc: DISC}, whole = sum(m.fsizes);
  sets.set('kc-' + c.slice(3), {...one, have: [], url: `known/full/${c}.bin?${whole}`, W: 1024, H: 1024, sizes: m.fsizes, total: whole, truth: m.p, mid: MID, pair: `kc-${c.slice(3)}-c`});
  sets.set(`kc-${c.slice(3)}-c`, {...one, have: [], name: c + ' close-up', cut: m.box, url: `known/clips/${c}.bin`, skip: 4 + n, W: w, H: h, sizes: [m.fsizes[0], ...m.sizes], sky: `known/full/${c}.bin?${whole}`, total: whole + 4 + n + sum(m.sizes), truth: m.p.map(p => p && [p[0] - x, p[1] - y]), mid: [MID[0] - x, MID[1] - y], pair: 'kc-' + c.slice(3)});
}
const farIds = d => [...new Set((Array.isArray(d?.views) ? d.views : []).map(v => v?.set))].filter(id => FARID.test(id) && !sets.has(id));
const fetchFar = d => Promise.allSettled(farIds(d).map(ensure));
async function farLoad(S, id, grab) {
  const own = sum(S.sizes.slice(1)), [sky, all] = await Promise.all(S.sky ? [grab(STORE + S.sky, S.total - own - S.skip), grab(STORE + S.url, own + S.skip)] : [null, grab(STORE + S.url, S.total)]);
  if (all.byteLength !== (S.sky ? S.skip + own : S.total)) throw Error('size'); // the store changed in between
  const bg = (sky || all).slice(0, S.sizes[0]); let at = S.sky ? S.skip : S.sizes[0];
  S.worker.postMessage({type: 'bg', id, bytes: bg, mx: S.mx, k: S.k, mime: 'image/webp', cut: S.cut}, [bg]);
  for (let f = 0; f < S.n; f++) { const b = all.slice(at, at += S.sizes[f + 1]); S.worker.postMessage({type: 'frame', id, f, bytes: b}, [b]); }
}
function letGo() { // a phone can't hold every comet that was opened: keep the last 3 that are closed
  const idle = [...sets].filter(([id, S]) => S.far && S.ready && !views.some(v => v.set === id)).sort((a, b) => (b[1].used || 0) - (a[1].used || 0)).slice(3);
  for (const [id, S] of idle) { S.worker.postMessage({type: 'drop', id}); S.worker.load--; Object.assign(S, {started: false, ready: false, got: 0, have: [], stars: null, finding: null}); if (S.seek && !S.seek.done) S.seek = null; for (const [k, l] of layers) if (k.startsWith(id + '|')) { layers.delete(k); layerBytes -= l.full.byteLength + l.half.byteLength; } }
}
async function openFar(id, say) {
  if (far.opening) return; far.opening = id; say.textContent = 'Getting it';
  try { await ensure(id); } catch (e) { far.opening = ''; say.textContent = e.message === 'gone' ? 'Those photos are no longer kept.' : 'The photo store did not answer. Try again in a moment.'; return; }
  far.opening = ''; change(); sets.get(id).used = Date.now(); $('lib').close(); letGo(); pickSet(id);
}
async function swapFar(v) { // the same comet, looks and frame, in the other picture. Shapes and marks stay with the picture they were drawn on
  const S = sets.get(v.set), i = views.indexOf(v); if (i < 0) return; saveWork(); change();
  const n = newView(S.pair, v.look, {frame: v.frame, speed: v.speed, truth: v.truth}); takeSetup(n, v); n.look.disc = v.look.disc; sets.get(S.pair).used = S.used = Date.now();
  views.splice(i, 1, n); picked = i; if (views.findIndex(o => o.set === n.set) === i) bringBack(n); letGo(); load(n.set); arrange();
}
function farLine(id, name, notes, shot) {
  const n = views.filter(v => v.set === id || v.set === id + '-c').length, say = el('small', {className: 'mine', textContent: n ? `${n} open` : ''}); say.setAttribute('role', 'status');
  const go = (t, k) => el('button', {textContent: t, ariaLabel: `${t} ${name}`, onclick: () => openFar(k, say)});
  return el('div', {}, ...(shot ? [shot] : []), el('span', {}, el('b', {textContent: name}), ...notes.map(t => el('small', {textContent: t})), say), ...(shot ? [el('div', {className: 'two'}, go('Open', id), go('Close-up', id + '-c'))] : [go(n ? 'Add again' : 'Open', id)]));
}
function drawFar() {
  const lost = again => [el('p', {textContent: 'The photo store did not answer.'}), el('button', {textContent: 'Try again', onclick: again})], here = () => $('lib').open;
  if (!$('daypart').hidden) { if (!$('daylist').childNodes.length) $('daylist').replaceChildren(el('p', {textContent: 'Loading the list'}));
    farDays().then(() => { const all = [...sets].filter(([, S]) => S.far && S.fresh).sort((a, b) => a[0] < b[0] ? 1 : -1), some = far.more ? all : all.slice(0, 4);
      $('daylist').replaceChildren(...some.map(([id, S]) => farLine(id, S.name, [`${S.n} frames, ${(S.total / 1e6).toFixed(1)} MB`])), ...(all.length > some.length ? [el('button', {textContent: `Show all ${all.length}`, onclick: () => { far.more = true; drawFar(); }})] : [])); }).catch(() => here() && $('daylist').replaceChildren(...lost(drawFar))); }
  if (!$('farpart').hidden) { if (!far.rows.length) $('farcount').textContent = 'Loading the list';
    farRows().then(listFar).catch(() => { $('farcount').textContent = ''; $('farlist').replaceChildren(...lost(drawFar)); }); }
}
function listFar() {
  const count = k => far.rows.filter(r => k === 'all' || r[4] === k).length, pick = $('farshow'), q = far.find.trim().toLowerCase().replace(/^cmt/, '');
  pick.replaceChildren(...Object.entries({all: 'All', ...FOUND}).filter(([k]) => count(k)).map(([k, t]) => el('option', {value: k, textContent: `${t} (${count(k)})`}))); pick.value = far.show;
  const hit = far.rows.filter(r => q ? r[0].endsWith(q.padStart(4, '0')) || q.length > 3 && r[1].startsWith(q) : far.show === 'all' || r[4] === far.show);
  $('farcount').textContent = `${hit.length.toLocaleString('en')} of ${far.rows.length.toLocaleString('en')} comets` + (q ? ' match, any kind' : '');
  $('farlist').replaceChildren(...hit.slice(0, far.most).map(([c, date, , n, k, , num]) => { const i = num % 100, s = el('i', {className: 'shot'}); s.setAttribute('aria-hidden', 'true'); s.style.backgroundImage = `url(${STORE}known/thumbs/${Math.floor(num / 100)}.webp)`; s.style.backgroundPosition = `${-48 * (i % 10)}px ${-48 * Math.floor(i / 10)}px`;
    return farLine('kc-' + c.slice(3), c, [`${date}, ${n} frame${n === 1 ? '' : 's'}`, FOUND[k] || k], s); }), ...(hit.length > far.most ? [el('button', {textContent: 'Show more', onclick: () => { far.most += 24; listFar(); }})] : []));
}
$('farshow').onchange = e => { far.show = e.target.value; far.find = $('farfind').value = ''; far.most = 12; listFar(); };
$('farfind').oninput = e => { far.find = e.target.value; far.most = 12; if (far.rows.length) listFar(); };
function paintMsg(v) {
  const S = sets.get(v.set); if (!v.ui) return;
  v.ui.load.textContent = v.msg || (S.own || S.got >= S.total ? (v.stars.on && S.finding ? starText(S) : '') : `Loading ${(S.got / 1e6).toFixed(1)} of ${(S.total / 1e6).toFixed(1)} MB`);
}

/* ---- suspected stars ---- */
let starNote = null; // refreshes the line in the panel
const starText = S => S.stars ? S.stars.v ? `Stars here drift ${Math.hypot(...S.stars.v).toFixed(1)} pixels ${S.timed === false ? 'every 5 frames' : 'an hour'}, ${way(...S.stars.v)}. Light that follows that drift is grey.` : S.stars.text ? 'The star check stopped: ' + S.stars.text : 'No shared star drift was found in this set, so nothing is turned grey.' : S.finding ? `Finding the stars, ${Math.round(100 * S.finding.done / S.finding.total)}%` : 'Finding the stars once the frames are in';
function askStars() {
  for (const v of views) { const S = sets.get(v.set); if (!v.stars.on || S.stars || S.finding || !S.ready || !S.n) continue;
    let all = true; for (let f = 0; f < S.n; f++) if (!S.have[f]) all = false; if (!all) continue;
    const k = S.own ? S.W / 1024 : 1; S.finding = {done: 0, total: 1};
    S.worker.postMessage({type: 'stars', id: v.set, times: S.times, mid: S.mid, disc: S.disc, unit: S.cam ? cam(S).unit : undefined, range: cam(S).drift.map(x => x * k)}); paintMsg(v); }
}
/* a setup is everything but what belongs to one place in the picture: drawn shapes, marks, zoom and the Sun cover stay */
function takeSetup(to, from) {
  const {look, base, over, lay, stars, test} = structuredClone({look: from.look, base: from.base, over: from.over, lay: from.lay, stars: from.stars, test: from.test}), A = sets.get(to.set), B = sets.get(from.set);
  if (cam(A) !== cam(B)) test.star = to.test.star; // a star's speed in pixels differs from camera to camera
  Object.assign(to, {look: {...look, disc: to.look.disc}, base, over, lay, stars, test});
}

/* ---- which layers are wanted, nearest first ---- */
const waiting = new Set(); let needed = new Set(), saving = null; // saving: the frames a GIF needs next
function window_(v, L = v.look) { // frames that make up the trail, oldest first
  const S = sets.get(v.set), a = [];
  if (!L.trail) return [v.frame];
  if (L.trail >= S.n) for (let f = 0; f < S.n; f++) a.push(f);
  else for (let f = Math.max(0, v.frame - L.trail); f <= v.frame; f++) a.push(f);
  return a;
}
function pump() {
  if (asleep) return;
  askStars();
  const want = [], add = (rank, S, id, p, f) => {
    if (f < 0 || f >= S.n || !S.ready || !S.have[f] || (p.src === 'diff' && f && !S.have[f - 1])) return;
    const key = `${id}|${filterKey(p)}`; needed.add(key + '|' + f);
    if (!layers.has(key + '|' + f) && !waiting.has(key + '|' + f)) want.push({rank, S, id, p, f, key});
  };
  needed = new Set();
  for (const c of saving || []) { const S = sets.get(c.set); if (S.ready) for (const {look: L} of shown(c)) for (const f of window_(c, L)) add(c === saving[0] ? -2 : -1, S, c.set, L, f); } // a GIF being saved goes first
  views.forEach((v, i) => {
    const S = sets.get(v.set); if (!S?.ready) return;
    const near = i === picked ? 0 : 1;
    for (const {look: L} of shown(v)) {
      for (const f of window_(v, L)) add(f === v.frame ? near : 10 + near + Math.abs(f - v.frame) / 100, S, v.set, L, f);
      for (let d = 1; d < S.n; d++) add(20 + near + d, S, v.set, L, (v.frame + d) % S.n);
    }
    if (tab === 'Test' && i === picked) for (let f = 0; f < S.n; f++) if (f === v.frame || v.ask || Object.keys(v.marks).length > 1) add(f === v.frame ? 2 : 5, S, v.set, DOTS, f);
  });
  want.sort((a, b) => a.rank - b.rank);
  // frames further ahead are only worth making while there is room for them
  const room = () => layerBytes + waiting.size * 2.7e6 < BUDGET;
  for (const j of want) {
    if (j.S.worker.busy > 1 || (j.rank >= 20 && !room())) continue;
    j.S.worker.busy++; waiting.add(j.key + '|' + j.f);
    j.S.worker.postMessage({type: 'layer', id: j.id, f: j.f, key: j.key, p: {...j.p}});
  }
}

/* ---- colour ---- */
function hsv(h, s, v) {
  h = ((h % 360) + 360) % 360 / 60;
  const f = n => { const k = (n + h) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
}
const RAMP = {
  orange: [[0, 0, 0], [0.45, 0.09, 0], [0.92, 0.36, 0.03], [1, 0.72, 0.3], [1, 1, 0.9]],
  heat: [[0, 0, 0], [0.32, 0.04, 0.4], [0.82, 0.14, 0.3], [1, 0.55, 0.1], [1, 1, 0.8]],
};
function ramp(r, x) { const t = x * (r.length - 1), i = Math.min(r.length - 2, t | 0), f = t - i; return r[i].map((a, c) => a + (r[i + 1][c] - a) * f); }
function toHsv([r, g, b]) {
  const M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  const h = !d ? 0 : M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, M ? d / M : 0, M];
}
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const BINS = 8192;
function strength(L, S) { // layer value (in steps of 8) -> 0..1
  const t = new Float32Array(BINS), plain = L.src === 'plain';
  const [a, b] = plain ? [S.range[0] * 0.9, S.range[1] * 1.05] : [L.low, Math.max(L.low + 0.5, L.top)];
  for (let i = 0; i < BINS; i++) {
    const v = plain ? i * 8 / PLAIN : i * 8 / UNIT - OFF;
    let x = (v - a) / Math.max(1e-6, b - a) + L.bright;
    x = Math.min(1, Math.max(0, (x - 0.35) * L.contrast + 0.35));
    if (L.contrast !== 1 && x < 0) x = 0;
    if (!plain && L.cut > 0) x *= smooth(L.cut - 0.4, L.cut + 0.4, v);
    t[i] = x ** (1 / L.gamma);
  }
  return t;
}
function colourOf(L, x, hue) {
  let c;
  if (L.map === 'grey') c = [x, x, x];
  else if (L.map === 'rainbow' && L.cut > 0 && !x) c = [0, 0, 0]; // hidden means black
  else if (L.map === 'time') c = hsv(hue, L.sat * (1 - L.fade + L.fade * smooth(0.15, 0.6, x)), x);
  else {
    c = L.map === 'rainbow' ? hsv(240 - L.span * 0.8 * x, 1, Math.min(1, 0.12 + x * 1.3)) : ramp(RAMP[L.map], x);
    const [h, s, v] = toHsv(c); c = hsv(h + L.hue, Math.min(1, s * L.sat) * (1 - L.fade + L.fade * smooth(0.15, 0.6, x)), v);
  }
  return L.invert ? c.map(u => 1 - Math.min(1, u)) : c;
}
const hueAt = (L, S, f) => L.hue + L.span * (S.n > 1 ? f / (S.n - 1) : 0);
const made = new WeakMap(); // look -> its colour table and last picture
const madeFor = L => { let m = made.get(L); if (!m) made.set(L, m = {}); return m; };
function table(v, S, L) { // 16-bit value / 8 -> packed screen colour
  const M = madeFor(L), id = JSON.stringify(L) + (L.map === 'time' ? v.frame : '') + S.range;
  if (M.tid === id) return M.tab;
  const x = strength(L, S), h = hueAt(L, S, v.frame), t = new Uint32Array(BINS);
  for (let i = 0; i < BINS; i++) { const [r, g, b] = colourOf(L, x[i], h); t[i] = 255 << 24 | b * 255 << 16 | g * 255 << 8 | r * 255; }
  M.tid = id; return M.tab = t;
}

/* ---- drawing ---- */
const geo = (v, S, size) => { const s = size / Math.max(S.W, S.H) * v.zoom; return {s, x0: v.cx * S.W - size / 2 / s, y0: v.cy * S.H - size / 2 / s}; };
function draw(v) {
  const S = sets.get(v.set), ui = v.ui;
  v.dirty = false;
  if (!S?.ready) return;
  overlay(v, S);
  const css = ui.pic.clientWidth * (devicePixelRatio || 1), size = css > 640 ? 1024 : 512, all = shown(v);
  const pics = all.map(a => render(v, S, a.look, size));
  // while a layer is still being made, keep the last full picture, or start with the layers that are there
  if (all.length && (pics.every(a => !a) || pics.some(a => !a) && ui.whole)) return;
  if (ui.cv.width !== size) ui.cv.width = ui.cv.height = size;
  const g = ui.g, img = ui.img?.width === size ? ui.img : ui.img = g.createImageData(size, size), out = new Uint32Array(img.data.buffer);
  blend(out, pics, all.map(a => a.own));
  ui.whole = pics.every(Boolean);
  g.putImageData(img, 0, 0);
}
function blend(out, pics, own) { // lay the pictures on each other, bottom first
  const O = new Uint8ClampedArray(out.buffer); let first = true;
  pics.forEach((P, j) => {
    if (!P) return;
    const a = own[j].amt, mode = own[j].mode, D = new Uint8ClampedArray(P.buffer), n = O.length;
    if (first && a === 1) out.set(P);
    else if (first) for (let i = 0; i < n; i += 4) { O[i] = D[i] * a; O[i + 1] = D[i + 1] * a; O[i + 2] = D[i + 2] * a; O[i + 3] = 255; }
    else if (mode === 'cover') for (let i = 0; i < n; i++) O[i] += (D[i] - O[i]) * a;
    else if (mode === 'both') for (let i = 0; i < n; i += 4) for (let c = i; c < i + 3; c++) O[c] = O[c] * (1 - a + a * D[c] / 255);
    else for (let i = 0; i < n; i += 4) for (let c = i; c < i + 3; c++) O[c] = O[c] + D[c] * a * (1 - O[c] / 255);
    first = false;
  });
  if (first) out.fill(255 << 24);
}
function render(v, S, L, size) { // one look as a picture, or null while its frames are not made yet
  const key = `${v.set}|${filterKey(L)}`, list = window_(v, L).map(f => [f, layers.get(key + '|' + f)]).filter(a => a[1]);
  const cur = layers.get(key + '|' + v.frame);
  if (!L.trail && !cur || !list.length) return null;
  const G = v.stars.on && S.stars?.v ? S.stars : null, mem = madeFor(L), tag = [key, size, v.zoom, v.cx, v.cy, list.map(a => a[0]), JSON.stringify(L), S.range, G ? v.stars.amt : ''].join('/');
  if (mem.tag === tag) return mem.out;
  const out = mem.out?.length === size * size ? mem.out : mem.out = new Uint32Array(size * size);
  mem.tag = tag;
  const {s, x0, y0} = geo(v, S, size), useHalf = s < 0.76, W = useHalf ? S.W >> 1 : S.W, H = useHalf ? S.H >> 1 : S.H, q = useHalf ? 0.5 : 1;
  const xs = new Int32Array(size); for (let x = 0; x < size; x++) { const u = Math.floor((x0 + (x + 0.5) / s) * q); xs[x] = u >= 0 && u < W ? u : -1; }
  const black = 255 << 24, dim = !G ? 0 : L.src === 'plain' ? 1 : v.stars.amt, M8 = f => G ? useHalf ? G.half[f] : G.full[f] : null;
  const over = (c, g) => { const a = Math.max(c & 255, c >> 8 & 255, c >> 16 & 255) / 255, k = g * (1 - a) * 255; return black | (c >> 16 & 255) + k << 16 | (c >> 8 & 255) + k << 8 | (c & 255) + k; }; // grey only where there is no colour
  if (L.trail && list.length) {
    const st = strength(L, S), n = list.length, D = list.map(a => useHalf ? a[1].half : a[1].full), K = G && list.map(a => M8(a[0])), none = L.invert ? black | 0xffffff : black;
    const time = L.map === 'time', C = list.map(([f]) => time ? hsv(hueAt(L, S, f), L.sat, 1) : null), one = time ? null : table(v, S, L);
    let low = 0; while (low < BINS && st[low] <= 0.004) low++;
    low *= 8;
    for (let y = 0, o = 0; y < size; y++) {
      const u = Math.floor((y0 + (y + 0.5) / s) * q);
      if (u < 0 || u >= H) { out.fill(black, o, o += size); continue; }
      const p = u * W;
      for (let x = 0; x < size; x++, o++) {
        const i = xs[x]; if (i < 0) { out[o] = black; continue; }
        let g = 0;
        if (K) for (let k = 0; k < n; k++) if (K[k][p + i]) { const t = st[D[k][p + i] >> 3]; if (t > g) g = t; }
        g *= dim;
        if (!time && K) { let m = 0; for (let k = 0; k < n; k++) { const a = K[k][p + i] ? 0 : D[k][p + i]; if (a > m) m = a; }
          if (!L.invert) out[o] = over(m ? one[m >> 3] : black, g); else { const d = m ? st[m >> 3] : 0, w = 255 * (1 - g); out[o] = g > d ? black | w << 16 | w << 8 | w : m ? one[m >> 3] : none; } continue; }
        if (!time) { let m = 0; for (let k = 0; k < n; k++) { const a = D[k][p + i]; if (a > m) m = a; } out[o] = m ? one[m >> 3] : black; continue; }
        let r = 0, gg = 0, b = 0, m = 0; // frames add up, so something that stays put turns white and a mover keeps its colours
        for (let k = 0; k < n; k++) { const a = D[k][p + i]; if (a >= low && a && !(K && K[k][p + i])) { const t = st[a >> 3], c = C[k]; r += t * c[0]; gg += t * c[1]; b += t * c[2]; if (t > m) m = t; } }
        if (L.fade && m < 0.6) { const w = 1 - L.fade + L.fade * smooth(0.15, 0.6, m), l = Math.max(r, gg, b); r = l + (r - l) * w; gg = l + (gg - l) * w; b = l + (b - l) * w; }
        const M = Math.max(r, gg, b); if (M > 1) { r /= M; gg /= M; b /= M; } if (g) { const w = g * (1 - Math.min(1, M)); r += w; gg += w; b += w; }
        if (L.invert) { r = 1 - r; gg = 1 - gg; b = 1 - b; }
        out[o] = black | b * 255 << 16 | gg * 255 << 8 | r * 255;
      }
    }
  } else {
    const D = useHalf ? cur.half : cur.full, t = table(v, S, L), K = M8(v.frame), tg = K && strength(L, S).map(x => { x *= dim; return 255 * (L.invert ? 1 - x : x); });
    for (let y = 0, o = 0; y < size; y++) {
      const u = Math.floor((y0 + (y + 0.5) / s) * q);
      if (u < 0 || u >= H) { out.fill(black, o, o += size); continue; }
      const p = u * W;
      for (let x = 0; x < size; x++, o++) { const i = xs[x], a = i < 0 ? 0 : D[p + i]; if (a && K && K[p + i]) { const w = tg[a >> 3] | 0; out[o] = black | w << 16 | w << 8 | w; } else out[o] = a ? t[a >> 3] : black; }
    }
  }
  return out;
}
function overlay(v, S) {
  const c = v.ui.ov, k = v.save ? v.save / 420 : devicePixelRatio || 1, size = v.save || Math.round(v.ui.pic.clientWidth * k); if (!size) return; // v.save: drawn for a saved picture that is this wide
  if (c.width !== size) c.width = c.height = size;
  const g = c.getContext('2d'); g.clearRect(0, 0, size, size);
  const {s, x0, y0} = geo(v, S, size), at = (x, y) => [(x + 0.5 - x0) * s, (y + 0.5 - y0) * s];
  const ring = ([x, y], r, col, dash = []) => { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.setLineDash(dash.map(d => d * k)); g.lineWidth = 4 * k; g.strokeStyle = '#000a'; g.stroke(); g.lineWidth = 2 * k; g.strokeStyle = col; g.stroke(); };
  if (v.look.disc) { const [x, y] = at(...(S.mid || [S.W / 2 - 0.5, S.H / 2 - 0.5])); g.setLineDash([]); g.beginPath(); g.arc(x, y, v.look.disc * s, 0, 7); g.fillStyle = '#26262b'; g.fill(); }
  seekDraw(v, S, g, at, ring, k, s);
  if (v.ask) ring(at(...v.ask), 11, '#ffd23f');
  if (v.truth && S.truth[v.frame]) ring(at(...S.truth[v.frame]), 13, '#fff');
  else if (v.truth && S.guess?.[v.frame]) ring(at(...S.guess[v.frame]), 13, '#fff', [3, 4]);
  if (v.truth && S.rep?.[v.frame]) { const [x, y] = at(...S.rep[v.frame]), h = 9 * k; for (const [wide, col] of [[4, '#000a'], [2, '#5fd3ff']]) { g.setLineDash([]); g.beginPath(); g.moveTo(x - h, y - h); g.lineTo(x + h, y - h); g.lineTo(x + h, y + h); g.lineTo(x - h, y + h); g.closePath(); g.lineWidth = wide * k; g.strokeStyle = col; g.stroke(); } }
  if (v.save || tab === 'Circle' && v === pickedView()) {
    const big = (c, col, dash = []) => {
      if (!c.p) return ring(at(c.x, c.y), c.r * s / k, col, dash);
      g.beginPath(); c.p.forEach((a, i) => i ? g.lineTo(...at(...a)) : g.moveTo(...at(...a))); if (!c.line) g.closePath();
      g.lineJoin = g.lineCap = 'round'; g.setLineDash([]); if (c.line) { g.lineWidth = 2 * c.line * s; g.strokeStyle = '#ffd23f2e'; g.stroke(); }
      g.setLineDash(dash.map(d => d * k)); g.lineWidth = 4 * k; g.strokeStyle = '#000a'; g.stroke(); g.lineWidth = 2 * k; g.strokeStyle = col; g.stroke(); g.lineCap = 'butt';
    }, o = v.finds.find(u => u.id === v.sel);
    if (v.draft) big(v.draft, '#ffd23f'); else if (o) {
      big(o.c, '#ffd23f', [6, 5]);
      const q = o.path?.[v.frame - o.from];
      if (o.path) { g.setLineDash([3 * k, 5 * k]); g.lineWidth = 1.5 * k; g.strokeStyle = '#8fe3dc99'; g.beginPath(); g.moveTo(...at(...o.path[0])); g.lineTo(...at(...o.path[o.path.length - 1])); g.stroke(); }
      if (o.streak?.f === v.frame) { // a thin box around the streak
        const a = at(...o.streak.a), b = at(...o.streak.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 8 * k, ux = (b[0] - a[0]) / L * e, uy = (b[1] - a[1]) / L * e;
        g.setLineDash([]); g.beginPath(); g.moveTo(a[0] - ux - uy, a[1] - uy + ux); g.lineTo(b[0] + ux - uy, b[1] + uy + ux); g.lineTo(b[0] + ux + uy, b[1] + uy - ux); g.lineTo(a[0] - ux + uy, a[1] - uy - ux); g.closePath(); g.lineWidth = 2 * k; g.strokeStyle = '#8fe3dc'; g.stroke();
      }
      if (q) ring(at(...q), 10, '#8fe3dc', o.seen.includes(v.frame) ? [] : [3, 4]);
    }
    if (v.stroke?.length > 1) { g.setLineDash([]); g.lineWidth = 3 * k; g.strokeStyle = '#ffd23f'; g.beginPath(); v.stroke.forEach((a, i) => i ? g.lineTo(...at(...a)) : g.moveTo(...at(...a))); g.stroke(); }
  }
  const F = fit(v, S), m = v.marks[v.frame];
  if (F && !F.still) { const a = at(...F.at(0)), b = at(...F.at(S.n - 1)); g.setLineDash([3 * k, 5 * k]); g.lineWidth = 1.5 * k; g.strokeStyle = '#8fe3dc99'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  if (m) ring(at(...m), 9, '#8fe3dc'); else if (F) ring(at(...F.at(v.frame)), 9, '#8fe3dc', [3, 4]);
}

/* ---- straight-line test ---- */
function fit(v, S) {
  const k = Object.keys(v.marks).map(Number).filter(f => f < S.n); if (k.length < 2) return null;
  const t = f => (S.times[f] - S.times[0]) / 36e5, mt = k.reduce((a, f) => a + t(f), 0) / k.length;
  const line = c => { const m = k.reduce((a, f) => a + v.marks[f][c], 0) / k.length; let u = 0, w = 0; for (const f of k) { u += (t(f) - mt) * (v.marks[f][c] - m); w += (t(f) - mt) ** 2; } return [m, w ? u / w : 0]; };
  const [mx, vx] = line(0), [my, vy] = line(1), at = f => [mx + vx * (t(f) - mt), my + vy * (t(f) - mt)];
  const off = Math.max(...k.map(f => Math.hypot(at(f)[0] - v.marks[f][0], at(f)[1] - v.marks[f][1]))), speed = Math.hypot(vx, vy);
  return {at, off, speed, n: k.length, still: speed < 1, k, x: mx, y: my, vx, vy, t0: mt};
}
function level(S, key, f, x, y, R) { // strongest value near a spot, in times the noise; null while not made yet
  const l = layers.get(key + f); if (!l) return null;
  let m = 0, seen = false; const n = Math.ceil(R); x = Math.round(x); y = Math.round(y);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < S.W && Y < S.H && i * i + j * j < R * R + 4) { const q = l.full[Y * S.W + X]; if (q) { seen = true; m = Math.max(m, q); } } }
  return seen ? Math.max(0, m / UNIT - OFF) : NaN;
}
function chart(val, v, T = v.test, from = 0) {
  const seen = val.filter(x => x === x && x !== null), top = Math.max(2 * T.limit, ...seen), bars = el('div', {className: 'bars', role: 'img', ariaLabel: 'Strength in each frame'});
  val.forEach((x, f) => { const i = el('i', {title: `Frame ${f + from + 1}: ${x >= 0 && x !== null ? x.toFixed(1) : 'no data'}`, className: (x >= T.limit ? 'hit' : '') + (f + from === v.frame ? ' now' : '')}); i.style.height = (x || 0) / top * 100 + '%'; bars.append(i); });
  const u = el('u'); u.style.bottom = T.limit / top * 100 + '%'; bars.append(u); return bars;
}
function showDot() {
  const v = pickedView(), box = $('dot'); if (!v || !box) return;
  if (!v.ask) { box.replaceChildren(); return; }
  const S = sets.get(v.set), T = v.test, key = `${v.set}|${filterKey(DOTS)}|`, val = [];
  for (let f = 0; f < S.n; f++) val.push(level(S, key, f, v.ask[0], v.ask[1], T.reach));
  if (val.some(x => x === null)) { box.replaceChildren(el('p', {className: 'say', textContent: 'Checking every frame.'})); return; }
  const hit = val.flatMap((x, f) => x >= T.limit ? [f + 1] : []), mid = S.mid || [S.W / 2, S.H / 2];
  const onDisc = S.mid && Math.hypot(v.ask[0] - mid[0], v.ask[1] - mid[1]) < S.disc - 5;
  const say = !hit.length ? 'Nothing here is stronger than your limit.'
    : hit.length > S.n * 0.7 ? `In ${hit.length} of ${S.n} frames at the same spot. It stays put, so it is not a comet.`
    : (hit.length === 1 ? `Only in frame ${hit[0]} at this spot.` : `In frames ${hit.join(', ')} at this spot.`) + (onDisc ? ' It sits on the disc that blocks the Sun, so it is a hit on the camera and not in the sky.' : ' It is either moving or a one-off hit on the camera. Step the frames. If it moves along, mark it on two of them below.');
  box.replaceChildren(el('p', {className: 'say', textContent: say}), chart(val, v));
}
let testTimer; const testSoon = () => { testTimer ??= setTimeout(() => { testTimer = null; if (tab === 'Test') { showTest(); showDot(); } }, 60); };
function showTest() {
  const v = pickedView(), box = $('result'); if (!v || !box) return;
  const S = sets.get(v.set), T = v.test, n = Object.keys(v.marks).length, F = fit(v, S);
  box.replaceChildren();
  if (!F) { box.append(el('p', {textContent: n ? 'One spot marked. Step a few frames on and mark the same thing again.' : 'Mark the same dot on two or more frames. The page then draws its line and measures every frame along it.'})); return; }
  const key = `${v.set}|${filterKey(DOTS)}|`, val = [];
  for (let f = 0; f < S.n; f++) val.push(level(S, key, f, ...F.at(f), T.reach));
  const ready = val.every(x => x !== null), seen = val.filter(x => x === x && x !== null), hits = seen.filter(x => x >= T.limit).length;
  let run = 0, best = 0; for (const x of val) { run = x >= T.limit ? run + 1 : 0; best = Math.max(best, run); }
  const sp = F.speed.toFixed(0), C = cam(S);
  const verdict = !ready ? 'Measuring every frame.' : F.still ? 'This stays put. It is part of the camera or the Sun, not a comet.'
    : C.starAt && F.speed < T.star ? `It moves ${sp} pixels an hour. Background stars drift at about ${C.starAt} here, so this is probably a star.`
    : best >= T.need ? `It moves ${sp} pixels an hour and shows in ${hits} of ${seen.length} frames, ${best} in a row. That is how a comet behaves.`
    : `It shows in only ${best} frame${best === 1 ? '' : 's'} in a row. Your test asks for ${T.need}. NASA wants at least 5.`;
  box.append(el('p', {className: 'say', textContent: verdict}));
  box.append(chart(val, v), el('p', {textContent: `Strength in each frame, first to last. Above the dashed line is over ${T.limit} times the noise. Your marks sit within ${F.off.toFixed(1)} pixels of a straight line.${S.timed === false ? ' These files carry no times, so 12 minutes between frames is assumed.' : ''}`}));
  if (!F.still) box.append(...addBox(v, S, F));
}

/* ---- add all the photos together along the marked line. The sums are in worker.js, the words are here ---- */
let adding = null, addNo = 0;
const h3 = t => el('h3', {textContent: t}), p = t => el('p', {textContent: t});
const addKey = v => v.set + JSON.stringify(v.marks);
function addAll(v, S, F) {
  adding = {v, tag: ++addNo, key: addKey(v), done: 0};
  S.worker.postMessage({type: 'addup', id: v.set, tag: adding.tag, times: S.times, mid: S.mid, disc: S.disc, marked: F.k, line: {x: F.x, y: F.y, vx: F.vx, vy: F.vy, t0: F.t0}}); showTest();
}
function addBox(v, S, F) {
  const ready = S.have.filter(Boolean).length >= S.n, busy = adding && adding.key === addKey(v), got = v.added?.key === addKey(v) ? v.added : null, o = [h3('Add all photos together')];
  if (!got || busy) o.push(p('Slides every photo along your line and adds them up. A faint thing that really moves this way gets brighter. Random specks do not.'),
    el('button', {type: 'button', className: 'main', id: 'addup', textContent: !ready ? 'Photos still loading' : busy ? `Adding photo ${Math.min(S.n, adding.done + 1)} of ${S.n}` : adding ? 'Busy with another line' : 'Add all photos together', disabled: !ready || !!adding, onclick: () => addAll(v, S, F)}));
  else if (got.bad) o.push(p('That did not work: ' + got.bad + '.'));
  else o.push(...addSay(v, S, F, got.r));
  return [el('div', {id: 'added'}, ...o)];
}
/* the same sums along the path the AI gave, bends and all */
function showAi() {
  const v = pickedView(), box = $('aiadd'), S = v && sets.get(v.set); if (!box || !S?.ai) return;
  const got = v.aiAdded, busy = adding?.v === v && adding.ai, ready = S.have.filter(Boolean).length >= S.n, o = [h3('Add all photos together')];
  if (!got) o.push(p('The dot is too faint to see in most single photos. This slides every photo along its path and adds them up.'),
    el('button', {type: 'button', className: 'main', id: 'aigo', textContent: !ready ? 'Photos still loading' : busy ? `Adding photo ${Math.min(S.n, adding.done + 1)} of ${S.n}` : adding ? 'Busy with another line' : 'Add all photos together', disabled: !ready || !!adding, onclick: () => { adding = {v, ai: true, tag: ++addNo, key: 'ai', done: 0}; S.worker.postMessage({type: 'addup', id: v.set, tag: adding.tag, times: S.times, mid: S.mid, disc: S.disc, marked: [], path: S.truth, line: {x: 0, y: 0, vx: 0, vy: 0, t0: 0}}); showAi(); }}));
  else if (got.bad) o.push(p('That did not work: ' + got.bad + '.'));
  else { const a = got.r.all, luck = a.lines < 60 ? 'There is too little clear sky here to compare with chance.' : a.beat ? `${a.beat} of ${a.lines} nearby paths did as well or better.` : `None of ${a.lines} nearby paths did as well.`;
    o.push(el('p', {className: 'say', textContent: `${photos(a.c)} add up to ${times(a.s)}. ${luck}`}),
      el('div', {className: 'shots'}, ...[[got.r.pics.all, 'The dot’s path'], [got.r.pics.near, 'An ordinary path nearby']].filter(q => q[0]).map(([d, t]) => el('figure', {}, shotOf(d, got.r.w, t), el('figcaption', {textContent: t})))),
      p('The AI picked this path because it adds up bright. So this only repeats what the AI saw. It is not extra proof, and it does not show what the dot is.')); }
  box.replaceChildren(el('div', {id: 'added'}, ...o));
}
const times = x => x.toFixed(1) + ' times the noise', photos = n => n === 1 ? '1 photo' : n + ' photos';
function addVerdict(b) { // from the photos not marked. The limits were set on 28 known comets, then tried once on 60 others: yes on 82 of 120 marked lines, on 0 of 120 random lines and wrongly on 1 of 109 lines through chance dots
  if (!b || b.c < 3) return 'few'; if (b.lines < 60) return 'edge';
  return b.beat === 0 && b.z >= 5 ? 'light' : b.beat <= 0.03 * b.lines ? 'maybe' : 'chance';
}
function addSay(v, S, F, r) {
  const b = r.blind, a = r.all, kind = addVerdict(b), C = cam(S), o = [], say = t => o.push(el('p', {className: 'say', textContent: t}));
  const luck = b && (b.beat ? `${b.beat} of ${b.lines} nearby lines did as well or better` : `none of ${b.lines} nearby lines did as well`), sum = b && `The ${photos(b.c)} you did not mark add up to ${times(b.s)} on your line, and ${luck}.`;
  say(kind === 'few' ? 'Too few photos left to test with.' : kind === 'edge' ? 'Too little clear sky here to compare with chance.' : kind === 'light' ? 'Yes, light moves along this line.' : kind === 'maybe' ? "Can't tell. It is a bit stronger than chance." : 'Nothing here beyond chance.');
  if (kind === 'few') o.push(p('The test needs at least 3 photos on the line without a mark. Clear the marks, mark only two or three photos, and add again.'));
  else if (kind === 'edge') o.push(p('The line runs too close to the edge of the picture or to the Sun disc.'));
  else o.push(p(sum));
  const shots = [[r.pics.all, 'All ' + photos(a.c)], [r.pics.blind, 'Only the ones you did not mark'], [r.pics.near, 'An ordinary line nearby']].filter(q => q[0]);
  o.push(el('div', {className: 'shots'}, ...shots.map(([d, t]) => el('figure', {}, shotOf(d, r.w, t), el('figcaption', {textContent: t})))));
  o.push(p('Your line is in the middle of the ring. All pictures use the same brightness scale.'));
  if (a.s === a.s) o.push(p(`With your marked photos in, it is ${times(a.s)}. Don't trust that one: you marked bright dots, so it comes out high even for random specks.`));
  if (kind !== 'chance') {
    const M = S.mid || [S.W / 2, S.H / 2], h = (S.times[S.n - 1] - S.times[0]) / 72e5, [x, y] = F.at(S.n >> 1), out = ((x - M[0]) * F.vx + (y - M[1]) * F.vy) / (Math.hypot(x - M[0], y - M[1]) * F.speed || 1);
    if (C.starAt && F.speed < v.test.star) o.push(el('p', {className: 'warn', textContent: `Careful: it moves ${F.speed.toFixed(0)} pixels an hour, and background stars drift about ${C.starAt} here. A star or planet adds up just as well, so this is no sign of a comet.`}));
    else if (S.mid && out > 0.9) o.push(el('p', {className: 'warn', textContent: 'Careful: it runs straight out from the Sun, like gas does. Gas adds up too.'}));
    if (!C.starAt) o.push(el('p', {className: 'warn', textContent: 'Careful: the page does not know how fast stars drift in these pictures, so it can\'t rule out a star.'}));
  }
  const d = S.finder ? [] : S.truth.flatMap((q, f) => q ? [Math.hypot(q[0] - F.at(f)[0], q[1] - F.at(f)[1])] : []).sort((q, w) => q - w);
  if (d.length && d[d.length >> 1] < 8) o.push(p('This line follows the comet that is already recorded for this set.'));
  o.push(p(kind === 'light' ? 'It shows that something moves this way. It does not show what it is. A star, planet, gas or a comet can all do this, so check the other camera and the lists. In our test about 1 in 100 lines through chance dots also got a yes.' : 'This does not prove the spot is empty. A faint comet, or marks a few pixels off, can look the same. ' + MISSED));
  if (S.ai) o.push(p('An AI picked this dot because its path adds up bright. If your line follows it, a yes only repeats what the AI saw.'));
  if (S.timed === false) o.push(p('These files carry no times. If photos were not taken evenly, the add-up smears.'));
  return o;
}
const MISSED = 'In a test on 60 known comets it missed about 1 in 3. Zoom in before you mark, so a brighter speck close by can\'t grab the mark.';
function shotOf(d, w, t) { // black at 2 below the noise, white at 8 above it, the same for every picture
  const c = el('canvas', {width: w, height: w, role: 'img', ariaLabel: t}), g = c.getContext('2d'), im = g.createImageData(w, w);
  for (let i = 0; i < d.length; i++) { const q = d[i] === d[i] ? Math.max(0, Math.min(255, (d[i] + 2) * 25.5)) : 0; im.data[4 * i] = im.data[4 * i + 1] = im.data[4 * i + 2] = q; im.data[4 * i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}

/* ---- find possible comets: one tap searches the whole picture through all its photos. The search is in hunt.js, inside the worker ---- */
const SEEK = { // measured on sets the search was not set up on, same picture files as here. The numbers come from the locked test of Dec 29, 2026
  soho: 'Tested on 434 known SOHO comets, with the same picture files as here. It circled 221, about half: 189 of 286 easy ones, but only 24 of 124 hard ones. A false circle showed up in 8 of the 434 sets. More photos help: with 6 to 9 photos it found 42 of 145.', ccor1: 'Tested on 25 comets others reported, in the same kind of picture. It circled 10. No false circle in 50 pictures. Most comets are faint in this camera, so it misses more than half.', ccor2: 'Tested on 33 comets others reported, in the same kind of picture. It circled 24. In 5 of 66 pictures it circled something that fits no report.',
  cor2: 'Not measured on STEREO. It uses limits set on other cameras, so take a circle here as a hint only.', other: 'Not measured on your own pictures. It uses limits set on SOHO and takes the middle of the picture as the Sun, so take a circle as a hint only.'};
const SEEKMIN = 6; let seekNo = 0;
// comets others reported that show in a set about something else: photo (from 0), x, y
const SEEK_REPORTED = {'ai-oct15-ccor2': [9, 269, 37]};
const seekRate = S => S.own ? SEEK.other : S.cam === 'ccor1' && S.W !== 640 || S.cam === 'ccor2' && S.W > 700 ? 'Not measured on pictures of this size. It uses the limits set on smaller cuts from the same camera, so take a circle as a hint only.' : SEEK[S.cam === 'cor2b' ? 'cor2' : S.cam || 'soho'];
const seekCam = S => S.own ? 'soho' : S.cam === 'cor2b' ? 'cor2' : S.cam || 'soho', seekBusy = () => [...sets.values()].find(S => S.seek?.tag && !S.seek.done);
async function seekGo(v) {
  let S = sets.get(v.set); if (S.cut) { await swapFar(v); v = pickedView(); S = sets.get(v.set); } // a close-up is too small to tell a comet from the noise around it
  tab = 'Find'; v.playing = false; playIcon(); tools(); if (!S.seek || S.seek.stopped || S.seek.bad) seekStart(v.set);
}
function seekStart(id) { const S = sets.get(id); S.seek = S.n < SEEKMIN ? {done: true, few: true} : {wait: true}; if (!S.started) load(id); seekShow(); seekNext(); }
function seekNext() { // one at a time, once all photos of the set are in
  if (seekBusy()) return;
  for (const [id, S] of sets) if (S.seek?.wait && S.n && [...Array(S.n).keys()].every(f => S.have[f])) {
    S.seek = {tag: ++seekNo, what: 'clean', part: 0, at: performance.now()};
    S.worker.postMessage({type: 'seek', id, tag: S.seek.tag, cam: seekCam(S), scale: S.own ? S.W / 1024 : 1, times: S.times, mid: S.mid, disc: S.disc}); seekShow(); return; }
}
function sought(m) {
  const S = sets.get(m.id); if (S?.seek?.tag !== m.tag) { seekNext(); return; }
  if (m.stopped || m.bad) S.seek = {done: true, stopped: m.stopped, bad: !m.stopped && m.bad};
  else { S.seek = {done: true, show: true, sel: 0, cut: m.cut, top: m.top, secs: (performance.now() - S.seek.at) / 1000, o: m.o};
    for (const g of m.o) { const on = S.truth.flatMap((q, f) => q && f >= g.from && f < g.to ? [Math.hypot(...seekAt(S, g, f).map((a, i) => a - q[i]))] : []).sort((a, b) => a - b); g.rec = on.length > 1 && on[on.length >> 1] < 20;
      const k = SEEK_REPORTED[m.id]; g.rep = !!k && Math.hypot(...seekAt(S, g, k[0]).map((a, i) => a - k[1 + i])) < 20; }
    const v = pickedView(); if (v?.set === m.id && m.o.length && tab === 'Find') seekPick(v, 0, true); }
  for (const v of views) if (v.set === m.id) v.dirty = true; seekShow(); seekNext();
}
const seekMin = (S, f) => (S.times[f] - S.times[0]) / 6e4, seekAt = (S, g, f) => { const d = (seekMin(S, f) - g.t0) / 60; return [g.x + g.vx * d, g.y + g.vy * d]; };
const seekMid = (S, g) => { let b = g.from; for (let f = g.from; f < g.to; f++) if (Math.abs(seekMin(S, f) - g.t0) < Math.abs(seekMin(S, b) - g.t0)) b = f; return b; };
function seekPick(v, i, stay) { // go to the photo in the middle of its path. stay: leave the zoom alone
  const S = sets.get(v.set), g = S.seek.o[i]; S.seek.sel = i; S.seek.show = true; v.playing = false; setFrame(v, seekMid(S, g)); playIcon();
  if (!stay) { const [x, y] = seekAt(S, g, v.frame); v.zoomAt(1); v.zoomAt(4); v.cx = x / S.W; v.cy = y / S.H; v.zoomAt(4); } v.dirty = true; pump(); seekShow();
}
function seekAdd(v, i) { // the same adding up as for a marked line, along this path
  const S = sets.get(v.set), g = S.seek.o[i], all = [...Array(S.n).keys()]; if (adding) return; adding = {v, g, tag: ++addNo, key: 'seek', done: 0};
  S.worker.postMessage({type: 'addup', id: v.set, tag: adding.tag, times: S.times, mid: S.mid || [S.W / 2 - 0.5, S.H / 2 - 0.5], disc: S.disc || 0, marked: [], path: all.map(f => f >= g.from && f < g.to ? seekAt(S, g, f) : [-999, -999]), line: {x: 0, y: 0, vx: 0, vy: 0, t0: 0}}); seekShow();
}
function seekDraw(v, S, g, at, ring, k, s) {
  const q = S.seek; if (!q?.show || !q.o) return;
  q.o.forEach((c, i) => { const inn = v.frame >= c.from && v.frame < c.to, col = i === q.sel ? '#ff9d5c' : '#ffc79e', p = at(...seekAt(S, c, v.frame));
    if (i === q.sel) { g.setLineDash([3 * k, 5 * k]); g.lineWidth = 1.5 * k; g.strokeStyle = '#ff9d5c99'; g.beginPath(); g.moveTo(...at(...seekAt(S, c, c.from))); g.lineTo(...at(...seekAt(S, c, c.to - 1))); g.stroke(); }
    ring(p, 15, col, inn ? [] : [3, 5]); g.setLineDash([]); g.font = `600 ${15 * k}px Archivo,system-ui,sans-serif`; g.lineWidth = 4 * k; g.strokeStyle = '#000c'; g.fillStyle = col; const x = p[0] + 17 * k, y = p[1] - 11 * k; g.strokeText(i + 1, x, y); g.fillText(i + 1, x, y); });
}
const seekWhen = (S, f) => S.timed === false ? `photo ${f + 1}` : stamp(S, f) + ' UTC';
function seekShow() {
  const v = pickedView(), box = $('seek'), S = v && sets.get(v.set); if (!box || !S) return;
  const q = S.seek, act = (t, fn, o = {}) => el('button', {type: 'button', textContent: t, onclick: fn, ...o}), row = (...k) => el('div', {className: 'chips'}, ...k), say = (t, c = 'say') => el('p', {textContent: t, className: c}), li = a => el('ul', {}, ...a.map(t => el('li', {textContent: t}))), out = [], again = () => seekStart(v.set);
  const have = S.have.filter(Boolean).length, many = `Searches the whole picture through all ${S.n} photos of this set. One photo alone can't show a faint comet, because it looks like any other speck. Moving is what gives it away.`;
  if (!q) out.push(h3('Find possible comets'), p(many), act('Find possible comets', () => seekGo(v), {className: 'main'}));
  else if (q.few) out.push(say('Too few photos.', 'big'), p(`This set has ${S.n} photo${S.n === 1 ? '' : 's'}. The search needs at least ${SEEKMIN}, because a comet shows by moving from photo to photo. Pick a set with more photos.`));
  else if (q.wait) { const other = seekBusy(); out.push(say(have < S.n ? `Loading photos, ${have} of ${S.n}` : other ? `Waiting for ${other.name} to finish` : 'Starting', 'big'), el('progress', {max: S.n, value: have}), row(act('Cancel', () => { S.seek = null; seekShow(); }))); }
  else if (!q.done) { const x = {clean: ['Cleaning the photos', 0, 0.35], stars: ['Taking the stars out', 0.35, 0.2], add: ['Trying every straight path', 0.55, 0.45]}[q.what], bar = el('progress', {max: 1, value: x[1] + x[2] * q.part, ariaLabel: 'Progress'});
    const old = $('seekbar'); if (old && +old.dataset.tag === q.tag) { old.querySelector('.big').textContent = q.stop ? 'Stopping' : x[0]; old.querySelector('progress').value = bar.value; return; }
    const hold = el('div', {id: 'seekbar'}, say(x[0], 'big'), bar, p(`Using all ${S.n} photos of this set. It all runs on this device.`), row(act('Cancel', () => { q.stop = true; S.worker.postMessage({type: 'unseek', tag: q.tag}); seekShow(); }))); hold.dataset.tag = q.tag; out.push(hold); }
  else if (q.stopped) out.push(say('Cancelled.', 'big'), act('Find possible comets', again, {className: 'main'}));
  else if (q.bad) out.push(say('The search could not run.', 'big'), p(q.bad === 'old' ? 'This browser is too old for it. Update the browser, or try Chrome 91 or newer.' : 'It stopped with: ' + q.bad), act('Try again', again));
  else {
    const n = q.o.length, news = q.o.filter(g => !g.rec && !g.rep).length;
    out.push(say(n ? `${n} possible${n > 1 ? ' ones' : ''}. Circled in orange.` : 'Nothing stands out.', 'big'), p(`Searched ${S.n} photos from ${S.camera || S.name}, ${seekWhen(S, 0)} to ${seekWhen(S, S.n - 1)}, in ${q.secs < 1.5 ? 'a second' : Math.round(q.secs) + ' seconds'}.`));
    if (!n) out.push(p(`The strongest path scored ${q.top.toFixed(1)}. It needs ${q.cut} to get a circle. This does not mean there is no comet. Most faint ones are missed.`));
    if (n) { const show = el('input', {type: 'checkbox', checked: q.show, onchange: () => { q.show = show.checked; for (const o of views) if (o.set === v.set) o.dirty = true; }}); out.push(el('label', {className: 'tick'}, show, 'Show the circles'), row(act('Back', () => stepOne(-1)), act('Next', () => stepOne(1)), ...(v.zoom > 1 ? [act('Whole picture', () => { v.zoomAt(1); seekShow(); })] : []))); }
    q.o.forEach((g, i) => { const f = seekMid(S, g), a = seekAt(S, g, f), lit = g.own.filter(x => x !== null && x > 1).length, seen = g.own.filter(x => x !== null).length, mine = adding?.g === g;
      out.push(el('div', {className: 'one'}, el('b', {textContent: `${i + 1}. ${g.rec ? S.finder ? 'Matches the marked track' : 'Matches the comet on record for this set' : g.rep ? 'A comet others already reported' : 'Possible, unexplained'}`}),
        p(`At ${seekWhen(S, f)} (photo ${f + 1}) it is at x ${Math.round(a[0])}, y ${Math.round(a[1])}. It goes ${g.speed.toFixed(0)} pixels ${S.timed === false ? 'every 5 photos' : 'an hour'}, ${way(g.vx, g.vy)}. Some light in ${lit} of ${seen} photos. Score ${g.z.toFixed(1)}, needs ${q.cut}.`),
        ...(g.added?.bad ? [p('Adding up did not work: ' + g.added.bad + '.')] : g.added ? [el('div', {className: 'shots'}, ...[[g.added.r.pics.all, 'All photos added along its path'], [g.added.r.pics.near, 'An ordinary path nearby']].filter(z => z[0]).map(([d, t]) => el('figure', {}, shotOf(d, g.added.r.w, t), el('figcaption', {textContent: t})))), p('The search picked this path because it adds up bright, so this shows what it saw. It is not extra proof.')] : []),
        row(act('Show it', () => seekPick(v, i)), ...(g.added ? [] : [act(mine ? `Adding photo ${Math.min(S.n, adding.done + 1)} of ${S.n}` : 'Add its photos together', () => seekAdd(v, i), {disabled: !!adding})])))); });
    if (n) out.push(p(news ? 'A circle is a possible, not a comet. Some are chance, camera faults or comets others already reported.' : q.o.some(g => g.rep) ? 'Already marked here or already reported, so not a new one.' : S.finder ? 'Already marked here, so not a new one.' : 'Already on record, so not a new one.'));
  }
  if (q?.done && !q.few || !q) out.push(h3('How often it is right'), p(seekRate(S)),
    h3('What it checks'), li(['It moves in a straight line at a comet’s speed.', seekCam(S) === 'soho' ? 'It moves faster than the background stars.' : 'Background stars are taken out first, and slow movers are dropped.', 'It is not fixed to the camera, and not a flash in one photo.', 'It stands out from the noise around it.']),
    h3('What it can’t check'), li(['If a second camera saw it too.', 'If someone already reported it, or it is a known asteroid or planet.', 'If it is a reflection inside the camera.', 'Things going straight away from the Sun. It skips those, because solar wind does the same, so a comet doing that is missed.']),
    p('Once the photos are loaded it works without internet, until you close or reload the page.'));
  box.replaceChildren(...out);
}

/* ---- circle something and test it ---- */
let findMsg = '';
const WAY = ['right', 'down and right', 'down', 'down and left', 'left', 'up and left', 'up', 'up and right'];
const way = (x, y) => WAY[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8];
const names = a => { const o = []; for (const f of a) { const u = o[o.length - 1]; if (u && u[1] === f) u[1] = f + 1; else o.push([f + 1, f + 1]); } return o.map(([a, b]) => a === b ? a : `${a} to ${b}`).join(', '); };
const LIT = o => ['comet', 'maybe', 'both', 'gas'].includes(o.kind);
const LABEL = {known: 'Known comet, found', track: 'Matches the marked track', comet: 'Moves like a comet', maybe: "Can't tell", both: 'Two things, draw tighter', streak: 'Streak in one frame', star: 'Looks like a star', slow: 'Slow mover', still: 'Stays put', gas: 'Moves like gas from the Sun', hit: 'Looks like a camera hit', disc: 'On the Sun disc', none: 'Nothing found'};
// The outline as he drew it. Ends far apart mean it was drawn as a line along something, not around it.
function outline(a, S, s) {
  const u = unit(S), p = [], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let len = 0;
  a = a.map(q => [Math.min(S.W - 1, Math.max(0, q[0])), Math.min(S.H - 1, Math.max(0, q[1]))]);
  a.forEach((q, i) => { if (i) len += far(q, a[i - 1]); });
  const step = Math.max(1, len / 90); for (const q of a) if (!p.length || far(q, p[p.length - 1]) >= step) p.push(q);
  const xs = a.map(q => q[0]), ys = a.map(q => q[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2, r = Math.max(...a.map(q => far(q, [x, y])));
  if (r < 8 * u || p.length < 3 && r < 12 * u) return {x, y, r: Math.max(8, r)};
  return {x, y, r, p: p.map(q => q.map(v => +v.toFixed(1))), ...(far(a[0], a[a.length - 1]) > 0.6 * len ? {line: Math.min(20 * u, Math.max(10 * u, 12 / s))} : {})};
}
const edge = (c, x, y) => { let d = 1e9; for (let i = c.line ? 1 : 0; i < c.p.length; i++) { const [ax, ay] = c.p[i ? i - 1 : c.p.length - 1], [bx, by] = c.p[i], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy + 1e-9))); d = Math.min(d, Math.hypot(ax + t * ux - x, ay + t * uy - y)); } return d; };
function within(c, x, y, pad) {
  if (!c.p) return Math.hypot(x - c.x, y - c.y) <= c.r + pad;
  if (edge(c, x, y) <= pad + (c.line || 0)) return true; if (c.line) return false;
  let o = false; for (let i = 0, j = c.p.length - 1; i < c.p.length; j = i++) { const a = c.p[i], b = c.p[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; }
  return o;
}
const evenR = c => !c.p ? c.r : c.line ? Math.sqrt(c.p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - c.p[i - 1][0], q[1] - c.p[i - 1][1]) : 0, 0) * 2 * c.line / Math.PI + c.line ** 2) : Math.sqrt(Math.abs(c.p.reduce((a, q, i) => { const u = c.p[(i + 1) % c.p.length]; return a + q[0] * u[1] - u[0] * q[1]; }, 0)) / 2 / Math.PI);
function submit() {
  const v = pickedView(), S = v && sets.get(v.set), d = v?.draft; if (!d || testing) return;
  if (S.n < 5) { findMsg = `This set has ${S.n} frames. The test needs at least 5.`; showFind(); return; }
  if ([...Array(S.n).keys()].some(f => !S.have[f])) return;
  const {x, y, r, p, line} = d, c = {x, y, r, ...(p ? {p} : {}), ...(line ? {line} : {})}, f = d.trail ? null : d.frame;
  if (evenR(c) > Math.min(230 * unit(S), 0.225 * Math.max(S.W, S.H))) { findMsg = 'That shape covers a big part of the picture, so the test would pick up everything in it. Draw closer around what you mean.'; showFind(); return; }
  testing = {tag: nextId++, view: v.id, d: {...d}, c, done: 0, total: 0}; findMsg = '';
  S.worker.postMessage({type: 'judge', id: v.set, tag: testing.tag, c, f, at: d.frame, times: S.times, mid: S.mid, disc: S.disc, unit: S.cam ? cam(S).unit : undefined, star: cam(S).star, fast: S.own ? undefined : cam(S).fast}); showFind();
}
function judged(m) {
  const q = testing; if (q?.tag !== m.tag) return;
  testing = null; const v = views.find(u => u.id === q.view), S = sets.get(m.id); if (!v) return;
  const {kind, hits, need} = m.v, p = ['comet', 'maybe', 'both'].includes(kind) ? m.r.fast : kind === 'gas' ? m.r.gas : ['star', 'slow', 'still'].includes(kind) ? m.r.slow : null, d = q.d;
  const o = {id: m.tag, c: {...q.c, x: Math.round(d.x), y: Math.round(d.y), r: Math.round(d.r), wide: evenR(q.c) > 50 * unit(S)}, frame: d.frame, trail: d.trail, streak: m.r.streak && {a: m.r.streak.a, b: m.r.streak.b, L: Math.round(m.r.streak.L), f: m.r.streak.f}, kind, need, hits, from: m.from, count: m.count};
  if (p) Object.assign(o, {path: p.path.map(a => a.map(x => +x.toFixed(1))), own: p.own.map(x => x === null ? null : +x.toFixed(2)), high: +p.high.toFixed(2), speed: p.speed, vx: p.vx, vy: p.vy, sum: p.sum, score: p.score, seen: p.own.flatMap((x, i) => x !== null && x > p.high ? [i + m.from] : [])});
  // is it the recorded comet?
  const rec = S.truth.flatMap((t, f) => t && f >= m.from && f < m.from + m.count ? [[t, f]] : []), near = p ? rec.filter(([t, f]) => Math.hypot(t[0] - o.path[f - m.from][0], t[1] - o.path[f - m.from][1]) < 12).length : 0;
  const inside = rec.filter(([t, f]) => (d.trail || f === d.frame) && within(q.c, t[0], t[1], 4)).length;
  o.known = (kind === 'comet' || kind === 'both') && rec.length && near >= rec.length / 2 ? 'hit' : rec.length && inside ? 'inside' : kind === 'comet' && rec.length ? 'other' : '';
  change(); v.finds.push(o); v.sel = o.id; v.draft = null; v.dirty = true; keep();
  if (tab === 'Circle' && v === pickedView()) panel();
}
function words(o, S) { // the headline, then what was seen
  const n = o.count, some = o.seen && `${o.seen.length} of ${n} frames`, big = o.c.wide ?? o.c.r > 50 * unit(S), tight = big ? ' Your shape is wide, so the test may have picked something else in it. Draw tighter around the one you mean.' : '';
  const moves = o.path && `${o.speed.toFixed(0)} pixels an hour, ${way(o.vx, o.vy)}`;
  const say = {
    comet: `This moves like a comet. It shows in ${some}, going ${moves}.`,
    maybe: `Can't tell. Something faint may be going ${moves}, in ${some}, but noise can look like this too.`,
    both: `Two things cross your shape. The stronger one drifts slowly, like a star. The other may be going ${moves}, in ${some}. That one is drawn, so step along it and draw tighter around it.`,
    star: `This looks like a star. It drifts ${moves}. ${cam(S).starAt ? `Background stars drift about ${cam(S).starAt} here.` : ''}${tight}`,
    slow: `This moves slowly, ${moves}. ${cam(S).comets ? `Comets here usually do ${cam(S).comets}. ` : ''}It may be a star, a planet or a slow part of the Sun's glow.${tight}`,
    still: `This stays put. It is part of the camera or the Sun's glow, not a comet.${tight}`,
    gas: `This moves straight out from the Sun, ${moves}. Gas leaving the Sun does that, so it is not counted as a comet.`,
    hit: o.hits && `This looks like a camera hit. It is bright in frame ${o.hits.map(f => f + 1).join(' and ')} only, and nothing carries on from it.`,
    streak: o.streak && `This is a streak, a thin line of light ${o.streak.L} pixels long, and it is in frame ${o.streak.f + 1} only. A comet would show again in the next frames, a little further along. A streak like this is most likely a particle hitting the camera, or a bit of dust or a satellite passing while the picture was taken.`,
    disc: 'This sits on the disc that blocks the Sun. Nothing in the sky shows there, so a dot here is a hit on the camera.',
    none: "Nothing here beats the noise. No dot in your shape carries on from frame to frame. Things that never move are taken out before the test, so they count as nothing too.",
  }[o.kind];
  const extra = [];
  if (o.known === 'hit') extra.push(S.finder ? 'It matches the marked track.' : 'You found it! It matches the comet on record for this set.');
  if (o.known === 'inside') extra.push((S.finder ? 'The marked track does pass' : 'The comet on record does pass') + ' through your shape, but the test ' + (o.kind === 'streak' ? 'picked the streak instead. Draw tighter around the dot to test it.' : 'could not confirm it. Good eye.'));
  if (o.known === 'other') extra.push((S.finder ? 'It is not the marked track.' : 'It is not the comet on record for this set.') + ' The test is sometimes fooled, so step through the frames and check by eye.');
  if (o.kind === 'comet' && !o.known) extra.push('That does not prove it is one. Step through the frames and check by eye.');
  if (['none', 'hit', 'maybe', 'star', 'slow'].includes(o.kind) && o.known !== 'inside') extra.push(missOf(S) + ' If you see it move along with your own eyes, keep it on your list.');
  if (o.streak && o.kind !== 'streak') extra.push(`There is also a streak in your shape, in frame ${o.streak.f + 1} only. That is most likely a particle hitting the camera, or dust or a satellite passing.`);
  if (o.cut) extra.push('Your circle was very wide, so the test looked at what passes near its middle.');
  if (n < S.n) extra.push(`Frames ${o.from + 1} to ${o.from + n} were tested, the ones around where you were.`);
  if (S.timed === false) extra.push('These files carry no times, so 12 minutes between frames is assumed. Speeds are a guess.');
  if (['ccor2', 'cor2', 'cor2b'].includes(S.cam)) extra.push('The limits were set on other cameras. On this camera, trust them less.');
  if (S.own || S.cam === 'other') extra.push('The limits were set on SOHO C2 pictures. On other cameras, trust them less.');
  return {say, extra};
}
/* ---- send what you marked ---- */
const places = {}, PLACES = {where: 'where.json', known: 'known-files.json'}; let placing = null;
const needs = () => { const o = views.filter(hasWork).map(v => v.set); return Object.keys(PLACES).filter(k => !places[k] && o.some(id => id.startsWith('kc-') === (k === 'known') && !id.startsWith('own') && !id.startsWith('day-'))); };
const hasWork = v => !!sets.get(v.set)?.times && (v.finds.length > 0 || Object.keys(v.marks).length > 0);
function loadPlaces() { // the lists that say where each picture was cut from, fetched only once something is marked
  const want = needs(); if (!want.length || placing) return placing;
  return placing = Promise.all(want.map(k => fetch(PLACES[k] + '?v=20261227d').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { places[k] = d; }))).catch(e => console.warn('places', e)).then(() => { placing = null; fillSend(); });
}
function trackText() {
  return ['Marked in Comet tool, joshfry.art/comets', ...views.filter(hasWork).map(v => { const S = sets.get(v.set);
    return CometTrack.text(v.set, S, {marks: v.marks, line: fit(v, S), shapes: v.finds.map(o => ({...o, says: LABEL[o.known === 'hit' ? (S.finder ? 'track' : 'known') : o.kind].toLowerCase() + (o.path ? `, ${o.speed.toFixed(0)} shown pixels an hour ${way(o.vx, o.vy)}` : '')}))}, places); })].join('\n\n');
}
function fillSend() { const b = $('sendtext'); if (b && document.activeElement !== b) b.value = trackText(); }
function sendBox() {
  if (!views.some(hasWork)) return [];
  const box = el('textarea', {id: 'sendtext', readOnly: true, rows: 7, value: trackText(), ariaLabel: 'What will be sent'}), note = el('p', {role: 'status'}), say = t => { note.textContent = t; };
  const copy = async lead => { try { await navigator.clipboard.writeText(box.value); say(lead + 'Copied. Paste it where you want it.'); } catch { box.focus(); box.select(); say(lead + 'Copy is blocked here. The text is selected, so copy it from there.'); } };
  const send = async () => {
    const o = {title: 'Comet track', text: box.value};
    if (!navigator.share || navigator.canShare && !navigator.canShare(o)) return copy('No share list here. ');
    try { await navigator.share(o); say('Passed to the app you picked. Finish sending it there.'); }
    catch (e) { if (e?.name === 'AbortError') say('Nothing was sent.'); else await copy('The share list did not open. '); }
  };
  loadPlaces();
  return [el('h3', {textContent: 'Send what you marked'}), el('p', {textContent: 'This opens your device’s own share list and you pick who gets it. The page sends nothing by itself, and nothing reaches this website or its owner unless you send it to them.'}),
    el('div', {className: 'chips'}, el('button', {textContent: 'Send my track', id: 'sendit', className: 'main', onclick: send}), el('button', {textContent: 'Copy it', onclick: () => copy('')})), note,
    el('p', {textContent: 'It holds the photo set, the times and the exact places below. Nothing about you' + (views.some(v => hasWork(v) && sets.get(v.set).own) ? ', but it does name your picture files.' : '.')}), box];
}
function readNotes() { try { return JSON.parse(localStorage.getItem(NOTES)) || {}; } catch { return notes; } }
function saveNotes() { try { localStorage.setItem(NOTES, JSON.stringify(notes)); return true; } catch { return false; } }
function verdictText() {
  return ['My verdicts, from Comet tool', ...[...sets.values()].filter(S => S.finder && notes[S.finder]).map(S => { const N = notes[S.finder]; return `${S.finder} (${S.camera}, ${low(kindOf(S))}): ${VERDICT[N.v] || 'no verdict'}${N.note ? '. ' + N.note.trim() : ''}`; })].join('\n');
}
function showFind() {
  const v = pickedView(), box = $('find'); if (!v || !box) return;
  const S = sets.get(v.set), p = (t, c = '') => el('p', {textContent: t, className: c}), row = (...k) => el('div', {className: 'chips'}, ...k), act = (t, fn, o = {}) => el('button', {textContent: t, onclick: fn, ...o}), out = [];
  const have = [...Array(S.n).keys()].filter(f => S.have[f]).length, d = v.draft, o = v.finds.find(u => u.id === v.sel);
  if (findMsg) out.push(p(findMsg, 'say'));
  if (testing) out.push(p(testing.view === v.id ? testing.total && testing.done < testing.total ? `Cleaning frame ${testing.done} of ${testing.total}.` : testing.total ? cam(S).star ? 'Taking the stars out, then following every path through your shape.' : 'Following every path through your shape.' : 'Starting the test.' : 'Testing a shape in another set.', 'say'));
  else if (d) {
    const a = act(`Something in frame ${d.frame + 1}`, () => { d.trail = false; showFind(); }), b = act('A trail over many frames', () => { d.trail = true; showFind(); }); a.setAttribute('aria-pressed', !d.trail); b.setAttribute('aria-pressed', !!d.trail);
    out.push(p('What is in your shape?', 'say'), row(a, b), row(act(have < S.n ? `Loading, ${have} of ${S.n} frames` : 'Test my shape', submit, {className: 'main', disabled: have < S.n, id: 'submit'}), act('Clear', () => { v.draft = null; v.dirty = true; showFind(); })));
  } else if (o) {
    const {say, extra} = words(o, S); if (o.known === 'hit') out.push(p(extra.shift(), 'say won')); out.push(p(say, 'say'), ...extra.map(t => p(t)));
    if (LIT(o)) out.push(chart(o.own.map(x => x === null ? null : Math.max(0, x)), v, {limit: o.high}, o.from), p(`Light along its path in each frame. Above the dashed line counts as seen: frames ${names(o.seen) || 'none'}. Time match ${o.score.toFixed(1)}, needs ${o.need}. Strength ${o.sum.toFixed(1)}, needs 10.`), row(act('Back', () => stepOne(-1)), act('Next', () => stepOne(1))));
  }
  box.replaceChildren(...out);
}

/* ---- playing ---- */
const scope = () => scopeAll ? views : views[picked] ? [views[picked]] : [];
const gap = (S, f) => { const d = f < S.n - 1 ? (S.times[f + 1] - S.times[f]) / 3600 : 900; return Math.min(1400, Math.max(80, d)); }; // 1x is one hour of sky a second
function setFrame(v, f) {
  const S = sets.get(v.set); if (!S?.n) return;
  v.frame = (f + S.n) % S.n; v.dirty = true; caption(v);
  if (tab === 'Test' && v === pickedView()) testSoon();
  if (tab === 'Circle' && v === pickedView() && !v.playing) showFind();
}
function step(d) { for (const v of scope()) { v.playing = false; setFrame(v, v.frame + d); } pump(); playIcon(); keep(); }
function playIcon() { const on = scope().some(v => v.playing); $('playicon').setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); const p = !!pickedView()?.playing; $('pplayicon').setAttribute('d', p ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); $('pplay').setAttribute('aria-label', p ? 'Pause this set' : 'Play this set'); }
function toggle() { const s = scope(), on = !s.some(v => v.playing), t = performance.now(); for (const v of s) { v.playing = on; v.due = t + 150; } playIcon(); }
function stepOne(d) { const v = pickedView(); if (!v) return; v.playing = false; setFrame(v, v.frame + d); pump(); playIcon(); keep(); const b = $('markit'); if (b && !marking) b.textContent = `Mark a spot on frame ${v.frame + 1}`; }
function speedBox() { const s = pickedView()?.speed ?? 1, b = $('speed'); if (![...b.options].some(o => +o.value === s)) b.append(el('option', {value: s, textContent: s + 'x'})); b.value = s; }
let moved = 0;
function tick(t) {
  if (asleep) { requestAnimationFrame(tick); return; }
  let any = false;
  for (const v of views) if (v.playing) {
    const S = sets.get(v.set); if (!S.ready || t < v.due) continue;
    // wait for the next picture rather than skip it
    const nx = (v.frame + 1) % S.n, ready = shown(v).every(({look: L}) => L.trail || layers.has(`${v.set}|${filterKey(L)}|${nx}`));
    if (!ready) { if (!v.stuck) { v.stuck = t; } if (t - v.stuck < 4000) continue; }
    v.stuck = 0; setFrame(v, nx); any = true;
    v.due = Math.max(v.due + gap(S, nx) / v.speed, t - 50);
  }
  if (any && t - moved > 250) { moved = t; pump(); }
  for (const v of views) if (v.dirty) draw(v);
  requestAnimationFrame(tick);
}

/* ---- save a view as a GIF in a zip, see save.js ---- */
const saver = CometSave.viewer({el, sets, layers, shown, pile, window_, filterKey, render, blend, overlay, fit, gap, nameOf, kindOf, SRC, MAPS, MODES, load, pump,
  stamp: (S, f) => stamp(S, f), asleep: () => asleep, want: a => { saving = a; }, say: (v, t) => { v.msg = t; paintMsg(v); setTimeout(() => { if (v.msg === t) { v.msg = ''; paintMsg(v); } }, 4000); },
  places: async id => { const k = id.startsWith('kc-') ? 'known' : 'where'; if (!places[k] && !/^(own|day-)/.test(id)) try { const r = await fetch(PLACES[k] + '?v=20261227d'); if (r.ok) places[k] = await r.json(); } catch {} return places; }});

/* ---- tiles ---- */
const ICON = {
  adjust: 'M4 6h8.2a3 3 0 0 1 5.6 0H20v2h-2.2a3 3 0 0 1-5.6 0H4zM4 16h2.2a3 3 0 0 1 5.6 0H20v2h-8.2a3 3 0 0 1-5.6 0H4z',
  up: 'M12 5l8 8-2 2-6-6-6 6-2-2z', down: 'M12 19l-8-8 2-2 6 6 6-6 2 2z',
  copy: 'M8 3h13v13H8zM10 5v9h9V5zM3 8h3v10h10v3H3z', big: 'M4 4h7v2H7.5l4 4-1.5 1.5-4-4V11H4zM20 20h-7v-2h3.5l-4-4 1.5-1.5 4 4V13h2z', close: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4L12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z'};
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICON[n]); s.append(p); return s; };
const stamp = (S, f) => S.timed === false ? `frame ${f + 1}` : new Date(S.times[f]).toISOString().slice(0, 16).replace('T', ' ');
function caption(v) { const S = sets.get(v.set); if (!v.ui || !S.n) return; v.ui.when.textContent = `${v.frame + 1}/${S.n}  ${stamp(S, v.frame)}`; v.ui.when.title = 'Frame, and date and time in UTC'; v.ui.scrub.value = v.frame; }
function build(v) {
  const S = sets.get(v.set), btn = (n, label, fn) => { const b = el('button', {title: label, ariaLabel: label, onclick: e => { e.stopPropagation(); fn(); }}, icon(n)); return b; };
  const ui = v.ui = {cv: el('canvas', {width: 512, height: 512}), ov: el('canvas', {className: 'ov'}), load: el('div', {className: 'load'}), keys: el('div', {className: 'keys'}), when: el('span'), scrub: el('input', {type: 'range', min: 0, max: S.n - 1, value: v.frame, ariaLabel: 'Frame'})};
  ui.g = ui.cv.getContext('2d');
  ui.pic = el('div', {className: 'pic'}, ui.cv, ui.ov, ui.load);
  ui.scrub.oninput = () => { choose(v); v.playing = false; playIcon(); const f = +ui.scrub.value; for (const o of scopeAll ? views.filter(o => o.set === v.set) : [v]) { o.playing = false; setFrame(o, f); } pump(); keep(); };
  ui.box = el('article', {className: 'tile', onclick: () => choose(v)}, ui.pic,
    el('div', {className: 'cap'}, el('b', {textContent: S.name}), ui.when), ...(S.ai ? [el('p', {className: 'ai', textContent: KIND.ai})] : []), ui.keys, ui.scrub,
    el('div', {className: 'acts'}, el('button', {className: 'tools', textContent: 'Tools', onclick: e => { e.stopPropagation(); choose(v); tools(); }}), ...(S.own ? [] : [el('button', {textContent: '3D', ariaLabel: 'See this moment in 3D', title: 'See this moment in 3D', onclick: e => { e.stopPropagation(); to3d(v); }})]), el('button', {className: 'swap seek', textContent: 'Find possible comets', onclick: e => { e.stopPropagation(); choose(v); seekGo(v); }}), ...(S.pair ? [el('button', {className: 'swap', textContent: S.cut ? 'Whole picture' : 'Close-up', title: S.cut ? 'Swap to the whole picture' : 'Swap to the close-up, for faint ones', onclick: e => { e.stopPropagation(); swapFar(v); }})] : []), el('button', {className: 'swap save', textContent: 'Save as GIF', title: 'Save this view as a GIF, with pictures and settings, in one zip', onclick: e => { e.stopPropagation(); choose(v); for (const o of views) o.playing = false; playIcon(); saver.open(v); }}), btn('copy', 'Open a second copy', () => copyView(v)), btn('big', 'Large view, on or off', () => { choose(v); solo = !solo; arrange(); }), btn('close', 'Remove this set', () => closeView(v))));
  touch(v); caption(v); paintMsg(v); return ui.box;
}
const clock = t => new Date(t).toISOString().slice(11, 16);
function flip(v, L) { change(); L.map = L.map === 'time' ? 'rainbow' : 'time'; arrange(); }
function drawKeys(v) { // what the rainbow colours mean in this picture; a tap swaps time and strength
  const S = sets.get(v.set), all = shown(v), many = pile(v).length > 1;
  v.ui.keys.replaceChildren(...all.filter(a => a.look.map === 'time' || a.look.map === 'rainbow').map(({look: L}) => {
    const time = L.map === 'time', n = pile(v).findIndex(a => a.look === L) + 1, bar = el('i'), x = [...Array(13).keys()], from = L.src === 'plain' ? 0 : Math.max(L.low, L.cut), st = time || strength(L, S.range ? S : {range: [0, 1]});
    const at = i => time ? colourOf({...L, fade: 0}, 0.95, L.hue + L.span * i / 12) : colourOf(L, st[L.src === 'plain' ? Math.round(BINS * 0.9 * i / 12) : Math.min(BINS - 1, Math.max(0, Math.round((from + (Math.max(L.low + 0.5, L.top) - from) * i / 12 + OFF) * UNIT / 8)))], 0);
    bar.style.background = `linear-gradient(90deg,${x.map(i => `rgb(${at(i).map(u => Math.min(255, u * 255) | 0)})`)})`;
    const ends = !S.n ? ['', ''] : time ? (S.timed === false ? ['first frame', 'last frame'] : [clock(S.times[0]), clock(S.times[S.n - 1]) + ' UTC']) : L.src === 'plain' ? ['dim', 'bright'] : [`${+from.toFixed(1)}x noise`, `${+L.top.toFixed(1)}x noise`];
    return el('button', {title: time ? 'Swap to rainbow by strength' : 'Swap to rainbow by time', onclick: e => { e.stopPropagation(); choose(v); flip(v, L); }},
      el('b', {textContent: (many ? `Layer ${n}: ` : '') + (time ? 'Rainbow by time' : 'Rainbow by strength')}), bar, el('span', {}, el('small', {textContent: ends[0]}), el('small', {textContent: ends[1]})));
  }));
}
function tools() { document.body.classList.add('adj'); arrange(); }
function reopen() { change(); const d = last; views = d.views.filter(v => sets.has(v.set)).map(({look, ...v}) => newView(v.set, look, {...v, base: {amt: 1, on: true, ...v.base}, over: (v.over || []).map(o => ({...o, look: {...BASE, ...o.look}})), lay: v.lay | 0, test: {...fresh(sets.get(v.set)), ...v.test}, finds: v.finds || [], stars: {on: false, amt: 0.6, ...v.stars}, frame: Math.min(v.frame | 0, sets.get(v.set).n - 1)})); picked = Math.min(Math.max(0, d.picked | 0), Math.max(0, views.length - 1)); scopeAll = d.scopeAll !== false; cols = d.cols | 0; views.forEach((v, i) => { if (views.findIndex(o => o.set === v.set) === i) bringBack(v); }); views.forEach(v => load(v.set)); arrange(); }
function blank() {
  const n = last?.views.filter(v => sets.has(v.set) || FARID.test(v.set)).length;
  return el('div', {className: 'empty'}, el('h2', {textContent: 'Nothing open'}), el('p', {textContent: 'Add a set, as many as you want. Each one gets its own tools.'}),
    el('div', {className: 'chips'}, el('button', {className: 'main', textContent: 'Add a set', onclick: () => openLib()}), el('button', {textContent: 'Finder results', onclick: () => openLib('finder')}), ...(n ? [el('button', {textContent: `Reopen my last ${n}`, onclick: async () => { await fetchFar(last); reopen(); }})] : [])));
}
function arrange(typing) {
  if (!views.length) { document.body.classList.remove('adj'); solo = false; }
  document.body.classList.toggle('none', !views.length); document.body.classList.toggle('one', views.length < 2); tell({type: 'own', own: views.some(v => sets.get(v.set)?.own)}); guide();
  const st = $('stage'), phone = innerWidth <= 760, one = solo || phone && document.body.classList.contains('adj');
  st.replaceChildren(...views.map(v => v.ui?.box || build(v)));
  if (!views.length) st.append(blank());
  const auto = phone ? (views.length > 1 ? 2 : 1) : views.length > 3 || innerWidth > 1300 && views.length > 2 ? 3 : Math.max(1, Math.min(2, views.length));
  st.style.setProperty('--n', cols || auto); st.classList.toggle('solo', one);
  st.style.setProperty('--fit', Math.max(200, st.clientHeight - (phone && document.body.classList.contains('adj') ? 63 : 175) - 52 * (pickedView() ? shown(pickedView()).filter(a => a.look.map === 'time' || a.look.map === 'rainbow').length : 0)) + 'px');
  views.forEach(drawKeys);
  views.forEach((v, i) => { v.ui.box.classList.toggle('on', i === picked); v.ui.pic.classList.toggle('grab', v.zoom > 1 || (marking || asking || circling) && i === picked); v.dirty = true; });
  $('s-all').setAttribute('aria-pressed', scopeAll); $('s-one').setAttribute('aria-pressed', !scopeAll);
  $('undo').disabled = !past.length; speedBox(); $('tool').disabled = !views.length;
  playIcon(); if (!typing) panel(); pump(); keep();
}
function choose(v) { const i = views.indexOf(v); if (i < 0 || i === picked) return; picked = i; marking = asking = circling = false; findMsg = ''; arrange(); }
/* undo keeps what was open and every look */
const snap = () => views.map(({ui, zoomAt, dirty, playing, due, stuck, msg, stroke, ...v}) => structuredClone(v));
function change() { past.push({v: snap(), picked}); if (past.length > 40) past.shift(); $('undo').disabled = false; }
function undo() {
  const p = past.pop(); if (!p) return;
  const old = new Map(views.map(v => [v.id, v])), was = views.map(({set, finds, marks}) => ({set, finds, marks}));
  views = p.v.map(s => { const o = old.get(s.id); return o ? Object.assign(o, s, {frame: o.frame}) : {...s}; });
  for (const a of was) { const b = views.filter(o => o.set === a.set); if (!b.length) continue; for (const o of a.finds) if (!b.some(u => u.finds.some(q => q.id === o.id))) gone.add(o.id); if (JSON.stringify(a.marks) !== JSON.stringify(b[0].marks)) wiped.add(a.set); }
  for (const v of views) for (const o of v.finds) if (gone.delete(o.id)) undid.add(o.id);
  picked = Math.min(p.picked, views.length - 1); views.forEach(v => load(v.set)); arrange();
}
function newView(set, L, more = {}) { return {id: nextId++, set, look: {...BASE, ...L}, base: {amt: 1, on: true}, over: [], lay: 0, frame: 0, speed: 1, zoom: 1, cx: 0.5, cy: 0.5, marks: {}, truth: !!sets.get(set).finder, test: fresh(sets.get(set)), finds: [], sel: 0, stars: {on: false, amt: 0.6}, dirty: true, ...more}; }
function openView(set, name) { const S = sets.get(set), on = S.truth.flatMap((p, f) => p ? [f] : []); views.push(newView(set, PRESETS[name], {frame: S.finder && on.length ? on[on.length >> 1] : S.n >> 1})); const n = views[views.length - 1], twin = views.find(v => v !== n && v.set === set); if (twin) n.marks = structuredClone(twin.marks); else bringBack(n); if (S.finder) tab = 'Track'; else if (tab === 'Track') tab = 'Look'; picked = views.length - 1; load(set); arrange(); views[picked].ui.box.scrollIntoView({block: 'nearest'}); }
function copyView(v) { change(); const {id, ui, zoomAt, msg, stroke, ...r} = v, n = {...structuredClone(r), id: nextId++}; views.splice(views.indexOf(v) + 1, 0, n); picked = views.indexOf(n); arrange(); }
function closeView(v) { saveWork(); change(); const i = views.indexOf(v); views.splice(i, 1); if (picked >= i && picked) picked--; if (!views.length) solo = false; arrange(); }

/* ---- fingers and mouse ---- */
function touch(v) {
  const p = v.ui.pic, S = sets.get(v.set), pts = new Map(); let start, tap = 0, tapAt = 0;
  const where = e => { const b = p.getBoundingClientRect(), {s, x0, y0} = geo(v, S, b.width); return [x0 + (e.clientX - b.left) / s, y0 + (e.clientY - b.top) / s]; };
  const settle = () => { const m = 0.5 / v.zoom, c = x => v.zoom <= 1 ? 0.5 : Math.min(1 - m, Math.max(m, x)); v.cx = c(v.cx); v.cy = c(v.cy); };
  const spread = () => { const [a, b] = [...pts.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  v.zoomAt = (z, e) => {
    const [x, y] = e ? where(e) : [v.cx * S.W, v.cy * S.H], k = Math.min(16, Math.max(1, z)), old = v.zoom;
    v.cx = (x + (v.cx * S.W - x) * old / k) / S.W; v.cy = (y + (v.cy * S.H - y) * old / k) / S.H; v.zoom = k; settle(); follow();
  };
  const follow = () => { for (const o of views) if (o === v || o.set === v.set) { Object.assign(o, {zoom: v.zoom, cx: v.cx, cy: v.cy, dirty: true}); o.ui?.pic.classList.toggle('grab', v.zoom > 1 || (marking || circling) && o === pickedView()); } const z = $('r-zoom'); if (z && v === pickedView()) z.show(v.zoom); keep(); };
  const two = e => { if (e.touches.length > 1) e.preventDefault(); };
  p.addEventListener('touchstart', two, {passive: false}); p.addEventListener('touchmove', two, {passive: false});
  const drawing = () => circling && v === pickedView();
  p.addEventListener('pointerdown', e => { pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (drawing()) { v.stroke = pts.size === 1 ? [where(e)] : null; if (v.stroke) { v.playing = false; playIcon(); p.setPointerCapture(e.pointerId); } v.dirty = true; } if (e.pointerType === 'mouse' && v.zoom > 1) p.setPointerCapture(e.pointerId); if (pts.size === 1) { tap = 1; start = {x: e.clientX, y: e.clientY}; } else { tap = 0; start = {gap: spread(), zoom: v.zoom}; } });
  p.addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY;
    if (tap && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) return;
    tap = 0;
    if (pts.size > 1 && start.gap) { const [a, b] = [...pts.values()]; v.zoomAt(start.zoom * spread() / start.gap, {clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2}); }
    if (v.stroke && pts.size === 1) { v.stroke.push(where(e)); v.dirty = true; return; }
    if (v.zoom > 1 && !(drawing() && pts.size === 1)) { const {s} = geo(v, S, p.clientWidth); v.cx -= dx / pts.size / s / S.W; v.cy -= dy / pts.size / s / S.H; settle(); follow(); }
  });
  const up = e => {
    if (v.stroke && pts.has(e.pointerId)) {
      const a = v.stroke, {s} = geo(v, S, p.clientWidth);
      v.stroke = null; v.dirty = true; pts.clear();
      if (e.type === 'pointercancel') return;
      circling = false; v.draft = {...(tap ? {x: Math.min(S.W - 1, Math.max(0, a[0][0])), y: Math.min(S.H - 1, Math.max(0, a[0][1])), r: Math.min(25 * unit(S), Math.max(8, 12 / s))} : outline(a, S, s)), frame: v.frame, trail: trails(v)};
      findMsg = ''; arrange(); return;
    }
    if (e.type === 'pointerup' && tap && pts.size === 1) {
      if (asking && v === pickedView()) { asking = false; v.ask = bright(v, S, where(e)); v.dirty = true; panel(); pump(); }
      else if (marking && v === pickedView()) { change(); v.marks[v.frame] = snapTo(v, S, where(e)); v.dirty = true; showTest(); panel(); pump(); keep(); }
      else if (e.timeStamp - tapAt < 320) { v.zoomAt(v.zoom > 1 ? 1 : 3, e); tapAt = 0; }
      else tapAt = e.timeStamp;
    }
    pts.delete(e.pointerId); if (pts.size === 1) { const [a] = pts.values(); start = {x: a.x, y: a.y}; }
  };
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) p.addEventListener(t, up);
  p.addEventListener('wheel', e => { if (!(e.ctrlKey || solo || v.zoom > 1)) return; e.preventDefault(); v.zoomAt(v.zoom * Math.exp(-e.deltaY * 0.0015), e); }, {passive: false});
}
function bright(v, S, [x, y]) { // strongest dot close to a tap in any frame shown
  const r = Math.min(14, Math.max(3, 14 / geo(v, S, v.ui.pic.clientWidth).s)); let m = 0, at = [Math.round(x), Math.round(y)];
  const L = eye(v);
  for (const f of window_(v, L)) { const l = layers.get(`${v.set}|${filterKey(L)}|${f}`); if (!l || L.src === 'plain') continue;
    for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H) { const q = (l.full[j * S.W + i] / UNIT - OFF) * (1 - 0.85 * Math.min(1, Math.hypot(i - x, j - y) / r)); if (q > m) { m = q; at = [i, j]; } } }
  return at;
}
function snapTo(v, S, [x, y]) { // move a mark onto the brightest dot close by
  const l = layers.get(`${v.set}|${filterKey(DOTS)}|${v.frame}`) || (eye(v).src === 'sub' && layers.get(`${v.set}|${filterKey(eye(v))}|${v.frame}`));
  x = Math.min(S.W - 1, Math.max(0, x)); y = Math.min(S.H - 1, Math.max(0, y));
  const r = Math.min(10, Math.max(3, 12 / geo(v, S, v.ui.pic.clientWidth).s)); let m = (4 + OFF) * UNIT, at = [x, y];
  if (l) for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H) { const q = l.full[j * S.W + i]; if (q > m) { m = q; at = [i, j]; } }
  return at;
}

/* ---- the settings panel: every value is always here, and says so when it can't change the picture ---- */
function panel() {
  const v = pickedView(), body = $('pbody'), tabs = [...(v && sets.get(v.set).finder ? ['Track'] : []), 'Look', 'Find', 'Circle', 'Test', 'Colour', 'Filter'];
  if (!tabs.includes(tab)) tab = 'Look';
  $('tabs').style.setProperty('--t', tabs.length);
  $('tabs').replaceChildren(...tabs.map(t => { const b = el('button', {textContent: t, onclick: () => { tab = t; marking = asking = circling = false; findMsg = ''; arrange(); body.scrollTop = 0; }}); b.setAttribute('aria-pressed', t === tab); return b; }));
  $('pname').replaceChildren(...views.map((o, i) => el('option', {value: i, textContent: `${i + 1}. ${sets.get(o.set).name}`}))); $('pname').value = picked;
  if (!v) { body.replaceChildren(); return; }
  const E = edited(v), L = E.look, O = E.own, many = v.over.length > 0, S = sets.get(v.set), redo = () => { v.dirty = true; keep(); };
  const set = o => { change(); Object.assign(L, o); arrange(); };
  // one value: name, minus, a number to type, plus, and a slider. mul turns a stored 0.2 into a shown 20
  const value = (id, name, min, max, stp, unit, get, put, {mul = 1, why} = {}) => {
    const dp = Math.max(0, Math.ceil(-Math.log10(stp * mul) - 1e-9)), txt = x => String(+(x * mul).toFixed(dp + 1));
    const n = el('input', {type: 'number', id: 'n-' + id, step: 'any', ariaLabel: name + ', type a number'}), r = el('input', {type: 'range', id: 'r-' + id, min, max, step: stp, ariaLabel: name});
    let fresh = true;
    const go = (x, typed) => { if (!Number.isFinite(x)) { r.show(get()); return; } if (fresh) { change(); fresh = false; } put(Math.min(max, Math.max(min, x))); if (typed) r.show(get()); else n.value = txt(get()); };
    r.show = x => { r.value = x; n.value = txt(x); }; r.show(get());
    r.oninput = () => go(+r.value); r.onchange = () => fresh = true;
    n.onfocus = () => n.select(); n.onchange = () => { go(n.value === '' ? NaN : +n.value / mul, true); fresh = true; }; n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
    const nudge = d => el('button', {textContent: d < 0 ? '\u2212' : '+', ariaLabel: `${name}, ${d < 0 ? 'down' : 'up'}`, onclick: () => { go(+(get() + d * stp).toFixed(4), true); fresh = true; }});
    const row = el('div', {className: 'row'}, el('div', {}, el('label', {htmlFor: n.id}, name, el('small', {textContent: unit})), nudge(-1), n, nudge(1)), r);
    if (why) { row.classList.add('idle'); row.append(el('button', {className: 'why', textContent: why[0], onclick: () => set(why[1])})); }
    return row;
  };
  const slide = (k, name, min, max, stp, unit, o = {}) => value(k, name, min, max, stp, unit, () => L[k], x => { L[k] = x; redo(); wheel(); drawKeys(v); if (o.filter) pump(); }, o);
  const trial = (k, name, min, max, stp, unit) => value('t-' + k, name, min, max, stp, unit, () => v.test[k], x => { v.test[k] = x; keep(); showTest(); showDot(); });
  const chips = (list, now, fn) => el('div', {className: 'chips'}, ...Object.entries(list).map(([k, t]) => { const b = el('button', {textContent: t, onclick: () => fn(k)}); b.setAttribute('aria-pressed', k === now); return b; }));
  const tick = (name, on, fn) => { const i = el('input', {type: 'checkbox', checked: on, onchange: () => fn(i.checked)}); return el('label', {className: 'tick'}, i, name); };
  const h3 = t => el('h3', {textContent: t}), p = t => el('p', {textContent: t}), row = (...k) => el('div', {className: 'chips'}, ...k), act = (t, fn, o = {}) => el('button', {textContent: t, onclick: fn, ...o});
  const band = el('div', {className: 'wheel'}), wheel = () => { const x = [...Array(13).keys()]; band.style.background = `linear-gradient(90deg,${x.map(i => { const c = L.map === 'time' ? colourOf(L, 0.95, L.hue + L.span * i / 12) : colourOf(L, i / 12, 0); return `rgb(${c.map(u => u * 255 | 0)})`; })})`; };
  wheel();
  const back = (...k) => () => set(Object.fromEntries(k.map(a => [a, BASE[a]])));
  const noSky = L.src === 'plain' && ['No effect on Plain. Switch to Sky removed', {src: 'sub'}], noHue = L.map === 'grey' && ['No effect on Grey. Switch to Rainbow by strength', {map: 'rainbow'}];
  const noSpan = !['time', 'rainbow'].includes(L.map) && ['Only for the rainbows. Switch to Rainbow by strength', {map: 'rainbow'}], noSharp = !L.sharp && ['No effect until Sharpen is above 0. Set it to 1', {sharp: 1}];
  const now = nameOf(L), num = v.lay + 1;
  const spots = Object.keys(SPOT).filter(k => !S.own && (SPOT[k].on?.includes(S.cam || 'soho') ?? true)), same = k => { const q = {...BASE, ...SPOT[k].look}; return (SPOT[k].stars === false ? !v.stars.on || !v.stars.amt : v.stars.on && !v.stars.amt) && Object.keys(q).every(a => a === 'disc' || q[a] === L[a]); }, spot = spots.find(same);
  const tap = k => { change(); Object.assign(L, SPOT[k] ? {...BASE, ...SPOT[k].look} : look(k), {disc: L.disc}); if (SPOT[k] && SPOT[k].stars !== false) v.stars = {on: true, amt: 0}; else if (spot || SPOT[k]) v.stars.on = false; arrange(); };
  const faint = () => { if (S.own) return []; const on = spot === FAINT, b = act(FAINT, () => tap(on ? 'Sky removed' : FAINT), {id: 'faint', className: 'wide'}); b.setAttribute('aria-pressed', on); return [row(b), ...(on ? [tick('Hide the stars too', v.stars.on, c => { change(); v.stars = {on: c, amt: 0}; arrange(); }), p(SPOT[FAINT].say)] : [])]; };
  const layer = (o, name) => { if (v.over.length >= MOST - 1) return; change(); v.over.push({look: look(name), amt: 1, on: true, mode: 'add', ...o}); v.lay = v.over.length; arrange(); };
  const peel = i => { change(); if (i) v.over.splice(i - 1, 1); else stack(v.over); v.lay = Math.max(0, Math.min(v.over.length, v.lay > i ? v.lay - 1 : v.lay)); arrange(); };
  const stack = a => { const disc = v.look.disc; v.look = {...a[0].look, disc}; v.base = {amt: a[0].amt, on: a[0].on}; v.over = a.slice(1); }; // bottom first
  const shift = (i, d) => { const a = pile(v).map(({look, own}) => ({look, amt: own.amt, on: own.on, mode: own.mode || 'add'})), j = i + d; if (j < 0 || j >= a.length) return; change(); [a[i], a[j]] = [a[j], a[i]]; stack(a); if (v.lay === i) v.lay = j; else if (v.lay === j) v.lay = i; arrange(); };
  const pickLayer = () => many ? [h3('These values change'), chips(Object.fromEntries(pile(v).map((a, i) => [i, `${i + 1}. ${nameOf(a.look)}`])), String(v.lay), k => { v.lay = +k; arrange(); })] : [];
  const swap = () => ['time', 'rainbow'].includes(L.map) ? [h3('Rainbow shows'), chips({time: 'Time', rainbow: 'Strength'}, L.map, k => set({map: k})), p(L.map === 'time' ? 'Colour is when the light was there. A comet leaves a row of colours, and what stays put turns white.' : 'Colour is how strong the light is, red for the strongest. It says nothing about when. The bar under the picture shows the scale.')] : [];
  const send = act('Copy setup to all sets', () => { change(); for (const o of views) if (o !== v) takeSetup(o, v); arrange(); }, {disabled: views.length < 2});
  starNote = null;
  if (tab === 'Track') {
    const on = S.truth.flatMap((q, f) => q ? [f] : []), a = on[0], b = on[on.length - 1], hours = (S.times[b] - S.times[a]) / 36e5, vx = (S.truth[b][0] - S.truth[a][0]) / hours, vy = (S.truth[b][1] - S.truth[a][1]) / hours;
    const N = notes[S.finder] || {}, msg = p(kept.id === S.finder ? kept.text : ''), store = o => { notes = readNotes(); notes[S.finder] = {...notes[S.finder], ...o, at: Date.now()}; if (!notes[S.finder].v && !notes[S.finder].note) delete notes[S.finder]; kept = {id: S.finder, text: saveNotes() ? 'Kept on this device.' : 'This browser would not keep it. Copy it before you close the page.'}; msg.textContent = kept.text; };
    const box = el('textarea', {id: 'note', rows: 3, maxLength: 2000, value: N.note || '', placeholder: 'Your note', ariaLabel: 'Your note on this track'}); box.oninput = () => store({note: box.value});
    const say = {known: S.who ? '' : 'A known comet.', star: 'The finder thinks this is a star.', ai: 'An AI flagged this dot. It is not confirmed as a comet.', unexplained: 'Unexplained. The finder saw it move, and it has not been matched to anything known.'}[S.label];
    const zoomTo = act(v.zoom > 1 ? 'Whole picture' : 'Zoom to the track', () => { if (v.zoom > 1) v.zoomAt(1); else { const q = S.truth[v.frame] || S.guess?.[v.frame] || S.truth[on[on.length >> 1]]; v.zoomAt(4); v.cx = q[0] / S.W; v.cy = q[1] / S.H; v.zoomAt(4); } panel(); });
    const list = el('textarea', {readOnly: true, rows: 4, value: verdictText(), ariaLabel: 'Your verdicts as text'}), copied = p('');
    body.replaceChildren(h3(`${S.name}, ${low(kindOf(S))}`), ...faint(), p([say, S.note].filter(Boolean).join(' ')),
      p(`${S.camera}, ${S.day}. ${scoreOf(S)}. It goes ${Math.hypot(vx, vy).toFixed(0)} pixels an hour, ${way(vx, vy)}, in frames ${a + 1} to ${b + 1}.`),
      tick('Mark the track', v.truth, c => { change(); v.truth = c; v.dirty = true; keep(); }), ...(S.guess?.some(Boolean) ? [p('Solid ring: where the finder has it. Dashed ring: the same line carried on, a guess.')] : []), ...(S.rep?.some(Boolean) ? [p(`White ring: the path the finder measured. Blue square: where the person reported it, in frames ${S.rep.flatMap((q, f) => q ? [f + 1] : []).join(', ')}.`)] : []),
      row(act('Back', () => stepOne(-1)), act('Next', () => stepOne(1)), zoomTo), ...(S.ai ? [el('div', {id: 'aiadd'})] : []),
      h3('Your verdict'), chips(VERDICT, N.v, k => { store({v: (notes[S.finder] || {}).v === k ? '' : k}); panel(); }), box, msg,
      p('Verdicts and notes stay in this browser on this device. They do not reach your other devices, and clearing browser data erases them.'),
      ...(Object.keys(notes).length ? [h3('Copy them'), p('Copy this list to keep it or share it.'), list, row(act('Copy verdicts', async () => { list.value = verdictText(); try { await navigator.clipboard.writeText(list.value); copied.textContent = 'Copied.'; } catch { list.focus(); list.select(); copied.textContent = 'Copy is blocked here. The list is selected, so copy it from there.'; } })), copied] : []));
    if (S.ai) showAi();
  } else if (tab === 'Look') {
    const plus = act('Layer another look on top', () => layer({}, ['Rainbow trail', 'Heat', 'Frame change', 'Sky removed'].find(n => !pile(v).some(a => nameOf(a.look) === n)) || 'Heat'), {id: 'plus', disabled: v.over.length >= MOST - 1});
    const say = p(starText(S)), others = views.length > 1 ? [h3('Copy a setup into this set'), row(...views.map((o, i) => o === v ? null : act(`From ${i + 1}. ${sets.get(o.set).name}`, () => { change(); takeSetup(v, o); arrange(); })).filter(Boolean)), p('Takes its layers, colours, filters, grey stars and test values. Shapes, marks, zoom and the Sun cover stay as they are.')] : [];
    starNote = () => { say.textContent = starText(S); };
    body.replaceChildren(tick('Suspected stars in grey', v.stars.on, c => { change(); v.stars.on = c; arrange(); }), ...(v.stars.on ? [say, value('stars', 'Grey stars, brightness', 0, 1, 0.05, '%', () => v.stars.amt, x => { v.stars.amt = x; redo(); }, {mul: 100})] : []), ...(many ? [h3('Layers, top one first'), el('div', {id: 'pile'}, ...pile(v).map((a, i) => {
        const on = el('input', {type: 'checkbox', checked: a.own.on, ariaLabel: `Show layer ${i + 1}`, onchange: () => { change(); a.own.on = on.checked; arrange(); }}), b = act(`${i + 1}. ${nameOf(a.look)}`, () => { v.lay = i; arrange(); }, {className: 'name'}); b.setAttribute('aria-pressed', i === v.lay);
        const mv = (d, t) => { const m = act('', () => shift(i, d), {className: 'mv', ariaLabel: `Move layer ${i + 1} ${t}`, title: `Move ${t}`, disabled: i + d < 0 || i + d >= pile(v).length}); m.append(icon(t)); return m; };
        const x = act('', () => peel(i), {className: 'mv', ariaLabel: `Remove layer ${i + 1}`, title: 'Remove'}); x.append(icon('close'));
        return el('div', {}, el('label', {className: 'tick'}, on), b, mv(1, 'up'), mv(-1, 'down'), x); }).reverse())] : []), row(plus),
      ...(many ? [...pile(v).map((a, i) => value('amt' + (i + 1), `${i + 1}. ${nameOf(a.look)}, strength`, 0, 1, 0.05, '%', () => a.own.amt, x => { const was = a.own.amt; a.own.amt = x; redo(); if (!was !== !x) { drawKeys(v); pump(); } }, {mul: 100})).reverse(), ...(v.lay ? [h3(`How layer ${num} mixes in`), chips(MODES, O.mode, k => { change(); O.mode = k; arrange(); })] : [])] : []),
      h3(many ? `Look of layer ${num}` : 'Ready-made looks'), chips(Object.fromEntries([...spots.filter(k => k === FAINT), ...Object.keys(PRESETS), ...spots.filter(k => k !== FAINT)].map(k => [k, k])), spot || now, tap), ...(S.far ? [p('These pictures are squeezed to load fast. That leaves square patches, which show as weak colour in the rainbow and strength looks. A patch with straight edges is not light from the sky. Squeezing can also hide a faint comet.')] : []), ...(spot ? [p(SPOT[spot].say)] : []), ...swap(), h3('Picture'), chips(SRC, L.src, k => set({src: k})),
      value('trail', 'Trail', 0, S.n, 1, 'frames', () => Math.min(L.trail, S.n), x => { L.trail = Math.round(x); redo(); pump(); }),
      value('zoom', 'Zoom', 1, 16, 0.1, 'x', () => v.zoom, x => v.zoomAt(x)),
      value('speed', 'Speed', 0.1, 20, 0.1, 'x, hours of sky a second', () => v.speed, x => { v.speed = x; speedBox(); keep(); }),
      value('disc', 'Cover the middle', 0, 500, 5, 'px', () => v.look.disc, x => { v.look.disc = x; redo(); }), ...(S.mid && S.disc ? [row(act(v.look.disc ? 'Uncover the Sun disc' : 'Cover the Sun disc', () => { change(); v.look.disc = v.look.disc ? 0 : S.disc; arrange(); }))] : []), ...others, row(send));
  } else if (tab === 'Colour') {
    body.replaceChildren(...pickLayer(), h3('Colours'), chips(MAPS, L.map, k => set({map: k})), band,
      slide('bright', 'Brightness', -0.6, 0.6, 0.01, '%', {mul: 100}), slide('contrast', 'Contrast', 0.3, 5, 0.05, 'x'), slide('gamma', 'Gamma', 0.3, 3, 0.05, ''),
      slide('low', 'Black at', -10, 30, 0.5, 'x noise', {why: noSky}), slide('top', 'White at', 1, 100, 1, 'x noise', {why: noSky}),
      slide('hue', 'Hue shift', -180, 180, 5, '\u00b0', {why: noHue}), slide('span', 'Hue range', 30, 360, 5, '\u00b0', {why: noSpan}), slide('sat', 'Saturation', 0, 1, 0.02, '%', {mul: 100, why: noHue}), slide('fade', 'Fade colour from faint parts', 0, 1, 0.02, '%', {mul: 100, why: noHue}),
      tick('Invert, dark on light', L.invert, c => set({invert: c})), row(send, act('Reset colour', back('bright', 'contrast', 'gamma', 'low', 'top', 'hue', 'span', 'sat', 'fade', 'invert'))));
  } else if (tab === 'Filter') {
    body.replaceChildren(...pickLayer(), p('All of these work together. Set as many as you want.'), slide('blur', 'Smooth away grain', 0, 6, 0.1, 'px', {filter: true}), slide('wide', 'Remove glow wider than', 0, 40, 0.5, 'px, 0 is off', {filter: true, why: noSky}), slide('cut', 'Hide weaker than', 0, 30, 0.25, 'x noise, 0 is off', {why: noSky}),
      slide('sharp', 'Sharpen', 0, 5, 0.1, '0 is off', {filter: true}), slide('edge', 'Sharpen width', 0.5, 6, 0.1, 'px', {filter: true, why: noSharp}), tick('Remove single bright specks', L.despeck, c => set({despeck: c})), p('Specks are mostly particles hitting the camera. This can dim a very small comet too.'), row(send, act('Reset filters', back('blur', 'wide', 'cut', 'sharp', 'edge', 'despeck'))));
  } else if (tab === 'Find') {
    body.replaceChildren(el('div', {id: 'seek'})); seekShow();
  } else if (tab === 'Circle') {
    const go = act(circling ? 'Draw on the picture now' : v.draft || v.finds.length ? 'Draw another shape' : 'Draw a shape', () => { circling = !circling; findMsg = ''; v.playing = false; arrange(); }, {id: 'draw', className: v.draft || circling ? '' : 'main'}); go.setAttribute('aria-pressed', circling);
    body.replaceChildren(h3('Think you found something?'), ...(v.finds.length || v.draft ? [] : [p('Draw around it with a finger or the mouse, any shape. Only what is inside your shape gets tested. You can also draw a line along a trail.')]), row(go), ...(circling ? [p('Two fingers zoom while you draw.')] : []), el('div', {id: 'find'}),
      ...(v.finds.length ? [h3('My shapes in this set'), el('div', {id: 'finds'}, ...v.finds.map(o => { const b = act('Show', () => { v.sel = o.id; v.draft = null; findMsg = ''; setFrame(v, o.frame); arrange(); body.scrollTop = 0; }); b.setAttribute('aria-pressed', o.id === v.sel && !v.draft);
        return el('div', {}, el('span', {}, `Frame ${o.frame + 1}`, el('small', {textContent: LABEL[o.known === 'hit' ? (S.finder ? 'track' : 'known') : o.kind]})), b, act('Remove', () => { change(); undid.delete(o.id); if (!views.some(u => u !== v && u.finds.some(q => q.id === o.id))) gone.add(o.id); v.finds = v.finds.filter(u => u !== o); arrange(); })); }))] : []),
      h3('How far to trust it'), p(trustOf(S)), p(hunts(S)),
      ...sendBox());
    showFind();
  } else {
    const ask = act(asking ? 'Tap the dot in the picture' : 'Tap a dot to check it', () => { asking = !asking; marking = false; arrange(); }); ask.setAttribute('aria-pressed', asking);
    const b = act(marking ? 'Tap the dot in the picture' : `Mark a spot on frame ${v.frame + 1}`, () => { marking = !marking; asking = false; v.playing = false; arrange(); }, {id: 'markit'}); b.setAttribute('aria-pressed', marking);
    body.replaceChildren(h3('Which frames is this dot in?'), row(ask, ...(v.ask ? [act('Clear', () => { v.ask = null; arrange(); })] : [])), el('div', {id: 'dot'}),
      h3('Is it moving in a straight line?'), row(b, act('Back', () => stepOne(-1)), act('Next', () => stepOne(1)), ...(Object.keys(v.marks).length ? [act('Clear marks', () => { change(); v.marks = {}; wiped.add(v.set); arrange(); })] : [])), el('div', {id: 'result'}), ...sendBox(),
      h3('Test values'), trial('limit', 'Counts as seen above', 1, 30, 0.25, 'x noise'), trial('reach', 'Look this far around it', 0, 15, 0.5, 'px'), trial('need', 'Frames in a row needed', 2, 30, 1, ''), ...(!cam(S).starAt ? [] : [trial('star', 'Call it a star below', 0, 60, 1, 'px an hour')]),
      row(act('Reset test values', () => { change(); v.test = fresh(S); arrange(); })),
      ...(S.truth.length ? [h3(S.finder ? 'The track' : 'The answer'), tick(S.finder ? 'Mark the track' : 'Circle the recorded comet', v.truth, c => { change(); v.truth = c; v.dirty = true; keep(); })] : []));
    showTest(); showDot();
  }
}

/* ---- the list of sets ---- */
function drawLib() {
  const line = ([id, S]) => {
    const n = views.filter(v => v.set === id).length, N = S.finder && notes[S.finder], open = n ? `. ${n} open` : '';
    return el('div', {}, el('span', {}, el('b', {textContent: S.finder && !S.ai ? `${S.rank}. ${kindOf(S)}` : S.name}), ...(S.finder
        ? [el('small', {textContent: `${S.camera}, ${S.day}`}), el('small', {textContent: `${scoreOf(S)}, ${(S.total / 1e6).toFixed(0) || 1} MB${open}`}), ...(N ? [el('small', {className: 'mine', textContent: [VERDICT[N.v], N.note && 'has your note'].filter(Boolean).join(', ')})] : [])]
        : [el('small', {textContent: S.note}), el('small', {textContent: (S.own ? 'Yours' : `${S.n} frames, ${(S.total / 1e6).toFixed(0)} MB`) + open})])),
      ...(n ? [el('button', {textContent: 'Remove', ariaLabel: `Remove one ${S.name}`, onclick: () => { closeView(views.findLast(v => v.set === id)); drawLib(); }})] : []),
      el('button', {textContent: n ? 'Add again' : 'Open', ariaLabel: `${n ? 'Add again' : 'Open'} ${S.name}`, onclick: () => { change(); $('lib').close(); pickSet(id); }}));
  };
  const all = [...sets].filter(([, S]) => S.n && (S.own || !craft || S.craft === craft)), found = all.filter(([, S]) => S.finder && !S.ai), dots_ = all.filter(([, S]) => S.ai), fresh_ = all.filter(([, S]) => S.fresh && !S.far), soho = !craft || craft === 'soho';
  $('craft').value = craft; $('freshpart').hidden = !fresh_.length; $('daypart').hidden = $('farpart').hidden = !soho; $('finpart').hidden = !found.length && !finderGone; $('listpart').hidden = !all.some(([, S]) => !S.finder && !S.fresh && !S.far);
  $('dotpart').hidden = !dots_.length; $('dotlist').replaceChildren(...dots_.map(line));
  $('freshlist').replaceChildren(...fresh_.map(line));
  $('finlist').replaceChildren(...(found.length ? found.map(line) : [el('p', {textContent: finderGone ? 'The finder results did not load. Reload the page.' : 'Nothing yet. The finder has not written any tracks.'})]));
  $('liblist').replaceChildren(...all.filter(([, S]) => !S.finder && !S.fresh && !S.far).map(line));
  $('wipe').disabled = !views.length; drawFar();
}
function openLib(at) { $('libmsg').textContent = ''; if (at === 'finder') craft = ''; $('libt').textContent = looking ? 'Pick pictures to check' : 'Pick a set'; drawLib(); $('lib').showModal(); if (at === 'finder') $('fint').scrollIntoView(); }
$('add').onclick = () => openLib(); $('libx').onclick = () => $('lib').close();
$('wipe').onclick = () => { change(); views = []; picked = 0; arrange(); drawLib(); };
$('files').onchange = e => {
  const files = [...e.target.files]; if (!files.length) return;
  let i = 1; while (sets.has('own' + i)) i++;
  const id = 'own' + i, w = pool.reduce((a, b) => b.load < a.load ? b : a); w.load++;
  sets.set(id, {own: true, name: 'My set ' + i, worker: w, n: 0, have: [], truth: [], total: 0, got: 0});
  $('libmsg').textContent = 'Reading the files'; w.postMessage({type: 'import', id, files}); e.target.value = '';
};
$('undo').onclick = undo;
$('cols').onclick = () => { solo = false; cols = innerWidth <= 760 ? (cols === 1 ? 2 : cols === 2 ? 3 : 1) : (cols || 3) % 4 + 1; arrange(); };
$('pdone').onclick = () => { document.body.classList.remove('adj'); marking = asking = circling = false; findMsg = ''; arrange(); };
$('tool').onclick = tools; $('pname').onchange = e => choose(views[+e.target.value]);
$('pprev').onclick = () => stepOne(-1); $('pnext').onclick = () => stepOne(1); $('pplay').onclick = () => { const v = pickedView(); if (!v) return; v.playing = !v.playing; v.due = performance.now() + 150; playIcon(); };
$('s-all').onclick = () => { scopeAll = true; arrange(); }; $('s-one').onclick = () => { scopeAll = false; arrange(); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('play').onclick = toggle;
$('speed').append(...SPEEDS.map(s => el('option', {value: s, textContent: s + 'x'})));
$('speed').title = '1x plays one hour of sky each second';
$('speed').onchange = e => { for (const v of scope()) v.speed = +e.target.value; $('r-speed')?.show(+e.target.value); keep(); };
addEventListener('keydown', e => {
  if ($('lib').open || /INPUT|SELECT|BUTTON/.test(e.target.tagName) && e.key === ' ' || e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); else if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) undo();
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => arrange($('pbody').contains(document.activeElement)), 120); }); // the phone keyboard also resizes the page

/* ---- one tab of the combined tool: which spacecraft, playing or looking, and talking to the page around it ---- */
const D3 = {cmt0082: 'c2000u2soho', cmt1256: 'c2003k7soho', 'cor2a-20111215-lovejoy': 'c2011w3lovejoy', 'cor2b-20111215-lovejoy': 'c2011w3lovejoy', 'cor2a-20131128-ison': 'c2012s1ison', 'cor2b-20131128-ison': 'c2012s1ison'};
const EYE = {soho: 'c3', ccor1: 'c1', ccor2: 'c2', cor2: 'cor2', cor2b: 'cor2b'}, FROM = {soho: 'SOHO', goes19: 'GOES-19', solar1: 'SOLAR-1', stereoa: 'STEREO-A', stereob: 'STEREO-B'};
const looking = ASK.get('do') === 'look';
let craft = FROM[ASK.get('craft')] ? ASK.get('craft') : '', asleep = false, hint = 0;
// a view's saved record can come from another spacecraft that had this place before; then start fresh, its shapes and marks are kept with their sets
const sameCraft = d => { const c = FROM[ASK.get('craft')] ? ASK.get('craft') : ''; return d.craft !== undefined ? d.craft === c : !c || d.views.some(v => sets.get(v.set)?.craft === c); };
const tell = o => { if (parent !== window) parent.postMessage({tool: 'comet', ...o}, '*'); };
function pickSet(id) { // looking starts on the rainbow, with the drawing test ready
  const S = sets.get(id); openView(id, looking && !S.own ? 'Rainbow trail' : 'Sky removed');
  if (looking && !S.finder) { tab = 'Circle'; arrange(); }
}
function to3d(v) {
  const S = sets.get(v.set), t = new Date(S.times[v.frame]).toISOString(), c = EYE[S.cam || 'soho'];
  if (S.ai) { tell({type: 'see3d', key: String(S.id || v.set).split('-')[1]}); return; }
  tell({type: 'see3d', hash: `v1-d${t.replace(/\D/g, '')}${S.d3 ? '-o' + S.d3 : ''}-c${c}`, craft: S.craft,
    line: `From ${FROM[S.craft]} frames, ${t.slice(0, 10)} ${t.slice(11, 16)} UTC. ` + (S.d3 ? 'Its comet is picked.' : S.fresh ? 'No comet is marked in these frames.' : 'This comet is not on the 3D map. It was watched too briefly for a published orbit.') + (c === 'c3' ? ' The frames are camera C2. This view is the wider C3.' : '')});
}
const HINTS = [
  ['Play the frames. A comet moves in a straight line, a little each frame.', 'Play', () => toggle()],
  ['Draw around anything that moves like that.', 'Draw', () => { tab = 'Circle'; tools(); }],
  ['Read how far to trust the answer. The test misses real comets, and noise can fool it.', 'Test it', () => { tab = 'Circle'; tools(); }],
  ['Found one? It is unexplained until it is checked against known reports. Reporting it is your step.', 'Start again', () => { hint = 0; guide(); }]];
function guide() {
  const g = $('guide'); g.hidden = !looking || !views.length || hint < 0; if (g.hidden) return;
  const [t, name, go] = HINTS[hint];
  g.replaceChildren(el('p', {}, el('b', {textContent: `${hint + 1} of ${HINTS.length}. `}), t), el('div', {}, el('button', {textContent: name, onclick: go}), ...(hint < HINTS.length - 1 ? [el('button', {textContent: 'Next step', onclick: () => { hint++; guide(); }})] : []), el('button', {textContent: 'Hide steps', onclick: () => { hint = -1; arrange(); }})));
}
$('craft').onchange = e => { craft = e.target.value; drawLib(); };
/* verdicts copied from the old page: one line each, a note may run over several lines */
function bringIn(text) {
  const all = readNotes(), ids = new Set([...sets.values()].map(S => S.finder).filter(Boolean)), got = []; let cur = null, kept = 0;
  for (const l of text.split(/\r?\n/)) {
    const m = l.match(/^\s*(\S+) \(.*?\): (Looks like a comet|Not a comet|Not sure|no verdict)(?:\. (.*))?$/);
    if (m) { cur = ids.has(m[1]) ? {id: m[1], v: Object.keys(VERDICT).find(k => VERDICT[k] === m[2]) || '', note: m[3] || ''} : null; if (cur) got.push(cur); } else if (cur) cur.note += '\n' + l;
  }
  for (const {id, v, note} of got) { if (all[id]?.v || all[id]?.note) { kept++; continue; } if (v || note.trim()) all[id] = {v, note: note.trim(), at: Date.now()}; }
  notes = all; const saved = saveNotes(); drawLib(); if (views.length) panel();
  return !got.length ? 'No verdicts were found in that text.' : `${saved ? 'Brought in' : 'Shown until you close the page, because this browser would not keep them:'} ${got.length - kept}.` + (kept ? ` Left ${kept} as they were, because you already have a verdict here.` : '');
}
$('oldgo').onclick = () => { $('oldmsg').textContent = bringIn($('oldtext').value); };
addEventListener('message', e => {
  if (e.source !== parent || e.data?.tool !== 'comet') return;
  if (e.data.type === 'sleep') { // hidden: stop, save, and give back the memory of pictures not on show
    for (const v of views) v.playing = false; playIcon(); clearTimeout(saveTimer); const d = save(); if (d.views.length) { last = d; keepSlot(d); } saveWork();
    asleep = true; for (const [k, l] of layers) if (!needed.has(k)) { layers.delete(k); layerBytes -= l.full.byteLength + l.half.byteLength; }
  } else if (e.data.type === 'wake') { asleep = false; notes = readNotes(); dropGone(); if ($('lib').open) drawLib(); arrange(); }
  else if (e.data.type === 'set') openNamed(String(e.data.id));
});
function begin() {
  if (!looking) $('finpart').after($('freshpart'), $('daypart')); // fresh frames come first only when looking for comets
  if (views.length) { tell({type: 'ready'}); return; }
  const id = ASK.get('set'); if (id) openNamed(id); else openLib(); tell({type: 'ready'});
}
async function openNamed(id) { // a set picked on the page around this one
  if (!sets.has(id) && FARID.test(id)) { if (!$('lib').open) openLib(); await openFar(id, $('libmsg')); return; }
  if (!sets.has(id)) { if (!$('lib').open) openLib(); return; }
  if (views.length) change(); if ($('lib').open) $('lib').close(); pickSet(id);
}

/* ---- start ---- */
async function start(d) {
  const list = await (await fetch('sets.json')).json();
  for (const id of ORDER) { const s = list.find(x => x.id === id); if (!s) continue;
    sets.set(id, {name: id, turned: !!s.turned, dir: 'sets/' + id, note: NOTE[id], craft: 'soho', d3: D3[id], n: s.frames.length, W: 1024, H: 1024, mx: s.mx, k: s.k, sizes: s.sizes, total: s.bytes, got: 0, have: [], times: s.frames.map(f => Date.parse(f.t + 'Z')), truth: s.frames.map(f => f.p), mid: s.turned ? [1023 - MID[0], 1023 - MID[1]] : MID, disc: DISC}); }
  try { const r = await fetch('finder.json'); if (r.ok) for (const [i, s] of (await r.json()).entries()) {
    const day = (s.frames.find(f => f.p) || s.frames[0]).t.slice(0, 10), id = 'f-' + s.id;
    sets.set(id, {finder: s.id, craft: s.cam === 'ccor2' ? 'solar1' : 'goes19', rank: i + 1, name: `Track ${i + 1}`, label: KIND[s.label] ? s.label : 'unexplained', score: s.score, day, camera: s.camera, cam: s.cam, dir: 'finder/' + s.id, who: s.name || '', note: s.note || '', n: s.frames.length, W: s.W, H: s.H, mx: s.mx, k: s.k, sizes: s.sizes, total: s.bytes, got: 0, have: [], times: s.frames.map(f => Date.parse(f.t + 'Z')), truth: s.frames.map(f => f.p), guess: s.frames.map(f => f.g), rep: s.frames.map(f => f.r), mid: s.mid, disc: {ccor1: 230, ccor2: 150}[s.cam] || 0});
  } else finderGone = true; } catch { finderGone = true; }
  try { const r = await fetch('dots.json?v=20261228b'); if (r.ok) for (const s of await r.json()) sets.set(s.id, {finder: s.id, ai: true, beat: s.beat, of: s.of, craft: s.craft, name: s.name, label: 'ai', score: s.score, day: s.frames[0].t.slice(0, 10), camera: s.camera, cam: s.cam, dir: s.dir, who: '', note: s.note, n: s.frames.length, W: s.W, H: s.H, mx: s.mx, k: s.k, sizes: s.sizes, total: s.bytes, got: 0, have: [], times: s.frames.map(f => Date.parse(f.t + 'Z')), truth: s.frames.map(f => f.p), mid: s.mid, disc: {ccor1: 230, ccor2: 150}[s.cam]}); } catch {}
  try { const r = await fetch('extra.json'); if (r.ok) for (const s of await r.json()) sets.set(s.id, {name: s.name, craft: s.craft, camera: s.camera, cam: s.cam, fresh: s.label === 'fresh', d3: D3[s.id], dir: 'extra/' + s.id, note: s.note, n: s.frames.length, W: s.W, H: s.H, mx: s.mx, k: s.k, sizes: s.sizes, total: s.bytes, got: 0, have: [], times: s.frames.map(f => Date.parse(f.t + 'Z')), truth: s.label === 'fresh' ? [] : s.frames.map(f => f.p), mid: s.mid, disc: {ccor1: 180, ccor2: 150, cor2: 80, cor2b: 110}[s.cam] || DISC}); } catch {}
  try { last = mend(JSON.parse(localStorage.getItem(KEY))); } catch {}
  if (!Array.isArray(last?.views)) last = null;
  moveOld();
  try { notes = JSON.parse(localStorage.getItem(NOTES)) || {}; } catch {}
  if (!last?.views?.length) last = null;
  const carry = d?.v === 2 && d.views?.length ? d : ASK.get('resume') ? last : null; if (carry) await fetchFar(carry);
  // blank on every visit; only a refresh while the page is open carries the open sets over
  if (d?.v === 2 && d.views?.length) { const keepLast = last; last = mend(d); reopen(); past = []; last = keepLast; }
  else if (ASK.get('resume') && last && sameCraft(last)) { const keepLast = last; reopen(); past = []; last = keepLast; }
  arrange(); requestAnimationFrame(tick); begin();
  if (unkept) warnKeep();
  const lost = carry ? farIds(carry).length : 0; if (lost) $('libmsg').textContent = `${lost} of your open sets did not load. The photo store did not answer. Reload the page to try again.`;
}
const go = d => start(d).catch(e => { $('stage').replaceChildren(el('p', {className: 'empty', textContent: 'The list of sets did not load. Reload the page. (' + e.message + ')'})); });
if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data);
}
