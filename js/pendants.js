/* Clay pendants: list built from pendants.json */
(() => {
  const grid = document.getElementById('pend-grid');
  if (!grid) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const safe = u => /^https:\/\/(www\.)?ko-fi\.com\//.test(u || '');
  fetch('pendants.json').then(r => r.json()).then(d => {
    (d.pendants || []).forEach(p => {
      const li = el('li');
      const img = el('img');
      img.src = p.img; img.loading = 'lazy'; img.width = 520; img.height = 600;
      img.alt = p.photo ? `${p.name} clay pendant` : `Drawing of the ${p.name} pendant pattern`;
      li.append(img, el('h3', '', p.name), el('code', '', p.formula));
      if (!p.photo) li.append(el('small', '', 'Drawn preview. Photo coming.'));
      if (safe(p.kofi)) {
        const a = el('a', 'btn btn-bloom', 'See it on Ko-fi');
        a.href = p.kofi; a.rel = 'noopener';
        li.append(a);
      }
      grid.append(li);
    });
  }).catch(() => grid.append(el('li', 'pend-note', 'The pendants could not load. Try again in a moment.')));
})();
