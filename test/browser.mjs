// What both browser runs share: a home-made ROM (no Nintendo code), a synthetic patch and a mocked SMW Central.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { zipSync } from '../public/vendor/fflate.js';
import { server } from '../server.mjs';
import { makeBps, forceCrc, testRom, SMW_CRC } from './helpers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

export async function setup({ target = testRom(0x03e0), ...options } = {}) { // the default hack: a green screen instead of a red one
  const out = process.env.SHOTS ?? 'test/shots'; mkdirSync(out, { recursive: true });
  const base = forceCrc(testRom(0x001f), SMW_CRC, 0x70000);
  const bps = makeBps(base, target, [[1, target.length, target]]);
  const zip = (o) => Buffer.from(zipSync(o));
  const hack = (id, name) => ({ id, name, authors: ['Tester'], date: 1789885826, tags: [], images: [], rating: 4.5, votes: 9, downloads: 2887, score: 4.6, file: `${id}.zip`, difficulty: 'Casual', type: 'Standard', length: '1 exit(s)', description: '<img src=x onerror=window.pwned=1>' });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  // A gamepad in the second slot, as when something else took the first. It has to be there before the app asks.
  await page.addInitScript(() => {
    window.pad = null; navigator.getGamepads = () => [null, window.pad];
    window.GamepadEvent = class extends Event { constructor(type, { gamepad }) { super(type); this.gamepad = gamepad; } }; // the real one wants a real gamepad
    window.plug = (id = 'Test (STANDARD GAMEPAD)', mapping = 'standard', axes = [0, 0, 0, 0]) => { window.pad = { id, index: 1, connected: true, mapping, timestamp: 1, axes, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; dispatchEvent(new GamepadEvent('gamepadconnected', { gamepad: window.pad })); };
    window.unplug = () => { const gamepad = window.pad; window.pad = null; dispatchEvent(new GamepadEvent('gamepaddisconnected', { gamepad })); };
    window.frames = (n = 3) => new Promise((ok) => { const f = () => n-- ? requestAnimationFrame(f) : ok(); f(); });
    window.press = (i, down = true) => { window.pad.buttons[i] = { pressed: down, touched: down, value: down ? 1 : 0 }; };
  });
  const errors = [];
  page.on('pageerror', (e) => { if (!/Wake Lock/.test(e.message)) errors.push(e.message); }); // always denied in headless Chromium
  const mock = async () => {
  if (process.env.CORE_ZIP) await page.route('**/snes9x_libretro.zip', (r) => r.fulfill({ body: readFileSync(process.env.CORE_ZIP), headers: { 'access-control-allow-origin': '*' } }));
  await page.route('**/api/search*', (r) => r.fulfill({ json: { total: 2, page: 1, pages: 1, hacks: [hack(1, 'Hack One'), hack(2, 'Hack Two')] } }));
  await page.route('**/api/hack*', (r) => r.fulfill(r.request().url().endsWith('id=7') ? { json: { total: 1, page: 1, pages: 1, hacks: [hack(7, 'Shared Hack')] } } : { status: 404, json: { error: 'That hack is not on SMW Central.' } }));
  await page.route('**/api/download*', (r) => r.fulfill({ contentType: 'application/zip', body: r.request().url().includes('id=2') ? zip({ 'a/First.bps': bps, 'a/Second.bps': bps }) : zip({ 'x.bps': bps, 'readme.txt': new Uint8Array(3) }) }));
  };
  await mock();

  const kv = (k) => page.evaluate((key) => new Promise((ok) => { const r = indexedDB.open('exit97'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => { r.result.close(); ok(q.result && (q.result.state ? { state: q.result.state.length, thumb: q.result.thumb?.length } : [...q.result.slice(0, 8)])); }; }; }), k);
  const until = async (fn, what) => { for (let i = 0; i < 60; i++) { if (await fn()) return; await page.waitForTimeout(200); } throw new Error(`Timed out: ${what}`); };
  const msg = (t) => until(async () => (await page.textContent('#msg')).includes(t), t);
  const playing = () => until(async () => (await page.$('#stage canvas')) && page.evaluate(() => !document.body.classList.contains('gui-open')), 'game on screen');
  const pixel = async (fx, fy) => { const b = await page.locator('#stage canvas').last().screenshot(); return page.evaluate(async ([d, fx, fy]) => { const i = await createImageBitmap(await (await fetch(d)).blob()); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return [...c.getImageData(i.width * fx, i.height * fy, 1, 1).data]; }, [`data:image/png;base64,${b.toString('base64')}`, fx, fy]); };
  const center = () => pixel(.5, .5);
  const menu = async (m, item) => { await page.click(`#bar button[aria-label="${m}"]`); await page.click(`.drop button:has-text("${item}")`); };
  const pick = async (sel, name, bytes) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click(sel)]); await c.setFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) }); };
  const step = (t) => console.log('ok -', t);
  return { out, base, browser, context, page, url, server, errors, mock, kv, until, msg, playing, pixel, center, menu, pick, step };
}
