// node tools/page.mjs <path?query> <out.png> [w] [h] : wait for window.ready, shoot
import { serve, open } from './shot.mjs';
const [path, out, w = 1600, h = 900] = process.argv.slice(2); const s = await serve(); const { b, p } = await open(`http://127.0.0.1:${s.address().port}/${path}`, { w: +w, h: +h }); await p.waitForFunction('window.ready', null, { timeout: 90000 }); console.log('info', await p.evaluate('window.info')); await p.screenshot({ path: out }); await b.close(); s.close(); process.exit(0);
