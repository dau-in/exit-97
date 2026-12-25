// The game must run at 60 fps whatever the monitor does. A ROM that counts its own frames
// runs while requestAnimationFrame is driven at the rate of faster displays.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { server } from '../server.mjs';
import { clockRom } from './helpers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const rom = clockRom();
const drive = (hz) => {
  let queue = [], id = 0, next = performance.now();
  window.requestAnimationFrame = (f) => { queue.push(f); return ++id; };
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    const now = performance.now();
    if (now >= next) { next = Math.max(next + 1000 / hz, now - 100); const run = queue; queue = []; for (const f of run) f(now); }
    port2.postMessage(0);
  };
  port2.postMessage(0);
};
const measure = async (bytes) => {
  const { Player, DEFAULT_KEYS } = await import('/js/player.js');
  const { n } = await Player.launch({ rom: Uint8Array.from(bytes), key: 'speed', name: 'speed', keys: DEFAULT_KEYS });
  const read = async () => { const b = new Uint8Array(await (await n.saveSRAM()).arrayBuffer()); return [b[0] | b[1] << 8, performance.now()]; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await wait(2000); const a = await read(); await wait(5000); const b = await read();
  return ((b[0] - a[0] + 65536) % 65536) / (b[1] - a[1]) * 1000;
};

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const hz of [60, 144, 180]) {
  const page = await browser.newPage();
  await page.addInitScript(drive, hz);
  await page.route('**/api/search*', (r) => r.fulfill({ json: { total: 0, page: 1, pages: 1, hacks: [] } }));
  if (process.env.CORE_ZIP) await page.route('**/snes9x_libretro.zip', (r) => r.fulfill({ body: readFileSync(process.env.CORE_ZIP), headers: { 'access-control-allow-origin': '*' } }));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const fps = await page.evaluate(measure, [...rom]);
  console.log(`${hz} Hz display: ${fps.toFixed(1)} fps`);
  if (Math.abs(fps - 60) > 2) process.exitCode = 1;
  await page.close();
}
await browser.close(); server.close();
