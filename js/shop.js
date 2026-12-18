/* Shop: reads shop.json, written by the Shop Manager Android app. Buy buttons go to Stripe Checkout. */
(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    kids.forEach(c => c != null && n.append(c));
    return n;
  };
  const money = (c, cur) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: cur.toUpperCase() }).format(c / 100);

  fetch('shop.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      const items = (data && data.items) || [];
      if (!items.length) return;
      const groups = new Map();
      items.forEach(it => {
        const d = it.design || 'Pendants';
        if (!groups.has(d)) groups.set(d, []);
        groups.get(d).push(it);
      });
      const root = $('#shop-list');
      for (const [design, list] of groups) {
        const ul = el('ul', { class: 'shop-grid' });
        list.forEach(it => {
          const sold = it.status === 'sold';
          const cover = (it.images || [])[0];
          const pic = cover ? el('img', { src: cover + '-s.webp', alt: it.name, loading: 'lazy', decoding: 'async' }) : null;
          const buy = sold
            ? el('span', { class: 'shop-sold', text: 'Sold' })
            : el('a', { class: 'btn btn-bloom', href: it.url, rel: 'noopener', text: 'Buy ' + money(it.price, it.currency) });
          ul.append(el('li', { class: 'shop-item' + (sold ? ' is-sold' : '') }, [
            pic,
            el('h4', { text: it.name }),
            it.description ? el('p', { text: it.description }) : null,
            it.size ? el('p', { class: 'shop-meta', text: it.size }) : null,
            buy
          ]));
        });
        root.append(el('h3', { class: 'shop-design', text: design }), ul);
      }
      $('#shop').hidden = false;
      $('#shop-stake').hidden = false;
    })
    .catch(() => {});
})();
