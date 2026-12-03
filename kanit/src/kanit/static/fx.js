/* Muninn Proof · motion layer. No libraries.
   - a clean custom cursor: an exact dot plus a ring that follows softly and reacts to what is under it
   - a sparse, faint background dot grid that parts gently around the cursor
   - magnetic, spring-loaded buttons: stiff on press, soft on release
   - click ripple, and a one-time circle-reveal intro (Suno brand video opener)
   Everything is skipped under prefers-reduced-motion (the normal cursor stays). */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;
  const finePointer = matchMedia('(pointer: fine)').matches;

  /* ---------- cursor ---------- */
  if (finePointer) {
    const dot = document.createElement('div'), ring = document.createElement('div');
    dot.id = 'fxDot'; ring.id = 'fxRing';
    dot.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    document.documentElement.classList.add('fx-cursor');
    const pos = { x: -100, y: -100 }, lag = { x: -100, y: -100 };
    const LINK = 'a, button, select, label, summary, [role="button"], .dot';
    const TEXT = 'input, textarea, [contenteditable="true"]';
    let shown = false;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      pos.x = e.clientX; pos.y = e.clientY;
      if (!shown) { lag.x = pos.x; lag.y = pos.y; shown = true; }
      const t = e.target instanceof Element ? e.target : null;
      const text = !!t?.closest(TEXT);
      const grab = !text && !!t?.closest('.floater') && !t.closest('button');
      const link = !text && !grab && (!!t?.closest(LINK) || (t?.tagName === 'CANVAS' && t.style.cursor === 'pointer'));
      ring.classList.toggle('is-link', link); ring.classList.toggle('is-grab', grab);
      ring.classList.toggle('is-off', text); dot.classList.toggle('is-off', text);
      document.documentElement.classList.remove('fx-cursor-out');
    }, { passive: true });
    document.addEventListener('pointerleave', () => document.documentElement.classList.add('fx-cursor-out'));
    addEventListener('pointerdown', () => ring.classList.add('is-down'));
    addEventListener('pointerup', () => ring.classList.remove('is-down'));
    (function follow() {
      lag.x += (pos.x - lag.x) * 0.2; lag.y += (pos.y - lag.y) * 0.2;
      dot.style.transform = `translate(${pos.x}px,${pos.y}px)`;
      ring.style.transform = `translate(${lag.x.toFixed(1)}px,${lag.y.toFixed(1)}px)`;
      requestAnimationFrame(follow);
    })();
  }

  /* ---------- background dot grid: sparse and faint, parts gently around the cursor ---------- */
  const cv = document.createElement('canvas');
  cv.id = 'fxField'; cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const c = cv.getContext('2d');
  const GAP = 36, RADIUS = 130, PUSH = 14;
  const mouse = { x: -9999, y: -9999 };
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  let dots = [], W = 0, H = 0;
  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    for (let y = GAP / 2; y < H; y += GAP)
      for (let x = GAP / 2; x < W; x += GAP) dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0 });
  }
  layout();
  addEventListener('resize', layout);
  (function field() {
    c.clearRect(0, 0, W, H);
    for (const d of dots) {
      const dx = d.hx - mouse.x, dy = d.hy - mouse.y, dist = Math.hypot(dx, dy);
      let tx = d.hx, ty = d.hy, near = 0;
      if (dist < RADIUS) { near = 1 - dist / RADIUS; const k = near * near * PUSH / (dist || 1); tx += dx * k; ty += dy * k; }
      d.vx = (d.vx + (tx - d.x) * 0.1) * 0.8; d.vy = (d.vy + (ty - d.y) * 0.1) * 0.8;  // soft spring home
      d.x += d.vx; d.y += d.vy;
      c.fillStyle = near > 0.02 ? `rgba(242,182,50,${(0.08 + near * 0.22).toFixed(3)})` : 'rgba(244,242,236,.055)';
      c.beginPath(); c.arc(d.x, d.y, 1 + near * 0.6, 0, 6.283); c.fill();
    }
    requestAnimationFrame(field);
  })();

  /* ---------- magnetic spring buttons ---------- */
  // Each button has its own spring; stiff while pressed (settles in ~150 ms), softer on release.
  const springs = new Map();
  function spring(el) {
    let s = springs.get(el);
    if (!s) { s = { x: 0, y: 0, sc: 1, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, ts: 1, pressed: false }; springs.set(el, s); }
    return s;
  }
  let running = false;
  function tick() {
    running = false;
    for (const [el, s] of springs) {
      if (!el.isConnected) { springs.delete(el); continue; }
      const k = s.pressed ? 0.35 : 0.14, damp = s.pressed ? 0.6 : 0.72;
      s.vx = (s.vx + (s.tx - s.x) * k) * damp; s.vy = (s.vy + (s.ty - s.y) * k) * damp; s.vs = (s.vs + (s.ts - s.sc) * k) * damp;
      s.x += s.vx; s.y += s.vy; s.sc += s.vs;
      const still = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.ts - s.sc) + Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vs) < 0.02;
      if (still && !s.tx && !s.ty && s.ts === 1) { el.style.transform = ''; springs.delete(el); continue; }
      el.style.transform = `translate(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px) scale(${s.sc.toFixed(4)})`;
      running = true;
    }
    if (running) requestAnimationFrame(tick);
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  const btnOf = t => t instanceof Element ? t.closest('.btn:not(:disabled)') : null;
  let hovered = null;
  if (finePointer) addEventListener('pointermove', e => {
    const b = btnOf(e.target);
    if (hovered && hovered !== b) { const s = spring(hovered); s.tx = s.ty = 0; kick(); }
    hovered = b;
    if (!b) return;
    const r = b.getBoundingClientRect(), s = spring(b);
    s.tx = (e.clientX - (r.left + r.width / 2)) * 0.22; s.ty = (e.clientY - (r.top + r.height / 2)) * 0.32; kick();
  }, { passive: true });
  addEventListener('pointerdown', e => {
    const b = btnOf(e.target); if (!b) return;
    const s = spring(b); s.pressed = true; s.ts = 0.94; kick();
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2, rp = document.createElement('span');
    rp.className = 'fx-ripple';
    rp.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(rp); setTimeout(() => rp.remove(), 650);
  });
  const release = () => { for (const [, s] of springs) if (s.pressed) { s.pressed = false; s.ts = 1; s.vs += 0.03; } kick(); };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);

  /* ---------- intro: circle reveal, once per tab session ---------- */
  if (!sessionStorage.getItem('fxIntro') && !location.search.includes('auto')) {
    sessionStorage.setItem('fxIntro', '1');
    let tr = false; try { tr = localStorage.getItem('muninn-lang') === 'tr'; } catch {}
    const o = document.createElement('div');
    o.id = 'fxIntro';
    o.innerHTML = tr ? '<span>Kim, neyi, <b>ne zaman</b>.</span>' : '<span>Who, what, <b>when</b>.</span>';
    document.body.appendChild(o);
    const max = Math.hypot(innerWidth, innerHeight) / 2 + 2, t0 = performance.now() + 2500, dur = 1100;
    const ease = t => 1 - Math.pow(1 - t, 4);
    (function open(now) {
      const t = Math.min(Math.max((now - t0) / dur, 0), 1);
      if (t > 0) o.firstChild.style.opacity = String(Math.max(0, 1 - t * 2.2));
      o.style.setProperty('--r0', `${ease(t) * max}px`);
      if (t < 1) requestAnimationFrame(open); else o.remove();
    })(performance.now());
  }
})();

