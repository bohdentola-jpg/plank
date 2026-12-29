// Headless ultimate match engine (UFA rules). No rendering, no DOM: the same code
// runs the browser game, the online host, and the Node balance tests.
import { stepDisc, solve, launch, tof, normalOf } from './disc.js';
import { ATTR, defaultLines } from './ratings.js';

export const FW = 26.67, FL = 60, GL = 40, BRICK = 20, STALL = 7;
const { hypot, sin, cos, atan2, abs, min, max, sqrt, PI, exp } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v); const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => atan2(sin(a), cos(a));
export const DIFF = [ // CPU tuning: reaction, throw error, timing window for humans, aggression
  { name: 'Rookie', react: .24, err: 1.45, win: 1.7, rate: -9 }, { name: 'Pro', react: .10, err: 1.12, win: 1.2, rate: -3 },
  { name: 'All-Star', react: 0, err: 1, win: 1, rate: 0 }, { name: 'Legend', react: -.05, err: .85, win: .75, rate: 5 }];
export const OSETS = ['ho', 'vert', 'side', 'hex']; export const DSETS = ['fh', 'bh', 'flat', 'cup', 'poach'];
export const THROWS = { bh: { up: .34, y: 1.15 }, fh: { up: .28, y: 1.0 }, ham: { up: .42, y: 2.15 } };

