// Holds the frames of some image sets and turns them into filtered layers on request.
// A frame is stored as one byte a pixel: how far it sits from the set's middle (median) frame,
// in units of that set's noise, on a curve that keeps faint steps fine and bright ones coarse.
const A = 12, B = 24, sets = new Map();
const LUT = Float32Array.from({length: 256}, (_, q) => Math.sign(q - 128) * A * Math.sinh(Math.abs(q - 128) / B));
const OFF = 64, UNIT = 64, PLAIN = 20000; // how layer values are packed into 16 bits; 0 means no data

async function pixels(bytes, type) {
  const bmp = await createImageBitmap(new Blob([bytes], {type}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, bmp.width, bmp.height);
}

function kernel(s) {
  const r = Math.max(1, Math.ceil(s * 3)), k = new Float32Array(2 * r + 1);
  let t = 0;
  for (let i = -r; i <= r; i++) t += k[i + r] = Math.exp(-(i * i) / (2 * s * s));
  return k.map(v => v / t);
}
function gauss(src, W, H, s) {
  const k = kernel(s), r = k.length >> 1, a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, o = y * W; x < W; x++) {
    let v = 0;
    if (x >= r && x < W - r) for (let i = -r; i <= r; i++) v += src[o + x + i] * k[i + r];
    else for (let i = -r; i <= r; i++) v += src[o + Math.min(W - 1, Math.max(0, x + i))] * k[i + r];
    a[o + x] = v;
  }
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let i = -r; i <= r; i++) {
      const p = Math.min(H - 1, Math.max(0, y + i)) * W, w = k[i + r];
      for (let x = 0; x < W; x++) b[o + x] += a[p + x] * w;
    }
  }
  return b;
}
function box(src, W, H, r) {
  const a = new Float32Array(W * H), b = new Float32Array(W * H), n = 1 / (2 * r + 1), sum = new Float32Array(W);
  for (let y = 0; y < H; y++) {
    const o = y * W, at = x => src[o + Math.min(W - 1, Math.max(0, x))];
    let t = 0;
    for (let i = -r; i <= r; i++) t += at(i);
    for (let x = 0; x < W; x++) { a[o + x] = t * n; t += at(x + r + 1) - at(x - r); }
  }
  const row = y => Math.min(H - 1, Math.max(0, y)) * W;
  for (let i = -r; i <= r; i++) for (let x = 0, p = row(i); x < W; x++) sum[x] += a[p + x];
  for (let y = 0; y < H; y++) for (let x = 0, o = y * W, p = row(y + r + 1), q = row(y - r); x < W; x++) {
    b[o + x] = sum[x] * n; sum[x] += a[p + x] - a[q + x];
  }
  return b;
}
function blur(src, W, H, s) {
  if (s < 2.5) return gauss(src, W, H, s);
  const r = Math.max(1, Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2));
  return box(box(box(src, W, H, r), W, H, r), W, H, r);
}
// How much a filter shrinks plain noise, so that "5" still means five times the noise after it
function gain(s, b) {
  const k = v => v > 0 ? kernel(v) : Float32Array.of(1), p = k(s), q = b > 0 ? k(b) : null;
  const dot = (u, v) => { let t = 0, d = (v.length - u.length) / 2; for (let i = 0; i < u.length; i++) t += u[i] * (v[i + d] || 0); return t * t; };
  return Math.sqrt(q ? dot(p, p) + dot(q, q) - 2 * dot(p, q) : dot(p, p));
}
function despeck(v, W, H) {
  const o = v.slice(), n = new Float32Array(8);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, c = v[i];
    if (c < 5) continue;
    n[0] = v[i - 1]; n[1] = v[i + 1]; n[2] = v[i - W]; n[3] = v[i + W];
    n[4] = v[i - W - 1]; n[5] = v[i - W + 1]; n[6] = v[i + W - 1]; n[7] = v[i + W + 1];
    n.sort();
    if (c > 5 + 3 * Math.max(0, n[5])) o[i] = n[4];
  }
  return o;
}
function residual(S, f) {
  const e = S.res[f], v = new Float32Array(e.length);
  for (let i = 0; i < v.length; i++) v[i] = e[i] ? LUT[e[i]] : 0;
  return v;
}
function layer(S, f, p) {
  const {W, H} = S, N = W * H, plain = p.src === 'plain';
  let v = residual(S, f), g = 1;
  if (p.despeck) v = despeck(v, W, H);
  if (p.src === 'diff') {
    if (f && S.res[f - 1]) {
      let w = residual(S, f - 1);
      if (p.despeck) w = despeck(w, W, H);
      for (let i = 0; i < N; i++) v[i] = S.res[f - 1][i] ? (v[i] - w[i]) * Math.SQRT1_2 : 0;
    } else v.fill(0);
  }
  if (plain) for (let i = 0; i < N; i++) { const b = S.bg[i]; v[i] = Math.sqrt(Math.max(0, b * b + v[i] * S.k * b)); }
  const s = p.blur, b = plain ? 0 : p.wide;
  let lo = s > 0.2 ? blur(v, W, H, s) : v;
  if (b > 0) {
    const hi = blur(v, W, H, Math.max(b, s + 0.5));
    lo = lo.map((x, i) => x - hi[i]);
  }
  if (!plain) g = 1 / gain(s > 0.2 ? s : 0, b > 0 ? Math.max(b, s + 0.5) : 0);
  if (p.sharp > 0) { const m = blur(lo, W, H, p.edge || 1.6); lo = lo.map((x, i) => x + p.sharp * (x - m[i])); }
  const full = new Uint16Array(N), e = S.res[f];
  for (let i = 0; i < N; i++) if (e[i]) {
    const q = plain ? 1 + lo[i] * PLAIN : 1 + (lo[i] * g + OFF) * UNIT;
    full[i] = q < 1 ? 1 : q > 65535 ? 65535 : q;
  }
  // Half-size copy for small views. It keeps the brightest of each four pixels, so a tiny dot never vanishes
  const w = W >> 1, h = H >> 1, half = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 2 * y * W + 2 * x, a = full[i], c = full[i + 1], d = full[i + W], z = full[i + W + 1];
    half[y * w + x] = plain ? (a + c + d + z) >> 2 : Math.max(a, c, d, z);
  }
  return {full, half};
}

