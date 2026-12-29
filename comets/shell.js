/* The page around the two tools. Five places, always one tap away: the 3D map (where it opens, on today), photos not searched yet, dots an AI flagged, known comets, and what changed lately. Up to 3 sets of photos can be open beside them, each in its own frame. */
{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
const NAME = {soho: 'SOHO', goes19: 'GOES-19', solar1: 'SOLAR-1', stereoa: 'STEREO-A', stereob: 'STEREO-B'}, DO = {frames: 'Photos', look: 'Look', space: '3D map'}, MOST = 3, PLACES = {map: '3D map', fresh: 'Unsearched photos', dots: 'Dots flagged by AI', known: 'Known comets', news: 'Updates'};
const store = {get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
const map = {slot: 0, kind: 'space', craft: '', since: Date.now()}; // the one 3D map. It keeps its moment while you are elsewhere, and a reload brings it back to today
let C = null, views = [], now = null, place = 'map', waiting = null, doomed = null; // now: the map or the open photos on show, or null for a list. place: the last of the five places
const title = v => v.craft ? NAME[v.craft] : v === map ? 'All comets' : 'Any pictures';
const post = (v, m) => v.kind === 'space' ? tell3(v, m) : v.frame?.contentWindow?.postMessage({tool: 'comet', ...m}, '*');
const remember = () => { if (views.length) store.set('comet-tool-views', views.map(({slot, kind, craft}) => ({slot, kind, craft}))); };

function mount(v) { // a view loads the first time it is shown
  if (v.kind === 'space') { v.since ||= Date.now(); space(); return; }
  if (v.frame) return;
  const q = new URLSearchParams({slot: v.slot, do: v.kind, craft: v.craft || ''}); if (v.set) q.set('set', v.set); if (v.resume) q.set('resume', 1);
  const dir = 'frames/', f = v.frame = el('iframe', {title: `${title(v)}, ${DO[v.kind]}`}); f.allow = 'clipboard-write; web-share'; v.ready = false; v.got = v.all = 0; v.bad = ''; v.since = Date.now();
  const byAddress = () => { f.src = dir + 'index.html?' + q; };
  if (v.plain) byAddress(); $('stack').hidden = false; f.classList.add('on'); $('stack').append(f); if (!v.plain) fill(v, f, dir, '?' + q).catch(e => { console.warn(e); if (v.frame === f) { v.plain = true; byAddress(); } });
}
/* Some apps show a page inside a page as plain black. So the tool's own page is read the way the list of spacecraft is, and written into an empty frame. If that is refused, the frame opens its address instead. */
async function fill(v, f, dir, ask) {
  const at = new URL(dir, document.baseURI).href, r = await fetch(dir + 'index.html'); if (!r.ok) throw Error('page ' + r.status);
  const page = (await r.text()).replace(/(<(?:script|link)\b[^>]*?\s(?:src|href)=")(?!https?:|data:|#|\/)/g, (m, a) => a + at); if (v.frame !== f) return;
  const d = f.contentDocument; if (!d) throw Error('empty frame is closed to this page');
  d.open(); d.write(page.replace(/<head[^>]*>/, m => m + '<script>(' + first + ')(' + JSON.stringify({at, ask, code: ''}).replace(/</g, '\\u003c') + ')<\/script>')); d.close();
}
/* runs first inside the frame: right addresses for its files, and word on how far it is */
function first(o) {
  window.__ask = o.ask; window.__code = o.code; let all = 0, got = 0; const say = m => parent.postMessage({tool: 'comet', ...m}, '*'), get = window.fetch.bind(window), W = window.Worker;
  window.fetch = (u, x) => { all++; say({type: 'load', got, all}); const lost = () => say({type: 'oops', text: `The file ${u} did not load`});
    return get(new URL(u, o.at).href, x).then(r => { if (!r.ok) lost(); else { const json = r.json.bind(r); r.json = () => json().then(j => { got++; say({type: 'load', got, all}); return j; }); } return r; }, e => { lost(); throw e; }); };
  window.Worker = function (u, x) { return new W(new URL(u, o.at).href, x); };
  addEventListener('error', e => { const lost = e.target?.tagName === 'SCRIPT'; if (lost || (e.message && !/ResizeObserver/.test(e.message))) say({type: 'oops', text: lost ? `The file ${e.target.src.split('/').pop()} did not load` : e.message}); }, true);
  const cry = console.error.bind(console); console.error = (...a) => { say({type: 'oops', text: a.map(x => x?.message || x).join(' ')}); cry(...a); };
  addEventListener('unhandledrejection', e => say({type: 'oops', text: String(e.reason?.message || e.reason)}));
}
/* ---- 3D, built in ---- */
let S3 = null; // the one 3D viewer: host, api once it is open, ready once something is drawn
function space() {
  if (S3) return; const host = el('div', {id: 'space3'}), me = S3 = {host, api: null, ready: false, got: 0, all: 0, bad: '', shown: null}; $('stack').hidden = false; host.classList.add('on'); $('stack').append(host);
  const tell = m => { if (S3 !== me) return; if (m.type === 'dot') { if (m.go === 'overlay') overlay(m.key, 'map'); else dotPhotos(m.key); return; } if (m.type === 'load') { me.got = m.got; me.all = m.all; } else if (!me.ready) me.bad ||= String(m.text).slice(0, 160).replace(/\.?$/, '.'); waitLine(); };
  const begin = () => {
    if (S3 !== me) return; try { me.api = openSpace(host, 'https://joshfry.art/comets/', tell, news); } catch (e) { console.error(e); tell({type: 'oops', text: e.message}); return; }
    me.api.base.then(code => { me.base = code; if (now?.kind === 'space') go3(now); let n = 0; const look = () => { if (S3 !== me || me.ready) return; if (now?.kind !== 'space') { setTimeout(look, 300); return; }
      let lit = false; try { lit = me.api.seen(); } catch (e) { me.bad ||= e.message; } if (lit || ++n === 12) { me.ready = true; if (!lit) { now.note = '3D may be blank. Please send a picture of this line. ' + me.api.plain(); now.hold = Date.now() + 9e8; draw(); } waitLine(); } else setTimeout(look, 300); }; setTimeout(look, 60); }).catch(e => tell({type: 'oops', text: e.message}));
  };
  if (window.openSpace) begin(); else { const s = el('script', {src: 'space/builtin.js?v=20261229b'}); s.onload = begin; s.onerror = () => { s.remove(); tell({type: 'oops', text: 'The file builtin.js did not load'}); }; document.head.append(s); }
}
function go3(v) { if (!S3?.base) return; S3.shown = v; S3.api.viewer.openCode(v.code || S3.base); S3.was = ''; } // puts a view's own moment on the one viewer
function tell3(v, m) { if (m.type === 'go') { v.code = m.hash; if (v === now) go3(v); } else if (m.type === 'wake') go3(v); else if (m.type === 'sleep' && S3?.base) { S3.api.rest(); if (S3.shown === v) v.code = S3.api.viewer.code(); S3.shown = null; } }
setInterval(() => { // which moment is on show
  const v = now; if (v?.kind !== 'space' || !S3?.base || S3.shown !== v) return; const c = S3.api.viewer.code(), f = Object.fromEntries(c.split('-').map(s => [s[0], s.slice(1)])), at = [v.slot, f.v, f.d.slice(0, 12), f.c || 'c3', f.o || ''].join();
  if (at !== S3.was) { S3.was = at; hear(v, {type: 'at', code: c, tab: +f.v, d: f.d, cam: f.c || 'c3'}); }
}, 400);
function light() { for (const o of views) o.frame?.classList.toggle('on', o === now); S3?.host.classList.toggle('on', now?.kind === 'space'); }
function again(v) { if (v.kind === 'space') { S3?.host.remove(); S3 = null; v.since = Date.now(); space(); draw(); return; } v.frame?.remove(); v.frame = null; v.plain = !v.plain; mount(v); v.frame.classList.add('on'); draw(); }
function waitLine() { // what a view is doing until it has something to show, so it is never plain black
  const v = now?.kind === 'space' && S3 ? {...S3, kind: 'space', since: now.since} : now, on = !!v && !v.ready; $('load').hidden = !on; if (!on) return; const s = Math.round((Date.now() - v.since) / 1000), slow = !!v.bad || s >= 25;
  $('loadt').textContent = v.bad ? `${DO[v.kind]} did not show` : `Loading ${DO[v.kind]}`;
  $('loadp').textContent = (v.bad ? v.bad + ' ' : '') + (v.all ? `${v.got} of ${v.all} files in. ` : '') + (v.bad ? '' : v.kind === 'space' ? 'The first time takes longest. ' : '') + (s >= 3 ? `${s} seconds.` : '');
  $('loadb').hidden = !slow;
}
setInterval(waitLine, 500);
const pushed = at => { try { history.pushState(at, ''); } catch {} };
function show(v, back) { // v: the map, open photos, or null for the list at `place`
  if (now && now !== v) post(now, {type: 'sleep'});
  const was = now; now = v; if (v === map) place = 'map'; if (v) { mount(v); if (was !== v) post(v, {type: 'wake'}); }
  light(); draw(); if (!back) { pushed(v && v !== map ? {at: 'view', slot: v.slot} : {at: place}); $('say').textContent = v && v !== map ? `${title(v)}, ${DO[v.kind]}` : PLACES[place]; }
}
function go(to, back) { if (to === place && (to === 'map' ? now === map : !now)) return; place = to; if (to !== 'map') $('start').scrollTop = 0; show(to === 'map' ? map : null, back); if (to === 'fresh') days(); }
function draw() {
  $('start').hidden = !!now; $('stack').hidden = !now; $('bar').hidden = !views.length; document.documentElement.style.setProperty('--top', views.length ? '96px' : '52px');
  for (const b of $('nav').querySelectorAll('button')) b.setAttribute('aria-pressed', (now === map || !now) && b.dataset.to === place);
  for (const k of ['fresh', 'dots', 'known', 'news']) $('in-' + k).hidden = k !== place;
  $('tabs').replaceChildren(...views.map(v => {
    const go = el('button', {className: 'go', onclick: () => show(v)}, el('b', {textContent: title(v)}), el('span', {textContent: DO[v.kind]})), on = v === now; go.setAttribute('aria-pressed', on);
    return el('div', {className: 'tab' + (on ? ' on' : '')}, go, ...(on ? [el('button', {className: 'x', ariaLabel: 'Close these photos', onclick: () => ask(v)}, icon('m6 6 12 12M18 6 6 18'))] : []));
  }));
  waitLine(); const v = now === map ? map : null; $('line').textContent = v?.note || ''; $('play').hidden = !v?.day; $('shut').hidden = !v?.note; $('note').hidden = !(v && (v.note || v.day)); $('from').hidden = !(v?.note && v.back); $('from').textContent = v?.back?.kind ? 'Back to photos' : 'Back to AI dots';
  const old = store.get('comet-tool-views'), kept = Array.isArray(old) && !views.length ? old.filter(o => DO[o?.kind] && o.kind !== 'space' && (!o.craft || NAME[o.craft])).slice(0, MOST) : [], n = place === 'news' || place === 'dots' ? 0 : kept.length;
  $('back').hidden = !n; if (n) { $('back').replaceChildren('Open the photos I had open last time', el('small', {textContent: kept.map(o => `${title(o)}, ${DO[o.kind]}`).join('. ')})); $('back').onclick = () => { views = kept.map((o, i) => ({slot: [1, 2, 3].includes(o.slot) ? o.slot : i + 1, kind: o.kind, craft: o.craft || '', resume: true})); show(views[0]); }; }
}
function ask(v) { if (v.own) { doomed = v; $('sure').showModal(); } else close(v); }
function close(v) { // closing goes back to the place you came from
  const i = views.indexOf(v); if (i < 0) return; views.splice(i, 1); v.frame?.remove(); remember();
  if (now !== v) { draw(); return; } now = null; show(place === 'map' ? map : null, true); $('say').textContent = `Closed. ${PLACES[place]}`; if (place === 'fresh') lists();
}
function see(o) { // o: code, and maybe craft and note. Puts a moment on the 3D map and goes there
  Object.assign(map, {craft: o.craft || '', note: o.note || '', code: o.code, back: o.back || null, noted: o.code.slice(4, 16), hold: Date.now() + 1500, day: null}); if (now === map) go3(map); show(map);
}
function add(o) { // o: kind, craft, and maybe set
  const same = views.find(v => v.kind === o.kind && v.craft === o.craft);
  if (same) { if (o.set) post(same, {type: 'set', id: o.set}); show(same); remember(); return same; }
  if (views.length >= MOST) { waiting = o; fulls(); $('full').showModal(); return null; }
  const v = {...o, slot: [1, 2, 3].find(n => !views.some(v => v.slot === n))}; views.push(v); remember(); show(v); return v;
}
function fulls() { $('fulls').replaceChildren(...views.map(v => el('button', {textContent: `Close ${title(v)}, ${DO[v.kind]}` + (v.own ? ' (your own pictures are in it)' : ''), onclick: () => { const o = waiting; waiting = null; $('full').close(); close(v); if (o) add(o); }}))); }
for (const b of $('nav').querySelectorAll('button')) b.onclick = () => go(b.dataset.to);
$('again').onclick = () => { if (now) again(now); }; $('anyway').onclick = () => { if (now) { (now.kind === 'space' ? S3 : now).ready = true; waitLine(); } };
$('fullx').onclick = () => { waiting = null; $('full').close(); };
$('surey').onclick = () => { $('sure').close(); if (doomed) close(doomed); doomed = null; }; $('suren').onclick = () => { doomed = null; $('sure').close(); };
$('from').onclick = () => { const b = map.back; if (b && views.includes(b)) show(b); else { go('dots'); toCard(); } };
$('shut').onclick = () => { if (now) now.note = ''; draw(); };
$('play').onclick = () => { if (now?.day) add({kind: 'frames', craft: now.dayCraft, set: now.day}); };
addEventListener('popstate', e => { const s = e.state; if (!s && /^#v/i.test(location.hash)) return; const v = s?.at === 'view' && views.find(v => v.slot === s.slot); if (v) show(v, true); else { const to = PLACES[s?.at] ? s.at : place; place = to; show(to === 'map' ? map : null, true); if (to === 'fresh') days(); if (to === 'dots') toCard(); } });
document.addEventListener('visibilitychange', () => { // a page left open overnight: if nobody moved the date, it follows the day
  if (document.hidden || !S3?.base) return; const was = S3.base.match(/-d(\d{17})/)?.[1], t = stamp(); if (!was || was.slice(0, 8) === t.slice(0, 8)) return;
  const code = (S3.shown === map ? S3.api.viewer.code() : map.code) || S3.base, still = code.includes('-d' + was.slice(0, 12)); S3.base = S3.base.replace(was, t); if (still) { map.code = code.replace(/-d\d{17}/, '-d' + t); if (now === map) go3(map); }
});
addEventListener('message', e => {
  const m = e.data, v = views.find(v => v.frame && v.frame.contentWindow === e.source); if (!v || m?.tool !== 'comet') return; hear(v, m);
});
function hear(v, m) {
  if (m.type === 'load') { v.got = m.got; v.all = m.all; waitLine(); }
  else if (m.type === 'oops') { if (!v.ready) { v.bad = String(m.text).slice(0, 160).replace(/\.?$/, '.'); waitLine(); } }
  else if (m.type === 'blank') { v.bad ||= `It loaded but drew nothing. Picture size ${m.w} by ${m.h}. ${String(m.more || '').slice(0, 160)}.`; waitLine(); }
  else if (m.type === 'ready') { v.ready = true; v.bad = ''; waitLine(); if (v !== now) post(v, {type: 'sleep'}); }
  else if (m.type === 'own') v.own = !!m.own;
  else if (m.type === 'see3d' && m.key) dot3(m.key, v);
  else if (m.type === 'see3d') see({craft: m.craft, code: String(m.hash), note: String(m.line)});
  else if (m.type === 'at') {
    v.code = m.code; if (v.note && m.d.slice(0, 12) !== v.noted && Date.now() > (v.hold || 0)) v.note = '';
    const craft = C && Object.keys(C.craft).find(k => C.craft[k].cam3 === m.cam), day = m.d.slice(0, 8), T = s => s.replace(/\D/g, '').slice(0, 12);
    const on = m.tab === 1 && craft ? C.craft[craft].sets.filter(s => T(s.t0).slice(0, 8) <= day && T(s.t1).slice(0, 8) >= day) : [], at = m.d.slice(0, 12);
    const best = on.find(s => T(s.t0) <= at && T(s.t1) >= at) || on[0]; v.day = best?.id || null; v.dayCraft = craft; if (v === now) draw();
  }
}

/* ---- the lists: every number comes from a file ---- */
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), when = s => `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`, many = (n, w) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`;
const dated = s => `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}` + (s.slice(0, 4) === String(new Date().getFullYear()) ? '' : `, ${s.slice(0, 4)}`), stamp = (t = Date.now()) => new Date(t).toISOString().replace(/\D/g, ''), fromT = t => new Date((t + 9412.5) * 864e5).toISOString(); // t counts days from JD 2450000
const kinds = (...rows) => rows.map(([h, ...kids]) => el('section', {}, el('h2', {textContent: h}), ...kids)), P = (t, c = '') => el('p', {textContent: t, className: c});
function row(k) {
  const c = C.craft[k], fresh = c.sets.filter(s => s.kind === 'fresh').length, known = c.sets.length - fresh;
  const act = (name, small, f) => el('button', {onclick: () => { store.set('comet-tool-craft', k); f(); }}, name, el('small', {textContent: small}));
  const d = el('details', {}, el('summary', {}, el('span', {}, el('b', {textContent: NAME[k] + (k === 'solar1' ? ', also called SWFO-L1' : '')}), el('small', {textContent: [known ? many(known, 'set') + ' of photos' + (c.more ? ' and 2,000 more comets' : '') : 'No photos with a comet marked', c.pics && many(c.pics, 'picture') + ' in 3D'].filter(Boolean).join(', ')})), icon('m6 9 6 6 6-6')),
    el('div', {className: 'do'},
      ...(known || c.more ? [act('Play photos', `${many(known, 'set')} with a comet or a track marked.${c.more ? ' About 2,000 more of NASA’s known comets are in its list.' : ''}`, () => add({kind: 'frames', craft: k}))] : []),
      act('See in 3D', `Through its camera, ${when(c.seen0 > c.from ? c.seen0 : c.from)} to ${(q => new Date(q) > new Date() ? 'today' : when(q))(c.seen1 < c.to ? c.seen1 : c.to)}. ` + (c.pics ? `${many(c.pics, 'real picture')}, ${c.poor} marked poor.` : 'Worked out from orbits, no real pictures.'), () => see({craft: k, code: c.look3}))));
  d.addEventListener('toggle', () => { if (d.open) for (const o of $('crafts').children) if (o !== d) o.open = false; }); return d;
}

/* ---- photos not searched yet ---- */
const STORE = 'https://joshfryart.github.io/comet-photos/', CAM = {C2: 'soho', CCOR1: 'goes19', CCOR2: 'solar1'};
const soon = (u, ms = 6000) => fetch(u, window.AbortSignal?.timeout ? {signal: AbortSignal.timeout(ms)} : {}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
let U = null, done = {}, daily = null, asked = 0, all = false; // U: the weekly file. done: days our finder has searched. daily: the newest photos, or false when the store can't be reached
const looked = () => store.get('comet-tool-looked') || {}, mark = (id, n) => { const l = looked(); if (n) l[id] = n; else delete l[id]; store.set('comet-tool-looked', l); lists(); };
async function days() { // read again after 10 minutes, since photos come in 4 times a day
  if (Date.now() - asked < 6e5 && daily) return; asked = Date.now(); if (!daily) daily = null; lists();
  try { const j = await soon(STORE + 'daily/index.json?' + Math.floor(asked / 6e5), 20000); daily = j.days.flatMap(d => d.blocks.map(b => { const day = `${d.day.slice(0, 4)}-${d.day.slice(4, 6)}-${d.day.slice(6)}`; return {id: `day-${d.day}-${b.h}`, craft: 'soho', day, part: b.h, n: b.t.length}; })).sort((a, b) => a.id < b.id ? 1 : -1); } catch (e) { console.warn(e); daily ||= false; } lists();
}
function photo(o) {
  const l = looked()[o.id], r = (U?.reports || []).filter(r => r.day === o.day && CAM[r.cam] === o.craft).reduce((a, r) => a + r.n, 0), hour = h => String(h).padStart(2, '0') + ':00', name = dated(o.day) + (o.part == null ? '' : `, ${hour(o.part * 6)} to ${hour(o.part * 6 + 6)} UTC`);
  return el('div', {className: 'photo'}, el('span', {}, el('b', {textContent: name}), el('small', {textContent: `${NAME[o.craft]}, ${many(o.n, 'photo')}.` + (r ? ` Other people sent ${many(r, 'comet report')} for this day and camera, not confirmed.` : '')})),
    ...(l === 2 ? [el('button', {textContent: 'Put back', ariaLabel: `Put back ${NAME[o.craft]} ${name}`, onclick: () => mark(o.id, 0)})] : [...(l ? [el('button', {textContent: 'Done', ariaLabel: `Done with ${NAME[o.craft]} ${name}`, onclick: () => mark(o.id, 2)})] : []), el('button', {textContent: l ? 'Look again' : 'Look', className: l ? '' : 'main', ariaLabel: `Look at ${NAME[o.craft]} ${name}`, onclick: () => { mark(o.id, 1); add({kind: 'look', craft: o.craft, set: o.id}); }})]));
}
function lists() {
  if (!C) return; const l = looked(), left = o => l[o.id] !== 2 && !done[o.craft]?.includes(o.day), others = Object.keys(NAME).flatMap(k => C.craft[k].sets.filter(s => s.kind === 'fresh').map(s => ({id: s.id, craft: k, day: s.t0.slice(0, 10), n: s.n}))).sort((a, b) => a.day < b.day ? 1 : -1);
  const now_ = (daily || []).filter(left), some = all ? now_ : now_.slice(0, 4), mine = [...(daily || []), ...others].filter(o => l[o.id] === 2), was = $('mine')?.open;
  $('fresh').replaceChildren(...kinds(
    ['New from SOHO', P('Added about 4 times a day, newest first.', 'dim'), ...(daily === null ? [P('Loading the list')] : daily === false ? [P('The new photos did not load.'), el('button', {textContent: 'Try again', onclick: () => { asked = 0; days(); }})] : some.length ? some.map(photo) : [P('You have looked at all of them.')]), ...(now_.length > some.length ? [el('button', {className: 'more', textContent: `Show all ${now_.length}`, onclick: () => { all = true; lists(); }})] : [])],
    ['Other days and spacecraft', ...(others.filter(left).length ? others.filter(left).map(photo) : [P('You have looked at all of them.')])]),
    ...(mine.length ? [el('details', {id: 'mine', open: !!was}, el('summary', {}, el('span', {}, el('b', {textContent: 'Done by you'}), el('small', {textContent: many(mine.length, 'set')})), icon('m6 9 6 6 6-6')), ...mine.map(photo))] : []));
}

/* ---- dots an AI flagged: unexplained, never called comets ---- */
let AI = [], at3 = [], lastDot = ''; // the cards, and what was measured about each dot for the map
const keyOf = o => o.cams[0].set.split('-')[1], SAW = {clear: 'clear', weak: 'weak', blank: 'no clear sign', none: 'took no photos then', cant: 'can’t tell', no: 'not checked'};
const seenBy = d => d.goes === 'clear' && d.soho === 'clear' ? 'Clear in 3 cameras' : d.goes === 'clear' ? 'Clear in 2 cameras' : d.goes === 'weak' ? 'Clear in 1 camera, weak in a 2nd' : 'Clear in 1 camera only';
async function dot3(key, back) { // the 3D map, with this dot on it, at the middle of its own hours
  lastDot = key; await dotsIn; const d = at3.find(d => d.key === key); if (!d) { see({code: `v0-d${stamp()}`, note: 'The places of the AI dots did not load. Reload the page to try again.'}); return; }
  see({code: `v0-d${stamp(Date.parse(fromT(d.tm)))}-k${key}`, back: back || {at: 'dots'}, note: `${d.title} dot, flagged by AI. ${seenBy(d)}. ` + (d.D ? 'Its distance is measured.' : 'Its distance is not known, only its direction.')});
}
function dotPhotos(key) { const o = AI.find(o => keyOf(o) === key), c = o?.cams[0]; if (c) { lastDot = key; add({kind: 'frames', craft: c.craft, set: c.set}); } }
function overlay(key, from) { try { history.replaceState(history.state, '', `#${from}-${key}`); } catch {} location.href = `overlay/#${key}`; } // the address remembers where you were, so Back returns there
function toCard() { const c = lastDot && document.getElementById('dot-' + lastDot); if (!c) return; const more = c.closest('details'); if (more) more.open = true; c.scrollIntoView({block: 'start'}); }
function dotCard(o, label, tag) {
  const utc = s => `${dated(s)}, ${s.slice(11, 16)}`, a = o.cams[0], day = a.t0.slice(0, 10) === a.t1.slice(0, 10), of = o.title.replace(', 2026', '');
  const k = keyOf(o), d = at3.find(d => d.key === k);
  return el('div', {className: 'dot', id: 'dot-' + k}, el(tag, {textContent: o.title}), P(label + '.', 'ai'), P(`${a.t0.slice(11, 16)} to ${day ? a.t1.slice(11, 16) : utc(a.t1)} UTC. ${o.sure}`),
    ...(d ? [el('div', {className: 'eyes'}, el('b', {textContent: seenBy(d)}), el('small', {textContent: `SOLAR-1 clear. GOES-19 ${SAW[d.goes]}. SOHO C3 ${SAW[d.soho]}.`}))] : []), ...(o.but ? [P(o.but, 'dim')] : []),
    el('div', {className: 'adds'}, ...o.cams.map(c => el('figure', {}, el('img', {src: c.pic, width: 61, height: 61, loading: 'lazy', alt: `${c.n} ${NAME[c.craft]} photos added together. The dot is in the middle.`}), el('figcaption', {textContent: `${c.n} ${NAME[c.craft]} photos added. The dot is in the middle.`})))),
    el('div', {className: 'do'}, ...(d ? [el('button', {ariaLabel: `See the ${of} dot in 3D`, onclick: () => dot3(k)}, 'See it in 3D', el('small', {textContent: d.D ? `Distance measured: about ${d.D.toFixed(2)} times Earth to Sun.` : 'Only its direction. The distance is not known.'})),
      ...(d.goes === 'none' ? [] : [el('button', {ariaLabel: `Overlay the cameras, ${of} dot`, onclick: () => { lastDot = k; overlay(k, 'dots'); }}, 'Overlay the cameras', el('small', {textContent: 'SOLAR-1, GOES-19 and SOHO, lined up on the stars, never on the dot.'}))])] : []), ...o.cams.map(c => el('button', {ariaLabel: `Open ${NAME[c.craft]} photos, ${of} dot`, onclick: () => add({kind: 'frames', craft: c.craft, set: c.set})}, `Open ${NAME[c.craft]} photos`, el('small', {textContent: `${many(c.n, 'photo')}, ${c.mb} MB. A ring marks the dot.`})))));
}
let dotsIn = null; const dots = () => dotsIn = dots_();
async function dots_() {
  try { const [d, a] = await Promise.all([soon('dots.json?v=20261229b', 20000), soon('space/dots3d.json?v=20261229b', 20000).catch(e => { console.warn(e); return []; })]); AI = d.dots; at3 = a; const now_ = d.dots.filter(o => !o.old), old = d.dots.filter(o => o.old);
    $('dots').replaceChildren(...now_.map(o => dotCard(o, d.label, 'h2')), ...(old.length ? [el('details', {id: 'olddots'}, el('summary', {}, el('span', {}, el('b', {textContent: `${old.length} more dots`}), el('small', {textContent: 'August to October 2026, flagged by AI too'})), icon('m6 9 6 6 6-6')), ...old.map(o => dotCard(o, d.label, 'h3')))] : []));
  } catch (e) { console.warn(e); $('dots').replaceChildren(P('The list did not load.'), el('button', {textContent: 'Try again', onclick: dots})); }
}

/* ---- updates: what the weekly check found ---- */
const news = Promise.allSettled([soon(STORE + 'updates/updates.json', 4000), soon('updates.json')]).then(a => a.map(r => r.value).filter(u => u?.v === 1).sort((a, b) => a.made < b.made ? 1 : -1)[0] || null); // the newer of the weekly file and the copy that came with this page
function updates() {
  if (!U) { $('news').replaceChildren(P('The updates did not load. Reload the page to try again.')); return; }
  const old = (Date.now() - Date.parse(U.made)) / 864e5, stale = [['nasa', 'NASA’s comet list'], ['paths', 'the spacecraft paths'], ['hunters', 'the comet reports']].filter(([k]) => !U.read[k] || Date.parse(U.made) - Date.parse(U.read[k]) > 36e5).map(([k, n]) => `${n}${U.read[k] ? `, last read ${dated(U.read[k])}` : ''}`);
  const byCam = {}; for (const r of U.reports) byCam[r.cam] = (byCam[r.cam] || 0) + r.n; const total = Object.values(byCam).reduce((a, b) => a + b, 0), cams = {C2: 'SOHO C2', C3: 'SOHO C3', CCOR1: 'GOES-19', CCOR2: 'SOLAR-1'};
  const q = u => u < 10 ? u.toFixed(2) : u.toFixed(0), moved = U.comets.filter(c => !c.isNew).length, fresh = U.comets.length - moved;
  const ends = Object.entries(U.paths).map(([k, p]) => `${k === 'SWFO-L1' ? 'SOLAR-1' : k} until ${dated(fromT(p.end ?? p.t0 + (p.p.length - 1) * p.step))}`);
  $('news').replaceChildren(P(`Last check ${dated(U.made)}.` + (old > 10 ? ' That is over 10 days ago, so the weekly check has missed its turn.' : '') + (stale.length ? ` Could not be read then: ${stale.join('; ')}.` : ''), old > 10 || stale.length ? 'warn' : 'dim'), ...kinds(
    ['New comets on NASA’s list', P(U.found.length ? 'First seen in the last 60 days. Tap one to see where it is today.' : 'None first seen in the last 60 days.', 'dim'), ...(U.found.length ? [el('div', {className: 'do'}, ...U.found.map(c => el('button', {disabled: !c.map, onclick: () => see({code: `v0-d${stamp()}-o${c.slug}`, note: `${c.name}, first seen ${dated(c.first)}.`})}, c.name, el('small', {textContent: `First seen ${dated(c.first)}. Closest to the Sun ${dated(c.tp)}, at ${q(c.q)} times Earth’s distance.` + (c.map ? '' : ' Not on the map yet.')}))))] : [])],
    ['Orbits NASA worked out again', P(U.changed.length ? `${many(U.changed.length, 'comet')} in the last 30 days.` : 'None in the last 30 days.', 'dim'), ...(U.changed.length ? [el('details', {}, el('summary', {}, el('span', {}, el('b', {textContent: 'Which ones'})), icon('m6 9 6 6 6-6')), P(U.changed.join(', ')))] : []), P(U.comets.length ? `This check added ${many(fresh, 'comet')} to the 3D map and moved ${moved} to a newer orbit.` : `No comet on the 3D map needed changing since ${dated(U.base)}.`), ...(U.left ? [P(`${many(U.left, 'comet')} more will be done at the next check.`)] : [])],
    ['Reports from other comet hunters', P(total ? `${many(total, 'report')} of a possible comet, for photos taken in the last 5 weeks. The newest is for ${dated(U.lastReport)}. They are not confirmed, and two people can report the same comet.` : 'No recent reports were found.'), ...(total ? [P(Object.entries(byCam).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${cams[k] || k} ${n}`).join(', ') + '.', 'dim')] : [])],
    ['Where the spacecraft will be', P(`NASA’s paths run out: ${ends.join(', ')}. The weekly check adds more when NASA gives more.`)]),
    el('p', {className: 'dim'}, 'Read from ', el('a', {href: 'https://ssd.jpl.nasa.gov/', textContent: 'NASA’s Jet Propulsion Laboratory', target: '_blank', rel: 'noopener'}), ' and the ', el('a', {href: 'https://sungrazer.nrl.navy.mil/plain-text-reports', textContent: 'Sungrazer project’s reports', target: '_blank', rel: 'noopener'}), '.'));
}
async function start() {
  dots(); try { history.replaceState({at: /^#dots-/.test(location.hash) ? 'dots' : 'map'}, ''); } catch {} // 3D first, on today. It loads while the lists are read
  const h = () => { const c = location.hash.slice(1).toLowerCase(), k = c.match(/^(dots|map|photos)-([a-z0-9]+)$/); if (k) { lastDot = k[2]; if (k[1] === 'dots') { dotsIn.then(() => { place = 'dots'; show(null, true); toCard(); }); } else if (k[1] === 'map') dot3(k[2]); else dotsIn.then(() => dotPhotos(k[2])); return k[1] !== 'photos'; } if (!/^v[012]-d\d{17}/.test(c)) return false; map.note = ''; map.code = c; map.day = null; if (now === map) go3(map); else show(map); return true; }; addEventListener('hashchange', h); if (!h()) { if (now !== map) show(map, true); }
  soon('searched.json').then(s => { done = s.days || {}; lists(); }).catch(e => console.warn(e));
  news.then(u => { U = u; updates(); lists(); }); days();
  const r = await fetch('catalog.json'); if (!r.ok) throw Error(r.status); C = await r.json(); U = await news;
  for (const [k, n] of [['soho', 'SOHO'], ['solar1', 'SWFO-L1'], ['stereoa', 'STEREO-A']]) { const p = U?.paths?.[n], c = C.craft[k]; if (!p) continue; const e = fromT(p.end ?? p.t0 + (p.p.length - 1) * p.step).slice(0, 16); if (e > c.to) c.to = e; if (e > c.seen1) c.seen1 = e; }
  const last = store.get('comet-tool-craft'), order = Object.keys(NAME); if (NAME[last]) order.unshift(...order.splice(order.indexOf(last), 1));
  $('crafts').replaceChildren(...order.map(row)); $('crafts').children[0].open = true; lists(); draw();
}
$('own').onclick = () => add({kind: 'look', craft: ''});
start().catch(e => { $('crafts').replaceChildren(P('The list of spacecraft did not load. Reload the page to try again.')); $('fresh').replaceChildren(P('The list of photos did not load. Reload the page to try again.')); console.error(e); });
}
