// The rules of Gravity League. Three rule sets share one simulation:
//   downs  - 5v5, four downs to gain 25, quarters
//   street - 3v3, no downs, the ball is always live
//   lts    - eight pairs, hold the ball for points, lowest score is cut, the floor shrinks
import { V, clamp, flatten, perp, rng } from './util.js';
import { Athlete, R } from './athlete.js';
import { think, OFF_PLAYS, DEF_PLAYS } from './ai.js';

const CATCH = 1.75;
export const TOGO = 25;

export class Match {
  constructor(o) {
    this.o = o;
    this.mode = o.mode || 'downs';
    this.world = o.stadium.world; this.field = o.stadium.field; this.stadium = o.stadium;
    this.teams = o.teams; this.r = rng(o.seed ?? 7);
    this.diff = o.diff ?? [0.6, 0.6]; if (typeof this.diff === 'number') this.diff = this.teams.map(() => o.diff);
    while (this.diff.length < this.teams.length) this.diff.push(this.diff[1]);
    this.humans = o.humans || []; // { team, idx, cmd }
    this.events = []; this.score = this.teams.map(() => 0); this.t = 0;
    this.qLen = o.qLen ?? 60; this.quarters = o.quarters ?? 4; this.quarter = 1; this.clock = this.qLen;
    this.target = o.target ?? 3; this.phase = 'intro'; this.phaseT = 0; this.over = false;
    this.stats = this.teams.map(() => ({ yds: 0, pass: 0, comp: 0, tackles: 0, ints: 0, td: 0, air: 0 }));
    this.athletes = [];
    const n = o.size ?? (this.mode === 'downs' ? 5 : this.mode === 'street' ? 3 : 2);
    this.size = n;
    this.teams.forEach((t, ti) => { for (let k = 0; k < n; k++) { const a = new Athlete(t.roster[k], ti, this.athletes.length); a.slot = k; if (!(o.humans || []).some((h) => h.team === ti)) a.topSpeed *= 0.94 + 0.08 * this.diff[ti]; this.athletes.push(a); } });
    this.ball = { pos: V(0, 2, 0), vel: V(), state: 'loose', holder: -1, path: null, t: 0, T: 1, to: -1, from: -1, lateral: false, spin: 0, hot: 0, reb: {}, up: V(0, 1, 0), end: V() };
    this.off = 0; this.down = 1; this.spot = 25; this.lat = 0; this.first = 25 + TOGO; this.play = OFF_PLAYS[0]; this.dplay = DEF_PLAYS[0];
    this.alive = this.teams.map(() => true); this.elimT = 24; this.place = [];
    this._s = this.world.newSample();
    if (this.mode === 'downs') { this.off = o.firstOff ?? 0; this.newDrive(this.off, this.off === 0 ? 25 : 75, 0, true); this.phase = 'intro'; this.phaseT = 0; }
    else if (this.mode === 'street') this.kickoff(-1, true);
    else this.spreadOut();
    if (o.scenario) o.scenario(this);
  }

  emit(type, data = {}) { data.type = type; this.events.push(data); }
  drain() { const e = this.events; this.events = []; return e; }
  get holder() { return this.ball.holder >= 0 ? this.athletes[this.ball.holder] : null; }
  mates(a) { return this.athletes.filter((b) => b.team === a.team && b !== a && !b.out); }
  foes(a) { return this.athletes.filter((b) => b.team !== a.team && !b.out && this.alive[b.team]); }
  human(a) { return this.humans.find((h) => h.team === a.team && h.idx === a.i); }
  sgn(team) { return team === 0 ? 1 : -1; }
  toGo() { return Math.max(1, Math.round((this.first - this.spot) * this.sgn(this.off))); }

  /* ---------------------------------------------------------------- setup */
  setPhase(p) {
    if (p === 'dead' && this.mode === 'downs' && this.why !== 'incomplete' && this.clock > 0) this.clock = Math.max(0, this.clock - (this.clock > 12 ? 5 : 0));
    this.phase = p; this.phaseT = 0; this.emit('phase', { phase: p }); }

  newDrive(team, spot, lat = 0, quiet) {
    this.off = team; this.down = 1; this.spot = clamp(spot, 4, 96); this.lat = lat;
    this.first = this.spot + this.sgn(team) * TOGO;
    this.world.resetBreakables();
    this.lineUp();
    if (!quiet) this.setPhase('presnap');
  }

