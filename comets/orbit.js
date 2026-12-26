// Orbit maths. Places are in AU, Sun's centre at 0, axes = ecliptic of J2000. Times are Julian dates minus 2450000, in TDB (the clock NASA's orbits use).
const GM = 132712440041.94 * 86400 ** 2 / 149597870.7 ** 3, K = Math.sqrt(GM), RAD = Math.PI / 180, C_AU = 173.14463267424; // light travels C_AU in a day

function orient(i, node, peri) {               // unit vectors: towards perihelion, and 90 degrees further on
  const ci = Math.cos(i * RAD), si = Math.sin(i * RAD), co = Math.cos(node * RAD), so = Math.sin(node * RAD), cw = Math.cos(peri * RAD), sw = Math.sin(peri * RAD);
  return [co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si, -co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si];
}
const makeOrbit = (q, e, i, node, peri, tp) => ({ q, e, i, node, peri, tp, a: orient(i, node, peri) });

let _c = .5, _s = 1 / 6;                        // Stumpff functions
function stumpff(z) {
  if (Math.abs(z) < 1e-3) { _c = .5 - z / 24 + z * z / 720 - z * z * z / 40320; _s = 1 / 6 - z / 120 + z * z / 5040 - z * z * z / 362880; }
  else if (z > 0) { const r = Math.sqrt(z), h = Math.sin(r / 2); _c = 2 * h * h / z; _s = (r - Math.sin(r)) / (z * r); }
  else { const r = Math.sqrt(-z); _c = (Math.cosh(r) - 1) / -z; _s = (Math.sinh(r) - r) / (-z * r); }
}
// Where a body on this orbit is at time t. One solver for every shape (universal variable), kept inside a bracket so it cannot run away.
function placeOf(o, t, out) {
  const q = o.q, e = o.e, al = (1 - e) / q; let dt = t - o.tp;
  if (al > 0) { const P = 2 * Math.PI / (K * al * Math.sqrt(al)); dt -= P * Math.round(dt / P); }
  const sg = dt < 0 ? -1 : 1, M = K * Math.abs(dt); let lo = 0, hi = M / q, x = Math.min(Math.cbrt(6 * M / (e || 1e-9)), hi);
  if (al > 0) hi = Math.min(hi, Math.PI / Math.sqrt(al) * 1.0000001); else if (al < 0) { const m = Math.sqrt(-al); hi = Math.min(hi, (Math.asinh(M * m * m * m / e) + 2) / m); } if (x > hi) x = hi;
  for (let n = 0; n < 80; n++) {
    stumpff(al * x * x); const f = e * x * x * x * _s + q * x - M; if (f > 0) hi = x; else lo = x;
    let y = x - f / (e * x * x * _c + q); if (!(y >= lo && y <= hi)) y = (lo + hi) / 2;
    const d = Math.abs(y - x); x = y; if (d <= 1e-14 * (1 + x)) break;
  }
  stumpff(al * x * x); const X = q - x * x * _c, Y = sg * Math.sqrt(q * (1 + e)) * (x - al * x * x * x * _s), a = o.a;
  out[0] = X * a[0] + Y * a[3]; out[1] = X * a[1] + Y * a[4]; out[2] = X * a[2] + Y * a[5]; return out;
}
// A chain is a list of orbits, each exact at its own time t. In between, the two neighbours are blended, so the planets' pulls are followed without jumps.
const _p = [0, 0, 0];
const makeChain = rows => rows.map(r => ({ t: r[0], ...makeOrbit(...r.slice(1)) }));
function chainPlace(ch, t, out) {               // null when t is outside the chain
  const n = ch.length; if (!n || t < ch[0].t - .01 || t > ch[n - 1].t + 15) return null; // up to 15 days past the last orbit is still good
  let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ch[m].t <= t) a = m; else b = m; }
  placeOf(ch[a], t, out); if (a === b) return out;
  const s = Math.max(0, Math.min(1, (t - ch[a].t) / (ch[b].t - ch[a].t))), w = s * s * (3 - 2 * s);
  if (w > 0) { placeOf(ch[b], t, _p); out[0] += w * (_p[0] - out[0]); out[1] += w * (_p[1] - out[1]); out[2] += w * (_p[2] - out[2]); }
  return out;
}
function chainSpeed(ch, t) {                     // AU a day; the two orbits' own speeds, mixed evenly by time: a steady pull puts one too fast and the other too slow, and this cancels it
  const n = ch.length, h = 1e-4, q = [0, 0, 0], r = [0, 0, 0]; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ch[m].t <= t) a = m; else b = m; }
  const v = o => { placeOf(o, t - h, q); placeOf(o, t + h, r); return r.map((x, i) => (x - q[i]) / 2 / h); }, A = v(ch[a]); if (a === b) return Math.hypot(...A);
  const B = v(ch[b]), w = Math.max(0, Math.min(1, (t - ch[a].t) / (ch[b].t - ch[a].t))); return Math.hypot(...A.map((x, i) => x + w * (B[i] - x)));
}
const chainOrbit = (ch, t) => { let b = ch[0]; for (const o of ch) if (Math.abs(o.t - t) < Math.abs(b.t - t)) b = o; return b; };