function rngOf(seed) { let s = (seed | 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Match {
  /** teams: [{id, players:[{i,f,l,n,r,ln,a}], lines?}], opts: {quarter (s), diff, humans:[bool,bool], seed, wind:[x,z], lock:[id|null,id|null], practice} */
  constructor(teams, opts = {}) {
    this.o = { quarter: 180, diff: 2, humans: [false, false], seed: (Math.random() * 1e9) | 0, wind: [0, 0], lock: [null, null], ot: 90, ...opts };
    this.rnd = rngOf(this.o.seed); this.teams = teams; this.D = DIFF[this.o.diff];
    this.score = [0, 0]; this.qscore = [[], []]; this.q = 1; this.clock = this.o.quarter; this.time = 0; this.running = false;
    this.lines = teams.map((t) => t.lines || defaultLines(t.players)); this.by = teams.map((t) => Object.fromEntries(t.players.map((p) => [p.i, p])));
    this.stats = {}; this.energy = {}; for (let t = 0; t < 2; t++) for (const p of teams[t].players) { this.stats[t + p.i] = { t, i: p.i, G: 0, A: 0, HA: 0, B: 0, T: 0, D: 0, C: 0, Att: 0, YT: 0, YR: 0, Pts: 0, PM: 0, Hk: 0, HkA: 0, Pull: 0 }; this.energy[t + p.i] = 1; }
    this.tstat = [0, 1].map(() => ({ to: 0, brk: 0, holds: 0, oPts: 0, comp: 0, att: 0, hk: 0, hka: 0, blk: 0, poss: 0 }));
    this.set = [{ o: 'ho', d: 'fh' }, { o: 'ho', d: 'fh' }]; this.flow = [0, 0]; this.pen = [0, 0];
    this.dir = [1, -1]; this.input = [{}, {}]; this.ctrl = [null, null]; this.cmds = [[], []]; this.ev = []; this.phase = 'pre'; this.t = 0; this.ps = [];
    this.disc = { x: 0, y: .05, z: 0, vx: 0, vy: 0, vz: 0, az: 0, np: 0, bk: 0, spin: 1, mode: 'ground' };
    this.firstO = this.rnd() < .5 ? 0 : 1; this.nextO = this.firstO; this.over = false; this.log = []; this.pointN = 0;
  }
  emit(type, d = {}) { this.ev.push({ type, ...d }); }
  drain() { const e = this.ev; this.ev = []; return e; }
  st(p) { return this.stats[p.team + p.id]; }

  // ------------------------------------------------------------ point setup
  pickLine(t, off) {
    const kind = this.pickK?.[t] || 'A'; const lock = this.o.lock[t]; let want = [...this.lines[t][kind === 'A' || kind === 'F' ? (off ? 'O' : 'D') : kind]]; if (kind === 'F') want = this.teams[t].players.map((p) => p).sort((a, b) => (this.energy[t + b.i] * 60 + b.a[off ? 8 : 10] * .5) - (this.energy[t + a.i] * 60 + a.a[off ? 8 : 10] * .5)).slice(0, 7).map((p) => p.i); if (this.o.practice) return want;
    const E = (i) => this.energy[t + i], rate = (i) => { const p = this.by[t][i]; return p ? p.a.reduce((a, b) => a + b, 0) / 13 : 0; };
    for (let k = 0; k < want.length; k++) { const id = want[k]; if (!this.by[t][id] || (E(id) < .52 && id !== lock)) { const p = this.by[t][id]; const alt = this.teams[t].players.filter((q) => !want.includes(q.i) && E(q.i) > .7 && (!p || q.r === p.r)).sort((a, b) => rate(b.i) + E(b.i) * 8 - rate(a.i) - E(a.i) * 8)[0]; if (alt) want[k] = alt.i; } }
    for (const p of this.teams[t].players) { if (want.length >= 7) break; if (!want.includes(p.i)) want.push(p.i); } return want.slice(0, 7);
  }
  startPoint(oTeam = this.nextO) {
    this.off = oTeam; const d = 1 - oTeam; this.pointO = oTeam; this.pointN++; this.phase = 'pull'; this.t = 0; this.hist = []; this.cutT = 0; this.cutter = -1; this.pressT = 0; this.ps = []; this.tstat[oTeam].oPts++; this.tstat[oTeam].poss++;
    if (!this.o.humans[oTeam]) this.set[oTeam].o = ['ho', 'ho', 'vert', 'vert', 'side', 'hex'][(this.rnd() * 6) | 0]; if (!this.o.humans[d]) this.set[d].d = ['fh', 'fh', 'bh', 'bh', 'flat', 'cup', 'poach'][(this.rnd() * 7) | 0];
    for (let t = 0; t < 2; t++) {
      const L = this.pickLine(t, t === oTeam), gl = -this.dir[t] * GL;
      L.forEach((id, k) => { const r = this.by[t][id], s = this.st({ team: t, id }); s.Pts++; this.ps.push(this.mkP(t, id, r, (k - (L.length - 1) / 2) * 5.6, gl - this.dir[t] * (1 + this.rnd()), k)); });
      for (const p of this.teams[t].players) if (!L.includes(p.i)) this.energy[t + p.i] = min(1, this.energy[t + p.i] + .24);
    }
    this.assignRoles(); const D = this.side(d), puller = [...D].sort((a, b) => b.r.pow - a.r.pow)[0]; this.holder = puller; this.puller = puller; puller.x = 0; this.disc.mode = 'held'; this.matchup();
    for (let t = 0; t < 2; t++) this.ctrl[t] = this.o.humans[t] ? (this.o.lock[t] ? this.lockP(t) : (t === d ? puller : this.side(t)[0])) : null; this.lockOut = [0, 1].map((t) => !!(this.o.lock[t] && !this.lockP(t)));
    this.emit('point', { off: oTeam, puller: puller.id });
  }
  lockP(t) { return this.o.lock[t] ? this.ps.find((p) => p.team === t && p.id === this.o.lock[t]) : null; }
  mkP(t, id, src, x, z, k) {
    const r = Object.fromEntries(ATTR.map((n, i) => [n, src.a[i] + (this.o.humans[t] ? 0 : (this.o.humans[1 - t] ? this.D.rate : 0))])); const lefty = !!src.left;
    return { team: t, id, src, r, k, x, z, y: 0, vx: 0, vz: 0, vy: 0, face: this.dir[t] > 0 ? 0 : PI, tx: x, tz: z, want: 0, act: null, at: 0, ad: 0, role: src.r, lefty, hist: [], e: this.energy[t + id], reach: 2.35 + ((src.ht || 1.83) - 1.83) * 1.4, busy: 0, pk: 0 };
  }
  side(t) { return this.ps.filter((p) => p.team === t); }
  assignRoles() { const O = this.side(this.off).sort((a, b) => (b.role === 'H') - (a.role === 'H') || (b.r.bh + b.r.fh) - (a.r.bh + a.r.fh)); O.forEach((p, k) => { p.slot = k; p.hnd = k < 3; p.cut = null; p.clear = 0; }); this.slots = O; }
  matchup() { const O = this.slots, D = this.side(1 - this.off); const free = new Set(D); for (const o of [...O].sort((a, b) => b.r.spd + b.r.jmp - a.r.spd - a.r.jmp)) { let best = null, bs = 1e9; for (const d of free) { const s = hypot(d.x - o.x, d.z - o.z) * 1.2 - (d.r.dfn + d.r.spd) * .06; if (s < bs) { bs = s; best = d; } } if (best) { free.delete(best); o.def = best; best.man = o; } } }

  // ------------------------------------------------------------ kinematics
  vmax(p) { const f = this.flow[p.team] > 85 ? 4 : 0; return (7.75 + (p.r.spd + f - 60) * .048) * (.86 + .14 * p.e); }
  acc(p) { return 8.2 + (p.r.agi - 60) * .085; }
  tt(p, x, z, react = 0) { // travel-time estimate to a point
    const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz); if (d < .4) return react; const ux = dx / d, uz = dz / d, a = this.acc(p), vm = this.vmax(p); const v0 = p.vx * ux + p.vz * uz, vp = abs(p.vx * uz - p.vz * ux); const da = (vm * vm - v0 * v0) / (2 * a); const t = d < da ? (-v0 + sqrt(v0 * v0 + 2 * a * d)) / a : (vm - v0) / a + (d - da) / vm; return react + t + vp / a * .35;
  }
  move(p, dt) {
    if (p.pre > 0) { p.pre -= dt; }
    if (p.act) { p.at += dt; if (p.at >= p.ad) this.endAct(p); }
    if (p.y > 0 || p.vy > 0) { p.vy -= G_ * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; if (p.act === 'jump' || p.act === 'layout') { if (p.act === 'layout') { p.slide = 1; } else { p.act = 'land'; p.at = 0; p.ad = .28; } } } p.x += p.vx * dt; p.z += p.vz * dt; return; }
    let gx = 0, gz = 0, sp = 0; const vm = this.vmax(p), a = this.acc(p);
    if (p.act === 'layout') { const k = exp(-dt * 3.2); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt; return; }
    if (p.act === 'getup' || p.act === 'down' || p.act === 'pickup' || p.act === 'wind' || p.act === 'pullwind') { sp = 0; } else if (p.stick) { gx = p.stick.x; gz = p.stick.z; sp = p.stick.s * vm; p.stick = null; } else { gx = p.tx - p.x; gz = p.tz - p.z; const d = hypot(gx, gz); if (d > .12) { gx /= d; gz /= d; const stop = sqrt(2 * a * 1.25 * d); sp = min(vm * p.want, p.thru ? 99 : stop); } }
    if (this.holder === p) sp = 0;
    const wx = gx * sp, wz = gz * sp; let dx = wx - p.vx, dz = wz - p.vz; const dl = hypot(dx, dz); const lim = a * (sp < hypot(p.vx, p.vz) - .5 ? 1.7 : 1.15) * dt; if (dl > lim) { dx *= lim / dl; dz *= lim / dl; } p.vx += dx; p.vz += dz; p.x += p.vx * dt; p.z += p.vz * dt;
    p.x = clamp(p.x, -FW - 6, FW + 6); p.z = clamp(p.z, -FL - 5, FL + 5);
    const v = hypot(p.vx, p.vz); p.e = clamp(p.e - (v > vm * .8 ? .0068 : v > 3 ? .0014 : -.0035) * dt * (1.75 - p.r.sta / 100), .25, 1);
    let f = p.face; if (p.look != null) f = p.look; else if (v > 1.2) f = atan2(p.vx, p.vz); const df = wrap(f - p.face); p.face = wrap(p.face + clamp(df, -11 * dt, 11 * dt));
  }
  startAct(p, act, d, o) { p.act = act; p.at = 0; p.ad = d; if (o) Object.assign(p, o); }
  endAct(p) { const a = p.act; p.act = null; if (a === 'layout') this.startAct(p, 'getup', .75 - (p.r.agi - 70) * .005); p.slide = 0; }
  jump(p, pow = 1) { if (p.y > 0 || p.act === 'getup' || p.act === 'layout' || this.holder === p) return; const h = (.52 + (p.r.jmp - 60) * .0135) * pow * (.9 + .1 * p.e); p.vy = sqrt(2 * G_ * h); p.y = .001; this.startAct(p, 'jump', 1.4); p.hj = h; this.emit('jump', { p: p.id, t: p.team }); }
  layout(p, dx, dz) { if (p.y > 0 || (p.act && p.act !== 'land') || this.holder === p) return; const l = hypot(dx, dz) || 1, v = max(hypot(p.vx, p.vz), 6.2) + .8 + (p.r.lay - 70) * .03; p.vx = dx / l * v; p.vz = dz / l * v; p.vy = 2.3; p.y = .001; p.face = atan2(dx, dz); this.startAct(p, 'layout', 1.05); p.e -= .02; this.emit('layout', { p: p.id, t: p.team }); }

  // ------------------------------------------------------------ main step
  step(dt = 1 / 60) {
    this.t += dt; this.time += dt; if (this.over) return;
    for (const p of this.ps) { p.hist.push(p.x, p.z, p.vx, p.vz); if (p.hist.length > 4 * 24) p.hist.splice(0, 4); }
    if (this.running && ['live', 'air', 'dead'].includes(this.phase)) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; if (this.phase !== 'air') return this.endPeriod(); } }
    for (let t = 0; t < 2; t++) { for (const c of this.cmds[t]) this.command(t, c); this.cmds[t] = []; }
    this['ph_' + this.phase]?.(dt);
    for (const p of this.ps) this.move(p, dt); this.collide(); this.attach();
    for (let t = 0; t < 2; t++) this.flow[t] = max(0, this.flow[t] - dt * .35);
  }
  collide() { const P = this.ps; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; const R = .72; if (d2 < R * R && d2 > 1e-5 && a.act !== 'layout' && b.act !== 'layout') { const d = sqrt(d2), k = (R - d) / d * .5; const wa = this.holder === a ? 0 : this.holder === b ? 2 : 1, wb = 2 - wa; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; } } }
  attach() { const h = this.holder, d = this.disc; if (!h || d.mode !== 'held') return; const f = h.face, s = h.lefty ? -1 : 1; d.x = h.x + sin(f) * .45 - cos(f) * -.0 * s; d.z = h.z + cos(f) * .45; d.y = 1.1 + h.y; d.vx = d.vy = d.vz = 0; }

  // ------------------------------------------------------------ commands from humans (or the network)
  command(t, c) {
    const me = this.ctrl[t], h = this.holder;
    switch (c.t) {
      case 'set': if (c.o && OSETS.includes(c.o)) this.set[t].o = c.o; if (c.d && DSETS.includes(c.d)) this.set[t].d = c.d; break;
      case 'line': if (['A', 'O', 'D', 'F'].includes(c.k)) { this.pickK = this.pickK || ['A', 'A']; this.pickK[t] = c.k; } break;
      case 'throw': if (this.phase === 'live' && h && h.team === t && h.act !== 'wind' && h === me) this.humanThrow(h, c); else if (this.phase === 'live' && h && h.team === t && this.o.lock[t]) { this.callFor = 1.6; this.emit('call', { t }); } break;
      case 'pull': if (this.phase === 'pull' && this.puller.team === t && !this.pullT) this.doPull(this.puller, c.pw, c.acc, c.aim || 0, c.bank || 0); break;
      case 'fake': if (this.phase === 'live' && h && h === me && !h.act) this.fake(h, c.k || 'bh'); break;
      case 'switch': if (!this.o.lock[t]) this.switchTo(t); break;
      case 'jump': if (me && me !== h) { if (h && h.team !== t && me === this.marker && hypot(me.x - h.x, me.z - h.z) < 2.6) this.handblock(me, c.s || 0); else { me.manual = .6; this.jump(me, 1); } } break;
      case 'layout': if (me && me !== h) { me.manual = .8; const D = this.disc, dx = D.x - me.x, dz = D.z - me.z, near = hypot(dx, dz) < 5 && this.phase === 'air'; const lx = near ? dx + D.vx * .22 : me.vx || sin(me.face), lz = near ? dz + D.vz * .22 : me.vz || cos(me.face); this.layout(me, lx, lz); } break;
      case 'call': this.callFor = 1.8; this.emit('call', { t }); break;
      default:
    }
  }
  switchTo(t) {
    const cur = this.ctrl[t]; if (this.holder && this.holder.team === t) return; let cand; const S = this.side(t);
    if (this.phase === 'air' && this.path) { const L = this.land; cand = S.filter((p) => p !== cur).sort((a, b) => this.tt(a, L.x, L.z) - this.tt(b, L.x, L.z))[0]; } else { const D = this.disc; cand = S.filter((p) => p !== cur).sort((a, b) => hypot(a.x - D.x, a.z - D.z) - hypot(b.x - D.x, b.z - D.z)); const mk = cand.indexOf(this.marker); cand = cur !== this.marker && mk >= 0 ? this.marker : cand[((this.swN = (this.swN || 0) + 1)) % 3]; }
    if (cand) this.ctrl[t] = cand;
  }
  humanCtl(p, t) { // apply stick input to a controlled player
    const i = this.input[t]; const m = hypot(i.mx || 0, i.mz || 0); if (m > .18) { p.stick = { x: i.mx / m, z: i.mz / m, s: min(1, m) * (i.sprint ? 1 : .8) }; p.look = null; return true; } return false;
  }

  // ------------------------------------------------------------ pull
  ph_pull(dt) {
    const d = this.puller.team, H = this.o.humans[d] && this.ctrl[d] === this.puller;
    for (const p of this.ps) { p.want = 0; p.tx = p.x; p.tz = p.z; p.look = this.dir[p.team] > 0 ? 0 : PI; }
    if (!H && this.t > (this.o.fast ? .3 : 2.6) && !this.pullT) this.doPull(this.puller, clamp(.80 + (this.puller.r.pow - 75) * .004 + (this.rnd() - .5) * .14, .6, 1), (this.rnd() - .5) * .5, (this.rnd() - .5) * .3, (this.rnd() - .5) * .5);
    if (this.pullT && (this.pullT -= dt) <= 0) {
      this.pullT = 0; const p = this.puller, a = this.pullA, dr = this.dir[p.team]; const dist = 42 + a.pw * (24 + (p.r.pow - 70) * .22), tx = clamp(a.aim * 24 + a.acc * 13, -40, 40), tz = p.z + dr * dist;
      const from = { x: p.x + dr * .5 * (p.lefty ? -1 : 1), y: 1.3, z: p.z + dr * .6 }; const s = solve(from, tx, tz, { loft: .95, bank: a.bank * .5, spin: p.lefty ? -1 : 1, yc: .15, vmax: 42 }); this.release(p, from, s, null, 'pull'); this.phase = 'pulled'; this.t = 0; this.stats[p.team + p.id].Pull++; this.emit('pull', { p: p.id, t: p.team, pw: a.pw }); this.defT = 0;
    }
  }
  doPull(p, pw, acc, aim, bank) { this.pullA = { pw, acc, aim, bank }; this.pullT = .62; this.startAct(p, 'pullwind', .9, { hand: 'bh' }); this.emit('whistle', {}); }
  ph_pulled(dt) {
    const O = this.off, L = this.land; stepDisc(this.disc, dt, ...this.o.wind); this.runOffense(dt, L); this.runDefense(dt, L);
    const rcv = this.slots.filter((p) => p.hnd).sort((a, b) => hypot(a.x - L.x, a.z - L.z) - hypot(b.x - L.x, b.z - L.z))[0]; rcv.tx = clamp(L.x, -FW + 1, FW - 1); rcv.tz = clamp(L.z, -FL + 1, FL - 1) - this.dir[O] * .5; rcv.want = 1; if (this.ctrl[O] && !this.o.lock[O]) this.ctrl[O] = rcv; this.humans();
    const D = this.disc; if (D.y <= .06) {
      const out = abs(D.x) > FW || abs(D.z) > FL; let x = D.x, z = D.z; D.vx = D.vz = D.vy = 0; D.y = .05; D.mode = 'ground';
      if (out) { this.emit('ob', { pull: 1 }); x = 0; z = -this.dir[O] * BRICK; if (abs(D.x) <= FW + 40 && abs(D.z) <= FL && this.dir[O] * D.z > -BRICK) { x = clamp(D.x, -FW + 1, FW - 1); z = D.z; } } else if (this.dir[O] * z < -GL) z = -this.dir[O] * GL;
      this.dead(x, z, rcv, .1); this.running = true;
    }
  }
  /** disc is on the ground at a spot; p walks over and picks it up */
  dead(x, z, p, delay = .5) { this.phase = 'dead'; this.t = 0; this.spot = { x, z }; this.pick = p; this.pickD = delay; this.holder = null; this.path = null; this.land = null; this.marker = null; const D = this.disc; D.mode = 'ground'; D.dx = D.x; D.dz = D.z; if (this.o.humans[p.team] && !this.o.lock[p.team]) this.ctrl[p.team] = p; }
  ph_dead(dt) {
    const p = this.pick, s = this.spot, D = this.disc; this.runOffense(dt, s); this.runDefense(dt, s); p.look = null; p.tx = s.x; p.tz = s.z; p.want = .95; this.humans(p);
    if (this.t < .5) { const k = min(1, dt * 7); D.x += (s.x - D.x) * k; D.z += (s.z - D.z) * k; D.y = .05; } else { D.x = s.x; D.z = s.z; D.y = .05; }
    if (p.act === 'pickup') { if (p.at > p.ad * .72) { p.act = null; this.gain(p); } } else if (this.t > this.pickD && hypot(p.x - s.x, p.z - s.z) < .8) { p.vx *= .2; p.vz *= .2; this.startAct(p, 'pickup', .75); } else if (this.t > 9) { p.x = s.x; p.z = s.z; this.gain(p); }
  }
  gain(p, caught) {
    this.holder = p; this.phase = 'live'; this.t = 0; this.stall = 0; this.disc.mode = 'held'; this.path = null; this.markT = 0; p.pivot = { x: p.x, z: p.z }; p.manual = 0; this.heldT = 0; this.nextEval = .7 + this.rnd() * .8; p.slotKeep = 1; this.marker = null;
    if (this.o.humans[p.team] && !this.o.lock[p.team]) this.ctrl[p.team] = p; const d = 1 - p.team; if (this.o.humans[d] && !this.o.lock[d] && p.def && !this.autoOff) { if (!this.ctrl[d]) this.ctrl[d] = p.def; } this.emit('possess', { p: p.id, t: p.team, caught: !!caught });
  }

  // ------------------------------------------------------------ live possession
  ph_live(dt) {
    const h = this.holder; this.heldT += dt; if (this.callFor) this.callFor = max(0, this.callFor - dt); const D = { x: h.x, z: h.z };
    if (hypot(h.vx, h.vz) > .6 && h.act !== 'wind') { h.want = 0; h.tx = h.x; h.tz = h.z; }
    this.runOffense(dt, D); this.runDefense(dt, D); h.tx = h.x; h.tz = h.z; const human = this.ctrl[h.team] === h;
    if (h.act !== 'wind') { if (human) { const i = this.input[h.team]; h.look = i.ax != null ? atan2(i.ax - h.x, i.az - h.z) : (this.dir[h.team] > 0 ? 0 : PI); } else { const g = this.aiLook; h.look = g != null ? g : (this.dir[h.team] > 0 ? 0 : PI); } }
    const mk = this.marker; if (mk && hypot(mk.x - h.x, mk.z - h.z) < 3.3) { this.stall += dt * (this.o.practice ? 0 : 1); if (this.stall >= STALL) { this.st(h).T++; this.st(mk).B++; this.tstat[mk.team].blk++; this.emit('stall', { p: h.id, t: h.team, by: mk.id }); return this.turnover(h.x, h.z, 'Stall'); } }
    this.humans();
    if (h.act === 'wind') { if (h.at >= h.thr.up) this.doRelease(h); return; }
    if (!human && this.heldT > this.nextEval) { this.nextEval = this.heldT + .13; this.aiThrow(h); }
  }
  humans(skip) { for (let t = 0; t < 2; t++) { const p = this.ctrl[t]; if (!p || p === this.holder) continue; if (p.act === 'pickup') continue; if (this.lockOut?.[t]) continue; const used = this.humanCtl(p, t); if (used) p.manual = .25; else if (p.manual > 0) p.manual -= 1 / 60; } }

  // ------------------------------------------------------------ offense
  slotPos(p, D, out) {
    const d = this.dir[this.off], o = this.set[this.off].o, sx = D.x > 0 ? -1 : 1; const gz = d * D.z; let x, f; const h = this.holder; const H = this.slots.filter((q) => q.hnd && q !== h), C = this.slots.filter((q) => !H.includes(q) && q !== h); const hi = H.indexOf(p), ci = C.indexOf(p); const n = C.length;
    if (hi >= 0) { if (o === 'hex') { x = D.x + (hi ? 1 : -1) * 10; f = hi ? 1 : -4; } else if (hi === 0) { x = D.x + sx * 8; f = -3.5; } else if (hi === 1) { x = D.x + sx * 18; f = -2; } else { x = D.x - sx * 9; f = -5; } } else if (o === 'ho') { x = [-19, -6.5, 6.5, 19, 0][ci]; f = 14 + (abs(x) < 10 ? 4 : 0); } else if (o === 'vert') { x = 1.5 * sx; f = 11 + ci * 3.6; } else if (o === 'side') { x = sx * 20 * (n - 1 && ci === 0 ? -.7 : 1); f = ci === 0 ? 16 : 7 + ci * 3.8; } else { const a = [[-15, 9], [15, 9], [-9, 22], [9, 22], [0, 14]][ci] || [0, 15]; x = a[0]; f = a[1]; }
    const room = GL + 14 - gz; if (f > room) f = min(f, max(5, room * (.5 + .12 * max(0, ci)))); out.x = clamp(x, -FW + 2, FW - 2); out.z = clamp(D.z + d * f, -FL + 3, FL - 3); return out;
  }
  runOffense(dt, D) {
    const d = this.dir[this.off], h = this.holder, tmp = {};
    for (const p of this.slots) { if (p === h || p === this.pick && this.phase === 'dead') continue; p.look = null; p.thru = false;
      if (p.cut) { const c = p.cut; c.t += dt; if (c.t < c.jab) { p.tx = c.jx; p.tz = c.jz; p.want = .85; } else { p.tx = c.x; p.tz = c.z; p.want = 1; p.thru = true; if (hypot(p.x - c.x, p.z - c.z) < 1.3 || c.t > c.max) { p.cut = null; p.clear = 1.6; p.cx = (p.x > 0 ? 1 : -1) * 21; } } } else if (p.clear > 0) { p.clear -= dt; p.tx = p.cx; this.slotPos(p, D, tmp); p.tz = tmp.z; p.want = .8; } else { this.slotPos(p, D, tmp); p.tx = tmp.x; p.tz = tmp.z; const far = hypot(p.x - tmp.x, p.z - tmp.z); p.want = far > 9 ? .85 : far > 2.5 ? .6 : .32; if (far < 2) p.look = atan2(D.x - p.x, D.z - p.z); }
    }
    if (this.phase !== 'live' && this.phase !== 'dead') return; if (this.phase === 'dead' && this.t < 1.0) return;
    this.cutT -= dt; const act = this.slots.filter((p) => p.cut).length; const st = this.stall || 0;
    if (this.cutT <= 0 && act < (st > 3 ? 3 : 2)) { this.cutT = .55 + this.rnd() * .5; const lockT = this.o.lock[this.off]; const pool = this.slots.filter((p) => p !== h && !p.cut && p.clear <= .5 && !(this.phase === 'dead' && p === this.pick) && !(lockT && this.ctrl[this.off] === p)); if (!pool.length) return;
      const wantDump = st > 3 && this.rnd() < .75; let best = null, bs = -1e9; for (const p of pool) { const def = p.def; let s = this.rnd() * 5; if (p.hnd) s += wantDump ? 9 : -3; s += (p.r.spd + p.r.agi) * .05; if (def) s += min(3, hypot(p.x - def.x, p.z - def.z)); if (p === this.lastCut) s -= 4; if (s > bs) { bs = s; best = p; } } this.lastCut = best; this.makeCut(best, D); }
  }
  makeCut(p, D) {
    const d = this.dir[this.off], gz = d * D.z, rel = d * (p.z - D.z), def = p.def; const c = { t: 0, jab: .32 + this.rnd() * .16, max: 3.0 }; const force = this.forceSide(D), open = force; // open side x-direction
    if (p.hnd) { const up = this.rnd() < .4 && gz > -GL + 4; const s = p.x > D.x ? 1 : -1; if (up) { c.x = D.x + s * 5; c.z = D.z + d * 11; c.jx = p.x + s * 2; c.jz = p.z - d * 2.5; } else { c.x = p.x + s * 5; c.z = D.z - d * (3 + this.rnd() * 3); c.jx = p.x - s; c.jz = p.z + d * 3.5; } c.max = 2; } else {
      const toGoal = GL - gz; const defDeep = def ? d * (def.z - p.z) : 0; const deepP = toGoal < 14 ? .25 : clamp(.36 - defDeep * .13, .1, .72);
      if (this.rnd() < deepP) { c.k = 'deep'; c.x = clamp(p.x * .7 + (this.rnd() - .5) * 14, -21, 21); c.z = clamp(p.z + d * (28 + this.rnd() * 10), -FL + 3, FL - 3); if (toGoal < 25) c.z = d * (GL + 5 + this.rnd() * 9); c.jx = p.x; c.jz = p.z - d * 3; c.max = 4.2; } else if (toGoal < 22) { c.k = 'cone'; const s = this.rnd() < .65 ? open : -open; c.x = s * (12 + this.rnd() * 11); c.z = d * (GL + 2.5 + this.rnd() * 7); c.jx = p.x - s * 3; c.jz = p.z + d * 2; } else { c.k = 'under'; const s = this.rnd() < .7 ? open : -open; c.x = clamp(D.x + s * (6 + this.rnd() * 9), -FW + 2, FW - 2); c.z = D.z + d * (4 + this.rnd() * 6); if (d * (p.z - c.z) < 6) c.z = p.z - d * 5; c.jx = p.x - s; c.jz = p.z + d * 4; } }
    p.cut = c;
  }

  // ------------------------------------------------------------ defense
  /** x-direction (+1/-1) the current force gives up; right-hander facing dir: backhand side = left */
  forceSide(D) { const d = this.dir[this.off], f = this.set[1 - this.off].d; const right = -d; if (f === 'fh') return right; if (f === 'bh') return -right; if (f === 'cup') return D.x > 0 ? -1 : 1; if (f === 'poach') return D.x > 0 ? 1 : -1; return D.x > 0 ? -1 : 1; }
  runDefense(dt, D) {
    const df = 1 - this.off, d = this.dir[this.off], S = this.side(df), h = this.holder, set = this.set[df].d, open = this.forceSide(D); const rx = this.o.humans[df] ? 0 : (this.o.humans[1 - df] ? this.D.react : 0);
    let mk = null; if (h || this.phase === 'dead') { const c = h || this.spot; const man = (h || this.pick).def; mk = set === 'cup' ? [...S].sort((a, b) => hypot(a.x - c.x, a.z - c.z) - hypot(b.x - c.x, b.z - c.z))[0] : man; if (mk && man && mk !== man && set !== 'cup') mk = man; if (!mk || hypot(mk.x - c.x, mk.z - c.z) > 14) { const n = [...S].sort((a, b) => hypot(a.x - c.x, a.z - c.z) - hypot(b.x - c.x, b.z - c.z))[0]; if (n !== mk && mk && h) { const o = n.man; n.man = h; h.def = n; mk.man = o; if (o) o.def = mk; } mk = n; } } this.marker = h ? mk : null;
    if (set === 'cup' && (h || this.phase === 'dead')) return this.zone(S, D, mk, d, open);
    for (const p of S) { p.look = null; p.thru = false; const m = p.man; if (!m) continue;
      if (p === mk) { this.markPos(p, D, d, open, dt); continue; }
      const lag = clamp(.42 - (p.r.dfn - 60) * .0058 + rx, .05, .7), k = max(0, m.hist.length / 4 - 1 - Math.round(lag * 60)) * 4; const mx = m.hist[k] ?? m.x, mz = m.hist[k + 1] ?? m.z, mvx = m.hist[k + 2] ?? 0, mvz = m.hist[k + 3] ?? 0; const depth = d * (m.z - D.z);
      let cush = m.hnd && depth < 5 ? 2.0 : clamp(1.5 + depth * .055, 1.6, 3.2); let side = open * 1.3, deep = depth > 25 ? 1.4 : depth > 10 ? .5 : -.8; const ml = hypot(mvx, mvz); if (ml > 4) { cush *= .55; }
      p.tx = mx + mvx * (lag + .12) + side * cush * .45; p.tz = mz + mvz * (lag + .12) + d * deep * cush * .7;
      if (set === 'poach' && depth > 12 && m.slot === 6) { p.tx = lerp(p.tx, 0, .5); p.tz = lerp(p.tz, clamp(D.z + d * 30, -FL + 4, FL - 4), .5); }
      const far = hypot(p.tx - p.x, p.tz - p.z); p.want = far > 1.6 || ml > 4 ? 1 : far > .5 ? .55 : .3; p.thru = ml > 5; if (ml < 3.5 && far < 3) p.look = atan2((m.x + D.x) / 2 - p.x, (m.z + D.z) / 2 - p.z); }
  }
  markPos(p, D, d, open, dt) {
    const h = this.holder; const t = this.o.humans[p.team] && this.ctrl[p.team] === p ? this.input[p.team] : null; let lean = -open * 1.0; if (this.set[p.team].d === 'flat') lean = 0; if (h?.fk > 0) { h.fk -= dt; if (p.bite) lean = p.bite; } else p.bite = 0; const dist = 1.45; p.markLean = lean;
    const l = hypot(lean, 1); p.tx = D.x + lean / l * dist; p.tz = D.z + d * dist / l; const far = hypot(p.tx - p.x, p.tz - p.z); p.want = far > 4 ? 1 : far > 1.5 ? .7 : .4; p.look = atan2(D.x - p.x, D.z - p.z); if (far > 6) p.look = null;
    if (h && h.act === 'wind' && !p.act && !t && this.phase === 'live' && far < 1.6 && !p.tried) { p.tried = 1; if (this.rnd() < .20 + (p.r.mrk - 70) * .006) this.handblock(p, h.thr.side); } if (!h || h.act !== 'wind') p.tried = 0;
  }
  zone(S, D, mk, d, open) {
    const gz = d * D.z, L = [...S]; const take = (x, f) => { let b = null, bs = 1e9; for (const p of L) { const s = hypot(p.x - x, p.z - (D.z + d * f)); if (s < bs) { bs = s; b = p; } } L.splice(L.indexOf(b), 1); return b; }; const cap = max(3, FL - 3 - gz); const spots = [[D.x - 4.6 * open, 3.2], [clamp(D.x + 3.6 * open, -FW, FW), 5.0], [clamp(D.x * .3 - 14, -21, 0), 11], [clamp(D.x * .3 + 14, 0, 21), 11], [D.x * .3, 17], [D.x * .2, 33]];
    if (mk) { L.splice(L.indexOf(mk), 1); this.markPos(mk, D, d, open, 1 / 60); }
    const O = this.slots.filter((o) => o !== this.holder);
    for (const [k, [x, f0]] of spots.entries()) { if (!L.length) break; const f = min(f0, cap - (5 - k) * .5); const p = take(x, f); let tx = x, tz = D.z + d * f; const R = k > 1 ? 11 : 4.5; let near = null, nd = R; for (const o of O) { const q = hypot(o.x - tx, o.z - tz); if (q < nd && !(o.cov === p)) { nd = q; near = o; } } if (near) { const w = k > 1 ? .72 : .3; tx = lerp(tx, near.x + near.vx * .2, w); tz = lerp(tz, near.z + near.vz * .2 + (k === 5 ? d * 2 : 0), w); } if (k === 5) for (const o of O) if (d * o.z > d * tz) tz = o.z + d * 1; p.tx = tx; p.tz = tz; const far = hypot(p.x - tx, p.z - tz); p.want = far > 3 ? 1 : .6; p.thru = false; p.look = far < 4 ? atan2(D.x - p.x, D.z - p.z) : null; }
  }
  handblock(p, s) { if (p.act) return; this.startAct(p, 'block', .5, { hside: s }); const h = this.holder; p.e -= .01; if (!h) return; const di = hypot(p.x - h.x, p.z - h.z); if (di > 2.6) return; if (h.act === 'wind') { const same = !s || s === h.thr.side; h.thr.blk = (h.thr.blk || 0) + (same ? .16 : .04) + (p.r.mrk - 70) * .0028; } else if (this.rnd() < .07 && di < 1.7) { this.penalty(p, h, 'Marking foul'); } }
  penalty(p, h, why) { if (this.o.practice) return; this.pen[p.team]++; const d = this.dir[h.team]; const nz = d * min(d * h.z + 10, GL - 1); this.emit('penalty', { why, t: p.team, p: p.id, yds: 10 }); this.stall = 0; const dz = nz - h.z; h.z = nz; for (const q of this.ps) if (q !== h) q.z = clamp(q.z + dz * .8, -FL + 2, FL - 2); }
  fake(h, k) { this.startAct(h, 'fake', .34, { hand: k }); h.fk = .5; const m = this.marker; const side = this.handSide(h, k); if (m) { const bite = this.rnd() < clamp(.62 - (m.r.iq - 70) * .012 + (h.r.iq - 70) * .006, .12, .85); if (bite) { m.bite = side * 1.7; h.fk = .6; this.emit('bite', { p: m.id }); } } }
  handSide(h, k) { const right = -1 * (cos(h.face) >= 0 ? 1 : -1); const s = h.lefty ? -right : right; return k === 'bh' ? -s : s; } // world x-side the arm swings to when facing downfield

  // ------------------------------------------------------------ throwing
  /** Choose release hand for a target direction. */
  pickHand(h, tx, bank = 0) { const m = this.marker; const rel = tx - h.x; const right = -this.dir[h.team] * (h.lefty ? -1 : 1); let s = Math.sign(rel * right); if (!s) s = m ? -Math.sign((m.x - h.x) * right) || 1 : 1; if (abs(rel) < 3.5 && m && hypot(m.x - h.x, m.z - h.z) < 3) s = -Math.sign((m.x - h.x) * right) || s; return s > 0 ? 'fh' : 'bh'; }
  aimAt(h, r, o, done = 0) { // lead a receiver
    const from = { x: h.x, y: THROWS[o.k].y, z: h.z }; let px = r.x, pz = r.z, t = 0; for (let i = 0; i < 5; i++) { const d = hypot(px - h.x, pz - h.z); t = tof(d, o.loft, o.k === 'ham') + (done ? .02 : THROWS[o.k].up); const l = this.lead(r, t); px = l.x; pz = l.z; } return { x: px, z: pz, t, from };
  }
  lead(r, t) { let x = r.x, z = r.z, vx = r.vx, vz = r.vz; const c = r.cut; if (c && c.t >= c.jab) { const dx = c.x - r.x, dz = c.z - r.z, d = hypot(dx, dz) || 1, vm = this.vmax(r), v0 = max(0, (vx * dx + vz * dz) / d); const run = min(v0 * t + .5 * this.acc(r) * t * t, vm * t - (vm - v0) ** 2 / (2 * this.acc(r))); const go = min(d + (c.k === 'deep' ? 9 : 2.5), max(0, run)); x += dx / d * go; z += dz / d * go; } else { const k = min(t, .75); x += vx * k * .8; z += vz * k * .8; } return { x: clamp(x, -FW + 1, FW - 1), z: clamp(z, -FL + 1.2, FL - 1.2) }; }
  markFactor(h, tx, tz, k, bank) { const m = this.marker; if (!m || k === 'ham') return 0; const di = hypot(m.x - h.x, m.z - h.z); if (di > 2.6) return 0; const a = wrap(atan2(tx - h.x, tz - h.z) - atan2(m.x - h.x, m.z - h.z)); return clamp(1 - abs(a) / .75, 0, 1) * clamp((2.8 - di) / 1.3, 0, 1) * (1 - min(.45, abs(bank) * .9)); }
  startThrow(h, o) { // o: {k,tx,tz,loft,bank,to,err,rec}
    const T = THROWS[o.k]; h.thr = { ...o, up: T.up, side: this.handSide(h, o.k), blk: 0 }; h.look = atan2(o.tx - h.x, o.tz - h.z); this.startAct(h, 'wind', T.up + .32, { hand: o.k }); this.emit('wind', { p: h.id, t: h.team, k: o.k });
  }
  humanThrow(h, c) {
    const rec = c.to != null && c.to >= 0 ? this.slots[c.to] : null; const loft = clamp(c.loft ?? .35, 0, 1), bank = clamp(c.curve || 0, -1, 1) * .55; let k = c.k; let tx, tz;
    if (rec && rec !== h) { k = k || this.pickHand(h, rec.x); const a = this.aimAt(h, rec, { k, loft }); tx = a.x; tz = a.z; if (c.lx || c.lz) { tx = clamp(tx + (c.lx || 0) * 5, -FW + .5, FW - .5); tz = clamp(tz + (c.lz || 0) * 5, -FL + .5, FL - .5); } } else { tx = clamp(c.x ?? h.x, -FW - 4, FW + 4); tz = clamp(c.z ?? h.z, -FL - 4, FL + 4); k = k || this.pickHand(h, tx); }
    const q = clamp(c.q ?? 0, -1, 1); // meter: 0 = perfect
    this.startThrow(h, { k, tx, tz, loft, bank, to: rec ? rec.slot : -1, q: q * this.D.win ** -1, human: 1, perfect: c.perfect });
  }
  doRelease(h) {
    const o = h.thr, T = THROWS[o.k]; if (this.phase !== 'live') return; const m = this.marker;
    if (o.to >= 0 && !o.free) { const r = this.slots[o.to]; const a = this.aimAt(h, r, o, 1); const w = o.human ? .8 : 1; o.tx = lerp(o.tx, a.x, w * .8); o.tz = lerp(o.tz, a.z, w * .8); }
    const right = -this.dir[h.team], hs = o.side; const from = { x: h.x + hs * (o.k === 'ham' ? .3 : .85), y: T.y, z: h.z + this.dir[h.team] * .35 }; const d = hypot(o.tx - from.x, o.tz - from.z); const rate = o.k === 'bh' ? h.r.bh : o.k === 'fh' ? h.r.fh : h.r.ovh - 4; const eff = rate + (this.flow[h.team] > 85 ? 5 : 0) - (1 - h.e) * 14; const mf = this.markFactor(h, o.tx, o.tz, o.k, o.bank);
    // point block / hand block
    const pb = (o.blk || 0) * (.10 + mf * .5) + mf * mf * .012 * (1 + ((m?.r.mrk || 70) - 70) * .02); this.st(h).Att++; this.tstat[h.team].att++; const huck = d > 40; if (huck) { this.st(h).HkA++; this.tstat[h.team].hka++; }
    if (m && this.rnd() < pb) { h.act = null; this.st(m).B++; this.tstat[m.team].blk++; this.st(h).T++; this.addFlow(m.team, 30); this.emit('handblock', { p: m.id, t: m.team, on: h.id }); const D = this.disc; Object.assign(D, { x: from.x, y: 1.1, z: from.z }); return this.loose(from.x, from.z); }
    const vmax = 23 + (h.r.pow - 60) * .29 + (o.k === 'bh' ? 1 : o.k === 'fh' ? 0 : -1); const wk = 1 - clamp((h.r.iq - 45) / 55, .3, .97); let s = solve(from, o.tx, o.tz, { loft: o.loft, bank: o.bank, spin: (o.k === 'bh' ? 1 : -1) * (h.lefty ? -1 : 1), ham: o.k === 'ham', vmax, wx: this.o.wind[0] * (1 - wk), wz: this.o.wind[1] * (1 - wk) }); if (s.e > 2.5 && o.loft < .3) s = solve(from, o.tx, o.tz, { loft: o.loft + .2, bank: o.bank, spin: s.spin, vmax });
    const cpu = !o.human && this.o.humans[1 - h.team] ? this.D.err : 1; let sig = (.0125 + max(0, 99 - eff) * .00072) * cpu * (1 + mf * 1.3) * (1 + max(0, d - 20) * .010) * (o.k === 'ham' ? 1.45 : 1); let ex = this.gauss() * sig, es = this.gauss() * sig * 1.0; if (o.human) { const q = o.q, aq = abs(q); if (o.perfect) { ex *= .22; es *= .22; } else { ex = ex * (.6 + aq * 1.6) + Math.sign(ex || 1) * max(0, aq - .55) * .06; es = es * .7 + q * .055; } }
    const f = launch(from, s.az + ex, s.sp * (1 + es), s.elev, s.bank, s.spin, s.ham); this.release(h, from, { f }, o); this.emit('throw', { p: h.id, t: h.team, k: o.k, d, to: o.to, perfect: !!o.perfect, huck }); h.act = 'follow'; h.at = 0; h.ad = .32;
  }
  gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  release(p, from, s, o, kind) {
    const f = s.f || launch(from, s.az, s.sp, s.elev, s.bank, s.spin, s.ham); Object.assign(this.disc, f, { mode: 'air' }); this.thrower = p; this.intended = o && o.to >= 0 ? this.slots[o.to] : null; this.throwFrom = { x: from.x, z: from.z }; this.airT = 0; this.thrTeam = p.team; this.holder = null; this.exMark = this.marker; this.marker = null; this.phase = kind === 'pull' ? 'pulled' : 'air'; this.t = 0; this.tipped = 0; this.lastD = null; this.thrK = o?.k || 'bh'; this.predict(); for (const q of this.ps) { q.chase = null; q.tryT = 0; q.jumped = 0; q.missed = 0; } p.slotKeep = 0; p.look = null;
    if (kind !== 'pull') for (let t = 0; t < 2; t++) if (this.o.humans[t] && !this.o.lock[t]) { if (t === p.team) { const L = this.land; this.ctrl[t] = this.intended || this.side(t).filter((q) => q !== p).sort((a, b) => this.tt(a, L.x, L.z) - this.tt(b, L.x, L.z))[0]; } else { const L = this.land; if (!this.o.noAuto?.[t]) this.ctrl[t] = this.side(t).sort((a, b) => this.tt(a, L.x, L.z) - this.tt(b, L.x, L.z))[0]; } }
  }
  predict() { const f = { ...this.disc }, P = []; for (let k = 0; k < 330; k++) { if (k % 2 === 0) P.push(f.x, f.y, f.z); stepDisc(f, 1 / 60, ...this.o.wind); if (f.y < .05) { P.push(f.x, .05, f.z); break; } } this.path = P; this.pathT = this.airT; let c = P.length - 3; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < 1 && i > 3 && P[i + 1] < P[i - 2]) { c = i; break; } this.land = { x: P[c], z: P[c + 2], t: c / 3 / 30 }; }

  // ------------------------------------------------------------ disc in the air
  ph_air(dt) {
    const D = this.disc; this.airT += dt; stepDisc(D, dt, ...this.o.wind); const L = this.land; this.runOffense(dt, L); this.runDefense(dt, L);
    this.chT = (this.chT || 0) - dt; if (this.chT <= 0) { this.chT = .066; this.assignChase(); } for (const p of this.ps) if (p.chase) this.chaseStep(p, dt); this.humans(); this.contact(); if (this.phase !== 'air') return;
    if (D.y <= .06) { D.y = .05; const x = D.x, z = D.z; this.thrown('ground'); this.loose(x, z); } else if (abs(D.x) > FW + 14 || abs(D.z) > FL + 14) { this.thrown('ob'); this.loose(D.x, D.z); }
  }
  /** Which path sample can p reach first? Returns {x,z,y,t,slack,lay} */
  intercept(p, react) {
    const P = this.path, off = this.airT - this.pathT, i0 = max(0, Math.round(off * 30)); const hj = (.52 + (p.r.jmp - 60) * .0135); let best = null, bs = -1e9; const n = P.length / 3; const step = n - i0 > 60 ? 3 : 2; const team = p.team === this.off;
    for (let i = i0 + 1; i < n; i += step) { const y = P[i * 3 + 1], t = i / 30 - off; if (y > p.reach + hj - .05) continue; const x = P[i * 3], z = P[i * 3 + 2]; if (abs(x) > FW + 2 || abs(z) > FL + 2) continue; const need = this.tt(p, x, z, react) - .14 + (p.act === 'getup' ? p.ad - p.at : p.act === 'layout' ? 1.2 : 0); const sl = t - need; const jumpy = y > p.reach - .25 ? .10 : 0, low = y < .5 ? .15 : 0; const oob = team && (abs(x) > FW - .3 || abs(z) > FL - .3) ? .8 : 0; const s = min(sl, .12) * 6 - t * .55 - jumpy - low - oob; if (s > bs) { bs = s; best = { x, y, z, t, sl }; } } return best;
  }
  assignChase() {
    const L = this.land, D = this.disc; const rxH = (t) => (this.o.humans[t] ? 0 : (this.o.humans[1 - t] ? this.D.react + (this.o.help || 0) : 0)); for (let t = 0; t < 2; t++) { const offn = t === this.off; const list = []; for (const p of this.side(t)) { p.chase = null; if (p === this.thrower && this.airT < .8) continue; const react = offn ? max(0, .14 - this.airT) : max(0, .60 - (p.r.iq - 60) * .005 + rxH(t) - this.airT); const c = this.intercept(p, react); if (c) { c.p = p; list.push(c); } } list.sort((a, b) => b.sl - a.sl || a.t - b.t); let n = 0; const int = this.intended; if (offn) { const mine = int && list.find((c) => c.p === int); const o = [...list].sort((a, b) => (a.t + max(0, -a.sl) * 4) - (b.t + max(0, -b.sl) * 4)); if (mine) { mine.p.chase = mine; if (o[0] && o[0] !== mine && (mine.sl < -.35) && o[0].sl > mine.sl + .3) o[0].p.chase = o[0]; } else if (o[0]) o[0].p.chase = o[0]; } else { for (const c of [...list].sort((a, b) => (a.t + max(0, -a.sl) * 4) - (b.t + max(0, -b.sl) * 4))) { if (n >= 2) break; const own = c.p.man === int; if (c.sl > -.32 || own) { c.p.chase = c; n++; } } } }
  }
  chaseStep(p, dt) {
    const c = p.chase, D = this.disc; const human = this.ctrl[p.team] === p && this.o.humans[p.team]; p.cut = null; p.look = null; p.tx = c.x; p.tz = c.z; p.want = 1; const dist = hypot(p.x - c.x, p.z - c.z); p.thru = c.sl < .1 && dist > 1; if (dist < 1.5) p.look = atan2(D.x - p.x, D.z - p.z); if (human && p.manual > 0) return; if (p.y > 0 || p.act) return; const hd = hypot(D.x - p.x, D.z - p.z), vh = hypot(D.vx, D.vz);
    // go up
    if (D.y > p.reach - .35 && !p.jumped) { const h = .52 + (p.r.jmp - 60) * .0135, tap = sqrt(2 * h / G_) * .85; const fx = D.x + D.vx * tap, fz = D.z + D.vz * tap, fy = D.y + D.vy * tap; if (hypot(fx - p.x - p.vx * tap, fz - p.z - p.vz * tap) < .95 && fy < p.reach + h + .05 && fy > p.reach - .3) { p.jumped = 1; const skill = p.r.jmp * .5 + p.r.iq * .5; if (this.rnd() < .55 + skill * .0045) this.jump(p, .92 + this.rnd() * .1); } }
    // lay out
    if (!p.act && D.y < 1.75 && D.y > .12) { const tl = .26, fx = D.x + D.vx * tl, fz = D.z + D.vz * tl, fy = D.y + D.vy * tl; const dx = fx - p.x, dz = fz - p.z, dl = hypot(dx, dz); const runR = this.vmax(p) * tl * .8 + .8; if (dl > runR && c.sl < .02 && dl < 3.0 + (p.r.lay - 70) * .012 && fy < 1.45 && fy > .05 && (this.rnd() < .10 + p.r.lay * .0026)) this.layout(p, dx, dz); }
  }
  contact() {
    const D = this.disc; if (this.airT < .12) return; let hit = null, hs = -1e9;
    for (const p of this.ps) { if ((p === this.thrower && this.airT < .7) || (p === this.exMark && this.airT < .5)) continue; if (p.missed > 0) { p.missed -= 1 / 60; continue; } if (p.act === 'getup' || p.act === 'wind') continue; const dx = D.x - p.x, dz = D.z - p.z; let r, top, lowr = 0; const lay = p.act === 'layout'; if (lay) { const l = hypot(p.vx, p.vz) || 1, fx = p.vx / l, fz = p.vz / l; const al = dx * fx + dz * fz, la = abs(dx * fz - dz * fx); if (al < -.3 || al > 1.75 || la > .62) continue; r = max(la, abs(al - .9) * .4); top = 1.05 + p.y; if (p.slide) top = .5; } else { r = hypot(dx, dz); const of = p.team === this.off, hr = D.y > 1.9 ? (of ? .74 : .66) : of ? .98 : .68; if (r > hr) continue; top = p.reach + p.y; lowr = p.y > .1 ? .8 + p.y : 0; } if (D.y > top || D.y < lowr) continue; const s = (p.team === this.off ? .06 : 0) - r + (D.y > 1.9 ? (top - D.y) * .5 + (p.r.jmp - 75) * .004 : 0) + (p.r.cat - 75) * .002 + (p.manual > .2 ? .08 : 0) + (this.rnd() - .5) * .25; if (s > hs) { hs = s; hit = p; } }
    if (hit) this.touch(hit);
  }
  touch(p) {
    const D = this.disc, off = p.team === this.off, v = hypot(D.vx, D.vy, D.vz), lay = p.act === 'layout', high = D.y > 2.0; let cont = 0; for (const q of this.ps) if (q.team !== p.team && hypot(q.x - p.x, q.z - p.z) < 1.35 && (high ? q.y > .1 || D.y < q.reach : 1)) cont++;
    if (off) { let pr = .9895 + (p.r.cat - 78) * .0005 - max(0, v - 17) * .006 - (lay ? .13 - (p.r.lay - 70) * .003 : 0) - (high ? .03 : 0) - cont * (.115 - (p.r.cat - 70) * .0013) - this.tipped * .15; if (p.manual > .2 && (p.act === 'jump' || lay)) pr += .06; if (this.rnd() < pr) return this.caught(p, lay, high, cont); if (cont && this.rnd() < .6) { const q = this.ps.filter((q) => q.team !== p.team).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))[0]; this.lastD = q; this.emit('block', { p: q.id, t: q.team, on: p.id, sky: high }); return this.tip(.35, true); } p.missed = .5; this.lastDrop = p; this.emit('drop', { p: p.id, t: p.team }); return this.tip(.3); }
    // defender gets there first
    let pr = .80 + (p.r.dfn - 75) * .004 - max(0, v - 18) * .008 - (lay ? .08 : 0) - (this.o.humans[1 - p.team] && !this.o.humans[p.team] ? (this.o.help || 0) * .75 : 0); if (this.o.humans[p.team] && this.ctrl[p.team] === p) pr += .06; if (this.rnd() > pr) { p.missed = .35; if (this.rnd() < .35) { this.lastD = p; this.tip(.75); this.emit('tipped', { p: p.id, t: p.team }); } return; }
    this.lastD = p; if (!lay && !high && this.rnd() < .28 + (p.r.cat - 70) * .008 + (cont ? -.15 : .1)) return this.picked(p); this.emit('block', { p: p.id, t: p.team, lay, sky: high, on: this.intended?.id }); this.tip(.25, true);
  }
  tip(k, dead) { const D = this.disc; D.vx = D.vx * k + (this.rnd() - .5) * 5; D.vz = D.vz * k + (this.rnd() - .5) * 5; D.vy = dead ? -2 - this.rnd() * 3 : 2.5 + this.rnd() * 2.5; this.tipped++; D.bk += (this.rnd() - .5) * 2; D.np += (this.rnd() - .5); D.ham = 0; for (const q of this.ps) if (dead || hypot(q.x - D.x, q.z - D.z) < 1.2) q.missed = max(q.missed, dead ? 2.5 : .3); this.predict(); }
  thrown(why) { // incompletion bookkeeping
    const s = this.st(this.thrower); if (this.lastD) { this.st(this.lastD).B++; this.tstat[this.lastD.team].blk++; s.T++; this.addFlow(this.lastD.team, 26); } else if (this.lastDrop) { this.st(this.lastDrop).D++; } else { s.T++; this.emit('incomplete', { why, t: this.thrTeam, p: this.thrower.id }); } this.lastDrop = null; this.flow[this.thrTeam] = max(0, this.flow[this.thrTeam] - 25);
  }
  landSpot(p) { const t = p.y > 0 ? (p.vy + sqrt(max(0, p.vy * p.vy + 2 * G_ * p.y))) / G_ : 0; const k = p.act === 'layout' ? .35 : .85; return { x: p.x + p.vx * t * k, z: p.z + p.vz * t * k }; }
  caught(p, lay, high, cont) {
    const L = this.landSpot(p); const s = this.st(p), T = this.thrower, ts = this.st(T), d = this.dir[p.team];
    if (abs(L.x) > FW || abs(L.z) > FL) { this.emit('ob', { p: p.id, t: p.team }); ts.T++; this.flow[p.team] = max(0, this.flow[p.team] - 20); this.lastDrop = null; this.disc.mode = 'ground'; return this.turnover(clamp(this.disc.x, -FW + .3, FW - .3), clamp(p.z, -FL, FL), 'Out of bounds'); }
    const yds = d * (p.z - this.throwFrom.z), dist = hypot(p.x - this.throwFrom.x, p.z - this.throwFrom.z); ts.C++; ts.YT += yds; s.YR += yds; this.tstat[p.team].comp++; if (dist > 40) { ts.Hk++; this.tstat[p.team].hk++; } this.hist.push(T); this.addFlow(p.team, 5 + (dist > 25 ? 8 : 0) + (lay || (high && cont) ? 10 : 0)); this.lastDrop = null; this.lastD = null;
    p.look = null; p.cut = null; p.clear = 0; const goal = d * L.z > GL; this.emit('catch', { p: p.id, t: p.team, lay, high, cont, yds, dist, goal }); if (!lay && p.y <= 0) this.startAct(p, 'catch', .26, { chi: D_y(this.disc.y) }); if (goal) return this.goal(p, T);
    if (this.clock <= 0 && this.running) return this.endPeriod(); if (T.slot != null) { T.clear = .4; T.cx = T.x + (T.x > 0 ? -1 : 1) * 3; if (T.hnd === false && p.hnd) { /* roles persist */ } } this.gain(p, true); if (lay) { this.nextEval = 1.2; }
  }
  picked(p) { this.st(p).B++; this.tstat[p.team].blk++; this.st(this.thrower).T++; this.addFlow(p.team, 34); this.emit('intercept', { p: p.id, t: p.team }); this.lastD = null; this.lastDrop = null; const d = this.dir[p.team]; this.flip(p.team); this.tstat[1 - p.team].to++; if (abs(p.x) > FW || abs(p.z) > FL) return this.dead(clamp(p.x, -FW + .5, FW - .5), clamp(p.z, -GL, GL), p); if (d * p.z > GL) { this.emit('callahan', { p: p.id, t: p.team }); return this.goal(p, null); } this.gain(p, true); this.nextEval = .9; }
  goal(p, T) {
    const t = p.team; this.score[t]++; this.st(p).G++; const H = this.hist, A2 = H.length > 1 ? H[H.length - 2] : null; if (T) { this.st(T).A++; if (A2 && A2 !== p && A2.team === t) this.st(A2).HA++; } for (const q of this.ps) this.st(q).PM += q.team === t ? 1 : -1; if (t === this.pointO) this.tstat[t].holds++; else this.tstat[t].brk++; this.addFlow(t, 14); this.holder = p; this.disc.mode = 'held'; this.phase = 'goal'; this.t = 0; this.running = false; this.scorer = p; p.look = null; this.log.push({ q: this.q, c: this.clock, t, g: p.id, a: T?.id || null }); this.saveE(); this.nextO = 1 - t; this.emit('goal', { p: p.id, t, a: T?.id || null, ha: A2 && A2 !== p ? A2.id : null, brk: t !== this.pointO, call: !T, score: [...this.score] });
    if (this.sudden) { this.over = true; this.emit('final', {}); }
  }
  saveE() { for (const q of this.ps) this.energy[q.team + q.id] = clamp(q.e - .02, .2, 1); }
  addFlow(t, n) { this.flow[t] = min(100, this.flow[t] + n); this.flow[1 - t] = max(0, this.flow[1 - t] - n * .45); }
  ph_goal() { const s = this.scorer; for (const p of this.ps) { p.look = null; p.thru = false; p.cut = null; if (p.team === s.team && p !== s) { const a = p.k * .9; p.tx = s.x + cos(a) * 2; p.tz = s.z + sin(a) * 2; p.want = .8; } else { p.tx = p.x; p.tz = p.z; p.want = 0; } } if (this.clock <= 0 && this.t > .1 && !this.over) { this.phase = 'between'; this.endPeriod(); } }
  loose(x, z) { this.turnover(x, z, 'Turnover'); }
  flip(t) { this.off = t; this.tstat[t].poss++; this.hist = []; this.cutT = .3; for (const p of this.ps) { p.cut = null; p.clear = 0; p.look = null; p.act = ['layout', 'getup', 'jump'].includes(p.act) ? p.act : null; } this.assignRoles(); const D = this.side(1 - t); for (const p of this.slots) p.def = null; for (const p of D) p.man = null; this.matchup(); }
  turnover(x, z, why) {
    const t = 1 - this.off; this.tstat[1 - t].to++; const d = this.dir[t]; this.emit('turnover', { t, why }); this.disc.x = x; this.disc.z = z; this.disc.y = .05; this.disc.mode = 'ground'; this.flip(t); x = clamp(x, -FW + .4, FW - .4); if (d * z < -GL && abs(z) > GL) z = d * -GL; if (d * z > GL) z = d * GL; z = clamp(z, -FL, FL); if (!this.side(t).length) { this.phase = 'between'; this.t = 0; this.holder = null; this.marker = null; this.path = null; this.land = null; return; } /* empty practice field */ const c = this.side(t).map((p) => [p, this.tt(p, x, z) + (p.act ? .8 : 0) - (p.hnd ? .5 : 0)]).sort((a, b) => a[1] - b[1])[0][0]; this.lastD = null; this.lastDrop = null; this.dead(x, z, c, .3);
  }
  endPeriod() {
    this.running = false; this.saveE?.(); for (let t = 0; t < 2; t++) this.qscore[t][this.q - 1] = this.score[t] - this.qscore[t].slice(0, this.q - 1).reduce((a, b) => a + (b || 0), 0); this.emit('period', { q: this.q }); this.phase = 'between'; this.t = 0; this.holder = null;
    if (this.q >= 4 && this.score[0] !== this.score[1]) { this.over = true; this.emit('final', {}); return; } this.q++; if (this.q === 5) { this.clock = this.o.ot; this.nextO = this.rnd() < .5 ? 0 : 1; this.emit('ot', {}); } else if (this.q > 5) { this.clock = 9999; this.sudden = true; this.nextO = this.rnd() < .5 ? 0 : 1; this.emit('ot', { sudden: 1 }); } else { this.clock = this.o.quarter; this.nextO = this.q % 2 ? this.firstO : 1 - this.firstO; } this.dir = [-this.dir[0], -this.dir[1]]; for (const k in this.energy) this.energy[k] = min(1, this.energy[k] + (this.q === 3 ? .5 : .3));
  }

  // ------------------------------------------------------------ CPU quarterbacking
  /** Chance (0..1) that a clean throw from h to r is completed, as things stand now. Used to colour receivers for the player. */
  passRead(h, r) {
    const d0 = hypot(r.x - h.x, r.z - h.z), loft = d0 > 30 ? .55 : .3, k = this.pickHand(h, r.x), a = this.aimAt(h, r, { k, loft }), L = hypot(a.x - h.x, a.z - h.z); if (r.act === 'getup' || r.act === 'layout' || L > 47 + (h.r.pow - 60) * .75) return .1;
    const slack = a.t - this.tt(r, a.x, a.z, .04), slow = this.o.humans[h.team] && !this.o.humans[1 - h.team] ? this.D.react + (this.o.help || 0) : 0; if (slack < -.5) return .15; let dm = 9;
    for (const q of this.side(1 - h.team)) { const rx = (q === this.marker ? .9 : q === r.def ? .10 : .30) + slow * .5; dm = min(dm, this.tt(q, a.x, a.z, rx) - a.t); if (q !== this.marker) for (const u of LANE) { if (L > 24 && u > .15 && u < .72) continue; dm = min(dm, this.tt(q, h.x + (a.x - h.x) * u, h.z + (a.z - h.z) * u, rx - .06) - a.t * u - .10); } }
    let p = 1 / (1 + exp(-(dm + .16) * 9.5)); p *= (1 - this.markFactor(h, a.x, a.z, k, 0) * .30) * (1 - max(0, L - 22) * .006); if (slack < 0) p *= 1 + slack * .9; return p;
  }
  aiThrow(h) {
    const d = this.dir[h.team], st = this.stall, D = { x: h.x, z: h.z }; let best = null, bv = -9; const lockT = this.o.lock[h.team]; const iq = h.r.iq; const wind = hypot(...this.o.wind); const ev = (z) => { const g = d * z; return g > GL ? 1 : clamp(.34 + (g + GL) / 80 * .46, .28, .88); }; const last = this.running && this.clock < 5.5 + (this.o.quarter > 400 ? 2 : 0) && this.clock > 0; const now = ev(h.z);
    for (const r of this.slots) { if (r === h) continue; const dist = hypot(r.x - h.x, r.z - h.z); if (dist < 2.2 || r.act === 'getup' || r.act === 'layout') continue; const opts = dist > 30 ? [['', .55]] : dist > 11 ? this.rnd() < .22 ? [['', .3], ['ham', .4]] : [['', .3]] : [['', .3]]; const isLock = lockT && r.id === lockT;
      for (const [hk, loft] of opts) { if (hk && (dist > 27 || this.rnd() < .5)) continue; const base = hk || this.pickHand(h, r.x); const a = this.aimAt(h, r, { k: base, loft }); const L = hypot(a.x - h.x, a.z - h.z); if (L > 47 + (h.r.pow - 60) * .75) continue; const recT = this.tt(r, a.x, a.z, .04); const slackR = a.t - recT; if (slackR < -.5) continue; let dm = 9, nearD = null;
        for (const q of this.side(1 - h.team)) { const rx = q === this.marker ? .9 : q === r.def ? .10 : .30; const s = this.tt(q, a.x, a.z, rx) - a.t; const m = s + (q.r.jmp - r.r.jmp) * -.003; if (m < dm) { dm = m; nearD = q; }
          if (!hk) for (const u of LANE) { if (L > 24 && u > .15 && u < .72) continue; const lx = h.x + (a.x - h.x) * u, lz = h.z + (a.z - h.z) * u; if (q === this.marker && u < .5) continue; const s2 = this.tt(q, lx, lz, rx - .06) - a.t * u - .10; if (s2 < dm) dm = s2; } }
        let bank = 0; if (nearD && !hk && L > 14) { const cr = (nearD.x - a.x) * (a.z - h.z) - (nearD.z - a.z) * (a.x - h.x); bank = Math.sign(cr) * -.22; } const mf = this.markFactor(h, a.x, a.z, base, bank); const rate = hk ? h.r.ovh - 6 : base === 'bh' ? h.r.bh : h.r.fh; let p = 1 / (1 + exp(-(dm + .16) * 9.5)); p = p * (1 - mf * .30) * (1 - max(0, L - 22) * .0052 * (1.5 - (rate - 60) / 60)) * (.955 + (rate - 75) * .0009) * (hk ? .93 : 1) * (1 - wind * .003 * L / 20); if (slackR < 0) p *= 1 + slackR * .9; p = clamp(p + this.gauss() * (100 - iq) * .0011, .02, .985);
        const g = ev(a.z); let v = p * g - (1 - p) * (.52 - (d * a.z + GL) / 80 * .30); if (last) v = p * (d * a.z > GL ? 1.4 : .02); if (isLock) v += this.callFor > 0 ? .22 : .05; const gain = d * (a.z - h.z); v += clamp(gain, -8, 20) * .0022; if (v > bv) { bv = v; best = { r, k: base, loft, bank, a, p }; } } }
    if (!best) { if (st > STALL - .7) { const r = this.slots.filter((q) => q !== h)[(this.rnd() * 6) | 0]; this.startThrow(h, { k: 'bh', tx: r.x, tz: r.z + d * 3, loft: .7, bank: 0, to: r.slot, q: 0 }); } return; }
    this.aiLook = atan2(best.a.x - h.x, best.a.z - h.z); const hold = now - .012 - max(0, st - 1.5) * .045 - (st > 5.2 ? .5 : 0) - this.heldT * .010; const gn = clamp(d * (best.a.z - h.z) - 18, 0, 40) / 40; const need = st > 5.6 ? 0 : (st > 4.6 ? .62 : st > 3.4 ? .82 : .935 - (h.r.iq - 75) * .0006) - gn * .17; if (last ? bv > .1 || this.clock < 1.2 : (bv > hold && best.p > need)) this.startThrow(h, { k: best.k, tx: best.a.x, tz: best.a.z, loft: best.loft, bank: best.bank, to: best.r.slot, q: 0, p: best.p }); else if (st > 2 && !h.act && this.rnd() < .06) this.fake(h, this.rnd() < .5 ? 'bh' : 'fh');
  }

  // ------------------------------------------------------------ helpers
  /** Run without rendering until the phase needs a human decision or the match ends. */
  auto(maxT = 1e9) { const t0 = this.time; const f = this.o.fast; this.o.fast = true; while (!this.over && this.time - t0 < maxT) { if (this.phase === 'pre' || this.phase === 'between' || (this.phase === 'goal' && this.t > .3)) { if (this.phase === 'goal' && this.clock <= 0) { this.phase = 'between'; this.endPeriod(); if (this.over) break; } this.startPoint(); } this.step(1 / 30); } this.o.fast = f; return this; }
}
const G_ = 10.72, LANE = [.2, .4, .6, .8]; const D_y = (y) => (y > 1.75 ? 2 : y < .8 ? 0 : 1);
