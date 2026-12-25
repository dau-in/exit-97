// The pad for phones. The face buttons are the four colours of the Super Famicom,
// which happen to be the colours of the lights.
import { el } from './ui.js';

const DIRS = ['right', 'down', 'left', 'up'];
export function createPad({ hold, menu }) {
  const button = (id, text, label = id) => el('div', { className: `key ${id}`, role: 'img', ariaLabel: label }, el('span', {}, text));
  const keys = { l: button('l', 'L'), r: button('r', 'R'), select: button('select', 'Select'), start: button('start', 'Start'), rewind: button('rewind', 'Rewind'), menu: button('menu', 'Menu') };
  const face = Object.fromEntries(['x', 'y', 'a', 'b'].map((k) => [k, button(k, k)]));
  const cross = el('div', { className: 'cross', role: 'img', ariaLabel: 'D-pad' }, ...[...DIRS, 'hub'].map((d) => el('i', { className: d })));
  const diamond = el('div', { className: 'diamond' }, ...Object.values(face));
  const pad = el('div', { id: 'pad' }, keys.l, keys.r, cross, diamond, el('div', { className: 'mid' }, keys.rewind, keys.select, keys.start, keys.menu));
  document.body.append(pad);

  let held = new Set();
  const zones = new Map(); // finger -> where it landed; it stays there while it slides
  const middle = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; };

  function read(touch, zone, into) {
    const { clientX: x, clientY: y } = touch;
    if (zone === 'cross') {
      const [cx, cy, r] = middle(cross), dx = x - cx, dy = y - cy;
      if (Math.hypot(dx, dy) < r * .2) return;
      const turn = Math.atan2(dy, dx) / (Math.PI / 4), eighth = (Math.round(turn) + 8) % 8;
      // straight directions get a wider slice than diagonals: running must not duck
      const straight = Math.round(turn / 2) * 2;
      const at = Math.abs(turn - straight) < .68 ? (straight + 8) % 8 : eighth;
      if (at % 2 === 0) into.add(DIRS[at / 2]);
      else { into.add(DIRS[(at - 1) / 2]); into.add(DIRS[((at + 1) / 2) % 4]); }
    } else if (zone === 'face') {
      // a thumb lying between two buttons holds both, as on the real pad: Y to run, B to jump
      const near = Object.entries(face).map(([k, n]) => { const [cx, cy, r] = middle(n); return [k, Math.hypot(x - cx, y - cy) / r]; }).sort((a, b) => a[1] - b[1]);
      if (near[0][1] < 2.2) into.add(near[0][0]);
      if (near[1][1] < 1.55) into.add(near[1][0]);
    } else into.add(zone);
  }
  function update(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (e.type === 'touchstart') {
        const n = document.elementFromPoint(t.clientX, t.clientY);
        const zone = n?.closest('.cross') ? 'cross' : n?.closest('.diamond') ? 'face' : Object.keys(keys).find((k) => keys[k].contains(n));
        if (zone === 'menu') return menu();
        if (zone) zones.set(t.identifier, zone);
      } else if (e.type !== 'touchmove') zones.delete(t.identifier);
    }
    const now = new Set();
    for (const t of e.touches) if (zones.has(t.identifier)) read(t, zones.get(t.identifier), now);
    apply(now);
  }
  function apply(now) {
    let fresh = false;
    for (const k of held) if (!now.has(k)) hold(k, false);
    for (const k of now) if (!held.has(k)) { hold(k, true); fresh = true; }
    held = now;
    if (fresh) navigator.vibrate?.(8);
    for (const [k, n] of Object.entries({ ...keys, ...face })) n.classList.toggle('on', now.has(k));
    cross.dataset.on = DIRS.filter((d) => now.has(d)).join(' ');
  }
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) pad.addEventListener(t, update, { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  return { release: () => { zones.clear(); apply(new Set()); } };
}
