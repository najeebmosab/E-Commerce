// Serves the production build the way the real host must: files, the application for every other
// page address, and the API's security headers. There is no API: it answers "not signed in".
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../frontend/dist/e-ecommerc-web/browser/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain',
};
// The same policy as SecurityHeadersMiddleware in the API.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

if (!existsSync(join(root, 'index.html'))) {
  throw new Error('No production build. Run "npm run build" in frontend/ first.');
}

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  response.setHeader('Content-Security-Policy', CSP);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (path.startsWith('/api/')) {
    response.writeHead(401, { 'Content-Type': 'application/problem+json' }).end('{"status":401}');
    return;
  }
  let file = normalize(join(root, path));
  const isFile = file.startsWith(root) && existsSync(file) && statSync(file).isFile();
  if (!isFile) {
    if (extname(path)) {
      response.writeHead(404).end();
      return;
    }
    file = join(root, 'index.html');
  }
  response
    .writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
    .end(readFileSync(file));
}).listen(4300, '127.0.0.1');