/* ---- the person's own files ---- */
async function gunzip(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
/* A FITS file is a row of blocks, each with its own header. Many put an empty one first and the picture after it, often
   compressed. This opens the first block that holds a picture. */
async function fits(buf) { // whatever goes wrong inside a broken file is told in plain words
  try { return await firstPicture(buf); } catch (e) { throw e.constructor === Error ? e : Error('a FITS file that is damaged or cut short'); }
}
async function firstPicture(buf) {
  const u = new Uint8Array(buf); let at = 0, top = null;
  while (at + 80 <= u.length) {
    const h = {}; let p = at, end = false;
    while (!end && p + 80 <= u.length) {
      for (let i = 0; i < 36 && p + 80 <= u.length; i++, p += 80) {
        const c = String.fromCharCode(...u.subarray(p, p + 80)), key = c.slice(0, 8).trim();
        if (key === 'END') end = true;
        else if (!end && c[8] === '=') { const m = c.slice(10).match(/^\s*'((?:[^']|'')*)'|^\s*([^/]*)/); h[key] = (m[1] ?? m[2] ?? '').trim(); }
      }
    }
    if (!end) break;
    if (!(+h.NAXIS >= 0 && +h.NAXIS < 1000)) break;
    const ax = Array.from({length: +h.NAXIS}, (_, i) => +h['NAXIS' + (i + 1)]), packed = /^T/.test(h.ZIMAGE || '');
    const size = ax.length ? Math.abs(+h.BITPIX) / 8 * (+h.GCOUNT || 1) * ((+h.PCOUNT || 0) + ax.reduce((a, b) => a * b, 1)) : 0, table = /TABLE/.test(h.XTENSION || '');
    top ??= h; const H0 = {...top, ...h}; // the date is sometimes only in the first header
    if (packed) return [await unpack(H0, h, buf, p)];
    if (!table && ax.length >= 2 && ax[0] > 1 && ax[1] > 1) return [plain(H0, h, buf, p)];
    at = p + Math.ceil(size / 2880) * 2880; if (!(at > p - 1)) break;
  }
  throw Error('not a FITS picture I can read');
}
function stampOf(h) {
  const day = (h['DATE-OBS'] || '').replaceAll('/', '-'), tm = h['TIME-OBS'], iso = day.includes('T') ? day : day && tm ? day + 'T' + tm : '', ex = +h.EXPTIME;
  return {t: iso ? Date.parse(iso.slice(0, 19) + 'Z') : NaN, ex: ex > 0 ? ex : 1};
}
function plain(H0, h, buf, p) {
  const W = +h.NAXIS1, H = +h.NAXIS2, bp = +h.BITPIX, size = Math.abs(bp) / 8;
  if (!Number.isInteger(W) || !Number.isInteger(H) || W * H > 5e7 || p + W * H * size > buf.byteLength) throw Error('not a FITS picture I can read');
  const d = new DataView(buf, p), z = +(h.BZERO ?? 0), s = +(h.BSCALE ?? 1), v = new Float32Array(W * H), none = bp > 0 && h.BLANK !== undefined ? +h.BLANK : null;
  const get = {8: i => d.getUint8(i), 16: i => d.getInt16(i * 2), 32: i => d.getInt32(i * 4), '-32': i => d.getFloat32(i * 4), '-64': i => d.getFloat64(i * 8)}[bp];
  if (!get) throw Error('unknown FITS number type');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = get(y * W + x); v[(H - 1 - y) * W + x] = q === none || !Number.isFinite(q) ? NaN : q * s + z; } // FITS counts rows upward
  return {v, W, H, up: true, ...stampOf(H0)};
}
/* A compressed picture is a table: one row for each tile, pointing at that tile's bytes. */
async function unpack(H0, h, buf, p) {
  const W = +h.ZNAXIS1, H = +h.ZNAXIS2, bp = +h.ZBITPIX, how = (h.ZCMPTYPE || '').trim(), rows = +h.NAXIS2, wide = +h.NAXIS1;
  if (!['RICE_1', 'RICE_ONE', 'GZIP_1', 'GZIP_2', 'NOCOMPRESS'].includes(how)) throw Error(`a compressed FITS file of a kind this page can't open (${how.replace(/\W/g, '').slice(0, 20)})`);
  if (!(W > 1 && H > 1) || W * H > 5e7) throw Error('not a FITS picture I can read');
  const TW = +(h.ZTILE1 ?? W), TH = +(h.ZTILE2 ?? 1), across = Math.ceil(W / TW), d = new DataView(buf), heap = p + (+h.THEAP || rows * wide), col = {};
  const LEN = {L: 1, B: 1, I: 2, J: 4, K: 8, E: 4, D: 8, A: 1, P: 8, Q: 16, X: 1}; let off = 0;
  for (let i = 1; i <= +h.TFIELDS; i++) { const m = (h['TFORM' + i] || '').match(/^(\d*)([A-Z])(?:([A-Z]))?/); if (!m) break; const n = m[1] === '' ? 1 : +m[1]; col[(h['TTYPE' + i] || '').trim()] = {off, kind: m[2], of: m[3], n}; off += n * LEN[m[2]]; }
  if (![W, H, TW, TH].every(x => Number.isInteger(x) && x > 0) || rows !== across * Math.ceil(H / TH) || off !== wide || p + rows * wide + (+h.PCOUNT || 0) > buf.byteLength) throw Error('a FITS file that is damaged or cut short');
  let filled = 0;
  const bytes = (c, r) => { if (!c || !c.n) return null; const o = p + r * wide + c.off, far = c.kind === 'Q', n = far ? Number(d.getBigInt64(o)) : d.getInt32(o), a = far ? Number(d.getBigInt64(o + 8)) : d.getInt32(o + 4); return n > 0 ? {n, b: new Uint8Array(buf, heap + a, n * LEN[c.of])} : null; };
  const one = (c, r, key, no) => c ? c.kind === 'D' ? d.getFloat64(p + r * wide + c.off) : c.kind === 'E' ? d.getFloat32(p + r * wide + c.off) : d.getInt32(p + r * wide + c.off) : h[key] !== undefined ? +h[key] : no;
  const set = (k, no) => { for (let i = 1; h['ZNAME' + i]; i++) if (h['ZNAME' + i].trim() === k) return +h['ZVAL' + i]; return no; };
  const block = set('BLOCKSIZE', 32), z = +(h.BZERO ?? 0), s = +(h.BSCALE ?? 1), v = new Float32Array(W * H).fill(NaN), dith = (h.ZQUANTIZ || '').trim(), seed = +(h.ZDITHER0 || 1), noise = /DITHER/.test(dith) ? dice() : null;
  const floats = bp < 0, B = Math.abs(bp) / 8, none0 = h.ZBLANK ?? h.BLANK;
  for (let r = 0; r < rows; r++) {
    const x0 = (r % across) * TW, y0 = Math.floor(r / across) * TH, tw = Math.min(TW, W - x0), th = Math.min(TH, H - y0), n = tw * th; if (th <= 0) break;
    let c = bytes(col.COMPRESSED_DATA, r), get, whole = false;
    if (c) {
      const scaled = floats && (col.ZSCALE || h.ZSCALE !== undefined), B1 = floats ? scaled ? 4 : B : how.startsWith('RICE') ? set('BYTEPIX', 4) : B;
      if (how.startsWith('RICE')) { const a = rice(c.b, n, block, set('BYTEPIX', 4)); get = i => a[i]; }
      else {
        let b = how === 'NOCOMPRESS' ? c.b : new Uint8Array(await gunzip(c.b.slice().buffer)); if (how === 'GZIP_2') { const o = new Uint8Array(n * B1); for (let j = 0; j < B1; j++) for (let i = 0; i < n; i++) o[i * B1 + j] = b[j * n + i]; b = o; }
        get = reader(b, floats && !scaled ? bp : B1 * 8); whole = floats && !scaled;
      }
    } else if ((c = bytes(col.GZIP_COMPRESSED_DATA, r))) { get = reader(new Uint8Array(await gunzip(c.b.slice().buffer)), bp); whole = floats; }
    else if ((c = bytes(col.UNCOMPRESSED_DATA, r))) { get = reader(c.b, bp); whole = floats; }
    else continue;
    filled++;
    const zs = one(col.ZSCALE, r, 'ZSCALE', 1), zz = one(col.ZZERO, r, 'ZZERO', 0), blank = col.ZBLANK ? one(col.ZBLANK, r) : none0 !== undefined ? +none0 : null;
    let i0 = 0, k = 0; if (noise) { i0 = (r + seed - 1) % 10000; k = Math.floor(noise[i0] * 500); }
    for (let i = 0; i < n; i++) {
      const q = get(i); let x;
      if (whole) x = Number.isFinite(q) ? q : NaN;
      else if (q === blank) x = NaN;
      else if (!floats) x = q * s + z;
      else if (dith === 'SUBTRACTIVE_DITHER_2' && q === -2147483646) x = 0;
      else x = (noise ? q - noise[k] + 0.5 : q) * zs + zz;
      if (noise && !whole && ++k === 10000) { i0 = (i0 + 1) % 10000; k = Math.floor(noise[i0] * 500); }
      v[(H - 1 - y0 - Math.floor(i / tw)) * W + x0 + i % tw] = x;
    }
  }
  if (!filled) throw Error('a compressed FITS file with no picture in it');
  return {v, W, H, up: true, ...stampOf(H0)};
}
function reader(b, bp) { const d = new DataView(b.buffer, b.byteOffset, b.byteLength); return {8: i => d.getUint8(i), 16: i => d.getInt16(i * 2), 32: i => d.getInt32(i * 4), '-32': i => d.getFloat32(i * 4), '-64': i => d.getFloat64(i * 8)}[bp]; }
function dice() { const a = new Float32Array(10000); let s = 1; for (let i = 0; i < 10000; i++) { s = 16807 * s % 2147483647; a[i] = s / 2147483647; } return a; } // the fixed list of random numbers in the FITS standard
function rice(b, n, block, B) { // Rice coding: small steps between neighbours in few bits
  const [fs, max, bits] = {1: [3, 6, 8], 2: [4, 14, 16], 4: [5, 25, 32]}[B], out = new Int32Array(n); let at = B, acc = 0, have = 0;
  const take = k => { let v = 0; while (k > 0) { if (!have) { if (at >= b.length) throw Error('a compressed FITS file that is cut short'); acc = b[at++]; have = 8; } const t = Math.min(k, have); v = v * 2 ** t + (acc >> have - t & (1 << t) - 1); have -= t; k -= t; } return v; };
  const fold = x => B === 1 ? x & 255 : B === 2 ? x << 16 >> 16 : x | 0;
  let last = 0; for (let i = 0; i < B; i++) last = (last << 8 | b[i]) | 0; last = fold(last);
  for (let i = 0; i < n;) {
    const e = Math.min(n, i + block), f = take(fs) - 1;
    if (f < 0) { for (; i < e; i++) out[i] = last; continue; }
    for (; i < e; i++) {
      let q; if (f === max) q = take(bits); else { q = 0; while (!take(1)) q++; q = q * 2 ** f + take(f); }
      last = fold(last + (q % 2 ? -(q + 1) / 2 : q / 2)); out[i] = last;
    }
  }
  return out;
}
function shrink(r) { // longest side at most 1024, by averaging
  const n = Math.ceil(Math.max(r.W, r.H) / 1024);
  if (n < 2) return r;
  const W = Math.floor(r.W / n), H = Math.floor(r.H / n), v = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let t = 0, c = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = r.v[(y * n + j) * r.W + x * n + i]; if (q === q) { t += q; c++; } } // one empty pixel must not blank its neighbours
    v[y * W + x] = c > n * n / 2 ? t / c : NaN;
  }
  return {...r, v, W, H, shrunk: n, full: [r.W, r.H]};
}
function grey(d) {
  const v = new Float32Array(d.width * d.height);
  for (let i = 0; i < v.length; i++) v[i] = 1 + 0.3 * d.data[4 * i] + 0.59 * d.data[4 * i + 1] + 0.11 * d.data[4 * i + 2];
  return {v, W: d.width, H: d.height, t: NaN, ex: 1};
}
async function readFile(file) {
  try { return await openFile(file); } catch (e) { throw e.constructor === Error && e.message ? e : Error('damaged, cut short or not a picture'); }
}
async function openFile(file) {
  const name = file.name.toLowerCase();
  let buf = await file.arrayBuffer();
  const m = new Uint8Array(buf, 0, Math.min(6, buf.byteLength));
  if (m[0] === 0x1f && m[1] === 0x8b) buf = await gunzip(buf);
  if (String.fromCharCode(...new Uint8Array(buf, 0, Math.min(6, buf.byteLength))) === 'SIMPLE') return fits(buf);
  if (name.endsWith('.gif') && self.ImageDecoder) {
    const dec = new ImageDecoder({data: buf, type: 'image/gif'}); await dec.tracks.ready;
    const out = [], n = Math.min(60, dec.tracks.selectedTrack.frameCount);
    for (let i = 0; i < n; i++) {
      const {image} = await dec.decode({frameIndex: i}), c = new OffscreenCanvas(image.displayWidth, image.displayHeight), g = c.getContext('2d');
      g.drawImage(image, 0, 0); image.close(); out.push(shrink(grey(g.getImageData(0, 0, c.width, c.height))));
    }
    return out;
  }
  return [grey(await pixels(buf, file.type || 'image/png'))];
}
const median = a => { const s = a.sort(); return s[s.length >> 1]; };
/* Some files hold pictures with the sky already taken out: about half the pixels are zero or below. Those are real values,
   not holes. Exact zeros still count as holes when they only come in solid patches, as on SOHO files. */
