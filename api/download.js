// Streams a patch zip to the browser, since dl.smwcentral.net does not allow CORS.
// Takes an id and a file name, never a URL, so it cannot be used as an open proxy.
export async function GET(request) {
  const p = new URL(request.url).searchParams;
  const id = p.get('id') ?? '';
  const file = p.get('file') ?? '';
  if (!/^\d{1,9}$/.test(id) || !/^[^/\\]{1,200}\.zip$/i.test(file)) {
    return Response.json({ error: 'Invalid parameters' }, { status: 400 });
  }
  const fail = (status, error) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  try {
    const up = await fetch(`https://dl.smwcentral.net/${id}/${encodeURIComponent(file)}`, {
      headers: { 'User-Agent': 'exit97-player/0.1' },
    });
    if (!up.ok) return fail(up.status === 404 ? 404 : 502, `SMW Central answered ${up.status}`);
    if (!/zip|octet-stream/.test(up.headers.get('content-type') ?? '')) return fail(502, 'SMW Central did not return a zip');
    return new Response(up.body, {
      headers: {
        'Content-Type': 'application/zip',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    console.error(e);
    return fail(502, 'The patch could not be downloaded');
  }
}
