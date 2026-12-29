/* Saves what a view shows as a GIF, packed in one zip with a close-up, a full picture and a text file.
   Everything is made on the device. Nothing is sent anywhere. The first half is plain number work, so a test can run it alone. */
globalThis.CometSave = (() => {
  /* ---- GIF ---- */
  // one picture (red, green, blue, see-through, four bytes a dot) to at most 256 colours. Exact when it has no more than that
  function squeeze(px) {
    const n = px.length >> 2, idx = new Uint8Array(n), seen = new Map(), P = []; let i = 0;
    for (; i < n; i++) { const c = px[4 * i] << 16 | px[4 * i + 1] << 8 | px[4 * i + 2]; let k = seen.get(c); if (k === undefined) { if (P.length === 256) break; seen.set(c, k = P.length); P.push(c); } idx[i] = k; }
    if (i === n) return {idx, pal: P.map(c => [c >> 16, c >> 8 & 255, c & 255])};
    const N = 32768, num = new Uint32Array(N), sum = [new Float64Array(N), new Float64Array(N), new Float64Array(N)], bin = o => (px[o] >> 3) << 10 | (px[o + 1] >> 3) << 5 | px[o + 2] >> 3;
    for (let o = 0; o < px.length; o += 4) { const b = bin(o); num[b]++; sum[0][b] += px[o]; sum[1][b] += px[o + 1]; sum[2][b] += px[o + 2]; }
    const all = []; for (let b = 0; b < N; b++) if (num[b]) all.push({b, n: num[b], c: [sum[0][b] / num[b], sum[1][b] / num[b], sum[2][b] / num[b]]});
    const box = a => { const lo = [255, 255, 255], hi = [0, 0, 0]; let m = 0; for (const e of a) { m += e.n; for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], e.c[c]); hi[c] = Math.max(hi[c], e.c[c]); } } const w = hi.map((h, c) => h - lo[c]), ax = w.indexOf(Math.max(...w)); return {a, m, ax, score: a.length > 1 ? w[ax] * Math.sqrt(m) : -1}; };
    const boxes = [box(all)]; // split the box that is widest and holds the most, so rare bright colours keep their own
    while (boxes.length < 256) {
      let at = 0; boxes.forEach((b, j) => { if (b.score > boxes[at].score) at = j; }); const b = boxes[at]; if (b.score <= 0) break;
      b.a.sort((p, q) => p.c[b.ax] - q.c[b.ax]); let half = 0, j = 0; while (j < b.a.length - 1 && (half += b.a[j].n) < b.m / 2) j++; j = Math.min(b.a.length - 1, Math.max(1, j));
      boxes.splice(at, 1, box(b.a.slice(0, j)), box(b.a.slice(j)));
    }
    const to = new Uint8Array(N), pal = boxes.map((b, k) => { const s = [0, 0, 0]; for (const e of b.a) { to[e.b] = k; for (let c = 0; c < 3; c++) s[c] += e.c[c] * e.n; } return s.map(x => Math.round(x / b.m)); });
    for (let j = 0; j < n; j++) idx[j] = to[bin(4 * j)];
    return {idx, pal};
  }
  class Bytes { // a growing list of bytes
    constructor() { this.b = new Uint8Array(65536); this.n = 0; }
    room(k) { if (this.n + k > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); b.set(this.b); this.b = b; } }
    u8(...a) { this.room(a.length); for (const x of a) this.b[this.n++] = x; }
    u16(...a) { for (const x of a) this.u8(x & 255, x >> 8 & 255); }
    u32(...a) { for (const x of a) this.u8(x & 255, x >>> 8 & 255, x >>> 16 & 255, x >>> 24); }
    put(a) { this.room(a.length); this.b.set(a, this.n); this.n += a.length; }
    text(s) { this.put(new TextEncoder().encode(s)); }
    get out() { return this.b.slice(0, this.n); }
  }
  function lzw(out, idx, bits) { // the packing every GIF uses
    const CLEAR = 1 << bits, END = CLEAR + 1, SIZE = 5003, key = new Int32Array(SIZE), val = new Int32Array(SIZE), block = new Uint8Array(255); let used = 0, hold = 0, held = 0, wide = bits + 1, next = END + 1;
    const byte = x => { block[used++] = x; if (used === 255) { out.u8(255); out.put(block); used = 0; } }, send = c => { hold |= c << held; held += wide; while (held >= 8) { byte(hold & 255); hold >>>= 8; held -= 8; } };
    out.u8(bits); key.fill(-1); send(CLEAR); let cur = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const c = idx[i], k = cur << 8 | c; let h = (c << 4 ^ cur) % SIZE; while (key[h] !== -1 && key[h] !== k) h = (h + 1) % SIZE;
      if (key[h] === k) { cur = val[h]; continue; }
      send(cur);
      if (next < 4096) { if (next === 1 << wide) wide++; key[h] = k; val[h] = next++; } else { send(CLEAR); key.fill(-1); next = END + 1; wide = bits + 1; }
      cur = c;
    }
    send(cur); if (next === 1 << wide && wide < 12) wide++; send(END); if (held) byte(hold & 255); if (used) { out.u8(used); out.put(block.subarray(0, used)); } out.u8(0);
  }
  function gif(W, H) { // add(picture, how long in ms), then done(). It repeats for ever
    const o = new Bytes(); o.text('GIF89a'); o.u16(W, H); o.u8(0x70, 0, 0); o.u8(0x21, 0xff, 11); o.text('NETSCAPE2.0'); o.u8(3, 1, 0, 0, 0);
    return {
      add(px, ms) {
        const {idx, pal} = squeeze(px); let bits = 1; while (1 << bits < pal.length) bits++; const q = Math.max(2, bits);
        o.u8(0x21, 0xf9, 4, 4); o.u16(Math.max(2, Math.round(ms / 10))); o.u8(0, 0); o.u8(0x2c); o.u16(0, 0, W, H); o.u8(0x80 | bits - 1);
        for (let i = 0; i < 1 << bits; i++) o.u8(...(pal[i] || [0, 0, 0])); lzw(o, idx, q);
      },
      get size() { return o.n; }, done() { o.u8(0x3b); return o.out; }};
  }
  /* ---- zip, with the files put in as they are: pictures don't pack any smaller ---- */
  const CRC = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  const crc = a => { let c = -1; for (let i = 0; i < a.length; i++) c = CRC[(c ^ a[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files, when = new Date()) { // files: [name, bytes]
    const o = new Bytes(), dir = new Bytes(), t = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, d = when.getFullYear() - 1980 << 9 | when.getMonth() + 1 << 5 | when.getDate();
    for (const [name, b] of files) {
      const at = o.n, nm = new TextEncoder().encode(name), head = x => { x.u16(20, 0x800, 0, t, d); x.u32(c, b.length, b.length); x.u16(nm.length, 0); }, c = crc(b);
      o.u32(0x04034b50); head(o); o.put(nm); o.put(b);
      dir.u32(0x02014b50); dir.u16(20); head(dir); dir.u16(0, 0, 0); dir.u32(0, at); dir.put(nm);
    }
    const at = o.n; o.put(dir.out); o.u32(0x06054b50); o.u16(0, 0, files.length, files.length); o.u32(dir.n, at); o.u16(0); return o.out;
  }

  /* ---- where the thing is ---- */
  // the best answer the page has for one frame: [x, y] and in words what it rests on. Hand marks come before lists
  function spotAt(v, S, line, f) {
    if (v.marks[f]) return [v.marks[f], 'your mark'];
    if (line && !line.still) return [line.at(f), 'the straight line through your marks'];
    if (v.marks && Object.keys(v.marks).length === 1) return [Object.values(v.marks)[0], `your one mark, made on frame ${+Object.keys(v.marks)[0] + 1}`];
    const o = v.finds.find(u => u.id === v.sel); if (o) { const q = o.path?.[f - o.from]; if (q) return [q, 'the path the page found in your shape']; const c = o.c; return [c.p ? [0, 1].map(i => c.p.reduce((a, p) => a + p[i], 0) / c.p.length) : [c.x, c.y], 'the middle of your shape']; }
    const list = S.ai ? 'the AI’s track' : S.finder ? 'the finder’s track' : 'the listed place of this known comet';
    if (S.truth[f]) return [S.truth[f], list]; if (S.guess?.[f]) return [S.guess[f], list + ', filled in for this frame']; return null;
  }
  const near = (v, S, line, f) => { let b = spotAt(v, S, line, f); for (let d = 1; !b && d < S.n; d++) { const g = [f - d, f + d].find(g => g >= 0 && g < S.n && spotAt(v, S, line, g)); if (g !== undefined) { const [p, t] = spotAt(v, S, line, g); b = [p, `${t}, from frame ${g + 1}, the nearest that has one`]; } } return b; };
  const inside = (box, [x, y]) => x >= box[0] && y >= box[1] && x < box[0] + box[2] && y < box[1] + box[3];
  const square = (S, [x, y], w) => { const c = (p, n) => n <= w ? (n - w) / 2 : Math.min(n - w, Math.max(0, p + 0.5 - w / 2)); return [c(x, S.W), c(y, S.H), w, w]; }; // a box of w by w round a place, kept inside the picture

  /* ---- the box that asks, and the work. K holds what it needs from the viewer ---- */
  const CREDIT = {soho: 'SOHO/LASCO (ESA and NASA)', goes19: 'NOAA, GOES-19 (CCOR-1)', solar1: 'NOAA, SOLAR-1 (CCOR-2)', stereoa: 'NASA, STEREO-A (SECCHI COR2)', stereob: 'NASA, STEREO-B (SECCHI COR2)'};
  const FPS = [1, 2, 4, 6, 10, 15], nap = ms => new Promise(r => setTimeout(r, ms)), mb = n => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`;
  const bytes = c => new Promise((ok, no) => c.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), no) : no(Error('the picture could not be written')), 'image/png'));
  function viewer(K) {
    const {el, sets} = K; let run = 0, url = '';
    const twin = (v, o = {}) => { const {ui, zoomAt, stroke, msg, ...r} = v; return {...structuredClone(r), draft: null, ask: null, playing: false, ...o}; };
    const aim = (S, [x, y, w]) => ({zoom: Math.max(S.W, S.H) / w, cx: (x + w / 2) / S.W, cy: (y + w / 2) / S.H});
    // puts one frame of a view on a canvas, size by size, just as the tile draws it. null while its layers are still being made
    function shot(c, S, size, rings) {
      const all = K.shown(c); if (!all.every(({look: L}) => K.window_(c, L).every(f => K.layers.has(`${c.set}|${K.filterKey(L)}|${f}`)))) return null;
      const pics = all.map(a => K.render(c, S, a.look, size)), cv = el('canvas', {width: size, height: size}), g = cv.getContext('2d'), img = g.createImageData(size, size); K.blend(new Uint32Array(img.data.buffer), pics, all.map(a => a.own)); g.putImageData(img, 0, 0);
      const ov = el('canvas', {width: size, height: size}), k = rings ? c : {...c, truth: false, marks: {}, finds: []}; K.overlay({...k, save: size, ui: {ov}}, S); g.drawImage(ov, 0, 0); return cv;
    }
    async function wait(c, S, size, rings, me, ahead = []) { // asks the workers for what is missing and waits for it
      let had = -1, at = Date.now(); K.want([c, ...ahead]);
      for (;;) {
        if (me !== run) throw Error('stopped'); if (!(c.stars.on && !S.stars)) { const s = shot(c, S, size, rings); if (s) return s; }
        const now = K.layers.size + S.have.filter(Boolean).length + (S.got || 0) + (S.finding?.done || 0); if (now !== had || K.asleep()) { had = now; at = Date.now(); } else if (Date.now() - at > 45000) throw Error(`photo ${c.frame + 1} did not get ready`);
        K.pump(); await nap(40);
      }
    }
    const trim = (cv, S) => { const m = Math.max(S.W, S.H), k = cv.width / m, w = Math.round(S.W * k), h = Math.round(S.H * k), o = el('canvas', {width: w, height: h}); o.getContext('2d').drawImage(cv, -Math.round((cv.width - w) / 2), -Math.round((cv.height - h) / 2)); return o; }; // the whole photo without the black beside it
    const warn = S => S.ai || S.label === 'unexplained' ? K.kindOf(S) : '';
    const title = S => { const cam = S.camera || 'SOHO C2', p = S.name.split(', '), end = p.at(-1); return p.length > 1 && cam.startsWith(end) ? `${p.slice(0, -1).join(', ')}, ${cam}` : S.name.includes(cam) ? S.name : `${S.name}, ${cam}`; };
    function strip(cv, S, f, words, box) { // the picture, with its lines underneath
      const w = cv.width, z = Math.max(12, Math.round(w / 30)), line = Math.round(z * 1.35), rows = [...(warn(S) ? [[warn(S), '#ffd64a']] : []), ...(words ? [[S.own ? 'Own pictures' : title(S), '#f4f0e8'], [S.timed === false ? `Frame ${f + 1}` : `${K.stamp(S, f)} UTC`, '#f4f0e8'], ...(CREDIT[S.craft] && !S.own ? [[`Photo: ${CREDIT[S.craft]}. joshfry.art/comets`, '#b3aea4']] : [])] : [])];
      const o = el('canvas', {width: w, height: cv.height + (rows.length ? rows.length * line + Math.round(z * 0.7) : 0)}), g = o.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, o.width, o.height); g.drawImage(cv, 0, 0);
      if (box) { const [x, y, a, b] = box; g.lineWidth = Math.max(3, w / 300) + 2; g.strokeStyle = '#000'; g.strokeRect(x, y, a, b); g.lineWidth -= 2; g.strokeStyle = '#ffd64a'; g.strokeRect(x, y, a, b); }
      g.textBaseline = 'top'; rows.forEach(([t, c], i) => { g.font = `${i ? 500 : 600} ${z}px Archivo, system-ui, sans-serif`; g.fillStyle = c; g.fillText(t, Math.round(z / 2), cv.height + Math.round(z * 0.4) + i * line, w - z); });
      return o;
    }
    const part = (S, q) => q && (S.W * q.n < q.W - q.n || S.H * q.n < q.H - q.n); // the page holds only a piece of the original photo
    // for such a piece: a small map underneath, with the outline of the whole original photo, the piece, the box and the Sun
    function mapped(cv, S, q, b) {
      const w = cv.width, p = Math.round(w / 40), mw = Math.round(w * 0.42), k = mw / q.W, mh = Math.round(q.H * k), o = el('canvas', {width: w, height: cv.height + mh + 2 * p}), g = o.getContext('2d'), y0 = cv.height + p, z = Math.max(12, Math.round(w / 34)), at = (x, y) => { const f = globalThis.CometTrack.place(q, 0, x, y).full; return [p + (f[0] + 0.5) * k, y0 + (f[1] + 0.5) * k]; };
      g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, o.height); g.drawImage(cv, 0, 0); g.save(); g.beginPath(); g.rect(p, y0, mw, mh); g.clip(); g.fillStyle = '#212127'; g.fillRect(p, y0, mw, mh);
      const [ax, ay] = at(-0.5, -0.5); g.drawImage(cv, 0, 0, w, Math.round(w * S.H / S.W), ax, ay, S.W * q.n * k, S.H * q.n * k); g.lineWidth = 2; g.strokeStyle = '#f4f0e8'; g.strokeRect(ax, ay, S.W * q.n * k, S.H * q.n * k);
      if (S.mid) { const [x, y] = at(...S.mid); g.beginPath(); g.arc(x, y, Math.max(4, (S.disc || 0) * q.n * k), 0, 7); g.fillStyle = '#3b3a42'; g.fill(); g.fillStyle = '#f4f0e8'; g.font = `500 ${z}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Sun', x, y); }
      const [bx, by] = at(b[0] - 0.5, b[1] - 0.5); g.strokeStyle = '#ffd64a'; g.lineWidth = 3; g.strokeRect(bx, by, b[2] * q.n * k, b[3] * q.n * k); g.restore(); g.strokeStyle = '#3b3a42'; g.lineWidth = 1; g.strokeRect(p + 0.5, y0 + 0.5, mw - 1, mh - 1);
      g.font = `500 ${z}px Archivo, system-ui, sans-serif`; g.fillStyle = '#f4f0e8'; g.textAlign = 'left'; g.textBaseline = 'top'; ['Where it sits in the', 'whole original photo.', 'White: the part above.', 'Yellow: the close-up.', 'Grey: not on this page.'].forEach((s, i) => g.fillText(s, mw + 2 * p, y0 + i * Math.round(z * 1.4), w - mw - 3 * p)); return o;
    }
    const num = x => String(+(+x).toFixed(2)), pct = x => `${Math.round(100 * x)}%`, yes = b => b ? 'yes' : 'no';
    function layerText({look: L, own}, i, S) {
      const plain = L.src === 'plain';
      return [`Layer ${i + 1}: ${K.nameOf(L)}` + (own.on && own.amt > 0 ? '' : ' (hidden)'), `  Strength: ${pct(own.amt)}` + (i ? `, laid on as: ${K.MODES[own.mode] || own.mode}` : ''), `  Picture: ${K.SRC[L.src]}`, `  Colours: ${K.MAPS[L.map]}`,
        `  Trail: ${!L.trail ? 'off, one photo at a time' : L.trail >= S.n ? 'all photos' : `${L.trail} photos back`}`, ...(plain ? [] : [`  Darkest at ${num(L.low)}, brightest at ${num(L.top)}, hidden below ${num(L.cut)} (times the noise)`]),
        `  Brightness ${num(L.bright)}, contrast ${num(L.contrast)}, gamma ${num(L.gamma)}, light and dark swapped: ${yes(L.invert)}`, `  Colour start ${num(L.hue)}, colour spread ${num(L.span)}, strength of colour ${num(L.sat)}, faint light paler ${num(L.fade)}`,
        `  Filters: blur ${num(L.blur)}, wide blur taken away ${plain ? 'not used' : num(L.wide)}, sharpen ${num(L.sharp)}${L.sharp ? ` at edge ${num(L.edge)}` : ''}, single specks removed: ${yes(L.despeck)}`];
    }
    // what the text file says. Only what the page knows
    function info(v, S, o, q) {
      const at = f => { const b = o.hand ? [o.hand, ''] : spotAt(v, S, o.line, f); return b && b[0]; }, r = x => num(Math.round(x * 10) / 10), pair = o.full.S !== S, off = pair ? S.cut : [0, 0];
      const where = (f, p) => { const t = S.timed === false ? 'no time in the file' : new Date(S.times[f]).toISOString().slice(0, 19).replace('T', ' ') + ' UTC', a = q && globalThis.CometTrack.place(q, f, ...p); return `  Frame ${f + 1}, ${t}: shown x ${r(p[0])} y ${r(p[1])}` + (a ? `, full x ${r(a.full[0])} y ${r(a.full[1])}` : '') + (a?.file && !S.own ? `, file column ${r(a.file[0])} row ${r(a.file[1])}${q.files?.[f] ? ', ' + q.files[f] : ''}` : ''); };
      const b = o.box, m = S.mid, list = o.frames.map(f => [f, at(f)]), some = list.filter(a => a[1] && inside([0, 0, S.W, S.H], a[1])), label = S.own ? 'Your own pictures. The page knows nothing about what is in them' : S.finder ? K.kindOf(S) : S.fresh ? 'Not searched. No comet is marked in these photos' : 'Known comet, already reported';
      const area = {view: 'the view as it was on the screen', whole: 'the whole photo', close: 'the close-up'}[o.area], G = o.gifBox;
      return ['Saved from Comet tool, joshfry.art/comets', '', `Photos: ${S.own ? 'your own files' : title(S)}`, `What it is: ${label}`, ...(S.ai ? ['An AI picked this out. Nobody has confirmed it.'] : []),
        ...(S.timed === false ? [`Photos in the set: ${S.n}, with no times`] : [`Photos in the set: ${S.n}, ${K.stamp(S, 0)} to ${K.stamp(S, S.n - 1)} UTC`]),
        '', 'IN THIS ZIP', `  ${o.names[0]}: ${o.frames.length} frames, ${area}`, `  ${o.names[1]}: close-up of the place, frame ${o.still + 1}`, `  ${o.names[2]}: ${pair ? 'the whole photo' : 'the whole picture'}, frame ${o.still + 1}. The yellow box is where the close-up is`, `  ${o.names[3]}: this text`,
        '', 'WHERE IT IS', `  The close-up is centred on: ${o.why}`, where(o.still, o.spot), ...(m ? [`  From the middle of the Sun: ${r(Math.abs(o.spot[0] - m[0]))} pixels ${o.spot[0] < m[0] ? 'left' : 'right'}, ${r(Math.abs(o.spot[1] - m[1]))} pixels ${o.spot[1] < m[1] ? 'up' : 'down'}, in the picture shown`] : []),
        `  Close-up box: left ${r(b[0])}, top ${r(b[1])}, ${r(b[2])} wide, ${r(b[3])} high, in the picture shown`, ...(pair ? [`  The same box in the whole photo: left ${r(b[0] + off[0])}, top ${r(b[1] + off[1])}`] : []),
        '  Shown: pixels from the top left of the picture this page holds, starting at 0.', q ? `  Full: the same on the whole original picture, ${q.W} x ${q.H}, the way it stands on the page.` + (q.nofile || S.own ? '' : ` File: as ${q.type} stores it.`) : '  Its place on the whole original picture is not known for this set.',
        ...(!pair && part(S, q) ? [`  The page holds only a ${S.W * q.n} x ${S.H * q.n} part of that original, so the full picture here is that part. The small map under it shows where the part sits in the original.`] : []),
        ...(some.length > 1 && !o.hand ? ['', 'ITS PLACE IN EACH FRAME OF THE GIF', ...some.map(([f, p]) => where(f, p)), ...(some.length < list.length ? [`  No place is known inside the picture for ${list.length - some.length} of the ${list.length} frames.`] : [])] : []),
        '', 'GIF SETTINGS', `  Frames: ${o.first + 1} to ${o.last + 1}, ${o.every > 1 ? `every ${o.every}` : 'every one'}, ${o.frames.length} in all`, `  First and last: ${K.stamp(S, o.frames[0])} and ${K.stamp(S, o.frames.at(-1))}${S.timed === false ? '' : ' UTC'}`,
        `  Speed: ${o.fps ? `${o.fps} frames a second` : `as on the page at ${v.speed}x, so longer gaps last longer`}`, `  Pause at the end: ${o.hold ? '1 second more' : 'none'}`, `  Length: ${(o.ms / 1000).toFixed(1)} seconds, repeats for ever`, `  Size: ${o.W} x ${o.H} pixels`, `  Area: ${area}, left ${r(G[0])}, top ${r(G[1])}, ${r(G[2])} x ${r(G[3])} pixels of the picture shown`,
        `  Rings and marks drawn: ${yes(o.rings)}`, `  Name, date and credit under it: ${yes(o.words)}`, '  A GIF holds at most 256 colours a frame, so shades can differ a little from the page.',
        '', 'VIEW SETTINGS', `  Zoom ${num(v.zoom)}x, middle at x ${r(v.cx * S.W)} y ${r(v.cy * S.H)}`, `  Stars turned grey: ${v.stars.on ? S.stars?.v ? `yes, at ${pct(v.stars.amt)}` : 'asked for, but no star drift was found' : 'no'}`, `  Sun cover: ${v.look.disc ? `${num(v.look.disc)} pixels` : 'off'}`, ...K.pile(v).flatMap((a, i) => layerText(a, i, S).map(t => '  ' + t)),
        '', 'GOOD TO KNOW', '  Rings, boxes and words were added by the page. The colours are the page’s, not the thing’s real colour.', ...(K.pile(v).some(a => a.look.src !== 'plain') ? ['  The sky glow was taken out by the page, so brightness here is not a measurement.'] : []), ...(CREDIT[S.craft] && !S.own ? [`  Photos: ${CREDIT[S.craft]}.`] : []), ''].join('\r\n');
    }
    // hands the file over. On a claude.ai page that goes through the page's own way to save
    async function give(blob, name) {
      let c = null; for (const w of [window, parent, top]) try { if (w.claude?.use) { c = w.claude; break; } } catch {}
      if (c) { const d = await c.use('downloads'); if (!d) throw Error('this copy of the page can’t save files'); await d.save({filename: name, data: blob}); return; }
      const a = el('a', {href: url, download: name}); document.body.append(a); a.click(); a.remove();
    }
    function open(v) {
      const S = sets.get(v.set), me0 = ++run; if (!S?.ready || !S.n) return K.say(v, 'The photos are still loading. Try again in a moment.');
      const line = K.fit(v, S), still = v.frame, view = (() => { const w = Math.max(S.W, S.H) / v.zoom; return [v.cx * S.W - w / 2, v.cy * S.H - w / 2, w, w]; })(), found = near(v, S, line, still), ok = found && inside([0, 0, S.W, S.H], found[0]) && (v.zoom <= 1 || inside(view, found[0]));
      const o = {first: 0, last: S.n - 1, every: 1, fps: 0, size: 480, area: 'view', rings: true, words: true, hold: true, still, line, hand: ok ? null : [v.cx * S.W - 0.5, v.cy * S.H - 0.5], spot: ok ? found[0] : [v.cx * S.W - 0.5, v.cy * S.H - 0.5], why: ok ? found[1] : 'the middle of the view. Nothing is marked there', part: Math.min(1 / 6, Math.max(1 / 16, 1 / v.zoom))};
      const c0 = twin(v), big = Math.max(S.W, S.H), box = () => square(S, o.spot, Math.max(16, Math.round(big * o.part)));
      const list = () => { const a = []; for (let f = o.first; f <= o.last; f += o.every) a.push(f); return a; }, ms = (a, i) => (o.fps ? 1000 / o.fps : K.gap(S, a[i]) * Math.max(1, i < a.length - 1 ? a[i + 1] - a[i] : 1) / v.speed) + (o.hold && i === a.length - 1 ? 1000 : 0);
      const d = el('dialog', {id: 'saver'}); d.setAttribute('aria-labelledby', 'savert'); const say = el('p', {id: 'savesay'}), pre = el('canvas', {id: 'savepic', width: 480, height: 480, ariaLabel: 'The whole picture. The yellow box is the close-up. Tap to move it'}), sumup = el('p', {id: 'savesum'}), res = el('div', {id: 'saveres'}), bar = el('progress', {max: 1, value: 0, hidden: true}); say.setAttribute('role', 'status'); pre.setAttribute('role', 'img');
      let base = null, busy = false;
      const paint = () => { const g = pre.getContext('2d'); if (base) { if (pre.width !== base.width || pre.height !== base.height) { pre.width = base.width; pre.height = base.height; } g.drawImage(base, 0, 0); const k = base.width / S.W, [x, y, w, h] = box().map(n => n * k); g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeRect(x, y, w, h); g.lineWidth = 3; g.strokeStyle = '#ffd64a'; g.strokeRect(x, y, w, h); } where.textContent = `The box is the close-up. It is on ${o.why}. Tap the picture to move it.`; };
      const count = () => { const a = list(), t = a.reduce((s, _, i) => s + Math.max(20, Math.round(ms(a, i) / 10) * 10), 0); sumup.textContent = `${a.length} frame${a.length === 1 ? '' : 's'}, ${(t / 1000).toFixed(1)} seconds.` + (a.length * o.size * o.size > 6e7 ? ' That makes a big file. Fewer frames or a smaller size will share easier.' : ''); };
      const where = el('p');
      const range = (id, name, get, set, min, max, step, show) => { const out = el('small'), i = el('input', {type: 'range', id, min, max, step, value: get()}); const put = () => { out.textContent = show(get()); }; i.oninput = () => { set(+i.value); put(); count(); paint(); }; put(); return Object.assign(el('div', {className: 'row'}, el('label', {htmlFor: id}, name + ' ', out), i), {put: () => { i.value = get(); put(); }}); };
      const pick = (id, name, opts, get, set) => { const s = el('select', {id}, ...opts.map(([k, t]) => el('option', {value: k, textContent: t}))); s.value = get(); s.onchange = () => { set(s.value); count(); }; return el('label', {className: 'pickrow', htmlFor: id}, el('span', {textContent: name}), s); };
      const tick = (id, name, k) => { const i = el('input', {type: 'checkbox', id, checked: o[k]}); i.onchange = () => { o[k] = i.checked; count(); if (k === 'rings') look(); }; return el('label', {className: 'tick'}, i, name); };
      const fr = f => `${f + 1} of ${S.n}` + (S.timed === false ? '' : `, ${K.stamp(S, f)}`), a = range('savefrom', 'First frame', () => o.first, x => { o.first = x; if (o.last < x) { o.last = x; b.put(); } }, 0, S.n - 1, 1, fr), b = range('saveto', 'Last frame', () => o.last, x => { o.last = x; if (o.first > x) { o.first = x; a.put(); } }, 0, S.n - 1, 1, fr);
      pre.onclick = e => { if (busy) return; const r = pre.getBoundingClientRect(); o.spot = o.hand = [Math.min(S.W - 1, Math.max(0, (e.clientX - r.left) / r.width * S.W - 0.5)), Math.min(S.H - 1, Math.max(0, (e.clientY - r.top) / r.height * S.H - 0.5))]; o.why = 'a place you tapped'; paint(); };
      const look = async () => { const me = run; try { base = trim(await wait({...twin(c0), zoom: 1, cx: 0.5, cy: 0.5}, S, 512, o.rings, me), S); if (me === run) paint(); } catch (e) { if (e.message !== 'stopped') say.textContent = `The picture did not get ready: ${e.message}.`; } finally { if (me === run && !busy) K.want(null); } };
      const go = el('button', {id: 'savego', className: 'main wide', textContent: 'Make the zip'}), x = el('button', {id: 'savex', textContent: 'Close', onclick: () => d.close()});
      const set = el('fieldset', {id: 'saveset'}, pre, where, range('savebox', 'Close-up width', () => Math.round(100 * o.part), n => { o.part = n / 100; }, 3, 50, 1, n => `${Math.round(big * n / 100)} of ${big} pixels`), el('h3', {textContent: 'The GIF'}), a, b,
        pick('saveevery', 'Use', [[1, 'Every frame'], [2, 'Every 2nd'], [3, 'Every 3rd'], [5, 'Every 5th'], [10, 'Every 10th']], () => o.every, n => { o.every = +n; }), pick('savefps', 'Speed', [[0, `As on the page, ${v.speed}x`], ...FPS.map(n => [n, n === 1 ? '1 frame a second' : `${n} frames a second`])], () => o.fps, n => { o.fps = +n; }),
        pick('savearea', 'Shows', [['view', v.zoom > 1 ? 'This view, zoomed in' : 'This view'], ...(v.zoom > 1 ? [['whole', 'The whole picture']] : []), ['close', 'The close-up']], () => o.area, n => { o.area = n; }), pick('savesize', 'Size', [[360, 'Small, 360'], [480, 'Medium, 480'], [720, 'Large, 720']], () => o.size, n => { o.size = +n; }),
        tick('saverings', 'Rings and marks', 'rings'), tick('savewords', 'Name, date and credit under it', 'words'), tick('savehold', 'Pause a second at the end', 'hold'), sumup);
      d.append(el('h2', {id: 'savert', textContent: 'Save as GIF'}), el('p', {textContent: 'You get one zip: the GIF, a close-up, the full picture, and a text file with the place and settings. It is made on your device and sent nowhere.'}), set, bar, say, res, el('div', {className: 'chips'}, go, x));
      d.addEventListener('close', () => { run++; K.want(null); d.remove(); if (url) { const u = url; url = ''; setTimeout(() => URL.revokeObjectURL(u), 60000); } K.pump(); });
      go.onclick = async () => {
        if (busy) { run++; return; }
        const me = ++run; busy = true; set.disabled = true; go.textContent = 'Stop'; bar.hidden = false; bar.value = 0; res.replaceChildren(); if (url) { URL.revokeObjectURL(url); url = ''; }
        try {
          const F = list(), g0 = o.area === 'whole' || o.area === 'view' && v.zoom <= 1, clo = box(), c = twin(c0), pair = S.cut && S.pair && sets.get(S.pair); let gb = view;
          if (g0) Object.assign(c, {zoom: 1, cx: 0.5, cy: 0.5}); else if (o.area === 'close') { // wide enough that the thing stays in it all the way
            const p = o.hand ? [] : F.map(f => spotAt(v, S, line, f)?.[0]).filter(p => p && inside([0, 0, S.W, S.H], p)); if (p.length) { const X = p.map(q => q[0]), Y = p.map(q => q[1]), w = Math.min(big, Math.max(clo[2], Math.ceil(1.25 * Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y))))); gb = square(S, [(Math.max(...X) + Math.min(...X)) / 2, (Math.max(...Y) + Math.min(...Y)) / 2], w); } else gb = clo; Object.assign(c, aim(S, gb)); }
          let G = null, total = 0, W = 0, H = 0; const jobs = F.length + 2;
          for (const [i, f] of F.entries()) {
            c.frame = f; say.textContent = `Making frame ${i + 1} of ${F.length}`; let s = await wait(c, S, o.size, o.rings, me, F.slice(i + 1, i + 4).map(n => ({...c, frame: n}))); if (g0) s = trim(s, S); s = strip(s, S, f, o.words);
            if (!G) { [W, H] = [s.width, s.height]; G = gif(W, H); } const t = Math.max(20, Math.round(ms(F, i) / 10) * 10); total += t; G.add(s.getContext('2d').getImageData(0, 0, W, H).data, t); bar.value = (i + 1) / jobs; await nap(0);
          }
          say.textContent = 'Making the close-up'; c.frame = still; Object.assign(c, aim(S, clo)); const close = strip(await wait(c, S, 720, o.rings, me), S, still, o.words); bar.value = (F.length + 1) / jobs;
          say.textContent = 'Making the full picture'; let P = S, fv = {...twin(c0), frame: still, zoom: 1, cx: 0.5, cy: 0.5}, off = [0, 0];
          if (pair) { P = pair; off = S.cut; fv = {...fv, set: S.pair, marks: {}, finds: [], stars: {...fv.stars, on: false}}; P.used = Date.now(); K.load(S.pair); }
          const fs = Math.max(P.W, P.H) > 800 ? 1024 : 720; let raw = trim(await wait(fv, P, fs, o.rings, me), P), k = raw.width / P.W, whole = strip(raw, P, still, o.words, [(clo[0] + off[0]) * k, (clo[1] + off[1]) * k, clo[2] * k, clo[3] * k]), q = globalThis.CometTrack?.source(v.set, S, await K.places(v.set)) || null; bar.value = 1; if (!pair && part(S, q)) whole = mapped(whole, S, q, clo);
          const id = S.own ? 'own-pictures' : v.set, stem = `comet-view-${id}` + (S.timed === false ? '' : '-' + new Date(S.times[still]).toISOString().slice(0, 10)), names = [`${stem}.gif`, 'close-up.png', 'full-picture.png', 'info.txt'];
          say.textContent = 'Packing the zip'; const movie = G.done();
          const text = info(c0, S, {...o, frames: F, box: clo, gifBox: g0 ? [0, 0, S.W, S.H] : gb, names, W, H, ms: total, full: {S: P}}, q), pack = zip([[names[0], movie], [names[1], await bytes(close)], [names[2], await bytes(whole)], [names[3], new TextEncoder().encode('\ufeff' + text)]]);
          if (me !== run) throw Error('stopped');
          const blob = new Blob([pack], {type: 'application/zip'}), name = stem + '.zip'; url = URL.createObjectURL(blob); const see = el('img', {alt: 'The GIF you made', src: `data:image/gif;base64,${b64(movie)}`});
          const save = async () => { try { await give(blob, name); say.textContent = `Your browser is saving ${name}, ${mb(pack.length)}. Look in Downloads, then share it from there.`; } catch (e) { say.textContent = `The zip was made but not saved: ${e?.message || e}. Tap Download again.`; } };
          res.replaceChildren(see, el('div', {className: 'chips'}, el('button', {id: 'savedown', className: 'main wide', textContent: `Download the zip, ${mb(pack.length)}`, onclick: save}))); api.last = {name, pack, text}; await save();
        } catch (e) { say.textContent = e.message === 'stopped' ? 'Stopped. Nothing was saved.' : `It stopped: ${e.message}. Nothing was saved.`; if (e.message !== 'stopped') console.warn(e); }
        finally { busy = false; set.disabled = false; go.textContent = api.last && url ? 'Make it again' : 'Make the zip'; bar.hidden = true; K.want(null); K.pump(); if (!base && d.open) look(); }
      };
      document.body.append(d); d.showModal(); count(); paint(); look(); return me0;
    }
    const api = {open, last: null}; return api;
  }
  function b64(a) { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }
  return {gif, squeeze, zip, crc, spotAt, near, square, viewer};
})();