function dark(ok, W, H) {
  let n = 0, low = 0;
  for (const r of ok) for (let i = W + 1; i < W * (H - 1) - 1; i += 37) {
    const x = r.v[i]; if (x !== x) continue;
    if (x > 0) { n++; continue; }
    if (x === 0) { let all = true; for (let b = -W; b <= W; b += W) for (let a = -1; a <= 1; a++) { const q = r.v[i + b + a]; if (q !== 0 && q === q) all = false; } if (all) continue; }
    n++; low++;
  }
  return low > 0.01 * n;
}
function lift(ok, N) { // put such pictures on an even, positive scale: the middle value at 1, one usual step at 0.02
  const mid = r => { const s = []; for (let i = 0; i < N; i += 37) if (r.v[i] === r.v[i]) s.push(r.v[i]); const a = Float64Array.from(s).sort(), md = a[a.length >> 1] || 0; return [md, median(Float64Array.from(a, x => Math.abs(x - md))) || 0, a.length ? Math.max(Math.abs(a[0]), Math.abs(a[a.length - 1])) : 0]; };
  const M = ok.map(mid), even = M.every(([m, s]) => m > 0.5 * s && m > 0), sd = M.map(([m, s, top]) => (s || top / 100 || 1) / (even ? m : 1)), step = [...sd].sort((a, b) => a - b)[sd.length >> 1];
  ok.forEach((r, k) => { const [m] = M[k], by = even ? m : 1; for (let i = 0; i < N; i++) if (r.v[i] === r.v[i]) r.v[i] = Math.max(0.02, 1 + 0.02 * (r.v[i] - m) / by / step); });
}
async function importFiles(m) {
  const fr = [], bad = []; let why = '';
  for (const [i, f] of m.files.entries()) {
    try { fr.push(...(await readFile(f)).map((r, k, a) => ({...shrink(r), from: f.name + (a.length > 1 ? ' picture ' + (k + 1) : '')}))); } catch (e) { bad.push(f.name); why ||= String(e?.message || e); }
    postMessage({type: 'reading', id: m.id, done: i + 1, total: m.files.length});
  }
  if (!fr.length) throw Error('I could not read a picture in those files' + (/FITS|compressed/.test(why) ? ': ' + why : ''));
  const {W, H} = fr[0], ok = fr.filter(r => r.W === W && r.H === H), N = W * H;
  if (ok.every(r => r.t === r.t)) ok.sort((a, b) => a.t - b.t);
  const n = ok.length;
  if (dark(ok, W, H)) lift(ok, N);
  else for (const r of ok) { // even out exposure and overall brightness
    const s = []; for (let i = 0; i < N; i += 37) if (r.v[i] > 0) s.push(r.v[i]);
    const md = median(Float32Array.from(s)) || 1;
    for (let i = 0; i < N; i++) r.v[i] = r.v[i] > 0 ? r.v[i] / md : NaN;
  }
  const bg = new Float32Array(N), pick = ok.filter((_, i) => n <= 25 || i % Math.ceil(n / 25) === 0), t = new Float32Array(pick.length);
  for (let i = 0; i < N; i++) {
    let c = 0;
    for (const r of pick) if (r.v[i] === r.v[i]) { let j = c++; const x = r.v[i]; while (j && t[j - 1] > x) { t[j] = t[j - 1]; j--; } t[j] = x; }
    bg[i] = c ? Math.sqrt(t[c >> 1]) : 0;
  }
  const dev = [];
  for (let i = 5; i < N; i += 41) for (const r of pick) if (bg[i] && r.v[i] === r.v[i]) dev.push(Math.abs(r.v[i] - bg[i] ** 2) / bg[i]);
  const k = Math.max(1e-3, 1.4826 * median(Float32Array.from(dev)));
  const res = ok.map(r => Uint8Array.from(r.v, (x, i) => {
    if (x !== x || !bg[i]) return 0;
    const z = (x - bg[i] ** 2) / bg[i] / k;
    return Math.min(255, Math.max(1, Math.round(128 + B * Math.asinh(z / A))));
  }));
  sets.set(m.id, {W, H, k, bg, res});
  postMessage({type: 'imported', id: m.id, W, H, n, times: ok.map(r => r.t === r.t ? r.t : null), skipped: bad.length + fr.length - n, why, shrunk: ok[0].shrunk || 1, full: ok[0].full || [W, H], files: ok.map(r => r.from), flip: ok.map(r => !!r.up), range: range(bg)});
}
function range(bg) { const s = []; for (let i = 0; i < bg.length; i += 53) if (bg[i]) s.push(bg[i]); const a = Float32Array.from(s).sort(); return [a[a.length * 0.02 | 0], a[a.length * 0.985 | 0]]; }

/* ---- the comet test: does the light in a circle move like a comet? ----
   A page-size version of the finder. It cleans every frame, then lays the frames on top of each other along
   thousands of possible straight paths through the circle, leaving out the brightest frame so one camera hit
   can't win. The best paths then face the time test: each frame's light must sit where the thing would be
   at that moment, and not where it would be at other moments. */
// One unit is one pixel of a full 1024 picture. A cut-out from a bigger picture brings its own.
const unit = S => S.unit || S.W / 1024;
/* Speeds it looks for, in shrunk pixels a minute. The default is what SOHO C2 was set up on: 24 to 101 pixels an hour on a
   1024 picture. A camera can bring its own range in pixels an hour, S.fast, so a picture shrunk more is still
   searched for the same real speeds. A slower range gets a finer grid, so it has as many steps. */
