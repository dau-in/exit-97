// Everything that is only there to be looked at: the sky, the land, the weather,
// the lights under the menu bar and the snow that settles on the windows.
import { sprite } from './sprites.js';

const SANTA = [
  '..............................##..',
  '..#..#......#..#.............####.',
  '...##........##.............#####.',
  '.####......####......#......####..',
  '####......####......##..#..######.',
  '..#########.#########...#########.',
  '..########..########....#########.',
  '..#.#..#.#..#.#..#.#.....#######..',
  '.#..#..#...#..#..#....#.........#.',
  '.......................#########..',
];
const SKY = [[24, 16, 58], [44, 30, 92], [66, 45, 132], [104, 66, 158], [158, 96, 172]];
const BULBS = ['#ff4d5e', '#ffc23d', '#46d17f', '#5fb4ff'];

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function paintLand(w, h, cast = true) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d'), rnd = random(97);
  const box = (col, a, b, bw, bh) => { x.fillStyle = col; x.fillRect(a | 0, b | 0, bw | 0, bh | 0); };

  // sky: flat bands with a dithered seam, the way HDMA gradients looked on the real thing
  const ground = h - 34, steps = 26, band = Math.ceil(ground / steps);
  const tint = (i) => {
    const t = Math.min(i / (steps - 1), 1) * (SKY.length - 1), k = Math.min(t | 0, SKY.length - 2);
    return `rgb(${SKY[k].map((v, j) => Math.round(v + (SKY[k + 1][j] - v) * (t - k)))})`;
  };
  for (let i = 0; i < steps; i++) {
    box(tint(i), 0, i * band, w, band);
    x.fillStyle = tint(i + 1);
    for (let a = 0; a < w; a += 2) { x.fillRect(a, (i + 1) * band - 1, 1, 1); if (a % 4 === 0) x.fillRect(a + 1, (i + 1) * band - 2, 1, 1); }
  }
  for (let i = 0; i < w * h / 1500; i++) box(rnd() > .7 ? '#fff' : '#8f7fc4', rnd() * w, rnd() * ground * .7, 1, 1);

  // moon
  const mx = w - 34, my = 44;
  for (let j = -11; j <= 11; j++) { const r = Math.sqrt(125 - j * j) | 0; if (r > 0) { box('#f6ecd2', mx - r, my + j, r * 2 + 1, 1); box('#d9c8b4', mx + r - 3, my + j, 3, 1); } }
  box('#d9c8b4', mx - 5, my - 4, 3, 2); box('#d9c8b4', mx + 1, my + 3, 4, 3); box('#d9c8b4', mx - 3, my + 6, 2, 1);

  const ridge = (base, amp, col, cap, s) => {
    for (let a = 0; a < w; a++) {
      const t = Math.abs(((a / s + 1000) % 2) - 1), u = Math.abs(((a / (s * .37) + 1000.4) % 2) - 1);
      const y = base - t * amp - u * amp * .35 | 0;
      box(col, a, y, 1, h); if (t > .62) box(cap, a, y, 1, 2 + (t - .62) * amp * .5 + (a % 3));
    }
  };
  ridge(ground - 8, 46, '#5a4392', '#a79bd6', 58);
  ridge(ground - 2, 26, '#463479', '#8d80c0', 37);

  const pine = (px, py, s) => {
    box('#2b1d3a', px, py - 3, 2, 3);
    for (let t = 0; t < s; t++) for (let j = 0; j < 5; j++) {
      const r = (j + 1) * (1 + t * .28) | 0, y = py - 4 - (s - 1 - t) * 4 + j - 4;
      box(j === 4 ? '#0d3a35' : '#17604c', px - r, y, r * 2 + 2, 1);
      if (j > 1) box('#e9ecff', px - r, y, 1 + (j === 3), 1);
    }
  };
  const hill = (base, amp, len, off) => (a) => base + Math.sin(a / len + off) * amp + Math.sin(a / (len * .31) + off) * amp * .3;
  const back = hill(ground + 4, 4, 60, 1), front = hill(ground + 17, 4, 85, 3);
  for (let a = 0; a < w; a++) { box('#9f9fdc', a, back(a), 1, h); }
  for (let i = 0; i < w / 15; i++) { const a = rnd() * w; pine(a | 0, back(a) + 2 | 0, 3 + (rnd() * 2 | 0)); }

  // cottage, left
  const cx = Math.max(16, w * .07) | 0, cy = back(cx) + 5 | 0;
  box('#5c2b34', cx, cy - 13, 26, 13); box('#7d3b41', cx, cy - 13, 26, 1); box('#7d3b41', cx, cy - 8, 26, 1);
  for (let j = 0; j < 9; j++) box(j < 7 ? '#eef0ff' : '#b9bbe8', cx + 8 - j * 1.4, cy - 22 + j, 10 + j * 2.8, 1);
  box('#7d3b41', cx + 19, cy - 26, 4, 8); box('#eef0ff', cx + 18, cy - 27, 6, 2);
  box('#ffc23d', cx + 4, cy - 9, 5, 5); box('#5c2b34', cx + 6, cy - 9, 1, 5); box('#2b1d3a', cx + 14, cy - 9, 5, 9); box('#ffc23d', cx + 17, cy - 5, 1, 1);

  for (let a = 0; a < w; a++) { const y = front(a) | 0; box('#e4e6ff', a, y, 1, h); box('#c3c6f2', a, y + 5 + Math.sin(a / 19) * 2, 1, h); }
  for (let a = 0; a < w; a += 2) box('#e4e6ff', a, (front(a) | 0) + 6 + (a % 4) / 2, 1, 1);
  for (const f of [.02, .2, .34, .61, .72]) pine(w * f | 0, front(w * f) + 3 | 0, 5);

  const put = (name, a) => x.drawImage(sprite(name), a | 0, (front(a + 8) | 0) - 12);
  if (cast) { put('snowman', cx + 40); put('gift', w * .56); put('reindeer', w * .8); }

  // the sign, right
  const sx = w - Math.max(74, w * .12) | 0, sy = front(sx) - 26 | 0;
  for (const p of [6, 45]) { box('#6e7190', sx + p, sy + 14, 2, 18); box('#a9acc9', sx + p, sy + 14, 1, 18); }
  box('#073524', sx - 1, sy - 1, 55, 17); box('#f3f6ec', sx, sy, 53, 15); box('#0f7a50', sx + 1, sy + 1, 51, 13);
  x.font = '10px Exit97'; x.fillStyle = '#f3f6ec'; x.textBaseline = 'alphabetic'; x.fillText('EXIT 97', sx + 6, sy + 10);
  for (let a = 0; a < 53; a++) box('#fff', sx + a, sy - 1 - (Math.sin(a / 5) > 0 ? 1 : 0), 1, 2);
  return { image: c, chimney: [cx + 21, cy - 29] };
}

