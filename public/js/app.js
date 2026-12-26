import { unzipSync } from '../vendor/fflate.js';
import { applyBps, normalizeRom, crc32 } from './bps.js';
import * as db from './db.js';
import { el, say, win, closeWin, menus, picker, closeDrop, dropOpen, useScene, toward } from './ui.js';
import { createScene } from './scene.js';
import { currentTheme } from './themes.js';
import { sprite } from './sprites.js';
import { Player, DEFAULT_KEYS, raKey, loadCore } from './player.js';
import { Tube, FILTERS } from './tube.js';
import { credits } from './credits.js';
import { setMusic, setSounds, sfx, chime, nowPlaying } from './sound.js';
import { createPad } from './touch.js';
import { watchPads, describe, inputName, isInput, PAD_KEYS } from './pads.js';
import * as book from './logbook.js';
import * as backup from './backup.js';

const $ = (id) => document.getElementById(id);
const theme = currentTheme();
document.documentElement.dataset.theme = theme.id;
const cfg = { snow: true, filter: 'sharp', curved: false, whole: false, aspect: '8:7', volume: 100, music: true, sounds: true, keys: { ...DEFAULT_KEYS }, pads: {} };
const KEEP = 30; // played hacks whose patch stays stored, ready to run offline
let rom = null, recent = [], game = null, tube = null, slot = 0, log = {}, pending = null, launching = false;

/* ---------- Menu and game ---------- */
const isOpen = () => document.body.classList.contains('gui-open');
function gui(open) {
  document.body.classList.toggle('gui-open', open);
  document.body.classList.remove('moving');
  if (open) { pad.release(); held.clear(); }
  if (!game) return;
  if (open) game.pause();
  else { closeDrop(); document.activeElement?.blur(); game.resume(); }
}
function pause() { gui(true); pauseWindow(); }
function resume() { for (const id of ['pause', 'slots', 'load']) closeWin(id); gui(false); }

// Going back in time, whether it was asked for with the keyboard, a gamepad or a finger.
const held = new Set();
const goingBack = () => held.size > 0 || pads.held().has('rewind');
const pad = createPad({ menu: pause, hold: (button, down) => { game?.hold(button, down); if (button === 'rewind') held[down ? 'add' : 'delete']('touch'); } });
const touching = (on) => { if (document.body.classList.contains('touch') !== on) { document.body.classList.toggle('touch', on); fit(); } };
addEventListener('touchstart', () => touching(true), { capture: true, passive: true });

/* ---------- Gamepads ---------- */
const pads = watchPads({
  saved: (id) => Object.hasOwn(cfg.pads, id) ? cfg.pads[id] : {},
  playing: () => !!game, open: isOpen, menu: pause, nav,
  changed(how, about) {
    if (how === 'in') { touching(false); say(about.known ? `Gamepad ready: ${about.name} (${about.mode}).` : `${about.name}: check its buttons in Config, Controls.`, 6000); }
    if (how === 'out') { say(`${about.name} disconnected.`, 6000); if (about.mine && game && !isOpen()) pause(); }
    paintPad(); if ($('keys')) keysWindow();
  },
});
function paintPad() {
  const b = $('padstate'), p = pads.current(), about = p && describe(p);
  b.classList.toggle('none', !p);
  b.lastChild.textContent = p ? `${about.mode} gamepad` : 'No gamepad';
  b.title = p ? about.name : 'Press any button on your gamepad';
}
// The menus, from the couch. In Controls the buttons only light up, unless that is how you got there.
function nav(to) {
  const top = document.querySelector('.drop') ?? document.querySelector('.win.top'), away = !document.body.classList.contains('padded');
  if (away && (top?.id === 'keys' || $('splash'))) return;
  document.body.classList.add('padded');
  const at = document.activeElement, inside = top?.contains(at);
  if (to === 'menu') { if (game) resume(); return; }
  if (to === 'back') {
    if (dropOpen()) closeDrop(true); else if (game && (!top || top.id === 'pause')) resume(); else if (top && top.id !== 'load') closeWin(top.id);
    return;
  }
  if (to === 'ok') {
    if (at === document.body) return nav('down');
    if (at.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))) at.click();
    return;
  }
  const spots = [...(top?.classList.contains('drop') ? [top] : [$('bar'), top])].flatMap((n) => n ? [...n.querySelectorAll('button:not(:disabled), a, input')] : []).filter((n) => n.offsetParent);
  const next = inside || $('bar').contains(at) ? toward(at, spots, to) : (top?.querySelector('.card[aria-selected=true]') ?? top?.querySelector('.body button:not(:disabled)') ?? top?.querySelector('button:not(:disabled)'));
  next?.focus(); next?.scrollIntoView({ block: 'nearest' });
}
for (const t of ['pointermove', 'pointerdown']) addEventListener(t, (e) => { if (e.isTrusted) document.body.classList.remove('padded'); }, { passive: true });

/* ---------- The strip over the game ---------- */
// It shows up when the mouse moves and leaves with it. It never takes the focus, or Enter would press it.
const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
const strip = el('nav', { id: 'strip', ariaLabel: 'Game', onpointerdown: (e) => e.preventDefault() },
  ...[['Menu', () => pause()], ['Save state', () => saveState()], ['Load state', () => loadState()], ['Fullscreen', fullscreen]].map(([t, run]) => el('button', { className: 'bevel', tabIndex: -1, onclick: run }, t)),
  el('span', { className: 'grow' }), el('button', { className: 'bevel', tabIndex: -1, onclick: () => quit() }, 'Quit'));
document.body.append(strip);
let idle;
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !game || isOpen()) return;
  document.body.classList.add('moving'); clearTimeout(idle);
  idle = setTimeout(() => { if (!strip.matches(':hover')) document.body.classList.remove('moving'); }, 2200);
}, { passive: true });