const FAST = [0.10, 0.42], STEP = 0.008;
const grids = S => S.G ??= (() => { const q = S.Z[0].q, [lo, hi] = S.fast ? S.fast.map(x => x / 60 / q) : FAST, d = S.fast ? STEP * hi / FAST[1] : STEP; return {hi, d, VF: speeds(lo, hi, d), VL: speeds(lo, hi, 2 * d), VS: speeds(0, lo - 1e-6, d)}; })();
function median3(v, W, H) {
  const o = v.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    let a = v[i - W - 1], b = v[i - W], c = v[i - W + 1], d = v[i - 1], e = v[i], f = v[i + 1], g = v[i + W - 1], h = v[i + W], k = v[i + W + 1], t;
    if (b > c) t = b, b = c, c = t; if (e > f) t = e, e = f, f = t; if (h > k) t = h, h = k, k = t;
    if (a > b) t = a, a = b, b = t; if (d > e) t = d, d = e, e = t; if (g > h) t = g, g = h, h = t;
    if (b > c) t = b, b = c, c = t; if (e > f) t = e, e = f, f = t; if (h > k) t = h, h = k, k = t;
    const lo = Math.max(a, d, g), hi = Math.min(c, f, k), m = Math.max(Math.min(b, e), Math.min(Math.max(b, e), h));
    o[i] = Math.max(Math.min(lo, m), Math.min(Math.max(lo, m), hi));
  }
  return o;
}
function spread(r, W, H, R) { // local noise, not counting the brightest 1 in 100
  const s = []; for (let i = 0; i < r.length; i += 29) s.push(r[i]);
  s.sort((a, b) => a - b); const top = s[s.length * 0.99 | 0];
  return box(r.map(x => Math.min(x, top) ** 2), W, H, R).map(x => Math.sqrt(Math.max(0, x)) + 1e-6);
}
function bin2(v, W, H) {
  const w = W >> 1, h = H >> 1, o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 2 * y * W + 2 * x; o[y * w + x] = (v[i] + v[i + 1] + v[i + W] + v[i + W + 1]) / 4; }
  return o;
}
function clean(S, f) {
  let {W, H} = S, v = residual(S, f);
  const m = median3(v, W, H), r = v.map((x, i) => x - m[i]), sd = spread(r, W, H, 15);
  for (let i = 0; i < v.length; i++) if (r[i] > 4 * sd[i]) v[i] = m[i]; // specks and rays
  const big = Math.max(W, H);
  if (big >= 700) { v = bin2(v, W, H); W >>= 1; H >>= 1; }
  const a = blur(v, W, H, 1.2), b = blur(v, W, H, 5); v = a.map((x, i) => x - b[i]);
  const sd2 = spread(v, W, H, 15); v = v.map((x, i) => x / sd2[i]);
  if (big >= 350) { v = bin2(v, W, H).map(x => x * 2); W >>= 1; H >>= 1; }
  v = v.map(x => Math.min(6, Math.max(-3, x)));
  if (S.mid) { const q = S.W / W, R = S.disc + 20; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot((x + 0.5) * q - S.mid[0], (y + 0.5) * q - S.mid[1]) < R) v[y * W + x] = 0; }
  return {z: v, w: W, h: H, q: S.W / W, u: S.unit};
}
/* ---- the drawn shape ----
   c.p is the outline in pixels. c.line means it was drawn as an open line, so what counts is being close to it.
   Without c.p it is a plain circle, from a tap. */
