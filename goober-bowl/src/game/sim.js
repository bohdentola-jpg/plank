// The football brain. Pure logic - no graphics - so it can also be simulated headless.
// World: x across, z along the field. Team 0 always attacks +z, team 1 attacks -z. Units: yards.
import { Rng, clamp, lerp, angDiff } from '../core/util.js';
import { formation, route, BASE, DEFENSE } from '../data/plays.js';

const OFF = ['Q', 'C', 'X', 'Z', 'H'], DEF = ['DL', 'LB', 'CB1', 'CB2', 'S'];
export const ROLE_KEY = { QB: 'Q', C: 'C', X: 'X', Z: 'Z', H: 'H', DL: 'DL', LB: 'LB', CB1: 'CB1', CB2: 'CB2', S: 'S' };
const H = Math.hypot;
const noInput = () => ({ mx: 0, mz: 0, sprint: false, down: {}, held: {} });

export class Match {
  constructor(o) {
    this.o = o; this.rng = new Rng(o.seed ?? 1); this.teams = o.teams; this.user = o.user ?? 0;
    this.L = o.length ?? 80; this.hw = (o.width ?? 36) / 2; this.EZ = this.L < 60 ? 7 : 10; this.toGain = this.L < 50 ? 8 : 10;
    this.g = 21 * (o.gravity ?? 1); this.trac = o.traction ?? 1; this.wind = o.wind ?? 0; this.mode = o.mode ?? 'game';
    this.qLen = o.quarter ?? 90; this.q = 1; this.clock = this.qLen; this.score = [0, 0]; this.meter = [.35, .35]; this.t = 0; this.events = []; this.fx = []; this.pickups = [];
    this.stats = [0, 1].map(() => ({ pass: 0, comp: 0, att: 0, rush: 0, car: 0, int: 0, fum: 0, sacks: 0, lat: 0, tds: 0, first: 0, plays: 0 }));
    this.diff = o.difficulty ?? 1; this.to = [2, 2];
    this.squads = this.teams.map((tm, t) => tm.players.map((p, i) => this.mk(p, t, i)));
    this.P = []; this.ball = { st: 'dead', x: 0, y: .2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
    this.phase = 'wait'; this.pos = 0; this.los = 0; this.down = 1; this.first = 0; this.ctl = null; this.after = null; this.meterK = null; this.hist = [];
  }
  mk(p, team, i) {
    const pk = this.teams[team].perk?.st ?? {}, s = {}; for (const k of ['spd', 'str', 'hnd', 'arm', 'mov', 'def']) s[k] = clamp((p.st[k] ?? 50) + (pk[k] ?? 0) + (p.bonus?.[k] ?? 0), 10, 125);
    return { ref: p, team, idx: i, id: team * 10 + i, role: ROLE_KEY[p.role], off: i < 5, st: s, perk: p.perkId, name: p.name, num: p.num, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, face: null, busy: 0, down: 0, stam: 1, act: null, eng: null, cd: 0, task: null, conf: 0 };
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  dir(t) { return t === 0 ? 1 : -1; }
  get def() { return 1 - this.pos; }
  toGoal(z, t = this.pos) { return this.L / 2 - z * this.dir(t); }
  yardText(z) { const y = Math.round(this.L / 2 - Math.abs(z)); return y; }
  vmax(p) {
    let v = 5.9 + p.st.spd * .031; if (p.role === 'DL' || p.role === 'C') v *= .94; if (p === this.ball.holder) v *= .955;
    if (p.perk === 'track' && p === this.ball.holder) v *= 1 + Math.min(.09, p.runT * .02);
    for (const f of this.fx) { if (f.slowTeam === p.team) v *= f.k === 'freeze' ? .42 : .74; if (f.fast === p.team && (!f.only || f.only === p)) v *= 1.3; if (f.big === p) v *= 1.06; }
    if (p.slow > this.t) v *= p.slowK ?? .8;
    if (p.team !== this.user && this.user >= 0) v *= [.93, .975, 1.005, 1.035][this.diff]; return v;
  }
  has(p, perk) { return p.perk === perk; }

  // ---------- setup ----------
  start(rec = this.rng.int(0, 1)) { this.openRec = rec; this.kickoff(1 - rec); }
  setBall(z, team, down = 1) { this.pos = team; this.los = clamp(z, -this.L / 2 + 1, this.L / 2 - 1); this.down = down; if (down === 1) this.first = this.los + this.dir(team) * Math.min(this.toGain, this.toGoal(this.los, team)); this.phase = 'call'; this.play = null; this.defPlay = null; this.pick = [null, null]; this.emit('call'); }
  kickoff(kicker) {
    this.kicker = kicker; this.pos = kicker; this.special = 'kickoff'; const d = this.dir(kicker), z = -d * this.L * .16; this.los = z; this.phase = 'kick'; this.meterK = { st: 0, v: 0, kind: 'kickoff' }; this.play = null; this.unit(1 - kicker, 1 - kicker, 0);
    const K = this.squads[kicker].slice(5), R = this.squads[1 - kicker].slice(0, 5); this.P = [...K, ...R]; this.reset();
    const xs = { DL: -2.2, LB: 0, CB1: -this.hw * .7, CB2: this.hw * .7, S: this.hw * .35 };
    for (const p of K) this.put(p, p.role === 'LB' ? -.6 : xs[p.role], z - d * (p.role === 'LB' ? 5 : 1.2), d);
    const rz = z + d * this.L * .56; for (const p of R) { const s = { H: [0, rz], X: [-this.hw * .5, z + d * 17], Z: [this.hw * .5, z + d * 17], C: [0, z + d * 13], Q: [this.hw * .25, rz - d * 9] }[p.role]; this.put(p, s[0], s[1], -d); }
    this.ball = { st: 'tee', x: 0, y: .2, z, vx: 0, vy: 0, vz: 0, spin: 0, holder: null }; this.kickMan = K.find(p => p.role === 'LB'); this.ctl = kicker === this.user ? this.kickMan : R.find(p => p.role === 'H'); if (this.user < 0) this.ctl = null; this.aim = 0; this.aiKick = 1.2; this.emit('kickoff', { team: kicker });
  }
  unit() {}
  put(p, x, z, d) { p.x = x; p.z = z; p.vx = p.vz = 0; p.yaw = d > 0 ? 0 : Math.PI; }
  reset() { for (const p of this.P) { Object.assign(p, { y: 0, vy: 0, busy: 0, down: 0, stam: 1, act: null, eng: null, cd: 0, task: null, runT: 0, prog: 0, wrap: null, jukeT: 0, spinT: 0, stiffT: 0, truckT: 0, hurdT: 0, block: null, tried: -1, noBlock: 0, conf: 0, slow: 0, broke: 0, hist: [], carryT: 0 }); } this.fx = []; }

  choosePlay(play, flip = false) { this.play = play; this.flip = flip; if (this.defPlay) this.lineup(); }
  chooseDef(d) { this.defPlay = d; if (this.play) this.lineup(); }
  autoPick(side) { side === 'off' ? this.choosePlay(...this.aiOffCall()) : this.chooseDef(this.aiDefCall()); }

  lineup(teleport = false) {
    this.special = this.play.kick ?? null; const o = this.pos, d = this.dir(o), fresh = !this.P.length || this.P.some(p => p.team === o && !p.off) || teleport; const prev = new Map(this.P.map(p => [p, [p.x, p.z]]));
    this.P = [...this.squads[o].slice(0, 5), ...this.squads[1 - o].slice(5)]; const F = formation(this.play, this.flip, this.hw); this.reset(); this.bx = 0;
    const sx = -d, W = (l) => ({ x: l.x * sx, z: this.los + l.z * d }); // offence's left is the viewer's left
    this.routes = {}; const off = this.R = {};
    for (const p of this.P) if (p.team === o) { off[p.role] = p; const f = F[p.role], w = W(f); p.set = { ...w, yaw: d > 0 ? 0 : Math.PI }; if (p.role !== 'Q') p.path = this.routes[p.role] = route(this.play[p.role], f, this.flip).map(q => ({ ...q, x: clamp(q.x * sx, -this.hw + 1, this.hw - 1), z: this.los + q.z * d })); p.i = 0; p.timer = 0; }
    const D = this.D = {}; for (const p of this.P) if (p.team !== o) { D[p.role] = p; this.alignDef(p, off, d); }
    for (const p of this.P) { const pv = prev.get(p); const st = p.set; if (pv && !fresh && H(pv[0] - st.x, pv[1] - st.z) < 45) { p.x = pv[0]; p.z = pv[1]; } else { p.x = st.x + (p.team ? 1 : -1) * 2; p.z = st.z - (p.team === o ? d : -d) * 5; } }
    this.ball = { st: 'spot', x: 0, y: .16, z: this.los, vx: 0, vy: 0, vz: 0, spin: 0, holder: null }; this.phase = 'line'; this.lineT = 0; this.meterK = this.special ? { st: 0, v: 0, kind: this.special } : null; this.aim = 0; this.aiKick = 1;
    this.ctl = this.user < 0 ? null : this.user === o ? off.Q : (this.defPick && D[this.defPick]) || D.LB; this.elig = ['X', 'Z', 'H', 'C'].filter(r => !(this.routes[r][0].block > 5) && !(r === 'C' && this.routes.C[0].kill)); this.fpass = false; this.seqI = 0; this.playStart = this.los; this.liveT = 0; this.lats = 0; this.emit('lineup');
  }
  alignDef(p, off, d) {
    const [k, a, b] = (this.special ? { DL: 'rush', LB: 'rush', CB1: 'man X', CB2: 'man Z', S: this.special === 'punt' ? 'ret' : 'deep 0' }[p.role] : this.defPlay[p.role]).split(' '); let x = 0, z = 5; const T = { k, a, b };
    if (k === 'rush') { x = p.role === 'DL' ? .5 : 1.6; z = 1.1; } else if (k === 'blitz') { x = (a === '+' ? 3.2 : -3.2); z = 2.4; } else if (k === 'man' || k === 'press') { const m = off[a]; T.m = m; x = m.set.x * -d; z = k === 'press' ? 1.7 : a === 'H' ? 5 : 5.5; if (a === 'H') x = clamp(x, -9, 9) * .8 || .5; else x -= Math.sign(x) * .7; }
    else if (k === 'zone') { x = +a * this.hw; z = +b * .8; } else if (k === 'deep') { x = +a * this.hw; z = Math.min(13, this.toGoal(this.los) + 5); } else if (k === 'fit') { x = +a; z = 3.6; } else if (k === 'spy') { z = 4.4; } else if (k === 'robber') { z = 9; } else if (k === 'ret') { z = Math.min(this.toGoal(this.los) - 4, 38); T.k = 'deep'; T.a = 0; }
    z = Math.min(z, this.toGoal(this.los) + this.EZ - 1.5); p.task = T; p.set = { x: clamp(x * -d, -this.hw + 1, this.hw - 1), z: this.los + z * d, yaw: d > 0 ? Math.PI : 0 };
  }
  snap() {
    if (this.phase !== 'line') return; if (this.special) return; this.phase = 'live'; this.liveT = 0; const q = this.R.Q; for (const p of this.P) { if (H(p.x - p.set.x, p.z - p.set.z) > 1.5) { p.x = p.set.x; p.z = p.set.z; } p.vx = p.vz = 0; }
    this.ball.st = 'snap'; this.ball.t = 0; this.stats[this.pos].plays++; this.emit('snap'); q.dropZ = q.z - this.dir(this.pos) * (Math.abs(q.z - this.los) < 3 ? 4.6 : 1.8); this.aiThink = 0; this.meterAt = this.meter[this.pos];
  }

  // Quest mode: drop a runner straight into the open field. defs/mates: [role, x, z] in absolute yards.
  free(role, x, z, defs, mates) {
    this.pos = 0; this.los = z; this.down = 1; this.first = this.L / 2; this.play = BASE.find(p => p.name === 'Dive Bomb'); this.defPlay = DEFENSE.find(d => d.id === 'wall') ?? DEFENSE[0]; this.lineup(true); this.events = this.events.filter(e => e.type !== 'lineup'); this.seqI = 99; const h = this.R[role]; const keep = new Set([h]);
    this.put(h, x, z, 1); for (const [r, a, b] of mates) { const p = this.R[r]; if (p === h) continue; this.put(p, a, b, 1); keep.add(p); } for (const [r, a, b] of defs) { const p = this.D[r]; this.put(p, a, b, -1); p.task = { k: 'rush' }; keep.add(p); } this.P = this.P.filter(p => keep.has(p)); for (const p of this.P) p.set = { x: p.x, z: p.z, yaw: p.yaw };
    Object.assign(this.ball, { st: 'held', holder: h, x, z, y: 1 }); this.gotBall(h); h.gotT = this.t - 1; this.ctl = h; this.phase = 'live'; this.liveT = 0; this.playStart = z; this.lats = 0; this.fpass = false; this.meterAt = this.meter[0];
  }

  // ---------- AI play calling ----------
  aiOffCall() {
    const T = this.teams[this.pos], tg = Math.abs(this.first - this.los), goal = this.toGoal(this.los), d = this.down, r = this.rng, tend = T.tend ?? {}; const book = [...BASE, ...(T.plays ?? [])];
    const late = this.q >= 4 && this.score[this.pos] < this.score[this.def] && this.clock < 60;
    if (d === 4 && this.mode === 'game' && !this.conv) { const fgD = goal + this.EZ + 8; const diff = this.score[this.def] - this.score[this.pos]; if (!(late && diff > 3) || goal > this.L) { if (fgD < 30 + T.players[0].st.arm * .26 && !(late && diff > 3)) return [BASE.at(-1), false]; if (tg > 1.6 && goal > this.L * .42 && !late) return [BASE.at(-2), false]; } }
    let w = d >= 3 && tg > 7 ? { deep: 3, mid: 5, short: 2, run: .6, special: 1.2 } : tg <= 3 ? { deep: .8, mid: 1, short: 3, run: 5, special: .6 } : { deep: 1.6, mid: 2.6, short: 2.6, run: 3, special: .9 };
    if (goal < 8) { w.deep = 0; w.mid *= .5; w.short *= 1.4; } if (late) { w.run *= .2; w.deep *= 1.8; } for (const k in tend) if (w[k]) w[k] *= tend[k];
    const sum = Object.values(w).reduce((a, b) => a + b); let x = r.next() * sum, cat = 'mid'; for (const k in w) { x -= w[k]; if (x < 0) { cat = k; break; } }
    const opts = book.filter(p => p.cat === cat && !p.kick); return [r.pick(opts), r.chance(.5)];
  }
  aiDefCall() {
    const tg = Math.abs(this.first - this.los), d = this.down, r = this.rng; const w = { stick: 3, press: 1.4, house: .9, lbblitz: 1.5, c2: 2.6, c3: 1.6, wall: 1.6, spy: 1 };
    if (tg <= 3) { w.wall = 4; w.c3 = .3; } if (d >= 3 && tg > 8) { w.c3 = 4; w.wall = .2; w.lbblitz = 2.2; } if (this.toGoal(this.los) < 8) { w.c3 = 0; w.press = 2.5; w.wall = 3; } const last = this.hist.slice(-4).filter(c => c === 'run').length; w.wall += last * .8; if (this.teams[this.def].perk?.reads && this.play?.run) w.wall += 3;
    let x = r.next() * Object.values(w).reduce((a, b) => a + b); for (const k in w) { x -= w[k]; if (x < 0) return DEFENSE.find(p => p.id === k); } return DEFENSE[0];
  }

  // ---------- main step ----------
  step(dt, inp = noInput()) {
    this.t += dt; this.inp = inp;
    for (const f of this.fx) f.t -= dt; this.fx = this.fx.filter(f => f.t > 0);
    if (this.phase === 'line') { this.lineT += dt; this.stepLine(dt, inp); return; }
    if (this.phase === 'kick') { this.stepKickMeter(dt, inp); this.ambient(dt); return; }
    if (this.phase === 'dead') { this.deadT -= dt; this.move(dt); this.looseBall(dt); if (this.deadT <= 0) { this.phase = 'wait'; const f = this.after; this.after = null; f?.(); } return; }
    if (this.phase !== 'live') return;
    this.liveT += dt; if (this.mode === 'game' && !this.conv) { this.clock = Math.max(0, this.clock - dt); }
    this.think(dt); if (inp && this.ctl) this.control(this.ctl, inp, dt); this.move(dt); this.engage(dt); this.ballStep(dt); if (this.phase === 'live') this.tackles(dt); if (this.phase === 'live') this.bounds();
    if (this.phase === 'live' && this.liveT > (this.o.maxLive ?? 32)) this.dead('Whistle!', this.ball.holder ? this.ball.holder.z : this.los);
  }
  ambient(dt) { for (const p of this.P) { p.vx *= .8; p.vz *= .8; } }
  stepLine(dt, inp) {
    let ready = true; for (const p of this.P) { const dx = p.set.x - p.x, dz = p.set.z - p.z, d = H(dx, dz); if (p === this.ctl && this.pos !== this.user && this.lineT > .8) { const v = 5; p.vx = inp.mx * v; p.vz = inp.mz * v; if (this.pastLos(p, .8)) p.vz = -this.dir(p.team) * 1.5; } else if (d > .12) { const v = Math.min(11, d * 5); p.vx = dx / d * v; p.vz = dz / d * v; if (d > 1) ready = false; } else { p.vx = p.vz = 0; p.x = p.set.x; p.z = p.set.z; }
      p.x += p.vx * dt; p.z += p.vz * dt; const sp = H(p.vx, p.vz); p.yaw = sp > 1.5 && d > .6 ? Math.atan2(p.vx, p.vz) : p.yaw + angDiff(p.yaw, p.set.yaw) * Math.min(1, dt * 10); if (p === this.ctl && this.pos !== this.user) p.yaw = p.set.yaw; }
    this.ready = ready || this.lineT > 2.6; const off = this.pos;
    if (this.special) { if (this.ready) this.stepKickMeter(dt, inp); return; }
    if (off !== this.user) { if (this.ready && this.lineT > 1.7 + (this.snapWait ??= this.rng.range(0, 1.3))) { this.snapWait = null; this.snap(); } } else if (this.ready && inp.down.snap) this.snap();
    if (this.pos !== this.user && inp.down.switch) this.cycle();
  }
  pastLos(p, m = 0) { const d = this.dir(this.pos); return p.team === this.pos ? (p.z - this.los) * d > m : (p.z - this.los) * d < m; }
  cycle(best) { const D = this.P.filter(p => p.team === this.user && !p.down); if (!D.length) return; if (best || this.phase === 'live') { const b = this.ball.st === 'air' && this.ball.land ? this.ball.land : this.ball; const s = D.filter(p => p !== this.ctl && !(p.busy > .3)).sort((a, c) => H(a.x - b.x, a.z - b.z) - H(c.x - b.x, c.z - b.z)); if (s[0]) this.ctl = s[0]; } else this.ctl = D[(D.indexOf(this.ctl) + 1) % D.length]; this.emit('switch'); }

  // ---------- kicking ----------
  stepKickMeter(dt, inp) {
    const m = this.meterK; if (!m) return; const mine = this.pos === this.user; this.aim = clamp(this.aim + (mine ? inp.mx * dt * .5 : 0), -.42, .42);
    if (mine) {
      if (m.st === 0 && inp.down.snap) { m.st = 1; m.v = 0; m.up = true; this.emit('ui'); }
      else if (m.st === 1) { m.v += dt * (m.up ? .95 : -.95); if (m.v >= 1) { m.v = 1; m.up = false; } if (m.v <= 0 && !m.up) { m.st = 0; } if (inp.down.snap) { m.pow = m.v; m.st = 2; m.a = 1; this.emit('ui'); } }
      else if (m.st === 2) { m.a -= dt * 1.9; if (inp.down.snap || m.a < -1) { m.acc = clamp(m.a, -1, 1); this.kickIt(m.pow, m.acc); } }
    } else if ((this.aiKick -= dt) < 0) { const s = [.3, .2, .13, .08][this.user < 0 ? 1 : this.diff], fg = m.kind === 'fg', D = this.toGoal(this.los) + this.EZ + 8; if (m.kind !== 'kickoff') this.aim = m.kind === 'punt' ? this.rng.range(-.2, .2) : -this.wind * .01 * this.dir(this.pos); this.kickIt(m.kind === 'kickoff' ? this.rng.range(.78, 1) : clamp(this.rng.range(.86, 1) + (fg && D < 26 ? .02 : 0), 0, 1), this.rng.range(-1, 1) * s); }
  }
  kickIt(pow, acc) {
    const kind = this.meterK.kind, d = this.dir(this.pos), k = kind === 'kickoff' ? this.kickMan : this.R.Q, arm = k.st.str * .4 + k.st.arm * .6; this.meterK = null; this.phase = 'live'; this.liveT = 0; k.act = { n: kind === 'punt' ? 'punt' : 'kick', t: this.t }; k.busy = 1.1;
    const delay = kind === 'punt' ? .46 : .34; if (kind !== 'kickoff') { this.ball.st = 'snap'; this.ball.t = 0; this.ball.to = kind === 'fg' ? this.R.H : k; if (kind === 'fg') this.R.H.act = { n: 'hold', t: this.t }; k.act.t += .5; k.busy = 1.6; }
    this.pend = { t: (kind === 'kickoff' ? delay : .5 + delay), fire: () => {
      const b = this.ball, ang = this.aim + acc * (kind === 'fg' ? .16 : .13), el = kind === 'fg' ? .72 : kind === 'punt' ? .95 : .82, R = (kind === 'fg' ? 33 + arm * .3 : kind === 'punt' ? 26 + arm * .26 : this.L * .56 + arm * .1 + 2) * (.55 + pow * .47), v = Math.sqrt(R * this.g / Math.sin(2 * el)) * (kind === 'fg' ? 1.05 : 1);
      if (kind === 'punt') { b.x = k.x; b.z = k.z + d; b.y = .8; } else if (kind === 'fg') { b.x = this.R.H.x; b.z = this.R.H.z + d * .4; b.y = .3; } else { b.x = 0; b.y = .3; } b.vx = Math.sin(ang) * Math.cos(el) * v * d + this.wind * .12; b.vz = Math.cos(ang) * Math.cos(el) * v * d; b.vy = Math.sin(el) * v; b.st = 'air'; b.kind = kind; b.from = k; b.holder = null; b.t = 0; b.land = this.landing(1.1); b.passed = false; this.emit('boot', { kind, pow }); if (kind === 'fg') { const block = this.rng.chance(.02); if (block) { b.vx *= -.2; b.vz *= -.3; b.vy *= .5; this.emit('say', { text: 'BLOCKED!' }); } }
    } };
    if (kind === 'punt' || kind === 'kickoff') { const R = this.P.filter(p => p.team !== this.pos); this.returner = R.find(p => p.role === (kind === 'punt' ? 'S' : 'H')); if (this.pos !== this.user && this.user >= 0) this.ctl = this.returner; }
  }
  landing(h = 1.2) { const b = this.ball, c = b.y - h, t = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * this.g * Math.max(c, -b.vy * b.vy / (2 * this.g))))) / this.g; return { x: b.x + b.vx * t, z: b.z + b.vz * t, t }; }

  // ---------- movement ----------
  steer(p, x, z, sp = 1, arrive = 0) { const dx = x - p.x, dz = z - p.z, d = H(dx, dz); if (d < .08) { p.wx = p.wz = 0; return; } const v = this.vmax(p) * sp * (arrive ? Math.min(1, d / arrive) : 1); p.wx = dx / d * v; p.wz = dz / d * v; }
  move(dt) {
    for (const p of this.P) {
      p.busy = Math.max(0, p.busy - dt); p.cd = Math.max(0, p.cd - dt); p.noBlock = Math.max(0, p.noBlock - dt); let wx = p.wx ?? 0, wz = p.wz ?? 0;
      if (p.down) { wx = wz = 0; } else if (p.busy > 0 && !p.free) { wx = p.slideX ?? 0; wz = p.slideZ ?? 0; }
      if (this.phase === 'dead' && !p.down && p.busy <= 0) { wx *= .0; wz *= .0; }
      if (p.eng) { wx = p.pushX ?? 0; wz = p.pushZ ?? 0; }
      let tr = this.trac; for (const f of this.fx) if (f.slip === p.team) tr *= .22; if (p.down) tr = Math.max(.35, tr * .6);
      const acc = (17 + p.st.mov * .17) * tr * (p.down ? .7 : 1), ax = wx - p.vx, az = wz - p.vz, a = H(ax, az), mx = acc * dt; if (a > mx) { p.vx += ax / a * mx; p.vz += az / a * mx; } else { p.vx = wx; p.vz = wz; }
      p.x += p.vx * dt; p.z += p.vz * dt; if (p.y > 0 || p.vy > 0) { p.vy -= 19 * (this.o.gravity ?? 1) * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; } }
      const sp = H(p.vx, p.vz); let ty = p.yaw; if (p.lock) ty = p.lock.yaw ?? Math.atan2(p.lock.x - p.x, p.lock.z - p.z); else if (sp > .8) ty = Math.atan2(p.vx, p.vz); if (!p.down) p.yaw += angDiff(p.yaw, ty) * Math.min(1, dt * 13); if (p === this.ball.holder) p.runT += dt;
      p.x = clamp(p.x, -this.hw - 3, this.hw + 3); p.z = clamp(p.z, -this.L / 2 - this.EZ - 3, this.L / 2 + this.EZ + 3);
    }
    // keep bodies from overlapping
    for (let i = 0; i < this.P.length; i++) for (let j = i + 1; j < this.P.length; j++) { const a = this.P[i], b = this.P[j]; if (a.down || b.down || a.y > .4 || b.y > .4) continue; const dx = b.x - a.x, dz = b.z - a.z, d = H(dx, dz), m = a.eng === b ? .78 : a.team === b.team ? .62 : .7; if (d < m && d > .001) { const k = (m - d) * .5 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  }

  // ---------- user control ----------
  control(p, inp, dt) {
    if (p.down || p.wrap) { if (p.wrap && p === this.ball.holder && inp.down.lateral) this.lateral(p, inp.mx, inp.mz); return; }
    const b = this.ball, mag = H(inp.mx, inp.mz), has = b.holder === p, D = inp.down; const spr = inp.sprint && p.stam > .02 && mag > .3; p.stam = clamp(p.stam + (spr ? -dt * .2 : dt * .13), 0, 1);
    const v = this.vmax(p) * (spr ? 1.07 : .9) * Math.min(1, mag);
    const seqing = this.seqI < this.play?.seq.length && has;
    if (p.busy <= 0) {
      if (mag > .15 && !(seqing && this.liveT < 2.6)) { p.wx = inp.mx / mag * v; p.wz = inp.mz / mag * v; }
      else if (has && !seqing) { p.wx = p.wz = 0; }
      else if (!has && !(b.st === 'air' && b.target === p) && p.team !== this.pos && this.liveT > .2 && !p.assist) { p.wx *= .0; p.wz *= .0; }
    }
    if (has) {
      if (this.canPass(p) && !seqing) { p.lock = mag < .2 || !this.pastLos(p) ? { yaw: this.dir(p.team) > 0 ? 0 : Math.PI } : null;
        for (let i = 0; i < 4; i++) { const r = ['X', 'Z', 'H', 'C'][i]; if (D['r' + r] && !this.pend && !this.windup) this.windup = { r: this.passTarget(r, p), t: this.t, key: 'r' + r }; }
        if (this.windup && !inp.held[this.windup.key] || (this.windup && this.t - this.windup.t > .45)) { const w = this.windup; this.windup = null; if (w.r) this.throwTo(p, w.r, clamp((this.t - w.t) / .34), inp.mx, inp.mz); }
        if (D.throwaway) this.throwAway(p);
      } else p.lock = null;
      if (D.lateral) this.lateral(p, inp.mx, inp.mz);
      if (!this.canPass(p) || this.pastLos(p)) this.moves(p, inp);
      if (D.power) this.usePower(p.team);
    } else if (b.st === 'air' && p.team === (b.from?.team ?? -1) && b.kind !== 'kickoff') {
      if (b.target === p && mag < .3) { this.steer(p, b.land.x, b.land.z, 1.02, .5); } if (D.catch) { p.catchT = this.t; }
    } else if (p.team !== (b.holder?.team ?? this.pos)) {
      if (D.switch) this.cycle(true); else if (D.dive && p.busy <= 0) this.lunge(p); else if (D.hit && p.busy <= 0) { p.hitT = this.t + .4; p.act = { n: 'hit', t: this.t }; p.vx *= 1.25; p.vz *= 1.25; p.cdMiss = 1; } else if (D.swat && p.y === 0) { p.vy = 5.6; p.act = { n: 'swat', t: this.t }; p.swatT = this.t; } if (D.power) this.usePower(p.team);
    }
  }
  moves(p, inp) {
    if (p.busy > 0 || p.cd > 0) return; const D = inp.down, side = inp.jx ? Math.sign(inp.jx) : 0;
    if (D.juke && side) this.juke(p, side); else if (D.spin) this.spin(p); else if (D.stiff) this.stiff(p); else if (D.truck) this.truck(p); else if (D.hurdle) this.hurdle(p); else if (D.dive) this.diveCarry(p);
  }
  juke(p, side) { p.jukeT = this.t + .36; p.jukeS = side; p.cd = .55; const v = H(p.vx, p.vz) || 1, fx = p.vx / v, fz = p.vz / v; const s = -side * (this.user >= 0 && p.team === this.user ? 1 : 1); p.busy = .24; p.slideX = fx * v * .55 + (p === this.ctl ? side * 6.5 : fz * s * 6.5); p.slideZ = fz * v * .62 + (p === this.ctl ? 0 : -fx * s * 6.5); p.act = { n: 'juke', t: this.t, m: side > 0 }; this.emit('move', { k: 'juke', p }); }
  spin(p) { p.spinT = this.t + .42; p.cd = .75; p.act = { n: 'spin', t: this.t }; this.emit('move', { k: 'spin', p }); }
  stiff(p) { p.stiffT = this.t + .5; p.cd = .7; p.act = { n: 'stiff', t: this.t }; this.emit('move', { k: 'stiff', p }); }
  truck(p) { p.truckT = this.t + .5; p.cd = .8; p.act = { n: 'truck', t: this.t }; this.emit('move', { k: 'truck', p }); }
  hurdle(p) { p.hurdT = this.t + .55; p.cd = .9; p.vy = 5.1; p.act = { n: 'hurdle', t: this.t }; this.emit('move', { k: 'hurdle', p }); }
  diveCarry(p) { const v = Math.max(5.5, H(p.vx, p.vz)), y = Math.atan2(p.vx, p.vz) || p.yaw; p.busy = 9; p.slideX = Math.sin(p.yaw) * v * .9; p.slideZ = Math.cos(p.yaw) * v * .9; p.act = { n: 'carrydive', t: this.t }; p.wrap = { t: .42, dive: 1 }; }
  lunge(p) { const h = this.ball.holder ?? this.ball, tx = h.x + (h.vx ?? 0) * .22, tz = h.z + (h.vz ?? 0) * .22; let dx = tx - p.x, dz = tz - p.z; const d = H(dx, dz) || 1; if (d > 5) { dx = Math.sin(p.yaw); dz = Math.cos(p.yaw); } else { dx /= d; dz /= d; } p.yaw = Math.atan2(dx, dz); const v = this.vmax(p) * 1.15; p.busy = .95; p.slideX = dx * v; p.slideZ = dz * v; p.vx = dx * v; p.vz = dz * v; p.lungeT = this.t + .4; p.act = { n: 'tackle', t: this.t }; p.cd = 1.2; setSlide(p, .4); }

  // ---------- passing ----------
  canPass(p) { return !this.fpass && p.team === this.pos && !this.pastLos(p, .3) && !this.special && p === this.ball.holder && (p.role === 'Q' || !this.play.run || this.play.cat === 'special'); }
  passTarget(r, from) { let t = this.R[r]; if (t === from) t = this.R.Q; return t && !t.down ? t : null; }
  ahead(r, T) { // where will this receiver be in T seconds
    let x = r.x, z = r.z, i = r.i, wait = 0; let v = Math.max(3, Math.min(this.vmax(r), H(r.vx, r.vz) + 3)); const path = r.path; if (!path || r === this.R?.Q || r.free2) return { x: r.x + r.vx * T * .9, z: r.z + r.vz * T * .9 };
    let left = T, vm = this.vmax(r) * .97; while (left > 0 && i < path.length) { const p = path[i]; if (p.sit) return { x: p.x, z: p.z }; if (p.wait) { left -= p.wait; i++; continue; } if (p.block < 5) { left -= p.block; i++; continue; } if (p.block || p.kill) return { x, z }; const d = H(p.x - x, p.z - z), t = d / vm; if (t > left) { x += (p.x - x) * left / t; z += (p.z - z) * left / t; left = 0; } else { x = p.x; z = p.z; left -= t; i++; } }
    if (left > 0 && r.contX !== undefined) { x += r.contX * vm * left; z += r.contZ * vm * left; } return { x, z };
  }
  throwTo(p, r, bullet, ax = 0, az = 0) {
    const max = 30 + p.st.arm * .34 + (p.perk === 'cannon' ? 6 : 0); let T = .8, a; for (let i = 0; i < 5; i++) { a = this.ahead(r, T); const d = H(a.x - p.x, a.z - p.z); T = d / lerp(13.2 + p.st.arm * .055, 21 + p.st.arm * .1, bullet) + lerp(.18, .05, bullet); }
    a.x += ax * 1.8; a.z += az * 2.2; a.x = clamp(a.x, -this.hw + .3, this.hw - .3); a.z = clamp(a.z, -this.L / 2 - this.EZ + .5, this.L / 2 + this.EZ - .5);
    let d = H(a.x - p.x, a.z - p.z); const press = this.pressure(p), sp = H(p.vx, p.vz); if (d > max) { const k = max / d; a.x = p.x + (a.x - p.x) * k; a.z = p.z + (a.z - p.z) * k; d = max; }
    let sig = (.16 + d * .021) * (1.55 - p.st.arm * .0105) * (1 + press * (p.perk === 'cannon' ? .5 : .75)) * (1 + sp * .05) * (1 + bullet * .12); if (this.fx.some(f => f.magnet === p.team)) sig *= .2; if (p.team !== this.user && this.user >= 0) sig *= [1.45, 1.12, .92, .78][this.diff];
    const n = () => (this.rng.next() + this.rng.next() + this.rng.next() - 1.5) * 1.3; a.x += n() * sig; a.z += n() * sig;
    p.act = { n: 'throw', t: this.t }; p.busy = .5; p.slideX = p.vx * .3; p.slideZ = p.vz * .3; p.yaw = Math.atan2(a.x - p.x, a.z - p.z); p.lock = null;
    const fire = () => { if (this.ball.holder !== p || p.down) return; const b = this.ball; b.holder = null; b.st = 'air'; b.kind = 'pass'; b.from = p; b.target = r; b.t = 0; b.T = T; b.x = p.x + Math.sin(p.yaw) * .4; b.z = p.z + Math.cos(p.yaw) * .4; b.y = 1.95; b.vx = (a.x - b.x) / T; b.vz = (a.z - b.z) / T; b.vy = (1.35 - b.y + .5 * this.g * T * T) / T; b.land = { x: a.x, z: a.z, t: T }; b.d = d; b.bullet = bullet; b.tipped = false; this.fpass = true; this.stats[p.team].att++; this.passFrom = p; this.emit('throw', { d, bullet }); for (const q of this.P) q.react = this.t + (q.team === p.team ? 0 : lerp(.42, .12, clamp(q.st.def / 110)) + (q.perk === 'shadow' ? -.08 : 0)); if (this.user === p.team) this.ctl = r; else if (this.user >= 0 && this.ctl && H(this.ctl.x - a.x, this.ctl.z - a.z) > 9) this.cycle(true); };
    this.pend = { t: .2, fire };
  }
  throwAway(p) { p.act = { n: 'throw', t: this.t }; p.busy = .5; this.pend = { t: .2, fire: () => { const b = this.ball; if (b.holder !== p) return; b.holder = null; b.st = 'air'; b.kind = 'pass'; b.from = p; b.target = null; b.t = 0; b.T = 1.4; const s = p.x >= 0 ? 1 : -1; b.x = p.x; b.z = p.z; b.y = 1.9; b.vx = (s * (this.hw + 5) - p.x) / 1.4; b.vz = this.dir(p.team) * 9; b.vy = 12; b.land = { x: s * (this.hw + 5), z: p.z + b.vz * 1.4, t: 1.4 }; this.fpass = true; this.away = true; this.stats[p.team].att++; this.emit('throw', { d: 20, bullet: 0 }); } }; }
  pressure(p) { let m = 0; for (const q of this.P) if (q.team !== p.team && !q.down) { const d = H(q.x - p.x, q.z - p.z); if (d < 3.4) m = Math.max(m, (1 - d / 3.4) * (q.eng ? .45 : 1)); } return m; }
  // backwards toss: legal any time, any place
  latTarget(p, mx = 0, mz = 0) { const d = this.dir(p.team); let best = null, bs = -1e9; for (const q of this.P) { if (q === p || q.team !== p.team || q.down || q.busy > .5) continue; const dx = q.x - p.x, dz = (q.z - p.z) * d, D = H(dx, dz); if (dz > .35 || D > 14 || D < .7) continue; let s = -D * .35; for (const e of this.P) if (e.team !== p.team && !e.down) { s -= Math.max(0, 3.5 - H(e.x - q.x, e.z - q.z)) * 1.2; } if (H(mx, mz) > .3) s += (dx * mx + (q.z - p.z) * mz) / D * 6; if (s > bs) { bs = s; best = q; } } return best; }
  lateral(p, mx, mz) {
    if (this.pend) return; const r = this.latTarget(p, mx, mz); if (!r) { this.emit('nolat'); return; } const d = this.dir(p.team), b = this.ball; const D = H(r.x - p.x, r.z - p.z), T = .16 + D / 19; let x = r.x + r.vx * T, z = r.z + r.vz * T; if ((z - p.z) * d > -.15) z = p.z - d * .3;
    p.act = p.wrap ? p.act : { n: 'pitch', t: this.t }; b.holder = null; b.st = 'air'; b.kind = 'lateral'; b.from = p; b.target = r; b.t = 0; b.T = T; b.x = p.x; b.z = p.z; b.y = p.wrap ? .9 : 1.1; const e = p.wrap ? .5 : .16; x += this.rng.range(-e, e); z += this.rng.range(-e, e) * (d < 0 ? 1 : 1); b.vx = (x - b.x) / T; b.vz = (z - b.z) / T; b.vy = (1.15 - b.y + .5 * this.g * T * T) / T; b.land = { x, z, t: T }; b.tipped = false; this.lats++; this.stats[p.team].lat++; p.lock = null; if (this.user === p.team) this.ctl = r; r.react = 0; this.emit('lateral', { p, r }); if (!p.wrap) { p.busy = .3; p.slideX = p.vx * .8; p.slideZ = p.vz * .8; }
  }

  // ---------- AI ----------
  think(dt) {
    const b = this.ball, off = this.pos, d = this.dir(off); this.aiThink -= dt; const loose = b.st === 'loose';
    if (this.pend && (this.pend.t -= dt) <= 0) { const f = this.pend; this.pend = null; f.fire(); if (this.phase !== 'live') return; }
    if (b.st === 'tee') { for (const p of this.P) p.wx = p.wz = 0; return; }
    for (const p of this.P) {
      if (p.down || p.busy > 0 || p.eng) { if (!p.eng && !p.down && p.busy > 0) continue; if (p.down) continue; }
      p.wx = p.wx ?? 0; p.lock = p === b.holder && this.canPass(p) ? p.lock : null; const mine = p === this.ctl;
      if (loose) { const dd = H(b.x - p.x, b.z - p.z); this.steer(p, b.x + b.vx * .2, b.z + b.vz * .2, 1.03); if (mine && this.inp && H(this.inp.mx, this.inp.mz) > .2) continue; continue; }
      if (b.st === 'air' && ['kickoff', 'punt'].includes(b.kind)) { this.kickAI(p); continue; }
      const poss = b.holder ? b.holder.team : b.kind === 'lateral' && b.from ? b.from.team : off;
      if (b.holder === p) { this.holderAI(p, dt, mine); continue; }
      if (p.team === poss) this.mateAI(p, dt, poss); else this.defAI(p, dt, poss);
    }
  }
  kickAI(p) { const b = this.ball, L = b.land; if (p === this.returner) { this.steer(p, L.x, L.z, 1.02, .6); if (H(L.x - p.x, L.z - p.z) < 1.2) p.lock = { yaw: this.dir(p.team) > 0 ? 0 : Math.PI }; return; } if (p.team === this.pos) { if (p === b.from && p.busy > 0) return; const off = (p.idx % 5 - 2) * 2.4; this.steer(p, L.x + off, L.z, 1); } else { // form a wedge in front of the returner
      const d = this.dir(p.team); this.steer(p, L.x + (p.idx % 5 - 2) * 2.6, L.z + d * 8, .9, 1); } }
  open(p) { let m = 9; for (const e of this.P) if (e.team !== p.team && !e.down) m = Math.min(m, H(e.x - p.x, e.z - p.z)); return m; }
  holderAI(p, dt, mine) {
    const b = this.ball, d = this.dir(p.team), scripted = this.play && this.seqI < this.play.seq.length && p.team === this.pos;
    if (scripted) { const [who, at] = this.play.seq[this.seqI], r = this.R[who]; const D = H(r.x - p.x, r.z - p.z), toss = r.path && r.path[0] && Math.abs(r.path[0].x - r.set.x) > 3; if (this.liveT >= at && (D < 1.7 || toss || who === 'Q' || this.liveT > at + .4)) { this.seqI++; if (D < 1.9) { p.act = { n: 'handoff', t: this.t }; p.busy = .25; p.slideX = p.slideZ = 0; b.holder = r; r.act = null; this.gotBall(r); this.emit('handoff', { p, r }); } else { this.lateral2(p, r); } if (who === 'Q') r.react = 0; return; }
      if (p.role === 'Q' && !this.play.seq.slice(0, this.seqI).length) { const r2 = r; if (this.play.form === 'pistol' && H(r2.x - p.x, r2.z - p.z) > 2.6) { p.wx = p.wz = 0; } else { let mx = p.set.x, mz = p.set.z, bd = 9, a = r2.set; for (const c of r2.path) { const dx = c.x - a.x, dz = c.z - a.z, l2 = dx * dx + dz * dz; if (l2 > .01) { const u = clamp(((p.set.x - a.x) * dx + (p.set.z - a.z) * dz) / l2), qx = a.x + dx * u, qz = a.z + dz * u, q = H(qx - p.set.x, qz - p.set.z); if (q < bd) { bd = q; mx = qx; mz = qz; } } a = c; } const k = bd > .7 ? (Math.min(bd, 3.2) - .7) / bd : 0; this.steer(p, p.set.x + (mx - p.set.x) * k, p.set.z + (mz - p.set.z) * k, .55, .5); } p.lock = r; } else this.follow(p, dt); return; }
    if (mine) { if (p.role === 'Q' && this.liveT < .9 && !this.play?.run && this.inp && H(this.inp.mx, this.inp.mz) < .2 && this.canPass(p)) { this.steer(p, p.x, p.dropZ, .75, .6); p.lock = { yaw: d > 0 ? 0 : Math.PI }; p.auto = true; } return; }
    if (this.canPass(p) && !this.play.run) { p.role === 'Q' ? this.qbAI(p, dt) : this.trickPass(p, dt); return; }
    this.runAI(p, dt);
  }
  lateral2(p, r) { const s = this.latTarget; this.latTarget = () => r; this.lateral(p, 0, 0); this.latTarget = s; this.lats--; this.stats[p.team].lat--; if (this.user === p.team) this.ctl = r; }
  scoreTargets(p) {
    const out = []; const d = this.dir(p.team); for (const k of ['X', 'Z', 'H', 'C', 'Q']) { const r = this.R[k]; if (!r || r === p || r.down || r.eng) continue; if (k === 'Q' ? p.role === 'Q' : !this.elig.includes(k)) continue; let T = .8, a; for (let i = 0; i < 3; i++) { a = this.ahead(r, T); T = H(a.x - p.x, a.z - p.z) / (17 + p.st.arm * .07) + .15; }
      if (Math.abs(a.x) > this.hw - .5) continue; const D = H(a.x - p.x, a.z - p.z); if (D > 30 + p.st.arm * .34) continue; let m = 3; for (const e of this.P) if (e.team !== p.team && !e.down) { const sep = H(a.x - e.x, a.z - e.z), td = Math.max(0, sep - .9) / this.vmax(e) + .22, front = H(e.x - p.x, e.z - p.z) < D - .3; m = Math.min(m, front ? td - T : Math.max(td - T, -.2 + Math.min(sep, 2.4) * .28)); const u = clamp(((e.x - p.x) * (a.x - p.x) + (e.z - p.z) * (a.z - p.z)) / (D * D)), lx = p.x + (a.x - p.x) * u, lz = p.z + (a.z - p.z) * u; if (u > .12 && u < .9 && H(e.x - lx, e.z - lz) < 1.1) m = Math.min(m, -.2); }
      const gain = (a.z - this.los) * d, prob = clamp(.62 + m * .75 - D * .008, .02, .95), ev = prob * (gain + 5 + Math.max(0, m) * 3 + (gain >= this.toGoal(this.los) ? 10 : 0)) - (1 - prob) * (6 + (m < 0 ? 7 : 0)); out.push({ r, ev, m, D, gain }); } return out.sort((a, b2) => b2.ev - a.ev);
  }
  qbAI(p, dt) {
    const d = this.dir(p.team), press = this.pressure(p); p.lock = { yaw: d > 0 ? 0 : Math.PI }; let ex = 0, ez = 0, n = null, nd = 9; for (const e of this.P) if (e.team !== p.team && !e.down) { const q = H(e.x - p.x, e.z - p.z); if (q < nd && !e.eng) { nd = q; n = e; } if (q < 5) { ex += (p.x - e.x) / q / q * (e.eng ? .4 : 1.6); ez += (p.z - e.z) / q / q * (e.eng ? .4 : 1); } }
    const back = (this.los - p.z) * d; if (this.liveT < .8) this.steer(p, p.x, p.dropZ, .8, .6); else { p.wx = clamp(ex * 6, -5, 5); p.wz = clamp(ez * 3, -3, 3); if (back > 9) p.wz = d * 2; if (Math.abs(p.x) > this.hw - 3) p.wx = -Math.sign(p.x) * 3; }
    if (this.aiThink > 0 || this.liveT < .75) return; const sk = this.user < 0 || p.team === this.user ? 1 : this.diff; this.aiThink = [.36, .24, .17, .12][sk]; const S = this.scoreTargets(p), s = S[0], quick = this.play?.cat === 'short', need = lerp(quick ? 6.5 : 10.5, -.5, clamp((this.liveT - .8) / (quick ? 1.4 : 2.1))) - press * 6;
    if (s && s.ev > need && this.rng.chance([.55, .75, .9, .97][sk])) { this.throwTo(p, s.r, s.D < 16 || s.m < .1 ? this.rng.range(.6, 1) : this.rng.range(0, .5)); return; }
    if (n && nd < 2.2 && press > .45) { if (this.liveT > 2.2 && this.rng.chance(.25)) this.throwAway(p); else if (this.rng.chance(.35)) p.scram = 1; } if (this.liveT > 4.2 || p.scram) { p.lock = null; this.runAI(p, dt); if (this.liveT > 5.5 && s && s.ev > -2 && !this.pastLos(p)) this.throwTo(p, s.r, .6); }
  }
  trickPass(p, dt) { if (this.liveT > 1.35 && this.aiThink <= 0) { this.aiThink = .15; const s = this.scoreTargets(p)[0]; if (s && s.ev > (this.liveT < 2.4 ? 6 : 1)) { this.throwTo(p, s.r, .3); return; } } if (this.liveT > 2.6) this.runAI(p, dt); else this.follow(p, dt); }
  runAI(p, dt) {
    const d = this.dir(p.team); p.carryT = (p.carryT ?? 0) - dt; const nearE = this.P.filter(e => e.team !== p.team && !e.down && !(e.busy > .4)).map(e => ({ e, d: H(e.x - p.x, e.z - p.z) })).sort((a, b) => a.d - b.d);
    if (p.carryT <= 0) { p.carryT = .11; let best = -1e9, bx = 0, bz = d; const v = this.vmax(p); const early = p.path && p.team === this.pos && this.play?.run && p.i < p.path.length && !this.pastLos(p, .5) && !p.path[p.i].kill && !p.path[p.i].block;
      for (let i = -6; i <= 6; i++) { const a = i * .24, x = Math.sin(a), z = Math.cos(a) * d; let s = Math.cos(a) * 3.2; for (const { e, d: q } of nearE) { if (q > 13) continue; const T = .55, px = p.x + x * v * T, pz = p.z + z * v * T, ex = e.x + e.vx * T * .6, ez = e.z + e.vz * T * .6, m = H(px - ex, pz - ez), eb = e.eng ? .45 : 1; s -= Math.max(0, 4.6 - m) * .95 * eb; } const ex2 = p.x + x * v * .7; if (Math.abs(ex2) > this.hw - 1) s -= 5; if (early) { const w = p.path[p.i], wl = H(w.x - p.x, w.z - p.z) || 1; s += ((w.x - p.x) * x + (w.z - p.z) * z) / wl * 2.6; } if (p.hx !== undefined) s += (x * p.hx + z * p.hz) * .7; if (s > best) { best = s; bx = x; bz = z; } } p.hx = bx; p.hz = bz; if (early && H(p.path[p.i].x - p.x, p.path[p.i].z - p.z) < 1.3) p.i++; }
    const v = this.vmax(p) * .99; p.wx = p.hx * v; p.wz = p.hz * v; if (p === this.ctl) return;
    const n = nearE[0]; if (n && n.d < 2 && p.cd <= 0 && !n.e.eng && this.rng.chance(dt * (2.5 + p.st.mov * .055))) { const r = this.rng.next(), front = ((n.e.x - p.x) * p.vx + (n.e.z - p.z) * p.vz) > 0; if (!front) { this.maybeLat(p); return; } if (p.st.str > p.st.mov + 12 && r < .6) r < .3 ? this.truck(p) : this.stiff(p); else if (r < .5) this.juke(p, this.rng.sign()); else if (r < .75) this.spin(p); else if (r < .85) this.stiff(p); else this.maybeLat(p) || this.juke(p, this.rng.sign()); }
  }
  maybeLat(p) { const t = this.teams[p.team].tend?.lat ?? .12; if (this.rng.chance(t)) { const r = this.latTarget(p); if (r && this.open(r) > 3) { this.lateral(p, 0, 0); return true; } } return false; }
  follow(p, dt) { // run the drawn route
    const path = p.path; if (!path) { p.wx = p.wz = 0; return; } p.wx = p.wz = 0; const c = path[p.i]; if (!c) { if (p.contX !== undefined) { const v = this.vmax(p); p.wx = p.contX * v; p.wz = p.contZ * v; if (Math.abs(p.x) > this.hw - 1.4) p.wx = -Math.sign(p.x) * 1; if (Math.abs(p.z) > this.L / 2 + this.EZ - 1.4 && Math.sign(p.contZ) === Math.sign(p.z)) { p.wz = 0; p.wx = -Math.sign(p.x || 1) * v * .6; } } return; }
    if (c.sit) { const q = this.ball.holder; if (q) p.lock = q; const o = this.P.filter(e => e.team !== p.team && !e.down).sort((a, b) => H(a.x - p.x, a.z - p.z) - H(b.x - p.x, b.z - p.z))[0]; if (o && H(o.x - p.x, o.z - p.z) < 3 && this.liveT > 2) { p.wx = (p.x - o.x) * .8; } return; }
    if (c.wait) { p.timer += dt; if (p.timer > c.wait) { p.timer = 0; p.i++; } return; } if (c.block) { p.timer += dt; if (p.timer > c.block) { p.timer = 0; p.i++; if (p.eng) { p.eng.eng = null; p.eng = null; } p.noBlock = 1.2; return; } this.blockAI(p); return; } if (c.kill) { this.blockAI(p); return; }
    const dx = c.x - p.x, dz = c.z - p.z, D = H(dx, dz); if (D > .3) { p.contX = dx / D; p.contZ = dz / D; } if (D < .55 || (p.pd !== undefined && D > p.pd + .02 && D < 1.4 && p.pi === p.i)) { p.i++; p.pd = undefined; const nx = path[p.i]; if (nx && !nx.sit && !nx.wait && !nx.block) { const ax = nx.x - p.x, az = nx.z - p.z, A = H(ax, az) || 1, cosT = (ax * p.vx + az * p.vz) / A / (H(p.vx, p.vz) || 1); if (cosT < .75) { const k = .45 + p.st.mov * .004; p.vx *= k; p.vz *= k; } } return; } p.pd = D; p.pi = p.i; const v = this.vmax(p) * .97; p.wx = dx / D * v; p.wz = dz / D * v;
  }
  mateAI(p, dt, poss) {
    const b = this.ball, d = this.dir(p.team), h = b.holder ?? b.from;
    if (this.special && ['snap', 'hold'].includes(b.st) || !h) { if (p.role === 'Q' || p.role === 'H') { p.wx = p.wz = 0; } else this.follow(p, dt); return; }
    if (b.st === 'air' && b.kind === 'pass' && p.team === this.pos) { if (p === b.target) { if (p !== this.ctl || !this.inp || H(this.inp.mx, this.inp.mz) < .3) this.steer(p, b.land.x, b.land.z, 1.02, b.T - b.t > .4 ? 0 : .5); return; } if (p.path && p.path[p.i]?.block && p.role === 'C') { this.follow(p, dt); return; } const D = H(b.land.x - p.x, b.land.z - p.z); D < 7 ? this.steer(p, b.land.x - 2 * Math.sign(b.land.x - p.x), b.land.z - d * 3.5, .9, 1) : this.follow(p, dt); return; }
    if (b.st === 'air' && b.kind === 'lateral') { if (p === b.target) { this.steer(p, b.land.x, b.land.z, 1, .3); return; } this.trail(p, b.target ?? b); return; }
    if (b.st === 'snap' || (h && this.canPass(h)) || (this.play && this.seqI < this.play.seq.length && p.team === this.pos)) { if (p.role === 'Q') { if (h && h !== p && this.play.seq.some(s => s[0] === 'Q')) { this.steer(p, p.set.x, p.set.z - d * 1.5, .6, 1); p.lock = h; } else if (h !== p) { this.steer(p, p.x + 3 * Math.sign(p.x || 1), this.los - d * 6, .5, 1); } return; } this.follow(p, dt); return; }
    if (this.play?.name === 'Speed Option' && p.role === 'H' && h?.role === 'Q') { this.steer(p, h.x + (this.flip ? 1 : -1) * d * 4.6, h.z - d * 2.2, 1.05, 1); return; }
    // open-field: two players trail as pitch options, the rest hunt for blocks
    const mates = this.P.filter(q => q.team === p.team && q !== h && !q.down).sort((a, c) => H(a.x - h.x, a.z - h.z) - H(c.x - h.x, c.z - h.z)), rank = mates.indexOf(p); const behind = (p.z - h.z) * d < 2;
    if (behind && rank < 3 && (this.play?.cat !== 'run' || this.pastLos(h, 3)) && p.role !== 'C') this.trail(p, h, rank); else this.blockAI(p);
  }
  trail(p, h, rank = 0) { const d = this.dir(p.team), s = Math.sign(p.x - h.x) || (rank % 2 ? 1 : -1); this.steer(p, clamp(h.x + s * (4.4 + rank), -this.hw + 1.2, this.hw - 1.2), h.z + h.vz * .3 - d * (2.4 + rank * 1.2), 1.02, 1.2); }
  blockAI(p) {
    const b = this.ball, h = b.holder ?? b.from ?? b; if (p.noBlock > 0) { p.wx = p.wz = 0; return; } let best = null, bs = 1e9; for (const e of this.P) { if (e.team === p.team || e.down || (e.eng && e.eng !== p)) continue; const dp = H(e.x - p.x, e.z - p.z), dh = H(e.x - h.x, e.z - h.z), taken = this.P.some(q => q !== p && q.block === e && q.team === p.team && H(q.x - e.x, q.z - e.z) < dp); const s = dp + dh * .5 + (taken ? 6 : 0) + (e.task?.k === 'rush' || e.task?.k === 'blitz' ? -3 : 0); if (s < bs) { bs = s; best = e; } }
    p.block = best; if (!best) { p.wx = p.wz = 0; return; } const pass = h.role === 'Q' && !this.pastLos(h) && !this.play?.run; const t = pass ? .22 : .45; const tx = lerp(best.x + best.vx * .15, h.x, t * (pass ? 1 : .35)), tz = lerp(best.z + best.vz * .15, h.z, t * (pass ? 1 : .35)); if (pass && H(best.x - p.x, best.z - p.z) > 6) { this.steer(p, p.set?.x ?? p.x, this.los - this.dir(p.team) * 1.4, .4, 1); p.lock = best; } else { this.steer(p, tx, tz, .97); if (pass) p.lock = best; }
  }
  defAI(p, dt, poss) {
    const b = this.ball, h = b.holder, d = this.dir(poss), mine = p === this.ctl; if (mine && !p.assist) { if (!(b.st === 'air')) return; if (this.inp && H(this.inp.mx, this.inp.mz) > .15) return; }
    const T = p.task ?? { k: 'rush' }, sk = .3 + p.st.def * .008;
    if (this.fx.some(f => f.decoy === poss) && h && p.id % 2) { const f = this.fx.find(q => q.decoy === poss); this.steer(p, f.x + f.dx * (2.6 - f.t) * 7, f.z + d * (2.6 - f.t) * 6, .95); return; }
    if (b.st === 'air' && b.kind === 'pass') { if (this.t < (p.react ?? 0)) { this.cover(p, T, dt, d); return; } const D = H(b.land.x - p.x, b.land.z - p.z), left = b.T - b.t, canGet = D / this.vmax(p) < left + .55; if (canGet || D < 6) { this.steer(p, b.land.x + (T.m === b.target ? d * 0 : 0), b.land.z - d * .25, 1.02, .4); if (D < 1.6 && left < .32 && b.land && p.y === 0 && !p.jumped) { p.jumped = 1; p.vy = 4.4; p.act = { n: 'swat', t: this.t }; } } else if (T.m && T.m !== b.target) this.cover(p, T, dt, d); else this.steer(p, b.land.x, b.land.z + d * 2.5, 1); return; }
    const manOn = (T.k === 'man' || T.k === 'press' || T.k === 'deep') && h && h.team === this.pos && !this.pastLos(h, -.4) && !this.fpass && H(h.x - p.x, h.z - p.z) > 6.5 && this.play?.cat !== 'run' && T.m !== h;
    const runner = h && !manOn && (this.pastLos(h, -.4) || h.role !== 'Q' && (this.t - (h.gotT ?? 0)) > lerp(.55, .15, clamp(p.st.def / 100)) || h.team !== this.pos || this.fpass);
    if (runner || (b.st === 'air' && b.kind === 'lateral')) { this.pursue(p, h ?? b.target ?? b, d); return; }
    this.cover(p, T, dt, d);
  }
  pursue(p, h, d) {
    const D = H(h.x - p.x, h.z - p.z), v = this.vmax(p), deep = p.task?.k === 'deep'; let T = clamp(D / v * .85, 0, 1.6); let x = h.x + h.vx * T, z = h.z + h.vz * T; if (D > 4) z += d * (deep ? 2.6 : .8); x = clamp(x, -this.hw, this.hw); if (this.P.some(q => q !== p && q.team === p.team && !q.down && H(q.x - h.x, q.z - h.z) < D - 1)) { x += (p.idx % 2 ? 1 : -1) * Math.min(1.6, D * .15); } this.steer(p, x, z, .99);
    if (D < 2 && D > 1 && p.cd <= 0 && this.rng.chance(this.stepP(.9))) { const chase = (h.vx * (h.x - p.x) + h.vz * (h.z - p.z)) > 0; if (chase || this.rng.chance(.3)) this.lunge(p); }
  }
  stepP(perSec) { return perSec / 60; }
  cover(p, T, dt, d) {
    const h = this.ball.holder ?? this.R?.Q ?? this.ball, v = this.vmax(p);
    if (T.k === 'rush' || T.k === 'blitz') { const lead = .2; let x = h.x + h.vx * lead, z = h.z + h.vz * lead; if (this.liveT < .35 && T.k === 'blitz') x = p.set.x * .8; this.steer(p, x, z, .97); return; }
    if (T.k === 'spy') { this.steer(p, h.x * .8, this.los + d * 3.4, .8, 1.5); p.lock = h; if (this.liveT > 3.4) this.steer(p, h.x, h.z, .9); return; }
    if (T.k === 'fit') { if (this.liveT < .5) { p.wx = p.wz = 0; return; } const H2 = this.R.H; if (p.role === 'LB') { T.k = 'man'; T.m = H2; } else { T.k = 'zone'; T.a = 0; T.b = 9; } return; }
    if (T.k === 'man' || T.k === 'press') { const m = T.m; const lagT = lerp(.5, .14, clamp(p.st.def / 105)) - (p.perk === 'shadow' ? .05 : 0) + (this.fx.some(f => f.fog === p.team) ? .3 : 0); m.hist.push([this.t, m.x, m.z, m.vx, m.vz]); let s = m.hist[0]; for (let i = m.hist.length - 1; i >= 0; i--) if (m.hist[i][0] <= this.t - lagT) { s = m.hist[i]; break; } if (m.hist.length > 80) m.hist.splice(0, 20);
      const cush = T.k === 'press' ? .3 : clamp(4.2 - this.liveT * 1.8, .5, 4.2), t2 = lagT * .8, mx = s[1] + s[3] * t2, mz = s[2] + s[4] * t2, inside = -Math.sign(mx || 1) * .45; const dd = H(m.x - p.x, m.z - p.z); let x = mx + inside, z = mz + d * cush; if (m.path?.[0]?.block > 5 && this.liveT > .7 && m.role === 'H') { this.steer(p, h.x, h.z + d * 3, .85); return; }
      if (dd < cush + 2.5 && (p.z - m.z) * d > .4 && cush > 1) { p.wx = clamp((x - p.x) * 3.4, -v, v) * .8; p.wz = clamp((z - p.z) * 3.4, -v, v) * .9; p.lock = m; } else this.steer(p, x, z, 1, .7); return; }
    // zones: hold a landmark, lean toward the nearest threat
    const zx = (+T.a || 0) * this.hw * -d; let zz = T.k === 'deep' ? 0 : T.k === 'robber' ? 8 : +T.b || 7, x = zx, z = this.los + d * zz; const thr = this.P.filter(q => q.team === this.pos && q !== h && q.role !== 'C'); 
    if (T.k === 'deep') { let far = this.los + d * 11; let near = null; for (const q of thr) { if (Math.abs(q.x - zx) > this.hw * .7 && T.a) continue; const qz = q.z + q.vz * .45; if ((qz - far) * d > 0) { far = qz; near = q; } } z = far + d * 3.2; if (near) x = lerp(zx, near.x, .55); z = clamp(z, -this.L / 2 - this.EZ + 1, this.L / 2 + this.EZ - 1); }
    else { let bq = null, bd = 6.5; for (const q of thr) { const qd = H(q.x + q.vx * .3 - zx, q.z + q.vz * .3 - z); if (qd < bd) { bd = qd; bq = q; } } if (bq) { x = lerp(x, bq.x + bq.vx * .2, .72); z = lerp(z, bq.z + bq.vz * .2 + d * .9, .72); } }
    this.steer(p, x, z, .95, 1.6); p.lock = h;
  }

  // ---------- blocking ----------
  engage(dt) {
    const h = this.ball.holder; for (const p of this.P) {
      const e = p.eng; if (e && !(p.team === (h?.team ?? this.pos) || p.team === this.pos)) continue;
      if (e) { if (e.down || p.down || e.eng !== p || H(e.x - p.x, e.z - p.z) > 1.5) { if (e.eng === p) e.eng = null; p.eng = null; continue; }
        if (p.team !== (h?.team ?? this.pos)) continue; const tx = (h ?? this.ball).x - e.x, tz = (h ?? this.ball).z - e.z, D = H(tx, tz) || 1, push = clamp((e.st.str - p.st.str) * .03 + .35, -.7, 1.6); e.pushX = tx / D * push; e.pushZ = tz / D * push; p.pushX = e.pushX; p.pushZ = e.pushZ; p.x += ((e.x + tx / D * .72) - p.x) * Math.min(1, dt * 8); p.z += ((e.z + tz / D * .72) - p.z) * Math.min(1, dt * 8);
        e.lock = p; p.lock = e; const ghost = this.fx.some(f => f.ghostD === e.team); const base = p.role === 'C' || p.role === 'H' ? 3.0 : 1.35; let rate = Math.pow(e.st.str / p.st.str, 1.15) / base / (p.perk === 'anchor' ? 1.25 : 1) * (e.perk === 'rage' && this.down >= 3 ? 1.35 : 1) * (e === this.ctl ? 1.18 : 1) * (ghost ? 9 : 1) * (h && this.canPass(h) ? 1 + Math.max(0, this.liveT - 4.2) * .6 : 1); p.shed = (p.shed ?? 0) + dt * rate; if (p.shed > p.shedAt) { e.eng = null; p.eng = null; p.noBlock = this.liveT > 5 ? 4 : 1.1; p.act = null; e.act = null; const r = this.rng.next(); if (r < .06) { p.down = 1; p.act = { n: 'fallB', t: this.t }; this.emit('pancake', { p, e }); } else { p.busy = .5; p.slideX = p.slideZ = 0; p.act = { n: 'stumble', t: this.t }; } } continue; }
      if (p.team !== (h?.team ?? this.pos) || p === h || p.down || p.busy > 0 || p.noBlock > 0 || !p.block) continue; const t = p.block; if (t.down || t.eng || t.busy > .3) continue; const D = H(t.x - p.x, t.z - p.z);
      if (D < 1.0 && this.liveT > .12) { p.eng = t; t.eng = p; p.shed = 0; p.shedAt = this.rng.range(.72, 1.38); p.act = { n: 'block', t: this.t, loop: 1 }; t.act = { n: 'block', t: this.t, loop: 1 }; this.emit('block', { p, e: t }); if (this.rng.chance(clamp((p.st.str - t.st.str) * .004 + .03, 0, .2))) { t.eng = null; p.eng = null; t.down = 1; t.act = { n: 'fallB', t: this.t }; p.act = null; this.emit('pancake', { p: t, e: p }); setTimeout0(this, t, 1.6); } }
    }
  }

  // ---------- ball ----------
  gotBall(p) { const b = this.ball; b.holder = p; b.st = 'held'; b.land = null; b.target = null; p.gotT = this.t; p.runT = 0; p.carryT = 0; p.hx = undefined; p.lock = null; if (p.eng) { p.eng.eng = null; p.eng = null; } if (this.user === p.team) this.ctl = p; else if (this.user >= 0 && (!this.ctl || this.ctl.team !== this.user)) this.cycle(true); }
  ballStep(dt) {
    const b = this.ball; b.spin += dt * 14; if (b.st === 'snap') { b.t += dt; const q = b.to ?? this.R.Q, u = clamp(b.t / .24); b.x = lerp(0, q.x, u); b.z = lerp(this.los, q.z, u); b.y = lerp(.3, 1, u) + Math.sin(u * 3.14) * .25; if (u >= 1) { if (this.special) { b.st = 'hold'; b.x = q.x; b.z = q.z + this.dir(this.pos) * .4; b.y = this.special === 'fg' ? .25 : 1; b.to = null; return; } this.gotBall(q); } return; }
    if (b.st === 'hold') return; if (b.st === 'held') { const p = b.holder; b.x = p.x; b.z = p.z; b.y = 1 + p.y; b.vx = p.vx; b.vz = p.vz; return; }
    if (b.st === 'loose') { this.looseBall(dt); if (b.t > .28) for (const p of this.P) { if (p.down || p.busy > .3 || b.y > 1.3) continue; const D = H(p.x - b.x, p.z - b.z); if (D < .95 && this.rng.chance(dt * (5 + p.st.hnd * .05))) { this.recover(p); break; } } return; }
    if (b.st !== 'air') return; b.t += dt; b.vy -= this.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; for (const r of this.pickups) if (r.ring && !r.got && H(b.x - r.x, b.z - r.z, b.y - r.y) < r.r) { r.got = 1; this.emit('ring', { r }); }
    if (b.kind === 'fg') { const gz = this.dir(this.pos) * (this.L / 2 + this.EZ); if (!b.passed && (b.z - gz) * this.dir(this.pos) > 0) { b.passed = true; const good = Math.abs(b.x) < 3.1 && b.y > 3.1; this.fgResult(good); } else if (b.y < .1) { this.fgResult(false); } return; }
    if (b.kind === 'kickoff' || b.kind === 'punt') { const r = this.returner; if (!b.dead && b.y < 2.2 && b.vy < 0 && r && !r.down && H(r.x - b.x, r.z - b.z) < 1.3) { this.changePoss(r); this.gotBall(r); r.act = { n: 'catch', t: this.t }; this.emit('fielded', { p: r }); this.fromKick = true; if (Math.abs(r.z) > this.L / 2 && r !== this.ctl) this.dead('Touchback', null, 'tb'); return; }
      const out = Math.abs(b.x) > this.hw, ez = Math.abs(b.z) > this.L / 2; if (b.y < .15) { if (out || Math.abs(b.z) > this.L / 2 + this.EZ) { this.returner && this.changePoss(this.returner); this.dead(ez ? 'Touchback' : 'Out of bounds', ez ? null : b.z, ez ? 'tb' : 'spot'); return; } b.y = .15; b.vy = Math.abs(b.vy) * .42; b.vx = b.vx * .5 + this.rng.range(-2, 2); b.vz *= .5; b.bounce = (b.bounce ?? 0) + 1; b.land = this.landing(1); if (b.bounce > 4) { this.changePoss(this.returner); this.dead('Downed', b.z, ez ? 'tb' : 'spot'); } } return; }
    // pass or lateral in the air
    if (b.t > .1) this.tryCatch(b); if (b.st !== 'air') return;
    if (b.y < .16) { if (b.kind === 'lateral') { b.st = 'loose'; b.t = 0; b.vy = 3; b.vx *= .5; b.vz *= .5; this.emit('fumble', { lat: 1 }); this.stats[b.from.team].fum++; } else { b.y = .16; this.emit('incomplete'); this.dead(this.away ? 'Thrown away' : 'Incomplete', this.playStart, 'inc'); b.st = 'loose'; b.vy = 3; b.t = 0; b.deadBall = 1; } }
  }
  looseBall(dt) { const b = this.ball; if (b.st !== 'loose') { if (b.st === 'held' && b.holder) { b.x = b.holder.x; b.z = b.holder.z; b.y = .3; } else if (b.st === 'air') { b.vy -= this.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .15) { b.y = .15; b.vy *= -.45; b.vx *= .6; b.vz *= .6; } } return; } b.t = (b.t ?? 0) + dt; b.vy -= this.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .15) { b.y = .15; if (Math.abs(b.vy) > 1.5) { b.vy *= -.5; b.vx = b.vx * .7 + this.rng.range(-1.6, 1.6); b.vz = b.vz * .7 + this.rng.range(-1.6, 1.6); } else { b.vy = 0; b.vx *= 1 - dt * 3; b.vz *= 1 - dt * 3; } } }
  recover(p) { const other = p.team !== this.pos; let near = 9; for (const e of this.P) if (e.team !== p.team && !e.down) near = Math.min(near, H(e.x - p.x, e.z - p.z)); this.emit('recover', { p, other }); if (other) { this.stats[1 - p.team].fum++; this.changePoss(p); } this.gotBall(p); if (near < 1.7 && this.rng.chance(.7)) { p.act = { n: 'dive', t: this.t }; p.down = 1; this.dead(other ? 'TURNOVER!' : 'Recovered', p.z, 'spot'); } else p.act = { n: 'pitch', t: this.t }; }
  changePoss(p) { if (p.team !== this.pos) { this.pos = p.team; this.turned = true; this.play = this.play && { ...this.play, seq: [], run: false }; } }
  tryCatch(b) {
    const lat = b.kind === 'lateral', mag = this.fx.some(f => f.magnet === b.from.team), C = []; for (const p of this.P) { if (p.down || p === b.from || p.eng || p.tried === b || (p.busy > .2 && p.act?.n !== 'swat')) continue; if (p.team !== b.from.team && this.t < (p.react ?? 0) && !lat) continue; const D = H(p.x - b.x, p.z - b.z), top = 2.25 + p.y + (p.vy > 0 ? .25 : 0) + p.st.mov * .003; if (D < (mag && p === b.target ? 1.8 : 1.02) && b.y < top + .3 && b.y > .22) C.push({ p, D }); }
    if (!C.length) return; const tgt = C.find(c => c.p === b.target); const left = b.land ? H(b.land.x - b.x, b.land.z - b.z) : 0; if (tgt && left > 1.1 && b.y > 1.5 && C.every(c => c.p.team === b.from.team)) return; // let it arrive
    const O = C.filter(c => c.p.team === b.from.team).sort((a, c) => a.D - c.D), D = C.filter(c => c.p.team !== b.from.team).sort((a, c) => a.D - c.D);
    for (const c of D) { const p = c.p; p.tried = b; const inFront = !O[0] || c.D < O[0].D, usr = p === this.ctl, sw = usr && this.t - (p.swatT ?? -9) < .5; let pi = lat ? .12 : .03 + (p.st.hnd - 50) * .0022 + (inFront ? .075 : -.02) + (p.perk === 'magnet' ? .07 : 0) + (b.bullet > .6 ? -.03 : .05) - c.D * .05 + (sw ? .1 : 0) + (b.tipped ? .12 : 0) + (this.fx.some(f => f.magnetD === p.team) ? .6 : 0); let pd = lat ? .18 : .24 + p.st.def * .0022 + (inFront ? .12 : 0) + (sw ? .22 : 0) - c.D * .1; if (mag) { pi *= .15; pd *= .2; } if (p.team !== this.user && this.user >= 0) { pi *= [.5, .85, 1.1, 1.25][this.diff]; pd *= [.7, .92, 1.05, 1.12][this.diff]; }
      const r = this.rng.next(); if (r < pi) { this.stats[b.from.team].int += lat ? 0 : 1; this.changePoss(p); this.gotBall(p); p.act = { n: b.y > 1.9 ? 'leap' : 'catch', t: this.t }; p.busy = .22; p.slideX = p.vx * .7; p.slideZ = p.vz * .7; this.emit('int', { p }); this.gain(p.team, .3); return; } if (r < pi + pd) { b.tipped = true; b.vx = b.vx * .2 + this.rng.range(-3, 3); b.vz = b.vz * .2 + this.rng.range(-3, 3); b.vy = this.rng.range(1, 6); b.target = null; b.land = this.landing(.6); b.T = b.t + b.land.t; for (const q of this.P) q.react = this.t + .1; this.emit('swat', { p }); return; } }
    for (const c of O) { const p = c.p; if (p.tried === b) continue; p.tried = b; const near = this.P.filter(e => e.team !== p.team && !e.down).map(e => H(e.x - p.x, e.z - p.z)).filter(x => x < 1.5); let pc = .955 + (p.st.hnd - 60) * .0026 - c.D * .1 - near.reduce((s, x) => s + (1.5 - x) * .17, 0) * (1.35 - p.st.hnd * .0045) - (b.bullet ?? 0) * .03 - (b.tipped ? .45 : 0) - (b.y > 2.1 ? .05 : 0); if (p.perk === 'sticky' && !near.length) pc = 1; if (lat) pc = .975 - near.length * .06; if (p === this.ctl && this.t - (p.catchT ?? -9) < .45) pc += .1; if (mag) pc = 1; if (p.team !== this.user && this.user >= 0) pc -= [.12, .03, 0, 0][this.diff];
      if (this.o.onCatch?.(this, p, b) === false) return;
      if (this.rng.next() < pc) { const y = b.y, wasLat = lat; this.gotBall(p); p.act = { n: wasLat ? 'catch' : y > 2.05 ? 'leap' : 'catch', t: this.t }; if (!lat) { this.stats[p.team].comp++; this.catchZ = p.z; } p.busy = lat ? .06 : .14; p.slideX = p.vx * .92; p.slideZ = p.vz * .92; this.emit(lat ? 'latcatch' : 'catch', { p, contested: near.length > 0, y }); if (!lat && Math.abs(p.x) > this.hw) { this.dead('Out of bounds - incomplete', this.playStart, 'inc'); } return; }
      b.vx = b.vx * .15 + this.rng.range(-2, 2); b.vz = b.vz * .15 + this.rng.range(-2, 2); b.vy = this.rng.range(1, 4); b.tipped = true; b.land = this.landing(.5); b.target = null; b.T = b.t + b.land.t; this.emit('drop', { p }); return; }
  }

  // ---------- contact ----------
  tackles(dt) {
    const b = this.ball, h = b.holder; for (const p of this.P) if (p.recoverAt && this.t > p.recoverAt) { p.recoverAt = 0; p.down = 0; p.act = { n: p.fellB ? 'getupB' : 'getup', t: this.t }; p.busy = .7; p.slideX = p.slideZ = 0; }
    for (const p of this.P) if (p.lungeT && this.t > p.lungeT && p.busy > 0 && p.act?.n === 'tackle' && !p.down) { p.lungeT = 0; p.down = 1; p.recoverAt = this.t + .75; }
    if (!h) return;
    if (h.wrap) { h.wrap.t -= dt; h.slideX *= 1 - dt * 3.2; h.slideZ *= 1 - dt * 3.2; if (h.wrap.t <= 0) { if (h.wrap.fum) { this.fumble(h); h.wrap = null; h.down = 1; h.recoverAt = this.t + 1.4; return; } h.down = 1; this.downAt(h); } return; }
    for (const p of this.P) {
      if (p.team === h.team || p.down) continue; const D = H(h.x - p.x, h.z - p.z), lung = this.t < (p.lungeT ?? 0), reach = lung ? 1.12 : .98; if (D > reach) continue; if (!lung && (p.cd > 0 || p.busy > .2)) continue; if (h.y > 1.0 && !lung) continue;
      if (h.y > .55 && lung) { p.lungeT = 0; this.emit('broke', { p: h, k: 'hurdle' }); this.gain(h.team, .06); continue; }
      const usr = p === this.ctl, T = this.t; let q = .82 + (p.st.def - h.st.mov) * .0045 + (p.st.str - h.st.str) * .003; if (p.eng) q *= .3; if (lung) q += .02; if (usr) q += .04; if (this.t < (p.hitT ?? 0)) q += .06; const fr = Math.cos(angDiff(h.yaw, Math.atan2(p.x - h.x, p.z - h.z)));
      const mv = h.st.mov, sr = h.st.str; if (T < h.jukeT) q -= .34 + mv * .0032; else if (T < h.spinT) q -= .3 + mv * .003; else if (T < h.stiffT && fr > -.5) q -= .2 + sr * .0038; else if (T < h.truckT && fr > .2) q -= .16 + sr * .0045; else if (T < h.hurdT) q -= .25;
      if (h.perk === 'pinball' && !h.broke) q -= .2; if (this.t - h.gotT < .25) q += .08; if (h.role === 'Q' && this.canPass(h)) q += .06; for (const f of this.fx) { if (f.ghost === h.team) q = -1; if (f.big === h) q *= .3; if (f.big === p) q += .3; } const gang = this.P.filter(e => e.team === p.team && e !== p && !e.down && H(e.x - h.x, e.z - h.z) < 1.5).length; q += gang * .14; if (p.team !== this.user && this.user >= 0) q += [-.14, -.04, .02, .06][this.diff];
      if (this.rng.next() < q) { this.tackle(h, p, lung); return; }
      p.cd = 1; p.lungeT = 0; if (q <= 0 && this.fx.some(f => f.ghost === h.team)) { continue; } p.busy = .75; p.slideX = p.vx * .4; p.slideZ = p.vz * .4; const kd = T < h.truckT || T < h.stiffT; if (p.eng) { p.eng.eng = null; p.eng = null; } if (kd && this.rng.chance(.55) || lung) { p.down = 1; p.fellB = kd && !lung; p.recoverAt = this.t + 1.3; p.act = { n: kd && !lung ? 'fallB' : 'tackle', t: this.t }; } else p.act = { n: 'stumble', t: this.t }; h.broke = (h.broke ?? 0) + 1; const l = T < h.jukeT || T < h.spinT ? .97 : .82; h.vx *= l; h.vz *= l; h.slow = this.t + .25; h.slowK = .85; this.emit('broke', { p: h, e: p, k: T < h.jukeT ? 'juke' : T < h.spinT ? 'spin' : T < h.truckT ? 'truck' : T < h.stiffT ? 'stiff' : 'break' }); this.gain(h.team, .06);
    }
  }
  tackle(h, p, lung) {
    const rv = H(h.vx - p.vx, h.vz - p.vz), hit = this.t < (p.hitT ?? 0), big = (hit || rv > 11.5) && this.rng.chance(hit ? .6 : .32); let pf = .012 + (hit ? .035 : 0) + (big ? .05 : 0) + (p.perk === 'hitter' ? .03 : 0) + (this.t < h.spinT ? .03 : 0) + (this.lats > 2 ? .02 : 0) - (h.st.str - 50) * .0003; if (this.conv) pf = 0; if (h.role === 'Q' && this.canPass(h)) pf += .03;
    const fum = this.rng.chance(Math.max(.004, pf)), side = Math.sin(angDiff(h.yaw, Math.atan2(p.vx, p.vz))), front = Math.cos(angDiff(h.yaw, Math.atan2(p.vx, p.vz))); const m = p.st.str / (p.st.str + h.st.str); let vx = h.vx * (1 - m) * .9 + p.vx * m * .8, vz = h.vz * (1 - m) * .9 + p.vz * m * .8; if (big) { vx = p.vx * .9; vz = p.vz * .9; }
    h.wrap = { t: big ? .16 : .36, fum, big }; h.busy = 9; h.slideX = vx; h.slideZ = vz; h.act = { n: big ? (front < -.2 ? 'flip' : 'fallF') : front < -.35 ? 'fallB' : Math.abs(side) > .7 ? 'fallS' : 'fallF', t: this.t, m: side < 0 }; h.lock = null; p.busy = 2; p.slideX = vx; p.slideZ = vz; p.down = 1; p.recoverAt = this.t + 1.5; p.fellB = false; if (p.act?.n !== 'tackle') p.act = { n: 'tackle', t: this.t }; if (p.eng) { p.eng.eng = null; p.eng = null; } h.tackler = p; this.emit('tackle', { p: h, e: p, big }); if (this.pend) this.pend = null; this.windup = null; if (big) this.gain(p.team, .1);
  }
  fumble(h) { const b = this.ball; b.holder = null; b.st = 'loose'; b.t = 0; b.x = h.x; b.z = h.z; b.y = .9; b.vx = h.vx * .4 + this.rng.range(-3.5, 3.5); b.vz = h.vz * .4 + this.rng.range(-3.5, 3.5); b.vy = 5; h.act.keep = 1; this.emit('fumble', { p: h }); }
  downAt(h) { const sack = h.role === 'Q' && this.canPass(h) && !this.turned; if (sack) this.stats[1 - h.team].sacks++; if (sack) this.gain(1 - h.team, .18); this.dead(sack ? 'SACKED!' : 'Tackled', h.z, 'spot', { p: h, sack }); }
  gain(t, v) { this.meter[t] = clamp(this.meter[t] + v * (this.teams[t].charge ?? 1)); }

  usePower(team, free) {
    const k = this.teams[team].power; if (!k || (!free && this.meter[team] < 1) || this.phase !== 'live') return; const b = this.ball, h = b.holder, off = (h?.team ?? b.from?.team ?? this.pos) === team, me = off ? h : (this.ctl?.team === team ? this.ctl : this.P.filter(p => p.team === team && !p.down).sort((a, c) => H(a.x - b.x, a.z - b.z) - H(c.x - b.x, c.z - b.z))[0]); if (!free) this.meter[team] = 0; const o = 1 - team, d = this.dir(team); this.emit('power', { team, k, p: me ?? b.target }); const add = f => this.fx.push({ k, team, ...f }); const near = (p, r) => this.P.filter(e => e.team === o && !e.down && p && H(e.x - p.x, e.z - p.z) < r); const trip = e => { if (e === h && !off) { e.slow = this.t + 1.6; e.slowK = .45; return; } if (e.eng) { e.eng.eng = null; e.eng = null; } e.down = 1; e.fellB = true; e.act = { n: 'fallB', t: this.t }; e.recoverAt = this.t + 1.7; };
    switch (k) {
      case 'warp': if (off && me) { const v = H(me.vx, me.vz) || 1; me.x = clamp(me.x + me.vx / v * 6.5, -this.hw + .6, this.hw - .6); me.z += me.vz / v * 6.5; } else if (me && h) { me.x = h.x + (me.x > h.x ? 1.4 : -1.4); me.z = h.z + this.dir(o) * 1.2; } add({ t: .5 }); break;
      case 'freeze': add({ t: 2.4, slowTeam: o }); break; case 'slick': add({ t: 3.2, slip: o, slowTeam: o }); break; case 'fog': add({ t: 4, fog: o, slowTeam: o }); break;
      case 'quake': near(me ?? b, 6.5).forEach(trip); add({ t: .8 }); break; case 'swarm': near(me ?? b, 14).sort((a, c) => H(a.x - b.x, a.z - b.z) - H(c.x - b.x, c.z - b.z)).slice(0, 3).forEach(trip); add({ t: .8 }); break;
      case 'ghost': add({ t: 2.3, ghost: off ? team : -1, ghostD: off ? -1 : team }); break; case 'haste': add({ t: 3.2, fast: team, only: off && h ? h : null }); break;
      case 'magnet': add({ t: 6, magnet: off ? team : -1, magnetD: off ? -1 : team }); break; case 'giant': add({ t: 4, big: me ?? b.target }); break;
      case 'clone': if (off && h) { add({ t: 2.6, decoy: team, x: h.x, z: h.z, dx: h.x > 0 ? -1 : 1, src: h }); } else add({ t: 3, fast: team }); break;
      case 'swap': if (off && h) { const m = this.P.filter(p => p.team === team && p !== h && !p.down && !p.eng).sort((a, c) => (c.z - a.z) * d)[0]; if (m) { const [x, z] = [m.x, m.z]; m.x = h.x; m.z = h.z; h.x = x; h.z = z; } } else if (me && h) { const m = this.P.filter(p => p.team === team && !p.down).sort((a, c) => H(a.x - h.x, a.z - h.z) - H(c.x - h.x, c.z - h.z))[0]; this.ctl = this.user === team ? m : this.ctl; m.lungeT = 0; add({ t: 2, fast: team }); } add({ t: .5 }); break;
    }
  }

  // ---------- rulings ----------
  bounds() {
    const h = this.ball.holder; for (const r of this.pickups) if (!r.ring && !r.got && h && h.team === (r.team ?? this.user) && H(h.x - r.x, h.z - r.z) < 1.15) { r.got = 1; this.emit('pickup', { r, p: h }); }
    if (this.ball.st === 'loose') { const b = this.ball; if (Math.abs(b.x) > this.hw + .5 || Math.abs(b.z) > this.L / 2 + this.EZ) this.dead('Out of bounds', clamp(b.z, -this.L / 2 + 1, this.L / 2 - 1), 'spot'); return; }
    if (!h) return; const d = this.dir(h.team); if (this.o.freeRun) { if (this.o.freeRun(this, h)) return; }
    if (h.z * d > this.L / 2 && Math.abs(h.x) <= this.hw + .3) { this.touchdown(h); return; }
    if (Math.abs(h.x) > this.hw) { h.oob = 1; this.dead('Out of bounds', h.z, 'oob', { p: h }); return; }
    if (Math.abs(h.z) > this.L / 2 + this.EZ) { this.dead('Out the back', h.z, 'spot', { p: h }); }
  }
  touchdown(h) { const t = h.team; this.stats[t].tds++; this.phase = 'dead'; this.deadT = 5.2; h.act = null; h.busy = 0; h.wrap = null; this.meterK = null; this.pend = null; this.record(h); if (this.mode !== 'game') { this.emit('td', { p: h, team: t }); this.deadT = 3.4; this.after = () => { this.phase = 'wait'; this.emit('playover', { td: 1, team: t }); }; return; }
    if (this.conv) { this.score[t] += 2; this.emit('td', { p: h, team: t, conv: 1 }); this.conv = false; this.after = () => this.afterScore(t); return; } this.score[t] += 6; this.gain(t, .25); this.emit('td', { p: h, team: t }); this.after = () => { if (this.q >= 4 && this.clock <= 0 && this.score[t] > this.score[1 - t] && !this.ot) { this.finish(); return; } if (this.ot) { this.finish(); return; } this.pat = t; this.phase = 'pat'; this.turned = false; this.emit('pat', { team: t }); if (t !== this.user) this.choosePat(this.score[t] - this.score[1 - t] === -2 || (this.user < 0 && this.rng.chance(.1)) ? 2 : 1); }; }
  choosePat(n) { const t = this.pat; this.conv = true; this.pos = t; this.down = 1; if (n === 1) { this.los = this.dir(t) * (this.L / 2 - 3); this.first = this.dir(t) * this.L / 2; this.defPlay = DEFENSE[0]; this.play = BASE.at(-1); this.flip = false; this.lineup(true); } else { this.los = this.dir(t) * (this.L / 2 - 3); this.first = this.dir(t) * this.L / 2; this.phase = 'call'; this.play = this.defPlay = null; this.emit('call'); } }
  fgResult(good) { const t = this.pos; if (this.mode !== 'game') { this.phase = 'dead'; this.deadT = 1.6; this.emit('fg', { good, team: t }); this.after = () => { this.phase = 'wait'; this.emit('playover', { fg: good }); }; return; } if (good) this.score[t] += this.conv ? 1 : 3; this.emit('fg', { good, team: t, pat: this.conv }); const c = this.conv; this.conv = false; this.phase = 'dead'; this.deadT = 2.2; this.after = () => { if (c || good) { if (this.ot && good && !c) return this.finish(); this.afterScore(t); } else { this.endCheck(() => this.setBall(clamp(this.los, -this.L / 2 + this.L * .2, this.L / 2 - this.L * .2), 1 - t)); } }; }
  afterScore(t) { this.conv = false; this.endCheck(() => this.o.kickoffs === false ? this.setBall(-this.dir(1 - t) * this.L * .28, 1 - t) : this.kickoff(t)); }
  record(h) { const t = h.team, d = this.dir(t); if (t !== this.orig()) return; const y = Math.round((clamp(h.z, -this.L / 2, this.L / 2) - this.playStart) * d); if (this.fromKick) return; if (this.fpass) this.stats[t].pass += y; else if (!this.sackPlay) { this.stats[t].rush += y; this.stats[t].car++; } this.lastGain = y; }
  orig() { return this.turned ? 1 - this.pos : this.pos; }
  dead(text, z, how = 'spot', x = {}) {
    if (this.phase !== 'live') return; this.phase = 'dead'; this.deadT = 1.7; this.pend = null; this.windup = null; this.meterK = null; const h = x.p ?? this.ball.holder, t = this.pos, d = this.dir(t); let gain = z === null ? 0 : Math.round((clamp(z, -this.L / 2, this.L / 2) - this.playStart) * d); this.lastGain = how === 'inc' ? 0 : gain; this.sackPlay = x.sack; if (h && how !== 'inc' && how !== 'tb') this.record(h); this.sackPlay = 0;
    const safety = how !== 'inc' && how !== 'tb' && z !== null && z * d < -this.L / 2 && !this.turned && !this.fromKick, tbk = how === 'tb' || (z !== null && z * d <= -this.L / 2 && (this.turned || this.fromKick)); const wasKick = !!this.fromKick || this.special === 'kickoff' || this.special === 'punt', turned = this.turned; const lats = this.lats; this.hist.push(this.play?.run ? 'run' : 'pass');
    if (this.mode !== 'game') { this.emit('dead', { text, gain: this.lastGain, how, p: h, sack: x.sack, turned }); this.after = () => { this.phase = 'wait'; this.clearFlags(); this.emit('playover', { gain: this.lastGain, how, turned, sack: x.sack, lats }); }; return; }
    this.emit('dead', { text, gain: this.lastGain, how, p: h, sack: x.sack, turned, safety });
    // clock runoff keeps games moving like the real thing
    const run = how === 'spot' && !turned && !wasKick && !this.conv; if (run) this.clock = Math.max(0, this.clock - (this.q >= 4 && this.clock < 40 ? 4 : 9));
    if (safety) { this.score[1 - t] += 2; this.emit('safety', { team: 1 - t }); this.deadT = 3; }
    this.after = () => { this.clearFlags(); const conv = this.conv;
      if (conv) { this.conv = false; const s = this.pat; this.emit('nogood'); this.afterScore(s); return; }
      if (safety) { this.endCheck(() => this.setBall(-this.dir(1 - t) * this.L * .1, 1 - t)); return; }
      if (tbk) { this.endCheck(() => this.setBall(-d * (this.L / 2 - this.L * .22), t)); return; }
      if (turned || wasKick) { this.endCheck(() => this.setBall(z, t)); return; }
      if (how === 'inc') z = this.playStart;
      const made = (z - this.first) * d >= -.05; if (made) { this.stats[t].first++; this.emit('first', { team: t }); this.gain(t, .08); this.endCheck(() => this.setBall(z, t, 1)); return; }
      if (this.down >= 4) { this.emit('downs', { team: 1 - t }); this.gain(1 - t, .2); this.endCheck(() => this.setBall(z, 1 - t)); return; }
      const nd = this.down + 1; this.endCheck(() => { this.setBall2(z, t, nd); }); };
  }
  setBall2(z, t, nd) { const f = this.first; this.setBall(z, t, nd); this.first = f; }
  clearFlags() { this.turned = false; this.fromKick = false; this.away = false; this.special = null; this.lats = 0; }
  endCheck(next) {
    this.clearFlags(); if (this.clock > 0) return next(); if (this.ot) return this.score[0] !== this.score[1] ? this.finish() : (this.clock = this.qLen, next());
    if (this.q === 2) { this.q = 3; this.clock = this.qLen; this.emit('half'); this.phase = 'break'; this.resume = () => this.kickoffOr(this.openRec); return; }
    if (this.q >= 4) { if (this.score[0] !== this.score[1]) return this.finish(); this.ot = true; this.q = 5; this.clock = this.qLen; this.emit('ot'); this.phase = 'break'; this.resume = () => this.kickoffOr(this.rng.int(0, 1)); return; }
    this.q++; this.clock = this.qLen; this.emit('quarter', { q: this.q }); next();
  }
  kickoffOr(k) { this.o.kickoffs === false ? this.setBall(-this.dir(1 - k) * this.L * .28, 1 - k) : this.kickoff(k); }
  finish() { this.phase = 'over'; this.emit('over', { win: this.score[0] > this.score[1] ? 0 : 1 }); }
}
const setSlide = () => {};
const setTimeout0 = (m, p, t) => { p.recoverAt = m.t + t; p.fellB = true; };