// Carols are for the menu and for the season. A hack brings its own music, and so do the credits.
const mood = () => { setMusic(cfg.music && theme.inSeason && !game && !$('credits')); setSounds(cfg.sounds); };
addEventListener('click', (e) => { if (e.target.closest?.('button')) sfx('press'); }, true);

function fit() {
  if (!game) return;
  const r = cfg.aspect === '4:3' ? 4 / 3 : 256 / 224, dpr = devicePixelRatio;
  const tall = document.body.classList.contains('touch') && innerHeight > innerWidth; // a phone held upright: the pad goes below
  document.body.classList.toggle('tall', tall);
  let h = Math.floor(Math.min(innerHeight - (tall ? 310 : 0), innerWidth / r) * dpr);
  if (cfg.whole && h >= 224) h -= h % 224; // every line gets the same number of pixels
  const w = Math.round(h * r);
  for (const c of $('stage').children) { c.style.width = `${w / dpr}px`; c.style.height = `${h / dpr}px`; }
  tube?.resize(w, h); tube?.set(cfg.filter, cfg.curved);
}
addEventListener('resize', fit);
const saveCfg = () => db.set('cfg', cfg).catch(console.error);

async function play(patch, hack) {
  if (launching) return;
  if (!rom) { pending = [patch, hack]; say(''); romWindow(); return; }
  launching = true;
  try {
    say('Patching...', 0);
    const out = applyBps(patch, rom);
    if (game) { const g = game; game = null; await g.quit(); tube?.destroy(); tube = null; }
    say('Starting...', 0);
    // Keyed by hack id, so a save outlives an update of the hack. Local patches use their CRC.
    const key = hack.id ? `${hack.id}${hack.part ? `:${hack.part}` : ''}` : `crc:${crc32(patch)}`;
    game = await Player.launch({ rom: out, key, name: hack.name, keys: { ...cfg.keys }, volume: cfg.volume });
    const others = recent.filter((r) => r.key !== key);
    recent = [{ key, hack }, ...others.slice(0, KEEP - 1)]; // before anything waits: the logbook writes on whoever is first
    pads.announce(); mood(); sfx('start');
    try { tube = new Tube($('stage').firstChild); tube.isBack = goingBack; $('stage').append(tube.canvas); } catch (e) { console.error(e); tube = null; }
    fit();
    for (const id of ['rom', 'parts']) closeWin(id);
    resume();
    document.title = `${hack.name} - Exit 97`;
    say(document.body.classList.contains('touch') ? hack.name : `${hack.name}. Esc or the mouse for the menu.`);
    await db.set(`patch:${key}`, patch);
    await db.set('recent', recent);
    writeDown(0);
    for (const r of others.slice(KEEP - 1)) await db.del(`patch:${r.key}`); // saves are kept
  } catch (e) {
    console.error(e);
    say(`Error: ${e.message}`, 8000); sfx('wrong'); mood();
    if (!game && !$('load')) loadWindow();
    gui(true);
  } finally { launching = false; }
}

async function quit() {
  if (!game) return;
  const g = game; game = null;
  await g.quit();
  tube?.destroy(); tube = null;
  $('stage').replaceChildren();
  document.title = 'Exit 97';
  for (const id of ['pause', 'slots']) closeWin(id);
  gui(true); mood(); loadWindow();
  keepCopy(true);
}

async function replay({ key, hack }) {
  const patch = await db.get(`patch:${key}`);
  if (patch) return play(patch, hack);
  if (hack.id) return download(hack);
  say('That patch is no longer stored.');
}

async function openZip(data, hack) {
  const files = unzipSync(data, { filter: (f) => /\.bps$/i.test(f.name) && !/__MACOSX/.test(f.name) && f.originalSize < 32 << 20 });
  const names = Object.keys(files);
  if (!names.length) throw new Error('There is no BPS patch in that zip');
  if (names.length === 1) return play(files[names[0]], hack);
  say('');
  const base = (n) => n.split('/').pop().replace(/\.bps$/i, '');
  win('parts', 'Pick a version', el('div', { className: 'stack' }, ...names.map((n) => el('button', {
    onclick: () => { closeWin('parts'); play(files[n], { ...hack, part: n, name: base(n) }); },
  }, base(n)))));
}

