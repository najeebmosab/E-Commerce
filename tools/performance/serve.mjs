// The production frontend build with gzip, and the API behind the same address, for measuring.
import { createServer, request as forward } from 'node:http';
import { request as forwardSecure } from 'node:https';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../../frontend/dist/e-ecommerc-web/browser/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

createServer((incoming, response) => {
  const url = new URL(incoming.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const api = forwardSecure(
      { host: 'localhost', port: 7080, path: incoming.url, method: incoming.method,
        headers: incoming.headers, rejectUnauthorized: false },
      (reply) => {
        response.writeHead(reply.statusCode, reply.headers);
        reply.pipe(response);
      },
    );
    api.on('error', () => response.writeHead(502).end());
    incoming.pipe(api);
    return;
  }
  let file = normalize(join(root, decodeURIComponent(url.pathname)));
  if (!(file.startsWith(root) && existsSync(file) && statSync(file).isFile())) {
    file = join(root, 'index.html');
  }
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const zip = /text|json|javascript|svg/.test(type);
  const body = readFileSync(file);
  response.writeHead(200, { 'Content-Type': type, ...(zip ? { 'Content-Encoding': 'gzip' } : {}) });
  response.end(zip ? gzipSync(body) : body);
}).listen(4300, '127.0.0.1');
