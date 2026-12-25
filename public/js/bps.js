// Base ROM checks and BPS patching.
export const SMW_CRC = 0xb19ed489; // Super Mario World (USA), 512 KB, headerless

const TABLE = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n >>> 0;
});
export function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Old .smc dumps carry a 512 byte copier header.
export function normalizeRom(bytes) {
  const rom = bytes.length % 1024 === 512 ? bytes.slice(512) : bytes;
  const crc = crc32(rom);
  return { rom, crc, ok: crc === SMW_CRC };
}

export function applyBps(patch, source) {
  const bad = (m) => { throw new Error(m); };
  if (patch.length < 19 || String.fromCharCode(...patch.subarray(0, 4)) !== 'BPS1') bad('This file is not a BPS patch');
  const end = patch.length - 12;
  const foot = new DataView(patch.buffer, patch.byteOffset + end, 12);
  if (crc32(patch.subarray(0, patch.length - 4)) !== foot.getUint32(8, true)) bad('The patch is damaged');
  if (crc32(source) !== foot.getUint32(0, true)) bad('The patch is for a different ROM');

  let p = 4;
  const num = () => {
    let data = 0, shift = 1;
    for (;;) {
      if (p >= end) bad('The patch is cut short');
      const x = patch[p++];
      data += (x & 0x7f) * shift;
      if (x & 0x80) return data;
      shift *= 128;
      data += shift;
    }
  };
  const srcSize = num(), outSize = num();
  const meta = num(); // on its own line: `p += num()` would read p before num() moves it
  p += meta;
  if (srcSize !== source.length) bad('The patch is for a different ROM');
  if (outSize > 16 * 1024 * 1024) bad('The patch builds a ROM that is too large');

  const out = new Uint8Array(outSize);
  let o = 0, srcRel = 0, outRel = 0;
  const rel = () => { const n = num(); return (n % 2 ? -1 : 1) * Math.floor(n / 2); };
  while (p < end) {
    const n = num(), cmd = n % 4, len = Math.floor(n / 4) + 1;
    if (o + len > outSize) bad('The patch is damaged');
    if (cmd === 0) { out.set(source.subarray(o, o + len), o); o += len; }
    else if (cmd === 1) { out.set(patch.subarray(p, p + len), o); p += len; o += len; }
    else if (cmd === 2) { srcRel += rel(); out.set(source.subarray(srcRel, srcRel + len), o); srcRel += len; o += len; }
    else { outRel += rel(); for (let i = 0; i < len; i++) out[o++] = out[outRel++]; } // may overlap itself
  }
  if (crc32(out) !== foot.getUint32(4, true)) bad('The patched ROM does not match its checksum');
  return out;
}
