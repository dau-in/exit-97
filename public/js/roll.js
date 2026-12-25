// The names in the credits, and a small ship that lights them up one by one. It flies by
// itself until someone takes over. Every name it reaches plays the next note of a carol.
const GOLD = ['#ffe7a6', '#ffc23d', '#fff', '#ffc23d'];
const SHIP = ['....w....', '....w....', '...www...', '...wrw...', '..wwrww..', '..wwwww..', '.wws.sww.', '.ws...sw.'];

export function playRoll(stage, roll, { hit, closed }) {
  const names = [...roll.querySelectorAll('.name')];
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.setAttribute('aria-hidden', 'true'); stage.prepend(c);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) for (const n of names) n.classList.add('lit');

  let w = 0, h = 0, u = 2, last = 0, seen = false, at = 0, hold = 1.2, ship = 0, lean = 0, gone = 0, cool = 0, lit = 0, mine = null, aim = null, shots = [], bits = [], stars = [];
  const size = () => {
    u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 2;
    const nw = Math.ceil(stage.clientWidth / u), nh = Math.ceil(stage.clientHeight / u);
    if (nw === w && nh === h) return;
    w = c.width = nw; h = c.height = nh; ship = w / 2;
    stars = Array.from({ length: w * h / 420 | 0 }, (_, i) => ({ x: Math.random() * w, y: Math.random() * h, v: [4, 9, 17][i % 3], c: ['#3b3270', '#6d62a8', '#cfccee'][i % 3] }));
  };
  // The pointer steers, and so do the arrows once the list has the focus.
  stage.addEventListener('pointermove', (e) => { mine = (e.clientX - stage.getBoundingClientRect().left) / u; });
  stage.addEventListener('pointerleave', () => { mine = null; });
  roll.addEventListener('keydown', (e) => { const d = { ArrowLeft: -14, ArrowRight: 14 }[e.key]; if (d) { e.preventDefault(); mine = Math.max(6, Math.min(w - 6, (mine ?? ship) + d)); } });

  function frame(now) {
    if (!stage.isConnected) { if (seen) return closed(); return requestAnimationFrame(frame); }
    seen = true; requestAnimationFrame(frame);
    if (now - last < 15) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    size();
    // the list moves up by itself, and waits a moment when someone scrolls it
    if (!calm) {
      if (Math.abs(roll.scrollTop - at) > 3) { at = roll.scrollTop; hold = 3; }
      if ((hold -= dt) <= 0) at = roll.scrollTop = Math.min(at + 15 * u * dt, roll.scrollHeight - roll.clientHeight);
    }
    // the sky, paler towards the bottom
    const bands = 9;
    for (let i = 0; i < bands; i++) { x.fillStyle = `rgb(${13 + i * 3} ${9 + i * 2} ${32 + i * 6})`; x.fillRect(0, Math.floor(i * h / bands), w, Math.ceil(h / bands) + 1); }
    for (const s of stars) { if (!calm) { s.y += s.v * dt; if (s.y > h) { s.y = 0; s.x = Math.random() * w; } } x.fillStyle = s.c; x.fillRect(s.x | 0, s.y | 0, 1, 1); }
    if (calm) return;

    const top = stage.getBoundingClientRect(), nose = h - 20;
    const boxes = names.filter((n) => !n.classList.contains('lit')).map((n) => { const r = n.getBoundingClientRect(); return { n, l: (r.left - top.left) / u, r: (r.right - top.left) / u, t: (r.top - top.top) / u, b: (r.bottom - top.top) / u }; }).filter((b) => b.b > 8 && b.t < h);
    if (lit === names.length) gone += dt * (20 + gone * 3); // everyone has been thanked, so off it goes
    const next = boxes.filter((b) => b.b < nose - 8).sort((a, b) => a.t - b.t)[0];
    if (next && aim?.n !== next.n) aim = { n: next.n, k: .2 + Math.random() * .6 };
    const goal = mine ?? (next ? next.l + (next.r - next.l) * aim.k : w / 2 + Math.sin(now / 900) * 26);
    const step = Math.max(-170 * dt, Math.min(170 * dt, (goal - ship) * (mine === null ? 5 : 14) * dt));
    ship += step; lean = lean * .8 + step * .2;
    if ((cool -= dt) <= 0 && !gone && (mine !== null || (next && Math.abs(goal - ship) < 5))) { cool = mine === null ? .42 : .15; shots.push({ x: ship, y: nose - 4 }); }

    shots = shots.filter((s) => {
      s.y -= 190 * dt;
      const b = boxes.find((o) => s.x > o.l - 2 && s.x < o.r + 2 && s.y < o.b && s.y > o.t - 4);
      if (b && !b.n.classList.contains('lit')) {
        b.n.classList.add('lit'); hit(lit++);
        for (let i = 0; i < 30; i++) bits.push({ x: b.l + Math.random() * (b.r - b.l), y: b.t + Math.random() * (b.b - b.t), vx: Math.random() * 50 - 25, vy: -Math.random() * 45, a: 0, c: GOLD[i % 4] });
        return false;
      }
      x.fillStyle = '#5fb4ff66'; x.fillRect((s.x | 0) - 1, s.y + 3 | 0, 3, 4); x.fillStyle = '#fff'; x.fillRect((s.x | 0) - 1, s.y | 0, 3, 3);
      return s.y > -4;
    });
    bits = bits.filter((b) => { b.a += dt; b.vy += 70 * dt; b.x += b.vx * dt; b.y += b.vy * dt; x.globalAlpha = Math.max(0, 1 - b.a / 1.1); x.fillStyle = b.c; x.fillRect(b.x | 0, b.y | 0, 1, 1); return b.a < 1.1; });
    x.globalAlpha = 1;

    const sy = nose - gone, sx = Math.round(ship - 4);
    if (sy > -12) {
      x.fillStyle = now % 120 < 60 ? '#ffc23d' : '#ff4d5e'; x.fillRect(sx + 3, sy + 8 | 0, 3, 2 + now % 3); 
      SHIP.forEach((r, j) => { for (let i = 0; i < 9; i++) if (r[i] !== '.') { x.fillStyle = { w: '#fff6e6', s: '#a8a0c8', r: '#c92a45' }[r[i]]; x.fillRect(sx + i + Math.round(lean * (4 - j) * .25), sy + j | 0, 1, 1); } });
    }
    x.font = '10px Exit97'; x.fillStyle = lit === names.length ? '#ffc23d' : '#6d62a8'; x.textAlign = 'right'; x.fillText(`${lit}/${names.length}`, w - 5, h - 6); x.textAlign = 'left';
  }
  requestAnimationFrame(frame);
}

