// Runs the whole game on this computer, room codes included: npm start [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { handle, memoryStore } from '../netlify/lib/room.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
export function serve(port = 8080, db = memoryStore()) {
  const s = http.createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x'); if (url.pathname === '/api/room') { const c = []; for await (const b of q) c.push(b); const a = await handle(new Request('http://x/api/room', { method: q.method, body: q.method === 'POST' ? Buffer.concat(c) : undefined }), db, process.env); r.writeHead(a.status, Object.fromEntries(a.headers)); return r.end(await a.text()); }
    const name = url.pathname === '/' ? '/index.html' : path.posix.normalize(url.pathname), file = name === '/vendor/three.module.js' ? path.join(root, '../vendor/three.module.js') : path.join(root, name);
    if (!/^\/(index\.html|style\.css|src\/[\w-]+\.js|vendor\/three\.module\.js)$/.test(name) || !fs.existsSync(file)) { r.writeHead(404); return r.end('Not found'); }
    let b = fs.readFileSync(file); if (name === '/index.html') b = b.toString().replace('"../vendor/', '"./vendor/'); r.writeHead(200, { 'content-type': T[path.extname(file)], 'cache-control': 'no-store' }); r.end(b);
  }); return new Promise((ok) => s.listen(port, () => ok(s)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +process.argv[2] || 8080; await serve(p); console.log(`Deep Freight is running at http://localhost:${p}\nOpen it in two windows to try online play with yourself. Ctrl+C stops it.`); }