function gap(p, x, y, open) { // distance to the outline
  let d = 1e9; for (let i = open ? 1 : 0; i < p.length; i++) { const [ax, ay] = p[i ? i - 1 : p.length - 1], [bx, by] = p[i], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy + 1e-9))); d = Math.min(d, Math.hypot(ax + t * ux - x, ay + t * uy - y)); }
  return d;
}
function inside(c, x, y, pad = 0) {
  if (!c.p) return Math.hypot(x - c.x, y - c.y) <= c.r + pad;
  if (Math.hypot(x - c.x, y - c.y) > c.r + pad + (c.line || 0)) return false;
  if (c.line) return gap(c.p, x, y, true) <= c.line + pad;
  let o = false; const p = c.p;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) o = !o;
  return o || pad > 0 && gap(p, x, y) <= pad;
}
// radius of a circle with the same area
const evenR = c => c.even ??= !c.p ? c.r : c.line ? Math.sqrt(c.p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - c.p[i - 1][0], q[1] - c.p[i - 1][1]) : 0, 0) * 2 * c.line / Math.PI + c.line ** 2) : Math.sqrt(Math.abs(c.p.reduce((a, q, i) => { const u = c.p[(i + 1) % c.p.length]; return a + q[0] * u[1] - u[0] * q[1]; }, 0)) / 2 / Math.PI);
const slim = c => !!c.p && (c.r + (c.line || 0)) / evenR(c) > 1.8;
// how well a path follows the shape: the share of it inside, or the share of the shape it runs along
function follows(c, path, W, H) {
  let n = 0, k = 0, lo = 1e9, hi = -1e9; const a = path[0], b = path[path.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  for (let i = 0; i <= 60; i++) { const x = a[0] + (b[0] - a[0]) * i / 60, y = a[1] + (b[1] - a[1]) * i / 60; if (x < 0 || y < 0 || x >= W || y >= H) continue; n++; if (inside(c, x, y, 3)) { k++; const t = x * ux + y * uy; lo = Math.min(lo, t); hi = Math.max(hi, t); } }
  if (!k) return 0;
  let e0 = 1e9, e1 = -1e9; if (c.p) for (const [x, y] of c.p) { const t = x * ux + y * uy; e0 = Math.min(e0, t); e1 = Math.max(e1, t); } else { e0 = 0; e1 = 2 * c.r; }
  const run = Math.min(1, (hi - lo) / Math.max(1, e1 - e0)); return slim(c) ? Math.min(run, (hi - lo) / c.r) : Math.max(k / n, run); // a long thin shape was drawn along something, so the path must run along it too
}
/* A long thin line of light in one frame. Bright dots in the shape are joined in pairs, and a pair counts when the
   light runs all the way along between them. */
function streak(S, f, c) {
  const {W, H} = S, u = unit(S), tone = i => { S.R ??= []; if (S.R[i]) return S.R[i]; const v = residual(S, i), a = blur(v, W, H, 0.7), b = blur(v, W, H, 6), z = a.map((x, j) => x - b[j]), sd = spread(z, W, H, 15); return S.R[i] = z.map((x, j) => x / sd[j]); };
  const z = tone(f), dots = [], at = (g, x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= W || y >= H ? 0 : g[y * W + x]; }, R = c.r + (c.line || 0);
  for (let y = Math.max(1, Math.floor(c.y - R)); y <= Math.min(H - 2, c.y + R); y++) for (let x = Math.max(1, Math.floor(c.x - R)); x <= Math.min(W - 2, c.x + R); x++) {
    const q = z[y * W + x]; if (q < 3 || S.mid && Math.hypot(x - S.mid[0], y - S.mid[1]) < S.disc + 6 || !inside(c, x, y, 3)) continue;
    let top = true; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (z[(y + b) * W + x + a] > q) top = false;
    if (top) dots.push([x, y, q]);
  }
  dots.sort((a, b) => b[2] - a[2]); dots.length = Math.min(dots.length, 160);
  const along = (g, a, b, off = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, o = []; for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n + nx * off, y = a[1] + (b[1] - a[1]) * i / n + ny * off; o.push(Math.max(at(g, x, y), at(g, x + nx, y + ny), at(g, x - nx, y - ny))); } return o; };
  const lit = o => { let k = 0, run = 0, hole = 0; for (const x of o) if (x > 1.8) { k++; run = 0; } else hole = Math.max(hole, ++run); return [k / o.length, hole]; };
  let best = null;
  for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
    const a = dots[i], b = dots[j], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L < 24 * u || best && L <= best.L) continue;
    const mid = [1, 2, 3].map(t => { const x = a[0] + (b[0] - a[0]) * t / 4, y = a[1] + (b[1] - a[1]) * t / 4; let m = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) m = Math.max(m, at(z, x + p, y + q)); return m; }); if (mid.filter(x => x > 1.8).length < 2) continue;
    const run = along(z, a, b), [k, hole] = lit(run), mean = run.reduce((p, q) => p + Math.min(q, 12), 0) / run.length; if (k < 0.85 || mean < 4.5 || hole > Math.max(3, L * 0.1)) continue;
    const side = [-6, 6].map(o => lit(along(z, a, b, o))[0]); if (Math.max(...side) > k - 0.3) continue;
    best = {L, a: [a[0], a[1]], b: [b[0], b[1]], k, mean};
  }
  if (!best) return null;
  best.also = []; for (let i = Math.max(0, f - 2); i <= Math.min(S.res.length - 1, f + 2); i++) if (i !== f && lit(along(tone(i), best.a, best.b))[0] > 0.6) best.also.push(i);
  best.f = f; return best.also.length ? null : best; // seen again in the same place, so it is glow or a slow tail
}
// Best paths through the circle at time m[f], or at any time when f is null
function paths(Z, m, c, f, vs, order, fine, G) {
  const {w, h, q} = Z[0], n = Z.length, t0 = m.reduce((a, b) => a + b, 0) / n, cx = c.x / q, cy = c.y / q, r = evenR(c) / q, R = Math.max(1.5, (c.r + (c.line || 0)) / q), hold = c.p ? (i, j) => inside(c, (i + 0.5) * q - 0.5, (j + 0.5) * q - 0.5, 3 * (Z[0].u || Z[0].w * q / 1024)) : (i, j) => Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= R;
  const spots = []; for (let j = Math.ceil(cy - R - 1.5); j <= cy + R + 1; j++) for (let i = Math.ceil(cx - R - 1.5); i <= cx + R + 1; i++) if (hold(i, j)) spots.push([i, j]);
  if (fine && Z[0].u && spots.length > 3000) { let k = 0; for (const s of spots) if ((s[0] + s[1]) % 2 === 0) spots[k++] = s; spots.length = k; } // every second one, since the tuning below looks one step around
  // a path must run along a long thin shape, so skip directions across it, and don't start from every frame
  const long = f === null && slim(c), gapT = n > 1 ? (m[n - 1] - m[0]) / (n - 1) : 1, skip = long ? Math.max(1, Math.floor(0.35 * R / G.hi / gapT)) : 1;
  if (long) { let a = 0, b = 0, d = 0; for (const [x, y] of c.p) { const u = x - c.x, v = y - c.y; a += u * u; b += v * v; d += u * v; } const th = Math.atan2(2 * d, a - b) / 2, X = Math.cos(th), Y = Math.sin(th); vs = vs.filter(([x, y]) => Math.abs(x * X + y * Y) >= 0.75 * Math.hypot(x, y)); }
  const refs = skip > 1 ? m.filter((_, i) => i % skip === 0 || i === n - 1) : f === null ? m.flatMap((t, i) => i && r < 5 ? [(t + m[i - 1]) / 2, t] : [t]) : [m[f]];
  const PW = 3 * w, stamp = new Int32Array(PW * 3 * h).fill(-1), best = new Float32Array(PW * 3 * h).fill(-99), who = new Int32Array(PW * 3 * h), ox = new Int32Array(n), oy = new Int32Array(n), z = order.map(i => Z[i].z);
  for (let g = 0; g < vs.length; g++) {
    const [vx, vy] = vs[g];
    for (let k = 0; k < n; k++) { ox[k] = Math.round(vx * (m[k] - t0)); oy[k] = Math.round(vy * (m[k] - t0)); }
    for (const t of refs) {
      const dx = Math.round(vx * (t - t0)), dy = Math.round(vy * (t - t0));
      for (const [i, j] of spots) {
        const x0 = i - dx, y0 = j - dy, P = (y0 + h) * PW + x0 + w;
        if (x0 < -w || x0 >= 2 * w || y0 < -h || y0 >= 2 * h || stamp[P] === g) continue;
        stamp[P] = g;
        let s = 0, top = -9, c = 0;
        for (let k = 0; k < n; k++) { const x = x0 + ox[k], y = y0 + oy[k]; if (x < 0 || y < 0 || x >= w || y >= h) continue; const u = z[k][y * w + x]; c++; s += u; if (u > top) top = u; }
        if (c < Math.min(5, n)) continue;
        s = (s - top) / Math.sqrt(c - 1);
        if (s > best[P]) { best[P] = s; who[P] = g; }
      }
    }
  }
  const list = [];
  for (let P = 0; P < best.length; P++) if (best[P] > 0) list.push(P);
  list.sort((a, b) => best[b] - best[a]);
  const apart = (a, k) => { const o = []; for (const p of a) { if (o.every(u => Math.hypot(u.x - p.x, u.y - p.y) >= 4)) o.push(p); if (o.length >= k) break; } return o; };
  let top = apart({*[Symbol.iterator]() { for (const P of list) { const [vx, vy] = vs[who[P]]; yield {x: P % PW - w, y: (P / PW | 0) - h, vx, vy, sum: best[P]}; } }}, fine || f === null ? 40 : 12);
  if (fine) { // the first pass used a loose grid of speeds; tune the best ones
    const sum = (x0, y0, vx, vy) => { let s = 0, t = -9, c = 0; for (let k = 0; k < n; k++) { const x = x0 + Math.round(vx * (m[k] - t0)), y = y0 + Math.round(vy * (m[k] - t0)); if (x < 0 || y < 0 || x >= w || y >= h) continue; const u = z[k][y * w + x]; c++; s += u; if (u > t) t = u; } return c < Math.min(5, n) ? -99 : (s - t) / Math.sqrt(c - 1); };
    for (const p of top) { const o = {...p}; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const vx = o.vx + a * G.d, vy = o.vy + b * G.d, q = sum(o.x + i, o.y + j, vx, vy); if (q > p.sum) Object.assign(p, {x: o.x + i, y: o.y + j, vx, vy, sum: q}); } }
    top = apart(top.sort((a, b) => b.sum - a.sum), 40);
  }
  if (f === null) top = top.filter(p => follows(c, m.map(t => [(p.x + p.vx * (t - t0) + 0.5) * q - 0.5, (p.y + p.vy * (t - t0) + 0.5) * q - 0.5]), w * q, h * q) >= 0.5);
  top = top.slice(0, 12);
  return top.map(p => ({...p, t0, ...inOrder(z, w, h, m, p.x, p.y, p.vx, p.vy, t0)}));
}
function inOrder(z, w, h, m, x, y, vx, vy, t0) { // light at its own time slot, against light at the wrong slots
  const n = z.length, own = Array(n).fill(null), off = [];
  for (let j = 0; j < n; j++) {
    const px = Math.round(x + vx * (m[j] - t0)), py = Math.round(y + vy * (m[j] - t0)); if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) continue;
    for (let k = 0; k < n; k++) { let t = -9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) t = Math.max(t, z[k][(py + b) * w + px + a]); if (j === k) own[k] = t; else off.push(t); }
  }
  const o = own.filter(x => x !== null); if (o.length < 4) return {score: 0, own, high: 9, rest: 0};
  const mean = a => a.reduce((p, q) => p + q, 0) / a.length; off.sort((a, b) => a - b);
  return {score: mean(o) - mean(off), rest: (mean(o) * o.length - Math.max(...o)) / (o.length - 1) - mean(off), own, high: Math.max(1.5, off[off.length * 0.9 | 0])};
}
const speeds = (lo, hi, d) => { const a = [], n = Math.round(hi / d); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const s = Math.hypot(i, j) * d; if (s >= lo && s <= hi) a.push([i * d, j * d]); } return a; };
/* On the GOES-19 camera nearly every shape holds a star, so stars are taken out before looking for movers. All stars
   drift together. The drift that lines them up best is found from the frames themselves, then each frame loses the
   middle value of its neighbours moved along that drift. */
