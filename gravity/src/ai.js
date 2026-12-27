// Brains. Everyone thinks in field coordinates (progress + yards sideways), and one
// shared `go` routine turns "be over there" into running, wall-running, gap-jumping and pads.
import { V, clamp, flatten, perp } from './util.js';
import { R } from './athlete.js';

// Routes: per receiver slot (2,3,4) a list of [yards downfield, yards sideways from start]
export const OFF_PLAYS = [
  { id: 'horizon', name: 'Over the Horizon', desc: 'Everyone goes deep', routes: { 2: [[48, 0]], 3: [[44, 0]], 4: [[16, 3], [30, 10]] } },
  { id: 'cross', name: 'Crosswinds', desc: 'Quick throws underneath', routes: { 2: [[9, 2], [13, 16]], 3: [[16, -2], [20, -17]], 4: [[7, -9], [11, -16]] } },
  { id: 'flood', name: 'Overload', desc: 'Three levels, one side', routes: { 2: [[12, 8], [20, 20]], 3: [[36, 3]], 4: [[8, 7], [14, 9]] } },
  { id: 'keeper', name: 'Keeper', desc: 'Everyone blocks, you run', routes: {}, run: true },
];
export const DEF_PLAYS = [
  { id: 'man', name: 'Shadow', desc: 'Stick to your receiver', rush: 1 },
  { id: 'zone', name: 'Umbrella', desc: 'Keep it in front of you', rush: 1, zone: true },
  { id: 'blitz', name: 'Meteor', desc: 'Send two at the passer', rush: 2 },
];

const _to = V(), _p = V(), _t = V(), _q = V();

/** Steer a toward target. Returns straight-line distance. */
function go(m, a, target, sprint) {
  const w = m.world, I = a.inp, f = m.field;
  _to.copy(target).sub(a.pos);
  const dist = _to.length();
  I.boost = sprint && a.boost > (a.ai.pant ? 0.4 : 0.05); a.ai.pant = a.boost < 0.06 || (a.ai.pant && a.boost < 0.4);
  if (dist < 0.5) { I.wish.set(0, 0, 0); return dist; }

  // launch pads: worth it when the detour saves ground
  if (w.pads.length && a.grounded && dist > 16) {
    let best = null, bc = dist * 1.02;
    for (const p of w.pads) {
      const c = a.pos.distanceTo(p.pos) * 1.15 + p.to.distanceTo(target) + 5;
      if (c < bc && a.pos.distanceTo(p.pos) < 24 && !(a.padT > m.t)) { bc = c; best = p; }
    }
    a.ai.pad = best;
    if (best) { _to.copy(best.pos).sub(a.pos); if (_to.length() < 0.6) _to.copy(best.to).sub(a.pos); }
  }

  const wish = I.wish.copy(_to); flatten(wish, a.up);
  if (wish.length() < dist * 0.18 && dist > 4) { // target is through the floor or straight overhead
    wish.copy(a.ai.keep || f.dir(a.pos, a.team, _t)); flatten(wish, a.up); if (wish.lengthSq() < 0.05) perp(a.up, wish);
    if (a.grounded && a.s.d < 1.2 && _to.dot(a.up) > 0 && dist < 22 && !w.gaps) I.jump = m.r() < 0.05;
  }
  if (w.gaps && f.kind === 0 && a.up.y < 0.6) wish.addScaledVector(flatten(_t.set(0, 1, 0), a.up), Math.max(4, wish.length()));
  if (wish.lengthSq() < 1e-6) return dist;
  wish.normalize(); (a.ai.keep ||= V()).copy(wish);

  if (w.gaps && a.grounded && a.up.y > 0.6 && dist > 3) {
    const look = clamp(a.vel.length() * 0.17, 1.4, 3);
    _p.copy(a.pos).addScaledVector(wish, look);
    const s = w.sample(_p, m._s);
    const warn = s.prim?.type === 'grid' && s.prim.state[s.cell] === 2;
    if (s.d > R + 1.0 || warn) {
      let land = 0;
      for (let k = 5; k <= (w.gravity < 20 ? 24 : 16); k += 1.5) {
        _q.copy(a.pos).addScaledVector(wish, k);
        const q = w.sample(_q, m._s); if (q.d < 3.4 && (q.prim !== a.s.prim || q.prim.type === 'grid') && !(q.prim.type === 'grid' && q.prim.state[q.cell] >= 2)) { land = k; break; }
      }
      if (land || dist > 26) {
        if (land) { I.jump = true; (a.ai.to ||= V()).copy(a.pos).addScaledVector(wish, land + 2.2); a.ai.toOn = true; I.boost = land > 7; a.ai.leap = land > 8 ? 1.0 : 0.4; }
        else { // no landing dead ahead: slide along the edge toward the middle or a bridge
          const side = a.ai.side ||= (a.pos.z > 0 ? -1 : 1);
          _t.crossVectors(a.up, wish).normalize(); if (_t.z * side < 0) _t.negate();
          wish.multiplyScalar(0.1).addScaledVector(_t, 1).normalize();
          a.ai.sideT = (a.ai.sideT || 0) + 0.016; if (a.ai.sideT > 1.4) { a.ai.side = -side; a.ai.sideT = 0; if (m.r() < 0.4) { I.jump = true; I.boost = true; } }
        }
      } else wish.multiplyScalar(0.0);
    }
  }
  if (!a.grounded) {
    if (a.ai.toOn && a.air > 0.1) { // steer the leap onto its landing spot
      _t.copy(a.ai.to).sub(a.pos); flatten(_t, a.up); const l = _t.length();
      const along = l > 0.01 ? a.vel.dot(_t) / l : 0;
      if (l < 1.5 || along * 0.45 > l) I.wish.copy(a.vel).negate(), flatten(I.wish, a.up), I.wish.normalize().multiplyScalar(0.8);
      else I.wish.copy(_t).divideScalar(l);
    }
    if (a.ai.leap > 0) { a.ai.leap -= 0.016; I.jumpHeld = true; if (a.vel.dot(a.up) < 4) I.boost = a.boost > 0.05; } else I.boost = false;
  } else { if (!I.jump) a.ai.toOn = false; a.ai.leap = a.ai.leap > 0 && I.jump ? a.ai.leap : 0; I.jumpHeld = false; }
  return dist;
}

