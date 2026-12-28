// Still-frame looks, fast: node chroma2/tools/look.mjs "scene=kids&n=6" out view1,view2 [--pose run] [--w 1280 --h 720]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../..', import.meta.url)), qaDir = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qaDir, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => { try { const p = decodeURIComponent(req.url.split('?')[0]); const d = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => server.listen(0, r));
const [query, out, viewList, ...rest] = process.argv.slice(2), opt = (n, d) => { const i = rest.indexOf('--' + n); return i >= 0 ? rest[i + 1] : d; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +opt('w', 1280), height: +opt('h', 720) } });
let bad = 0;
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') { bad++; if (bad < 6) console.log('[error]', t.slice(0, 1600)); } else if (t.startsWith('[qa]')) console.log(t); });
page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')); });
await page.goto(`http://127.0.0.1:${server.address().port}/chroma2/qa.html?${query}`);
try { await page.waitForFunction('window.qaReady', null, { timeout: 70000 }); } catch { console.log('not ready'); }
if (opt('pose')) await page.evaluate((p) => qaPose(p), opt('pose'));
if (opt('eval')) console.log('[eval]', JSON.stringify(await page.evaluate(opt('eval'))));
for (const v of viewList.split(';').flatMap((s) => (s.startsWith('[') ? [s] : s.split(',')))) {
  const name = v.startsWith('[') ? JSON.parse(v) : v;
  const tris = await page.evaluate((n) => qaView(n), name).catch((e) => e.message.slice(0, 300));
  const f = `${out}_${v.startsWith('[') ? 'c' + Math.abs(v.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % 1000 : v}.png`;
  await page.screenshot({ path: join(qaDir, f), timeout: 60000 }); console.log('saved', f, 'tris', tris);
}
await browser.close(); server.close(); process.exit(0);