export function createScene({ snowing, inGame }) {
  const back = document.getElementById('scene'), front = document.getElementById('fx');
  const x = back.getContext('2d'), fx = front.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const flakes = Array.from({ length: 200 }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: Math.random() * 12 - 4, vy: 12 + (i % 3) * 9 + Math.random() * 6, c: ['#8f86c4', '#cfccee', '#fff'][i % 3], s: i % 20 === 0 ? 2 : 1 }));
  const caps = new Map(), bits = [];
  let w = 0, h = 0, u = 2, land, last = 0, clock = 0, santa = null, wait = 15, puffs = [];

  const size = () => {
    u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 2;
    w = back.width = front.width = Math.ceil(innerWidth / u); h = back.height = front.height = Math.ceil(innerHeight / u);
    land = paintLand(w, h);
  };
  addEventListener('resize', size);
  document.fonts.load('10px Exit97', 'EXIT 97').finally(size);
  size();

  function lights(t) {
    const span = 44, top = 15;
    for (let a = 0; a < w; a += span) for (let i = 0; i < span; i++) {
      const k = i / span * 2 - 1; x.fillStyle = '#123c33'; x.fillRect(a + i, top + 7 - k * k * 7 | 0, 1, 1);
    }
    let n = 0;
    for (let a = 0; a < w; a += span) for (const i of [6, 17, 28, 39]) {
      const k = i / span * 2 - 1, y = top + 8 - k * k * 7 | 0, col = BULBS[n % 4];
      const on = still.matches || (n + (t / .9 | 0)) % 3 !== 0;
      x.fillStyle = '#123c33'; x.fillRect(a + i, y, 2, 1);
      if (on) { x.globalAlpha = .22; x.fillStyle = col; x.fillRect(a + i - 2, y, 6, 5); x.fillRect(a + i - 1, y - 1, 4, 7); x.globalAlpha = 1; }
      x.globalAlpha = on ? 1 : .35; x.fillStyle = col; x.fillRect(a + i, y + 1, 2, 3); x.globalAlpha = 1;
      if (on) { x.fillStyle = '#fff'; x.fillRect(a + i, y + 1, 1, 1); }
      n++;
    }
  }

  function drawCap(cap) {
    const c = cap.canvas.getContext('2d'), H = cap.canvas.height;
    c.clearRect(0, 0, cap.canvas.width, H);
    cap.h.forEach((v, i) => {
      if (v < .5) return;
      const t = Math.round(v), lip = cap.lip[i] && t > 2 ? 1 : 0;
      c.fillStyle = '#fff'; c.fillRect(i, H - 2 - t, 1, t + lip);
      c.fillStyle = '#c3c6f2'; c.fillRect(i, H - 3 + lip, 1, 1);
    });
  }
  function grow(cap, tries) {
    const { h: a, max } = cap;
    for (let n = 0; n < tries; n++) {
      const i = Math.random() * a.length | 0;
      // a column only grows when its neighbours can hold it up, so it builds drifts rather than spikes
      if (a[i] < max[i] && a[i] <= Math.min(a[i - 1] ?? 0, a[i + 1] ?? 0) + 1) a[i] += .5;
    }
  }

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - last < 27) return; // about 36 Hz, the pace of the original GUI
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!document.body.classList.contains('gui-open')) { bits.length = 0; return; }
    clock += dt;
    const move = !still.matches, snow = snowing();
    x.clearRect(0, 0, w, h); fx.clearRect(0, 0, w, h);
    if (!inGame()) {
      x.drawImage(land.image, 0, 0);
      if (move) {
        if (Math.random() < dt * 1.6) puffs.push({ x: land.chimney[0], y: land.chimney[1], a: 0 });
        puffs = puffs.filter((p) => (p.a += dt) < 4);
        for (const p of puffs) { x.globalAlpha = .5 * (1 - p.a / 4); x.fillStyle = '#e4e6ff'; const s = 1 + p.a | 0; x.fillRect(p.x + p.a * 3 | 0, p.y - p.a * 7 | 0, s + 1, s); }
        x.globalAlpha = 1;
      }
    }
    if (move && !inGame()) {
      if (santa === null) { if ((wait -= dt) <= 0) santa = w; } else {
        santa -= 36 * dt;
        const y = 34 + Math.round(Math.sin(santa / 14) * 3);
        x.fillStyle = '#fff';
        SANTA.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') x.fillRect((santa | 0) + i, y + j, 1, 1); });
        if (santa < -36) { santa = null; wait = 60; }
      }
    }
    if (snow) for (const f of flakes) {
      if (move) { f.x = (f.x + f.vx * dt / w + 1) % 1; f.y = (f.y + f.vy * dt / h) % 1; }
      x.fillStyle = f.c; x.fillRect(f.x * w | 0, f.y * h | 0, f.s, f.s);
    }
    lights(clock);
    for (const cap of caps.values()) {
      cap.canvas.hidden = !snow;
      if (snow && move) { grow(cap, cap.h.length / 60 + 1); drawCap(cap); }
    }
    for (let i = bits.length; i--;) {
      const b = bits[i]; b.vy += 160 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > h) bits.splice(i, 1); else { fx.fillStyle = b.c; fx.fillRect(b.x | 0, b.y | 0, b.s, b.s); }
    }
  };
  requestAnimationFrame(frame);

  return {
    // Gives a window its own drift of snow.
    settle(win) {
      const canvas = Object.assign(document.createElement('canvas'), { className: 'cap', height: 9 });
      win.append(canvas);
      const cap = { canvas, h: [], max: [], lip: [] };
      const fit = () => {
        const n = Math.ceil(win.offsetWidth / u);
        if (!n || n === cap.h.length) return;
        canvas.width = n;
        const a = Math.random() * 9, edge = (i) => Math.min(1, (Math.min(i, n - 1 - i) + 1) / 5);
        cap.max = Array.from({ length: n }, (_, i) => edge(i) * (3.6 + Math.sin(i / 17 + a) * 1.7 + Math.sin(i / 6 + a) * .8));
        cap.lip = Array.from({ length: n }, (_, i) => Math.sin(i / 4 + a * 3) > .55);
        cap.h = cap.max.map((m) => m * .6);
        drawCap(cap);
      };
      new ResizeObserver(fit).observe(win); fit();
      caps.set(win, cap);
    },
    // Moving a window shakes it off.
    shake(win) {
      const cap = caps.get(win); if (!cap || cap.canvas.hidden) return;
      const r = win.getBoundingClientRect();
      cap.h.forEach((v, i) => {
        if (!still.matches && v > 1 && i % 2 === 0) bits.push({ x: r.left / u + i, y: r.top / u - v, vx: Math.random() * 40 - 20, vy: -Math.random() * 35, s: 1 + (Math.random() > .7), c: Math.random() > .4 ? '#fff' : '#c3c6f2' });
        cap.h[i] = 0;
      });
      drawCap(cap);
    },
    forget(win) { caps.delete(win); },
  };
}
