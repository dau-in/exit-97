// The room where all of this happens, one night in December. The television shows the last
// hack you played, the way you left it.
import { sprite } from './sprites.js';

const W = 286, H = 132;
// Seen from behind: a Santa hat, long pale hair, dark clothes, a blanket on the floor.
const SOMEONE = [
  '.................rrrrrrr...................',
  '...............rrrrrrrrrr..................',
  '.............rrrrrrrrrrrRR.................',
  '............rrrrrrrrrrrrrRR................',
  '...........rrrrrrrrrrrrrrrRR...............',
  '...........rrrrrrrrrrrrrrrrRR..............',
  '..........wwwrrrrrrrrrrrrrrRR..............',
  '.........wwwwwrrrrrrrrrrrrrrRR.............',
  '.........wwwwwrrrrrrrrrrrrrrrRR............',
  '.........wwwwwwwwwwwwwwwwwwwwww............',
  '..........ssswwwwwwwwwwwwwwwwww............',
  '............sssssssssssssssssss............',
  '.............hhhHhHhHhhhhhHhhl.............',
  '.............hhhHHhhHhhhhhhhhl.............',
  '.............hhHhHhhHhhhhhhhhl.............',
  '.............hhhhHhhHhhHhhhhhl.............',
  '.............hhhhHhhHhhHhhHhhl.............',
  '.............hhhhhhhHhhHhhHhhl.............',
  '.............khHhhhhhhhHhHhhlk.............',
  '...........kkkhHhhhhhhHhhHhhlkkk...........',
  '..........kkkhhHhHhhhhhHhhHhhlkkk..........',
  '.........kkkkhhHhHhhhHhhhhHhhlkkkk.........',
  '........kkkkkhHhhHhhhHhhhhhhhlkkkkk........',
  '........kkkkkhHhhHhhhHhhhhhhhlkkkkk........',
  '........kkkkhhhhhHhhhhHHhhhhhhlkkkk........',
  '.......kkkkKhhhhhHhhhhHHhhhhHhlKkkkk.......',
  '......kkkkkKhhhhhhhhhhHhHhhhHhlKkkkkk......',
  '......kkkkkhhHhhhhhhhhhhHhhhhHhlkkkkk......',
  '......kkkkKhhHhhhhhhhhhhHhhhhHhlKkkkk......',
  '.....kkkkkKhhhHhhhHhhhhhhHhhhHhlKkkkkk.....',
  '....kkkkkkKhhhHhhhHhhhHhhhhhhHhlKkkkkkk....',
  '....kkkkkKkhhhHhhhhHhhHhhhhhhhhlkKkkkkk....',
  '....kkkkkKkhhhHhhhhHhhHhhhhhhhhlkKkkkkk....',
  '....kkkkkKkhhhhhhhhHhhHhhHhhhhhlkKkkkkk....',
  '....kkkkkKkkhhhhhhhHhHhhhHhhHhlkkKkkkkk....',
  '.....kkkkKkkkhhkhhhhkHhhhkhHhlkkkKkkkk.....',
  '....bbkkKkkkkkkhkHhkhkhhkHkhlkkkkkKkkbb....',
  '...bbbkkkkkkkkkkhkkhkhkkHklkkkkkkkkkkbbb...',
  '..bbbbBkkkkkkkkkkkkkhkkkklkkkkkkkkkkbBbbb..',
  '.bbbbbbBkkkkkkkkkkkkkkkkkkkkkkkkkkkbbbBbbb.',
  'bbbbbbBbbbbbbbBbbbbbbbbbbbbbbBbbbbbbbBbbbbb',
  'bbbbbbBbbbbbbbBbbbbbbbbbbbbbbBbbbbbbbBbbbbb',
  'bbbbbbbBbbbbbbbBbbbbbbbbbbbbbbBbbbbbbbBbbbb',
  'bbbbbbBbbbbbbbBbbbbbbbbbbbbbbBbbbbbbbBbbbbb',
  '...bbbBbbbbbbbBbbbbbbbbbbbbbbBbbbbbbbBbb...',
  '...bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb...',
];
const INK = { h: '#cfc9e2', H: '#a39bc0', l: '#ffffff', k: '#231d42', K: '#14102b', b: '#8c1b33', B: '#c92a45', r: '#c92a45', R: '#f0647c', w: '#fff6e6', s: '#cbbfdc' };
// One of the presents could not wait.
const PRESENT = [
  '......gg.gg.....',
  '.....gGrgrGg....',
  '....kkkkkkkkk...',
  '...kwwwwwwwwwk..',
  '...kwwwwwwwwsk..',
  '...kwkkkkkkksk..',
  '...kwkykkkyksk..',
  '...kwkkkkkkksk..',
  '.kkkkwsssssskkkk',
  '.kwskkkkkkkkkwsk',
  'kkkkRRRRggRRkkkk',
  'kRkkRRRRggRRRkkk',
  'krrrrrrrggrrrrrk',
  '.krrrrrrggrrrrk.',
  '.krrrrrrggrrrrk.',
  '.krrrrrrggrrrrk.',
  '.krrrrrrggrrrrk.',
  '.krrrrrrGGrrrrk.',
  '.kddddddGGddddk.',
  '..kkkkkkkkkkkk..',
];
const PRESENT_INK = { k: '#1c1836', w: '#e9ecff', s: '#a8a0c8', y: '#ffc23d', g: '#36a05a', G: '#1d6340', r: '#c92a45', R: '#f0647c', d: '#8c1b33' };
const BULBS = ['#ff4d5e', '#ffc23d', '#46d17f', '#5fb4ff'];