function drift(Z, m, [lo, hi]) { // in shrunk pixels a minute
  const {w, h} = Z[0], n = Z.length, t0 = m[n >> 1]; let best = -1, out = null;
  const trial = (vx, vy) => {
    const ox = m.map(t => Math.round(vx * (t - t0))), oy = m.map(t => Math.round(vy * (t - t0))); let hit = 0;
    for (let y = 12; y < h - 12; y++) for (let x = 12; x < w - 12; x++) { let s = 0; for (let k = 0; k < n; k++) { const i = x + ox[k], j = y + oy[k]; if (i >= 0 && j >= 0 && i < w && j < h) s += Z[k].z[j * w + i]; } s /= Math.sqrt(n); if (s > 7) hit += Math.min(s, 15) - 7; }
    if (hit > best) { best = hit; out = [vx, vy]; }
  };
  for (let a = 0; a < 48; a++) for (let v = lo; v <= hi + 1e-9; v += (hi - lo) / 4) trial(v * Math.cos(a * Math.PI / 24), v * Math.sin(a * Math.PI / 24));
  const [x, y] = out; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) trial(x + a * 0.0025, y + b * 0.0025);
  return best > 0 ? out : null;
}
function starless(Z, m, v, only) {
  const {w, h} = Z[0], n = Z.length;
  return (only === undefined ? Z : [Z[only]]).map((F, i) => {
    if (only !== undefined) i = only; const o = new Float32Array(w * h), near = m.map((t, j) => [Math.abs(j - i), j]).filter(a => a[0]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(a => { const dx = v[0] * (m[a[1]] - m[i]), dy = v[1] * (m[a[1]] - m[i]), ix = Math.floor(dx), iy = Math.floor(dy); return {z: Z[a[1]].z, ix, iy, fx: dx - ix, fy: dy - iy}; }), t = new Float32Array(8);
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
      let c = 0; for (const a of near) { const X = x + a.ix, Y = y + a.iy; if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) continue; const q = Y * w + X, u = (a.z[q] * (1 - a.fx) + a.z[q + 1] * a.fx) * (1 - a.fy) + (a.z[q + w] * (1 - a.fx) + a.z[q + w + 1] * a.fx) * a.fy; let j = c++; while (j && t[j - 1] > u) { t[j] = t[j - 1]; j--; } t[j] = u; }
      const s = c > 3 ? (t[(c - 1) >> 1] + t[c >> 1]) / 2 : 0; o[p] = s > 3.5 ? Math.min(0, F.z[p] - s) : Math.max(-3, F.z[p] - Math.max(0, s));
    }
    return {...F, z: o};
  });
}
function movers(S, m) { if (!S.star) return S.Z; if (!S.Y) { const q = S.Z[0].q, v = drift(S.Z, m, [S.star[1], S.star[2]].map(x => x * unit(S) / q / 60)); S.sky = v && v.map(x => x * q * 60); S.Y = v ? starless(S.Z, m, v) : S.Z; } return S.Y; }
function judge(S, times, c, f, order) {
  const n = S.res.length, m = times.map(t => (t - times[0]) / 6e4); order ??= m.map((_, i) => i);
  S.Z ??= []; for (let i = 0; i < n; i++) S.Z[i] ??= clean(S, i);
  const q = S.Z[0].q, G = grids(S), big = evenR(c) / q > (f === null ? 5 : 10), fast = paths(movers(S, m), m, c, f, big ? G.VL : G.VF, order, big, G), slow = paths(S.Z, m, c, f, G.VS, order, false, G);
  const peak = S.res.map((e, k) => { let t = 0; const R = Math.max(3, c.r + (c.line || 0)); for (let y = Math.max(0, Math.ceil(c.y - R)); y <= Math.min(S.H - 1, c.y + R); y++) for (let x = Math.max(0, Math.ceil(c.x - R)); x <= Math.min(S.W - 1, c.x + R); x++) if (c.p ? inside(c, x, y) : Math.hypot(x - c.x, y - c.y) <= R) { const u = e[y * S.W + x]; if (u) t = Math.max(t, LUT[u]); } return t; });
  const out = p => p && {sum: p.sum, score: p.score, rest: p.rest, speed: Math.hypot(p.vx, p.vy) * q * 60, own: p.own, high: S.fast ? Math.min(p.high, 5.99) : p.high, /* light is cut off at 6, so on slow cameras a frame at the cut-off counts as seen; SOHO keeps the rule it was measured with */ vx: p.vx * q * 60, vy: p.vy * q * 60, path: m.map(t => [(p.x + p.vx * (t - p.t0) + 0.5) * q - 0.5, (p.y + p.vy * (t - p.t0) + 0.5) * q - 0.5])};
  fast.sort((a, b) => b.score - a.score);
  // 1 is straight out from the Sun, -1 straight in. Gas leaving the Sun goes straight out and would pass for a comet
  const away = p => { if (!S.mid) return 0; const t = m[f ?? n >> 1] - p.t0, u = (p.x + p.vx * t + 0.5) * q - S.mid[0], v = (p.y + p.vy * t + 0.5) * q - S.mid[1]; return (p.vx * u + p.vy * v) / (Math.hypot(p.vx, p.vy) * Math.hypot(u, v) + 1e-9); };
  for (const p of fast) p.away = away(p);
  const best = fast.find(p => p.away < 0.9), gas = fast.find(p => p.away >= 0.9), a = out(best); if (a) a.away = best.away;
  return {fast: a, gas: out(gas), slow: out(slow[0]), peak};
}
// The answer in one word. Limits were set on 52 known comets and checked on 40 others
const NEED = {score: 2.4, sum: 10, rest: 1.8, seen: 5, wide: 2.7};
function onDisc(S, c) { let n = 0, k = 0; const R = c.r + (c.line || 0), d = R / 12; for (let y = c.y - R; y <= c.y + R; y += d) for (let x = c.x - R; x <= c.x + R; x += d) if (inside(c, x, y)) { n++; if (Math.hypot(x - S.mid[0], y - S.mid[1]) < S.disc) k++; } return k > n / 2; }
function verdict(S, c, f, r) {
  const seen = p => p.own.filter(x => x !== null && x > p.high).length, pass = (p, a, b, d, n) => p && p.score >= a && p.sum >= b && p.rest >= d && seen(p) >= n;
  const a = r.fast, g = r.gas, s = r.slow, need = evenR(c) > 50 * unit(S) ? NEED.wide : NEED.score, slow = s ? s.sum : 0;
  const mid = [...r.peak].sort((x, y) => x - y)[r.peak.length >> 1], hits = r.peak.flatMap((x, i) => x > Math.max(7, 2 * mid) ? [i] : []);
  const one = hits.length && hits.length <= 2 && (f === null || hits.includes(f)) ? hits : null, base = {need, hits: one};
  if (S.mid && onDisc(S, c)) return {...base, kind: 'disc'};
  const good = pass(a, need, NEED.sum, NEED.rest, NEED.seen);
  if (good && (S.star || a.sum >= slow)) return {...base, kind: 'comet'};
  if (r.streak) return {...base, kind: 'streak', also: good};
  if (s && slow >= 12 && slow > (a ? a.sum : 0)) { if (good) return {...base, kind: 'both'}; const v = s.speed / unit(S), [a0, a1, a2] = S.star || [5, 8, 17]; return {...base, kind: v < a0 ? 'still' : v > a1 && v < a2 && S.mid ? 'star' : 'slow'}; }
  if (pass(g, need, NEED.sum, NEED.rest, NEED.seen)) return {...base, kind: 'gas'};
  if (pass(a, 2, 8.5, 1.4, 4)) return {...base, kind: 'maybe'};
  return {...base, kind: one ? 'hit' : 'none'};
}
// the frame he drew on first, then the others when he marked a trail
function findStreak(S, c, f, at) { S.R ??= []; const one = streak(S, at, c); if (one || f !== null) return one; for (let i = 0; i < S.res.length; i++) { const k = i !== at && streak(S, i, c); if (k) return k; if (i > 2) S.R[i - 3] = null; } return null; }
// Long sets are tested on up to 40 frames around the one shown
function ask(m) {
  const S = sets.get(m.id), n = S.res.length, a = Math.max(0, Math.min(n - 40, m.at - 20)), b = Math.min(n, a + 40);
  S.mid = m.mid; S.disc = m.disc; S.unit = m.unit; S.star = m.star; if (String(S.fast) !== String(m.fast)) { S.fast = m.fast; S.G = null; } S.Z ??= [];
  for (let i = a; i < b; i++) { S.Z[i] ??= clean(S, i); postMessage({type: 'judging', id: m.id, tag: m.tag, done: i - a + 1, total: b - a}); }
  const T = {...S, R: null, Y: S.from === a ? S.Y : null, res: S.res.slice(a, b), Z: S.Z.slice(a, b)}, f = m.f === null ? null : m.f - a, r = judge(T, m.times.slice(a, b), m.c, f);
  S.Y = T.Y; S.from = a; // stars are only taken out once for the same frames
  r.streak = findStreak(T, m.c, f, m.at - a);
  const v = verdict(T, m.c, f, r); if (v.hits) v.hits = v.hits.map(i => i + a);
  if (r.streak) { r.streak.f += a; r.streak.also = r.streak.also.map(i => i + a); }
  postMessage({type: 'judged', id: m.id, tag: m.tag, from: a, count: b - a, r, v});
}

/* ---- which light is a star ----
   Stars all drift together across the picture. Bright dots are paired between frames, and the one speed that most pairs
   share is the star drift. A spot counts as a suspected star in a frame when the other frames, moved along that drift,
   show light there too. Something that moves another way, like a comet, does not line up and is left alone. */