async function download(hack) {
  if (launching) return;
  try {
    say(`Downloading ${hack.name}...`, 0);
    const res = await fetch(`/api/download?${new URLSearchParams({ id: hack.id, file: hack.file })}`);
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Error ${res.status}`);
    await openZip(new Uint8Array(await res.arrayBuffer()), hack);
  } catch (e) { console.error(e); say(`Error: ${e.message}`, 8000); }
}

/* ---------- Local files ---------- */
async function openFile(file) {
  if (!file) return;
  try {
    let data = new Uint8Array(await file.arrayBuffer()), name = file.name;
    const title = name.replace(/\.[^.]+$/, '');
    if (/\.zip$/i.test(name)) {
      const z = unzipSync(data, { filter: (f) => (/\.(sfc|smc|bps)$/i.test(f.name) || f.name === backup.INDEX) && f.originalSize < 32 << 20 });
      if (z[backup.INDEX]) return await restoreWindow(data);
      const inner = Object.keys(z).find((n) => /\.(sfc|smc)$/i.test(n));
      if (!inner) return await openZip(data, { name: title });
      data = z[inner]; name = inner;
    }
    if (/\.bps$/i.test(name)) return await play(data, { name: title });
    const r = normalizeRom(data);
    if (!r.ok) return romWindow(`That is not the right ROM (CRC ${r.crc.toString(16).padStart(8, '0')}). It has to be the USA version, unmodified.`);
    rom = r.rom;
    await db.set('rom', rom);
    navigator.storage?.persist?.();
    say('ROM ready.');
    closeWin('rom'); paintRom();
    if (pending) { const p = pending; pending = null; await play(...p); }
  } catch (e) { console.error(e); say(`Error: ${e.message}`, 8000); }
}
function pickFile(accept) {
  const i = $('pick'); i.accept = accept; i.value = '';
  i.onchange = () => openFile(i.files[0]);
  i.click();
}
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('drag'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('drag'); openFile(e.dataTransfer.files[0]); });

/* ---------- Windows ---------- */
function romWindow(error) {
  gui(true);
  win('rom', 'Original ROM',
    error && el('p', { className: 'hot' }, error),
    el('p', {}, rom ? 'Super Mario World (USA) is ready.' : 'Hacks are patches, so they need your own copy of Super Mario World (USA) to run. You only do this once.'),
    el('p', { className: 'dim' }, 'It stays in this browser. It is never uploaded.'),
    el('div', { className: 'row' },
      el('button', { className: 'bevel go', onclick: () => pickFile('.sfc,.smc,.zip') }, rom ? 'Change' : 'Choose file'),
      el('span', { className: 'dim' }, rom ? '' : 'SFC, SMC or ZIP'),
      rom && el('button', { className: 'bevel', onclick: async () => { await db.del('rom'); rom = null; paintRom(); romWindow(); } }, 'Forget it')));
}
function paintRom() {
  const b = $('romstate');
  if (b) { b.textContent = rom ? 'ROM ready' : 'Set your ROM'; b.classList.toggle('unset', !rom); }
}

const TABS = [['', 'All hacks'], ['hof', 'Hall of fame'], ['played', 'Played']];
if (theme.inSeason) TABS.unshift(theme.preset);
const linked = /^\d{1,9}$/.exec(new URLSearchParams(location.search).get('hack') ?? '')?.[0];
const NO_FILTERS = { type: '', difficulty: '', tag: '', length: '', finished: '' };
const find = { id: linked ?? '', preset: TABS[0][0], q: '', order: 'best', page: 1, ...NO_FILTERS };
let refresh = () => {}, chosen = null, request = 0, typing;

const uid = (h) => h ? h.key ?? String(h.id) : '';
// Played hacks come from this browser, with a picture of where you left them.
let shots = [];
async function playedHacks() {
  const found = recent.filter((r) => r.hack.name.toLowerCase().includes(find.q.toLowerCase()));
  const pics = await Promise.all(found.map((r) => db.get(`shot:${r.key}`)));
  shots.forEach((u) => URL.revokeObjectURL(u));
  shots = [];
  const hacks = found.map(({ key, hack }, i) => {
    const mine = pics[i] && URL.createObjectURL(new Blob([pics[i]], { type: 'image/png' }));
    if (mine) shots.push(mine);
    const images = [mine, ...(navigator.onLine ? hack.images ?? [] : [])].filter(Boolean);
    return { authors: [], type: '', difficulty: '', length: '', description: '', ...hack, images, key };
  });
  return { total: hacks.length, page: 1, pages: 1, hacks };
}

const LEVELS = ['Newcomer', 'Casual', 'Intermediate', 'Advanced', 'Expert', 'Master', 'Grandmaster'];
function filtersWindow() {
  const set = (change) => { Object.assign(find, change); filtersWindow(); refresh(); };
  const one = (k, options) => el('div', { className: 'row' }, ...options.map(([v, t]) => el('button', { className: 'bevel', ariaPressed: String(find[k] === v), onclick: () => set({ [k]: find[k] === v ? '' : v }) }, t)));
  win('filters', 'Filters',
    el('p', { className: 'dim' }, 'Difficulty, as many as you like'),
    el('div', { className: 'row' }, ...LEVELS.map((t, i) => { const n = String(i + 1), on = find.difficulty.includes(n); return el('button', { className: 'bevel', ariaPressed: String(on), onclick: () => set({ difficulty: on ? find.difficulty.replace(n, '') : [...find.difficulty, n].sort().join('') }) }, t); })),
    el('p', { className: 'dim' }, 'Type'),
    one('type', [['standard', 'Standard'], ['kaizo', 'Kaizo'], ['puzzle', 'Puzzle'], ['tool_assisted', 'Tool-assisted']]),
    el('p', { className: 'dim' }, 'Style'),
    one('tag', [['traditional', 'Traditional'], ['vanilla', 'Vanilla'], ['exploration', 'Exploration'], ['gimmick', 'Gimmick'], ['variety', 'Variety']]),
    el('p', { className: 'dim' }, 'Length'),
    one('length', [['short', 'Up to 10 exits'], ['medium', '11 to 40'], ['long', 'More than 40']]),
    el('button', { className: 'check', role: 'checkbox', ariaChecked: String(!!find.finished), onclick: () => set({ finished: find.finished ? '' : '1' }) }, 'Finished hacks only, no demos'),
    el('div', { className: 'row' }, el('button', { className: 'bevel', onclick: () => set(NO_FILTERS) }, 'Clear')));
}

async function copyLink(h) {
  const url = `${location.origin}/?hack=${h.id}`;
  try { await navigator.clipboard.writeText(url); say('Link copied.'); } catch { say(url, 12000); }
}

const exits = (h) => (h.length ?? '').replace(/^1 exit\(s\)/, '1 exit').replace('(s)', 's');
const plural = (n, one) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
// Five stars, filled up to the rating. Played hacks may come from before votes were kept, or from a file.
const stars = (h) => {
  const n = el('i', { className: 'stars', role: 'img', ariaLabel: `${Number(h.rating).toFixed(1)} out of 5` });
  n.style.setProperty('--rate', Math.max(0, Math.min(5, Number(h.rating) || 0)));
  return n;
};
const shelfOf = (h) => !(h.votes >= 3) ? 'New, or with few votes' : h.score >= 4.35 ? 'The favourites' : h.score >= 4 ? 'Also good' : 'Not for everyone';
function loadWindow() {
  const shelf = el('div', { className: 'shelf', role: 'listbox', ariaLabel: 'Hacks' });
  const info = el('div', { className: 'info' });
  const count = el('span', { className: 'dim grow' });
  const turn = (d) => { find.page += d; load(); };
  const prev = el('button', { className: 'bevel', onclick: () => turn(-1) }, 'Prev');
  const next = el('button', { className: 'bevel', onclick: () => turn(1) }, 'Next');
  const again = (change) => { Object.assign(find, { id: '', page: 1 }, change); load(); };
  refresh = () => { if ($('load')) again({}); };
  const filters = el('button', { className: 'bevel', onclick: filtersWindow }, 'Filters');
  const order = picker('Order', find.order, [['best', 'Best of all time'], ['downloads', 'Most downloaded'], ['date', 'Newest'], ['name', 'By name']], (order) => again({ order }));
  let last = null;
  // A random page of whatever is being looked at, then a random hack on it.
  const surprise = el('button', { className: 'bevel', onclick: async () => {
    if (!last?.hacks.length) return;
    const now = chosen;
    if (last.pages > 1) { find.page = 1 + Math.random() * last.pages | 0; if (!await load()) return; }
    const others = last.hacks.filter((h) => h.id !== now?.id), h = others[Math.random() * others.length | 0];
    if (!h) return;
    show(h); shelf.querySelector('[aria-selected=true]').scrollIntoView({ block: 'center' });
  } }, 'Surprise me');
  const tabs = TABS.map(([preset, t]) => el('button', { className: 'bevel', value: preset, onclick: () => again({ preset }) }, t));

  const show = (h) => {
    chosen = h;
    for (const b of shelf.querySelectorAll('.card')) b.setAttribute('aria-selected', String(b.value === uid(h)));
    if (!h) return info.replaceChildren();
    let i = 0;
    const img = el('img', { className: 'pic', alt: `Screenshot of ${h.name}`, src: h.images[0] ?? '' });
    img.hidden = !h.images.length;
    const n = el('span', { hidden: h.images.length < 2 }, `1/${h.images.length}`);
    const facts = [h.type, h.difficulty, exits(h), h.sa1 && 'SA-1'];
    info.replaceChildren(
      ...(h.images.length ? [el('button', { className: 'shot', ariaLabel: 'Next screenshot', onclick: () => { i = (i + 1) % h.images.length; img.src = h.images[i]; n.textContent = `${i + 1}/${h.images.length}`; } }, img, n)] : []),
      el('div', { className: 'about' },
        el('h2', { className: h.name.length > 14 ? 'long' : '' }, h.name),
        el('p', { className: 'dim' }, h.id ? `By ${h.authors.join(', ') || 'unknown'}, ${new Date(h.date * 1000).getFullYear()}` : 'From a file of yours'),
        (h.rating > 0 || h.votes === 0 || h.downloads > 0) && el('div', { className: 'rate' },
          ...(h.rating > 0 ? [stars(h), el('b', {}, Number(h.rating).toFixed(1))] : []),
          h.votes >= 0 && el('span', {}, h.votes ? plural(h.votes, 'vote') : 'No votes yet'),
          h.downloads > 0 && el('span', {}, plural(h.downloads, 'download'))),
        el('div', { className: 'facts' }, ...facts.filter(Boolean).map((t) => el('span', {}, t))),
        el('p', {}, h.description),
        h.id && el('p', {}, el('a', { href: `https://www.smwcentral.net/?p=section&a=details&id=${h.id}`, target: '_blank', rel: 'noopener' }, 'SMW Central page'))),
      el('div', { className: 'row' },
        el('button', { className: 'bevel go big grow', onclick: () => start(h) }, 'Load'),
        h.id && el('button', { className: 'bevel big', ariaLabel: 'Copy link to this hack', onclick: () => copyLink(h) }, 'Link')));
  };
  const start = (h) => h.key ? replay(recent.find((r) => r.key === h.key)) : download(h);
  const render = (r) => {
    last = r;
    count.textContent = r.of > r.total ? `${r.total} out of ${r.of.toLocaleString('en')} hacks` : `${r.total.toLocaleString('en')} ${r.total === 1 ? 'hack' : 'hacks'}${r.pages > 1 ? `, page ${r.page} of ${r.pages}` : ''}`;
    prev.hidden = next.hidden = r.pages < 2;
    prev.disabled = r.page <= 1; next.disabled = r.page >= r.pages;
    // The best come in groups, unless they would all fall in the same one.
    const grouped = find.order === 'best' && !find.id && find.preset !== 'played' && new Set(r.hacks.map(shelfOf)).size > 1;
    shelf.replaceChildren(...(r.hacks.length ? r.hacks.flatMap((h, i) => {
      const b = el('button', { className: 'card', role: 'option', value: uid(h), onclick: () => show(h), onfocus: () => show(h), ondblclick: () => start(h) },
        el('img', { className: 'pic', loading: 'lazy', alt: '', ...(h.images[0] && { src: h.images[0] }) }), el('span', {}, h.name),
        el('small', {}, ...(h.rating > 0 ? [stars(h), el('em', {}, h.votes ? plural(h.votes, 'vote') : '')] : [h.votes === 0 ? 'No votes yet' : ''])),
        el('small', {}, exits(h), h.downloads > 0 && el('em', { ariaLabel: plural(h.downloads, 'download') }, `↓ ${short.format(h.downloads)}`)));
      return grouped && shelfOf(h) !== shelfOf(r.hacks[i - 1] ?? {}) ? [el('h2', {}, shelfOf(h)), b] : [b];
    }) : [el('p', {}, find.preset === 'played' && !find.q ? 'Hacks you play show up here, and work offline.' : 'Nothing found.')]));
    shelf.scrollTop = 0;
    show(r.hacks.find((h) => uid(h) === uid(chosen)) ?? r.hacks[0]);
  };
  async function load() {
    for (const b of tabs) b.ariaPressed = String(!find.id && b.value === find.preset);
    const local = !find.id && find.preset === 'played', on = Object.keys(NO_FILTERS).filter((k) => find[k]).length;
    filters.textContent = on ? `Filters: ${on}` : 'Filters'; filters.ariaPressed = String(!!on);
    filters.hidden = order.hidden = local; surprise.hidden = !!find.id;
    const mine = ++request;
    shelf.replaceChildren(el('p', {}, 'Asking SMW Central...'));
    prev.disabled = next.disabled = true;
    try {
      if (local) { const r = await playedHacks(); if (mine !== request) return; render(r); return true; }
      const { id, ...rest } = find;
      const res = await fetch(id ? `/api/hack?id=${id}` : `/api/search?${new URLSearchParams(rest)}`);
      const data = await res.json();
      if (mine !== request) return;
      if (!res.ok) throw new Error(data.error);
      render(data);
      return true;
    } catch (e) {
      if (mine !== request) return;
      count.textContent = ''; show(null);
      shelf.replaceChildren(el('p', { className: 'hot' }, navigator.onLine ? e.message : 'You are offline. The hacks under Played still work.'), el('p', {}, el('button', { className: 'bevel', onclick: load }, 'Try again')));
    }
  }
  shelf.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && chosen) { e.preventDefault(); return start(chosen); }
    const cards = [...shelf.querySelectorAll('.card')], i = cards.indexOf(document.activeElement);
    const to = { ArrowRight: () => cards[i + 1], ArrowLeft: () => cards[i - 1], ArrowDown: () => toward(cards[i], cards, 'down'), ArrowUp: () => toward(cards[i], cards, 'up') }[e.key];
    if (to && i >= 0) { e.preventDefault(); to()?.focus(); }
  });

  win('load', 'Load a hack',
    el('div', { className: 'row' }, ...tabs,
      el('input', { type: 'search', placeholder: 'Search by name', ariaLabel: 'Search by name', value: find.q, maxLength: 80,
        oninput: (e) => { const q = e.target.value.trim(); clearTimeout(typing); typing = setTimeout(() => again({ q }), 500); } }), filters),
    el('div', { className: 'browse' }, shelf, info),
    el('div', { className: 'row' }, count, prev, next, surprise, order, el('button', { id: 'romstate', className: 'bevel', onclick: () => romWindow() })));
  paintRom();
  return load();
}

