// Battle-mode test: runs short CPU matches (your Chromeleon on autoplay) in
// Zone Clash and Hue Hoops on several stages and checks that the mode really
// plays out: zones get captured and counts drop; the ball gets grabbed, thrown
// and scored often enough (Hue Hoops scoring should be frequent); every match
// ends with a result and the page throws no errors. Hue Hoops also gets a
// scripted check of the shot assist: the real controls throw from 9 m while
// facing an open hoop slightly off-centre, the HUD says SHOOT! and it scores,
// while a throw facing well away does not.
//   node chroma2/tools/modetest.mjs
//   node chroma2/tools/modetest.mjs --modes hoops --stages mesa --time 60 --retries 0
// Headless software rendering is slow, so it uses &sim (several simulation
// steps per rendered frame) and &fast (bigger dt cap).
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

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const modes = arg('modes', 'zones,hoops').split(',');
// two stages per mode by default (override with --stages a,b)
const STAGES = { zones: ['terminal', 'railyard'], hoops: ['skyline', 'gale'] };
const stagesFor = (mode) => (arg('stages', null) ? arg('stages').split(',') : STAGES[mode] || ['terminal']);
const TIME = +arg('time', '0'); // 0 = per-mode default (zones 90 s, hoops a full 180 s, to judge how often it scores)
const sim = +arg('sim', '6');
const skill = arg('skill', 'normal');
const RETRIES = +arg('retries', '1');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { if (ok) { pass++; console.log('  ok  ', name, extra); } else { fail++; console.log('  FAIL', name, extra); } };

const probe = () => {
  const m = window.__chroma.mode, r = m?.rules;
  if (!m || !r) return { state: m?.state || 'loading' };
  const o = { state: m.state, t: Math.round(m.timeLeft), mode: r.kind, stats: { ...r.stats } };
  if (r.kind === 'zones') Object.assign(o, { ctrl: r.ctrl, count: [r.count[1], r.count[2]].map((v) => +v.toFixed(1)), pen: [r.pen[1], r.pen[2]].map((v) => +v.toFixed(1)), cov: [r.cov[1], r.cov[2]].map((v) => +v.toFixed(2)), ot: r.ot });
  else Object.assign(o, { ball: ['reset', 'free', 'held'][r.ball.st], carrier: r.ball.carrier?.name || null, score: [r.score[1], r.score[2]], open: [r.hoops[1].open, r.hoops[2].open], prog: [r.hoops[1].prog, r.hoops[2].prog].map((v) => +v.toFixed(2)), ot: r.ot });
  return o;
};

if (modes.includes('hoops') && !process.argv.includes('--no-assist')) await shotAssist();

for (const mode of modes) {
  const time = TIME || (mode === 'hoops' ? 180 : 90);
  for (const stage of stagesFor(mode)) {
    // bot matches are random: if the mode never got going (no capture / no score),
    // play the stage once more; page errors and result checks are never retried
    for (let attempt = 1; attempt <= RETRIES + 1; attempt++) {
      const r = await playMatch(mode, stage, time, attempt);
      const progress = r.checks.filter((c) => c.progress);
      const retry = attempt <= RETRIES && progress.some((c) => !c.ok) && r.checks.every((c) => c.progress || c.ok);
      if (retry) { console.log(`   no ${mode === 'zones' ? 'capture' : 'score'} this time (${progress.filter((c) => !c.ok).map((c) => c.name).join(', ')}) -- playing ${stage} again`); continue; }
      for (const c of r.checks) check(c.name, c.ok, c.extra);
      break;
    }
  }
}