const FAINT = 1.1; // the lined-up middle value has to beat this many times the noise
function toneOf(S, i) { // strength over the local noise, 0 to 27 in steps of an eighth, 0 means no data
  const {W, H} = S, a = residual(S, i), e = S.res[i], lo = blur(a, W, H, 0.8), hi = blur(a, W, H, 5), z = lo.map((x, j) => x - hi[j]), sd = spread(z, W, H, 15), o = new Uint8Array(W * H);
  for (let j = 0; j < o.length; j++) if (e[j] && sd[j] > 0) o[j] = Math.min(255, Math.max(1, Math.round(z[j] / sd[j] * 8 + 33)));
  return o;
}
const VAL = Float32Array.from({length: 256}, (_, i) => (i - 33) / 8);
function skyDrift(S, Z, h, [lo, hi]) { // pixels an hour, or null when no speed stands out
  const {W, H} = S, n = Z.length;
  const dots = Z.map(z => { const d = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x, q = z[i]; if (q < 81 || S.mid && Math.hypot(x - S.mid[0], y - S.mid[1]) < S.disc + 8) continue;
      if (z[i - 1] > q || z[i + 1] >= q || z[i - W] > q || z[i + W] >= q || z[i - W - 1] > q || z[i + W + 1] > q || z[i - W + 1] > q || z[i + W - 1] > q) continue; d.push([x, y, q]); }
    return d.sort((a, b) => b[2] - a[2]).slice(0, 260); });
  const R = Math.ceil(hi) + 3, N = 2 * R + 1, G = new Float32Array(N * N);
  for (let f = 0; f < n; f++) for (let g = f + 1; g < n; g++) { const dt = h[g] - h[f]; if (dt < 0.7 || dt > 1.7) continue;
    for (const a of dots[f]) for (const b of dots[g]) { const x = Math.round((b[0] - a[0]) / dt) + R, y = Math.round((b[1] - a[1]) / dt) + R; if (x >= 0 && y >= 0 && x < N && y < N) G[y * N + x]++; } }
  let best = 0, at = null, sum = 0, k = 0;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const r = Math.hypot(x - R, y - R); if (r < lo || r > hi) continue; let t = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) t += G[(y + j) * N + x + i]; sum += t; k++; if (t > best) { best = t; at = [x - R, y - R]; } }
  const usual = sum / Math.max(1, k); S.stand = [best, usual];
  if (!at || best < 25 || best < usual + 7 * Math.sqrt(usual + 1)) return null;
  let v = at;
  for (const far of [1.7, 3, 6]) { let a = 0, bx = 0, by = 0; // line the same dots up over longer and longer gaps
    for (let f = 0; f < n; f++) for (let g = f + 1; g < n; g++) { const dt = h[g] - h[f]; if (dt < far / 4 || dt > far) continue;
      for (const p of dots[f]) for (const q of dots[g]) { const x = q[0] - p[0], y = q[1] - p[1]; if (Math.hypot(x - v[0] * dt, y - v[1] * dt) < 1.6) { a += dt * dt; bx += dt * x; by += dt * y; } } }
    if (a) v = [bx / a, by / a]; }
  return v;
}
function starsIn(S, Z, h, v, f) { // 1 where frame f shows a suspected star
  const {W, H} = S, N = W * H, z = Z[f], o = new Uint8Array(N), c = new Float32Array(N), t = new Float32Array(14);
  const near = h.map((x, j) => [Math.abs(x - h[f]), j]).filter(a => a[1] !== f).sort((a, b) => a[0] - b[0]).slice(0, 14)
    .map(a => { const dx = v[0] * (h[a[1]] - h[f]), dy = v[1] * (h[a[1]] - h[f]), ix = Math.floor(dx), iy = Math.floor(dy), fx = dx - ix, fy = dy - iy; return {z: Z[a[1]], ix, iy, w: [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]}; });
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
    if (z[p] < 41) continue; // under the noise here, so there is nothing to colour
    let k = 0; for (const a of near) { const X = x + a.ix, Y = y + a.iy; if (X < 0 || Y < 0 || X >= W - 1 || Y >= H - 1) continue; const q = Y * W + X, A = a.z[q], B = a.z[q + 1], C = a.z[q + W], D = a.z[q + W + 1]; if (!A || !B || !C || !D) continue;
      const u = VAL[A] * a.w[0] + VAL[B] * a.w[1] + VAL[C] * a.w[2] + VAL[D] * a.w[3]; let j = k++; while (j && t[j - 1] > u) { t[j] = t[j - 1]; j--; } t[j] = u; }
    if (k > 2) c[p] = (t[(k - 1) >> 1] + t[k >> 1]) / 2 * (k < 6 ? 0.8 : 1);
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1, p = y * W + 1; x < W - 1; x++, p++) { const F = VAL[z[p]]; if (z[p] < 41) continue;
    const s = Math.max(c[p], 0.75 * Math.max(c[p - 1], c[p + 1], c[p - W], c[p + W]));
    if (s > FAINT && (F < 6 || F < 3.5 * s + 3)) o[p] = 1; } // far brighter than the star that lines up: something else is on top of it
  for (let turn = 0; turn < 2; turn++) { // take in the soft edge of each star, as long as it gets fainter going out
    const was = o.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1, p = y * W + 1; x < W - 1; x++, p++) if (!was[p] && z[p]) for (const q of [p - 1, p + 1, p - W, p + W]) if (was[q] && z[q] > z[p]) { o[p] = 1; break; } }
  return o;
}
function findStars(m) {
  const S = sets.get(m.id), n = S.res.length, h = m.times.map(t => (t - m.times[0]) / 36e5); S.mid = m.mid; S.disc = m.disc; S.unit = m.unit;
  const Z = []; for (let i = 0; i < n; i++) { Z.push(toneOf(S, i)); postMessage({type: 'starring', id: m.id, done: i + 1, total: 2 * n}); }
  const v = n > 4 ? skyDrift(S, Z, h, m.range.map(x => x * unit(S))) : null;
  if (!v) return postMessage({type: 'stars', id: m.id, v: null, stand: S.stand});
  const w = S.W >> 1, full = [], half = [];
  for (let f = 0; f < n; f++) { const a = starsIn(S, Z, h, v, f), b = new Uint8Array(w * (S.H >> 1)), z = Z[f];
    for (let y = 0; y < S.H >> 1; y++) for (let x = 0; x < w; x++) { let q = 2 * y * S.W + 2 * x, i = q; for (const j of [q + 1, q + S.W, q + S.W + 1]) if (z[j] > z[i]) i = j; b[y * w + x] = a[i]; }
    full.push(a); half.push(b); postMessage({type: 'starring', id: m.id, done: n + f + 1, total: 2 * n}); }
  postMessage({type: 'stars', id: m.id, v, full, half}, [...full, ...half].map(a => a.buffer));
}

/* ---- add all the photos together along a marked line ----
   Every photo is slid so that the line lands in the middle, then all are added up. Light that moves along the line piles up.
   Grain, camera hits and light that moves another way do not. The marks sit on bright dots because they were put there, so
   the answer comes from the photos that were NOT marked. How often luck does as well is measured on the picture itself: the
   same adding up on up to 300 lines nearby, with the same direction and speed. */
