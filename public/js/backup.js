// A backup is an ordinary zip: saves as .srm files any emulator can read, states, patches,
// pictures, and a JSON file that says what is what. The ROM is never in it.
import { zipSync, unzipSync } from '../vendor/fflate.js';

export const INDEX = 'exit97.json';
const STATE = /^state:(.+):(\d)$/, KIND = /^(sram|patch|shot):(.+)$/s;
const FOLDER = { sram: ['saves', 'srm'], patch: ['patches', 'bps'], shot: ['pictures', 'png'] };
const MAX = 512 << 20;

export async function pack(db, { recent, log, cfg }) {
  const files = {}, items = [], numbers = new Map();
  const nameOf = (key) => {
    const hack = recent.find((r) => r.key === key)?.hack.name ?? log[key]?.name ?? 'hack';
    if (!numbers.has(key)) numbers.set(key, numbers.size + 1);
    return `${String(numbers.get(key)).padStart(3, '0')} ${hack.replace(/[^\w .,'!()-]+/g, '').trim().slice(0, 60)}`.trim();
  };
  const add = (path, data) => { files[path] = [data, { level: /png$/.test(path) ? 0 : 6 }]; return path; };
  for (const k of await db.keys()) {
    const state = STATE.exec(k), other = KIND.exec(k);
    if (state) {
      const s = await db.get(k), base = `states/${nameOf(state[1])} slot ${state[2]}`;
      items.push({ key: k, file: add(`${base}.state`, s.state), at: s.at, ...(s.thumb && { thumb: add(`${base}.png`, s.thumb) }) });
    } else if (other) {
      const [folder, ext] = FOLDER[other[1]];
      items.push({ key: k, file: add(`${folder}/${nameOf(other[2])}.${ext}`, await db.get(k)) });
    }
  }
  files[INDEX] = new TextEncoder().encode(JSON.stringify({ app: 'exit97', version: 1, at: Date.now(), items, recent, log, cfg }, null, 1));
  return zipSync(files);
}

const text = (v) => typeof v === 'string' ? v : '';
// The file may come from anywhere, so only the fields that are used get through, with the right type.
function cleanHack(h) {
  const out = { name: text(h.name) || 'Unnamed' };
  if (Number.isSafeInteger(h.id) && h.id > 0) out.id = h.id;
  for (const k of ['part', 'file', 'type', 'difficulty', 'length', 'description']) if (text(h[k])) out[k] = h[k];
  for (const k of ['date', 'rating']) if (Number.isFinite(h[k])) out[k] = h[k];
  if (h.sa1) out.sa1 = true;
  out.authors = Array.isArray(h.authors) ? h.authors.filter((a) => typeof a === 'string') : [];
  out.images = Array.isArray(h.images) ? h.images.filter((u) => /^https:\/\/dl\.smwcentral\.net\//.test(u)) : [];
  return out;
}

export function unpack(data) {
  let size = 0;
  const files = unzipSync(data, { filter: (f) => (size += f.originalSize) < MAX });
  if (!files[INDEX]) throw new Error('That is not an Exit 97 backup');
  const index = JSON.parse(new TextDecoder().decode(files[INDEX]));
  if (index.app !== 'exit97' || !Array.isArray(index.items)) throw new Error('That is not an Exit 97 backup');
  if (index.version > 1) throw new Error('That backup comes from a newer version');
  const values = new Map();
  for (const { key, file, thumb, at } of index.items) {
    const data = files[file];
    if (typeof key !== 'string' || !data) continue;
    if (STATE.test(key)) values.set(key, { state: data, thumb: files[thumb], at: Number(at) || 0 });
    else if (KIND.test(key)) values.set(key, data);
  }
  const recent = (Array.isArray(index.recent) ? index.recent : []).filter((r) => typeof r?.key === 'string' && r.hack).map((r) => ({ key: r.key, hack: cleanHack(r.hack) }));
  return { at: Number(index.at) || 0, values, recent, log: index.log ?? {}, cfg: index.cfg ?? {} };
}

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// Which saves and states would be lost if this backup were restored right now.
export async function conflicts(db, { values }) {
  const out = [];
  for (const [k, v] of values) {
    if (!/^(sram|state):/.test(k)) continue;
    const mine = await db.get(k);
    if (mine && !same(mine.state ?? mine, v.state ?? v)) out.push(k);
  }
  return out;
}
export async function restore(db, { values }, keepPatch = () => true) {
  for (const [k, v] of values) if (!k.startsWith('patch:') || keepPatch(k.slice(6))) await db.set(k, v);
}