function pauseWindow() {
  const item = (text, hint, run) => el('button', { onclick: run }, el('span', {}, text), el('span', { className: 'dim' }, hint));
  win('pause', 'Paused', el('p', { className: 'hot' }, game.name), el('div', { className: 'stack' },
    item('Resume', 'Esc', resume),
    item('Save state', 'F2', saveState),
    item('Load state', 'F4', async () => { if (await loadState()) resume(); }),
    item('Pick a slot', 'F3', slotsWindow),
    item('Restart', '', () => { game.reset(); resume(); }),
    item('Pick another hack', '', quit)));
}

const check = (label, k) => {
  const b = el('button', { className: 'check', role: 'checkbox', ariaChecked: String(cfg[k]), onclick: () => { cfg[k] = !cfg[k]; b.ariaChecked = String(cfg[k]); saveCfg(); fit(); mood(); } }, label);
  return b;
};
const videoWindow = () => win('video', 'Video',
  el('p', { className: 'dim' }, 'Filter'),
  el('div', { className: 'row' }, ...Object.entries(FILTERS).map(([id, f]) => el('button', { className: 'bevel', ariaPressed: String(cfg.filter === id), onclick: () => { cfg.filter = id; saveCfg(); fit(); videoWindow(); } }, f.name))),
  check('Curved glass, for flat monitors', 'curved'),
  check('Whole-number size, for even scanlines', 'whole'),
  el('div', { className: 'row' }, 'Shape', picker('Shape', cfg.aspect, [['8:7', '8:7, square pixels'], ['4:3', '4:3, like a TV']], (a) => { cfg.aspect = a; saveCfg(); fit(); })),
  check('Snow in the menu', 'snow'));