/** Keep targets on the ring for anyone running up there. */
const lift = (m, a, p) => { if (a.halo && a.pos.length() > 58) { p.z *= 0.15; p.setLength(m.field.halo); } return p; };
const nearest = (a, list) => { let b = null, d = 1e9; for (const o of list) { if (o.state === 'down' || o.out) continue; const l = o.pos.distanceTo(a.pos); if (l < d) { d = l; b = o; } } return [b, d]; };

export function think(m, a, dt) {
  const I = a.inp; I.jump = I.dive = I.ability = false; I.boost = false; I.face = null;
  if (a.state !== 'run' || a.stunned > 0) { if (a.state !== 'fly') I.wish.set(0, 0, 0); return; }
  const c = m.holder, b = m.ball, D = m.diff[a.team];
  a.ai.clock = (a.ai.clock || 0) + dt;
  if (c === a) return m.mode === 'lts' ? keepAway(m, a, D) : carry(m, a, D, dt);
  if (b.state === 'pass') return onPass(m, a, D);
  if (b.state === 'loose') return chaseLoose(m, a, D);
  if (c.team === a.team) return support(m, a, c, D, dt);
  return defend(m, a, c, D, dt);
}

/* ------------------------------------------------------------ with the ball */
function carry(m, a, D, dt) {
  const f = m.field, I = a.inp, [foe, fd] = nearest(a, m.foes(a));
  const s = m.sgn(a.team), downs = m.mode === 'downs';
  const isQB = downs && a.team === m.off && !m.crossed && !m.passed && !m.play.run;
  const urgent = fd < 4.5;

  if (isQB) {
    const T = m.playT;
    if ((a.ai.look = (a.ai.look || 0) - dt) <= 0 && T > 0.75) {
      a.ai.look = 0.22;
      let best = null, bs = 0;
      for (const r of m.mates(a)) {
        if (!r.free) continue;
        const est = r.pos.distanceTo(a.pos) / 38, p = m.predict(r, est, _q);
        const open = m.foes(r).reduce((x, o) => (o.state === 'down' ? x : Math.min(x, o.pos.distanceTo(p) - (o.vel.dot(_t.copy(p).sub(o.pos).normalize()) > 0 ? 1 : 0))), 14);
        const gain = (f.prog(p) - m.spot) * s * f.yd;
        if (gain < -2) continue;
        const need = m.toGo();
        const sc = Math.min(open, 9) * 0.5 + clamp(gain, 0, 45) * 0.085 + (gain > need ? 1.4 : 0) - (open < 2.6 ? 3 : 0) + (r.slot === 1 ? -1.5 : 0);
        if (sc > bs) { bs = sc; best = r; }
      }
      const bar = 4.6 - T * 0.85 - (urgent ? 2 : 0) - (1 - D) * 0.7;
      if (best && bs > bar) { m.throwTo(a, best, best.pos.distanceTo(a.pos) > 34 && m.r() < 0.55); return; }
    }
    if (T < 3.6 && !(urgent && fd < 2.6)) { // drift in the pocket away from pressure
      const back = f.at(m.spot - s * (T < 1 ? 8 : 7) / f.yd, m.lat, 0, _p);
      if (foe && fd < 8) back.addScaledVector(flatten(_t.copy(a.pos).sub(foe.pos), a.up).normalize(), 4);
      go(m, a, back, urgent); if (I.wish.lengthSq() < 0.01 || a.pos.distanceTo(back) < 1.5) { I.wish.set(0, 0, 0); I.face = f.dir(a.pos, a.team, V()); }
      if (urgent && ['ghost', 'titan', 'rewind'].includes(a.ability) && fd < 2.8) I.ability = a.cd <= 0 && m.r() < D * 0.2;
      return;
    }
  }

  // run for it
  const prog = f.prog(a.pos), left = (a.team === 0 ? 100 - prog : prog) * f.yd;
  const lat = f.lat(a.pos);
  let bestOff = a.ai.off || 0;
  if ((a.ai.lane = (a.ai.lane || 0) - dt) <= 0) {
    a.ai.lane = 0.25;
    let bs = -1e9;
    for (const off of [-14, -8, -3, 0, 3, 8, 14]) {
      if (f.kind === 0 && Math.abs(lat + off) > f.width) continue;
      const p = f.at(clamp(prog + s * 10 / f.yd, -8, 108), lat, off, _p);
      let near = 14; for (const o of m.foes(a)) if (o.state !== 'down') near = Math.min(near, o.pos.distanceTo(p));
      const sc = near - Math.abs(off) * 0.22 + (off === bestOff ? 0.8 : 0) + (f.kind === 0 ? -Math.abs(lat + off) * 0.1 : 0);
      if (sc > bs) { bs = sc; bestOff = off; }
    }
    a.ai.off = bestOff;
  }
  const tgt = f.at(clamp(prog + s * (left < 14 ? left + 6 : 13) / f.yd, -8, 108), lat, left < 10 ? 0 : bestOff, _p); lift(m, a, tgt);
  go(m, a, tgt, fd < 11 || left < 25);
  if (left < 5.2 && fd < 4 && m.r() < 0.2) { I.dive = true; return; }
  if (fd < 5 && a.cd <= 0 && m.r() < 0.05 + D * 0.12) {
    if (a.ability === 'burner' || (a.ability === 'ghost' && fd < 3) || (a.ability === 'titan' && fd < 4) || (a.ability === 'sling' && fd < 4)) I.ability = true;
  }
  if (foe && fd < 3.2 && a.grounded && foe.state !== 'dive' && m.r() < 0.012 + D * 0.03) I.jump = true;
  if (fd < 3.4 && m.r() < 0.01 + D * 0.035) {
    const t = m.lateralTarget(a);
    if (t && t.pos.distanceTo(a.pos) < 20 && nearest(t, m.foes(t))[1] > 5) m.throwTo(a, t);
  }
}