async function playMatch(mode, stage, time, attempt) {
  console.log(`-- ${mode} on ${stage} (${time}s match${attempt > 1 ? `, attempt ${attempt}` : ''})`);
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('  [console]', m.text().slice(0, 200)); });
  await page.goto(`${base}?quick&skipintro&qa&autoplay&fast&nonews&sim=${sim}&mode=${mode}&stage=${stage}&time=${time}&skill=${skill}`);
  await page.waitForFunction(() => window.__chroma?.mode?.constructor.name === 'Battle' && !window.__chroma.loadingNow, null, { timeout: 180000 });
  let last = null, minCount = 100, maxScore = 0, shot = false;
  const t0 = Date.now();
  for (;;) {
    await page.waitForTimeout(4000);
    const s = await page.evaluate(probe);
    if (s.mode) {
      last = s;
      if (s.count) minCount = Math.min(minCount, ...s.count);
      if (s.score) maxScore = Math.max(maxScore, ...s.score);
      console.log('   ', JSON.stringify(s));
    }
    if (!shot && s.state === 'play' && s.t < time * 0.55) { shot = true; await page.screenshot({ path: join(qa, `mode_${mode}_${stage}.png`) }); }
    if (s.state === 'results' || s.state === 'judge') break;
    if (Date.now() - t0 > 900000) { console.log('   timeout'); break; }
  }
  // the judge screen runs on timers, which crawl at headless frame rates
  await page.waitForFunction(() => document.querySelector('.overlay.results .rs-pct'), null, { timeout: 240000 }).catch(() => console.log('   (results screen did not appear in time)'));
  await page.waitForTimeout(1500);
  const res = await page.evaluate(() => ({ result: window.__chroma.mode.result, pct: document.querySelector('.rs-pct')?.textContent || null }));
  await page.screenshot({ path: join(qa, `mode_${mode}_${stage}_results.png`) });
  await page.close();
  const st = last?.stats || {};
  const checks = [];
  const add = (name, ok, extra, progress = false) => checks.push({ name: `${stage}: ${name}`, ok: !!ok, extra, progress });
  if (mode === 'zones') {
    add('zone captured', st.captures >= 1, `captures=${st.captures} neutrals=${st.neutrals}`, true);
    add('a count dropped', minCount < 100, `lowest count ${minCount}`, true);
  } else {
    add('ball grabbed', st.grabs >= 1, `grabs=${st.grabs}`);
    add('ball thrown', st.throws >= 1, `throws=${st.throws}`);
    add('a team scored', st.scores >= 1 && maxScore > 0, `scores=${st.scores} dunks=${st.dunks} best=${maxScore}`, true);
    const total = (res.result?.a || 0) + (res.result?.b || 0), need = Math.max(4, Math.round(10 * time / 180));
    add('scoring is frequent', total >= need, `${res.result?.a}-${res.result?.b} = ${total} points in a ${time}s match (need ${need}); scores=${st.scores} inbounds=${st.inbounds} opens=${st.opens}`, true);
  }
  add(`match ended with a ${mode} result`, res.result?.mode === mode && (res.result.winner === 1 || res.result.winner === 2), JSON.stringify(res));
  add(`results screen shows the ${mode === 'zones' ? 'counts' : 'score'}`, !!res.pct && /\d/.test(res.pct), String(res.pct));
  add('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  return { checks };
}
// Hue Hoops shot assist with the real controls (bots off, enemy hoop held open)
async function shotAssist() {
  console.log('-- hoops shot assist (skyline)');
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message); });
  await page.goto(`${base}?quick&skipintro&qa&fast&nonews&mode=hoops&stage=skyline&time=600`);
  await page.waitForFunction(() => window.__chroma?.mode?.state === 'play', null, { timeout: 240000 });
  // stand 9 m in front of the enemy hoop with the ball, facing it `off` radians off-centre
  const setup = (off) => page.evaluate((off) => {
    const app = window.__chroma, m = app.mode, r = m.rules, p = m.player, h = r.hoops[3 - p.team];
    m.bots.length = 0;
    for (const f of m.world.fighters) { f.intent.fire = false; f.intent.mx = f.intent.mz = 0; f.invuln = 99; }
    h.lockT = 0; h.counterUntil = r.time + 999; if (!h.open) r.setOpen(h, true);
    const P = p.pos.clone().set(h.rim.x + 0.7, 0, h.rim.z + h.dir * 9);
    P.y = m.world.level.heightAt(P.x, P.z).y;
    const yaw = Math.atan2(h.rim.x - P.x, h.rim.z - P.z) + off;
    p.place(P, yaw); m.rig.snap(p, yaw); m.rig.pitch = 0.05;
    if (r.ball.carrier !== p) { if (r.ball.carrier) r.release(r.ball.carrier); r.ball.st = 1; r.give(p); }
    r.ball.holdT = 0;
    app.input.locked = true;
    return { scores: r.stats.scores, me: r.score[p.team] };
  }, off);
  const throwIt = async () => { await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); };
  await page.mouse.move(400, 225); // (before the mouse counts as captured: a move afterwards would turn the camera)
  const s0 = await setup(0.12);
  await page.waitForTimeout(600);
  const prompt = await page.waitForFunction(() => document.querySelector('.mh-shoot.on.hot')?.textContent === 'SHOOT!', null, { timeout: 30000 }).then(() => true).catch(() => false);
  check('shot assist: SHOOT! prompt when lined up', prompt);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const gold = await page.evaluate(() => window.__chroma.mode.rules.assistK);
  await page.screenshot({ path: join(qa, 'hoops_shoot.png') });
  await page.mouse.up();
  const scored = await page.waitForFunction((n) => window.__chroma.mode.rules.stats.scores > n, s0.scores, { timeout: 60000 }).then(() => true).catch(() => false);
  check('shot assist: a slightly-off throw from 9 m scores', scored && gold > 0.5, `assist=${(+gold).toFixed(2)}`);
  // facing well away: no bending, no score
  await page.waitForTimeout(1500);
  const s1 = await setup(1.1);
  await page.waitForTimeout(600);
  await throwIt();
  await page.waitForTimeout(4000);
  const s2 = await page.evaluate(() => ({ scores: window.__chroma.mode.rules.stats.scores, k: window.__chroma.mode.rules.assistK }));
  check('shot assist: a throw facing away does not bend in', s2.scores === s1.scores && s2.k === 0, JSON.stringify(s2));
  check('shot assist: no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

console.log(`${pass} passed, ${fail} failed`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
