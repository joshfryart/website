/* The page around the two tools: a start screen and up to 3 views. Frames views open in their own frame. 3D is built into this page: one viewer, and each 3D view is a saved moment in it. */
{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
const NAME = {soho: 'SOHO', goes19: 'GOES-19', solar1: 'SOLAR-1', stereoa: 'STEREO-A', stereob: 'STEREO-B'}, DO = {frames: 'Frames', look: 'Look', space: '3D'}, MOST = 3;
const store = {get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
let C = null, views = [], now = null, waiting = null, doomed = null; // now: the view on show, or null for the start screen
const title = v => v.craft ? NAME[v.craft] : 'All comets';
const post = (v, m) => v.kind === 'space' ? tell3(v, m) : v.frame?.contentWindow?.postMessage({tool: 'comet', ...m}, '*');
const remember = () => { if (views.length) store.set('comet-tool-views', views.map(({slot, kind, craft, code}) => ({slot, kind, craft, code}))); };

function mount(v) { // a view loads the first time it is shown
  if (v.kind === 'space') { v.since ||= Date.now(); space(); return; }
  if (v.frame) return;
  const q = new URLSearchParams({slot: v.slot, do: v.kind, craft: v.craft || ''}); if (v.set) q.set('set', v.set); if (v.resume) q.set('resume', 1);
  const dir = 'frames/', f = v.frame = el('iframe', {title: `${title(v)}, ${DO[v.kind]}`}); f.allow = 'clipboard-write'; v.ready = false; v.got = v.all = 0; v.bad = ''; v.since = Date.now();
  const byAddress = () => { f.src = dir + 'index.html?' + q; };
  if (v.plain) byAddress(); $('stack').hidden = false; f.classList.add('on'); $('stack').append(f); if (!v.plain) fill(v, f, dir, '?' + q).catch(e => { console.warn(e); if (v.frame === f) { v.plain = true; byAddress(); } });
}
/* Some apps show a page inside a page as plain black. So the tool's own page is read the way the list of spacecraft is, and written into an empty frame. If that is refused, the frame opens its address instead. */
async function fill(v, f, dir, ask) {
  const at = new URL(dir, document.baseURI).href, r = await fetch(dir + 'index.html'); if (!r.ok) throw Error('page ' + r.status);
  const page = (await r.text()).replace(/(<(?:script|link)\b[^>]*?\s(?:src|href)=")(?!https?:|data:|#|\/)/g, (m, a) => a + at); if (v.frame !== f) return;
  const d = f.contentDocument; if (!d) throw Error('empty frame is closed to this page');
  d.open(); d.write(page.replace(/<head[^>]*>/, m => m + '<script>(' + first + ')(' + JSON.stringify({at, ask, code: v.code || ''}).replace(/</g, '\\u003c') + ')<\/script>')); d.close();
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
const views3 = () => views.filter(v => v.kind === 'space');
function space() {
  if (S3) return; const host = el('div', {id: 'space3'}), me = S3 = {host, api: null, ready: false, got: 0, all: 0, bad: '', shown: null}; $('stack').hidden = false; host.classList.add('on'); $('stack').append(host);
  const tell = m => { if (S3 !== me) return; if (m.type === 'load') { me.got = m.got; me.all = m.all; } else if (!me.ready) me.bad ||= String(m.text).slice(0, 160).replace(/\.?$/, '.'); waitLine(); };
  const begin = () => {
    if (S3 !== me) return; try { me.api = openSpace(host, 'https://joshfry.art/comets/', tell); } catch (e) { console.error(e); tell({type: 'oops', text: e.message}); return; }
    me.api.base.then(code => { me.base = code; if (now?.kind === 'space') go3(now); let n = 0; const look = () => { if (S3 !== me || me.ready) return; if (now?.kind !== 'space') { setTimeout(look, 300); return; }
      let lit = false; try { lit = me.api.seen(); } catch (e) { me.bad ||= e.message; } if (lit || ++n === 12) { me.ready = true; if (!lit) { now.note = '3D may be blank. Please send a picture of this line. ' + me.api.plain(); now.hold = Date.now() + 9e8; draw(); } waitLine(); } else setTimeout(look, 300); }; setTimeout(look, 60); }).catch(e => tell({type: 'oops', text: e.message}));
  };
  if (window.openSpace) begin(); else { const s = el('script', {src: 'space/builtin.js'}); s.onload = begin; s.onerror = () => { s.remove(); tell({type: 'oops', text: 'The file builtin.js did not load'}); }; document.head.append(s); }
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
  $('loadp').textContent = (v.bad ? v.bad + ' ' : '') + (v.all ? `${v.got} of ${v.all} files in. ` : '') + (v.bad ? '' : v.kind === 'space' ? 'About 13 MB the first time. ' : '') + (s >= 3 ? `${s} seconds.` : '');
  $('loadb').hidden = !slow;
}
setInterval(waitLine, 500);
function show(v, back) {
  if (now && now !== v) post(now, {type: 'sleep'});
  const was = now; now = v; if (v) { mount(v); if (was !== v) post(v, {type: 'wake'}); }
  light();
  $('start').hidden = !!v; $('stack').hidden = !v; draw();
  if (!back) { if (v && !was) try { history.pushState({view: 1}, ''); } catch {} $('say').textContent = v ? `${title(v)}, ${DO[v.kind]}` : 'Start'; }
}
function draw() {
  $('bar').hidden = !views.length; $('start').hidden = !!now; $('stack').hidden = !now;
  $('home').setAttribute('aria-pressed', !now);
  $('tabs').replaceChildren(...views.map(v => {
    const go = el('button', {className: 'go', onclick: () => show(v)}, el('b', {textContent: title(v)}), el('span', {textContent: DO[v.kind]})), on = v === now; go.setAttribute('aria-pressed', on);
    return el('div', {className: 'tab' + (on ? ' on' : '')}, go, ...(on ? [el('button', {className: 'x', ariaLabel: 'Close this view', onclick: () => ask(v)}, icon('m6 6 12 12M18 6 6 18'))] : []));
  }));
  waitLine(); const v = now?.kind === 'space' ? now : null; $('line').textContent = v?.note || ''; $('play').hidden = !v?.day; $('shut').hidden = !v?.note; $('note').hidden = !(v && (v.note || v.day));
  const old = store.get('comet-tool-views'), n = Array.isArray(old) && !views.length ? old.length : 0;
  $('back').hidden = !n; if (n) $('back').replaceChildren(`Open my last ${n > 1 ? n + ' views' : 'view'}`, el('small', {textContent: old.map(o => `${title(o)}, ${DO[o.kind]}`).join('. ')}));
}
function ask(v) { if (v.own) { doomed = v; $('sure').showModal(); } else close(v); }
function close(v) {
  const i = views.indexOf(v); if (i < 0) return; views.splice(i, 1); v.frame?.remove(); remember();
  if (now === v) { now = null; const next = views[Math.min(i, views.length - 1)]; if (next) { now = next; mount(next); light(); post(next, {type: 'wake'}); draw(); $('say').textContent = `Closed. ${title(next)}, ${DO[next.kind]}`; } else home(); } else draw();
}
function add(o) { // o: kind, craft, and maybe set, code, note
  const same = views.find(v => v.kind === o.kind && (o.kind === 'space' && o.note ? true : v.craft === o.craft));
  if (same) {
    if (o.kind === 'space' && o.note) { Object.assign(same, {craft: o.craft, note: o.note, code: o.code, noted: o.code.slice(4, 16), hold: Date.now() + 1500, day: null}); post(same, {type: 'go', hash: o.code}); }
    else if (o.set) post(same, {type: 'set', id: o.set});
    show(same); remember(); return same;
  }
  if (views.length >= MOST) { waiting = o; $('fullt').textContent = `3 views are open. Close one to open ${o.kind === 'space' ? '3D' : 'another'}.`; fulls(); $('full').showModal(); return null; }
  const slot = [1, 2, 3].find(n => !views.some(v => v.slot === n)), v = {...o, slot}; if (o.note) v.noted = o.code.slice(4, 16);
  if (v.kind === 'space') v.since = Date.now(); views.push(v); remember(); show(v); return v;
}
function fulls() { $('fulls').replaceChildren(...views.map(v => el('button', {textContent: `Close ${title(v)}, ${DO[v.kind]}` + (v.own ? ' (your own pictures are in it)' : ''), onclick: () => { const o = waiting; waiting = null; $('full').close(); close(v); if (o) add(o); }}))); }
function home() { let pushed = false; try { pushed = !!history.state?.view; } catch {} show(null); if (pushed) try { history.back(); } catch {} }
$('again').onclick = () => { if (now) again(now); }; $('anyway').onclick = () => { if (now) { (now.kind === 'space' ? S3 : now).ready = true; waitLine(); } };
$('home').onclick = home; $('fullx').onclick = () => { waiting = null; $('full').close(); };
$('surey').onclick = () => { $('sure').close(); if (doomed) close(doomed); doomed = null; }; $('suren').onclick = () => { doomed = null; $('sure').close(); };
$('shut').onclick = () => { if (now) now.note = ''; draw(); };
$('play').onclick = () => { if (now?.day) add({kind: 'frames', craft: now.dayCraft, set: now.day}); };
$('back').onclick = () => { const old = store.get('comet-tool-views') || []; views = old.filter(o => DO[o?.kind] && (!o.craft || NAME[o.craft])).slice(0, MOST).map((o, i) => ({slot: [1, 2, 3].includes(o.slot) ? o.slot : i + 1, kind: o.kind, craft: o.craft || '', code: o.code, resume: o.kind !== 'space'})); if (views.length) show(views[0]); else draw(); };
addEventListener('popstate', e => { if (!e.state?.view && now) show(null, true); });
addEventListener('message', e => {
  const m = e.data, v = views.find(v => v.frame && v.frame.contentWindow === e.source); if (!v || m?.tool !== 'comet') return; hear(v, m);
});
function hear(v, m) {
  if (m.type === 'load') { v.got = m.got; v.all = m.all; waitLine(); }
  else if (m.type === 'oops') { if (!v.ready) { v.bad = String(m.text).slice(0, 160).replace(/\.?$/, '.'); waitLine(); } }
  else if (m.type === 'blank') { v.bad ||= `It loaded but drew nothing. Picture size ${m.w} by ${m.h}. ${String(m.more || '').slice(0, 160)}.`; waitLine(); }
  else if (m.type === 'ready') { v.ready = true; v.bad = ''; waitLine(); if (v !== now) post(v, {type: 'sleep'}); }
  else if (m.type === 'own') v.own = !!m.own;
  else if (m.type === 'see3d') add({kind: 'space', craft: m.craft, code: String(m.hash), note: String(m.line)});
  else if (m.type === 'at') {
    v.code = m.code; if (v.note && m.d.slice(0, 12) !== v.noted && Date.now() > (v.hold || 0)) v.note = '';
    const craft = C && Object.keys(C.craft).find(k => C.craft[k].cam3 === m.cam), day = m.d.slice(0, 8), T = s => s.replace(/\D/g, '').slice(0, 12);
    const on = m.tab === 1 && craft ? C.craft[craft].sets.filter(s => T(s.t0).slice(0, 8) <= day && T(s.t1).slice(0, 8) >= day) : [], at = m.d.slice(0, 12);
    const best = on.find(s => T(s.t0) <= at && T(s.t1) >= at) || on[0]; v.day = best?.id || null; v.dayCraft = craft; remember(); if (v === now) draw();
  }
}

/* ---- the start screen: every number comes from catalog.json ---- */
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), when = s => `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function row(k) {
  const c = C.craft[k], fresh = c.sets.filter(s => s.kind === 'fresh').length, rest = c.sets.length - fresh;
  const act = (name, small, o) => el('button', {onclick: () => { store.set('comet-tool-craft', k); add(o); }}, name, el('small', {textContent: small}));
  const d = el('details', {}, el('summary', {}, el('span', {}, el('b', {textContent: NAME[k] + (k === 'solar1' ? ', also called SWFO-L1' : '')}), el('small', {textContent: [many(c.sets.length, 'frame set'), c.pics && many(c.pics, 'picture') + ' in 3D'].filter(Boolean).join(', ')})), icon('m6 9 6 6 6-6')),
    el('div', {className: 'do'},
      act('Play frames', `${many(c.sets.length, 'set')}, ${many(c.sets.reduce((a, s) => a + s.n, 0), 'frame')}. ${rest} with a comet or a track marked.${c.more ? ' ' + c.more : ''}`, {kind: 'frames', craft: k}),
      act('Look for comets', `Draw around what moves and test it. ${many(fresh, 'day')} with nothing marked.`, {kind: 'look', craft: k}),
      act('See in 3D', `Through its camera, ${when(c.seen0 > c.from ? c.seen0 : c.from)} to ${(q => new Date(q) > new Date() ? 'today' : when(q))(c.seen1 < c.to ? c.seen1 : c.to)}. ` + (c.pics ? `${many(c.pics, 'real picture')}, ${c.poor} marked poor.` : 'Worked out from orbits, no real pictures.'), {kind: 'space', craft: k, code: c.look3})));
  d.addEventListener('toggle', () => { if (d.open) for (const o of $('crafts').children) if (o !== d) o.open = false; }); return d;
}
async function start() {
  const r = await fetch('catalog.json'); if (!r.ok) throw Error(r.status); C = await r.json();
  const last = store.get('comet-tool-craft'), order = Object.keys(NAME); if (NAME[last]) order.unshift(...order.splice(order.indexOf(last), 1));
  $('crafts').replaceChildren(...order.map(row)); $('crafts').children[0].open = true;
  $('map').replaceChildren('3D map of all comets', el('small', {textContent: `${C.comets.toLocaleString('en')} comets, ${C.rocks} asteroids, the planets and 5 spacecraft, ${C.years[0]} to ${C.years[1]}.`}));
  $('map').onclick = () => add({kind: 'space', craft: ''});
  $('foot').textContent = 'This page does not find new comets by itself. You look, and it tests what you draw. Anything unknown is unexplained until it is checked.';
  draw(); const h = () => { const c = location.hash.slice(1).toLowerCase(); if (/^v[012]-d\d{17}/.test(c)) { const v = views.find(v => v.kind === 'space'); if (v) { v.code = c; post(v, {type: 'go', hash: c}); show(v); } else add({kind: 'space', craft: '', code: c}); } }; addEventListener('hashchange', h); h();
}
start().catch(e => { $('foot').textContent = 'The list of spacecraft did not load. Reload the page to try again.'; console.error(e); });
}
