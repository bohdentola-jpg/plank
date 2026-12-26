// Click through every menu like a player would: node tools/menus.mjs <out-prefix>
import { serve, open } from './shot.mjs';
const out = process.argv[2], s = await serve(); const { b, p } = await open(`http://127.0.0.1:${s.address().port}/index.html?quality=low`, { w: 1280, h: 720 }); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.waitForFunction('window.app?.hub?.ready', null, { timeout: 60000 }); await p.waitForTimeout(1500);
const shot = async (n) => { await p.waitForTimeout(900); await p.screenshot({ path: `${out}_${n}.png` }); console.log(n, (await p.evaluate(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.innerText.replace(/\\s+/g,' ').slice(0,28)).join(' | ')`)).slice(0, 420)); };
await shot('splash'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.mouse.click(640, 600); await p.waitForTimeout(1600); await shot('main');
for (const n of ['story', 'online', 'loadout', 'operator', 'settings']) { await p.evaluate((n) => app.menus[n](), n); await p.waitForTimeout(1000); await shot(n); }
await b.close(); s.close(); process.exit(0);