// Clocks. Leap seconds since 1980: [first day of the new offset, TAI minus UTC]
const LEAPS = [['1980-01-01', 19], ['1981-07-01', 20], ['1982-07-01', 21], ['1983-07-01', 22], ['1985-07-01', 23], ['1988-01-01', 24], ['1990-01-01', 25], ['1991-01-01', 26], ['1992-07-01', 27], ['1993-07-01', 28], ['1994-07-01', 29], ['1996-01-01', 30], ['1997-07-01', 31], ['1999-01-01', 32], ['2006-01-01', 33], ['2009-01-01', 34], ['2012-07-01', 35], ['2015-07-01', 36], ['2017-01-01', 37]].map(r => [Date.parse(r[0]), r[1]]);
const leap = ms => { let v = 19; for (const [a, b] of LEAPS) if (ms >= a) v = b; return (v + 32.184) * 1000; };
const tdb = ms => (ms + leap(ms)) / 864e5 + 2440587.5 - 2450000;          // UTC milliseconds to our time
const utc = t => { const m = (t + 2450000 - 2440587.5) * 864e5; return m - leap(m - 60000); };

// The Moon pulls Earth up to 4,700 km off the point the orbit is given for. Main terms only.
function moonPull(t, out) {
  const d = t - 1545, S = x => Math.sin(x * RAD), C = x => Math.cos(x * RAD), L = 218.316 + 13.176396 * d, m = 134.963 + 13.064993 * d, D = 297.85 + 12.190749 * d, F = 93.272 + 13.22935 * d, Ms = 357.529 + .98560028 * d;
  const lon = L + 6.289 * S(m) + 1.274 * S(2 * D - m) + .658 * S(2 * D) - .186 * S(Ms) - 3.82e-5 * d, lat = 5.128 * S(F), r = (385001 - 20905 * C(m) - 3699 * C(2 * D - m) - 2956 * C(2 * D)) / 149597870.7 / 82.30057;
  out[0] = -r * C(lat) * C(lon); out[1] = -r * C(lat) * S(lon); out[2] = -r * S(lat); return out;
}
const EPS = 84381.448 / 3600 * RAD;
// GOES-19 hangs over one spot on Earth's equator, 42,164 km from Earth's centre (89.5 W, then 75.2 W from April 2025)
// GOES-19 was moved from 89.5 to 75.2 degrees west between March 22 and April 2, 2025
const GOES_WEST = [[10757.3, 89.45], [10758.04, 89.11], [10758.83, 88.61], [10759.62, 87.83], [10760.42, 86.77], [10761.21, 85.45], [10762, 83.9], [10762.79, 82.16], [10763.58, 80.35], [10764.38, 78.62], [10765.17, 77.08], [10765.96, 75.83], [10766.75, 74.88], [10767.54, 74.97], [10768.33, 75.2]];
function goesWest(t) { const G = GOES_WEST; if (t <= G[0][0]) return G[0][1]; for (let i = 1; i < G.length; i++) if (t < G[i][0]) { const [a, b] = G[i - 1], [c, d] = G[i]; return b + (d - b) * (t - a) / (c - a); } return 75.2; }
function goesOffset(t, out) {
  const ut = t - 69.184 / 86400 - 1545, th = (280.46061837 + 360.98564736629 * ut - goesWest(t)) * RAD - 2 * Math.PI * ut / 9412500, r = 42164 / 149597870.7, x = r * Math.cos(th), y = r * Math.sin(th);
  out[0] = x; out[1] = y * Math.cos(EPS); out[2] = -y * Math.sin(EPS); return out;
}
// Smooth curve through evenly spaced places (four-point cubic)
function sampled(s, t, out) {
  const k = (t - s.t0) / s.step, n = s.p.length; if (k < 0 || k > n - 1) return null;
  const i = Math.max(1, Math.min(n - 3, Math.floor(k))), f = k - i, A = s.p[i - 1], B = s.p[i], C = s.p[i + 1], D = s.p[i + 2];
  const a = -f * (f - 1) * (f - 2) / 6, b = (f + 1) * (f - 1) * (f - 2) / 2, c = -(f + 1) * f * (f - 2) / 2, d = (f + 1) * f * (f - 1) / 6;
  for (let j = 0; j < 3; j++) out[j] = a * A[j] + b * B[j] + c * C[j] + d * D[j]; return out;
}