const ADD = {cap: 6, low: -4, near: 15, far: 90, lines: 300, nudge: 4, half: 20};
function evenOut(S, f, [X0, Y0, W, H]) { // one piece of a photo: strength over the local noise in eighths, 0 means no data. Very bright specks are cut off before the blur, so one can't win alone
  const e = S.res[f], a = new Float32Array(W * H), top = ADD.cap, low = ADD.low, soft = LUT.map(v => v > top ? top : v < -top ? -top : v); soft[0] = 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0, q = (y + Y0) * S.W + X0; x < W; x++, i++, q++) a[i] = soft[e[q]];
  const z = blur(a, W, H, 1), hi = blur(a, W, H, 6); for (let i = 0; i < z.length; i++) z[i] -= hi[i];
  const sd = spread(z, W, H, 15), o = new Uint8Array(W * H), R = S.mid ? ((S.disc || 0) + 6) ** 2 : 0, mx = S.mid ? S.mid[0] - X0 : 0, my = S.mid ? S.mid[1] - Y0 : 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0, q = (y + Y0) * S.W + X0; x < W; x++, i++, q++) if (e[q] && sd[i] > 0.01 && !(R && (x - mx) * (x - mx) + (y - my) * (y - my) < R)) { let v = z[i] / sd[i]; v = v > top ? top : v < low ? low : v; o[i] = v * 8 + 33.5; }
  return o;
}
function addUp(m, say = () => {}) {
  const S = sets.get(m.id), n = S.res.length, h = m.times.map(t => (t - m.times[0]) / 36e5), {vx, vy, t0} = m.line; S.mid = m.mid; S.disc = m.disc;
  // only the piece of the picture around the line is worked on, with room for the nearby lines
  const P = m.path || h.map(t => [m.line.x + vx * (t - t0), m.line.y + vy * (t - t0)]); const on = P.filter(([x, y]) => x >= 0 && y >= 0 && x < S.W && y < S.H), pad = ADD.far + ADD.half + 40, span = (k, top) => { const v = on.map(p => p[k]), lo = Math.max(0, Math.floor(Math.min(...v) - pad)); return [lo, Math.min(top, Math.ceil(Math.max(...v) + pad)) - lo]; };
  if (!on.length) throw Error('the line does not cross the picture');
  const [X0, W] = span(0, S.W), [Y0, H] = span(1, S.H), E = []; for (let f = 0; f < n; f++) { E.push(evenOut(S, f, [X0, Y0, W, H])); say(f + 1, n); }
  const base = P.map(([x, y]) => [x - X0, y - Y0]), marked = m.marked.slice().sort((a, b) => a - b), a = m.path ? h[0] : h[marked[0]], b = m.path ? h[n - 1] : h[marked[marked.length - 1]];
  const inn = (x, y) => x >= 4 && y >= 4 && x < W - 4 && y < H - 4, some = (x, y) => { x = Math.round(x); y = Math.round(y); return inn(x, y) && E[Math.floor(n / 2)][y * W + x] > 0; };
  // marks can be a little off, so both ends of the line may move by up to 4 pixels. The nearby lines get the same freedom
  // First every second pixel is tried, then the pixels right around the best
  const N = ADD.nudge, G = []; for (let i = -N; i <= N; i += 2) for (let j = -N; j <= N; j += 2) for (let k = -N; k <= N; k += 2) for (let l = -N; l <= N; l += 2) if (i * i + j * j <= N * N + 1 && k * k + l * l <= N * N + 1) G.push([i, j, k, l]);
  G.sort((p, q) => p.reduce((s, v) => s + v * v, 0) - q.reduce((s, v) => s + v * v, 0));
  const near = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (let l = -1; l <= 1; l++) if (i || j || k || l) near.push([i, j, k, l]);
  const run = (F, ox, oy) => { // the best adding up of photos F on the line moved by ox, oy
    const X = [], Y = [], u = [], z = []; for (const f of F) { const x = base[f][0] + ox, y = base[f][1] + oy; if (!some(x, y)) continue; X.push(x); Y.push(y); u.push((h[f] - a) / (b - a)); z.push(E[f]); }
    const c = X.length; let best = -99, at = G[0]; if (!c) return {s: NaN, c, at};
    const go = (a0, a1, b0, b1) => { let t = 0, k = 0; for (let i = 0; i < c; i++) { const px = Math.round(X[i] + a0 + (b0 - a0) * u[i]), py = Math.round(Y[i] + a1 + (b1 - a1) * u[i]); if (!inn(px, py)) continue; const q = z[i][py * W + px]; if (q) { t += q - 33; k++; } } const s = k ? t / 8 / Math.sqrt(k) : -99; if (s > best) { best = s; at = [a0, a1, b0, b1]; } };
    for (const g of G) go(g[0], g[1], g[2], g[3]);
    const g = at; for (const d of near) go(g[0] + d[0], g[1] + d[1], g[2] + d[2], g[3] + d[3]);
    return {s: best, c, at};
  };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, all = h.map((_, i) => i), blind = all.filter(f => !marked.includes(f));
  const here = (F, ox = 0, oy = 0) => F.reduce((s, f) => s + some(base[f][0] + ox, base[f][1] + oy), 0), tries = []; const need = here(blind.length ? blind : all);
  for (let k = 0; k < 4000 && tries.length < ADD.lines; k++) { const w = 2 * Math.PI * rnd(), r = Math.sqrt(ADD.near ** 2 + rnd() * (ADD.far ** 2 - ADD.near ** 2)), ox = r * Math.cos(w), oy = r * Math.sin(w); if (need && here(blind.length ? blind : all, ox, oy) >= 0.8 * need) tries.push([ox, oy]); }
  const ask = F => { const o = run(F, 0, 0), r = tries.map(([x, y]) => ({...run(F, x, y), x, y})).filter(q => q.s === q.s).sort((p, q) => p.s - q.s); if (!r.length || !(o.s === o.s)) return {s: o.s, c: o.c, at: o.at, lines: 0};
    const mid = r[r.length >> 1], sd = Math.max(0.3, 1.4826 * r.map(q => Math.abs(q.s - mid.s)).sort((p, q) => p - q)[r.length >> 1]);
    return {s: o.s, c: o.c, at: o.at, lines: r.length, beat: r.filter(q => q.s >= o.s).length, mid: mid.s, top: r[r.length - 1].s, z: (o.s - mid.s) / sd, ref: mid}; };
  const A = ask(all), B = blind.length ? ask(blind) : null, w = 2 * ADD.half + 1;
  const shot = (F, g, ox = 0, oy = 0) => { // the slid and added photos around the line, in times the noise
    const o = new Float32Array(w * w), k = new Uint8Array(w * w);
    for (const f of F) { if (!some(base[f][0] + ox, base[f][1] + oy)) continue; const u = (h[f] - a) / (b - a), cx = Math.round(base[f][0] + ox + g[0] + (g[2] - g[0]) * u), cy = Math.round(base[f][1] + oy + g[1] + (g[3] - g[1]) * u);
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = cx + i - ADD.half, y = cy + j - ADD.half; if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = E[f][y * W + x]; if (q) { o[j * w + i] += (q - 33) / 8; k[j * w + i]++; } } }
    return o.map((x, i) => k[i] ? x / Math.sqrt(k[i]) : NaN); };
  const T = B && B.c ? B : A, F = T === B ? blind : all, thin = q => q && {s: q.s, c: q.c, lines: q.lines, beat: q.beat, mid: q.mid, top: q.top, z: q.z};
  return {w, all: thin(A), blind: thin(B), pics: {all: shot(all, T.at), blind: B && B.c ? shot(blind, B.at) : null, near: T.lines ? shot(F, T.ref.at, T.ref.x, T.ref.y) : null}};
}

let chain = Promise.resolve();
/* "Find possible comets": the search is in hunt.js. It runs beside the queue and lets other work in between its steps, so pictures keep coming and Cancel works */
let seekStop = 0; importScripts('hunt.js?v=20261229d');
async function seek(m) {
  const S0 = sets.get(m.id), S = m.mid ? S0 : {...S0}, c = {...HUNTS[m.cam] || HUNTS.soho}, big = m.scale || 1; S.mid = m.mid || [S.W / 2 - 0.5, S.H / 2 - 0.5]; S.disc = m.disc;
  if (big !== 1) { c.lo *= big; c.hi *= big; } let rest = performance.now(), last = 0; // a real break every 60 ms, so a Cancel or a picture gets in
  const pause = () => performance.now() - rest < 60 ? null : new Promise((yes, no) => setTimeout(() => { rest = performance.now(); if (seekStop === m.tag) no(Error('stopped')); else yes(); }, 0));
  try { const r = await hunt(S, m.times.map(t => (t - m.times[0]) / 6e4), c, (what, part) => { const t = performance.now(); if (t - last > 120 || part >= 1) { last = t; postMessage({type: 'seeking', id: m.id, tag: m.tag, what, part}); } }, pause);
    postMessage({type: 'sought', id: m.id, tag: m.tag, cut: c.cut, top: r.o[0]?.z || 0, o: r.o.filter(g => g.z >= c.cut).slice(0, 12)});
  } catch (e) { postMessage({type: 'sought', id: m.id, tag: m.tag, stopped: e.message === 'stopped', bad: typeof WebAssembly === 'undefined' || e instanceof WebAssembly.CompileError ? 'old' : String(e?.message || e)}); }
}
onmessage = ({data: m}) => { if (m.type === 'seek') { seek(m); return; } if (m.type === 'unseek') { seekStop = m.tag; return; } chain = chain.then(() => handle(m)).catch(e => postMessage({type: 'failed', id: m.id, f: m.f, key: m.key, was: m.type, text: String(e?.message || e)})); };
async function handle(m) {
  if (m.type === 'bg') {
    const d = await pixels(m.bytes, m.mime || 'image/png'), [x0, y0, W, H] = m.cut || [0, 0, d.width, d.height], N = W * H, bg = new Float32Array(N); // a close-up takes its piece of the whole sky
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const q = 4 * ((y + y0) * d.width + x + x0); bg[i] = (d.data[q] * 256 + d.data[q + 1]) / 65535 * m.mx; }
    sets.set(m.id, {W, H, k: m.k, bg, res: []});
    postMessage({type: 'ready', id: m.id, range: range(bg)});
  } else if (m.type === 'frame') {
    const d = await pixels(m.bytes, 'image/webp'), e = new Uint8Array(d.width * d.height);
    for (let i = 0; i < e.length; i++) e[i] = d.data[4 * i];
    sets.get(m.id).res[m.f] = e;
    postMessage({type: 'have', id: m.id, f: m.f});
  } else if (m.type === 'layer') {
    const {full, half} = layer(sets.get(m.id), m.f, m.p);
    postMessage({type: 'layer', id: m.id, f: m.f, key: m.key, full, half}, [full.buffer, half.buffer]);
  } else if (m.type === 'import') await importFiles(m);
  else if (m.type === 'judge') ask(m);
  else if (m.type === 'stars') findStars(m);
  else if (m.type === 'addup') postMessage({type: 'added', id: m.id, tag: m.tag, r: addUp(m, (done, total) => postMessage({type: 'adding', id: m.id, tag: m.tag, done, total}))});
  else if (m.type === 'drop') sets.delete(m.id);
}