  lineUp() {
    const f = this.field, s = this.sgn(this.off), y = 1 / f.yd;
    if (f.kind === 0) this.lat = clamp(this.lat, -f.width * 0.35, f.width * 0.35);
    const O = [[-6, 0], [-1.6, 0], [-1.6, -10], [-1.6, 10], [-2.6, 5]], D = [[2.4, -1.2], [3.4, 3], [6, -10], [6, 10], [15, 0]];
    const A0 = this.athletes; for (const o of A0) o.ready0 = false;
    const put = (a, dp, off) => {
      const p = V(); let bu = -2, bk = 0, bj = 0; // stand on top of things, never on the lip or side of a rooftop
      if (f.kind === 0) search: for (const j of [0, 2, -2, 4, -4, 7, 10]) for (const k of [1, 0.8, 0.6, 1.25, 0.35, 0, -0.5]) {
        if (j < 0 && Math.sign(dp) * (dp + j) < 1.2) continue;
        f.at(clamp(this.spot + s * (dp + Math.sign(dp) * j) * y, -11, 111), this.lat, off * k, p); const q = this.world.sample(p, this._s), u = q.up.y - (q.prim?.move ? 1 : 0) - (q.d < 0.75 ? 1 : 0) - (A0.some((o) => o !== a && o.ready0 && o.pos.distanceTo(p) < 1.5) ? 0.5 : 0);
        if (u > bu + 0.02) { bu = u; bk = k; bj = Math.sign(dp) * j; } if (u > 0.97) break search;
      }
      f.at(clamp(this.spot + s * (dp + bj) * y, -11, 111), this.lat, off * (f.kind === 0 ? bk : 1), p);
      this.world.sample(p, this._s);
      const dir = f.dir(p, a.team, V());
      a.place(p, this._s.up, dir);
      a.home = p.clone(); a.ready0 = true;
    };
    for (const a of this.athletes) {
      a.halo = false;
      const t = a.team === this.off ? O[a.slot] : D[a.slot];
      put(a, t[0], t[1]);
      if (f.halo && a.slot === 3) this.toHalo(a, s, y);
      a.boost = Math.max(a.boost, 0.8); a.ai = {}; a.ground0 = 0;
    }
    this.give(this.athletes.find((a) => a.team === this.off && a.slot === 0), true);
    this.ball.incomplete = false; this.passed = false; this.crossed = false;
    this.play = OFF_PLAYS[this.r.int(0, OFF_PLAYS.length - 1)]; this.dplay = DEF_PLAYS[this.r.int(0, DEF_PLAYS.length - 1)];
    if (this.forcePlay) this.play = this.forcePlay;
    for (const h of this.humans) this.pickControl(h);
  }

  /** At The Zenith one receiver and one defender play on the ring overhead. */
  toHalo(a, s, y) {
    const f = this.field, side = Math.abs(this.lat / f.R) > Math.PI / 2 ? Math.PI : 0;
    const p = f.at(clamp(this.spot + s * (a.team === this.off ? -1 : 6) * y, 0, 100), side * f.R, a.team === this.off ? 2 : -2, V()).setLength(f.halo);
    this.world.sample(p, this._s); a.place(p, this._s.up, f.dir(p, a.team, V())); a.home = p.clone(); a.halo = true;
  }

  /** Give a human the sensible athlete for the moment; teammates never share a body. */
  pickControl(h) {
    const mine = this.athletes.filter((a) => a.team === h.team), taken = this.humans.filter((q) => q.team === h.team).slice(0, this.humans.filter((q) => q.team === h.team).indexOf(h)).map((q) => q.idx);
    const c = this.holder, want = c && c.team === h.team ? [c, mine[2], mine[3], mine[1]] : this.mode === 'downs' && h.team !== this.off ? [mine[4], mine[2], mine[3], mine[0]] : mine;
    h.idx = (want.find((a) => a && !taken.includes(a.i)) || mine[0]).i;
  }
  /** The ball went to athlete i: one human on that team follows it. */
  follow(team, i) {
    const hs = this.humans.filter((h) => h.team === team); if (!hs.length || hs.some((h) => h.idx === i)) return;
    const p = this.athletes[i].pos, from = hs.find((h) => h.idx === this.ball.from) || hs.reduce((x, h) => (this.athletes[h.idx].pos.distanceTo(p) < this.athletes[x.idx].pos.distanceTo(p) ? h : x));
    from.idx = i;
  }
  taken(h, i) { return this.humans.some((q) => q !== h && q.team === h.team && q.idx === i); }

  kickoff(team, quiet) { // street: tip-off, or the team that was scored on gets it
    const f = this.field;
    this.world.resetBreakables();
    for (const a of this.athletes) {
      const s = this.sgn(a.team);
      const p = f.at(50 - s * (team === a.team ? [16, 10, 10][a.slot] : [12, 14, 24][a.slot]) / f.yd, 0, [0, -9, 9][a.slot], V());
      this.world.sample(p, this._s); a.place(p, this._s.up, f.dir(p, a.team, V())); a.home = p.clone(); a.ai = {};
    }
    if (team < 0) {
      const p = f.at(50, 0, 0, V()); this.world.sample(p, this._s);
      this.loose(p.clone().addScaledVector(this._s.up, 3), this._s.up.clone().multiplyScalar(9), true);
    } else this.give(this.athletes.find((a) => a.team === team && a.slot === 0), true);
    for (const h of this.humans) this.pickControl(h);
    if (!quiet) this.setPhase('presnap');
  }

  spreadOut() {
    this.athletes.forEach((a) => {
      const an = a.team / this.teams.length * Math.PI * 2 + (a.slot - 0.5) * 0.3;
      const p = V(); this.world.drop(Math.cos(an) * 30, Math.sin(an) * 30, p, 14);
      a.place(p, V(0, 1, 0), p.clone().negate());
    });
    this.loose(V(0, 18, 0), V(this.r.range(-6, 6), 4, this.r.range(-6, 6)), true);
    for (const h of this.humans) this.pickControl(h);
  }

