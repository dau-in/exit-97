import { crc32, SMW_CRC } from '../public/js/bps.js';
export { crc32, SMW_CRC };

const num = (n) => { const o = []; for (;;) { const x = n % 128; n = Math.floor(n / 128); if (!n) { o.push(x | 128); return o; } o.push(x); n--; } };
const le = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];

// actions: [[cmd, len, extra]], where extra is bytes (TargetRead) or a relative offset (copies)
export function makeBps(source, target, actions) {
  const b = [...Buffer.from('BPS1'), ...num(source.length), ...num(target.length), ...num(0)];
  for (const [cmd, len, x] of actions) {
    b.push(...num((len - 1) * 4 + cmd));
    if (cmd === 1) for (const v of x) b.push(v);
    if (cmd >= 2) b.push(...num(Math.abs(x) * 2 + (x < 0 ? 1 : 0)));
  }
  b.push(...le(crc32(source)), ...le(crc32(target)));
  b.push(...le(crc32(Uint8Array.from(b))));
  return Uint8Array.from(b);
}

// Hand-written 512 KB LoROM with no Nintendo code: bumps a counter in SRAM, fills the
// screen with the given colour and records the pad.
export function testRom(color) {
  const r = new Uint8Array(0x80000);
  r.set([
    0x78, 0x18, 0xfb,             // sei; clc; xce
    0xe2, 0x20, 0xc2, 0x10,       // sep #$20; rep #$10
    0xa9, 0x80, 0x8d, 0x00, 0x21, // INIDISP: forced blank
    0x9c, 0x21, 0x21,             // CGADD = 0
    0xa9, color & 255, 0x8d, 0x22, 0x21, 0xa9, color >> 8, 0x8d, 0x22, 0x21,
    0xaf, 0x00, 0x00, 0x70, 0x1a, 0x8f, 0x00, 0x00, 0x70, // SRAM[0]++
    0xa9, 0x01, 0x8d, 0x00, 0x42, // auto joypad read
    0xa9, 0x0f, 0x8d, 0x00, 0x21, // screen on
    // loop: store pad 1 in SRAM[1..2] whenever something is held
    0xad, 0x12, 0x42, 0x29, 0x01, 0xd0, 0xf9,
    0xad, 0x18, 0x42, 0xf0, 0x04, 0x8f, 0x01, 0x00, 0x70,
    0xad, 0x19, 0x42, 0xf0, 0xeb, 0x8f, 0x02, 0x00, 0x70, 0x80, 0xe5,
  ]);
  r.set(Buffer.from('EXIT 97 TEST ROM     '), 0x7fc0);
  r.set([0x20, 0x02, 0x09, 0x01, 0x01, 0x33, 0x00], 0x7fd5); // LoROM+SRAM, 512K, 2K SRAM
  r.set([0x00, 0x80], 0x7ffc);
  return r;
}

// Counts its own frames in SRAM[0..1]: time, as the game sees it.
export function clockRom() {
  const r = testRom(0x03e0); r.fill(0xea, 0, 0x100);
  r.set([0x78, 0x18, 0xfb, 0xc2, 0x10, 0xe2, 0x20, 0xa9, 0x0f, 0x8d, 0x00, 0x21,
    0xad, 0x10, 0x42, 0x10, 0xfb, // wait for vblank, then SRAM[0..1]++
    0xc2, 0x20, 0xaf, 0x00, 0x00, 0x70, 0x1a, 0x8f, 0x00, 0x00, 0x70, 0xe2, 0x20, 0x80, 0xec]);
  return r;
}

// Sets 4 bytes so the CRC32 comes out as requested (CRC is affine, so solve 32 bits by elimination).
export function forceCrc(rom, want, at) {
  const r = rom.slice(); r.fill(0, at, at + 4);
  const base = crc32(r);
  const rows = [];
  for (let i = 0; i < 32; i++) {
    r[at + (i >> 3)] = 1 << (i & 7); rows.push([(crc32(r) ^ base) >>> 0, (1 << i) >>> 0]); r[at + (i >> 3)] = 0;
  }
  let t = (base ^ want) >>> 0, x = 0;
  for (let b = 31; b >= 0; b--) {
    const m = (1 << b) >>> 0, k = rows.findIndex((v) => (v[0] & m) >>> 0);
    const [v] = rows.splice(k, 1);
    for (const w of rows) if ((w[0] & m) >>> 0) { w[0] = (w[0] ^ v[0]) >>> 0; w[1] = (w[1] ^ v[1]) >>> 0; }
    if ((t & m) >>> 0) { t = (t ^ v[0]) >>> 0; x = (x ^ v[1]) >>> 0; }
  }
  r.set(le(x), at);
  return r;
}