// A name as the title of a cartridge: thick pixels, a cold gradient, an outline, and snow on top.
export function wordmark(text) {
  const K = 3, pad = 5, small = Object.assign(document.createElement('canvas'), { width: 80, height: 14 }), s = small.getContext('2d', { willReadFrequently: true });
  s.font = '10px Exit97'; s.fillStyle = '#fff'; s.textBaseline = 'alphabetic'; s.fillText(text.toUpperCase(), 1, 11);
  const px = s.getImageData(0, 0, 80, 14).data, on = (i, j) => i >= 0 && j >= 0 && i < 80 && j < 14 && px[(j * 80 + i) * 4 + 3] > 120;
  let l = 80, r = 0, t = 14, b = 0;
  for (let j = 0; j < 14; j++) for (let i = 0; i < 80; i++) if (on(i, j)) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); b = Math.max(b, j); }
  const W = (r - l + 1) * K + pad * 2, H = (b - t + 1) * K + pad * 2, c = Object.assign(document.createElement('canvas'), { width: W, height: H, className: 'wordmark' }), x = c.getContext('2d');
  const full = (i, j) => on(Math.floor((i - pad) / K) + l, Math.floor((j - pad) / K) + t) && i >= pad && j >= pad;
  const RAMP = ['#ffffff', '#e4f3ff', '#a9dcff', '#5fb4ff', '#3f7fe0', '#4a4fc4'];
  let shine = -40, id = 0, last = 0;
  const near = (i, j, d) => { for (let a = -d; a <= d; a++) for (let e = -d; e <= d; e++) if (full(i + a, j + e)) return true; return false; };
  const base = Object.assign(document.createElement('canvas'), { width: W, height: H }), y = base.getContext('2d');
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let col = null;
    if (full(i, j)) {
      const k = (j - pad) / (H - pad * 2) * (RAMP.length - 1), d = (i + j) % 2 ? .25 : -.25;
      col = !full(i, j - 1) || !full(i - 1, j) ? '#ffffff' : !full(i, j + 1) || !full(i + 1, j) ? '#2b2f8f' : RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(k + d)))];
    } else if (near(i, j, 1)) col = '#140c2b'; else if (near(i - 1, j - 2, 1)) col = '#8c1b33';
    if (col) { y.fillStyle = col; y.fillRect(i, j, 1, 1); }
  }
  for (let i = 0; i < W; i++) for (let j = 1; j < H; j++) if (full(i, j) && !full(i, j - 1) && j < pad + K * 2) { // snow
    const d = 1 + Math.round(1 + Math.sin(i / 3.1) + Math.sin(i / 1.7) * .6); y.fillStyle = '#fff'; y.fillRect(i, j - 2, 1, Math.max(2, d + 1)); y.fillStyle = '#c3c6f2'; y.fillRect(i, j - 2 + Math.max(2, d + 1), 1, 1); break;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = (now) => {
    if (!c.isConnected && id) return;
    if (!calm) id = requestAnimationFrame(draw);
    if (now - last < 40 && last) return; last = now;
    x.clearRect(0, 0, W, H); x.drawImage(base, 0, 0);
    shine = (now / 14) % 420 - 40;
    x.fillStyle = '#ffffffd0'; for (let j = pad; j < H - pad; j++) for (let k = 0; k < 7; k++) { const i = Math.floor(shine - j / 2 + k); if (k !== 5 && full(i, j)) x.fillRect(i, j, 1, 1); }
  };
  requestAnimationFrame(draw);
  return c;
}
