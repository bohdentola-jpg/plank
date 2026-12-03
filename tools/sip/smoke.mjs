// End-to-end smoke test: sign up → onboarding → log drinks → visit every tab. Screenshots each step.
// Run: (cd sip && python3 -m http.server 8770) & node tools/sip/smoke.mjs [outdir]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || 'shots';
const URL = process.env.SIP_URL || 'http://localhost:8770/';
const mode = process.env.SIP_DESKTOP ? 'desktop' : 'phone';

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(mode === 'phone'
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: process.env.SIP_DARK ? 'dark' : 'light' }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: process.env.SIP_DARK ? 'dark' : 'light' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
let n = 0;
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${mode}-${String(++n).padStart(2, '0')}-${name}.png` }); };
const wait = (ms) => page.waitForTimeout(ms);
const tap = async (sel) => { await page.locator(sel).first().click(); };

await page.goto(URL);
await wait(3000); // splash
await shot('auth');
await page.fill('input[type=email]', 'test@example.com');
await tap('button:has-text("Continue")');
await wait(600);
await page.fill('input[name=name]', 'Bo');
await page.fill('input[name=password]', 'hunter2hunter2');
await shot('signup');
await tap('button:has-text("Create Account")');
await wait(1800);
await shot('hello');
await tap('button:has-text("Let’s do this")');
await wait(600);
await shot('basics');
await page.locator('.seg button', { hasText: /^Male$/ }).click();
await tap('button:has-text("Continue")');
await wait(700);
await shot('height');
// drag the vertical ruler up a bit
const r = await page.locator('.ruler.v').boundingBox();
if (r) { await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2 + 60, { steps: 8 }); await page.mouse.up(); await wait(900); }
await shot('height-dragged');
await tap('button:has-text("Continue")');
await wait(700);
await shot('weight');
await tap('button:has-text("Continue")');
await wait(600);
// quiz: click first option until schedule appears (multi-select needs Continue)
for (let i = 0; i < 12; i++) {
  if (await page.locator('text=When does your day start').count()) break;
  const multi = await page.locator('text=Pick all that apply').count();
  const opts = page.locator('.opt');
  const k = await opts.count();
  await opts.nth(Math.min(1, k - 1)).click();
  if (i === 1) await shot('quiz');
  if (multi) { await wait(200); await tap('button:has-text("Continue")'); }
  await wait(750);
}
await shot('schedule');
await tap('button:has-text("Calculate my water")');
await wait(1200);
await shot('calc');
await wait(2600);
await shot('result');
await tap('button:has-text("Looks good")');
await wait(700);
await shot('strictness');
await tap('.opt:has-text("Unhinged")');
await wait(300);
await tap('button:has-text("Start sipping")');
await wait(2500);
await shot('home-empty');
for (let i = 0; i < 3; i++) { await tap('.qa-btn >> nth=1'); await wait(900); }
await wait(1200);
await shot('home-logged');
await tap('.qa-custom');
await wait(700);
await shot('custom-sheet');
await page.keyboard.press('Escape');
await wait(500);
for (const t of ['Trends', 'Friends', 'You']) {
  await tap(`.tab:has-text("${t}")`);
  await wait(1200);
  await shot(t.toLowerCase());
}
await tap('.tab:has-text("Friends")');
await wait(500);
await tap('.btn:has-text("Add") >> nth=0');
await wait(400);
await tap('.btn:has-text("Add") >> nth=0');
await wait(800);
await shot('friends-added');
await tap('.seg button:has-text("League")');
await wait(900);
await shot('league');
console.log(errors.length ? errors.join('\n') : 'NO CONSOLE ERRORS');
await browser.close();
