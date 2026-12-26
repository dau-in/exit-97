// Gamepads: which one is in use, what its buttons are called and what each of them does.
// The emulator asks the browser for gamepads on every frame. While a hack runs it is handed one
// that is already translated, so a change of buttons works at once and adds no delay.
export const PAD_KEYS = { up: 'b12', down: 'b13', left: 'b14', right: 'b15', a: 'b1', b: 'b0', x: 'b3', y: 'b2', l: 'b4', r: 'b5', start: 'b9', select: 'b8', rewind: 'b6', menu: 'b7' };
const HAT = { up: 'h9:0', right: 'h9:2', down: 'h9:4', left: 'h9:6' }; // where a d-pad ends up when the browser does not know the gamepad
const STICK = { left: 'a0-', right: 'a0+', up: 'a1-', down: 'a1+' };
export const DIRS = ['up', 'down', 'left', 'right'];

// An input is a button (b3), an axis pushed one way (a0-), or a direction of a hat (h9:2, in eighths of a turn).
export const isInput = (s) => typeof s === 'string' && /^(b\d{1,2}|a\d{1,2}[+-]|h\d{1,2}:[0246])$/.test(s);
export function isDown(p, input) {
  const i = parseInt(input.slice(1), 10);
  if (input[0] === 'b') { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .5); }
  const v = p.axes[i] ?? 0;
  if (input[0] === 'a') return input.endsWith('-') ? v < -.5 : v > .5;
  if (v === 0 || Math.abs(v) > 1.05) return false; // at rest a hat reads out of range, or 0 before it is first touched
  const turn = (Math.round((v + 1) * 3.5) - Number(input.split(':')[1]) + 8) % 8;
  return turn <= 1 || turn === 7;
}
const inputsOf = (p) => [...p.buttons.keys()].map((i) => `b${i}`).concat(
  [...p.axes.keys()].flatMap((i) => p.mapping !== 'standard' && i === 9 ? [0, 2, 4, 6].map((d) => `h9:${d}`) : [`a${i}-`, `a${i}+`]));

const defaults = (p) => ({ ...PAD_KEYS, ...(p.mapping !== 'standard' && (p.axes.length > 9 ? HAT : STICK)) });
export const bindings = (p, saved = {}) => ({ ...defaults(p), ...saved });
// The stick is always a second d-pad, unless it was given something else to do.
export function pressed(p, keys) {
  const now = new Set(Object.keys(keys).filter((k) => isDown(p, keys[k]))), taken = Object.values(keys);
  for (const d of DIRS) if (!taken.includes(STICK[d]) && isDown(p, STICK[d])) now.add(d);
  return now;
}

const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Guide'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'PS'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Home'],
};
export function describe(p) {
  const id = p.id, vendor = (/vendor:\s*([\da-f]{4})/i.exec(id) ?? /^([\da-f]{4})-[\da-f]{4}-/i.exec(id))?.[1].toLowerCase();
  const kind = vendor === '054c' || /dualshock|dualsense|playstation/i.test(id) ? 'playstation'
    : vendor === '057e' || /joy-con|switch|^pro controller/i.test(id) ? 'nintendo'
    : vendor === '045e' || /xinput|xbox/i.test(id) ? 'xbox' : '';
  const known = p.mapping === 'standard', name = id.replace(/^[\da-f]{4}-[\da-f]{4}-/i, '').replace(/\s*\((?=[^)]*(standard|vendor|xinput)).*$/i, '').trim().slice(0, 40);
  return { kind, known, name: name || 'Gamepad', mode: /xinput/i.test(id) ? 'XInput' : known ? 'Standard' : 'Generic' };
}
export function inputName(p, input) {
  const i = parseInt(input.slice(1), 10);
  if (input[0] === 'b') return (p.mapping === 'standard' && (NAMES[describe(p).kind] ?? NAMES.xbox)[i]) || `Button ${i + 1}`;
  if (input[0] === 'h') return `D-pad ${{ 0: 'up', 2: 'right', 4: 'down', 6: 'left' }[input.split(':')[1]]}`;
  return ({ 'a0-': 'Stick left', 'a0+': 'Stick right', 'a1-': 'Stick up', 'a1+': 'Stick down' })[input] ?? `Axis ${i + 1} ${input.at(-1)}`;
}

