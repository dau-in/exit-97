import { sfx } from './sound.js';

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter((x) => x != null && x !== false));
  return n;
}

let timer;
export function say(text, ms = 4000) {
  const m = document.getElementById('msg');
  m.textContent = text;
  clearTimeout(timer);
  if (ms) timer = setTimeout(() => { m.textContent = ''; }, ms);
}

/* ---- Drop lists, shared by the menu bar and the pickers ---- */
let dropped = null, hovered = 0;
export const dropOpen = () => !!dropped;
export function closeDrop(refocus) {
  if (!dropped) return;
  const { owner, list } = dropped; dropped = null;
  list.remove(); owner.setAttribute('aria-expanded', 'false');
  if (refocus) owner.focus();
}
// items: 'line' or { text, run, hint, off, on }
function openDrop(owner, items) {
  closeDrop();
  const list = el('div', { className: 'drop' }, ...items.map((it) => it === '-' ? el('hr') : el('button', {
    disabled: !!it.off, className: it.on ? 'on' : '', onclick: () => { closeDrop(); it.run(); },
  }, el('span', {}, it.text), it.hint && el('span', {}, it.hint))));
  document.getElementById('gui').append(list);
  const r = owner.getBoundingClientRect();
  list.style.minWidth = `${r.width}px`;
  list.style.left = `${Math.max(0, Math.min(r.left, innerWidth - list.offsetWidth))}px`;
  list.style.top = `${r.bottom + list.offsetHeight > innerHeight ? Math.max(0, r.top - list.offsetHeight) : r.bottom}px`;
  owner.setAttribute('aria-expanded', 'true');
  dropped = { owner, list };
}
const dropButton = (props, items, ...kids) => {
  const b = el('button', { ...props, onclick: () => {
    if (dropped?.owner !== b) openDrop(b, items());
    else if (performance.now() - hovered > 500) closeDrop(); // a click that lands right after hovering means open
  } }, ...kids);
  b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'true');
  return b;
};
addEventListener('pointerdown', (e) => { if (dropped && !dropped.list.contains(e.target) && !dropped.owner.contains(e.target)) closeDrop(); });
addEventListener('keydown', (e) => {
  if (!dropped || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  const all = [...dropped.list.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
  if (all.length) all[(i < 0 ? (e.key === 'ArrowDown' ? 0 : all.length - 1) : i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
}, true);

export function picker(label, value, options, onpick) {
  const text = el('span', {}, options.find((o) => o[0] === value)?.[1]);
  const b = dropButton({ className: 'bevel picker', ariaLabel: label }, () => options.map(([v, t]) => ({
    text: t, on: v === value, run: () => { value = v; text.textContent = t; b.focus(); onpick(v); },
  })), text);
  return b;
}

export function menus(defs) {
  const bar = document.getElementById('bar');
  for (const [label, name, items] of defs) {
    const b = dropButton({ className: 'bevel', ariaLabel: name }, items, label);
    b.addEventListener('pointerenter', () => { if (dropped && dropped.owner !== b && bar.contains(dropped.owner)) { hovered = performance.now(); openDrop(b, items()); } });
    bar.append(b);
  }
}

// The nearest of a list in a direction: straight ahead counts more than close by.
export function toward(from, list, dir) {
  const at = (n) => { const r = n.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const [l, t, r, b] = at(from), flat = dir === 'left' || dir === 'right';
  let best = null, least = Infinity;
  for (const n of list) {
    const [L, T, R, B] = at(n);
    const ahead = { left: l - R, right: L - r, up: t - B, down: T - b }[dir];
    if (n === from || ahead < -4 || R === L) continue;
    const aside = flat ? Math.max(0, T - b, t - B) : Math.max(0, L - r, l - R), off = flat ? Math.abs(T + B - t - b) : Math.abs(L + R - l - r);
    const far = Math.max(0, ahead) + aside * 4 + off * .2;
    if (far < least) { least = far; best = n; }
  }
  return best;
}

/* ---- Windows ---- */
let scene, z = 1, ornament = () => null;
export const useScene = (s, o) => { scene = s; ornament = o; };
const desk = () => document.getElementById('desk');
const barHeight = () => document.getElementById('bar').offsetHeight;
const front = (w) => {
  for (const o of desk().children) o.classList.toggle('top', o === w);
  w.style.zIndex = ++z;
};
export function closeWin(id) {
  const w = document.getElementById(id);
  if (!w) return;
  scene.forget(w); w.remove(); sfx('close');
  const rest = [...desk().children].sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
  if (rest) front(rest);
}
const place = (w, x, y) => {
  w.style.left = `${Math.max(0, Math.min(x, innerWidth - w.offsetWidth))}px`;
  w.style.top = `${Math.max(barHeight(), Math.min(y, innerHeight - w.firstChild.offsetHeight))}px`;
};
const home = (w) => place(w, (innerWidth - w.offsetWidth) / 2, w.id === 'load' ? parseFloat(getComputedStyle(w).scrollMarginTop) : (innerHeight - w.offsetHeight) / 2);

// Opening a window that is already there only replaces what is inside it.
export function win(id, title, ...kids) {
  let w = document.getElementById(id);
  if (w) { w.querySelector('.body').replaceChildren(...kids.filter(Boolean)); front(w); return w; }
  const bar = el('div', { className: 'title' }, ornament(id), el('span', { className: 'grow' }, title), el('button', { className: 'bevel', ariaLabel: 'Close', onclick: () => closeWin(id) }, 'X'));
  w = el('section', { id, className: 'win', ariaLabel: title, onpointerdown: () => front(w) }, bar, el('div', { className: 'body' }, ...kids));
  desk().append(w);
  home(w); front(w); scene.settle(w); sfx('open');
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const sx = e.clientX, sy = e.clientY, dx = sx - w.offsetLeft, dy = sy - w.offsetTop;
    let moved = false;
    bar.setPointerCapture(e.pointerId);
    const move = (m) => {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
      if (!moved) { moved = true; w.dataset.moved = ''; scene.shake(w); sfx('snow'); }
      place(w, m.clientX - dx, m.clientY - dy);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), { once: true });
  });
  return w;
}
addEventListener('resize', () => {
  closeDrop();
  for (const w of desk().children) if ('moved' in w.dataset) place(w, w.offsetLeft, w.offsetTop); else home(w);
});