  /* ----------------------------------------------------------------- ball */
  give(a, quiet) {
    const b = this.ball; b.state = 'held'; b.holder = a.i; b.path = null; b.lateral = false; b.vel.set(0, 0, 0);

  }
  loose(pos, vel, quiet) {
    const b = this.ball; b.state = 'loose'; b.holder = -1; b.path = null; b.pos.copy(pos); b.vel.copy(vel); b.hot = 0.35; b.looseT = 0;
    if (!quiet) this.emit('loose', {});
  }

  predict(a, T, out = V()) {
    out.copy(a.pos);
    const v = a.vel.clone(), up = a.up.clone(), n = 8, h = Math.min(T, 1.7) / n;
    if (a.ai.lead && !this.human(a)) v.copy(a.ai.lead).sub(a.pos), flatten(v, up), v.setLength(Math.min(a.topSpeed, v.length() / Math.max(T, 0.3)));
    flatten(v, up);
    for (let i = 0; i < n; i++) {
      out.addScaledVector(v, h * 0.92);
      this.world.sample(out, this._s);
      if (this._s.d > 6 && this.world.gaps) { out.addScaledVector(v, -h * 0.92); break; }
      if (this._s.d < 5 || a.grounded) this.world.snap(out, R, 3);
      flatten(v, this._s.n);
    }
    return out;
  }

  canThrow(a) {
    if (this.mode !== 'downs') return 'any';
    if (!this.passed && a.team === this.off && !this.crossed) return 'any';
    return 'lateral';
  }
  isBackward(a, b) { return (this.field.prog(b.pos) - this.field.prog(a.pos)) * this.sgn(a.team) * this.field.yd <= 1.5; }

  throwTo(a, b, lob = false) {
    if (this.holder !== a || a.state === 'down' || b === a) return false;
    const lateral = this.canThrow(a) === 'lateral';
    if (lateral && !this.isBackward(a, b)) { this.emit('illegal', { a }); return false; }
    const w = this.world, from = a.pos.clone().addScaledVector(a.up, 0.9);
    const speed = lob ? 23 : lateral ? 28 : 33 + a.data.arm * 0.13;
    let T = from.distanceTo(b.pos) / speed, end = null, path = null;
    for (let k = 0; k < 3; k++) {
      end = this.predict(b, T);
      w.sample(end, this._s);
      end.addScaledVector(this._s.up, lob ? 7.5 : b.grounded ? 0.6 : 0);
      const chord = from.distanceTo(end);
      path = w.path(from, end, lob ? 4 + chord * 0.13 : 0.6 + chord * 0.045);
      T = Math.max(0.28, path.len / speed);
    }
    const acc = (1 - a.data.arm / 100) * clamp(path.len / 45, 0, 1.4) * (this.human(a) ? 0.7 : 2.0);
    if (acc > 0.05) { end.add(V(this.r.range(-1, 1), this.r.range(-1, 1), this.r.range(-1, 1)).multiplyScalar(acc)); w.sample(end, this._s); if (this._s.d < R) end.addScaledVector(this._s.n, R - this._s.d); path = w.path(from, end, lob ? 4 + path.len * 0.13 : 0.6 + path.len * 0.045); }
    const bl = this.ball;
    Object.assign(bl, { state: 'pass', holder: -1, path, t: 0, T, to: b.i, from: a.i, lateral, lob, tried: {}, reb: {}, len: path.len });
    bl.end.copy(end); bl.pos.copy(from); bl.pid = (bl.pid || 0) + 1; bl.args = [from.clone(), end.clone(), lob ? 4 + path.len * 0.13 : 0.6 + path.len * 0.045];
    a.throwT = 0; b.ai.ballEnd = null;
    if (!lateral) { this.passed = true; this.stats[a.team].pass++; }
    this.emit('throw', { a, b, lob, lateral, len: path.len, T });
    this.follow(a.team, b.i);
    return true;
  }

  sling(a) {
    let c = this.holder;
    if (!c || c.team !== a.team || c.state === 'down') return false;
    const f = this.field, from = c.pos.clone();
    let end;
    if (this.mode === 'lts') end = from.clone().multiplyScalar(-0.8);
    else end = f.at(clamp(f.prog(c.pos) + this.sgn(a.team) * (c === a ? 15 : 27) / f.yd, -8, 108), f.lat(c.pos), 0, V());
    this.world.snap(end, R + 1.2);
    const p = this.world.path(from, end, 7, 1.4);
    c.fly(p, Math.max(0.7, p.len / 27), this.world.gaps ? 9 : 16); c.immune = 0.4;
    return true;
  }

  caught(a, how) {
    const b = this.ball, from = b.from >= 0 ? this.athletes[b.from] : null;
    const pick = from && from.team !== a.team;
    const len = b.len || 0, high = a.s.d > 2.6, lateral = b.lateral; // give() clears the flag
    a.catchT = 0; this.give(a);
    if (from && !pick && how === 'pass') {
      if (!lateral) this.stats[a.team].comp++;
      if (high) this.stats[a.team].air++;
      this.emit('catch', { a, len, high, alt: a.s.d, lateral });
      if (this.mode === 'downs' && !lateral) this.passed = true;
    } else if (pick) { this.stats[a.team].ints++; this.emit('pick', { a, high }); this.turned = true; }
    else this.emit('recover', { a });
    this.follow(a.team, a.i); b.from = -1; b.to = -1;
  }

