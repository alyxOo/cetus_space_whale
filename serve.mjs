// A tiny web server for trying the game on your own machine: npm start, then open http://localhost:8080
// PORT=9000 npm start takes another port, PORT=0 any that is free
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css' };
const root = import.meta.dirname;
const server = createServer((request, response) => {
  const wanted = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const path = normalize(wanted.endsWith('/') ? wanted + 'index.html' : wanted).replace(/^(\.\.[/\\])+/, ''); // on Windows with other slashes
  const file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
server.listen(Number(process.env.PORT ?? 8080), () => console.log(`http://localhost:${/** @type {any} */ (server.address()).port}`));