const soundWindow = () => win('sound', 'Sound',
  el('p', { className: 'dim' }, 'Game volume'),
  el('div', { className: 'row' }, ...[0, 25, 50, 75, 100].map((v) => el('button', { className: 'bevel', ariaPressed: String(cfg.volume === v), onclick: () => { cfg.volume = v; saveCfg(); game?.volume(v); soundWindow(); } }, v ? `${v}%` : 'Off'))),
  check('Menu sounds', 'sounds'),
  check('Carols in the menu', 'music'),
  el('p', { className: 'dim' }, !theme.inSeason ? 'The carols come back in December.' : nowPlaying() ? `Now playing: ${nowPlaying()}` : 'They stop when a hack starts.'));

/* ---------- Logbook ---------- */
function writeDown(seconds) {
  const { key, hack } = recent[0];
  book.tick(log, key, hack, seconds);
  return db.set('log', log).catch(console.error);
}
setInterval(() => { if (game && !isOpen() && !document.hidden) writeDown(10); }, 10000);

let year;
async function logbookWindow() {
  const years = book.years(log), now = String(new Date().getFullYear());
  if (!years.includes(year)) year = years[0] ?? now;
  const { december, rest } = book.yearOf(log, year);
  const date = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const entry = async (e) => {
    const shot = await db.get(`shot:${e.key}`), url = shot && URL.createObjectURL(new Blob([shot], { type: 'image/png' }));
    return el('div', { className: 'entry' },
      url ? el('img', { className: 'pic', src: url, alt: '', onload: () => URL.revokeObjectURL(url) }) : el('div', { className: 'pic' }),
      el('div', { className: 'grow' }, el('p', {}, e.name), e.by && el('p', { className: 'dim' }, `By ${e.by}`),
        el('p', { className: 'dim' }, `${date(e.first)}${e.last === e.first ? '' : ` to ${date(e.last)}`}, ${book.span(e.seconds)}`)),
      el('button', { className: 'bevel', ariaPressed: String(!!e.beaten), onclick: async () => { if (log[e.key].beaten) delete log[e.key].beaten; else log[e.key].beaten = book.day(); await db.set('log', log); logbookWindow(); } }, 'Beaten'));
  };
  const total = (list) => `${list.length} ${list.length === 1 ? 'hack' : 'hacks'}, ${book.span(list.reduce((n, e) => n + e.seconds, 0))}`;
  const part = async (title, list) => list.length ? [el('h2', {}, title, el('span', { className: 'dim' }, total(list))), ...await Promise.all(list.map(entry))] : [];
  win('logbook', 'Logbook',
    years.length > 1 && el('div', { className: 'row' }, ...years.map((y) => el('button', { className: 'bevel', ariaPressed: String(y === year), onclick: () => { year = y; logbookWindow(); } }, y))),
    el('div', { className: 'pages' },
      ...(years.length ? [...await part(`December ${year}`, december), ...await part(december.length ? `The rest of ${year}` : year, rest)]
        : [el('p', {}, 'Nothing written yet. The hacks you play go here by themselves, one December after another.')])),
    el('div', { className: 'row' }, el('span', { className: 'dim grow' }, 'It lives in this browser.'), el('button', { className: 'bevel', onclick: backupWindow }, 'Keep it safe')));
}

