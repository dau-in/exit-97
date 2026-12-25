// Second run in Chromium: rewind, the touch pad, the logbook, backups and sound.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clockRom } from './helpers.mjs';
import { setup } from './browser.mjs';
import { unzipSync } from '../public/vendor/fflate.js';
const only = process.argv[2];

async function desk() {
  const { out, base, browser, page, url, server, errors, kv, until, msg, playing, menu, pick, step } = await setup({ target: clockRom() });
  try {
    await page.clock.setFixedTime(new Date(2026, 11, 24, 20));
    await page.addInitScript(() => { window.showDirectoryPicker = () => navigator.storage.getDirectory(); }); // a real folder handle, without the system dialog
    await page.goto(url); await page.click('.card:has-text("Hack One")');
    await menu('Config', 'Sound');
    await until(async () => { await menu('Config', 'Sound'); return /Now playing: \w/.test(await page.textContent('#sound')); }, 'a carol'); step('carols play in December, after the first click');
    await page.click('#sound button:has-text("50%")'); await page.click('#sound .title button');
    await page.click('.info .go'); await pick('#rom .go', 'smw.sfc', base); await playing();

    const frames = async () => { await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await page.waitForTimeout(500); const s = await kv('sram:1'); await page.keyboard.press('Escape'); await playing(); return s[0] | s[1] << 8; };
    let a = 0; const start = await frames(); await until(async () => (a = await frames()) > start + 20, 'the game to move'); // without a GPU it crawls, so wait for the game and not for the clock
    await page.waitForTimeout(500); await page.keyboard.down('Backspace'); await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/rewind.png` });
    let b = a; await until(async () => (b = await frames()) < a, 'rewind'); await page.keyboard.up('Backspace'); step('rewind takes the game back');
    let c = b; await until(async () => (c = await frames()) > a, 'the game to go on'); if (process.env.VERBOSE) console.log({ a, b, c }); step('and it goes on from there');
    await page.evaluate(() => { const pad = { id: 'Test (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; window.pad = pad; navigator.getGamepads = () => [pad, null, null, null]; const e = new Event('gamepadconnected'); e.gamepad = pad; dispatchEvent(e); });
    await page.waitForTimeout(2000); const d = await frames();
    await page.evaluate(() => { pad.buttons[6] = { pressed: true, touched: true, value: 1 }; pad.timestamp++; });
    await until(async () => await frames() < d, 'the left trigger');
    await page.evaluate(() => { pad.buttons[6] = { pressed: false, touched: false, value: 0 }; pad.timestamp++; });
    step('the left trigger of a gamepad rewinds too');

    await page.keyboard.press('F2'); await msg('State 0 saved'); await menuFromGame();
    async function menuFromGame() { await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await menu('Game', 'Quit'); await page.waitForSelector('#load .card'); }
    await menu('Misc', 'Logbook'); assert.match(await page.textContent('#logbook'), /December 2026.*Hack One.*Dec 24/s);
    await page.click('#logbook button:has-text("Beaten")'); await page.waitForSelector('#logbook [aria-pressed=true]:has-text("Beaten")');
    await page.screenshot({ path: `${out}/logbook.png` }); await page.click('#logbook .title button'); step('the logbook writes itself');

    await menu('Misc', 'Backup');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#backup button:has-text("Save a backup")')]);
    assert.equal(file.suggestedFilename(), 'exit97-2026-12-24.zip');
    const zip = readFileSync(await file.path()), names = Object.keys(unzipSync(zip));
    assert.deepEqual(names.map((n) => n.split(/[/ ]/)[0]).sort(), ['exit97.json', 'patches', 'pictures', 'saves', 'states', 'states']);
    assert.ok(names.includes('saves/001 Hack One.srm') && zip.length < base.length / 2, names.join()); step('a backup is a zip with everything but the ROM');
    const saved = await kv('sram:1');
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('exit97'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await page.reload(); await page.waitForSelector('.card'); assert.equal(await kv('sram:1'), undefined);
    await menu('Misc', 'Backup'); await pick('#backup button:has-text("Restore one")', 'b.zip', zip);
    await page.waitForSelector('#restore'); assert.match(await page.textContent('#restore'), /1 save and 1 state.*Nothing you have here/s);
    await page.click('#restore .go'); await msg('Everything is back'); assert.deepEqual(await kv('sram:1'), saved); assert.ok((await kv('state:1:0')).thumb > 50);
    await menu('Misc', 'Logbook'); assert.match(await page.textContent('#logbook'), /Hack One/); assert.ok(await page.$('#logbook [aria-pressed=true]:has-text("Beaten")')); await page.click('#logbook .title button');
    step('after losing everything, a backup brings it back');

    await page.evaluate(async () => { const db = await import('/js/db.js'); await db.set('sram:1', new Uint8Array(2048)); });
    await pick('#backup button:has-text("Restore one")', 'b.zip', zip); await page.waitForSelector('#restore .hot');
    assert.match(await page.textContent('#restore .hot'), /Hack One/); await page.click('#restore button:has-text("Cancel")'); assert.equal((await kv('sram:1'))[0], 0); step('it warns before replacing a save');

    await page.click('#backup button:has-text("Choose folder")'); await until(async () => /Last copy/.test(await page.textContent('#backup')), 'first copy');
    const copy = () => page.evaluate(async () => { const f = await (await (await navigator.storage.getDirectory()).getFileHandle('exit97-backup.zip')).getFile(); return f.size; });
    const one = await copy(); await page.screenshot({ path: `${out}/backup.png` });
    await page.evaluate(async () => { const db = await import('/js/db.js'); await db.set('state:1:5', { state: crypto.getRandomValues(new Uint8Array(9000)), at: 1 }); });
    await page.click('#backup .title button');
    await page.click('#bar button[aria-label="Misc"]'); // with one menu open, clicking the next one opens it
    await menu('Recent', 'Hack One'); await pick('#rom .go', 'smw.sfc', base); await playing(); await page.waitForTimeout(500);
    await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await menu('Game', 'Quit');
    await until(async () => await copy() > one + 8000, 'a newer copy'); step('the folder gets a fresh copy after quitting');
    await menu('Misc', 'Backup'); await page.click('#backup button:has-text("Change folder")'); await page.waitForSelector('#restore');
    assert.match(await page.textContent('#restore'), /already has a backup/); step('a folder with an older backup is never overwritten without asking');
    assert.deepEqual(errors, []); step('no JavaScript errors on the desk');
  } catch (e) { await page.screenshot({ path: `${out}/failure-desk.png` }); console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); server.close(); server.closeAllConnections(); }
}

async function phone() {
  const { out, base, browser, context, page, url, errors, kv, until, playing, pick, step } = await setup({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true });
  try {
    await page.goto(url); await page.tap('.card:has-text("Hack One")'); await page.tap('.info .go');
    await pick('#rom .go', 'smw.sfc', base); await playing();
    assert.ok(await page.isVisible('#pad')); step('a phone gets its pad');
    const cdp = await context.newCDPSession(page);
    const touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
    const at = async (sel, fx = .5, fy = .5) => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width * fx, b.y + b.height * fy]; };
    const pads = async () => { await page.waitForTimeout(250); await page.evaluate(() => 0); await page.keyboard.press('Escape'); await page.waitForSelector('#pause'); await page.waitForTimeout(500); const s = await kv('sram:1'); await page.tap('#pause button:has-text("Resume")'); await playing(); return s.slice(1, 3); };
    const [bx, by] = await at('#pad .b'), [yx, yy] = await at('#pad .y');
    const press = async (...points) => { await touch('touchStart', ...points); await page.waitForTimeout(300); const on = await page.evaluate(() => [[...document.querySelectorAll('#pad .on')].map((n) => n.classList[1]).sort().join(), document.querySelector('.cross').dataset.on]); await page.screenshot({ path: `${out}/phone.png` }); await touch('touchEnd'); return on; };
    assert.deepEqual(await press(await at('#pad .cross', .9), [(bx + yx) / 2, (by + yy) / 2]), ['b,y', 'right']);
    assert.equal((await pads())[1], 0xc1); step('one thumb runs and jumps while the other goes right');
    assert.deepEqual(await press(await at('#pad .cross', .15, .85)), ['', 'down left']); assert.equal((await pads())[1], 0x06); step('the d-pad has diagonals');
    await touch('touchStart', await at('#pad .cross', .1)); await touch('touchMove', await at('#pad .cross', .9)); await page.waitForTimeout(250);
    assert.equal(await page.getAttribute('.cross', 'data-on'), 'right'); await touch('touchEnd'); assert.equal(await page.getAttribute('.cross', 'data-on'), ''); step('a thumb can slide across it, and lifting it lets go');
    await page.tap('#pad .menu'); await page.waitForSelector('#pause'); assert.equal(await page.isVisible('#pad'), false); await page.screenshot({ path: `${out}/phone-menu.png` }); step('the menu button opens the menu');
    const small = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth); assert.ok(small);
    assert.deepEqual(errors, []); step('no JavaScript errors on the phone');
  } catch (e) { await page.screenshot({ path: `${out}/failure-phone.png` }); console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); }
}
const runs = { desk, phone };
if (only) await runs[only](); else { await desk(); await phone(); }
process.exit();
