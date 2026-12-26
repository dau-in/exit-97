// Draws the README figures into docs/media. Needs Playwright and ffmpeg, both outside the repo.
// Usage: node tools/make-figures.mjs
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { server } from '../server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('../docs/media/', import.meta.url), source = readFileSync(new URL('figures.js', import.meta.url), 'utf8');

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => { throw e; });
await page.route('**/figures', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>@font-face { font-family: Exit97; src: url(/fonts/exit97.woff2) }</style>' }));
await page.route('**/figures.js', (r) => r.fulfill({ contentType: 'text/javascript', body: source }));
await page.goto(`${url}/figures`);
await page.evaluate(async () => { await document.fonts.load('10px Exit97'); window.f = await import('/figures.js'); });
const png = async (fn, arg) => Buffer.from((await page.evaluate(([fn, arg]) => window.f[fn](arg).toDataURL(), [fn, arg])).split(',')[1], 'base64');

mkdirSync(new URL('figures/', out), { recursive: true });
for (const t of await page.evaluate(() => window.f.TILES)) writeFileSync(new URL(`figures/${t}.png`, out), await png('tile', t));
for (const t of ['sharp', 'crt', 'tv']) writeFileSync(new URL(`filter-${t}.png`, out), await png('filter', t));
for (const [name, fn, colors] of [['rewind', 'REWIND', 96], ['logbook', 'LOGBOOK', 48]]) {
  const { fps, seconds } = await page.evaluate((k) => window.f[k], fn), frames = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) frames.push(await png(name, i / fps));
  const file = new URL(`${name}.gif`, out).pathname.replace(/^\/(\w:)/, '$1');
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-filter_complex', `split[a][b];[a]palettegen=max_colors=${colors}[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', file], { input: Buffer.concat(frames), stdio: ['pipe', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`ffmpeg could not write ${name}.gif`);
}
await browser.close(); server.close(); server.closeAllConnections();