function keepAway(m, a, D) {
  const [foe, fd] = nearest(a, m.foes(a)), I = a.inp;
  const rad = m.world.radius, l = Math.hypot(a.pos.x, a.pos.z);
  _p.copy(a.pos);
  for (const o of m.foes(a)) { const d = o.pos.distanceTo(a.pos); if (d < 18) _p.addScaledVector(_t.copy(a.pos).sub(o.pos).normalize(), 60 / (d + 2)); }
  // circle rather than running off the edge
  _t.set(-a.pos.z, 0, a.pos.x).normalize(); _p.addScaledVector(_t, 4 * (a.i % 2 ? 1 : -1));
  const edge = clamp((l - rad * 0.55) / (rad * 0.35), 0, 1);
  _p.addScaledVector(_t.set(-a.pos.x, 0, -a.pos.z).normalize(), edge * 26);
  _p.y = a.pos.y;
  go(m, a, _p, fd < 7);
  if (fd < 4 && a.cd <= 0 && m.r() < 0.08 && ['burner', 'ghost', 'titan'].includes(a.ability)) I.ability = true;
  if (fd < 3 && m.r() < 0.03) { const t = m.mates(a).find((q) => q.free && nearest(q, m.foes(q))[1] > 5); if (t) m.throwTo(a, t); }
  if (fd < 2.6 && a.grounded && m.r() < 0.04) I.jump = true;
}

