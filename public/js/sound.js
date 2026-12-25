// The sound of the menu: a music box and a few bells, made on the spot. No recordings.
// The echo is the trick the SNES sound chip was known for.
import { compose, parse, CAROLS } from './carols.js';

let ac, out, echo, music, want = false, soundsOn = true, song = -1, events = [], next = 0, start = 0, timer;

function wake() {
  if (ac) return;
  ac = new (window.AudioContext ?? window.webkitAudioContext)();
  ({ out, echo, music } = wire(ac));
  tune();
}
// Everything goes through a soft top end and a dark, repeating echo.
export function wire(ac) {
  const soft = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 9000 });
  const out = new GainNode(ac, { gain: .5 }); out.connect(soft).connect(new DynamicsCompressorNode(ac)).connect(ac.destination);
  const echo = new GainNode(ac, { gain: .32 });
  const delay = new DelayNode(ac, { delayTime: .24 }), back = new GainNode(ac, { gain: .38 }), dark = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 2600 });
  echo.connect(delay).connect(dark).connect(back).connect(delay); dark.connect(out);
  const music = new GainNode(ac, { gain: 0 }); music.connect(out); music.connect(echo);
  return { out, echo, music };
}
// Browsers keep quiet until the first key or click.
for (const t of ['pointerdown', 'keydown']) addEventListener(t, (e) => { if (e.isTrusted) { wake(); if (ac.state === 'suspended' && !document.hidden) ac.resume(); } }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume(); });

function note(ctx, to, { f, t, d, g, voice }) {
  // [waveform, multiple of the note, level, how long it rings]
  const parts = { box: [['sine', 1, 1, 1], ['sine', 3, .22, .35], ['sine', 6.2, .08, .12]], pluck: [['triangle', 1, .7, .5]], bass: [['triangle', 1, 1, .9]] }[voice];
  for (const [type, by, level, ring] of parts) {
    const o = new OscillatorNode(ctx, { type, frequency: f * by }), v = new GainNode(ctx, { gain: 0 }), end = t + Math.max(.08, d * ring);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * level, t + .006); v.gain.exponentialRampToValueAtTime(.0001, end);
    o.connect(v).connect(to); o.start(t); o.stop(end + .02);
  }
}
let hiss;
function shaker(ctx, to, { t, d, g, f = 7000 }) {
  if (hiss?.ctx !== ctx) {
    const b = new AudioBuffer({ length: ctx.sampleRate / 2, sampleRate: ctx.sampleRate }), a = b.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    hiss = { ctx, b };
  }
  const s = new AudioBufferSourceNode(ctx, { buffer: hiss.b }), v = new GainNode(ctx, { gain: g });
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f, Q: .8 })).connect(v).connect(to); s.start(t, Math.random() * .2, d + .02);
}
export const sound = (ctx, to, e) => (e.voice === 'bells' ? shaker : note)(ctx, to, e);

/* ---- Music ---- */
function feed() {
  if (ac.state !== 'running') return;
  while (next < events.length && start + events[next].t < ac.currentTime + .7) {
    const e = events[next++];
    sound(ac, music, { ...e, t: Math.max(ac.currentTime, start + e.t) });
  }
  if (next >= events.length && ac.currentTime > start + events.at(-1).t + 5) load();
}
function load() {
  song = song < 0 ? Math.random() * CAROLS.length | 0 : (song + 1) % CAROLS.length;
  events = compose(CAROLS[song]); next = 0; start = ac.currentTime + .6;
}
function tune() {
  if (!ac) return;
  clearInterval(timer); timer = null;
  music.gain.cancelScheduledValues(ac.currentTime);
  music.gain.setTargetAtTime(want ? .5 : 0, ac.currentTime, want ? .8 : .15);
  if (want) { load(); timer = setInterval(feed, 150); }
}
export function setMusic(on) { if (on !== want) { want = on; tune(); } }
export const nowPlaying = () => want && ac?.state === 'running' && song >= 0 ? CAROLS[song].name : '';

/* ---- The menu ---- */
const bell = (f, at = 0, g = .16, d = .5) => ({ f, t: at, g, d, voice: 'box' });
const SOUNDS = {
  press: [{ f: 988, t: 0, g: .09, d: .16, voice: 'box' }],
  open: [bell(784, .03, .1), bell(1175, .09, .1)],
  close: [bell(1175, 0, .08, .3), bell(784, .06, .08, .3)],
  save: [bell(1319), bell(1760, .08), bell(2637, .16, .1)],
  start: [523, 659, 784, 1047, 1319, 1568].map((f, i) => bell(f, i * .07, .14, .9)).concat([0, .14, .28, .42].map((t) => ({ t, g: .1, d: .12, voice: 'bells' }))),
  wrong: [{ f: 196, t: 0, g: .3, d: .3, voice: 'pluck' }, { f: 185, t: .12, g: .3, d: .4, voice: 'pluck' }],
  snow: [{ t: 0, g: .16, d: .22, f: 1800, voice: 'bells' }],
};
// The credits play Silent Night, one note for every name that lights up.
const line = parse(CAROLS[0].tune);
export function chime(n) {
  if (!soundsOn || ac?.state !== 'running') return;
  const f = 440 * 2 ** ((line[n % line.length].midi + 12 - 69) / 12), t = ac.currentTime;
  for (const to of [out, echo]) { sound(ac, to, { f, t, d: 1.6, g: .2, voice: 'box' }); sound(ac, to, { f: f / 2, t: t + .02, d: 1, g: .07, voice: 'pluck' }); }
}
export const setSounds = (on) => { soundsOn = on; };
export function sfx(name) {
  if (!soundsOn || ac?.state !== 'running') return;
  for (const e of SOUNDS[name]) for (const to of [out, echo]) sound(ac, to, { ...e, t: ac.currentTime + e.t });
}