  stepBall(dt) {
    const b = this.ball, w = this.world, s = this._s;
    if (b.state === 'held') {
      const a = this.holder;
      b.pos.copy(a.pos).addScaledVector(a.up, 0.25).addScaledVector(a.fwd, 0.25);
      b.up.copy(a.up); b.vel.copy(a.vel); return;
    }
    b.hot = Math.max(0, b.hot - dt);
    // magnets
    const mag = this.athletes.find((a) => a.active('magnet') && a.free && a.pos.distanceTo(b.pos) < 15 && (b.state !== 'pass' || b.t > 0.2));
    if (mag) {
      const d = _v.copy(mag.pos).addScaledVector(mag.up, 0.5).sub(b.pos), l = d.length();
      b.pos.addScaledVector(d, Math.min(1, 34 * dt / l)); b.pulled = mag.i;
      if (l < 1.7) { mag.abT = 0; this.caught(mag, b.state === 'pass' ? 'pass' : 'loose'); return; }
      if (b.state === 'pass') { b.t = Math.min(b.t, b.T * 0.95); }
      return;
    }
    if (b.state === 'pass') {
      b.t += dt;
      const u = b.t / b.T, to = this.athletes[b.to];
      _v.copy(b.pos);
      b.path.at(Math.min(u, 1), b.pos);
      // soft homing over the last stretch keeps good throws catchable
      if (to && to.free && u > 0.6) {
        const e = _e.copy(to.pos).addScaledVector(to.up, 0.5).sub(b.end), l = e.length(), lim = this.human(to) ? 6.5 : 4;
        if (l < lim) b.pos.addScaledVector(e, clamp((u - 0.6) / 0.4) * (b.lob && !to.air ? 0.35 : 0.9));
      }
      if (dt > 0) b.vel.copy(b.pos).sub(_v).multiplyScalar(1 / dt);
      w.sample(b.pos, s); b.up.copy(s.up);
      if (this.tryCatch(u)) return;
      if (u >= 1.12) { this.loose(b.pos, b.vel.clone().multiplyScalar(0.32), true); b.incomplete = this.mode === 'downs' && !b.lateral; b.hot = 0; }
      return;
    }
    if (b.state === 'loose') {
      b.looseT += dt;
      w.sample(b.pos, s); b.up.copy(s.up);
      b.vel.addScaledVector(s.up, -w.gAt(s.d) * dt); b.vel.addScaledVector(w.wind, dt * 0.4);
      b.pos.addScaledVector(b.vel, dt);
      w.sample(b.pos, s);
      if (s.d < 0.35) {
        if (b.incomplete) { this.endPlay('incomplete'); return; }
        b.pos.addScaledVector(s.n, 0.35 - s.d);
        const vn = b.vel.dot(s.n);
        if (vn < 0) { b.vel.addScaledVector(s.n, -1.55 * vn); if (vn < -4) this.emit('bounce', { v: -vn }); }
        b.vel.multiplyScalar(1 - 1.6 * dt);
        if (s.prim) b.pos.addScaledVector(s.prim.vel, dt);
      }
      if (w.dead(b.pos, s) || b.looseT > 14) {
        if (this.mode === 'downs') this.endPlay(b.incomplete ? 'incomplete' : 'lostball');
        else { this.emit('ballreset', {}); const p = this.field.at(50, 0, 0, V()); if (this.mode === 'lts') p.set(0, 16, 0); w.sample(p, s); this.loose(p.clone().addScaledVector(s.up, 5), V(this.r.range(-3, 3), 2, this.r.range(-3, 3)), true); }
        return;
      }
      if (b.hot > 0) return;
      let best = null, bd = 1.75;
      for (const a of this.athletes) {
        if (a.out || a.state === 'down' || !this.alive[a.team]) continue;
        const d = a.pos.distanceTo(b.pos); if (d >= bd) continue;
        if (b.incomplete && !this.human(a) && !(b.reb[a.i] ??= this.r() < (a.team === this.off ? 0.22 : 0.08) ? 1 : 0)) continue; // one shot each at a tipped ball
        if (d < bd) { bd = d; best = a; }
      }
      if (best) { if (b.incomplete) { b.incomplete = false; this.caught(best, 'pass'); } else { b.from = -1; this.caught(best, 'loose'); if (this.mode === 'downs' && best.team !== this.off) this.turned = true; } }
    }
  }