/* ------------------------------------------------------------- ball in air */
function onPass(m, a, D) {
  const b = m.ball, I = a.inp, from = m.athletes[b.from], left = Math.max(0, b.T - b.t);
  const mine = from.team === a.team;
  if (a.i === b.to) {
    m.world.sample(_p.copy(b.end), m._s); const h = m._s.d;
    const d = go(m, a, b.end, true);
    const flat = Math.sqrt(Math.max(0, d * d - h * h));
    if (h > 2.4 && a.grounded && left < 0.55 && flat < 6) { I.jump = true; a.ai.leap = 0.7; }
    if (!a.grounded && h > 2.4 && left > 0.05) { I.jumpHeld = true; I.boost = true; }
    if (flat < 0.8 && a.grounded) I.wish.multiplyScalar(0.3);
    if (a.ability === 'burner' && d > 14 && left < 1 && a.cd <= 0) I.ability = m.r() < 0.1;
    if (a.ability === 'magnet' && a.cd <= 0 && b.pos.distanceTo(a.pos) < 9 && left < 0.25 && d > 2.5) I.ability = true;
    return;
  }
  if (mine) return m.mode === 'downs' ? support(m, a, m.athletes[b.to], D, 0.016) : support(m, a, m.athletes[b.to], D, 0.016);
  // defenders break on the ball if they can get there
  const d = a.pos.distanceTo(b.end), react = b.t > 0.38 - D * 0.28;
  if (react && (d < left * a.topSpeed * 1.25 + 7 || m.mode !== 'downs')) {
    go(m, a, b.end, true);
    m.world.sample(_p.copy(b.end), m._s);
    if (m._s.d > 2.4 && d < 9 && left < 0.45 && a.grounded && m.r() < D * 0.12) { I.jump = true; a.ai.leap = 0.6; }
    if (a.ability === 'magnet' && a.cd <= 0 && b.pos.distanceTo(a.pos) < 11 && m.r() < D * 0.02) I.ability = true;
  } else defend(m, a, m.athletes[b.to], D, 0.016);
}

function chaseLoose(m, a, D) {
  const b = m.ball, I = a.inp;
  const mates = m.athletes.filter((x) => x.team === a.team && !x.out && x.state !== 'down').sort((x, y) => x.pos.distanceTo(b.pos) - y.pos.distanceTo(b.pos));
  const rank = mates.indexOf(a);
  if (rank < (m.mode === 'downs' ? 3 : m.mode === 'lts' ? 1 : 2) || b.incomplete) {
    _q.copy(b.pos).addScaledVector(b.vel, 0.25); go(m, a, _q, true);
    const d = a.pos.distanceTo(b.pos);
    if (d < 6 && a.grounded && _t.copy(b.pos).sub(a.pos).dot(a.up) > 2.2 && m.r() < 0.12) I.jump = true;
    if (a.ability === 'magnet' && a.cd <= 0 && d < 12 && d > 2 && m.r() < 0.06) I.ability = true;
  } else if (m.mode === 'lts') go(m, a, _q.set(a.pos.x * 0.4, a.pos.y, a.pos.z * 0.4), false);
  else go(m, a, m.field.at(clamp(m.field.prog(b.pos) - m.sgn(a.team) * 12, 3, 97), m.field.lat(b.pos), a.slot === 1 ? -7 : 7, _q), false);
}

