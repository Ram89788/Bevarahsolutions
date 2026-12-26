// Shows the website on your own computer. Run: npm start
// Then open http://localhost:3000. Save a file and refresh the page to see the change.
// Uses the same settings (page addresses, security headers) as Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = join(fileURLToPath(new URL('.', import.meta.url)), 'artifacts', 'bevarah-solutions');
const pub = join(site, 'public');
const port = Number(process.env.PORT) || 3000;
const settings = JSON.parse(await readFile(join(site, 'vercel.json'), 'utf8'));
const headers = Object.fromEntries(settings.headers[0].headers.map((h) => [h.key, h.value]));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8'
};

async function api(name, req, url) {
  const handlers = await import(pathToFileURL(join(site, 'api', name + '.mjs')));
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const handler = handlers[req.method];
  if (!handler) return new Response('Method not allowed', { status: 405 });
  return handler(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:' + port);
  try {
    const move = settings.redirects.find((r) => r.source === url.pathname);
    if (move) { res.writeHead(307, { Location: move.destination + url.search }); res.end(); return; }
    const call = url.pathname.match(/^\/api\/([a-z]+)$/);
    if (call) {
      const r = await api(call[1], req, url);
      res.writeHead(r.status, { ...headers, ...Object.fromEntries(r.headers) });
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    let path = normalize(join(pub, decodeURIComponent(url.pathname)));
    if (path !== pub + sep && !path.startsWith(pub + sep)) throw Object.assign(new Error('outside'), { code: 'ENOENT' });
    if (url.pathname === '/') path = join(pub, 'index.html');
    else if (!extname(path)) path += '.html';
    const body = await readFile(path);
    res.writeHead(200, { ...headers, 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch (e) {
    const missing = ['ENOENT', 'EISDIR', 'ERR_MODULE_NOT_FOUND'].includes(e.code);
    if (!missing) console.error(e);
    res.writeHead(missing ? 404 : 500, { 'Content-Type': 'text/plain' });
    res.end(missing ? 'Page not found' : 'Something went wrong. See the terminal.');
  }
}).listen(port, '127.0.0.1', () => console.log('Your website: http://localhost:' + port + '\nPress Ctrl+C to stop.'));
