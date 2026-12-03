// Returning-user scenarios with seeded history: angry Dewey at 4 PM, populated trends, offline reload, small phone.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || 'shots';
const URL = process.env.SIP_URL || 'http://localhost:8770/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

function seed(hourNow) {
  const id = 'seeduser1';
  const now = new Date(2026, 11, 3, hourNow, 0, 0);
  const logs = [];
  for (let d = 9; d >= 1; d--) {
    const day = new Date(now); day.setDate(day.getDate() - d);
    const n = d === 4 ? 5 : 9 + (d % 3);
    for (let i = 0; i < n; i++) { const t = new Date(day); t.setHours(8 + i, 15 * (i % 4), 0, 0); logs.push({ id: `l${d}-${i}`, t: t.getTime(), ml: 300, type: i % 4 === 1 ? 'coffee' : 'water' }); }
  }
  const t = new Date(now); t.setHours(9, 10); logs.push({ id: 'today1', t: t.getTime(), ml: 250, type: 'water' });
  const data = {
    v: 1, onboarded: true, createdAt: now.getTime() - 10 * 864e5,
    profile: { name: 'Bo', handle: 'bo62', sex: 'male', age: 28, heightCm: 180, weightKg: 75, wake: '07:00', sleep: '23:00', avatar: { color: '#2E8CFF', acc: 'none' } },
    answers: { job: 'desk', workoutFreq: 'often', workoutIntensity: 'moderate', workoutMinutes: 45, climate: 'mild', diet: ['balanced'], caffeine: 1, alcohol: 'never', special: 'none' },
    goal: { target: 2700, min: 2200, max: 3250, parts: [], workoutDayExtra: 450, custom: false }, dayGoals: {}, logs,
    settings: { units: 'ml', heightUnit: 'cm', weightUnit: 'kg', theme: 'auto', accent: 'ocean', sound: true, haptics: true, strictness: 'unhinged', notifications: false, bottle: { cap: 'coral', liquid: 'water' }, presets: [150, 250, 500] },
    social: { code: 'K7QPM', friends: ['m0', 'm1', 'm2', 'm5'], pending: [], splashes: {}, splashCount: 0, league: { tier: 1, week: '2026-11-30', results: [] } },
    achievements: { first: now.getTime() - 9 * 864e5, goal1: now.getTime() - 9 * 864e5, streak3: now.getTime() - 6 * 864e5 }, seen: { installHint: 1 },
  };
  return { id, now, data };
}

async function run(name, { hour = 16, viewport = { width: 390, height: 844 }, dark = false, steps }) {
  const { id, now, data } = seed(hour);
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, colorScheme: dark ? 'dark' : 'light' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.clock.install({ time: now });
  await page.addInitScript(({ id, data }) => {
    if (localStorage.getItem('sip.session.v1')) return;
    localStorage.setItem('sip.accounts.v1', JSON.stringify({ 'bo@example.com': { id, email: 'bo@example.com', name: 'Bo', salt: 's', hash: 'x', createdAt: data.createdAt } }));
    localStorage.setItem('sip.session.v1', JSON.stringify({ id, email: 'bo@example.com' }));
    localStorage.setItem(`sip.user.${id}.v1`, JSON.stringify(data));
    localStorage.setItem('sip.lastLaunchDay', '2026-12-03'); localStorage.setItem('sip.launches', '5');
  }, { id, data });
  await page.goto(URL);
  await steps(page, async (s) => page.screenshot({ path: `${OUT}/${name}-${s}.png` }), ctx);
  console.log(name, errors.length ? '\n  ' + errors.join('\n  ') : 'OK (no console errors)');
  await ctx.close();
}

await run('angry', { hour: 16, steps: async (page, shot) => {
  await page.clock.runFor(1600); await page.waitForTimeout(400);
  await page.clock.runFor(1500); await page.waitForTimeout(300); // short splash + intervention delay
  await page.clock.runFor(1200); await page.waitForTimeout(800);
  await shot('intervention');
  await page.locator('button:has-text("Fine. I’ll drink")').click();
  await page.clock.runFor(1500); await page.waitForTimeout(1200);
  await shot('home');
  await page.locator('.tab:has-text("Trends")').click(); await page.clock.runFor(1000); await page.waitForTimeout(800);
  await shot('trends');
  await page.locator('.seg button:has-text("Month")').click(); await page.clock.runFor(800); await page.waitForTimeout(500);
  await shot('month');
  await page.locator('.tab:has-text("Friends")').click(); await page.clock.runFor(1000); await page.waitForTimeout(800);
  await shot('friends');
  await page.locator('.splash-btn').first().click(); await page.clock.runFor(600); await page.waitForTimeout(300);
  await shot('splashed');
}});

await run('evening-dark', { hour: 20, dark: true, steps: async (page, shot) => {
  await page.clock.runFor(4000); await page.waitForTimeout(1500);
  await page.keyboard.press('Escape'); await page.clock.runFor(600); await page.waitForTimeout(500);
  await shot('home');
  await page.locator('.tab:has-text("You")').click(); await page.clock.runFor(800); await page.waitForTimeout(600);
  await page.locator('.li:has-text("Bottle")').click(); await page.clock.runFor(800); await page.waitForTimeout(600);
  await shot('bottle-sheet');
}});

await run('se', { hour: 11, viewport: { width: 375, height: 667 }, steps: async (page, shot, ctx) => {
  await page.clock.runFor(3500); await page.waitForTimeout(1500);
  await shot('home');
  // offline reload via service worker
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload();
  await page.clock.runFor(3500); await page.waitForTimeout(1500);
  await shot('offline');
  await ctx.setOffline(false);
}});
await browser.close();
