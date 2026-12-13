/* Flower pot: breeze gusts, drifting petals, visiting bugs. */
(() => {
  const scene = document.getElementById('scene');
  if (!scene) return;

  /* name tags sit in their own top layer; light up flower + tag together */
  const pair = k => scene.querySelectorAll(`.fl[data-k="${k}"]`);
  scene.querySelectorAll('.fl').forEach(a => {
    const on = (c, v) => pair(a.dataset.k).forEach(x => x.classList.toggle(c, v));
    a.addEventListener('pointerenter', () => on('hot', true));
    a.addEventListener('pointerleave', () => on('hot', false));
    a.addEventListener('focus', () => a.matches(':focus-visible') && on('ring', true));
    a.addEventListener('blur', () => on('ring', false));
  });
  /* fit name tags to the real font once it loads */
  document.fonts && document.fonts.ready.then(() => scene.querySelectorAll('.tag').forEach(g => {
    const w = g.querySelector('text').getBBox().width + 40, r = g.querySelector('rect');
    r.setAttribute('x', -w / 2); r.setAttribute('width', w);
  }));

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const flowers = [...scene.querySelectorAll('.fl:not([aria-hidden])')];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- breeze ---------- */
  const PETALS = ['#ff4fa8', '#ffc928', '#5fd4e8', '#ff9b54', '#4f9bff', '#8fdc6b'];
  const gust = () => {
    scene.classList.remove('gusting'); void scene.offsetWidth; scene.classList.add('gusting');
    setTimeout(() => scene.classList.remove('gusting'), 3200);
    const W = scene.clientWidth, H = scene.clientHeight;
    for (let i = 0, n = Math.round(rand(3, 7)); i < n; i++) {
      const p = document.createElement('i');
      p.className = 'petal';
      p.style.background = pick(PETALS);
      scene.append(p);
      const y0 = rand(H * .1, H * .6), dy = rand(-60, 90), spin = rand(360, 900);
      p.animate([
        { transform: `translate(-30px,${y0}px) rotate(0deg)` },
        { transform: `translate(${W * .5}px,${y0 + dy * .4 - 30}px) rotate(${spin / 2}deg)`, offset: .5 },
        { transform: `translate(${W + 30}px,${y0 + dy}px) rotate(${spin}deg)` }
      ], { duration: rand(2600, 4200), delay: i * rand(80, 260), easing: 'ease-in-out', fill: 'backwards' }).onfinish = () => p.remove();
    }
    setTimeout(gust, rand(7000, 14000));
  };
  setTimeout(gust, rand(3000, 6000));

  /* ---------- bugs ---------- */
  const BEE = `<svg viewBox="-25 -25 50 50"><g class="wing"><ellipse cx="-3" cy="-13" rx="7" ry="10" fill="#eaf6ff" opacity=".8" stroke="#9cc" stroke-width="1"/></g><g class="wing"><ellipse cx="5" cy="-12" rx="6" ry="9" fill="#eaf6ff" opacity=".7" stroke="#9cc" stroke-width="1"/></g><path d="M-16 0 L-22 1 L-16 3Z" fill="#1a1408"/><ellipse cx="0" cy="1" rx="15" ry="10" fill="#ffc928"/><path d="M-7 -8.5 Q-4 1 -7 10.5 M1 -9.8 Q4 1 1 11" stroke="#1a1408" stroke-width="4.5" fill="none"/><circle cx="15" cy="0" r="7" fill="#1a1408"/><circle cx="17.5" cy="-2" r="2" fill="#fff"/><path d="M17 -6 Q20 -13 24 -14 M14 -6 Q15 -13 18 -16" stroke="#1a1408" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;
  const FLY = `<svg viewBox="-25 -25 50 50"><g class="wl"><path d="M-1 -2 Q-20 -24 -23 -10 Q-24 0 -1 2Z" fill="#4f9bff"/><path d="M-1 2 Q-18 4 -17 16 Q-12 22 -1 6Z" fill="#8cc4ff"/></g><g class="wr"><path d="M1 -2 Q20 -24 23 -10 Q24 0 1 2Z" fill="#4f9bff"/><path d="M1 2 Q18 4 17 16 Q12 22 1 6Z" fill="#8cc4ff"/></g><ellipse cx="0" cy="2" rx="2.4" ry="11" fill="#1a1408"/><path d="M-1 -8 Q-4 -16 -8 -18 M1 -8 Q4 -16 8 -18" stroke="#1a1408" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;

  const headPoint = (fl, off) => {
    const r = fl.querySelector('.head').getBoundingClientRect(), s = scene.getBoundingClientRect();
    return { x: r.left + r.width / 2 - s.left + off.x * r.width, y: r.top + r.height * .45 - s.top + off.y * r.height };
  };
  const exitPoint = () => {
    const W = scene.clientWidth, H = scene.clientHeight, side = pick(['l', 'r', 't']);
    return side === 'l' ? { x: -80, y: rand(0, H * .6) } : side === 'r' ? { x: W + 80, y: rand(0, H * .6) } : { x: rand(0, W), y: -80 };
  };
  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  };

  const makeBug = (kind, svg, speed, firstWait) => {
    const el = document.createElement('div');
    el.className = 'bug ' + kind;
    el.innerHTML = svg;
    el.style.opacity = 0;
    scene.append(el);
    const b = { el, kind, speed, state: 'away', wait: firstWait, x: -80, y: 0, face: 1, t: 0 };
    const flyTo = (fl) => {
      b.from = { x: b.x, y: b.y };
      b.fl = fl; b.off = { x: rand(-.15, .15), y: rand(-.2, .05) };
      b.exit = fl ? null : exitPoint();
      const to = fl ? headPoint(fl, b.off) : b.exit;
      const dist = Math.hypot(to.x - b.x, to.y - b.y);
      b.dur = Math.max(900, dist / speed);
      b.c1 = { x: b.x + rand(-120, 120), y: b.y + rand(-140, 60) };
      b.lift = { x: rand(-90, 90), y: rand(-160, -60) };
      b.p = 0; b.state = 'fly';
      el.classList.remove('resting');
    };
    b.tick = (dt) => {
      b.t += dt;
      if (b.state === 'away') {
        if ((b.wait -= dt) > 0) return;
        const s = exitPoint(); b.x = s.x; b.y = s.y; el.style.opacity = 1;
        flyTo(pick(flowers));
      } else if (b.state === 'fly') {
        b.p = Math.min(1, b.p + dt / b.dur);
        const to = b.fl ? headPoint(b.fl, b.off) : b.exit;
        const e = b.p < .5 ? 2 * b.p * b.p : 1 - Math.pow(-2 * b.p + 2, 2) / 2;
        const c2 = { x: to.x + b.lift.x, y: to.y + b.lift.y };
        let nx = bez(b.from.x, b.c1.x, c2.x, to.x, e), ny = bez(b.from.y, b.c1.y, c2.y, to.y, e);
        const amp = Math.sin(Math.PI * b.p);
        if (kind === 'bee') { nx += Math.sin(b.t * .021) * 5 * amp; ny += Math.sin(b.t * .033) * 7 * amp; }
        else ny += Math.sin(b.t * .009) * 14 * amp;
        if (Math.abs(nx - b.x) > .4) b.face = nx > b.x ? 1 : -1;
        b.x = nx; b.y = ny;
        if (b.p >= 1) {
          if (b.fl) {
            b.state = 'rest'; b.rest = rand(2500, 6500); el.classList.add('resting');
            const v = b.fl; v.classList.remove('visited'); void v.getBoundingClientRect(); v.classList.add('visited');
            setTimeout(() => v.classList.remove('visited'), 800);
          } else { b.state = 'away'; b.wait = rand(4000, 12000); el.style.opacity = 0; }
        }
      } else if (b.state === 'rest') {
        if (kind === 'bee') { b.off.x += Math.sin(b.t * .002) * .0004 * dt; }
        const p = headPoint(b.fl, b.off); b.x = p.x; b.y = p.y;
        if ((b.rest -= dt) <= 0) flyTo(Math.random() < .6 ? pick(flowers.filter(f => f !== b.fl)) : null);
      }
      const tilt = kind === 'fly' ? (b.state === 'fly' ? b.face * 12 : 0) : 0;
      el.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-60%) rotate(${tilt}deg) scaleX(${kind === 'bee' ? b.face : 1})`;
    };
    return b;
  };

  const bugs = [makeBug('bee', BEE, .32, rand(800, 2500)), makeBug('fly', FLY, .17, rand(5000, 9000))];
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(50, now - last); last = now;
    bugs.forEach(b => b.tick(dt));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

})();
