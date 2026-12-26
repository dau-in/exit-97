// Full run in Chromium: finding a hack, playing it, saves, offline.
import assert from 'node:assert/strict';
import { testRom } from './helpers.mjs';
import { setup } from './browser.mjs';
const { out, base, browser, page, url, server, errors, mock, kv, until, msg, playing, pixel, center, menu, pick, step } = await setup();

try {
  await page.goto(url);
  await page.waitForSelector('#splash'); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/splash.png` });
  await page.waitForSelector('.card');
  assert.match(await page.textContent('.card'), /9 votes.*1 exit.*2\.9K/); assert.equal(await page.getAttribute('.card .stars', 'aria-label'), '4.5 out of 5'); step('each hack shows its stars, votes and downloads');
  assert.equal(await page.$('#rom'), null); step('the ROM is not asked for up front');
  await page.click('#romstate'); await pick('#rom .go', 'wrong.sfc', testRom(5));
  await page.waitForSelector('#rom .hot'); step('refuses the wrong ROM');
  await page.click('#rom .title button');

  const asked = []; page.on('request', (r) => { if (r.url().includes('/api/search')) asked.push(new URL(r.url()).searchParams); });
  await page.click('#load button:has-text("Filters")');
  for (const t of ['Casual', 'Expert', 'Vanilla', 'Finished']) await page.click(`#filters button:has-text("${t}")`);
  await until(() => asked.at(-1)?.get('finished') === '1', 'filtered search');
  assert.deepEqual(['difficulty', 'tag', 'type'].map((k) => asked.at(-1).get(k)), ['25', 'vanilla', '']);
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/filters.png` });
  await page.click('#filters button:has-text("Clear")'); await page.click('#filters .title button'); step('filters add up and clear');
  await page.waitForSelector('.card'); const was = await page.getAttribute('.card[aria-selected=true]', 'value');
  await page.click('button:has-text("Surprise me")'); assert.notEqual(await page.getAttribute('.card[aria-selected=true]', 'value'), was); step('surprise me picks another hack');
  await page.click('.card:has-text("Hack One")');

  const snow = () => page.evaluate(() => { const c = document.querySelector('#load .cap'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v).length; });
  const before = await snow(), t = await page.locator('#load .title span').boundingBox();
  await page.mouse.move(t.x + 20, t.y + 8); await page.mouse.down(); await page.mouse.move(t.x + 60, t.y + 30, { steps: 4 });
  const after = await snow(); await page.mouse.up();
  assert.ok(before > 500 && after < before / 3, `${before} ${after}`); step('snow settles on a window and falls off when it moves');

  await page.click('#bar button[aria-label="Game"]'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Open a patch file');
  await page.keyboard.press('Escape'); assert.equal(await page.$('.drop'), null); step('menus work from the keyboard');

  await page.click('.info .go'); await page.waitForSelector('#rom .go');
  await pick('#rom .go', 'smw.smc', Buffer.concat([Buffer.alloc(512), Buffer.from(base)]));
  await playing(); step('asks for the ROM, then starts the chosen hack by itself');
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  await until(async () => { const [r, g, b] = await center(); return g > 200 && r < 60 && b < 60; }, 'green screen'); step('snes9x runs the patched ROM');
  for (const [x, y] of [[.5, .01], [.5, .99], [.01, .5], [.99, .5]]) assert.ok((await pixel(x, y))[1] > 200, `black at ${x},${y}`); step('the picture fills its frame');

  await page.keyboard.down('KeyX'); await page.waitForTimeout(300); await page.keyboard.up('KeyX');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('F2'); await msg('State 0 saved');
  const st = await kv('state:1:0'); assert.ok(st.state > 1000 && st.thumb > 50, JSON.stringify(st)); step('F2 saves a state with a thumbnail');
  await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/pause.png` });
  await until(async () => (await kv('sram:1'))?.[1] === 0x80, 'A button in SRAM');
  const s1 = await kv('sram:1'); assert.equal(s1[2], 0x01); step('the keyboard reaches the game and SRAM is kept');
  await menu('Config', 'Video');
  const spread = () => page.evaluate(() => { const c = document.querySelector('#stage').lastChild, g = c.getContext('webgl'), b = new Uint8Array(12 * c.height); g.readPixels(c.width >> 1, 0, 3, c.height, g.RGBA, g.UNSIGNED_BYTE, b); const v = Array.from({ length: c.height }, (_, y) => (b[y * 12 + 1] + b[y * 12 + 5] + b[y * 12 + 9]) / 3); // across one phosphor triad
    return [Math.min(...v), Math.max(...v), c.height]; });
  let v = await spread(); assert.ok(v[0] === 255 && v[1] === 255, `sharp ${v}`);
  for (const f of ['Soft', 'Smooth 2x', 'Scanlines', 'CRT monitor', 'Living room TV']) { await page.click(`#video button:has-text("${f}")`); await page.waitForTimeout(150); v = await spread(); assert.ok(f.startsWith('S') && f !== 'Scanlines' ? v[0] > 250 : v[1] - v[0] > 20, `${f} ${v}`); }
  await page.click('#video button:has-text("Whole-number")'); await page.waitForTimeout(100); assert.equal((await spread())[2], 672);
  await page.screenshot({ path: `${out}/video.png` }); await page.click('#video button:has-text("Whole-number")'); await page.click('#video button:has-text("Sharp")'); await page.click('#video .title button'); step('filters draw what they say, live');
  await page.click('#pause button:has-text("Load state")'); await msg('State 0 loaded'); await playing(); step('loads a state from the pause window');
  await page.keyboard.press('F3'); await page.waitForSelector('#slots img'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/slots.png` });
  await menu('Game', 'Quit'); await until(async () => !(await page.$('#stage canvas')), 'quit'); step('quits the hack');

  await page.click('.card:has-text("Hack Two")'); await page.click('.info .go');
  await page.click('#parts button:has-text("Second")');
  await playing(); await until(async () => (await center())[1] > 200, 'second hack green'); step('a zip with two patches lets you pick');

  await page.reload(); await page.waitForSelector('.card');
  assert.equal(await page.textContent('#romstate'), 'ROM ready'); step('remembers the ROM after a reload');
  await menu('Recent', 'Hack One'); await playing();
  await page.waitForTimeout(800); await page.keyboard.press('Escape');
  await until(async () => (await kv('sram:1'))[0] === s1[0] + 1, 'SRAM carries on'); step('the save carries on between sessions');
  await page.keyboard.press('Escape'); await playing();

  assert.equal(await page.textContent('#padstate'), 'No gamepad');
  await page.evaluate(() => plug('Xbox 360 Controller (XInput STANDARD GAMEPAD)')); await msg('Gamepad ready: Xbox 360 Controller (XInput)');
  const tap = (i, n = 6) => page.evaluate(async ([i, n]) => { press(i); await frames(n); press(i, false); await frames(n); }, [i, n]);
  const pad2 = async (what, want) => { await page.keyboard.press('Escape'); await until(async () => (await kv('sram:1'))[2] === want, what); await page.keyboard.press('Escape'); await playing(); };
  await tap(14); await pad2('d-pad left', 0x02); step('a gamepad reaches the game');
  await page.evaluate(() => { pad.axes = [1, 0, 0, 0]; }); await page.waitForTimeout(300); await page.evaluate(() => { pad.axes = [0, 0, 0, 0]; }); await pad2('stick right', 0x01); step('the stick is a d-pad too');

  await tap(7); await page.waitForSelector('#pause'); assert.equal(await page.textContent('#padstate'), 'XInput gamepad');
  await menu('Config', 'Controls'); assert.match(await page.textContent('#keys'), /Xbox 360 Controller.*XInput mode/s);
  await page.evaluate(() => press(1)); await page.waitForSelector('#is-a.lit'); await page.screenshot({ path: `${out}/controls.png` }); await page.evaluate(() => press(1, false));
  await page.click('#keys button[value="pad up"]'); await tap(3);
  assert.deepEqual([await page.textContent('#keys button[value="pad up"]'), await page.textContent('#keys button[value="pad x"]')], ['Y', 'Up']);
  await page.click('#keys .title button'); await page.keyboard.press('Escape'); await playing(); await page.waitForTimeout(200);
  await tap(3); await pad2('Y now goes up', 0x08); step('its buttons can be changed in the middle of a game');

  await tap(7); await page.waitForSelector('#pause'); await tap(13, 2); await tap(13, 2); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Save stateF2');
  await tap(1, 2); await playing(); step('the menus work from the gamepad');
  await page.evaluate(() => unplug()); await page.waitForSelector('#pause'); assert.equal(await page.textContent('#padstate'), 'No gamepad'); await page.keyboard.press('Escape'); await playing(); step('losing the gamepad pauses the game');

  await page.mouse.move(300, 300); await page.mouse.move(400, 320); await page.waitForSelector('#strip', { state: 'visible' }); await page.screenshot({ path: `${out}/strip.png` });
  await page.click('#strip button:has-text("Save state")'); await msg('State 0 saved'); assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
  await page.mouse.move(400, 420); await page.waitForSelector('#strip', { state: 'hidden' }); await page.mouse.move(400, 300); await page.click('#strip button:has-text("Menu")'); await page.waitForSelector('#pause'); step('moving the mouse shows a way out of the game');

  await menu('Game', 'Quit'); await page.click('#load button:has-text("Played")'); await page.waitForSelector('.card:has-text("Second") + .card, .card + .card');
  assert.ok((await page.getAttribute('.card img', 'src')).startsWith('blob:')); await page.waitForTimeout(200); await page.screenshot({ path: `${out}/played.png` }); step('played hacks are listed with a picture of where you left them');
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
  await page.unrouteAll(); await new Promise((r) => { server.close(r); server.closeAllConnections(); }); await page.context().setOffline(true);
  await page.goto(url); await page.click('.card:has-text("Hack One")'); await page.click('.info .go'); await playing();
  await until(async () => (await center())[1] > 200, 'offline game'); step('with no network and no server, it opens and plays a played hack');
  await page.context().setOffline(false); await new Promise((r) => server.listen(Number(new URL(url).port), '127.0.0.1', r)); await mock();

  await page.keyboard.press('Escape'); await menu('Misc', 'Credits'); assert.match(await page.textContent('#credits'), /The hacks you played.*Tester.*SMW Central.*@inoitoh/s); step('credits name whoever made the hacks you played');
  await until(() => page.evaluate(() => document.querySelectorAll('.name.lit').length >= 2), 'names lit by the ship'); await page.screenshot({ path: `${out}/credits.png` }); step('the ship lights the names up by itself');
  await page.click('#credits .title button'); assert.equal(await page.$('#credits'), null);
  await page.goto(`${url}/?hack=7`); await page.waitForSelector('.card:has-text("Shared Hack")'); step('a shared link opens its hack');
  await page.goto(`${url}/?hack=8`); await page.waitForSelector('.shelf .hot');
  await page.click('#load button:has-text("All hacks")'); await page.waitForSelector('.card'); step('a dead link says so, and the tabs still work');
  const july = await browser.newPage(); await july.clock.install({ time: new Date(2027, 6, 1) }); await july.route('**/api/search*', (r) => r.fulfill({ json: { total: 0, page: 1, pages: 1, hacks: [] } }));
  await july.goto(url); assert.equal(await july.locator('#load button', { hasText: 'Christmas' }).count(), 0); assert.equal(await july.locator('#load button', { hasText: 'All hacks' }).count(), 1); await july.close(); step('the Christmas tab is gone out of season');
  assert.deepEqual(errors, []); step('no JavaScript errors');
} catch (e) {
  await page.screenshot({ path: `${out}/failure.png` }); console.error(e, errors); process.exitCode = 1;
} finally { await browser.close(); server.close(); }