  tryCatch(u) {
    const b = this.ball, from = this.athletes[b.from];
    let best = null, bs = 1e9;
    for (const a of this.athletes) {
      if (a.out || a.state === 'down' || !this.alive[a.team] || (a === from && b.t < 0.5)) continue;
      const mine = a.team === from.team, intended = a.i === b.to;
      if (mine && !intended && u < 0.5) continue;
      if (!mine && b.t < 0.16) continue;
      const hum = this.human(a);
      let reach = CATCH + (a.data.hnd - 50) * 0.006;
      if (intended) reach += hum ? 0.75 : 0.45; else if (!mine) reach -= 0.35;
      if (a.state === 'dive') reach += 0.5;
      const d = _e.copy(a.pos).addScaledVector(a.up, 0.4).distanceTo(b.pos);
      a.reach = Math.max(a.reach, d < reach + 4 ? 1 : 0);
      if (d > reach) continue;
      const score = d + (intended ? -1 : 0) + (mine ? 0 : 0.4);
      if (score < bs) { bs = score; best = a; }
    }
    if (!best) return false;
    const mine = best.team === from.team, hum = this.human(best);
    if (mine) {
      if (u < 0.72 && best.i === b.to && best.pos.distanceTo(b.end) < 8 && !hum) return false; // let it arrive
      if (b.tried[best.i]) return false;
      const near = this.foes(best).reduce((m, f) => (f.state === 'down' ? m : Math.min(m, f.pos.distanceTo(best.pos))), 99);
      const cover = this.diff[this.athletes.find((x) => x.team !== best.team)?.team] ?? 0.5;
      const p = clamp((hum ? 0.98 : 0.93 - Math.max(0, b.len - 26) * 0.006) - clamp((3.4 - near) / 2.2, 0, 1) * (0.3 + 0.2 * cover) + (best.data.hnd - 50) * 0.0045 + (hum ? 0.1 : 0), 0.22, 0.995);
      if (this.r() < p) { this.caught(best, 'pass'); return true; }
      b.tried[best.i] = 1; this.emit('drop', { a: best }); this.tip(0.3); return true;
    }
    if (b.tried[best.i]) return false;
    b.tried[best.i] = 1;
    const p = (hum ? 0.5 : 0.01 + this.diff[best.team] * 0.035) + (best.data.hnd - 50) * 0.001 + (best.air > 0.1 ? 0.03 : 0);
    const roll = this.r();
    if (roll < p) { this.caught(best, 'pass'); return true; }
    if (roll < p + 0.3) { this.emit('swat', { a: best }); this.tip(0.4); return true; }
    return false;
  }
  tip(k) {
    const b = this.ball, inc = this.mode === 'downs' && !b.lateral;
    this.loose(b.pos, b.vel.clone().multiplyScalar(k).addScaledVector(b.up, 7).add(V(this.r.range(-3, 3), this.r.range(-3, 3), this.r.range(-3, 3))), true);
    b.hot = 0.18; b.incomplete = inc; b.reb = {};
  }