// What the emulator is told to read. RetroArch would guess from the name of the gamepad otherwise.
const WIRES = { b: 0, a: 1, y: 2, x: 3, l: 4, r: 5, rewind: 6, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
export const WIRING = Object.fromEntries(Object.entries(WIRES).map(([k, i]) => [k === 'rewind' ? 'input_rewind_btn' : `input_player1_${k}_btn`, i]));

// host: saved(id), playing(), open(), menu(), nav(action), changed(how, about)
export function watchPads(host) {
  const native = navigator.getGamepads?.bind(navigator);
  if (!native) return { current: () => null, held: () => new Set(), waiting: () => false, announce() {}, capture() {} };
  const all = () => [...native()].filter((p) => p?.connected);
  const keysOf = (p) => bindings(p, host.saved(p.id));
  const known = new Map(); // index -> what was plugged in there
  let index = -1, before = new Set(), quiet = false, wanted = null, again = 0;

  function current() {
    const pads = all();
    const used = pads.find((p) => p.index === index);
    if (used && !pads.some((p) => p !== used && p.buttons.some((b) => b.pressed))) return used;
    const next = pads.find((p) => p !== used && p.buttons.some((b) => b.pressed)) ?? used ?? pads[0] ?? null; // whoever presses, plays
    if ((next?.index ?? -1) !== index) { index = next?.index ?? -1; queueMicrotask(() => host.changed()); }
    return next;
  }
  const held = () => { const p = current(); return p ? pressed(p, keysOf(p)) : new Set(); };

  const OURS = 'Exit 97';
  const ours = (now) => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    for (const k of now) if (k in WIRES) buttons[WIRES[k]] = { pressed: true, touched: true, value: 1 };
    return { id: OURS, index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), axes: [0, 0, 0, 0], buttons };
  };
  navigator.getGamepads = () => host.playing() ? [ours(quiet || host.open() ? new Set() : held()), null, null, null] : native();

  function look(time) {
    requestAnimationFrame(look);
    const p = current();
    if (!p) { before = new Set(); return; }
    if (wanted) {
      const down = new Set(inputsOf(p).filter((i) => isDown(p, i)));
      for (const i of wanted.rest) if (!down.has(i)) wanted.rest.delete(i); // what was already held when asked does not count
      const hit = [...down].find((i) => !wanted.rest.has(i));
      if (hit) { const { done } = wanted; wanted = null; before = held(); quiet = true; done(p, hit); }
      return;
    }
    const now = pressed(p, keysOf(p)), fresh = [...now].filter((k) => !before.has(k));
    before = now;
    if (host.open()) {
      quiet = true; // the press that closes a menu must not make Mario jump
      if (fresh.length) again = time + 400;
      const dir = DIRS.find((d) => fresh.includes(d)) ?? (time > again && DIRS.find((d) => now.has(d)));
      if (dir) { if (!fresh.length) again = time + 110; return host.nav(dir); }
      const [yes, no] = describe(p).kind === 'nintendo' ? ['a', 'b'] : ['b', 'a']; // the bottom button says yes, except on Nintendo's
      if (fresh.includes(yes)) host.nav('ok'); else if (fresh.includes(no)) host.nav('back'); else if (fresh.includes('menu') || fresh.includes('start')) host.nav('menu');
    } else {
      if (quiet && !now.size) quiet = false;
      if (!quiet && fresh.includes('menu')) host.menu();
    }
  }
  requestAnimationFrame(look);

  addEventListener('gamepadconnected', ({ gamepad: p }) => {
    if (p.id === OURS) return;
    if (known.get(p.index) === p.id) return; // the emulator repeats the news when it starts
    known.set(p.index, p.id); current(); host.changed('in', describe(p));
  });
  addEventListener('gamepaddisconnected', ({ gamepad: p }) => {
    const mine = p.index === index; known.delete(p.index); if (mine) index = -1;
    host.changed('out', { ...describe(p), mine });
  });
  return {
    current, keysOf, pressed: (p) => pressed(p, keysOf(p)),
    held: () => quiet ? new Set() : held(),
    // The emulator only listens to a gamepad it has been told about, so it is told about ours, plugged in or not.
    announce() { dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: ours(new Set()) })); },
    waiting: () => !!wanted,
    capture(done) { const p = current(); wanted = done && p ? { done, rest: new Set(inputsOf(p).filter((i) => isDown(p, i))) } : null; },
  };
}
