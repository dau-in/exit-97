import { getHack } from '../lib/smwc.js';

// One hack by id, in the same shape as a search, for shared links.
export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const fail = (status, error) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!/^\d{1,9}$/.test(id)) return fail(400, 'That link is not valid.');
  try {
    const hack = await getHack(id);
    if (!hack) return fail(404, 'That hack is not on SMW Central.');
    return Response.json({ total: 1, page: 1, pages: 1, hacks: [hack] }, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=21600, stale-while-revalidate=86400' },
    });
  } catch (e) {
    console.error(e);
    return fail(502, 'SMW Central is not answering. Try again in a few seconds.');
  }
}
