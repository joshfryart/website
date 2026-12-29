// Cleaning and adding up. No drawing here, so the same code runs in the page and in the tests.
// A photo arrives as one byte a pixel (0 = no light recorded). Everything below treats every place in the photo the same way:
// nothing in here knows where the dot is, except panel(), which only decides where to look.
const LUT = Float32Array.from({length: 256}, (_, b) => b ? Math.max(-60, Math.min(60, 12 * Math.sinh((b - 128) / 24))) : 0);
const kern = s => { const r = Math.round(4 * s), k = Float32Array.from({length: 2 * r + 1}, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), t = k.reduce((a, b) => a + b); return k.map(v => v / t); };
function blur(a, W, H, s) { // smooth, edges mirrored
  const k = kern(s), r = k.length >> 1, t = new Float32Array(W * H), o = new Float32Array(W * H), line = new Float32Array(Math.max(W, H) + 2 * r);
  const mir = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -1 - i : 2 * n - 1 - i; return i; };
  for (let y = 0; y < H; y++) { const q = y * W; for (let i = -r; i < W + r; i++) line[i + r] = a[q + (i < 0 || i >= W ? mir(i, W) : i)]; for (let x = 0; x < W; x++) { let v = 0; for (let j = 0; j < k.length; j++) v += k[j] * line[x + j]; t[q + x] = v; } }
  for (let y = 0; y < H; y++) { const q = y * W; for (let j = 0; j < k.length; j++) { const w = k[j], p = mir(y + j - r, H) * W; for (let x = 0; x < W; x++) o[q + x] += w * t[p + x]; } }
  return o;
}
function boxMean(a, W, H, n) { // plain average over an n by n square, edges mirrored
  const r = n >> 1, t = new Float32Array(W * H), o = new Float32Array(W * H), mir = (i, m) => { while (i < 0 || i >= m) i = i < 0 ? -1 - i : 2 * m - 1 - i; return i; };
  for (let y = 0; y < H; y++) { let s = 0; const q = y * W; for (let i = -r; i <= r; i++) s += a[q + mir(i, W)]; for (let x = 0; x < W; x++) { t[q + x] = s / n; s += a[q + mir(x + r + 1, W)] - a[q + mir(x - r, W)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[mir(i, H) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += t[mir(y + r + 1, H) * W + x] - t[mir(y - r, H) * W + x]; } }
  return o;
}
const middle = a => { const s = Float32Array.from({length: Math.ceil(a.length / 3)}, (_, i) => a[3 * i]).sort(); // every third pixel is plenty
  return s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2; };
const look = (a, W, H, x, y) => { // value between pixels; NaN outside the photo
  const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || x > W - 1 || y > H - 1) return NaN;
  const u = x - i, v = y - j, p = j * W + i, r = u ? p + 1 : p, d = v ? W : 0;
  return (1 - v) * ((1 - u) * a[p] + u * a[r]) + v * ((1 - u) * a[p + d] + u * a[r + d]);
};
// Photos slid along with the stars, middle value kept = the stars alone. It is then taken away from each photo.
function starPicture(raw, W, H, hours, drift) {
  const n = raw.length, c = hours.reduce((a, b) => a + b) / n, pad = Math.ceil(Math.hypot(...drift) * Math.max(...hours.map(h => Math.abs(h - c)))) + 2, w = W + 2 * pad, h = H + 2 * pad, o = new Float32Array(w * h), s = new Float32Array(n);
  const near = hours.map(t => [Math.round(drift[0] * (t - c)), Math.round(drift[1] * (t - c))]); // whole pixels, so nothing is smeared
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = 0; for (let k = 0; k < n; k++) { const i = x - pad + near[k][0], j = y - pad + near[k][1]; if (i >= 0 && j >= 0 && i < W && j < H) { const b = raw[k][j * W + i]; if (b) s[m++] = LUT[b]; } }
    if (m > 5) { const q = s.subarray(0, m).sort(); o[y * w + x] = m % 2 ? q[m >> 1] : (q[(m >> 1) - 1] + q[m >> 1]) / 2; }
  }
  return {o, w, pad, near};
}
const FINE = {fine: [.8, 4], normal: [1.2, 4], soft: [1.7, 6], softer: [2.3, 8]};
function clean(b, W, H, smooth, star, k) { // one photo: smooth, take away the wide glow, even out the noise
  const v = new Float32Array(W * H); for (let i = 0; i < v.length; i++) v[i] = LUT[b[i]];
  if (star) { const [dx, dy] = star.near[k]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) v[y * W + x] -= star.o[(y - dy + star.pad) * star.w + x - dx + star.pad]; }
  const [a, c] = FINE[smooth], g = blur(v, W, H, a), wide = blur(v, W, H, c); for (let i = 0; i < g.length; i++) g[i] -= wide[i];
  const m = 4.5 * middle(g.map(Math.abs)), s = boxMean(g.map(q => Math.min(m, Math.max(-m, q)) ** 2), W, H, 61).map(q => Math.sqrt(Math.max(0, q))), low = .3 * middle(s);
  for (let i = 0; i < g.length; i++) g[i] = Math.max(-4, Math.min(4, g[i] / Math.max(s[i], low))); // no single flash can count for more than 4
  return g;
}
// The photos in `use`, each moved so the path stays in the middle, added up. dx, dy moves the whole path aside (that gives empty sky).
function panel(Z, W, H, path, use, dx = 0, dy = 0, r = 30) {
  const n = 2 * r + 1, o = new Float32Array(n * n), c = new Uint8Array(n * n);
  for (const k of use) { const z = Z[k], [px, py] = path[k]; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const v = look(z, W, H, px + dx + x - r, py + dy + y - r); if (v === v) { o[i] += v; c[i]++; } } }
  for (let i = 0; i < o.length; i++) o[i] = c[i] ? o[i] / Math.sqrt(c[i]) : 0;
  return o;
}
// Brightest light within 3 pixels of the middle, and the brightest from 8 pixels out to 28.
function measure(p, r = 30, skip = null) {
  const n = 2 * r + 1; let mid = -9, away = -9, at = null;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const d = Math.hypot(x - r, y - r); if (d <= 3) mid = Math.max(mid, p[i]); else if (d > 7 && d <= 28 && p[i] > away && !(skip && Math.hypot(x - r - skip[0], y - r - skip[1]) < 9)) { away = p[i]; at = [x - r, y - r]; } }
  return {mid, away, at};
}
if (typeof module !== 'undefined') module.exports = {starPicture, clean, panel, measure, FINE, LUT, look};
