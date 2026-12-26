import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBps, normalizeRom } from '../public/js/bps.js';
import { makeBps, crc32, forceCrc, testRom, SMW_CRC } from './helpers.mjs';
import { GET as download } from '../api/download.js';
import { matches, slim, score, sorters, isChristmas } from '../lib/smwc.js';
import { bindings, pressed, describe, inputName, isInput } from '../public/js/pads.js';
import { currentTheme } from '../public/js/themes.js';
import { CAROLS, parse, compose } from '../public/js/carols.js';
import { tick, years, yearOf, merge } from '../public/js/logbook.js';
import { pack, unpack, conflicts, restore } from '../public/js/backup.js';
import { zipSync } from '../public/vendor/fflate.js';
import { server } from '../server.mjs';
import { Pace, stretch } from '../public/js/pace.js';

const src = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7) & 255);

test('crc32 known value', () => assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926));

test('BPS: all four commands, negative offsets and overlapping copy', () => {
  const out = new Uint8Array(1500);
  out.set(src.subarray(0, 300), 0);            // SourceRead
  out.set([1, 2, 3], 300);                     // TargetRead
  out.set(src.subarray(500, 700), 303);        // SourceCopy +500
  out.set(src.subarray(100, 200), 503);        // SourceCopy -600
  for (let i = 603; i < 1500; i++) out[i] = out[i - 303]; // overlapping TargetCopy
  const p = makeBps(src, out, [[0, 300], [1, 3, [1, 2, 3]], [2, 200, 500], [2, 100, -600], [3, 897, 300]]);
  assert.deepEqual(applyBps(p, src), out);
  assert.throws(() => applyBps(p, src.slice(1)), /different ROM/);
  const broken = p.slice(); broken[30] ^= 1;
  assert.throws(() => applyBps(broken, src), /damaged/);
  assert.throws(() => applyBps(new Uint8Array(50), src), /not a BPS patch/);
});

test('ROM: strips the header and checks the CRC', () => {
  const rom = forceCrc(testRom(0x7c00), SMW_CRC, 0x70000);
  assert.ok(normalizeRom(rom).ok);
  const smc = new Uint8Array(rom.length + 512); smc.set(rom, 512);
  assert.ok(normalizeRom(smc).ok);
  assert.ok(!normalizeRom(testRom(1)).ok);
});

test('the download proxy refuses paths and URLs', async () => {
  for (const q of ['id=1&file=../x.zip', 'id=a&file=x.zip', 'id=1&file=x.exe', 'id=1&file=https://e.com/x.zip', '']) {
    assert.equal((await download(new Request('http://x/api/download?' + q))).status, 400, q);
  }
});

test('slim keeps the file name and drops foreign images', () => {
  const h = slim({ id: 1, name: 'x', download_url: 'https://dl.smwcentral.net/1/A%20%26%20B.zip', images: ['https://evil/x.png', 'https://dl.smwcentral.net/image/1.png'] });
  assert.equal(h.file, 'A & B.zip'); assert.equal(h.images.length, 1);
});

test('themes follow the calendar, across the new year', () => {
  assert.ok(currentTheme(new Date(2026, 11, 25)).inSeason);
  assert.ok(currentTheme(new Date(2027, 0, 6)).inSeason);
  assert.ok(!currentTheme(new Date(2027, 0, 7)).inSeason);
  assert.ok(!currentTheme(new Date(2026, 10, 30)).inSeason);
});

test('local filters match like the API ones', () => {
  const h = { name: 'Snow Land', types: ['kaizo'], level: 'diff_3', tags: ['vanilla'], exits: 12, demo: true };
  const none = { q: '', type: '', levels: [], tag: '', length: '', finished: false };
  assert.ok(matches(h, none));
  assert.ok(matches(h, { ...none, q: 'snow', type: 'kaizo', levels: ['diff_2', 'diff_3'], tag: 'vanilla', length: 'medium' }));
  for (const f of [{ q: 'sun' }, { type: 'puzzle' }, { levels: ['diff_1'] }, { tag: 'variety' }, { length: 'short' }, { finished: true }]) assert.ok(!matches(h, { ...none, ...f }));
});

