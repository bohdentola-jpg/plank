// node tools/shot.cjs <page> <outdir> '<json list of {name, eval, wait}>' [w] [h]   — drives a page in headless Chromium and saves frames
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css' };
const [page = 'index.html', out = '.', list = '[]', w = '1280', h = '720'] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), f = p.startsWith('/scratch/') ? path.join(out, p.slice(9)) : path.join(root, p); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), pg = await b.newPage({ viewport: { width: +w, height: +h } }), t0 = Date.now(); let ready = false; const seen = new Set();
  if (process.env.INIT) await pg.addInitScript(process.env.INIT);
  const say = (s) => { s = s.slice(0, 1800); if (!seen.has(s) && seen.size < 14) { seen.add(s); console.log(s); } };
  pg.on('console', (m) => { if (!ready && m.type() === 'error' && /Error:/.test(m.text())) { console.log('FAIL before ready', m.text().slice(0, 900)); process.exit(1); } }); pg.on('console', (m) => (m.type() === 'error' || /THREE|^\[t\]/.test(m.text())) && say(`[${m.type()}] ${m.text()}`)); pg.on('pageerror', (e) => { say('[pageerror] ' + e.stack); if (!ready) { console.log('FAIL before ready'); process.exit(1); } }); pg.on('requestfailed', (q) => say('[failed] ' + q.url()));
  setTimeout(() => { console.log('FAIL overall time limit'); process.exit(1); }, +(process.env.LIMIT || 85) * 1000);
  try { await pg.goto(`http://127.0.0.1:${srv.address().port}/${page}`); await pg.waitForFunction('window.READY', null, { timeout: +process.env.BOOT || 55000, polling: 200 }); ready = true; console.log('ready', Date.now() - t0, 'ms');
    for (const s of JSON.parse(list)) { const v = s.eval ? await pg.evaluate(s.eval) : 0; if (s.eval && v !== undefined) console.log(s.name, JSON.stringify(v)); if (s.wait) await pg.waitForTimeout(s.wait); if (!s.noshot) await pg.screenshot({ path: path.join(out, s.name + '.png'), timeout: 90000 }); console.log(s.name, Date.now() - t0, 'ms'); } } catch (e) { console.log('FAIL', e.message.slice(0, 600)); }
  await b.close(); srv.close(); process.exit(0);
});