  /* -------------------------------------------------------------- contact */
  contacts(dt) {
    const A = this.athletes, c = this.holder;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j];
      if (a.out || b.out || a.state === 'down' || b.state === 'down' || a.state === 'fly' || b.state === 'fly') continue;
      if ((a.active('ghost') || b.active('ghost')) && a.team !== b.team) continue;
      _v.copy(a.pos).sub(b.pos); const l = _v.length();
      if (l < 1.15 && l > 1e-3) { const k = (1.15 - l) * 0.5 / l; a.pos.addScaledVector(_v, k); b.pos.addScaledVector(_v, -k); }
      if (a.team !== b.team && l < 2) {
        for (const [x, y] of [[a, b], [b, a]]) {
          if (x.active('titan') && y !== c && x.team !== y.team) { this.flatten(y, x, 1.25); continue; }
          if (x.state === 'dive' && y !== c && x !== c && l < 1.7 && !y.active('titan')) this.flatten(y, x, 0.7);
        }
      }
    }
    if (!c || !c.free && c.state !== 'dive') return;
    if (this.phase !== 'live') return;
    for (const o of A) {
      if (o.team === c.team || o.out || o.state === 'down' || o.state === 'getup' || o.stunned > 0 || !this.alive[o.team]) continue;
      const l = o.pos.distanceTo(c.pos), diving = o.state === 'dive';
      if (l > (diving ? 2.05 : 1.5)) continue;
      if (c.active('ghost')) { if (!o.ai.whiff) { o.ai.whiff = 1; this.emit('ghosted', { a: c, by: o }); } continue; }
      if (c.immune > 0) continue;
      if (c.active('titan')) { this.flatten(o, c, 1.4); this.emit('truck', { a: c, by: o }); continue; }
      if (diving) { this.tackle(c, o); return; }
      c.slow = Math.min(c.slow, 0.62);
      c.contact += dt * (2.1 + (o.data.pow - c.data.pow) * 0.012 + (this.human(o) ? 0.6 : 0) - (this.human(c) ? 0.35 : 0));
      if (c.contact > 0.34) { this.tackle(c, o); return; }
    }
  }
  flatten(o, by, k) {
    _e.copy(o.pos).sub(by.pos); flatten(_e, o.up); if (_e.lengthSq() < 1e-4) _e.copy(by.fwd);
    o.knock(_e.normalize().multiplyScalar(8 * k).addScaledVector(by.vel, 0.35).addScaledVector(o.up, 6 * k), 1.1 + k * 0.4);
    this.emit('hit', { a: o, by, force: k });
  }

  tackle(c, by) {
    const rel = _e.copy(by.vel).sub(c.vel).length(), force = clamp((rel + by.vel.length() * 0.5 + by.data.pow * 0.05) / 24, 0.4, 1.8);
    const imp = by.vel.clone().multiplyScalar(0.55).addScaledVector(c.vel, 0.25).addScaledVector(c.up, 3.5 + force * 3);
    c.knock(imp, this.mode === 'downs' ? 3 : 1.5);
    if (by.state !== 'dive') { by.state = 'dive'; by.st = 0.2; }
    this.stats[by.team].tackles++;
    this.emit('tackle', { a: c, by, force, pos: c.pos.clone(), high: c.s.d > 4 });
    this.crack(c.pos, force);
    if (this.mode !== 'downs') {
      this.loose(c.pos.clone().addScaledVector(c.up, 0.8), imp.clone().multiplyScalar(0.5).add(V(this.r.range(-5, 5), this.r.range(-5, 5), this.r.range(-5, 5))).addScaledVector(c.up, 8));
      this.ball.hot = 0.3;
      return;
    }
    if (this.r() < 0.02 + (force > 1.35 ? 0.09 : 0) - (this.human(c) ? 0.02 : 0)) {
      this.emit('fumble', { a: c });
      this.loose(c.pos.clone().addScaledVector(c.up, 0.8), imp.clone().multiplyScalar(0.7).addScaledVector(c.up, 5)); this.ball.from = -1; this.ball.incomplete = false; return;
    }
    this.endPlay('tackle', c);
  }

  /** Heavy hits crack the ice. */
  crack(pos, force) {
    this.world.sample(pos, this._s);
    const g = this._s.prim; if (!g?.ice || force < 0.75) return;
    const c0 = g.hit, x0 = c0 % g.nx, z0 = (c0 / g.nx) | 0, rad = force > 1.2 ? 1 : 0;
    for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
      const x = x0 + dx, z = z0 + dz; if (x < 2 || z < 0 || x >= g.nx - 2 || z >= g.nz) continue;
      const id = z * g.nx + x; if (g.state[id] >= 3) continue;
      g.state[id] = g.state[id] === 1 && (dx === 0 && dz === 0 || force > 1.35) ? 3 : 1;
      this.emit('crack', { cell: id, broke: g.state[id] === 3 });
    }
  }

  /* ---------------------------------------------------------------- rules */
  endPlay(why, c) {
    if (this.phase !== 'live') return;
    const s = this.sgn(this.off), f = this.field;
    this.why = why; this.clockRun = false;
    const start = this.spot;
    if (why === 'incomplete') { this.result = { text: 'Incomplete', gain: 0 }; }
    else if (why === 'lostball') { this.result = { text: 'Lost in space', gain: 0 }; }
    else {
      const pr = f.prog(why === 'void' ? c.safe : c.pos), lat = f.lat(why === 'void' ? c.safe : c.pos);
      if (c.team === this.off) {
        const gain = (pr - start) * s; this.stats[c.team].yds += gain;
        if ((this.off === 0 && pr <= 0) || (this.off === 1 && pr >= 100)) {
          const d = 1 - this.off; this.score[d] += 2; this.result = { text: 'Safety', team: d }; this.emit('safety', { team: d });
          this.next = () => this.newDrive(d, d === 0 ? 40 : 60, 0); this.setPhase('dead'); return;
        }
        this.spot = pr; this.lat = lat;
        this.result = { text: why === 'void' ? 'Lost in space' : gain < -1 && !this.passed ? 'Sacked' : `${gain >= 0 ? 'Gain of' : 'Loss of'} ${Math.abs(Math.round(gain))}`, gain };
      } else { // takeaway return
        this.result = { text: 'Turnover', team: c.team };
        const sp = c.team === 0 ? Math.max(pr, 15) : Math.min(pr, 85);
        this.next = () => this.newDrive(c.team, sp, lat); this.setPhase('dead'); return;
      }
    }
    if ((this.first - this.spot) * s <= 0.2) {
      this.down = 1; this.first = this.spot + s * TOGO; this.result.first = true; this.emit('firstdown', { team: this.off });
      this.next = () => { this.lineUp(); this.setPhase('presnap'); };
    } else if (++this.down > 4) {
      const d = 1 - this.off; this.result.text = 'Turnover on downs'; this.result.team = d; this.emit('turnover', { team: d });
      const sp = this.spot, la = this.lat; this.next = () => this.newDrive(d, sp, la);
    } else this.next = () => { this.lineUp(); this.setPhase('presnap'); };
    this.setPhase('dead');
  }

  touchdown(a) {
    const high = a.s.d > 3;
    this.score[a.team] += this.mode === 'street' ? 1 : 6; this.stats[a.team].td++;
    if (this.mode === 'downs' && a.team === this.off) this.stats[a.team].yds += Math.abs((a.team === 0 ? 100 : 0) - this.spot);
    this.scorer = a; a.celebrate = 0.01;
    this.emit('td', { a, high, team: a.team, team2: 1 - a.team });
    const d = 1 - a.team;
    this.next = () => { if (this.mode === 'street') { if (this.score[a.team] >= this.target || this.clock <= 0) return this.finish(); this.kickoff(d); } else this.newDrive(d, d === 0 ? 25 : 75, 0); };
    this.setPhase('td');
  }

  finish() { if (!this.over) { this.over = true; this.setPhase('final'); this.emit('final', { score: this.score.slice() }); } }

  fellOut(a) {
    this.emit('void', { a });
    const c = this.holder === a;
    a.out = true; a.outT = 0; a.vel.set(0, 0, 0);
    if (c) {
      if (this.mode === 'downs') this.endPlay('void', a);
      else { this.loose(V(9999, 0, 0), V(), true); this.ball.looseT = 99; }
    }
    if (this.mode === 'lts') this.score[a.team] = Math.max(0, this.score[a.team] - 1);
  }
  respawn(a) {
    const p = a.safe.clone(), s = this._s;
    if (this.mode === 'lts') { const an = this.r() * 6.283, d = this.world.radius * 0.4; this.world.drop(Math.cos(an) * d, Math.sin(an) * d, p, 14); }
    else { this.world.sample(p, s); if (s.d > 1.6 || this.world.gaps) this.field.at(clamp(this.field.prog(p), 2, 98), this.field.kind ? this.field.lat(p) : 0, this.r.range(-3, 3), p); }
    this.world.sample(p, s); const im = 0.6; a.place(p, s.up, a.fwd.clone()); a.immune = im; this.emit('respawn', { a });
  }

  snap() { if (this.phase === 'presnap' && this.phaseT > 0.35) { this.setPhase('live'); this.turned = false; this.emit('snap', {}); this.playT = 0; } }

  /* ------------------------------------------------------------ main step */
  step(dt) {
    this.t += dt; this.phaseT += dt;
    this.world.step(dt, this);
    const live = this.phase === 'live', A = this.athletes;
    for (const a of A) { a.slow = 1; a.blocking = Math.max(0, (a.blocking || 0) - dt); a.reach = Math.max(0, a.reach - dt * 5); }

    // ---- humans
    for (const h of this.humans) {
      const c = h.cmd, a = A[h.idx]; if (!c) continue;
      if (this.phase === 'presnap') {
        if (c.play >= 0) { if (this.mode === 'downs') { if (h.team === this.off) this.play = OFF_PLAYS[c.play] || this.play; else this.dplay = DEF_PLAYS[c.play] || this.dplay; h.picked = c.play; } }
        if (c.snap) this.snap();
      }
      if (live) {
        if (c.throwTo >= 0 && this.holder === a) { const m = A.filter((b) => b.team === a.team && b !== a); if (m[c.throwTo] && !m[c.throwTo].out) this.throwTo(a, m[c.throwTo], c.lob); }
        else if (c.sw) {
          if (this.holder === a) { const m = this.lateralTarget(a); if (m) this.throwTo(a, m, false); else this.emit('illegal', { a }); }
          else {
            const t = this.ball.state === 'pass' ? this.ball.end : this.ball.pos;
            const l = A.filter((b) => b.team === h.team && !b.out && b.state !== 'down' && !this.taken(h, b.i)).sort((x, y) => x.pos.distanceTo(t) - y.pos.distanceTo(t));
            if (this.holder && this.holder.team === h.team) { /* mate has it: cycle */ const m = A.filter((b) => b.team === h.team && b !== this.holder && !this.taken(h, b.i)); if (m.length) h.idx = m[(m.findIndex((x) => x.i === h.idx) + 1) % m.length].i; }
            else if (l.length) h.idx = (l[0].i === h.idx && l[1] ? l[1] : l[0]).i;
          }
        }
      }
    }

    // ---- intent
    for (const a of A) {
      if (a.out || !this.alive[a.team]) continue;
      const h = this.human(a), I = a.inp;
      I.jump = I.dive = I.ability = false; I.face = null;
      if (h && h.cmd) {
        const c = h.cmd, idle = c.wish.lengthSq() < 0.01;
        h.idleT = idle ? (h.idleT || 0) + dt : 0;
        I.wish.copy(c.wish); I.boost = c.boost; I.jump = c.jump; I.jumpHeld = c.jumpHeld; I.dive = c.dive; I.ability = c.ability;
        // hands off the stick: your athlete keeps running the route instead of standing around
        if (live && h.idleT > 0.25 && this.holder !== a && (this.mode !== 'lts')) { const j = I.jump, d = I.dive, ab = I.ability, jh = I.jumpHeld; think(this, a, dt); I.jump = I.jump || j; I.dive = d; I.ability = ab; I.jumpHeld = I.jumpHeld || jh; }
        if (live && this.holder === a && this.mode === 'downs' && !this.crossed && !this.passed && idle) I.face = this.field.dir(a.pos, a.team, V());
      } else if (live) think(this, a, dt);
      else { I.wish.set(0, 0, 0); I.boost = false; I.jumpHeld = false; }
      if (!live) {
        I.jump = I.dive = I.ability = false;
        if (this.phase !== 'td' && this.phase !== 'dead') I.wish.set(0, 0, 0);
        else I.wish.multiplyScalar(h ? 0.8 : 0);
      }
      if (I.ability && a.useAbility(this)) I.ability = false;
    }

    // ---- bodies
    if (live) this.contacts(dt);
    const opt = { onHazard: (a, p) => { if (a.state !== 'down') { a.knock(p.vel.clone().multiplyScalar(0.5).addScaledVector(a.up, 7), 1.6); this.emit('clothesline', { a }); if (this.holder === a && live) { if (this.mode === 'downs') this.endPlay('tackle', a); else this.loose(a.pos.clone(), a.up.clone().multiplyScalar(10)); } } } };
    const emit = (t, d) => this.emit(t, d);
    for (const a of A) {
      if (!this.alive[a.team]) continue;
      if (a.out) { if ((a.outT += dt) > 1.5 && this.phase !== 'td') this.respawn(a); continue; }
      const D = this.human(a) ? 1 : 0.86 + this.diff[a.team] * 0.15;
      opt.speedMul = D * (this.holder === a ? 0.965 : 1); opt.friction = undefined;
      if (this.phase === 'presnap' || this.phase === 'intro') { a.inp.wish.set(0, 0, 0); }
      a.step(this.world, dt, emit, opt);
      if (a.celebrate) a.celebrate += dt;
      if (this.world.dead(a.pos, a.s)) this.fellOut(a);
      else if (live && a.grounded && a.state === 'run' && !a.path) for (const p of this.world.pads) if ((this.human(a) || a.ai.pad === p) && a.pos.distanceTo(p.pos) < 2.3 && !(a.padT > this.t)) {
        a.padT = this.t + 2.2; const end = p.to.clone(); this.world.snap(end, R + 0.2);
        a.fly(this.world.path(a.pos.clone(), end, 5, 1.2), p.T); this.emit('pad', { a, p }); break;
      }
    }

    if (live) {
      this.playT = (this.playT || 0) + dt;
      this.stepBall(dt);
      const c = this.holder;
      if (c && this.phase === 'live' && this.mode !== 'lts') {
        const pr = this.field.prog(c.pos);
        if (this.mode === 'downs' && c.team === this.off && !this.crossed && (pr - this.spot) * this.sgn(c.team) * this.field.yd > 1.5) this.crossed = true;
        if (c.s.d < 16 && ((c.team === 0 && pr >= 100) || (c.team === 1 && pr <= 0))) this.touchdown(c);
        else if (this.mode === 'downs' && c.state === 'getup') this.endPlay('tackle', c); // dived and landed: down by choice
      }
      if (this.mode === 'lts') this.stepLTS(dt);
      else { this.clock = Math.max(0, this.clock - dt); if (this.mode === 'street' && this.clock <= 0 && this.score[0] !== this.score[1] && this.phase === 'live') this.finish(); }
      if (this.mode === 'downs' && this.playT > 32 && this.phase === 'live') { const c2 = this.holder; if (c2) this.endPlay('tackle', c2); else this.endPlay('lostball'); }
    } else if (this.ball.state === 'held') this.stepBall(0);

    this.stepPhase();
  }

  stepPhase() {
    const T = this.phaseT;
    switch (this.phase) {
      case 'intro': if (T > (this.o.intro ?? 1)) { if (this.mode === 'lts') this.setPhase('live'); else this.setPhase('presnap'); } break;
      case 'presnap': {
        const human = this.humans.some((h) => this.mode === 'downs' && h.team === this.off);
        if (T > (this.mode === 'street' ? 1.6 : human ? 25 : 2.6)) { this.phaseT = 1; this.snap(); }
        break;
      }
      case 'dead': if (T > (this.o.fast ? 0.1 : 1.9)) this.advance(); break;
      case 'td': if (T > (this.o.fast ? 0.1 : this.o.tdTime ?? 6)) this.advance(); break;
    }
  }

  advance() {
    if (this.mode === 'downs' && this.clock <= 0) {
      if (this.quarter >= this.quarters && this.score[0] !== this.score[1]) return this.finish();
      if (this.quarter >= this.quarters && this.o.noOT) return this.finish();
      this.quarter++; this.clock = this.quarter > this.quarters ? this.qLen / 2 : this.qLen;
      this.emit('quarter', { q: this.quarter, ot: this.quarter > this.quarters });
      if (this.quarter === 3) { this.world.regrow?.(); this.next = () => this.newDrive(1 - (this.o.firstOff ?? 0), (this.o.firstOff ?? 0) === 0 ? 75 : 25, 0); }
    }
    const n = this.next; this.next = null; if (n) n();
  }

  lateralTarget(a) {
    const any = this.canThrow(a) === 'any';
    let best = null, bs = 1e9;
    for (const m of this.mates(a)) {
      if (!m.free) continue; const d = m.pos.distanceTo(a.pos);
      if (d > 45 || (!any && !this.isBackward(a, m))) continue;
      const cover = this.foes(m).reduce((x, f) => Math.min(x, f.pos.distanceTo(m.pos)), 12);
      const s = d - cover * 1.5; if (s < bs) { bs = s; best = m; }
    }
    return best;
  }

  stepLTS(dt) {
    const h = this.holder; if (h) this.score[h.team] += dt;
    this.elimT -= dt;
    if (this.elimT <= 0) {
      const live = this.alive.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      live.sort((x, y) => this.score[x] - this.score[y] || (this.humans.some((q) => q.team === x) ? 1 : -1));
      const cut = live[0]; this.alive[cut] = false; this.place.unshift(cut);
      for (const a of this.athletes) if (a.team === cut) { this.emit('beamed', { a, pos: a.pos.clone() }); if (this.holder === a) this.loose(a.pos.clone(), a.up.clone().multiplyScalar(12), true); a.out = true; }
      this.emit('eliminated', { team: cut, left: live.length - 1 });
      this.world.shrinkTo(Math.max(14, this.world.radius - 5)); this.elimT = 22;
      if (live.length <= 2) { this.place.unshift(live[1]); this.finish(); }
    }
  }
}
const _v = V(), _e = V();
