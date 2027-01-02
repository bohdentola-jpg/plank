// Screenshots of goalball in headless Chromium, written to qa/ (git-ignored).
//   node tools/goalball-shot.mjs out.png [--w 390] [--h 844] [--run "js to evaluate"] [--sim seconds]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../goalball', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
export const server = createServer(async (q, r) => {
  try { const p = q.url.split('?')[0], f = p === '/' ? '/index.html' : p; const d = await readFile(join(root, f)); r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(d); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => server.listen(0, r));
const [out = 'goalball.png', ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: +opt('w', 390), height: +opt('h', 844) }, deviceScaleFactor: +opt('scale', 1), hasTouch: true });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log(m.type(), m.text()); });
page.on('pageerror', (e) => console.log('PAGEERROR', e.stack));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.goalball?.screen === 'home', null, { timeout: 60000 });
const run = opt('run', ''); if (run) console.log(await page.evaluate(run));
await page.waitForTimeout(+opt('wait', 600));
await mkdir('qa', { recursive: true });
await page.screenshot({ path: join('qa', out) });
await b.close(); server.close();