test('the best need more than one happy vote', () => {
  const h = (name, rating, votes) => ({ name, votes, score: score(rating, votes), downloads: 1 });
  const list = [h('one vote', 5, 1), h('bad', 2.5, 28), h('loved', 4.8, 15), h('good', 4.2, 5), h('unrated', 0, 0)].sort(sorters.best);
  assert.deepEqual(list.map((x) => x.name), ['loved', 'good', 'bad', 'one vote', 'unrated']);
});

test('the Christmas list leaves the other holidays out', () => {
  const h = (name, tags = [], description = '') => isChristmas({ name, tags, description });
  assert.ok(h('Santa in trouble') && h('Snow', ['christmas']) && h('Gift', ['holiday'], 'Made for Christmas'));
  assert.ok(!h('The Halloween Island', ['holiday'], 'Boo') && !h('Pride', ['holiday']));
});

test('gamepads: buttons, sticks and hats become the same twelve buttons', () => {
  const pad = (o) => ({ id: 'x', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), ...o });
  const on = (p, i) => { p.buttons[i] = { pressed: true, value: 1 }; return p; }, now = (p, saved) => [...pressed(p, bindings(p, saved))].sort();
  assert.deepEqual(now(on(pad(), 0)), ['b']); assert.deepEqual(now(on(pad(), 0), { b: 'b1', a: 'b0' }), ['a']);
  assert.deepEqual(now(pad({ axes: [-1, .9, 0, 0] })), ['down', 'left']);
  const hat = (v) => now(pad({ mapping: '', axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, v] }));
  assert.deepEqual([hat(-1), hat(-5 / 7), hat(1 / 7), hat(1), hat(9 / 7), hat(0)], [['up'], ['right', 'up'], ['down'], ['left', 'up'], [], []]);
  for (const bad of ['b', 'b123', 'a1', 'h9:1', 3, '__proto__']) assert.ok(!isInput(bad));
});

