// Minimal client for the public SMW Central API. Server side only: the API sends no CORS headers.
const API = 'https://www.smwcentral.net/ajax.php';
const HEADERS = { 'User-Agent': 'exit97-player/0.1', Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class UpstreamError extends Error {}

// The API allows roughly one request per second, so a 429 means wait and retry.
async function call(params, tries = 4) {
  const qs = new URLSearchParams(params);
  for (let i = 0; i < tries; i++) {
    const res = await fetch(`${API}?${qs}`, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (res.status !== 429) throw new UpstreamError(`SMW Central answered ${res.status}`);
    await sleep(Math.min(Number(res.headers.get('retry-after')) || 1, 3) * 1000 + 150);
  }
  throw new UpstreamError('SMW Central is rate limiting');
}

const query = (params) => call([['a', 'getsectionlist'], ['s', 'smwhacks'], ...params]);

// Only what the interface needs.
export function slim(h) {
  const f = h.raw_fields ?? {};
  return {
    id: h.id,
    name: h.name,
    authors: (h.authors ?? []).map((a) => a.name),
    date: h.time,
    tags: h.tags ?? [],
    images: (h.images ?? []).filter((u) => u.startsWith('https://dl.smwcentral.net/')),
    rating: h.rating,
    downloads: h.downloads,
    size: h.size,
    file: decodeURIComponent(new URL(h.download_url, 'https://dl.smwcentral.net').pathname.split('/').pop()),
    difficulty: h.fields?.difficulty || '',
    level: f.difficulty || '',
    types: f.type ?? [],
    demo: !!f.demo,
    type: h.fields?.type || '',
    length: h.fields?.length || '',
    sa1: !!f.sa1,
    description: f.description || '',
  };
}

const ORDER = { date: 'desc', downloads: 'desc', rating: 'desc', name: 'asc' };
const TYPES = ['standard', 'kaizo', 'puzzle', 'tool_assisted'];
const TAGS = ['traditional', 'vanilla', 'exploration', 'gimmick', 'variety'];

// No single filter finds them all, so several are merged.
const CHRISTMAS = [
  [['f[name]', 'christmas']],
  [['f[tags]', 'christmas']],
  [['f[name]', 'xmas']],
  [['f[name]', 'santa']],
];

// Merging takes one request per second, so the list is kept while the function stays warm.
let christmas = { at: 0, hacks: [] };
async function christmasHacks() {
  if (Date.now() - christmas.at < 3600e3) return christmas.hacks;
  const found = new Map();
  for (const [i, f] of CHRISTMAS.entries()) {
    if (i) await sleep(1050);
    for (const h of (await query(f)).data) found.set(h.id, slim(h));
  }
  christmas = { at: Date.now(), hacks: [...found.values()] };
  return christmas.hacks;
}

// The same filters the API applies, for lists put together here.
export const matches = (h, { q, type, levels, tag, finished }) =>
  (!q || h.name.toLowerCase().includes(q.toLowerCase())) && (!type || h.types.includes(type)) &&
  (!levels.length || levels.includes(h.level)) && (!tag || h.tags.includes(tag)) && (!finished || !h.demo);

const sorters = {
  date: (a, b) => b.date - a.date,
  downloads: (a, b) => b.downloads - a.downloads,
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  name: (a, b) => a.name.localeCompare(b.name),
};

// Ids are shared by every section of the site, so anything that is not an SMW hack is refused.
export async function getHack(id) {
  const h = await call({ a: 'getfile', v: '2', id });
  return h?.section === 'smwhacks' ? slim(h) : null;
}

export async function search({ q = '', page = 1, order = 'date', type = '', difficulty = '', tag = '', finished = false, preset = '' }) {
  if (!Object.hasOwn(ORDER, order)) order = 'date';
  if (!TYPES.includes(type)) type = '';
  if (!TAGS.includes(tag)) tag = '';
  const levels = [...new Set(difficulty.match(/[1-7]/g))].sort().map((n) => `diff_${n}`);

  if (preset === 'christmas') {
    const hacks = (await christmasHacks()).filter((h) => matches(h, { q, type, levels, tag, finished })).sort(sorters[order]);
    return { total: hacks.length, page: 1, pages: 1, hacks };
  }

  const params = [['n', page], ['o', order], ['d', ORDER[order]], ...levels.map((v) => ['f[difficulty][]', v])];
  if (q) params.push(['f[name]', q]);
  if (type) params.push(['f[type][]', type]);
  if (tag) params.push(['f[tags]', tag]);
  if (finished) params.push(['f[demo]', '0']);
  if (preset === 'hof') params.push(['f[hof]', '1']);
  const r = await query(params);
  return { total: r.total, page: r.current_page, pages: r.last_page, hacks: r.data.map(slim) };
}
