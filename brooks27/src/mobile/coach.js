// First run: learn the thumb controls on an empty field.
import { practice } from '../modes/practice.js';
const STEPS = [
  ['Drag toward a teammate and let go to throw', (e, x) => { if (e.type === 'catch') x.a++; return x.a >= 2; }],
  ['Now hold, and let go when the ring turns green', (e) => e.type === 'throw' && e.perfect],
  ['Tap to fake', (e) => e.type === 'fakeDone'],
  ['Work it to the far end zone and score', (e) => e.type === 'goal'],
];
export function coach(done) {
  const base = practice('air', () => {}), x = { a: 0, k: 0 }; let g0 = null, was = null;
  const step = () => { x.k++; if (x.k < STEPS.length) g0.hud.call('Nice', '', 'good'); else { g0.hud.call('You are ready', '', 'big good'); setTimeout(() => { if (!g0.dead) { g0.dispose(); done(); } }, 1900); } };
  return { say: () => STEPS[x.k]?.[0] || '', step: () => x.k,
    start(g) { g0 = g; base.start(g); const ev = g.event.bind(g); g.event = (e, f) => { ev(e, f); if (x.k < STEPS.length && STEPS[x.k][1](e, x)) step(); }; },
    tick(g, dt) { base.tick(g, dt); const h = g.fr.ps[g.fr.holder], a = h?.act; if (a === 'fake' && was !== 'fake' && x.k === 2) step(); was = a; } };
}
