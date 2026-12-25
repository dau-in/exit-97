// Local server with no dependencies: serves public/ and runs the same api/ functions as Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import * as search from './api/search.js';
import * as download from './api/download.js';
import * as hack from './api/hack.js';

const ROOT = fileURLToPath(new URL('./public', import.meta.url));
const API = { '/api/search': search, '/api/download': download, '/api/hack': hack };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (API[url.pathname]) {
      const r = await API[url.pathname].GET(new Request(url));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      if (r.body) Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res);
      else res.end();
      return;
    }
    // URLs use forward slashes everywhere, Windows included
    const path = posix.normalize(decodeURIComponent(url.pathname)).replace(/\/$/, '/index.html');
    if (path.includes('\\')) throw new Error('No backslashes in a URL');
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404).end('404');
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT ?? 3000;
  server.listen(port, '127.0.0.1', () => console.log(`Exit 97 at http://localhost:${port}`));
}
