/* Writes a track down with its exact places: in the picture shown, on the whole original picture, and in the original file.
   where.json says how the sets inside the page were cut, turned and squeezed. known-files.json names the original files of
   NASA's known comets: r or n (turned half round, or not), the first file number, then the step to each next one. */
globalThis.CometTrack = (() => {
  const num = x => String(+x.toFixed(1)), pad = n => String(n).padStart(2, '0');
  const time = (S, f, sec = true) => S.timed === false ? 'no time in the file' : new Date(S.times[f]).toISOString().slice(0, sec ? 19 : 16).replace('T', ' ') + ' UTC';
  function names(line) { let n = 0; return line.slice(1).split(' ').map((s, i) => (n = i ? n + +s : +s) + '.fts'); }
  // everything needed to turn a place in the shown picture back into the original one, or null when that isn't known
  function source(id, S, data = {}) {
    if (S.own) return S.full ? {W: S.full[0], H: S.full[1], cut: [0, 0], n: S.shrunk || 1, turned: false, flip: f => !!S.flip?.[f], files: S.files, type: 'your own file'} : null;
    if (id.startsWith('day-')) return {W: 1024, H: 1024, cut: [0, 0], n: 1, turned: false, flip: () => false, type: "NASA's quick JPEG", files: S.times.map(t => { const d = new Date(t).toISOString(); return `${d.slice(0, 10).replaceAll('-', '')}_${d.slice(11, 13)}${d.slice(14, 16)}_c2_1024.jpg`; })};
    const fits = o => ({flip: () => true, type: 'the FITS file', turned: false, n: 1, cut: [0, 0], ...o});
    if (id.startsWith('kc-')) { const k = data.known?.['cmt' + id.slice(3, 7)], base = {W: 1024, H: 1024, cut: S.cut ? S.cut.slice(0, 2) : [0, 0]}; return fits(k ? {...base, turned: k[0] === 'r', files: names(k)} : {...base, nofile: true}); }
    const w = data.where?.[id.replace(/^f-/, '')]; if (!w) return null;
    if (w.kind === 'soho') return fits({W: 1024, H: 1024, turned: w.turned, files: w.files});
    if (w.kind === 'cor2') return fits({W: w.size, H: w.size, n: w.size / 1024, files: w.files});
    return fits({W: w.size[0], H: w.size[1], cut: w.cut, files: w.files});
  }
  // full: from the top left of the whole picture, the way it stands on this page. file: column and row as the file stores them, from 0
  function place(q, f, x, y) {
    const X = q.cut[0] + x * q.n + (q.n - 1) / 2, Y = q.cut[1] + y * q.n + (q.n - 1) / 2;
    const col = q.turned ? q.W - 1 - X : X, down = q.turned ? q.H - 1 - Y : Y;
    return {full: [X, Y], file: q.nofile ? null : [col, q.flip(f) ? q.H - 1 - down : down]};
  }
  const xy = a => `x ${num(a[0])} y ${num(a[1])}`;
  function spot(S, q, f, [x, y]) {
    const p = q && place(q, f, x, y);
    return `Frame ${f + 1}, ${time(S, f)}: ` + (p ? `full ${xy(p.full)}, ` : '') + `shown ${xy([x, y])}` + (p?.file ? `, file column ${num(p.file[0])} row ${num(p.file[1])}` : '') + (q?.files?.[f] ? `, ${q.files[f]}` : '');
  }
  /* one set: what was marked by hand, what the page filled in, and any shapes. line is the page's straight line through the marks */
  function text(id, S, {marks = {}, line = null, shapes = [], truth = []}, data) {
    const q = source(id, S, data), out = [`Set: ${S.name} (${id})`, `Camera: ${S.camera || (S.own ? 'your own files' : 'SOHO C2')}. ${S.n} frames, ${time(S, 0, false)} to ${time(S, S.n - 1, false)}`];
    if (q) {
      out.push(`Full picture: ${q.W} x ${q.H} pixels. Shown here: ` + (S.W * q.n >= q.W - q.n + 1 && S.H * q.n >= q.H - q.n + 1 ? 'all of it' : `the ${S.W * q.n} x ${S.H * q.n} part whose top left is at x ${q.cut[0]} y ${q.cut[1]}`) + (q.n > 1 ? `, each shown pixel made of ${q.n} x ${q.n}` : ''));
      out.push('Full: pixels from the top left of the whole picture, starting at 0.' + (q.nofile ? ' The original file names did not load.' : ` File: as ${q.type} stores it, column and row from 0${q.turned ? '. SOHO was flying upside down then, so the page turned the picture half round' : ''}.`));
    } else out.push('Full picture: not known for this set, so only the places in the shown picture are given.');
    const hand = Object.keys(marks).map(Number).filter(f => f < S.n).sort((a, b) => a - b);
    if (hand.length) {
      out.push('', `MARKED BY HAND, ${hand.length} (a tap moves to the brightest dot close by):`, ...hand.map(f => spot(S, q, f, marks[f])));
      if (line) {
        out.push('', `Straight line through the marks: ${num(line.speed * (q ? q.n : 1))} full pixels an hour. Farthest mark from it: ${num(line.off * (q ? q.n : 1))} full pixels.`);
        const rest = [...Array(S.n).keys()].filter(f => !hand.includes(f)), inside = rest.filter(f => { const [x, y] = line.at(f); return x >= 0 && y >= 0 && x <= S.W - 1 && y <= S.H - 1; });
        if (rest.length) out.push(`FILLED IN BY THE PAGE from that line, ${rest.length}. Nobody marked anything here:`, ...inside.map(f => spot(S, q, f, line.at(f))), ...(inside.length < rest.length ? [`Off the shown picture in frames ${rest.filter(f => !inside.includes(f)).map(f => f + 1).join(', ')}.`] : []));
      } else out.push('One mark only, so there is no line.');
    }
    shapes.forEach((o, i) => {
      const c = o.c, full = p => q ? place(q, o.frame, ...p).full : p, step = c.p ? Math.ceil(c.p.length / 14) : 1;
      out.push('', `SHAPE ${i + 1}, DRAWN BY HAND on frame ${o.frame + 1}, ${time(S, o.frame)}${q?.files?.[o.frame] ? ', ' + q.files[o.frame] : ''}:`, (c.p ? `${c.line ? 'line' : 'outline'} through ${q ? 'full' : 'shown'} ` + c.p.filter((_, j) => j % step === 0).map(p => full(p).map(Math.round).join(' ')).join(', ') : `circle at ${q ? 'full' : 'shown'} ${xy(full([c.x, c.y]))}, radius ${num(c.r * (q ? q.n : 1))}`) + (o.trail ? ', drawn as a trail over many frames' : ''));
      if (o.says) out.push(`The page's test: ${o.says}.` + (o.streak ? ` Streak in frame ${o.streak.f + 1}.` : '') + (o.path ? ` Path the page found, frame ${(o.from || 0) + 1} to ${(o.from || 0) + o.path.length}: ${q ? 'full' : 'shown'} ${xy(full(o.path[0]))} to ${xy(full(o.path.at(-1)))}` + (o.seen?.length ? `, light seen in frames ${o.seen.map(f => f + 1).join(' ')}` : '') + '.' : ''));
    });
    return out.join('\n');
  }
  return {source, place, text, names};
})();
