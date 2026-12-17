// Going Once × Midnight Frequency: race one of your cars for money.
// The race itself is Midnight Frequency, running in a frame on top of the
// game (Downtown Loop, wet and neon), with the stake and prize passed in.
import { RIVALS } from '../mf/src/story/crews.js';
import { CAR_BY_ID, raceUpgrades, carName } from './carcore.js';
import { E } from './engine.js';
import { S, save } from './state.js';
import { el, esc, money, RNG } from './util.js';
import { ambience, sfx } from './audio.js';

export const TRACK = { id: 'downtown', name: 'Downtown Loop', blurb: 'Two laps of Port Halcyon after midnight. Wet streets, neon, one long straight.' };
export const STAKES = {
  D: [500, 1500, 4000],
  C: [1000, 3000, 8000],
  B: [2500, 6000, 15000],
  A: [5000, 12000, 30000],
  S: [10000, 25000, 60000],
};
export const LEVELS = [
  { name: 'Friendly', blurb: 'Locals out for a cruise.', skill: 0.6, up: 0 },
  { name: 'Serious', blurb: 'Crew regulars. They\'ll run you wide.', skill: 0.74, up: 0.04 },
  { name: 'High roller', blurb: 'The best in the class, and their boss.', skill: 0.86, up: 0.08 },
];
export const PAYS = [3, 1.5, 1]; // ×stake for 1st, 2nd, 3rd

// five rivals who drive the same class of car
export function raceGrid(cls, level, seed = Date.now()) {
  const rng = new RNG(seed >>> 0);
  const all = Object.entries(RIVALS).map(([id, r]) => ({ id, ...r })).filter((r) => CAR_BY_ID[r.car]?.cls === cls);
  const crew = rng.shuffle(all.filter((r) => !r.boss));
  const boss = all.filter((r) => r.boss);
  const L = LEVELS[level];
  const pick = level === 2 && boss.length ? [rng.pick(boss), ...crew.slice(0, 4)] : crew.slice(0, 5);
  return pick.map((r, k) => ({
    car: r.car,
    name: r.name,
    look: r.look,
    skill: Math.min(0.97, (r.boss ? L.skill + 0.06 : L.skill + (r.skill || 0)) + k * 0.01),
    upgrades: L.up ? { power: L.up, grip: L.up * 0.5, handling: L.up } : {},
  }));
}

let active = null;

/** Runs a race. Resolves { place, out, pay, net } or { cancelled: true }. */
export function runRace({ car, stake, level }) {
  if (active) return active;
  const spec = CAR_BY_ID[car.id];
  const grid = raceGrid(spec.cls, level, (car.seed || 1) + S.day * 977 + (S.race.starts || 0) * 31);
  const pays = PAYS.map((k) => Math.round(stake * k));
  const q = new URLSearchParams({
    screen: 'race', embed: '1', track: TRACK.id, car: car.id, laps: '2',
    look: JSON.stringify(car.look || {}), upgrades: JSON.stringify(raceUpgrades(car)),
    opponents: JSON.stringify(grid), pays: pays.join(','),
    playerName: (S.biz || 'YOU').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10) || 'YOU',
  });
  if (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1) q.set('touch', '1');

  const wrap = el('div', '');
  wrap.id = 'race';
  wrap.innerHTML = `
    <iframe title="Midnight Frequency race" allow="autoplay; fullscreen; gamepad"></iframe>
    <div class="race-load">
      <div class="rl-card">
        <div class="rl-k">GOING ONCE × MIDNIGHT FREQUENCY</div>
        <div class="rl-t">${esc(TRACK.name)}</div>
        <div class="rl-c">${esc(carName(car))} · stake ${money(stake)}</div>
        <div class="rl-bar"><i></i></div>
        <div class="rl-s">Tuning in to Port Halcyon…</div>
        <button class="btn" data-a="leave">Back out</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const frame = wrap.querySelector('iframe');
  const load = wrap.querySelector('.race-load');
  const bar = wrap.querySelector('.rl-bar i');
  frame.src = 'mf/index.html?' + q.toString();
  E.paused = true;
  ambience(null);
  let charged = false;
  let fake = 0;
  const prog = setInterval(() => { fake = Math.min(0.92, fake + (0.92 - fake) * 0.04); bar.style.width = fake * 100 + '%'; }, 120);
  const focus = () => { try { frame.focus(); frame.contentWindow?.focus(); } catch { /* cross-origin never happens here */ } };
  frame.addEventListener('load', focus);
  wrap.addEventListener('pointerdown', focus);

  active = new Promise((resolve) => {
    const finish = (res) => {
      removeEventListener('message', onMsg);
      clearInterval(prog);
      wrap.classList.add('out');
      setTimeout(() => { frame.src = 'about:blank'; wrap.remove(); }, 350);
      E.paused = false;
      active = null;
      resolve(res);
    };
    const onMsg = (e) => {
      const d = e.data;
      if (!d || d.source !== 'mf' || e.source !== frame.contentWindow) return;
      if (d.type === 'ready' && !charged) {
        charged = true;
        S.cash -= stake;
        S.race.starts++;
        save();
        bar.style.width = '100%';
        load.classList.add('gone');
        focus();
      } else if (d.type === 'done') {
        const r = d.result || {};
        const out = !!r.out || !r.place;
        const pay = out ? 0 : pays[r.place - 1] || 0;
        if (!charged) { charged = true; S.cash -= stake; S.race.starts++; }
        S.cash += pay;
        if (!out && r.place === 1) S.race.wins++;
        if (pay > stake) S.race.won += pay - stake;
        else S.race.lost += stake - pay;
        if (!out && r.time && (!S.race.best || r.time < S.race.best.time)) S.race.best = { time: r.time, car: carName(car) };
        save();
        finish({ place: r.place, racers: r.racers, out, pay, net: pay - stake, time: r.time, bestLap: r.bestLap });
      }
    };
    addEventListener('message', onMsg);
    wrap.querySelector('[data-a=leave]').onclick = () => { sfx('ui'); if (!charged) finish({ cancelled: true }); };
  });
  return active;
}