// What a camera sees. Angles are measured from the Sun's centre: x to solar west, y to solar north, in arcseconds on a flat (tangent) picture.
const POLE = (() => { const ra = 286.13 * RAD, de = 63.87 * RAD, x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de), c = Math.cos(EPS), s = Math.sin(EPS); return [x, c * y + s * z, -s * y + c * z]; })();
function facing(cam) {                          // axes for a camera at cam looking at the Sun
  const L = Math.hypot(...cam), s = cam.map(v => -v / L), P = POLE; let w = [s[1] * P[2] - s[2] * P[1], s[2] * P[0] - s[0] * P[2], s[0] * P[1] - s[1] * P[0]]; const m = Math.hypot(...w); w = w.map(v => v / m);
  return { s, w, n: [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]] };
}
function onSky(f, d) { const z = d[0] * f.s[0] + d[1] * f.s[1] + d[2] * f.s[2]; if (z <= 0) return null; return [(d[0] * f.w[0] + d[1] * f.w[1] + d[2] * f.w[2]) / z / RAD * 3600, (d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2]) / z / RAD * 3600]; }
// Direction from a camera to something that moves, seen where it was when its light left. fn(t, out) gives its place.
function sight(fn, cam, t) { const p = [0, 0, 0]; let lt = 0, d = null; for (let n = 0; n < 4; n++) { if (!fn(t - lt, p)) return null; d = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]]; lt = Math.hypot(...d) / C_AU; } return d; }

function fromState(t, r, v) {                   // orbit from a place and a speed (used when the data files are built)
  const x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = Math.hypot(...r), h = x(r, v), H = Math.hypot(...h), ev = x(v, h).map((a, i) => a / GM - r[i] / R);
  const al = 2 / R - dot(v, v) / GM, q = H * H / GM / (1 + Math.hypot(...ev)), e = 1 - al * q, u = dot(r, v) / K, m = Math.sqrt(Math.abs(al));
  const i = Math.acos(h[2] / H), om = Math.atan2(h[0], -h[1]), n = [Math.cos(om), Math.sin(om), 0], w = Math.atan2(dot(x(n, ev), h) / H, dot(n, ev));
  const X = m < 1e-9 ? u / e : al > 0 ? Math.atan2(u * m, 1 - R * al) / m : Math.asinh(u * m / e) / m; stumpff(al * X * X);
  return [q, e, i / RAD, (om / RAD + 360) % 360, (w / RAD + 360) % 360, t - (e * X ** 3 * _s + q * X) / K];
}
if (typeof module !== 'undefined') module.exports = { GM, RAD, C_AU, EPS, placeOf, makeOrbit, makeChain, chainPlace, chainOrbit, tdb, utc, moonPull, goesOffset, sampled, facing, onSky, sight, fromState };
