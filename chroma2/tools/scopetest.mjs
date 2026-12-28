// Charger scope test: drives the real controls (mouse, keyboard F, a fake gamepad's RT)
// with the Longshot in a CPU battle whose bots are switched off, and checks that holding
// fire charges and raises the scope (zoomed FOV, first-person camera, lens + reticle
// overlay, slower look, own model + laser hidden but the laser still flagged for other
// players), that a full charge flashes, that releasing fires a beam and lowers the scope,
// and that a charger whose def says `scope: false` (and a shooter) never scopes.
//   node chroma2/tools/scopetest.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../..', import.meta.url));
const qa = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qa, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => { try { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(await readFile(join(root, p))); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/chroma2/index.html`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.log('  [console]', m.text().slice(0, 200)); });
// a fake gamepad the test can press (navigator.getGamepads is polled every frame)
await page.addInitScript(() => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  window.__pad = { id: 'fake', connected: true, index: 0, axes: [0, 0, 0, 0], buttons, mapping: 'standard', timestamp: 0 };
  window.__padOn = false;
  navigator.getGamepads = () => (window.__padOn ? [window.__pad] : []);
});
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { if (ok) { pass++; console.log('  ok  ', name, extra); } else { fail++; console.log('  FAIL', name, extra); } };

await page.goto(`${base}?quick&skipintro&qa&fast&nonews&weapon=longshot&stage=terminal&mode=turf&time=600`);
await page.waitForFunction(() => window.__chroma?.mode?.constructor.name === 'Battle' && !window.__chroma.loadingNow);
await page.waitForFunction(() => window.__chroma.mode.state === 'play');
// a quiet range: bots off, the player can't be splatted, mouse captured
await page.evaluate(() => {
  const m = window.__chroma.mode;
  m.bots.length = 0;
  for (const f of m.world.fighters) { f.intent.fire = false; f.intent.mx = f.intent.mz = 0; }
  window.__keep = setInterval(() => { const p = window.__chroma.mode?.player; if (p) { p.invuln = 99; p.ink = Math.max(p.ink, 0.95); } }, 100);
  window.__chroma.input.locked = true;
  m.rig.pitch = -0.08;
});
await page.mouse.move(480, 270);
await page.waitForTimeout(500);

const probe = () => page.evaluate(() => {
  const m = window.__chroma.mode, p = m.player, el = document.getElementById('scope');
  return {
    charging: p.charging, charge: +p.charge.toFixed(2), scope: +m.rig.scope.toFixed(2), fov: +m.camera.fov.toFixed(1),
    camDist: +m.rig.camDist.toFixed(2), lens: +window.__chroma.post.uniforms.uScope.value.toFixed(2),
    overlay: !!el && el.classList.contains('on') && +el.style.opacity > 0.5, full: !!el && el.classList.contains('full'),
    model: p.model.root.visible, laser: !!p.laser?.visible, netCharging: !!(p.netPack()[9] & 16), lastFire: p.lastFire, time: p.time,
    beams: m.combat.beams.filter((b) => b.t > 0).length, ink: +p.ink.toFixed(3), reticleHidden: document.body.classList.contains('chroma-scoped'),
    read: el?.querySelector('.sc-read')?.textContent || '',
  };
});
const fullScope = () => page.waitForFunction(() => { const m = window.__chroma.mode; return m.player.charge >= 0.999 && m.rig.scope > 0.95; }, null, { timeout: 120000 });
const scopeDown = () => page.waitForFunction(() => { const m = window.__chroma.mode; return !m.player.charging && m.rig.scope < 0.03 && m.camera.fov > 55; }, null, { timeout: 120000 });

// how far one frame's 100 px of mouse motion turns the camera
const yawFor = () => page.evaluate(() => new Promise((res) => {
  const app = window.__chroma, rig = app.mode.rig;
  requestAnimationFrame(() => { const y0 = rig.yaw; app.input.mdx = 100; requestAnimationFrame(() => requestAnimationFrame(() => { res(Math.abs(rig.yaw - y0)); })); });
}));

console.log('-- before charging');
const s0 = await probe();
check('not scoped at rest', s0.scope === 0 && s0.fov > 60 && !s0.overlay && s0.model, JSON.stringify(s0));
const yaw0 = await yawFor();

console.log('-- mouse: hold LMB');
await page.mouse.down();
await page.waitForFunction(() => window.__chroma.mode.player.charging);
const flashSeen = page.waitForFunction(() => document.getElementById('scope')?.classList.contains('flash'), null, { timeout: 120000 }).then(() => true).catch(() => false);
await fullScope();
await page.waitForFunction(() => document.getElementById('scope')?.classList.contains('full'), null, { timeout: 30000 }).catch(() => {});
const s1 = await probe();
console.log('   ', JSON.stringify(s1));
check('charging raises the scope', s1.charging && s1.scope > 0.95, `scope=${s1.scope}`);
check('zoomed in to an 18-25 deg FOV', s1.fov >= 17 && s1.fov <= 25.5, `fov=${s1.fov}`);
check('camera slides into first person', s1.camDist < 0.2, `camDist=${s1.camDist}`);
check('lens drawn by the post pass', s1.lens > 0.95, `uScope=${s1.lens}`);
check('reticle overlay shown, normal reticle hidden', s1.overlay && s1.reticleHidden, s1.read);
check('own model + laser hidden while scoped', !s1.model && !s1.laser);
check('other players still see the laser (charging flag sent)', s1.netCharging);
check('full charge shows on the overlay and flashes', s1.full && await flashSeen);
check('range readout shows a distance', /\d+(\.\d)? m/.test(s1.read) || /NO TARGET/.test(s1.read), s1.read);
await page.screenshot({ path: join(qa, 'scope_charged.png') });
const yaw1 = await yawFor();
check('look is slower while scoped', yaw1 > 0 && yaw1 < yaw0 * 0.6, `unscoped ${yaw0.toFixed(4)} vs scoped ${yaw1.toFixed(4)} rad`);
await page.mouse.up();
await page.waitForFunction((t) => window.__chroma.mode.player.lastFire > t, s1.lastFire);
const s2 = await probe();
check('release fires a beam', s2.lastFire > s1.lastFire && s2.ink < s1.ink, `ink ${s1.ink} -> ${s2.ink}, beams=${s2.beams}`);
await scopeDown();
const s3 = await probe();
check('release lowers the scope and zooms out', s3.scope < 0.03 && s3.fov > 55 && !s3.overlay && s3.model && !s3.reticleHidden, JSON.stringify(s3));
await page.screenshot({ path: join(qa, 'scope_released.png') });

console.log('-- keyboard: hold F');
await page.waitForTimeout(800);
await page.keyboard.down('KeyF');
await fullScope();
const k1 = await probe();
check('F charges and raises the scope', k1.scope > 0.95 && k1.fov < 26, JSON.stringify({ scope: k1.scope, fov: k1.fov }));
await page.keyboard.up('KeyF');
await page.waitForFunction((t) => window.__chroma.mode.player.lastFire > t, k1.lastFire);
await scopeDown();
check('releasing F fires and lowers the scope', true);

console.log('-- gamepad: hold RT');
await page.waitForTimeout(800);
await page.evaluate(() => { window.__padOn = true; window.__pad.buttons[7].pressed = true; window.__pad.buttons[7].value = 1; });
await fullScope();
const g1 = await probe();
check('RT charges and raises the scope', g1.scope > 0.95 && g1.fov < 26, JSON.stringify({ scope: g1.scope, fov: g1.fov }));
// right stick looks slower too
const padYaw = await page.evaluate(() => new Promise((res) => {
  const rig = window.__chroma.mode.rig, y0 = rig.yaw; window.__pad.axes[2] = 0.8;
  setTimeout(() => { window.__pad.axes[2] = 0; res(Math.abs(rig.yaw - y0)); }, 600);
}));
check('right stick still aims while scoped', padYaw > 0.005, `turned ${padYaw.toFixed(3)} rad`);
await page.screenshot({ path: join(qa, 'scope_pad.png') });
await page.evaluate(() => { window.__pad.buttons[7].pressed = false; window.__pad.buttons[7].value = 0; });
await page.waitForFunction((t) => window.__chroma.mode.player.lastFire > t, g1.lastFire);
await scopeDown();
check('releasing RT fires and lowers the scope', true);
await page.evaluate(() => { window.__padOn = false; });

console.log('-- a charger with scope: false');
await page.evaluate(() => { const p = window.__chroma.mode.player; p.weapon = { ...p.weapon, scope: false }; });
await page.mouse.down();
await page.waitForFunction(() => window.__chroma.mode.player.charge >= 0.999);
await page.waitForTimeout(400);
const n1 = await probe();
check('no scope when the def opts out (laser still on)', n1.scope === 0 && n1.fov > 50 && !n1.overlay && n1.model && n1.laser, JSON.stringify({ scope: n1.scope, fov: n1.fov, laser: n1.laser }));
await page.mouse.up();
await page.waitForTimeout(600);

console.log('-- a shooter');
await page.evaluate(() => { window.__chroma.mode.player.setWeapon('spritzer'); });
await page.mouse.down();
await page.waitForTimeout(1500);
const sh = await probe();
await page.mouse.up();
check('shooters never scope', sh.scope === 0 && !sh.overlay, JSON.stringify({ scope: sh.scope }));

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`${pass} passed, ${fail} failed`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