/* ---------- Backup ---------- */
const COPY = 'exit97-backup.zip';
const makeBackup = async () => { if (game) await game.saveSram().catch(console.error); return backup.pack(db, { recent, log, cfg }); };
async function downloadBackup() {
  try {
    say('Packing...', 0);
    const url = URL.createObjectURL(new Blob([await makeBackup()], { type: 'application/zip' }));
    el('a', { href: url, download: `exit97-${book.day()}.zip` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say('Backup saved.'); sfx('save');
  } catch (e) { console.error(e); say(`Error: ${e.message}`, 8000); sfx('wrong'); }
}
// A folder that receives a fresh copy after every session. If a cloud drive syncs it, the copy travels too.
async function keepCopy(ask) {
  const folder = await db.get('folder').catch(() => null);
  if (!folder) return;
  try {
    const mode = { mode: 'readwrite' };
    let ok = await folder.handle.queryPermission(mode);
    if (ok === 'prompt' && ask) ok = await folder.handle.requestPermission(mode);
    if (ok !== 'granted') { if (ask) say('The backup folder needs your permission. Open Misc, Backup.', 8000); return; }
    const out = await (await folder.handle.getFileHandle(COPY, { create: true })).createWritable();
    await out.write(await makeBackup()); await out.close();
    await db.set('folder', { ...folder, at: Date.now() });
    if ($('backup')) backupWindow();
  } catch (e) { console.error(e); say('The copy in your backup folder could not be updated.', 8000); }
}
async function chooseFolder() {
  let handle;
  try { handle = await showDirectoryPicker({ id: 'exit97', mode: 'readwrite' }); } catch { return; }
  const use = async () => { await db.set('folder', { handle, at: 0 }); await keepCopy(true); backupWindow(); };
  try {
    const old = await (await handle.getFileHandle(COPY)).getFile();
    return await restoreWindow(new Uint8Array(await old.arrayBuffer()), use);
  } catch (e) { if (e.name !== 'NotFoundError') { console.error(e); return say(`Error: ${e.message}`, 8000); } }
  await use();
}
async function backupWindow() {
  const folder = await db.get('folder');
  const when = (at) => new Date(at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
  win('backup', 'Backup',
    el('p', {}, 'Your saves, states and logbook live in this browser. Clear its data and they are gone, unless there is a copy somewhere else.'),
    el('div', { className: 'row' }, el('button', { className: 'bevel go', onclick: downloadBackup }, 'Save a backup'), el('button', { className: 'bevel', onclick: () => pickFile('.zip') }, 'Restore one')),
    ...(window.showDirectoryPicker ? [
      el('hr'),
      el('p', {}, folder ? `Every time you quit a hack, a copy goes to "${folder.handle.name}".` : 'Or pick a folder once, and get a fresh copy there every time you quit a hack. In a synced folder, like OneDrive, it survives the computer too.'),
      folder && el('p', { className: 'dim' }, folder.at ? `Last copy: ${when(folder.at)}` : 'No copy yet.'),
      el('div', { className: 'row' }, el('button', { className: 'bevel', onclick: chooseFolder }, folder ? 'Change folder' : 'Choose folder'),
        folder && el('button', { className: 'bevel', onclick: () => keepCopy(true) }, 'Copy now'),
        folder && el('button', { className: 'bevel', onclick: async () => { await db.del('folder'); backupWindow(); } }, 'Stop')),
    ] : []),
    el('p', { className: 'dim' }, 'The original ROM is never included.'));
}
const nameOf = (key) => recent.find((r) => r.key === key)?.hack.name ?? log[key]?.name ?? 'A hack';
async function restoreWindow(data, after) {
  if (game) { gui(true); return say('Quit the hack first, then restore.', 6000); }
  const b = backup.unpack(data), lost = await backup.conflicts(db, b);
  const count = (kind, one) => { const n = [...b.values.keys()].filter((k) => k.startsWith(`${kind}:`)).length; return `${n} ${one}${n === 1 ? '' : 's'}`; };
  const names = [...new Set(lost.map((k) => nameOf(k.replace(/^sram:/, '').replace(/^state:(.+):\d$/, '$1'))))];
  win('restore', 'Restore a backup',
    after && el('p', {}, 'That folder already has a backup. Restore it first, because new copies will take its place.'),
    el('p', {}, `From ${new Date(b.at).toLocaleDateString('en', { dateStyle: 'long' })}: ${count('sram', 'save')} and ${count('state', 'state')}.`),
    lost.length ? el('p', { className: 'hot' }, `This replaces newer or different saves you have here: ${names.slice(0, 5).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''}.`) : el('p', { className: 'dim' }, 'Nothing you have here will be replaced.'),
    el('div', { className: 'row' }, el('button', { className: 'bevel go', onclick: async () => {
      try {
        say('Restoring...', 0);
        recent = [...recent, ...b.recent.filter((r) => !recent.some((m) => m.key === r.key))].slice(0, KEEP);
        log = book.merge(log, b.log);
        useSettings(b.cfg);
        await backup.restore(db, b, (key) => recent.some((r) => r.key === key));
        await Promise.all([db.set('recent', recent), db.set('log', log), saveCfg()]);
        closeWin('restore'); mood(); refresh(); sfx('save'); say('Everything is back.');
        await after?.();
      } catch (e) { console.error(e); say(`Error: ${e.message}`, 8000); sfx('wrong'); }
    } }, 'Restore'), el('button', { className: 'bevel', onclick: () => closeWin('restore') }, 'Cancel')));
}
// Settings from storage or from a backup: anything unknown or of the wrong type is left at its default.
function useSettings(c = {}) {
  for (const k of Object.keys(cfg)) if (k !== 'keys' && k !== 'pads' && typeof c[k] === typeof cfg[k]) cfg[k] = c[k];
  if (!Object.hasOwn(FILTERS, cfg.filter)) cfg.filter = 'sharp';
  if (!(cfg.volume >= 0 && cfg.volume <= 100)) cfg.volume = 100;
  for (const b of Object.keys(DEFAULT_KEYS)) if (typeof c.keys?.[b] === 'string' && raKey(c.keys[b])) cfg.keys[b] = c.keys[b];
  for (const [id, keys] of Object.entries(c.pads ?? {})) {
    const good = Object.entries(keys ?? {}).filter(([b, i]) => Object.hasOwn(PAD_KEYS, b) && isInput(i));
    if (good.length) cfg.pads = { ...cfg.pads, [id]: Object.fromEntries(good) };
  }
}

const keyName = (code) => ({ ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ShiftRight: 'Right shift', ShiftLeft: 'Left shift' })[code] ?? code.replace(/^(Key|Digit)/, '');
let capture = null;
function keysWindow() {
  capture = null; pads.capture(null);
  const p = pads.current(), about = p && describe(p), now = p && pads.keysOf(p);
  const ask = (e, text) => { keysWindow(); const n = $('keys').querySelector(`[value="${e.currentTarget.value}"]`); n.textContent = text; n.focus(); return n.value.split(' ')[1]; };
  const forKey = (b) => b in DEFAULT_KEYS ? el('button', { className: 'bevel', value: `key ${b}`, onclick: (e) => { capture = ask(e, 'Press a key'); } }, keyName(cfg.keys[b])) : el('span', { className: 'dim' }, 'Esc');
  const forPad = (b) => p ? el('button', { className: 'bevel', value: `pad ${b}`, onclick: (e) => { const wanted = ask(e, 'Press a button'); pads.capture((q, input) => bindPad(q, wanted, input)); } }, inputName(p, now[b])) : el('span', { className: 'dim' }, '-');
  win('keys', 'Controls',
    el('p', { className: p ? 'hot' : '' }, p ? about.name : 'No gamepad yet. Connect one and press any button on it.'),
    p && el('p', { className: 'dim' }, `${about.mode} mode. ${about.known ? 'Its buttons are known, so it is ready to play.' : 'It does not say which button is which, so set them below.'}`),
    el('div', { className: 'keys' }, ...['', 'Keyboard', 'Gamepad'].map((t) => el('span', { className: 'dim' }, t)),
      ...Object.keys(PAD_KEYS).flatMap((b) => [el('span', { id: `is-${b}` }, b), forKey(b), forPad(b)])),
    el('p', { className: 'dim' }, p ? 'Press the gamepad to see each name light up. Its buttons change at once, the keys from the next hack you load.' : 'Used from the next hack you load.'),
    el('div', { className: 'row' }, el('button', { className: 'bevel', onclick: () => { cfg.keys = { ...DEFAULT_KEYS }; if (p) delete cfg.pads[p.id]; saveCfg(); keysWindow(); } }, 'Back to defaults')));
  lightUp();
}
function bindPad(p, b, input) {
  const keys = { ...pads.keysOf(p) }, other = Object.keys(keys).find((k) => keys[k] === input);
  if (other) keys[other] = keys[b]; // swap instead of binding it twice
  keys[b] = input; cfg.pads = { ...cfg.pads, [p.id]: keys }; saveCfg(); sfx('press'); keysWindow();
}
let lit = 0;
function lightUp() {
  cancelAnimationFrame(lit);
  if (!$('keys')) return pads.capture(null);
  const p = pads.current(), now = p ? pads.pressed(p) : new Set();
  for (const b of Object.keys(PAD_KEYS)) $(`is-${b}`)?.classList.toggle('lit', now.has(b));
  lit = requestAnimationFrame(lightUp);
}

async function slotsWindow() {
  if (!game) return;
  const g = game;
  gui(true);
  const saved = await Promise.all(Array.from({ length: 10 }, (_, i) => db.get(`state:${g.key}:${i}`)));
  if (g !== game) return;
  const s = saved[slot];
  const url = s?.thumb && URL.createObjectURL(new Blob([s.thumb], { type: 'image/png' }));
  win('slots', 'Pick a slot',
    el('div', { className: 'nums' }, ...saved.map((v, i) => el('button', {
      className: v ? 'used' : '', ariaPressed: String(i === slot), ariaLabel: `Slot ${i}${v ? ', in use' : ''}`, onclick: () => { slot = i; slotsWindow(); },
    }, String(i)))),
    el('div', { className: 'shot pic' }, url && el('img', { className: 'pic', src: url, alt: 'Preview', onload: () => URL.revokeObjectURL(url) })),
    el('p', {}, s ? new Date(s.at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : 'Empty'),
    el('div', { className: 'row' },
      el('button', { className: 'bevel', onclick: async () => { await saveState(); slotsWindow(); } }, 'Save here'),
      el('button', { className: 'bevel', disabled: !s, onclick: async () => { if (await loadState()) resume(); } }, 'Load')));
}
async function saveState() {
  if (!game) return;
  try { await game.saveState(slot); say(`State ${slot} saved.`); sfx('save'); } catch (e) { console.error(e); say('The state could not be saved.'); }
}
async function loadState() {
  if (!game) return false;
  try {
    const ok = await game.loadState(slot);
    say(ok ? `State ${slot} loaded.` : `Slot ${slot} is empty.`);
    return ok;
  } catch (e) { console.error(e); say('The state could not be loaded.'); return false; }
}

const hotkeysWindow = () => win('hotkeys', 'Hotkeys', el('div', { className: 'keys' }, ...[
  ['Esc', 'Menu, and back to the game'], ['F2', 'Save state'], ['F3', 'Pick a slot'], ['F4', 'Load state'], [keyName(cfg.keys.rewind), 'Rewind, while you hold it'],
].flat().map((t) => el('span', {}, t))));
async function creditsWindow() {
  closeWin('credits');
  const shot = recent[0] && await db.get(`shot:${recent[0].key}`);
  win('credits', 'Credits', ...await credits({ played: recent.map((r) => r.hack), shot, chime, closed: mood }));
  mood();
}

let install = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; });

const needsGame = (text, run, hint) => ({ text, run, hint, off: !game });
menus([
  ['↓', 'Recent', () => recent.length ? recent.slice(0, 10).map((r) => ({ text: r.hack.name, run: () => replay(r) })) : [{ text: 'Nothing played yet', off: true }]],
  ['Game', 'Game', () => [
    { text: 'Load', run: loadWindow }, { text: 'Open a patch file', run: () => pickFile('.bps,.zip') }, { text: 'Original ROM', run: () => romWindow() }, '-',
    needsGame('Resume', resume, 'Esc'), needsGame('Restart', () => { game.reset(); resume(); }), '-',
    needsGame('Save state', saveState, 'F2'), needsGame('Load state', async () => { if (await loadState()) resume(); }, 'F4'), needsGame('Pick a slot', slotsWindow, 'F3'), '-',
    needsGame('Quit', quit),
  ]],
  ['Config', 'Config', () => [{ text: 'Controls', run: keysWindow }, { text: 'Video', run: videoWindow }, { text: 'Sound', run: soundWindow }, { text: 'Fullscreen', run: fullscreen }]],
  ['Misc', 'Misc', () => [{ text: 'Logbook', run: logbookWindow }, { text: 'Backup', run: backupWindow }, { text: 'Hotkeys', run: hotkeysWindow }, ...(install ? [{ text: 'Install app', run: async () => { const p = install; install = null; p.prompt(); } }] : []), '-', { text: 'Credits', run: creditsWindow }]],
]);

$('bar').append(el('button', { id: 'padstate', ariaLabel: 'Gamepad', onclick: () => keysWindow() }, el('img', { src: sprite('gamepad').toDataURL(), alt: '' }), el('span')));
paintPad();

/* ---------- Keyboard ---------- */
addEventListener('keyup', (e) => { if (e.code === game?.keys.rewind) held.delete('key'); }, true);
addEventListener('keydown', (e) => {
  if (e.isTrusted) { touching(false); document.body.classList.remove('padded'); }
  if (game && !isOpen() && e.code === game.keys.rewind) held.add('key');
  if (pads.waiting() && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return keysWindow(); }
  if (capture && $('keys')) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code !== 'Escape') {
      if (!raKey(e.code)) return say('That key cannot be used.');
      const other = Object.keys(cfg.keys).find((b) => cfg.keys[b] === e.code);
      if (other) cfg.keys[other] = cfg.keys[capture]; // swap instead of binding it twice
      cfg.keys[capture] = e.code; saveCfg();
    }
    return keysWindow();
  }
  const escape = () => { if (dropOpen()) closeDrop(true); else if (game) isOpen() ? resume() : pause(); };
  const action = { Escape: escape, F2: saveState, F3: slotsWindow, F4: loadState }[e.code];
  if (!action || e.altKey || e.ctrlKey || e.metaKey || (!game && e.code !== 'Escape')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!e.repeat) action();
}, true);
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !isOpen()) game.saveSram().catch(console.error); });