/* ------------------------------------------------------------ team has ball */
function block(m, a, c) {
  let best = null, bs = 1e9;
  for (const o of m.foes(a)) { if (o.state === 'down') continue; const s = o.pos.distanceTo(c.pos) + o.pos.distanceTo(a.pos) * 0.6; if (s < bs) { bs = s; best = o; } }
  if (!best) return false;
  _q.copy(best.pos).lerp(c.pos, 0.22);
  const d = go(m, a, _q, best.pos.distanceTo(a.pos) > 5);
  if (best.pos.distanceTo(a.pos) < 1.9) {
    a.blocking = 0.2; best.ai.held = (best.ai.held || 0) + 0.016;
    const shed = 1.5 + (a.data.pow - best.data.pow) * 0.014 + a.ai.grit;
    if (best.ai.held < shed) best.slow = Math.min(best.slow, m.human(best) ? 0.5 : 0.16);
    else if (best.ai.held > shed + 1.2) best.ai.held = 0;
    I_face(a, best);
  }
  return true;
}
const I_face = (a, o) => { a.inp.face = V().copy(o.pos).sub(a.pos); };

function support(m, a, c, D, dt) {
  const f = m.field, I = a.inp, s = m.sgn(a.team);
  a.ai.grit ??= m.r.range(-0.4, 0.9);
  if (a.ability === 'sling' && a.cd <= 0 && c.free && m.holder === c && c !== a && (m.mode !== 'downs' || m.crossed || m.passed || m.turned) && m.r() < 0.008 + D * 0.012) I.ability = true;
  if (m.mode === 'lts') { if (!block(m, a, c)) I.wish.set(0, 0, 0); return; }
  if (m.mode === 'downs' && a.team === m.off && !m.crossed && !m.passed && !m.turned) {
    const rt = m.play.routes[a.slot];
    if (m.play.run || !rt) { block(m, a, c); return; }
    // run the route, then work back open
    const k = a.ai.leg || 0, leg = rt[Math.min(k, rt.length - 1)];
    const base = [0, 0, -10, 10, 5][a.slot];
    const p = f.at(clamp(m.spot + s * leg[0] / f.yd, 2, 106), m.lat, base + leg[1], _p); lift(m, a, p);
    (a.ai.lead ||= V()).copy(p);
    const d = go(m, a, p, a.ai.clock > 0.3 && k === 0);
    if (d < 3.5) {
      if (k < rt.length - 1) a.ai.leg = k + 1;
      else { const [o, od] = nearest(a, m.foes(a)); if (o && od < 5) { _t.copy(a.pos).sub(o.pos); flatten(_t, a.up).normalize(); I.wish.copy(_t); a.ai.lead.copy(a.pos).addScaledVector(_t, 4); } }
    }
    return;
  }
  a.ai.lead = null;
  // ball is loose upfield: one trailer for the lateral, others block or lead
  const mates = m.athletes.filter((x) => x.team === a.team && x !== c && !x.out);
  const idx = mates.indexOf(a);
  if (m.mode === 'street') {
    const ahead = idx === 0 ? 17 : -5;
    if (idx === 1 && nearest(c, m.foes(c))[1] < 6 && m.r() < 0.9) { if (block(m, a, c)) return; }
    go(m, a, f.at(clamp(f.prog(c.pos) + s * ahead / f.yd, 2, 107), f.lat(c.pos), idx === 0 ? (Math.sin(m.t * 0.6 + a.i) > 0 ? 9 : -9) : 7, _p), true);
    return;
  }
  const trail = mates.reduce((b, x) => (x.pos.distanceTo(c.pos) < (b ? b.pos.distanceTo(c.pos) : 1e9) && x.slot > 1 ? x : b), null);
  if (a === trail) go(m, a, f.at(clamp(f.prog(c.pos) - s * 4.5 / f.yd, 2, 107), f.lat(c.pos), a.slot % 2 ? 6 : -6, _p), true);
  else if (a.halo && a.pos.length() > 58) go(m, a, lift(m, a, f.at(clamp(f.prog(c.pos) - s * 1.5 / f.yd, 2, 107), 0, 0, _p)), true);
  else if (!block(m, a, c)) I.wish.set(0, 0, 0);
}

