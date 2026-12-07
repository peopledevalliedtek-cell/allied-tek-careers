import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createGas } from './gas-mock.mjs';
const g = createGas(), root = new URL('./dist-e2e/', import.meta.url).pathname;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff' };
http.createServer((req, res) => {
  if (req.url === '/api') { let b = []; req.on('data', d => b.push(d)); req.on('end', () => res.end(g.post(Buffer.concat(b).toString()))); return; }
  let p = path.join(root, path.normalize(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.setHeader('content-type', types[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(res);
}).listen(4173);