/* Floating cards: drag anywhere, released they spring back home (soft spring, a little overshoot). */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag = null;
  const state = new WeakMap();
  const st = el => { let s = state.get(el); if (!s) { s = { x: 0, y: 0, vx: 0, vy: 0, raf: 0 }; state.set(el, s); } return s; };
  function settle(el) {
    const s = st(el);
    cancelAnimationFrame(s.raf);
    if (reduced) { s.x = s.y = 0; el.style.transform = ''; return; }
    (function step() {
      s.vx = (s.vx - s.x * 0.09) * 0.8; s.vy = (s.vy - s.y * 0.09) * 0.8;
      s.x += s.vx; s.y += s.vy;
      if (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) < 0.05) { s.x = s.y = 0; el.style.transform = ''; return; }
      el.style.transform = `translate(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px)`;
      s.raf = requestAnimationFrame(step);
    })();
  }
  addEventListener('pointerdown', e => {
    const el = e.target instanceof Element && e.target.closest('.floater');
    if (!el || e.target.closest('button')) return;
    const s = st(el); cancelAnimationFrame(s.raf);
    drag = { el, ox: e.clientX - s.x, oy: e.clientY - s.y, lx: e.clientX, ly: e.clientY };
    el.classList.add('is-drag'); el.setPointerCapture(e.pointerId);
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const s = st(drag.el);
    s.x = e.clientX - drag.ox; s.y = e.clientY - drag.oy;
    s.vx = e.clientX - drag.lx; s.vy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
    drag.el.style.transform = `translate(${s.x}px,${s.y}px)`;
  });
  const end = () => { if (!drag) return; drag.el.classList.remove('is-drag'); settle(drag.el); drag = null; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  /* "Text leaves the company" switch: the knob tries to go on, the spring snaps it back off. */
  addEventListener('click', e => {
    const sw = e.target instanceof Element && e.target.closest('[data-fx="refuse"]');
    if (!sw || sw.dataset.busy) return;
    sw.dataset.busy = '1';
    const knob = sw.querySelector('i'), travel = sw.clientWidth - knob.offsetWidth - 6;
    sw.classList.add('is-try');
    let x = 0, v = reduced ? 0 : 9, t = 0;
    (function step() {
      t++;
      const target = t < 9 ? travel : 0;                      // reach for "on", then get pulled home
      v = (v + (target - x) * (t < 9 ? 0.3 : 0.18)) * (t < 9 ? 0.55 : 0.7);
      x = Math.max(-2, Math.min(travel + 2, x + v));
      knob.style.transform = `translateX(${x.toFixed(2)}px)`;
      if (t === 9) { sw.dataset.said = sw.dataset.no; sw.classList.add('is-said'); }
      if (t > 9 && Math.abs(x) + Math.abs(v) < 0.1) {
        knob.style.transform = ''; sw.classList.remove('is-try');
        setTimeout(() => { sw.classList.remove('is-said'); delete sw.dataset.busy; }, 1100);
        return;
      }
      requestAnimationFrame(step);
    })();
  });
})();

/* Poster tilt: the scene poster leans toward the cursor in 3D and settles back when the cursor leaves. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(pointer: fine)').matches) return;
  let last = null;
  addEventListener('pointermove', (e) => {
    const p = e.target instanceof Element ? e.target.closest('.poster') : null;
    if (last && last !== p) { last.style.transform = ''; last = null; }
    if (!p) return;
    const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    p.style.transform = `perspective(900px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg) scale(1.02)`;
    last = p;
  }, { passive: true });
})();
