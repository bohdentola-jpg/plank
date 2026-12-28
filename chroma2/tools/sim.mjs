// Fast playthrough checks: load a page, step the game logic without drawing, then take stills.
//   node chroma2/tools/sim.mjs "quick&stage=terminal&autoplay&skipintro" out "step 20; shot a; eval JSON.stringify(...); step 30; shot b"
// Commands (separated by ;;): step S | shot name | eval JS | wait MS | key Code | w WxH
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../..', import.meta.url)), qaDir = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qaDir, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => { try { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const d = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => server.listen(0, r));
const [query = 'plaza', out = 'sim', script = 'step 5;; shot a', ...rest] = process.argv.slice(2), opt = (n, d) => { const i = rest.indexOf('--' + n); return i >= 0 ? rest[i + 1] : d; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(opt('phone') ? { ...devices['iPhone 13 landscape'], deviceScaleFactor: 1 } : { viewport: { width: +opt('w', 1280), height: +opt('h', 720) } });
const page = await ctx.newPage(); let bad = 0;
const seed = +opt('seed', 7);
await page.addInitScript((s) => { let x = (s >>> 0) || 1; Math.random = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; const raf = window.requestAnimationFrame.bind(window); window.__q = []; window.__free = true; window.requestAnimationFrame = (f) => (window.__free ? raf(f) : (window.__q.push(f), 1)); }, seed);
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) { bad++; if (bad < 8) console.log('[error]', m.text().slice(0, 900)); } });
page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')); });
await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
const T0 = Date.now(); await page.goto(`http://127.0.0.1:${server.address().port}/chroma2/index.html?${query}&nonews`);
const okLoad = await Promise.race([page.waitForFunction(() => window.__chroma?.mode && !window.__chroma.loadingNow, null, { timeout: 60000 }).then(() => true, () => false), (async () => { while (!bad) await new Promise((r) => setTimeout(r, 300)); return false; })()]);
if (!okLoad) { console.log('NOT LOADED'); await browser.close(); process.exit(1); }
await page.evaluate(() => { window.__free = false; });
console.log('loaded', ((Date.now() - T0) / 1000).toFixed(1) + 's');
for (const c of script.split(';;').map((s) => s.trim()).filter(Boolean)) {
  const [op, ...a] = c.split(' '), arg = a.join(' ');
  if (op === 'step') { const t = Date.now(); const ms = await page.evaluate((s) => { const A = window.__chroma, dt = 1 / 60, n = Math.round(s * 60); let worst = 0; const t0 = performance.now(); for (let i = 0; i < n && A.mode && !A.loadingNow; i++) { A.input.poll(); const t = performance.now(); A.mode.update(dt); worst = Math.max(worst, performance.now() - t); A.touchUI.update(); A.input.endFrame(); } return [((performance.now() - t0) / n).toFixed(2), worst.toFixed(1)]; }, +arg); console.log(`step ${arg}s took ${((Date.now() - t) / 1000).toFixed(1)}s, ms/update avg,max`, ms.join(',')); }
  else if (op === 'shot') { await page.evaluate(() => { const A = window.__chroma; A.mode?.render(1 / 60); A.mode?.render(1 / 60); }); await page.screenshot({ path: join(qaDir, `${out}_${arg}.png`), timeout: 60000 }); console.log('saved', `${out}_${arg}.png`); }
  else if (op === 'eval') { try { console.log('[eval]', await page.evaluate(arg)); } catch (e) { bad++; console.log('[eval error]', e.message.slice(0, 500)); } }
  else if (op === 'wait') await page.waitForTimeout(+arg);
  else if (op === 'free') await page.evaluate(() => { window.__free = true; const q = window.__q.splice(0); q.forEach((f) => requestAnimationFrame(f)); });
  else if (op === 'key') await page.keyboard.press(arg);
  else if (op === 'click') await page.click(arg, { timeout: 4000 }).catch((e) => { bad++; console.log('[click failed]', arg, e.message.split('\n')[0]); });
}
console.log(bad ? `ERRORS: ${bad}` : 'no errors'); await browser.close(); server.close(); process.exit(bad ? 1 : 0);
