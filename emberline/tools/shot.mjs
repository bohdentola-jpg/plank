// node tools/shot.mjs <map> "x,y,z>x,y,z" ...   -> /tmp shots via QA viewer
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
export const root = fileURLToPath(new URL('..', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
export async function serve() { const s = createServer(async (q, r) => { try { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const d = await readFile(join(root, p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } }); await new Promise((r) => s.listen(0, r)); return s; }
export async function open(url, { w = 1280, h = 720 } = {}) { const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1800)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900))); await p.goto(url); return { b, p }; }
if (process.argv[1].endsWith('shot.mjs')) {
  const [map, ...views] = process.argv.slice(2), out = process.env.OUT || '/tmp'; const s = await serve(); const { b, p } = await open(`http://127.0.0.1:${s.address().port}/tools/viewer.html?map=${map}`);
  await p.waitForFunction('window.ready', null, { timeout: 240000 }); console.log(map, JSON.stringify(await p.evaluate('info')), 'unreachable:', JSON.stringify(await p.evaluate('reach()')));
  let i = 0; for (const v of views) { const [c, a] = v.split('>').map((q) => q.split(',').map(Number)); console.log(JSON.stringify(await p.evaluate(([c, a]) => view(c, a), [c, a]))); await p.screenshot({ path: `${out}/${map}_${i++}.png` }); }
  await b.close(); s.close(); process.exit(0);
}