/* ---------- Start ---------- */
try {
  const [c, r, list, past] = await Promise.all([db.get('cfg'), db.get('rom'), db.get('recent'), db.get('log')]);
  useSettings(c); rom = r ?? null; recent = list ?? []; log = past ?? {};
} catch (e) { console.error(e); say('This browser will not store data, so saves will be lost.', 9000); }
const scene = createScene({ snowing: () => cfg.snow, inGame: () => !!game });
useScene(scene, (id) => {
  const name = theme.icons?.[id];
  return name && el('img', { className: 'ornament', src: sprite(name).toDataURL(), alt: '' });
});
if (matchMedia('(pointer: coarse)').matches) touching(true);
gui(true); mood();

// The title card covers the first search. Any key or click skips it.
const splash = $('splash');
scene.settle(splash);
if (!navigator.onLine && !linked) find.preset = 'played';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const skip = new Promise((r) => { for (const t of ['keydown', 'pointerdown']) addEventListener(t, r, { once: true }); });
const ready = loadWindow();
$('load').hidden = true;
await Promise.race([skip, Promise.all([wait(1400), Promise.race([ready, wait(5000)])])]);
scene.forget(splash); splash.remove();
if ($('load')) $('load').hidden = false;
dispatchEvent(new Event('resize')); // the window had no size while hidden

navigator.serviceWorker?.register('/sw.js').catch(console.error);
// Installed on a computer, .bps files can be opened straight from the file manager.
window.launchQueue?.setConsumer(async ({ files }) => { if (files?.length) openFile(await files[0].getFile()); });
keepCopy(false); // in case the last session ended by closing the tab
loadCore().catch(() => {}); // head start on the download; if it fails, playing retries it