/* ----------------------------------------------------------------- defence */
function defend(m, a, c, D, dt) {
  const f = m.field, I = a.inp, s = m.sgn(m.mode === 'downs' && !m.turned ? m.off : c.team);
  const real = m.holder === c;
  const run = m.mode !== 'downs' || m.crossed || m.passed || m.turned || !real;
  if (!run) {
    const rushers = m.dplay.rush;
    if (a.slot >= rushers) { // coverage
      if (a.slot === 4 || (m.dplay.zone && a.slot > 0) || (rushers === 1 && a.slot === 1)) {
        const zones = { 1: [10, 4], 2: [15, -11], 3: [15, 11], 4: [27, 0] };
        const [zd, zo] = zones[a.slot] || [12, 0];
        const z = f.at(clamp(m.spot + s * (zd + m.playT * (a.slot === 4 ? 4 : 1.2)) / f.yd, 3, 103), m.lat, zo, _p);
        // lean to the nearest threat
        let th = null, td = 17; for (const r of m.athletes) if (r.team === m.off && r.slot > 1) { const d = r.pos.distanceTo(z); if (d < td) { td = d; th = r; } }
        if (th) z.lerp(th.pos, 0.55);
        go(m, a, z, a.pos.distanceTo(z) > 7); I_face(a, c); if (a.pos.distanceTo(z) > 4) I.face = null; return;
      }
      const man = m.athletes.find((x) => x.team === m.off && x.slot === a.slot) || c;
      const lag = (1 - D) * 0.3 + 0.02;
      const p = _p.copy(man.pos).addScaledVector(man.vel, 0.22 - lag);
      p.addScaledVector(f.dir(p, m.off, _t), 1.9 - lag * 5);
      go(m, a, p, a.pos.distanceTo(p) > 1.6); return;
    }
    // rush with a beat of hesitation
    if (m.playT < (m.humans.some((h) => h.team === m.off) ? 2.6 - D * 1.2 : 0.55 - D * 0.35)) // people need a moment to read the field
      { I.wish.set(0, 0, 0); return; }
  }
  // pursuit: aim where the runner will be
  const d = a.pos.distanceTo(c.pos), lead = clamp(d / 18, 0, 1.25) * (0.35 + D * 0.65);
  _q.copy(c.pos).addScaledVector(c.vel, lead);
  if (d > 9 && run && m.mode !== 'lts') _q.addScaledVector(f.dir(c.pos, c.team, _t), 2.5);
  if (d > 6) m.world.snap(_q, R, 2);
  const keepDist = m.mode === 'lts' && !real;
  go(m, a, _q, d > 3 || run); if (keepDist && d < 4) I.wish.set(0, 0, 0);
  if (!real) return;
  if (d < 4.3 && d > 1.4 && m.r() < 0.02 + D * 0.075 && !(a.ai.held > 0.1 && a.slow < 0.9)) {
    const closing = _t.copy(c.pos).addScaledVector(c.vel, 0.18).sub(a.pos);
    I.wish.copy(flatten(closing, a.up)).normalize(); I.dive = true;
  }
  if (d < 5 && c.air > 0.15 && a.grounded && _t.copy(c.pos).sub(a.pos).dot(a.up) > 2 && m.r() < 0.1 * D) I.jump = true;
  if (a.cd <= 0 && a.ability === 'burner' && d > 8 && d < 26 && run && m.r() < 0.01 + D * 0.02) I.ability = true;
  if (a.cd <= 0 && a.ability === 'titan' && d < 6 && m.r() < 0.01 + D * 0.02) I.ability = true;
}
