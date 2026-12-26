// Screenshots of the hub from each camera: node tools/hub.mjs <out-prefix> <shot[:seconds]>...
import { serve, open } from './shot.mjs';
const [out, ...shots] = process.argv.slice(2); const s = await serve(); const { b, p } = await open(`http://127.0.0.1:${s.address().port}/index.html?quality=${process.env.Q || 'high'}`, { w: 1280, h: 720 });
await p.waitForFunction('window.app?.hub?.crew?.length>3&&window.app.hub.ready', null, { timeout: 100000 }); await p.waitForTimeout(500); await p.evaluate(() => { app.manual = true; });
for (const q of shots) { const [n, t] = q.split(':'); const r = await p.evaluate(([n, t]) => { const h = app.hub; h.go(n, true); if (n === 'loadout') h.show('warden', { optic: 'holo' }); for (let i = 0; i < 12; i++) { h.fx.update(.1, h.cam.position); } h.cam.fov = 46; const T = +t || 1; for (const r of [h.hero, ...h.crew]) for (let i = 0; i < T * 20; i++) r.update(.05); for (let i = 0; i < 4; i++) h.frame(.4); return app.pipe.r.info.render; }, [n, t]); console.log(n, JSON.stringify(r)); await p.screenshot({ path: `${out}_${n}.png` }); }
await b.close(); s.close(); process.exit(0);
