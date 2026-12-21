// Drives the real game in headless Chromium: node deep-freight/tools/shots.cjs <outDir> [phone]
// THEMES=hotel,moon tours those floors instead of playing the shift
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..'), out = process.argv[2] || '.', phone = process.argv[3] === 'phone';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { try { const f = path.join(root, q.url.split('?')[0]); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); } catch { r.writeHead(404); r.end(); } }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 900, height: 540 } });
  // headless Chromium stops compositing while the pointer is captured, so play in drag-to-look mode
  await p.addInitScript(() => { Element.prototype.requestPointerLock = undefined; });
  let errs = 0; p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) { errs++; console.log(m.text()); } }); p.on('pageerror', (e) => { errs++; console.log('PAGEERROR', e.stack); });
  const pre = process.env.THEMES_ONLY ? 'x_' : phone ? 'm_' : '', shot = async (n) => { await p.evaluate(() => { __df.renderer.render(__df.scene, __df.cam); }); await p.screenshot({ path: path.join(out, pre + n + '.png') }); };
  const dog = setInterval(() => p.evaluate(() => JSON.stringify({ mode: __df.S.mode, open: __df.S.open, paused: __df.S.paused, t: __df.S.t, blind: __df.blind })).then((s) => console.log('state', s)).catch(() => {}), 12000); dog.unref();
  const act = async (a) => { await p.waitForSelector(`[data-act="${a}"]`, { timeout: 90000 }); await p.click(`[data-act="${a}"]`); };
  await p.goto(`http://localhost:${srv.address().port}/deep-freight/index.html?debug&blind`);
  await p.waitForSelector('[data-act=go]'); await p.waitForTimeout(3000); await shot('1title'); await act('go');
  await p.waitForSelector('.floor'); await p.waitForTimeout(1500); await shot('2choose');
  const floors = process.env.THEMES ? process.env.THEMES.split(',') : [];
  await act('1'); if (floors.length) await p.evaluate(() => { __df.quick = 1; }); await p.waitForFunction(() => __df.S.mode === 'floor' && __df.S.open === 1, null, { timeout: 90000, polling: 100 }); await p.waitForTimeout(500); await shot('3floor');
  // walk up to loot, pick up, throw, carry: through the real functions
  const got = await p.evaluate(async () => { const { S, P, grab, toss } = __df, log = [], w = (ms) => new Promise((r) => setTimeout(r, ms)); S.left = 999; S.total = 999;
    for (let n = 0; n < (__df.quick ? 0 : 6); n++) { const e = S.room.items.filter((i) => !i.vel).sort((a, b) => b.m.position.z - a.m.position.z)[0]; if (!e) break; P.x = e.m.position.x * .85; P.z = Math.min(-.7, e.m.position.z + 1.5); const dx = e.m.position.x - P.x, dz = e.m.position.z - P.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = -Math.atan2(1.5 - e.m.position.y - e.size.y / 2, Math.hypot(dx, dz)); await w(350); if (!S.target) { log.push('no target ' + e.it.name); e.m.position.z = -14; continue; } const name = S.target.it.name; grab(); if (n % 2) { P.x = 0; P.z = -4.5; P.yaw = Math.PI; P.pitch = .12; await w(250); toss(); await w(2600); } else { P.x = 0; P.z = 1; await w(350); } log.push(name + (S.cargo.some((c) => c.it.name === name) ? ' loaded' : ' MISSED')); } return log; });
  console.log(got); await p.evaluate(() => { const { P, S } = __df; P.x = 1.5; P.z = -7; P.yaw = Math.PI - .2; P.pitch = 0; }); await p.waitForTimeout(700); await shot('4cabview');
  await p.evaluate(() => { __df.P.x = 0; __df.P.z = 1.2; }); await p.waitForTimeout(400); await p.keyboard.press('q'); await p.evaluate(() => __df.shutDoors());
  await p.waitForSelector('.floor'); await p.waitForTimeout(2500); await shot('5cargo');
  for (const th of floors) { await p.evaluate((t) => { const { ride, D } = __df; const d = Math.max(3, D.THEMES[t].from > 60 ? 60 : D.THEMES[t].from); document.getElementById('ui').innerHTML = ''; __df.S.stops = 5; ride({ depth: d, theme: t, dark: t === 'office', tenants: t === 'museum' ? 1 : 0, water: t === 'pool', moon: t === 'moon' }); }, th); await p.waitForFunction(() => __df.S.mode === 'floor' && __df.S.open === 1, null, { timeout: 90000, polling: 100 }); await p.evaluate(() => { __df.S.left = 99; __df.P.z = -1.2; }); await p.waitForTimeout(600); await shot('f_' + th); await p.evaluate(() => { __df.P.z = 1; __df.P.x = 0; }); await p.waitForTimeout(200); await p.evaluate(() => __df.shutDoors()); await p.waitForSelector('.floor'); }
  if (floors.length) { console.log('toured', floors.join(), 'errors', errs); await b.close(); process.exit(errs ? 1 : 0); }
  await p.evaluate(() => { __df.S.cargo.push(...['safe', 'trunk'].map((id) => { const c = { ...__df.D.SEALED[id], sealed: true, depth: 9, theme: 'hotel', finish: 'plain', value: 500 }; return { it: c, m: __df.S.cargo[0].m.clone(), size: __df.S.cargo[0].size }; })); });
  await act('up'); await p.waitForSelector('.deal', { timeout: 90000 }); await p.waitForTimeout(1500); await shot('6sealed'); let n = 0, once = 0;
  while (!(await p.$('.ledger')) && n++ < 40) { await p.waitForTimeout(700); if (await p.$('[data-act=push]')) { if (!once++) { await p.waitForTimeout(1500); await shot('7deal'); await act('push'); } else await act('take'); } else if (await p.$('.deal [data-act=go]')) { if (await p.$('.sum')) await shot('8sum'); await act('go'); } }
  await p.waitForTimeout(1800); await shot('9shop'); await act('book'); await p.waitForTimeout(500); await shot('10book'); await act('go'); await p.waitForTimeout(300);
  console.log('cash', await p.evaluate(() => __df.save.run.cash), 'day', await p.evaluate(() => __df.save.run.day), 'errors', errs);
  await b.close(); srv.close(); process.exit(errs ? 1 : 0);
});
