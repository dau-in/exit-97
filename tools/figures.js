// Draws the README figures in a browser page, with the app's own sprites, scene and filters.
// Run by make-figures.mjs. Every figure depends only on the time it is given, so rewinding one is honest.
import { sprite } from '/js/sprites.js';
import { paintLand } from '/js/scene.js';
import { Tube } from '/js/tube.js';

const INK = '#140c2b', WHITE = '#f3f6ec', GREEN = '#0f7a50', GOLD = '#ffc23d', RED = '#c92a45', BLUE = '#5fb4ff', PALE = '#cfc9e2', DIM = '#8f86c4';
const BULBS = ['#ff4d5e', '#ffc23d', '#46d17f', '#5fb4ff'];
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
class Art {
  constructor(w, h) { this.c = make(w, h); this.x = this.c.getContext('2d', { willReadFrequently: true }); this.x.imageSmoothingEnabled = false; }
  box(c, x, y, w, h) { this.x.fillStyle = c; this.x.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  // A window like the ones in the app: ink outside, a light edge, a flat inside.
  frame(x, y, w, h, fill, edge = WHITE) { return this.box(INK, x, y, w, h).box(edge, x + 1, y + 1, w - 2, h - 2).box(fill, x + 2, y + 2, w - 4, h - 4); }
  disc(c, x, y, r) { for (let j = -r; j <= r; j++) { const k = Math.sqrt(r * r + r * .8 - j * j) | 0; this.box(c, x - k, y + j, k * 2 + 1, 1); } return this; }
  // Written eight times larger and read back from the middle of each pixel, so nothing is blended.
  text(t, x, y, c = WHITE, shadow) {
    if (!t) return this;
    const w = t.length * 6, m = make(w * 8, 80), g = m.getContext('2d'); g.font = '80px Exit97'; g.fillStyle = '#fff'; g.fillText(t, 0, 64);
    const d = g.getImageData(0, 0, w * 8, 80).data;
    for (const [col, o] of shadow ? [[shadow, 1], [c, 0]] : [[c, 0]]) for (let j = 0; j < 10; j++) for (let i = 0; i < w; i++) if (d[((j * 8 + 4) * w * 8 + i * 8 + 4) * 4 + 3] > 127) this.box(col, x + i + o, y - 8 + j + o, 1, 1);
    return this;
  }
  put(name, x, y, k = 1) { this.x.drawImage(sprite(name), Math.round(x), Math.round(y), 16 * k, 16 * k); return this; }
  rows(rows, x, y, colors, k = 1) { rows.forEach((r, j) => [...r].forEach((p, i) => { if (colors[p]) this.box(colors[p], x + i * k, y + j * k, k, k); })); return this; }
  big(k) { const c = make(this.c.width * k, this.c.height * k), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(this.c, 0, 0, c.width, c.height); return c; }
}
const mod = (a, n) => ((a % n) + n) % n;

// The snowman and the gift -------------------------------------------------------------------
const W = 256, H = 224, GIFT = 176, HIT = 2, END = 3.6;
const ground = (a) => 207 + Math.sin(a / 85 + 3) * 4 + Math.sin(a / 26.35 + 3) * 1.2;
const flakes = Array.from({ length: 46 }, (_, i) => ({ x: i * 97.3 % W, y: i * 61.7 % H, vx: i % 5 - 3, vy: 14 + i % 3 * 9, c: ['#8f86c4', '#cfccee', '#fff'][i % 3] }));
let land;
function night() { // the app's land, with the sign lettered again so that it stays sharp when enlarged
  if (land) return land;
  const a = new Art(W, H), y = ground(182) - 26 | 0; a.x.drawImage(paintLand(W, H, false).image, 0, 0);
  return land = a.box(GREEN, 183, y + 1, 51, 13).text('EXIT 97', 188, y + 10).c;
}
function scene(t) {
  const a = new Art(W, H), x = a.x;
  x.drawImage(night(), 0, 0);
  for (const f of flakes) a.box(f.c, mod(f.x + f.vx * t, W) | 0, mod(f.y + f.vy * t, H) | 0, 1, 1);
  const seen = t > HIT + .25;
  a.put('reindeer', 218, ground(226) - 12 - (seen ? Math.max(0, Math.sin((t - HIT - .25) * 9)) * 4 * (t < HIT + .95) : 0));
  const kick = Math.max(0, t - HIT), slide = 12 * (1 - Math.exp(-kick * 5));
  a.put('gift', GIFT + slide, ground(GIFT + slide + 8) - 12);
  const run = Math.max(0, Math.min(t, HIT) - .35), px = 92 + run * 43, hop = Math.abs(Math.sin(run * 11)) * 5, py = ground(px + 8) - 12 - hop;
  if (t < HIT) {
    if (run && hop < 2) a.box('#fff', px - 2, py + 15, 3, 1).box('#fff', px - 5, py + 13, 1, 1);
    a.put('snowman', px, py);
    return a.c;
  }
  // three pieces, each on its own arc, and they stay where they land
  for (const [top, rows, vx, vy, rest] of [[8, 8, 6, -40, 0], [3, 5, 32, -90, 1], [0, 3, -30, -112, 2]]) {
    const s = kick, fall = -vy / 170, land_ = 2 * fall + rest * .03, q = Math.min(s, land_);
    const cx = px + vx * q + (rest === 1 && s > land_ ? 10 * (1 - Math.exp(-(s - land_) * 4)) : 0);
    const floor = ground(cx + 8) + 4 - rows, cy = Math.min(floor, py + top + vy * q + 170 * q * q);
    x.drawImage(sprite('snowman'), 0, top, 16, rows, Math.round(cx), Math.round(cy), 16, rows);
  }
  if (kick < .22) for (let i = 0; i < 8; i++) { const r = 6 + kick * 60, n = i * Math.PI / 4; a.box(i % 2 ? GOLD : '#fff', px + 14 + Math.cos(n) * r, py + 8 + Math.sin(n) * r, 2, 2); }
  return a.c;
}
function key(down) {
  const a = new Art(104, 26), y = down ? 4 : 0;
  a.box(INK, 1, 3, 78, 21).box('#4a4668', 2, 4, 76, 19);
  a.box(INK, 1, y, 78, 19).box(down ? GOLD : PALE, 2, y + 1, 76, 17).box(down ? '#ffe09a' : '#fff', 2, y + 1, 76, 1).box(down ? '#d98247' : '#a39bc0', 2, y + 17, 76, 1);
  a.text('BACKSPACE', 14, y + 13, INK);
  for (let i = 0; i < 4; i++) a.box(INK, 6 + i, y + 9 - i, 1, 1 + i * 2);
  if (down) for (const o of [84, 92]) for (let i = 0; i < 7; i++) a.box(GOLD, o + i, 11 - i, 1, 1 + i * 2);
  return a.big(3);
}
let clock = 0; performance.now = () => clock; // the tape effect runs on this clock, so frames never depend on the machine
export const REWIND = { fps: 100 / 6, seconds: END + END / 2 + .3 };
let tube;
export function rewind(s) {
  const back = s >= END, t = back ? Math.max(0, END - (s - END) * 2) : s, held = back && t > 0;
  clock = s * 1000 + 1;
  if (!tube) { tube = new Tube(make(W, H)); tube.resize(W * 4, H * 4); tube.set('sharp'); }
  tube.source = scene(t); tube.isBack = () => held; tube.draw();
  const out = make(620, 320), g = out.getContext('2d');
  g.drawImage(tube.canvas, -84 * 4, -143 * 4); g.drawImage(key(held), 21, 18);
  return out;
}

// One scene, three filters -------------------------------------------------------------------
export function filter(name) {
  const a = new Art(W, H), x = a.x, y = 120;
  x.drawImage(night(), 0, 0);
  a.box('#e4e6ff', 90, y + 40, 80, 40).box('#c3c6f2', 90, y + 45, 80, 40);
  for (let i = 90; i < 170; i += 2) a.box('#e4e6ff', i, y + 45 + i % 4 / 2, 1, 1);
  a.put('tree', 100, y + 10, 2).put('snowman', 131, y + 26).put('cane', 147, y + 26).put('snowflake', 144, y + 5);
  const t = new Tube(a.c); t.resize(1024, 896); t.set(name); t.draw();
  const out = make(250, 200); out.getContext('2d').drawImage(t.canvas, -100 * 4, -(y + 1) * 4); t.destroy();
  return out;
}

// The logbook, writing itself ----------------------------------------------------------------
export const LOGBOOK = { fps: 10, seconds: 5 };
const PAGES = [['DECEMBER 2025', [['snowflake', 'FROZEN KEEP', 'DEC 24, 3 H'], ['bell', 'SILENT CAVE', 'DEC 26, 1 H']]], ['DECEMBER 2026', [['tree', 'PINE HOLLOW', 'DEC 24, 2 H'], ['gift', 'LAST PRESENT', 'DEC 25, 4 H']]]];
export function logbook(s) {
  const a = new Art(288, 128);
  a.box('#3a2140', 0, 0, 288, 128); for (let j = 0; j < 128; j += 16) a.box('#2c1834', 0, j, 288, 1).box('#472a4c', 0, j + 1, 288, 1);
  a.box('#1c1030', 19, 14, 254, 108).box(INK, 15, 9, 256, 108).box('#8c1b33', 16, 10, 254, 106).box(RED, 16, 10, 254, 1);
  for (const o of [2, 1, 0]) a.box(o % 2 ? '#d9c8b4' : '#b9a68f', 21 - o, 13, 244 + o * 2, 98 + o);
  a.box('#fff6e6', 21, 12, 121, 98).box('#fff6e6', 144, 12, 121, 98);
  for (let i = 0; i < 8; i++) a.box(['#c9b59c', '#d9c8b4', '#e6d8c4', '#efe4d2'][i >> 1], 141 - i, 12, 1, 98).box(['#c9b59c', '#d9c8b4', '#e6d8c4', '#efe4d2'][i >> 1], 144 + i, 12, 1, 98);
  a.box('#8c6f5f', 142, 12, 2, 98);
  let left = Math.max(0, (s - .5) * 12) | 0, pen = null;
  PAGES.forEach(([title, list], p) => {
    const x = 28 + p * 124; a.text(title, x, 26, '#8c1b33').box('#8c1b33', x, 29, 104, 1);
    list.forEach(([pic, name, when], i) => {
      const y = 36 + i * 36, auto = p === 1 && i === 1, cut = (t) => { if (!auto) return t; const r = t.slice(0, left); left = Math.max(0, left - t.length); return r; };
      for (const n of [14, 28]) a.box('#e3d6c6', x, y + n, 104, 1);
      const one = cut(name), two = cut(when);
      if (!auto || s > .35) a.box(INK, x, y, 26, 26).box(['#422d84', '#17604c', '#5c2b34', '#24407a'][p * 2 + i], x + 1, y + 1, 24, 24).put(pic, x + 5, y + 5);
      a.text(one, x + 31, y + 11, '#33235c').text(two, x + 31, y + 25, '#94542f');
      if (auto && s > .35) pen = one.length < name.length ? [x + 31 + one.length * 6, y + 11] : two.length < when.length ? [x + 31 + two.length * 6, y + 25] : null;
      if (i && !auto || auto && s > 3 || !p) { a.box(GREEN, x + 17, y + 16, 13, 11).box('#fff6e6', x + 18, y + 17, 11, 9); for (let k = 0; k < 7; k++) a.box(GREEN, x + 20 + k, y + (k < 3 ? 20 + k : 24 - k), 1, 2); }
    });
  });
  const [qx, qy] = pen ?? [250, 108], up = pen ? (s * 10 | 0) % 2 : 0;
  for (let k = 0; k < 24; k++) a.box(k < 2 ? INK : k < 5 ? '#f6d3a8' : k < 20 ? GOLD : k < 22 ? PALE : RED, qx + k * .7, qy - k - up - 1, 4, 1).box(k > 4 && k < 20 ? '#d98247' : 'transparent', qx + k * .7 + 3, qy - k - up - 1, 1, 1);
  return a.big(2);
}

// Eight small ones ---------------------------------------------------------------------------
const TILE = {
  finding(a) {
    [['bell', 9, 17, '#17604c'], ['gift', 57, 17, '#24407a'], ['tree', 32, 10, '#5a4392']].forEach(([n, x, y, c]) => a.frame(x, y, 24, 32, c, PALE).put(n, x + 4, y + 4).box(PALE, x + 5, y + 23, 14, 1).box(DIM, x + 5, y + 26, 9, 1));
    for (const [c, d, n] of [[INK, 0, 5], [GOLD, 1, 3]]) for (let i = 0; i < 9; i++) a.box(c, 55 + i + d, 35 + i + d, n, n);
    a.disc(INK, 47, 26, 13).disc(GOLD, 47, 26, 12).disc('#7d62b8', 47, 26, 10);
    a.x.save(); a.x.beginPath(); a.x.arc(47.5, 26.5, 10, 0, 7); a.x.clip(); a.put('tree', 31, 10, 2); a.x.restore();
    a.box('#fff', 40, 20, 1, 4).box('#fff', 41, 18, 1, 2).box('#fff', 42, 17, 2, 1);
  },
  states(a) {
    for (let i = 0; i < 10; i++) {
      const x = 6 + i % 5 * 15, y = 12 + (i / 5 | 0) * 19, on = i === 6;
      a.frame(x, y, 16, 16, i < 3 || on ? ['#24407a', '#5a4392', '#17604c', 0, 0, 0, '#5a4392'][i] : '#241a4a', on ? GOLD : i < 3 ? PALE : '#5a4f86');
      if (i < 3 || on) a.box('#e4e6ff', x + 2, y + 11, 12, 3).box([GOLD, RED, BLUE, 0, 0, 0, '#fff'][i], x + 5 + i % 3 * 2, y + 7, 3, 4);
    }
    a.box(INK, 32, 21, 3, 17).box(WHITE, 33, 22, 1, 16).box(INK, 34, 20, 14, 10).box(GREEN, 34, 21, 13, 8); a.box(GOLD, 38, 23, 5, 1).box(GOLD, 38, 25, 5, 1);
  },
  backup(a) {
    a.box(INK, 41, 15, 19, 8).box(INK, 41, 18, 40, 30).box('#d98247', 42, 16, 17, 6).box('#d98247', 42, 19, 38, 28);
    a.box(INK, 47, 12, 28, 14).box(WHITE, 48, 13, 26, 20).box(PALE, 72, 13, 2, 20); for (let i = 0; i < 9; i++) a.box(i % 2 ? '#6e7190' : INK, 59 + i % 2 * 2, 13 + i * 2, 2, 2);
    a.box(INK, 41, 25, 40, 23).box(GOLD, 42, 26, 38, 21).box('#ffe09a', 42, 26, 38, 1).text('.ZIP', 50, 40, '#8a4b1d');
    a.box(INK, 7, 19, 23, 23).box('#24407a', 8, 20, 21, 21).box('#5fb4ff', 8, 20, 21, 1).box(PALE, 13, 20, 12, 8).box('#24407a', 21, 21, 2, 6).box(WHITE, 11, 31, 15, 10).box(RED, 13, 33, 11, 1).box(DIM, 13, 36, 8, 1);
    a.box(WHITE, 32, 30, 4, 2); for (let i = 0; i < 4; i++) a.box(WHITE, 35 + i, 27 + i, 1, 8 - i * 2);
  },
  phone(a) {
    a.box(INK, 5, 8, 78, 42).box('#4a4668', 6, 9, 76, 40).box('#6e6a94', 6, 9, 76, 1).box('#33246c', 9, 11, 70, 36).box('#5a4392', 9, 30, 70, 6).box('#e4e6ff', 9, 36, 70, 11).put('snowman', 32, 23);
    for (const [x, y, w, h] of [[15, 24, 5, 15], [10, 29, 15, 5]]) a.box(INK, x - 1, y - 1, w + 2, h + 2); a.box(PALE, 15, 24, 5, 15).box(PALE, 10, 29, 15, 5);
    a.x.globalAlpha = .35; a.disc(GOLD, 61, 34, 11); a.x.globalAlpha = 1;
    for (const [n, x, y, c] of [['X', 66, 19, '#5a7fd0'], ['A', 74, 28, RED], ['Y', 57, 29, GOLD], ['B', 66, 38, GOLD]]) a.disc(INK, x, y, 5).disc(c, x, y, 4).text(n, x - 2, y + 3, c === GOLD ? INK : WHITE);
  },
  offline(a) {
    a.box('#e4e6ff', 0, 44, 88, 12).box('#c3c6f2', 0, 47, 88, 9);
    a.box(INK, 11, 17, 42, 29).box('#6e6a94', 12, 18, 40, 27).box('#33246c', 14, 20, 36, 22).box('#e4e6ff', 14, 37, 36, 5).put('snowman', 24, 23).box(INK, 7, 45, 50, 5).box(PALE, 8, 46, 48, 3);
    for (const [r, c] of [[14, PALE], [9, PALE], [4, PALE]]) for (let i = 0; i <= 40; i++) { const n = Math.PI * (1.22 + i / 40 * .56); a.box(c, 70 + Math.cos(n) * r, 32 + Math.sin(n) * r, 2, 2); }
    a.box(PALE, 70, 31, 2, 2); for (let i = 0; i < 20; i++) a.box(INK, 60 + i, 35 - i, 4, 2); for (let i = 0; i < 20; i++) a.box('#ff4d5e', 61 + i, 35 - i, 2, 2);
  },
  link(a) {
    a.box(INK, 25, 6, 38, 27).box(WHITE, 26, 7, 36, 25); for (let i = 0; i < 18; i++) a.box('#a39bc0', 26 + i, 7 + i * .75, 1, 1).box('#a39bc0', 61 - i, 7 + i * .75, 1, 1);
    a.disc(INK, 44, 20, 5).disc(RED, 44, 20, 4).box('#f0647c', 42, 18, 1, 1); for (const [x, y, w] of [[7, 11, 12], [12, 17, 9], [5, 23, 14]]) a.box(DIM, x, y, w, 1);
    a.frame(6, 37, 76, 14, '#241a4a', GOLD).text('?HACK=43171', 11, 47, GOLD);
  },
  music(a) {
    a.box('#e4e6ff', 0, 47, 88, 9); a.box(INK, 25, 30, 38, 20).box('#8c1b33', 26, 31, 36, 18).box(RED, 26, 31, 36, 1).box(GOLD, 26, 40, 36, 1).box(GOLD, 42, 37, 4, 7).box(INK, 43, 40, 2, 2);
    a.box(INK, 25, 13, 38, 6).box(RED, 26, 14, 36, 4).box(INK, 27, 18, 34, 12).box('#5c2b34', 28, 19, 32, 11).put('bell', 36, 15);
    a.box(INK, 62, 37, 8, 4).box(PALE, 62, 38, 7, 2).box(INK, 67, 31, 4, 9).box(PALE, 68, 32, 2, 7).disc(INK, 69, 30, 3).disc(GOLD, 69, 30, 2);
    [[9, 22, 0], [15, 9, 2], [71, 12, 3], [79, 23, 1]].forEach(([x, y, c]) => a.box(BULBS[c], x, y, 1, 8).box(BULBS[c], x - 3, y + 7, 4, 3).box(BULBS[c], x + 1, y, 3, 2).box(BULBS[c], x + 3, y + 2, 1, 2));
  },
  monitor(a) {
    a.box('#2b1d3a', 0, 48, 88, 8).box('#5c2b34', 0, 47, 88, 1);
    a.box(INK, 38, 40, 12, 7).box('#4a4668', 39, 40, 10, 6).box(INK, 28, 45, 32, 4).box('#6e6a94', 29, 46, 30, 2);
    for (let i = 0; i < 68; i++) { const k = Math.abs(i - 33.5) / 33.5, d = Math.round((1 - k * k) * 3); a.box(INK, 10 + i, 5 + d, 1, 37); if (i && i < 67) a.box('#4a4668', 10 + i, 6 + d, 1, 35); if (i > 1 && i < 66) a.box(i % 2 ? '#2a1d5c' : '#2e2166', 10 + i, 8 + d, 1, 30); }
    a.text('180 HZ', 27, 23, GOLD).text('60 FPS', 27, 34, '#46d17f');
  },
};
export const TILES = Object.keys(TILE);
export function tile(name) {
  const a = new Art(88, 56), sky = ['#1a1240', '#21174c', '#2a1d5c', '#33246c', '#3a287a', '#422d84', '#533591'];
  sky.forEach((c, i) => a.box(c, 0, i * 8, 88, 8)); for (let i = 0; i < 14; i++) a.box(i % 3 ? '#8f7fc4' : '#fff', i * 37 % 88, i * 23 % 40, 1, 1);
  TILE[name](a);
  a.box(INK, 0, 0, 88, 1).box(INK, 0, 55, 88, 1).box(INK, 0, 0, 1, 56).box(INK, 87, 0, 1, 56);
  return a.big(4);
}
