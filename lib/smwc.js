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

// A single perfect vote says little, so every hack starts out with a few average ones.
export const score = (rating, votes) => Math.round(((rating || 0) * (votes || 0) + 4 * 5) / ((votes || 0) + 5) * 1000) / 1000;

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
    votes: h.rating_count ?? 0,
    score: score(h.rating, h.rating_count),
    downloads: h.downloads,
    size: h.size,
    file: decodeURIComponent(new URL(h.download_url, 'https://dl.smwcentral.net').pathname.split('/').pop()),
    difficulty: h.fields?.difficulty || '',
    level: f.difficulty || '',
    types: f.type ?? [],
    demo: !!f.demo,
    type: h.fields?.type || '',
    length: h.fields?.length || '',
    exits: f.length ?? 0,
    sa1: !!f.sa1,
    description: f.description || '',
  };
}

const ORDER = { best: 'desc', date: 'desc', downloads: 'desc', name: 'asc' };
const TYPES = ['standard', 'kaizo', 'puzzle', 'tool_assisted'];
const TAGS = ['traditional', 'vanilla', 'exploration', 'gimmick', 'variety'];
const LENGTHS = { short: [0, 10], medium: [11, 40], long: [41, Infinity] };

// The API takes one request per second, so what needs several is kept while the function stays warm.
const kept = new Map();
async function keep(key, make) {
  const old = kept.get(key);
  if (old && Date.now() - old.at < 3600e3) return old.job;
  const job = make();
  kept.delete(key); kept.set(key, { at: Date.now(), job });
  if (kept.size > 20) kept.delete(kept.keys().next().value);
  job.catch(() => kept.get(key)?.job === job && kept.delete(key));
  return job;
}

// No single filter finds them all, so several are merged. The holiday tag is also for the other holidays.
const CHRISTMAS = [
  [['f[name]', 'christmas']],
  [['f[tags]', 'christmas']],
  [['f[name]', 'santa']],
  [['f[tags]', 'holiday']],
];
export const isChristmas = (h) => h.tags.some((t) => /christmas|xmas/i.test(t)) || /christmas|xmas|santa|holiday/i.test(h.name) || /christmas|xmas|santa claus|new year/i.test(h.description);
const christmasHacks = () => keep('christmas', async () => {
  const found = new Map();
  for (const [i, f] of CHRISTMAS.entries()) {
    if (i) await sleep(1050);
    for (const h of (await query(f)).data.map(slim)) if (isChristmas(h)) found.set(h.id, h);
  }
  return { of: found.size, hacks: [...found.values()] };
});

// The API cannot order by votes and their number, nor filter by length, so that is done here
// with the first few pages. For the best, those are the most played: nobody votes for the rest.
const PAGES = 4;
const several = (params) => keep(JSON.stringify(params), async () => {
  const hacks = [];
  let r;
  for (let n = 1; n <= PAGES && (!r || n <= r.last_page); n++) {
    if (r) await sleep(1050);
    r = await query([['n', n], ...params]);
    hacks.push(...r.data.map(slim));
  }
  return { of: r.total, hacks };
});

// The same filters the API applies, for lists put together here.
const inLength = (h, length) => !length || (h.exits >= LENGTHS[length][0] && h.exits <= LENGTHS[length][1]);
export const matches = (h, { q, type, levels, tag, length, finished }) =>
  (!q || h.name.toLowerCase().includes(q.toLowerCase())) && (!type || h.types.includes(type)) &&
  (!levels.length || levels.includes(h.level)) && (!tag || h.tags.includes(tag)) && inLength(h, length) && (!finished || !h.demo);

const few = (h) => h.votes < 3;
export const sorters = {
  best: (a, b) => few(a) - few(b) || b.score - a.score || b.downloads - a.downloads,
  date: (a, b) => b.date - a.date,
  downloads: (a, b) => b.downloads - a.downloads,
  name: (a, b) => a.name.localeCompare(b.name),
};

// Ids are shared by every section of the site, so anything that is not an SMW hack is refused.
export async function getHack(id) {
  const h = await call({ a: 'getfile', v: '2', id });
  return h?.section === 'smwhacks' ? slim(h) : null;
}

export async function search({ q = '', page = 1, order = 'best', type = '', difficulty = '', tag = '', length = '', finished = false, preset = '' }) {
  if (!Object.hasOwn(ORDER, order)) order = 'best';
  if (!Object.hasOwn(LENGTHS, length)) length = '';
  if (!TYPES.includes(type)) type = '';
  if (!TAGS.includes(tag)) tag = '';
  const levels = [...new Set(difficulty.match(/[1-7]/g))].sort().map((n) => `diff_${n}`);
  const list = (hacks, of) => ({ total: hacks.length, of, page: 1, pages: 1, hacks });

  if (preset === 'christmas') {
    const { hacks } = await christmasHacks(), found = hacks.filter((h) => matches(h, { q, type, levels, tag, length, finished })).sort(sorters[order]);
    return list(found, found.length);
  }

  const from = order === 'best' ? 'downloads' : order;
  const params = [['o', from], ['d', ORDER[from]], ...levels.map((v) => ['f[difficulty][]', v])];
  if (q) params.push(['f[name]', q]);
  if (type) params.push(['f[type][]', type]);
  if (tag) params.push(['f[tags]', tag]);
  if (finished) params.push(['f[demo]', '0']);
  if (preset === 'hof') params.push(['f[hof]', '1']);
  if (order === 'best' || length) {
    const { of, hacks } = await several(params);
    return list(hacks.filter((h) => inLength(h, length)).sort(sorters[order]).slice(0, 120), of);
  }
  const r = await query([['n', page], ...params]);
  return { total: r.total, page: r.current_page, pages: r.last_page, hacks: r.data.map(slim) };
}