// The portrait is line art, so shrinking it the usual way turns it to fog. Here each pixel keeps
// some of the darkest ink it covers, and the result is printed in five tones.
function etch(to, image, left, top, w, h) {
  const K = 6, c = Object.assign(document.createElement('canvas'), { width: w * K, height: h * K }), x = c.getContext('2d', { willReadFrequently: true });
  const n = image.naturalWidth, cut = n * .36; // the face
  x.imageSmoothingQuality = 'high'; x.drawImage(image, n * .5, n * .06, cut, cut * h / w, 0, 0, w * K, h * K);
  const d = x.getImageData(0, 0, w * K, h * K).data, TONES = [[42, 26, 62], [110, 82, 122], [178, 150, 168], [226, 208, 198], [250, 240, 218]];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = [];
    for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) v.push(d[((j * K + b) * w * K + i * K + a) * 4]);
    v.sort((a, b) => a - b);
    const mean = v.reduce((a, b) => a + b) / v.length, ink = v.slice(0, 9).reduce((a, b) => a + b) / 9;
    const tone = Math.pow((mean * .25 + ink * .75) / 255, 1.4) * 4 + ((i + j) % 2 ? .12 : -.12);
    to.fillStyle = `rgb(${TONES[Math.max(0, Math.min(4, Math.round(tone)))]})`; to.fillRect(left + i, top + j, 1, 1);
  }
}

