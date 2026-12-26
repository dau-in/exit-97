import { search } from '../lib/smwc.js';

export async function GET(request) {
  const p = new URL(request.url).searchParams;
  try {
    const result = await search({
      q: (p.get('q') ?? '').trim().slice(0, 80),
      page: Math.max(1, Math.min(500, parseInt(p.get('page'), 10) || 1)),
      order: p.get('order') ?? 'best',
      type: p.get('type') ?? '',
      difficulty: p.get('difficulty') ?? '',
      tag: p.get('tag') ?? '',
      length: p.get('length') ?? '',
      finished: p.get('finished') === '1',
      preset: p.get('preset') ?? '',
    });
    const ttl = result.of ? 21600 : 1800; // lists put together here cost several requests, and change slowly
    return Response.json(result, {
      headers: { 'Cache-Control': `public, max-age=60, s-maxage=${ttl}, stale-while-revalidate=86400` },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'SMW Central is not answering. Try again in a few seconds.' }, {
      status: 502, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
