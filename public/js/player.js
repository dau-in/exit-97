import { Nostalgist } from '../vendor/nostalgist.js';
import { unzipSync } from '../vendor/fflate.js';
import * as db from './db.js';
import { paced } from './pace.js';

// The core comes from its own project on a CDN (it is not redistributed here) and stays cached.
const CORE_URL = 'https://cdn.jsdelivr.net/gh/arianrhodsandlot/retroarch-emscripten-build@v1.22.2/retroarch/snes9x_libretro.zip';
let corePromise;
export function loadCore() {
  return (corePromise ??= (async () => {
    const cache = await globalThis.caches?.open('exit97-core-1').catch(() => null);
    let res = await cache?.match(CORE_URL);
    if (!res) {
      res = await fetch(CORE_URL);
      if (!res.ok) throw new Error('The emulation core could not be downloaded');
      await cache?.put(CORE_URL, res.clone()).catch(() => {});
    }
    const z = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const file = (ext) => new Blob([z[Object.keys(z).find((n) => n.endsWith(ext))]]);
    return { name: 'snes9x', js: file('.js'), wasm: file('.wasm') };
  })().catch((e) => { corePromise = null; throw e; }));
}

// ZSNES default keys, as KeyboardEvent.code. RA maps those codes to RetroArch key names.
export const DEFAULT_KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyX', b: 'KeyZ', x: 'KeyS', y: 'KeyA', l: 'KeyD', r: 'KeyC', start: 'Enter', select: 'ShiftRight', rewind: 'Backspace' };
const RA = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'enter', Space: 'space', Tab: 'tab', Backspace: 'backspace', ShiftLeft: 'shift', ShiftRight: 'rshift', ControlLeft: 'ctrl', ControlRight: 'rctrl', AltLeft: 'alt', AltRight: 'ralt', Comma: 'comma', Period: 'period', Slash: 'slash', Semicolon: 'semicolon', Quote: 'quote', BracketLeft: 'leftbracket', BracketRight: 'rightbracket', Minus: 'minus', Equal: 'equals', Backquote: 'tilde', NumpadEnter: 'kp_enter' };
export const raKey = (code) => RA[code] ?? /^Key([A-Z])$/.exec(code)?.[1].toLowerCase() ?? /^Digit(\d)$/.exec(code)?.[1].replace(/^/, 'num') ?? /^Numpad(\d)$/.exec(code)?.[1].replace(/^/, 'keypad');

const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => v === b[i]);
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());

const decibels = (percent) => percent ? 20 * Math.log10(percent / 100) : -80;

export class Player {
  static async launch({ rom, key, name, keys, volume = 100 }) {
    const core = await loadCore();
    const p = new Player();
    Object.assign(p, { key, name, keys, sram: await db.get(`sram:${key}`), busy: Promise.resolve() });
    const canvas = document.createElement('canvas');
    // The filters read this canvas on their own schedule, so its picture has to outlive the frame.
    const context = canvas.getContext.bind(canvas);
    canvas.getContext = (type, options) => context(type, { ...options, preserveDrawingBuffer: true });
    document.getElementById('stage').replaceChildren(canvas);
    const input = Object.fromEntries(Object.entries(keys).map(([b, code]) => [b === 'rewind' ? 'input_rewind' : `input_player1_${b}`, raKey(code) ?? 'nul']));
    const own = Object.getOwnPropertyDescriptor(window, 'AudioContext'), Native = window.AudioContext ?? window.webkitAudioContext;
    if (Native) window.AudioContext = paced(Native); // the emulator makes its own while it starts
    try {
      p.n = await Nostalgist.launch({
        core,
        rom: { fileName: 'game.sfc', fileContent: new Blob([rom]) },
        element: canvas,
        size: { width: 1024, height: 896 },
        style: { width: '', height: '', position: 'static', backgroundColor: '#000' },
        ...(p.sram && { sram: new Blob([p.sram]) }),
        retroarchConfig: { ...input, aspect_ratio_index: 24, video_smooth: false, // 24 is full: the page decides the shape
          audio_volume: decibels(volume),
          // Every other frame is kept, so going back runs at twice the speed. Button 6 is the left trigger, which the SNES never had.
          rewind_enable: true, rewind_granularity: 2, rewind_buffer_size: 48, input_rewind_btn: 6,
          savestate_auto_load: false, video_font_enable: false },
      });
    } catch (e) { canvas.remove(); throw e; } finally { if (own) Object.defineProperty(window, 'AudioContext', own); else delete window.AudioContext; }
    p.timer = setInterval(() => { if (!p.paused) p.saveSram().catch(console.error); }, 10000);
    return p;
  }
  get paused() { return this.n.getStatus() === 'paused'; }

  // RetroArch only serves saves while its loop runs, and one job at a time.
  #running(fn) {
    const job = this.busy.then(async () => {
      const was = this.paused;
      if (was) this.n.resume();
      try { return await fn(); } finally { if (was && this.wantPause) this.n.pause(); }
    });
    this.busy = job.catch(() => {});
    return job;
  }
  // The picture shown for this hack under PLAYED: the moment it was last left.
  #snapshot() {
    return this.#running(async () => { if (!this.dead) await db.set(`shot:${this.key}`, await bytes(await this.n.screenshot())); });
  }
  pause() { this.wantPause = true; return this.saveSram().then(() => this.#snapshot()).catch(console.error).finally(() => { if (this.wantPause && !this.dead) this.n.pause(); }); }
  resume() { this.wantPause = false; this.n.resume(); }
  reset() { this.n.restart(); }
  // Buttons that do not come from the keyboard, such as the touch pad.
  hold(button, down) { this.n.getEmulator().fireKeyboardEvent(down ? 'keydown' : 'keyup', this.keys[button]); }
  volume(percent) { this.n.getEmscriptenModule()._cmd_set_volume(decibels(percent)); }

  saveSram() {
    return this.#running(async () => {
      if (this.dead) return;
      const now = await bytes(await this.n.saveSRAM());
      if (same(now, this.sram)) return;
      this.sram = now;
      await db.set(`sram:${this.key}`, now);
    });
  }
  saveState(slot) {
    return this.#running(async () => {
      const { state, thumbnail } = await this.n.saveState();
      await db.set(`state:${this.key}:${slot}`, { state: await bytes(state), thumb: thumbnail && await bytes(thumbnail), at: Date.now() });
    });
  }
  async loadState(slot) {
    const s = await db.get(`state:${this.key}:${slot}`);
    if (!s) return false;
    await this.#running(() => this.n.loadState(new Blob([s.state])));
    return true;
  }
  async quit() {
    clearInterval(this.timer);
    await this.saveSram().catch(console.error);
    if (!this.paused) await this.#snapshot().catch(console.error);
    this.dead = true;
    this.n.exit();
  }
}
