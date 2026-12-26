// Where everything is. The page draws only what these functions return.
const Model = (() => {
  const M = { comets: [], rocks: [], solid: {}, stars: [], pics: {}, T0: -5760.499, T1: 16520.499 }; // Jan 1, 1980 to Dec 31, 2040
  const PLANETS = M.PLANETS = [['Mercury', '#b9a78e', .39], ['Venus', '#efe0b0', .72], ['Earth', '#f4f0e8', 1], ['Mars', '#e08a5a', 1.52], ['Jupiter', '#dcb98c', 5.2], ['Saturn', '#e3cf9a', 9.5], ['Uranus', '#a9dbe0', 19.2], ['Neptune', '#86a6ec', 30.1]];
  const CRAFT = M.CRAFT = ['SOHO', 'STEREO-A', 'STEREO-B', 'SWFO-L1', 'GOES-19'];
  const T = d => tdb(Date.parse(d + 'Z')), _a = [0, 0, 0], _b = [0, 0, 0];
  // half: half the width of the picture in degrees; block: radius of the blocked middle in degrees
  M.CAMS = {
    c3: { name: 'SOHO C3', at: 'SOHO', from: T('1996-01-16T00:00'), to: T('2027-01-28T00:00'), half: 8, block: .98, gaps: [[T('1998-06-25T00:00'), T('1998-10-22T00:00')], [T('1998-12-21T00:00'), T('1999-02-02T00:00')]] },
    c1: { name: 'GOES-19 CCOR-1', at: 'GOES-19', from: T('2024-09-19T00:00'), to: T('2040-12-31T00:00'), half: 5.6, block: 1, gaps: [] },
    cor2: { name: 'STEREO-A COR2', at: 'STEREO-A', from: T('2007-01-26T12:00'), to: T('2027-04-01T00:00'), half: 4.1, block: .55, gaps: [[T('2014-10-01T00:00'), T('2015-11-15T00:00')]] },
    cor2b: { name: 'STEREO-B COR2', at: 'STEREO-B', from: T('2007-01-26T12:00'), to: T('2014-10-01T00:00'), half: 4.1, block: .55, gaps: [] },
    c2: { name: 'SWFO-L1 CCOR-2', at: 'SWFO-L1', from: T('2026-01-24T00:00'), to: T('2027-01-23T00:00'), half: 5.6, block: 1, gaps: [] }
  };
  M.load = async get => {
    const [s, st, c, p, n, a] = await Promise.all(['solid.json', 'stars.json', 'comets.json', 'pictures.json', 'maps.json', 'asteroids.json'].map(get));
    for (const k in s) M.solid[k] = Array.isArray(s[k]) ? makeChain(s[k]) : s[k];
    M.stars = st.map(r => ({ ra: r[0], de: r[1], pa: r[2], pd: r[3], mag: r[4], name: r[5] || '', u: [0, 0, 0] })); M.starYear = null; M.moveStars(9000);
    M.comets = c.map((r, i) => ({ i, name: r[0], par: r[1], fam: r[2], sig: r[3], first: r[4], last: r[5], m1: r[6], k1: r[7], tp: r[8], q: r[9], gone: r[10], end: r[11], ch: makeChain(r[12]), fits: r[13], born: r[14] == null ? null : r[14] + .001 }));
    // known asteroids: same chains of orbits, told apart by rock: true
    M.rocks = a.map((r, i) => ({ i, rock: true, name: r[0], H: r[1], G: r[2] == null ? .15 : r[2], code: r[3], first: r[4], last: r[5], par: 0, fam: 0, sig: null, fits: [], born: null, end: null, tp: r[6][0][6], q: r[6][0][1], ch: makeChain(r[6]) }));
    M.maps = n; M.famOrbit = makeOrbit(...n.famTime); M.mapsComet = M.comets.find(c => c.name.startsWith('C/2026 A1'));
    for (const k in p) { M.pics[k] = p[k]; M.pics[k].frames = p[k].frames.map(f => ({ file: f[0], ms: f[1], t: tdb(f[1]), aim: f[2], held: f[3], within: f[4], miss: f[5], ok: f[6], note: f[7] || '', all: f[8] })); }
    return M;
  };
  // stars drift a little over the years
  M.moveStars = t => {
    if (M.starYear !== null && Math.abs(t - M.starYear) < 180) return; M.starYear = t; const y = (t - 1545) / 365.25 / 3.6e6, ce = Math.cos(EPS), se = Math.sin(EPS);
    for (const s of M.stars) { const d = (s.de + s.pd * y) * RAD, a = (s.ra + s.pa * y / Math.cos(s.de * RAD)) * RAD, x = Math.cos(d) * Math.cos(a), q = Math.cos(d) * Math.sin(a), z = Math.sin(d); s.u[0] = x; s.u[1] = ce * q + se * z; s.u[2] = ce * z - se * q; }
  };
  // place of the Sun, a planet or a spacecraft at time t; null when it was not flying or its path is not known
  // when each spacecraft is drawn: from a little after launch, once NASA's path for it is smooth, to where the path ends or stops being trustworthy
  const WORK = { SOHO: [66], 'STEREO-A': [4125, 11497], 'STEREO-B': [4125, 7616], 'SWFO-L1': [10956], 'GOES-19': [10512] };
  M.place = (k, t, out = [0, 0, 0]) => {
    const w = WORK[k]; if (w && (t < w[0] || t > w[1])) return null; if (k === 'SOHO' && t > 1044 && t < 1050) return null; // NASA's own path jumps 25,000 km here, while SOHO was out of control in August 1998
    if (k === 'Sun') { out[0] = out[1] = out[2] = 0; return out; }
    if (k === 'Earth') { if (!chainPlace(M.solid.EMB, t, out)) return null; moonPull(t, _a); for (let i = 0; i < 3; i++) out[i] += _a[i]; return out; }
    if (k === 'GOES-19') { if (!M.place('Earth', t, out)) return null; goesOffset(t, _b); for (let i = 0; i < 3; i++) out[i] += _b[i]; return out; }
    const s = M.solid[k]; if (Array.isArray(s)) { const p = chainPlace(s, t, out); if (p) return p; }
    const near = Array.isArray(s) || !s ? M.solid[k + ' near Earth'] : s; if (!near) return null;
    if (!sampled(near, t, _b)) return null; const d = [..._b]; if (!M.place('Earth', t, out)) return null; for (let i = 0; i < 3; i++) out[i] += d[i]; return out;
  };
  M.comet = (c, t, out = [0, 0, 0]) => c.end && t > c.end || c.born != null && t < c.born ? null : chainPlace(c.ch, t, out);
  const v0 = [0, 0, 0], v1 = [0, 0, 0];
  M.speed = (c, t) => M.comet(c, t, v1) ? chainSpeed(c.ch, t) : 0; // AU a day
  M.orbit = (c, t) => chainOrbit(c.ch, t);
  // the pass by the Sun nearest to time t, read from the orbit at the pass itself; far: that pass is outside the dates on this page, so it is only rough
  M.pass = (c, t) => {
    if (c.rock) return M.rockPass(c, t);
    const n = c.ch.length, a = c.ch[0].t - 15, b = c.ch[n - 1].t + 15; let u, q; const settle = s => { u = s; q = c.q;
    for (let i = 0; i < 20; i++) { // orbits change slowly, so read between the two on each side
      let j = 0; while (j < n - 2 && c.ch[j + 1].t <= u) j++; const A = c.ch[j], B = c.ch[Math.min(n - 1, j + 1)], w = A === B ? 0 : Math.max(0, Math.min(1, (u - A.t) / (B.t - A.t))), same = Math.abs(A.tp - B.tp) < 100, x = same ? A.tp + w * (B.tp - A.tp) : w < .5 ? A.tp : B.tp;
      q = same ? A.q + w * (B.q - A.q) : w < .5 ? A.q : B.q; const d = Math.abs(x - u); u = x; if (d < 1e-6) break;
    } };
    const o = M.orbit(c, t), P = o.e < .98 ? Math.sqrt((o.q / (1 - o.e)) ** 3) * 365.25 : 0; settle(o.tp); let best = [u, q];
    if (P) for (const s of [u - P, u + P]) { settle(s); if (Math.abs(u - t) < Math.abs(best[0] - t) && u > a && u < b) best = [u, q]; } // of the passes on either side, the nearer one
    [u, q] = best;
    const far = u < a || u > b;
    if (!far && q < .05) { const r = x => { const p = chainPlace(c.ch, x, v0); return p ? Math.hypot(p[0], p[1], p[2]) : 9; }; let l = u - .03, h = u + .03; for (let i = 0; i < 50; i++) { const x = l + (h - l) * .382, y = l + (h - l) * .618; if (r(x) < r(y)) h = y; else l = x; } u = (l + h) / 2; q = r(u); } // sungrazers: the lowest point of the path itself
    if (far && Math.abs(u - c.tp) < 400) { u = c.tp; q = c.q; } // JPL's own listed pass
    return { t: u, q, far };
  };
  // the same for an asteroid, whose year can be shorter than the gaps in its chain: the lowest point of its path nearest to t
  M.rockPass = (c, t) => {
    const o = M.orbit(c, t), P = Math.sqrt((o.q / (1 - o.e)) ** 3) * 365.25, a = c.ch[0], b = c.ch[c.ch.length - 1], r = u => { const p = u < a.t ? placeOf(a, u, v0) : u > b.t + 15 ? placeOf(b, u, v0) : chainPlace(c.ch, u, v0); return Math.hypot(p[0], p[1], p[2]); }, n = 240, h = 1.2 * P / n; let best = null;
    const low = m => { let l = m - h, u = m + h; for (let i = 0; i < 50; i++) { const x = l + (u - l) * .382, y = l + (u - l) * .618; if (r(x) < r(y)) u = y; else l = x; } return (l + u) / 2; };
    for (let i = -n / 2, x = r(t + (i - 1) * h), y = r(t + i * h); i <= n / 2; i++) { const z = r(t + (i + 1) * h); if (y <= x && y < z && y < o.q / (1 - o.e)) { const m = low(t + i * h); if (best === null || Math.abs(m - t) < Math.abs(best - t)) best = m; } x = y; y = z; }
    const u = best ?? low(t + (o.tp - t) % P); return { t: u, q: r(u), far: u < a.t || u > b.t + 15 };
  };
  // JPL's own orbits for one comet, each fitted near a different year; the one used on date t
  M.fit = (c, t) => c.fits.length ? c.fits.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : null;
  M.watched = (c, t) => { if (c.fits.length) return Math.abs(M.fit(c, t) - t) < 3 * 365.25; return c.first != null && c.last != null && t > Math.max(c.first, c.last - 3652) - 730 && t < c.last + 730; };
  // rough: the dot may be badly off on this date
  M.rough = (c, t) => { if (c.rock) return false; const yr = 365.25, far = Math.max(c.first == null ? 0 : c.first - t, c.last == null ? 0 : t - c.last, 0); if (c.born != null) return t > (c.last ?? c.born) + yr; if (c.par) return Math.abs(t - c.tp) > yr; if (c.sig != null && c.sig > 20) return true; return c.gone === 2 ? far > 5 * yr : far > (c.sig == null ? 10 : 60) * yr; };
  M.working = (id, t) => { const c = M.CAMS[id]; return t >= c.from && t <= c.to && !c.gaps.some(g => t > g[0] && t < g[1]); };
  M.magnitude = (c, r, d) => c.m1 == null ? null : c.m1 + 5 * Math.log10(d) + (c.k1 == null ? 10 : c.k1) * Math.log10(r);
  // an asteroid's brightness: how big and dark it is, how far, and how much of its lit side faces us. s: how far the viewer is from the Sun
  M.shine = (c, r, d, s) => { const h = Math.tan(Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - s * s) / (2 * r * d)))) / 2); return c.H + 5 * Math.log10(r * d) - 2.5 * Math.log10((1 - c.G) * Math.exp(-3.33 * h ** .63) + c.G * Math.exp(-1.87 * h ** 1.22)); };
  // everything inside a camera's square, in arcseconds from the Sun: x to the west, y to the north
  M.field = (id, t, half, rocks) => {
    const cam = M.CAMS[id], p = M.place(cam.at, t); if (!p) return null; const f = facing(p), R = (half || cam.half) * 3600, out = { place: p, sun: Math.asin(696000 / 149597870.7 / Math.hypot(...p)) / RAD * 3600, stars: [], planets: [], comets: [], rocks: [] };
    M.moveStars(t);
    for (const s of M.stars) { const q = onSky(f, s.u); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) out.stars.push({ x: q[0], y: q[1], s }); }
    for (const [k] of PLANETS) { if (k === 'Earth' && cam.at === 'GOES-19') continue; const d = sight((u, o) => M.place(k, u, o), p, t), q = d && onSky(f, d); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) out.planets.push({ x: q[0], y: q[1], name: k, dist: Math.hypot(...d) }); }
    const o = [0, 0, 0];
    for (const c of rocks ? [...M.comets, ...M.rocks] : M.comets) {
      if (!M.comet(c, t, o)) continue; const dx = o[0] - p[0], dy = o[1] - p[1], dz = o[2] - p[2], z = dx * f.s[0] + dy * f.s[1] + dz * f.s[2]; if (z < 0 || (dx * f.w[0] + dy * f.w[1] + dz * f.w[2]) ** 2 > (z * .34) ** 2) continue; // quick look first
      const d = sight((u, w) => M.comet(c, u, w), p, t), q = d && onSky(f, d); if (q && Math.abs(q[0]) < R && Math.abs(q[1]) < R) { const D = Math.hypot(...d), r = Math.hypot(...o); (c.rock ? out.rocks : out.comets).push({ x: q[0], y: q[1], c, dist: D, r, mag: c.rock ? M.shine(c, r, D, Math.hypot(...p)) : M.magnitude(c, r, D), rough: M.rough(c, t) }); }
    }
    return out;
  };
  // from arcseconds to picture pixels (first pixel's middle = 0,0; y up), using that picture's own aim
  M.toPixel = (id, fr, x, y) => { const k = 1 + M.pics[id].bend * (x * x + y * y) / 1e8, a = fr.aim, X = x * k, Y = y * k; return [a[0] + a[2] * X - a[3] * Y, a[1] + a[3] * X + a[2] * Y]; };
  return M;
})();
if (typeof window !== 'undefined') window.viewerModel = Model;