test('gamepads: they are called by their name and their mode', () => {
  const of = (id, mapping = 'standard') => { const d = describe({ id, mapping }); return [d.name, d.mode, d.kind]; };
  assert.deepEqual(of('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), ['Xbox 360 Controller', 'XInput', 'xbox']);
  assert.deepEqual(of('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), ['Wireless Controller', 'Standard', 'playstation']);
  assert.deepEqual(of('057e-2009-Pro Controller'), ['Pro Controller', 'Standard', 'nintendo']);
  assert.deepEqual(of('USB Gamepad (Vendor: 0079 Product: 0011)', ''), ['USB Gamepad', 'Generic', '']);
  assert.equal(inputName({ id: '057e-2009-Pro Controller', mapping: 'standard' }, 'b0'), 'B');
});

test('carols: the tune and the chords last the same', () => {
  for (const c of CAROLS) {
    const beats = parse(c.tune).reduce((n, x) => n + x.beats, 0), bars = c.chords.split(' ').length * c.meter;
    assert.ok(Math.abs(beats - c.pickup - bars) <= c.pickup, `${c.name}: ${beats} beats, ${bars} in bars`);
    assert.ok(compose(c).every((e) => e.t >= 0 && (e.voice === 'bells' || (e.f > 40 && e.f < 3000))), c.name);
  }
});

test('logbook: December goes first, and merging twice changes nothing', () => {
  const log = {};
  tick(log, '1', { name: 'One', id: 1, authors: ['A', 'B'] }, 60, '2026-12-24'); tick(log, '1', { name: 'One', id: 1 }, 30, '2026-12-24');
  tick(log, '1', { name: 'One', id: 1 }, 10, '2026-03-01'); tick(log, '2', { name: 'Two' }, 10, '2025-12-31');
  assert.deepEqual(years(log), ['2026', '2025']);
  const y = yearOf(log, '2026'); assert.deepEqual([y.december.length, y.december[0].seconds, y.rest[0].seconds], [1, 90, 10]);
  assert.deepEqual(merge(merge({}, log), log), log);
  const odd = JSON.parse('{"__proto__":{"name":"x","days":{"2026-01-01":5}},"9":{"name":"n","days":{"nope":1,"2026-01-01":-4}},"8":null}');
  assert.deepEqual(merge({}, odd)['9'].days, {}); assert.equal({}.days, undefined);
});

test('backup: everything comes back, and nothing else gets in', async () => {
  const fake = (o) => { const m = new Map(Object.entries(o)); return { m, keys: async () => [...m.keys()], get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v) }; };
  const u8 = (...a) => Uint8Array.from(a), key = '5:a/First: one.bps';
  const db = fake({ rom: u8(9, 9), cfg: {}, folder: {}, [`sram:${key}`]: u8(1, 2), [`state:${key}:3`]: { state: u8(3), thumb: u8(4), at: 7 }, [`patch:${key}`]: u8(5), 'sram:gone': u8(6) });
  const recent = [{ key, hack: { id: 5, name: 'A / <b>', authors: ['Z'], images: ['https://dl.smwcentral.net/image/1.png', 'https://evil.example/x'], junk: 1 } }];
  const zip = await pack(db, { recent, log: {}, cfg: { filter: 'crt' } }), b = unpack(zip);
  assert.deepEqual([...b.values.keys()].sort(), [`patch:${key}`, 'sram:gone', `sram:${key}`, `state:${key}:3`].sort());
  assert.deepEqual(b.recent[0].hack, { id: 5, name: 'A / <b>', authors: ['Z'], images: ['https://dl.smwcentral.net/image/1.png'] });
  const empty = fake({}); assert.deepEqual(await conflicts(empty, b), []); await restore(empty, b);
  assert.deepEqual([...empty.m.get(`state:${key}:3`).state], [3]); assert.equal(empty.m.get('rom'), undefined);
  assert.deepEqual(await conflicts(fake({ 'sram:gone': u8(0) }), b), ['sram:gone']);
  const bad = zipSync({ 'exit97.json': new TextEncoder().encode(JSON.stringify({ app: 'exit97', version: 1, items: [{ key: 'rom', file: 'x' }, { key: 'sram:1', file: 'missing' }] })), x: u8(1) });
  assert.equal(unpack(bad).values.size, 0);
  assert.throws(() => unpack(zipSync({ a: u8(1) })), /not an Exit 97 backup/);
});

test('sound: the reserve grows when it runs dry, refills, and ignores a pause', () => {
  const p = new Pace(), rate = 48000, piece = 800, first = p.reserve;
  let now = 0, end = 0, gaps = 0;
  const run = (seconds, stall = 0) => { for (const until = now + seconds; now < until; now += piece / rate) { const { at, length } = p.next(now, piece, rate); assert.ok(at >= end - 1e-9); if (at > end + 1e-9) gaps++; end = at + length / rate; } now += stall; };
  run(5); assert.equal(gaps, 1); assert.equal(p.reserve, first);        // only the start
  run(5, .06); run(20); assert.equal(gaps, 2); assert.ok(p.reserve > first);
  for (let i = 0; i < 6; i++) run(5, .05);                              // the same machine keeps stalling
  const before = gaps; for (let i = 0; i < 6; i++) run(5, .05);
  assert.equal(gaps, before, 'the reserve now covers the stalls');
  const size = p.reserve; run(1, 3); run(1); assert.equal(p.reserve, size);
});

test('sound: a stretched piece keeps its shape and its seam', () => {
  const wave = Float32Array.from({ length: 480 }, (_, i) => Math.sin((i + 1) / 20)), out = new Float32Array(487);
  assert.equal(stretch(wave, out, 0), wave.at(-1)); assert.ok(Math.abs(out.at(-1) - wave.at(-1)) < 1e-6);
  let last = 0; for (const v of out) { assert.ok(Math.abs(v - last) < .06); last = v; }
  const same = new Float32Array(480); stretch(wave, same, 0); assert.ok(same.every((v, i) => Math.abs(v - wave[i]) < 1e-6));
});

test('the local server finds the page and stays inside public', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const get = (p) => fetch(`http://127.0.0.1:${server.address().port}${p}`);
  assert.match(await (await get('/')).text(), /<title>Exit 97/);
  assert.equal((await get('/js/app.js')).headers.get('content-type'), 'text/javascript');
  for (const p of ['/..%2fpackage.json', '/..%5cpackage.json', '/%5c..%5cpackage.json', '/nope']) assert.equal((await get(p)).status, 404, p);
  server.close(); server.closeAllConnections();
});