export function createRoom({ screen, portrait, sign, label }) {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H, className: 'room' });
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', label);
  const x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const box = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a | 0, b | 0, w | 0, h | 0); };
  const glow = (col, a, b, r, k) => { const g = x.createRadialGradient(a, b, 2, a, b, r); g.addColorStop(0, col); g.addColorStop(1, '#0000'); x.globalAlpha = k; x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); x.globalAlpha = 1; };

  // what does not move is painted once
  const set = document.createElement('canvas'); set.width = W; set.height = H;
  const live = x, s = set.getContext('2d');
  const paint = (col, a, b, w, h) => { s.fillStyle = col; s.fillRect(a, b, w, h); };
  paint('#2a2050', 0, 0, W, 90);
  for (let a = 0; a < W; a += 14) paint('#30255a', a, 0, 1, 86);
  paint('#1a1338', 0, 84, W, 2); paint('#3d3068', 0, 86, W, 3); paint('#1a1338', 0, 89, W, 1);
  for (let j = 90; j < H; j += 7) { paint(j % 2 ? '#3a2338' : '#402740', 0, j, W, 7); paint('#2b1930', 0, j + 6, W, 1); for (let a = (j * 13) % 37; a < W; a += 46) paint('#2b1930', a, j, 1, 6); }
  // rug
  for (let j = 0; j < 22; j++) { const r = Math.sqrt(1 - ((j - 11) / 11.5) ** 2) * 84; s.fillStyle = j > 1 && j < 20 && (j % 6 < 2) ? '#1f6a4e' : '#174a3c'; s.fillRect(143 - r | 0, 106 + j, r * 2 | 0, 1); }
  // window frame, and a white flower on the sill
  paint('#120c28', 34, 17, 46, 50); paint('#6b4a5c', 35, 18, 44, 48); paint('#0f1030', 38, 21, 38, 42);
  paint('#8a6478', 32, 66, 50, 3);
  // cabinet, television, console
  paint('#120c28', 126, 81, 86, 22); paint('#6b3b3f', 127, 82, 84, 20); paint('#8a5150', 127, 82, 84, 2); paint('#3f2230', 131, 88, 36, 11); paint('#3f2230', 171, 88, 36, 11);
  paint('#120c28', 133, 27, 72, 55); paint('#4a4460', 134, 28, 70, 53); paint('#69628a', 134, 28, 70, 2); paint('#120c28', 137, 32, 56, 45); paint('#2b2740', 195, 32, 7, 45);
  for (let j = 0; j < 7; j++) paint('#4a4460', 196, 50 + j * 3, 5, 1);
  paint('#c9c4dc', 197, 35, 3, 3); paint('#c9c4dc', 197, 41, 3, 3);
  paint('#120c28', 151, 27, 1, 1); for (let i = 0; i < 12; i++) { paint('#8c88b0', 168 - i, 26 - i, 1, 1); paint('#8c88b0', 170 + i * .8 | 0, 26 - i, 1, 1); }
  paint('#c9c4dc', 176, 90, 26, 7); paint('#a29cbc', 176, 95, 26, 2); paint('#8c88b0', 183, 90, 12, 2); paint('#7a5fc0', 179, 92, 3, 2); paint('#7a5fc0', 196, 92, 3, 2);
  // tree
  paint('#5c3a2c', 233, 86, 6, 18);
  for (let t = 0; t < 5; t++) for (let j = 0; j < 16; j++) { const r = (j + 2) * (.62 + t * .2) | 0, y = 24 + t * 12 + j; paint(j > 13 ? '#0d3a35' : '#17604c', 236 - r, y, r * 2, 1); if (j % 5 === 2) paint('#227a5c', 236 - r + 2, y, Math.max(2, r * .7 | 0), 1); }
  s.drawImage(sprite('gift'), 247, 98);
  // the picture: carved gold, a lamp of its own, a plate underneath
  paint('#120c28', 87, 19, 42, 50); paint('#7a4b08', 88, 20, 40, 48); paint('#c98a14', 89, 21, 38, 46); paint('#ffc23d', 89, 21, 38, 1); paint('#ffc23d', 89, 21, 1, 46); paint('#7a4b08', 91, 23, 34, 42);
  for (let a = 91; a < 125; a += 3) { paint('#ffe7a6', a, 22, 1, 1); paint('#8f5c0a', a, 65, 1, 1); }
  for (let a = 24; a < 64; a += 3) { paint('#ffe7a6', 90, a, 1, 1); paint('#8f5c0a', 125, a, 1, 1); }
  for (const [a, b] of [[88, 20], [123, 20], [88, 63], [123, 63]]) { paint('#7a4b08', a, b, 5, 5); paint('#ffc23d', a + 1, b + 1, 3, 3); paint('#fff6e6', a + 1, b + 1, 1, 1); }
  paint('#f4ead2', 92, 24, 32, 40);
  if (portrait) etch(s, portrait, 92, 24, 32, 40); else if (sign) { s.imageSmoothingQuality = 'high'; s.drawImage(sign, 93, 29, 30, 30); }
  paint('#120c28', 92, 24, 32, 1); paint('#120c2866', 92, 25, 32, 1); paint('#120c2866', 92, 25, 1, 39);
  paint('#120c28', 101, 70, 14, 4); paint('#ffc23d', 102, 71, 12, 2); paint('#7a4b08', 104, 72, 8, 1);
  paint('#120c28', 99, 15, 18, 3); paint('#c98a14', 100, 15, 16, 2); paint('#ffe7a6', 101, 17, 14, 1);
  // a sword that is not needed tonight, with a ribbon on it
  for (let a = 0; a < 40; a++) { paint('#120c28', 209 + a * .2 | 0, 66 + a, 4, 1); paint(a < 9 ? '#4a4460' : '#e9ecff', 210 + a * .2 | 0, 66 + a, 2, 1); if (a > 8) paint('#a8a0c8', 211 + a * .2 | 0, 66 + a, 1, 1); }
  paint('#120c28', 207, 74, 9, 3); paint('#ffc23d', 208, 75, 7, 1); paint('#c92a45', 209, 79, 6, 3); paint('#f0647c', 208, 78, 2, 2); paint('#f0647c', 214, 78, 2, 2); paint('#c92a45', 213, 82, 1, 4);
  // laptop, waiting
  paint('#120c28', 66, 97, 25, 17); paint('#0b1512', 68, 99, 21, 13); paint('#8c88b0', 62, 114, 33, 3); paint('#c9c4dc', 62, 114, 33, 1);
  paint('#46d17f', 70, 101, 2, 1); paint('#2c8a55', 73, 101, 9, 1); paint('#2c8a55', 70, 103, 13, 1); paint('#2c8a55', 70, 105, 7, 1); paint('#46d17f', 70, 108, 2, 1);

  const TREE = [[236, 32], [231, 41], [241, 46], [228, 54], [237, 58], [246, 60], [224, 68], [234, 71], [245, 74], [221, 82], [231, 85], [241, 84], [251, 86]];
  const flakes = Array.from({ length: 26 }, () => [Math.random() * 38, Math.random() * 40, 6 + Math.random() * 9]);
  let last = 0, clock = 0, light = .5;
  function draw(dt) {
    clock += dt;
    live.imageSmoothingEnabled = false;
    x.drawImage(set, 0, 0);
    // night outside
    for (let j = 0; j < 40; j++) box(`rgb(${22 + j * 1.6 | 0} ${18 + j | 0} ${58 + j * 2 | 0})`, 38, 21 + j, 38, 1);
    box('#f6ecd2', 65, 25, 4, 6); box('#f6ecd2', 64, 26, 6, 4); box('#8d80c0', 38, 53, 38, 8); box('#a79bd6', 44, 51, 14, 2);
    for (const f of flakes) { f[1] = (f[1] + f[2] * dt) % 40; box('#fff', 38 + (f[0] + Math.sin(clock + f[2]) + 38) % 38, 21 + f[1], 1, 1); }
    box('#e4e6ff', 38, 60, 38, 3); box('#6b4a5c', 56, 21, 2, 42); box('#6b4a5c', 38, 40, 38, 2);
    glow('#cfe9ff', 70, 54, 13, .45 + Math.sin(clock * 1.2) * .12);
    box('#1d6340', 70, 56, 1, 6); box('#36a05a', 68, 59, 2, 1); box('#36a05a', 71, 58, 2, 1); box('#fff', 69, 52, 3, 4); box('#fff', 67, 53, 7, 2); box('#cfe9ff', 68, 51, 1, 1); box('#cfe9ff', 72, 51, 1, 1); box('#ffe7a6', 70, 53, 1, 1);
    box('#120c28', 66, 61, 9, 6); box('#8a5150', 67, 62, 7, 4); box('#b06a62', 67, 62, 7, 1);
    glow('#ffd98a', 108, 34, 34, .34);
    // television
    box('#0a0818', 138, 33, 54, 43);
    if (screen) { x.imageSmoothingEnabled = true; x.drawImage(screen, 140, 34, 50, 41); x.imageSmoothingEnabled = false; }
    else { box('#0f7a50', 140, 34, 50, 41); box('#f3f6ec', 146, 45, 38, 1); box('#f3f6ec', 146, 62, 38, 1); x.font = '10px Exit97'; x.fillStyle = '#f3f6ec'; x.fillText('EXIT', 154, 53); x.fillText('97', 160, 61); }
    x.globalAlpha = .16; for (let j = 34; j < 75; j += 2) box('#000', 140, j, 50, 1);
    x.globalAlpha = .1; box('#fff', 140, 34 + (clock * 9) % 41, 50, 3); x.globalAlpha = 1;
    light += ((still.matches ? .5 : .35 + Math.random() * .4) - light) * .25;
    glow('#8fc4ee', 165, 62, 92, .2 + light * .22);
    // lights
    for (let a = 0; a < W; a++) { const k = (a % 48) / 24 - 1; box('#123c33', a, 9 - k * k * 6, 1, 1); }
    for (let i = 0; i * 12 + 6 < W; i++) {
      const a = i * 12 + 6, k = (a % 48) / 24 - 1, y = 10 - k * k * 6 | 0, on = still.matches || (i + (clock / .9 | 0)) % 3;
      x.globalAlpha = on ? 1 : .35; box(BULBS[i % 4], a, y, 2, 3); x.globalAlpha = 1; if (on) { box('#fff', a, y, 1, 1); glow(BULBS[i % 4], a + 1, y + 1, 9, .25); }
    }
    TREE.forEach(([a, b], i) => { const on = still.matches || (i + (clock / 1.3 | 0)) % 4; x.globalAlpha = on ? 1 : .3; box(BULBS[i % 4], a, b, 2, 2); x.globalAlpha = 1; if (on) glow(BULBS[i % 4], a + 1, b + 1, 7, .3); });
    const star = 236; box('#ffc23d', star - 3, 21, 7, 2); box('#ffc23d', star - 1, 18, 3, 8); box('#ffe7a6', star, 20, 1, 3);
    // someone, breathing: everything above the blanket rises one pixel
    const breath = !still.matches && Math.sin(clock * 1.5) > .3 ? 1 : 0;
    SOMEONE.forEach((r, j) => { const up = j < 34 ? breath : 0; for (let i = 0; i < r.length; i++) if (INK[r[i]]) box(INK[r[i]], 106 + i, 80 + j - up, 1, j === 33 ? 1 + breath : 1); });
    // the light of the screen on the hair and the shoulder
    x.globalAlpha = .25 + light * .6;
    SOMEONE.forEach((r, j) => { const up = j < 34 ? breath : 0; for (const k of ['l', 'k']) { const i = r.lastIndexOf(k); if (i > 0 && (k === 'l' || (j > 17 && j < 36))) box('#a9dcff', 106 + i, 80 + j - up, 1, 1); } });
    x.globalAlpha = 1;
    // cable, cup, cursor
    for (let a = 0; a < 42; a++) box('#120c28', 143 + a, 116 - Math.sin(a / 42 * 1.6) * 14 + Math.sin(a / 5), 1, 1);
    x.drawImage(sprite('cocoa'), 158, 110);
    // it blinks now and then, and says nothing
    const blink = !still.matches && clock % 4.3 < .15;
    PRESENT.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (PRESENT_INK[r[i]]) box(blink && r[i] === 'y' ? '#1c1836' : PRESENT_INK[r[i]], 224 + i, 93 + j, 1, 1); });
    if (clock % 1.1 < .6 || still.matches) box('#46d17f', 73, 107, 2, 3);
  }
  const frame = (now) => {
    if (!c.isConnected && last) return; // the window was closed
    requestAnimationFrame(frame);
    if (now - last < 60) return;
    draw(last && !still.matches ? Math.min(.1, (now - last) / 1000) : 0.001); last = now;
  };
  requestAnimationFrame(frame);
  return c;
}
