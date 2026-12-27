// Plays one match on screen: input -> simulation -> cameras, effects, sound, HUD, replays.
import * as T from './three.js';
import { V, clamp, lerp, damp, flatten, transport, smooth, perp } from './util.js';
import { Match } from './match.js';
import { buildStadium, STADIUMS } from './stadiums.js';
import { WorldView } from './worldview.js';
import { Puppets } from './puppets.js';
import { Fx } from './fx.js';
import { ChaseCam } from './camera.js';
import { Hud, icon } from './hud.js';
import { ABILITIES, gear } from './teams.js';
import { audio } from './audio.js';
import { readPlayer, releasePointer } from './input.js';

const REC = 30, KEEP = REC * 6;

export class MatchScreen {
  /** cfg: { stadium, teams, mode, humans:[{team,src}], diff, qLen, quarters, target, scenario, attract, net, level, title } */
  constructor(app, cfg) {
    this.app = app; this.cfg = cfg; this.gfx = app.gfx; this.done = false; this.time = 0; this.acc = 0; this.ts = 1; this.slow = 0; this.hitstop = 0;
    const st = this.st = buildStadium(cfg.stadium, { level: cfg.level });
    this.all = (cfg.humans || []).map((h) => ({ ...h, idx: 0, cmd: null })); this.humans = this.all.filter((h) => !h.remote); // everyone playing, and who is at this screen
    this.m = new Match({ ...cfg, stadium: st, humans: this.all, intro: cfg.attract ? 0.1 : cfg.intro ?? 7.5, tdTime: cfg.attract ? 4 : 8.5, seed: cfg.seed ?? (Math.random() * 1e9) | 0 });
    if (cfg.clock) this.m.clock = cfg.clock;
    this.view = new WorldView(this.gfx, st, { colors: cfg.mode === 'lts' ? ['#5a6cff', '#ff5a8a'] : [cfg.teams[0].uni.a, cfg.teams[1].uni.a === '#16181f' ? '#46ffd2' : cfg.teams[1].uni.a] });
    this.dark = !!st.look.dark;
    this.pup = new Puppets(this.view.scene, this.m.athletes.length, { rim: { neon: '#ff9ae0', void: '#c0b0ff', aurora: '#bfe8ff', sunset: '#ffc49a', desert: '#ffe0b0', blackhole: '#ff9a6a', space: '#bcd0ff', candy: '#e0f4ff', black: '#8fa8ff' }[st.look.sky], self: this.dark ? 0.24 : 0.03 });
    this.cast = this.m.athletes.map((a) => ({ data: a.data, uni: { ...cfg.teams[a.team].uni, boot: a.data.boot }, glow: a.data.boot }));
    this.pup.setCast(this.cast);
    this.fx = new Fx(this.view.scene, st.world);
    this.cams = (this.humans.length ? this.humans : [{}]).map(() => new ChaseCam());
    this.me = this.makeMarker();
    if (!cfg.attract) { this.hud = new Hud(app.hud, this.m, this.humans, cfg.teams); this.hud.hints = app.opts.hints; }
    this.rec = []; this.recT = 0; this.replay = null; this.introI = -1; this.bumpT = 0; this.shotT = 0;
    this.gfx.fx.fade = 1; audio.bed = cfg.attract ? 0 : st.look.stands || st.look.orbitStands || st.look.coreLight ? 0.13 : 0.03; audio.crowd(audio.bed);
    this.p2 = V(); this.gfx.r.compile?.(this.view.scene, this.cams[0].cam);
  }

  makeMarker() {
    return this.cams.map((_, i) => { const g = new T.Mesh(new T.RingGeometry(0.62, 0.8, 32), new T.MeshBasicMaterial({ color: new T.Color(i ? '#ff6fb0' : '#5af0ff').multiplyScalar(1.8), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); this.view.scene.add(g); g.visible = false; return g; });
  }

  /* ----------------------------------------------------------------- loop */
  frame(dt) {
    const m = this.m; this.time += dt;
    this.gfx.fx.fade = Math.max(0, this.gfx.fx.fade - dt * 1.6); this.gfx.fx.flash = Math.max(0, this.gfx.fx.flash - dt * 4);
    // --- commands
    let skip = false;
    if (!this.cfg.attract) for (let i = 0; i < this.humans.length; i++) {
      const h = this.humans[i], c = this.app.busy?.() ? { ...IDLE } : readPlayer(h.src || 'all'), cam = this.cams[i]; if (c.pause && !this.cfg.net) { this.app.pause?.(this); return this.render(0); } if (c.pause) this.app.pause?.(this);
      if ((c.any && (c.snap || c.ok || c.dive))) skip = true;
      cam.look(c.yaw * (this.app.opts.sens || 1), c.pit * (this.app.opts.sens || 1) * (this.app.opts.invert ? -1 : 1));
      const a = m.athletes[h.idx], w = V(), r = _v.crossVectors(cam.H, cam.U); w.copy(cam.H).multiplyScalar(-c.my).addScaledVector(r, c.mx);
      if (w.lengthSq() > 1e-4) { const l = Math.min(1, w.length()); transport(w, cam.U, a.up); flatten(w, a.up); if (w.lengthSq() > 1e-6) w.setLength(l); }
      const p = h.cmd || {}; // keep edges until a sim tick consumes them
      h.cmd = { wish: w, boost: c.boost, jumpHeld: c.jumpHeld, lob: c.lob, jump: c.jump || p.jump, dive: c.dive || p.dive, ability: c.ability || p.ability, sw: c.sw || p.sw, snap: c.snap || p.snap, throwTo: c.throwTo >= 0 ? c.throwTo : p.throwTo ?? -1, play: c.play >= 0 ? c.play : p.play ?? -1 };
      if (this.replay && c.any) skip = true;
    }
    if (this.cfg.net && !this.cfg.net.host) skip = false;
    if (skip && m.phase === 'intro' && m.phaseT > 0.6) { m.phaseT = 99; this.hud?.caption(); }
    if (skip && m.phase === 'td' && m.phaseT > 1.2) { m.phaseT = 99; this.endReplay(); }
    if (skip && m.phase === 'dead' && m.phaseT > 0.5) m.phaseT = 99;

    // --- time control: hit-stop and slow-motion catches
    this.hitstop = Math.max(0, this.hitstop - dt); this.slow = Math.max(0, this.slow - dt);
    const want = this.hitstop > 0 ? 0.05 : this.slow > 0 ? 0.3 : 1; this.ts = lerp(this.ts, want, damp(want < this.ts ? 30 : 7, dt)); if (this.cfg.net) this.ts = 1;
    const sd = dt * this.ts; this.acc = Math.min(this.acc + sd, 0.1);
    if (this.cfg.net) this.cfg.net.tick(this, dt);
    if (!this.cfg.net || this.cfg.net.host) while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60; m.step(1 / 60);
      for (const h of this.all) if (h.cmd) { h.cmd.jump = h.cmd.dive = h.cmd.ability = h.cmd.sw = h.cmd.snap = false; h.cmd.throwTo = -1; h.cmd.play = -1; }
      this.record();
    }
    const ev = m.drain(); this.cfg.net?.events?.(ev); this.events(ev);
    this.draw(dt, sd);
    if (m.phase === 'final' && m.phaseT > 2.6 && !this.done) { this.done = true; releasePointer(); this.cfg.onEnd?.(m); }
  }

  note(t) { this.hud?.banner(t, '', '', 2.4); }
  record() {
    const m = this.m; if (m.phase !== 'live') return; this.recT += 1 / 60; if (this.recT < 1 / REC) return; this.recT = 0;
    this.rec.push({ a: m.athletes.map((a) => ({ pos: a.pos.clone(), up: a.up.clone(), fwd: a.fwd.clone(), vel: a.vel.clone(), state: a.state, st: a.st, throwT: a.throwT, grounded: a.grounded, out: a.out, reach: a.reach, abT: a.abT, d: a.s.d, n: a.s.n.clone(), kn: a.knockImp })), b: m.ball.pos.clone(), bu: m.ball.up.clone(), h: m.ball.holder, bs: m.ball.state, bv: m.ball.vel.clone() });
    if (this.rec.length > KEEP) this.rec.shift();
  }
  startReplay() {
    if (this.rec.length < 40 || this.cfg.attract || this.app.opts.replays === false) return; const fr = this.rec.slice(-REC * 4.6 | 0);
    this.replay = { fr, t: 0, ath: this.m.athletes.map((a) => { const p = Object.create(Object.getPrototypeOf(a)); Object.assign(p, a); for (const k of ['pos', 'up', 'fwd', 'vel']) p[k] = a[k].clone(); p.s = { d: a.s.d, n: a.s.n.clone(), up: a.s.up.clone() }; return p; }), ang: Math.random() * 6.28 };
    this.gfx.fx.flash = 0.6; this.app.hud.classList.add('replay');
  }
  endReplay() { if (!this.replay) return; this.replay = null; this.app.hud.classList.remove('replay'); this.cams.forEach((c) => { c.init = false; }); }

  /* --------------------------------------------------------------- events */
  events(list) {
    const m = this.m, H = this.hud, F = this.fx, mine = (t) => this.humans.some((h) => h.team === t), solo = this.humans.length === 1;
    const near = (p) => this.cams.reduce((x, c) => Math.min(x, c.P.distanceTo(p)), 99), sfx = (n, k = 1) => { if (!this.cfg.attract) audio.play(n, k); };
    const hype = (v) => { this.view.excite = Math.max(this.view.excite, v); if (audio.bed > 0.05) audio.play('roar', v); };
    for (const e of list) switch (e.type) {
      case 'snap': sfx('snap'); break;
      case 'throw': sfx('throw'); F.ring(m.ball.pos, m.athletes[e.a.i].fwd, '#ffd84a', 2, 0.35); break;
      case 'catch': {
        const big = e.high || e.len > 38; sfx(big ? 'bigcatch' : 'catch'); F.burst(m.ball.pos, big ? 40 : 16, ['#ffd84a', '#ffffff', '#ff9a3a'], big ? 12 : 7, 0.3, 0.6); F.ring(m.ball.pos, e.a.up, '#ffd84a', big ? 5 : 2.6, 0.5);
        if (big) { hype(0.7); if (solo && mine(e.a.team) && e.a.i === this.humans[0].idx) { this.slow = 0.75; if (H) H.banner(e.high ? `${Math.round(e.alt * 3)} feet up` : `${Math.round(e.len)}-yard strike`, e.a.data.name, 'gold', 1.4); } }
        break;
      }
      case 'pick': sfx('bigcatch'); hype(0.9); H?.banner('Intercepted', e.a.data.name, mine(e.a.team) ? 'gold' : 'red'); if (solo && mine(e.a.team)) this.slow = 0.5; break;
      case 'swat': sfx('hit', 0.5); F.burst(m.ball.pos, 14, '#ffffff', 8, 0.25, 0.4); if (mine(e.a.team)) H?.banner('Swatted', '', '', 1); break;
      case 'drop': sfx('land'); break;
      case 'illegal': H?.banner('Laterals only', 'You can only throw backward past the line', 'red', 1.3); sfx('back'); break;
      case 'jump': if (near(e.a.pos) < 25) sfx('jump'); F.dust(_v.copy(e.a.pos).addScaledVector(e.a.up, -0.8), e.a.up, 5, this.dustCol()); break;
      case 'land': if (e.v > 6) { if (near(e.a.pos) < 25) sfx('land', clamp(e.v / 14)); F.dust(_v.copy(e.a.pos).addScaledVector(e.a.up, -0.8), e.a.up, 8, this.dustCol()); } break;
      case 'dive': if (near(e.a.pos) < 30) sfx('dive'); break;
      case 'hit': case 'tackle': {
        const f = e.force, p = e.a.pos, d = near(p); sfx('hit', clamp(1.3 - d / 60) * clamp(f)); F.burst(p, 14 + f * 16 | 0, ['#ffffff', '#ffe0a0', '#ff9a5a'], 6 + f * 7, 0.26, 0.45); F.ring(p, e.a.up, '#ffffff', 1.6 + f * 2.4, 0.35); F.dust(_v.copy(p).addScaledVector(e.a.up, -0.7), e.a.up, 12, this.dustCol());
        for (const c of this.cams) if (c.P.distanceTo(p) < 30) c.shake = Math.max(c.shake, clamp(f * 0.6)); if (d < 26 && f > 0.85) this.hitstop = 0.07;
        if (e.type === 'tackle' && f > 1.25) { hype(0.6); if (mine(e.by.team)) H?.banner('Big hit', e.by.data.name, 'gold', 1.2); } break;
      }
      case 'truck': H?.banner('Run over', '', '', 0.8); break;
      case 'smash': F.shatter(e.prim, e.vel); sfx('smash', 1); for (const c of this.cams) if (c.P.distanceTo(e.pos) < 40) c.shake = Math.max(c.shake, 0.6); break;
      case 'crack': sfx('crack'); if (e.broke) H?.banner('The ice is gone', '', '', 1); { const g = this.st.world.prims[0], c = this.cellPos(g, e.cell); F.burst(c, e.broke ? 30 : 8, ['#dff6ff', '#8fd8ff'], 7, 0.5, 0.7, { up: UP, e: 0, dr: 2 }); } break;
      case 'tilefall': { const g = this.st.world.prims.find((p) => p.type === 'grid'); F.tileDrop(this.cellPos(g, e.cell), '#8a6a78'); if (near(this.cellPos(g, e.cell)) < 34) sfx('land', 1); break; }
      case 'ability': { const c = ABILITIES[e.id].col; sfx({ burner: 'boost' }[e.id] || e.id); F.ring(e.a.pos, e.a.up, c, 4, 0.5); F.burst(e.a.pos, 26, [c, '#ffffff'], 9, 0.32, 0.5); break; }
      case 'rewind': for (let i = 0; i < 24; i++) F.puff(_v.copy(e.from).lerp(e.a.pos, i / 24), _x.set(0, 0, 0), '#7dff8a', 0.7, 0.7); break;
      case 'ghosted': H && mine(e.a.team) && H.banner('Right through', '', '', 0.8); break;
      case 'pad': sfx('pad'); F.ring(e.a.pos, e.a.up, '#2affc0', 5, 0.6); break;
      case 'loose': H?.banner(m.mode === 'downs' ? 'Fumble' : 'Loose ball', '', 'red', 1); break;
      case 'recover': if (near(e.a.pos) < 40) sfx('catch'); break;
      case 'clothesline': sfx('hit'); if (mine(e.a.team)) H?.banner('Clotheslined', 'Stay low when the gantries come through', 'red', 1.6); break;
      case 'void': sfx('void'); F.burst(e.a.pos, 30, ['#a8c8ff', '#ffffff'], 6, 0.5, 1); if (m.holder === e.a || this.humans.some((h) => h.idx === e.a.i)) H?.banner(this.st.look.water !== undefined ? 'Through the ice' : 'Lost in space', e.a.data.name, 'red', 1.5); break;
      case 'respawn': F.ring(e.a.pos, e.a.up, '#5af0ff', 3, 0.6); break;
      case 'firstdown': sfx('first'); hype(0.5); break;
      case 'turnover': H?.banner('Turnover on downs', '', mine(e.team) ? 'gold' : 'red'); break;
      case 'safety': H?.banner('Safety', 'Two points', mine(e.team) ? 'gold' : 'red'); hype(1); break;
      case 'quarter': H?.banner(e.ot ? 'Overtime' : e.q === 3 ? 'Second half' : ['', '', 'Second quarter', '', 'Fourth quarter'][e.q], e.ot ? 'Next score wins it' : '', '', 2); sfx('whistle', 1.4); break;
      case 'eliminated': H?.banner(mine(e.team) ? 'You are out' : `${m.teams[e.team].name} out`, e.left > 1 ? `${e.left} teams left` : '', mine(e.team) ? 'red' : 'gold', 2.2); sfx(mine(e.team) ? 'bad' : 'first'); hype(0.8); break;
      case 'beamed': F.burst(e.pos, 60, ['#ffffff', '#9ab8ff'], 5, 0.6, 1.2, { up: UP, lift: 4 }); F.ring(e.pos, UP, '#9ab8ff', 6, 0.8); break;
      case 'td': {
        const u = this.cfg.teams[e.team].uni; F.gUp = e.a.up.clone(); F.confetti(e.a.pos, e.a.up, [u.a, u.b, '#ffffff', '#ffd84a']); F.ring(e.a.pos, e.a.up, u.b, 14, 1); F.ring(e.a.pos, e.a.up, '#ffffff', 9, 0.7);
        hype(1); this.view.excite = 1; if (!this.cfg.attract) { const good = !this.humans.length || mine(e.team); sfx(good ? 'td' : 'bad'); H?.banner(m.mode === 'street' ? 'Score' : 'Touchdown', e.high ? e.a.data.name + ', from the air' : e.a.data.name, good ? 'gold huge' : 'red huge', 3); } this.gfx.fx.flash = 0.35; break;
      }
      case 'phase':
        if (e.phase === 'dead') { sfx('whistle', 0.8); const r = m.result; if (r && H && !H.ban.classList.contains('on')) H.banner(r.first ? 'First down' : r.text, r.first ? r.text : '', r.first ? 'gold' : '', 1.4); }
        if (e.phase !== 'intro' && this.introI !== 98) { this.introI = 98; H?.caption(); }
        if (e.phase === 'presnap') { this.endReplay(); this.rec.length = 0; this.cams.forEach((c, i) => { const h = this.humans[i]; if (h) { const a = m.athletes[h.idx]; c.cut(a.pos, a.up, this.st.field.dir(m.holder?.pos || a.pos, h.team === m.off || m.mode !== 'downs' ? h.team : m.off, V())); } }); }
        if (e.phase === 'final' && !this.cfg.attract) { const s = m.score, w = m.mode === 'lts' ? m.place[0] : s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; H?.banner(w < 0 ? 'Tied' : `${m.teams[w].name} win`, m.mode === 'lts' ? '' : `${Math.max(...s)} to ${Math.min(...s)}`, !this.humans.length || mine(w) ? 'gold huge' : 'red huge', 5); audio.play(!this.humans.length || mine(w) ? 'td' : 'bad'); hype(1); if (w >= 0) for (const a of m.athletes) if (a.team === w && !a.out) { a.celebrate = 0.01; F.confetti(a.pos, a.up, [m.teams[w].uni.a, m.teams[w].uni.b, '#fff']); } }
        break;
    }
  }
  dustCol() { return { frost: '#eaf8ff', marble: '#b8e8b0', lot: '#c8bcae', core: '#e09a70', overdrive: '#e8c8a0', blackout: '#46ffd2' }[this.st.id] || '#c8c0dc'; }
  cellPos(g, id) { return V(g.pos.x + (id % g.nx + 0.5) * g.cell - g.nx * g.cell / 2, g.pos.y + g.hh, g.pos.z + ((id / g.nx | 0) + 0.5) * g.cell - g.nz * g.cell / 2); }

  /* ----------------------------------------------------------------- draw */
  draw(dt, sd) {
    const m = this.m, w = this.st.world, t = this.time; let ath = m.athletes, ball = m.ball, bpos = m.ball.pos, holder = m.ball.holder, rp = this.replay;
    if (m.phase === 'td' && !rp && m.phaseT > 3.1 && !this.rpDone) { this.rpDone = true; this.startReplay(); rp = this.replay; } if (m.phase !== 'td') { this.rpDone = false; if (rp) { this.endReplay(); rp = null; } }
    if (rp) {
      const last = rp.fr.length - 1, k = rp.t / (last / REC); rp.t += dt * (k > 0.72 ? 0.45 : 0.85); const f = Math.min(rp.t * REC, last), i = f | 0, u = f - i, A = rp.fr[i], B = rp.fr[Math.min(i + 1, last)]; ath = rp.ath;
      ath.forEach((p, q) => { const a = A.a[q], b = B.a[q]; if (a.pos.distanceToSquared(b.pos) > 25) { p.pos.copy(b.pos); } else p.pos.lerpVectors(a.pos, b.pos, u); p.up.lerpVectors(a.up, b.up, u).normalize(); p.fwd.lerpVectors(a.fwd, b.fwd, u); flatten(p.fwd, p.up).normalize(); p.vel.lerpVectors(a.vel, b.vel, u); p.state = b.state; p.st = b.st; p.throwT = b.throwT; p.grounded = b.grounded; p.out = b.out; p.reach = b.reach; p.abT = b.abT; p.s.d = b.d; p.s.n.copy(b.n); p.knockImp = b.kn; p.celebrate = 0; p.blocking = 0; });
      this._rb ||= { up: V(), vel: V(), pos: V(), state: '' }; this._rb.up.copy(B.bu); this._rb.vel.copy(B.bv); this._rb.state = B.bs === 'pass' ? 'loose' : B.bs; this._rb.pos.lerpVectors(A.b, B.b, u); ball = this._rb; bpos = this._rb.pos; holder = B.h; if (rp.t * REC > last + 14) this.endReplay();
    }
    const live = m.phase === 'live' || rp, aimer = live && !rp && m.mode === 'downs' && holder >= 0 && ath[holder].team === m.off && !m.crossed && !m.passed ? holder : -1;
    const dd = rp ? dt * 0.7 : sd;
    this.pup.update(ath, dd, t, w, (a, i) => {
      const c = this.cast[i], u = c.uni, o = { carry: holder === a.i && !(m.phase === 'intro' && this.introI < 90), crest: u.crest, ready: m.phase === 'presnap' && !rp, block: a.blocking > 0, aim: aimer === a.i && a.grounded, look: holder !== a.i ? bpos : null, cel: -1 };
      if (a.i === undefined) o.carry = false; if (a.reach > 0.05 && holder < 0) { o.reach = a.reach; o.reachPos = bpos; }
      if (!rp && a.celebrate && (m.phase === 'td' || m.phase === 'final') && a.grounded) { o.cel = a.data.cel ?? (a.data.num + m.athletes.indexOf(a)) % 4; o.t = a.celebrate; }
      const ab = a.abT > 0 ? a.ability : ''; o.fx = ab === 'ghost' ? [0.5, 0.2, 1, 0] : ab === 'titan' ? [0, 0.1, 0, 1] : ab === 'burner' ? [0, 0.35, 0, 0.4] : a.immune > 0 && a.team !== undefined ? [0.3, 0, 0.4, 0] : null;
      return o;
    });
    // trails and flames
    ath.forEach((a, i) => {
      if (a.out) return; const burn = a.abT > 0 && a.ability === 'burner';
      if ((a.boosting || burn || a.state === 'fly') && a.vel.lengthSq() > 40) { const f = _v.copy(a.pos).addScaledVector(a.up, -0.55); if (burn) { for (let k = 0; k < 3; k++) this.fx.puff(_x.copy(f).addScaledVector(a.fwd, -0.3 - Math.random() * 0.5), _y.copy(a.vel).multiplyScalar(0.1).add(_z.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3)).addScaledVector(a.up, 1.5), ['#ff5a1a', '#ffb02a', '#ffe08a'][k], 1.2, 0.5); this.fx.trail('b' + i, f, a.up, '#ff6a1a', 0.7, 34, 1.4); } else this.fx.trail('b' + i, f, a.up, this.cast[i].uni.boot || this.cast[i].uni.b, 0.22, 18, 0.7); }
    });
    // ball
    let bp = _b; if (holder >= 0 && !ath[holder].out) { this.pup.hand(holder, 1, bp); bp.addScaledVector(ath[holder].up, 0.05).addScaledVector(ath[holder].fwd, 0.06); this.fx.ball.m.quaternion.setFromUnitVectors(FZ, ath[holder].fwd); } else bp.copy(bpos);
    ball.hide = bp.lengthSq() > 1e6 || (m.phase === 'intro' && this.introI >= 0 && this.introI < 90) || (m.phase === 'final' && !rp && holder < 0); this.fx.ball.update(ball, bp, w, dd, t, this.dark); if ((ball.state === 'pass' || rp && B_fast(ball)) && !ball.hide) { this.fx.trail('ball', bp, ball.up, '#ffb03a', 0.3, 38, 1.6); if (Math.random() < 0.6) this.fx.puff(bp, _x.set(0, 0, 0), '#ffc86a', 0.5, 0.45); }

    // cameras
    const views = this.cams.map((c, i) => { this.aimCam(c, i, dt, rp, ath, bp, holder); return c; });
    const f0 = this.humans[0] ? ath[this.humans[0].idx] : null;
    this.me.forEach((g, i) => { const h = this.humans[i]; if (!h || rp || m.phase === 'final' || m.phase === 'intro' || m.phase === 'td') { g.visible = false; return; } const a = ath[h.idx]; g.visible = !a.out && a.s.d < 12; g.position.copy(a.pos).addScaledVector(a.s.n, -a.s.d + 0.07); g.quaternion.setFromUnitVectors(FZ, a.s.n); g.rotation.z += 0; });
    this.fx.update(dd, views[0].P, this.gfx.H); this.view.update(sd, views[0].P, views[0].U, m);
    const g = this.gfx.fx; const bs = f0 && !rp && m.phase === 'live' && (f0.boosting || f0.abT > 0 && f0.ability === 'burner') ? 1 : 0; g.speed += ((bs * 0.8) - g.speed) * damp(6, dt); g.chroma = this.slow > 0 ? 0.5 : 0; g.sat = rp ? 0.82 : 1.05; g.vig = rp ? 0.55 : this.dark ? 0.45 : 0.3;
    if (this.hud) this.hud.update(views.map((v) => v.cam), this.gfx.w, this.gfx.h, dt);
    this.render(dt);
  }
  render(dt) {
    const v = this.cams.map((c) => ({ scene: this.view.scene, camera: c.cam, before: () => this.view.light(c.focus || c.L, c.U, c.cam) }));
    this.gfx.render(v, dt, this.time);
  }

  aimCam(c, i, dt, rp, ath, bp, holder) {
    const m = this.m, h = this.humans[i], w = this.st.world, f = this.st.field;
    if (rp) { // orbiting broadcast angle on the ball
      const a = holder >= 0 ? ath[holder] : null, up = a ? a.up : _u.copy(this._rb.up), s = rp.ang + rp.t * 0.35; perp(up, _x); _y.crossVectors(up, _x); _p.copy(bp).addScaledVector(_x, Math.cos(s) * 7.5).addScaledVector(_y, Math.sin(s) * 7.5).addScaledVector(up, 2.6); this.unclip(bp, _p, w); c.focus = bp.clone(); c.place(_p, _l.copy(bp), up, dt, rp.t < 0.05 ? 1 : damp(5, dt), 46); return;
    }
    if (this.cfg.attract) { // title screen: slow broadcast orbit on the play
      const a = holder >= 0 ? ath[holder] : null, up = a ? a.up : m.ball.up; perp(up, _x); const s = this.time * 0.13 + 0.6; f.dir(bp, 0, _x); flatten(_x, up); if (_x.lengthSq() < 0.05) perp(up, _x); _x.normalize(); _y.crossVectors(up, _x); const R = this.cfg.camR || 11; _p.copy(bp).addScaledVector(_x, Math.cos(s) * R).addScaledVector(_y, Math.sin(s) * R).addScaledVector(up, R * 0.27); this.unclip(bp, _p, w); c.focus = bp.clone(); _l.copy(bp).addScaledVector(_z.crossVectors(_v.copy(bp).sub(_p).normalize(), up), -(this.cfg.camShift ?? 0)); c.place(_p, _l, up, dt, this.time < 0.05 ? 1 : damp(1.6, dt), 52); return;
    }
    if (m.phase === 'intro') { // walk the starters
      const T0 = this.time - 0.2, who = m.mode === 'lts' ? [0, 1] : [0, 2, m.size, m.size + 2], per = 1.45, k = Math.floor(T0 / per);
      if (m.phaseT < 90 && k < who.length && k >= 0 && this.m.o.intro > 3) { const a = ath[who[k]], u = (T0 - k * per) / per, d = ABILITIES[a.ability]; if (this.introI !== k) { this.introI = k; audio.play('land', 1); this.hud.caption(a.data.name, `${icon(a.ability)} ${d.name} &nbsp; No. ${a.data.num}, ${m.teams[a.team].name}`, m.teams[a.team].uni); c.init = false; }
        _x.copy(a.fwd); _y.crossVectors(a.up, _x); _p.copy(a.pos).addScaledVector(_x, 3.3 - u * 0.5).addScaledVector(_y, (k % 2 ? -1 : 1) * (1.4 - u * 0.9)).addScaledVector(a.up, -0.25 + u * 0.35); _l.copy(a.pos).addScaledVector(a.up, 0.45); c.focus = a.pos.clone(); c.place(_p, _l, a.up, dt, 1, 42); return; }
      if (this.introI !== 99) { this.introI = 99; this.hud.caption(); this.hud.banner(this.st.info.name, this.cfg.title || this.st.info.home, 'gold', 1.8); c.init = false; }
      const b = f.at(50, 0, 0, V()), up = w.sample(b, w.newSample()).up, u = clamp(m.phaseT / 7.5); _x.copy(f.dir(b, 0, _v)); _y.crossVectors(up, _x); const in_ = this.st.look.indoor, R = in_ ? 14 : 46; _p.copy(b).addScaledVector(_x, -R * (1.1 - u * 0.4)).addScaledVector(_y, R * 0.4).addScaledVector(up, in_ ? 6 : 24 - u * 10); const W = WIDE[this.st.id]; if (W) { const q = u * 0.3; _p.set(W[0] * Math.cos(q) - W[2] * Math.sin(q), W[1], W[0] * Math.sin(q) + W[2] * Math.cos(q)); c.focus = b; c.place(_p, _l.set(W[3], W[4], W[5]), UP, dt, 1, 58); return; } this.unclip(b, _p, w); c.focus = b; c.place(_p, b, up, dt, 1, 60); return;
    }
    if ((m.phase === 'td' && m.scorer) || (m.phase === 'final')) {
      const a = m.phase === 'td' ? m.scorer : ath.find((q) => q.celebrate && !q.out) || ath[h.idx], s = m.phaseT * 0.5 + 0.4; perp(a.up, _x); _x.copy(a.fwd); _y.crossVectors(a.up, _x); _p.copy(a.pos).addScaledVector(_x, Math.cos(s) * 5.6).addScaledVector(_y, Math.sin(s) * 5.6).addScaledVector(a.up, 1.1); this.unclip(a.pos, _p, w); c.focus = a.pos.clone(); c.place(_p, _l.copy(a.pos).addScaledVector(a.up, 0.4), a.up, dt, damp(4, dt), 50); return;
    }
    const a = ath[h.idx], hold = holder === a.i, b = m.ball, o = { dist: 7.6, h: 2.7, turn: 2.2, ahead: 5, fov: 64 };
    c.focus = a.pos.clone().addScaledVector(c.H, 8);
    if (a.out) { o.dir = null; c.follow(_f.copy(a.safe), c.U, o, dt, null); return; }
    const d = f.dir(a.pos, a.team, _d);
    if (m.phase === 'presnap' || m.phase === 'dead') { o.dir = m.mode === 'downs' && m.off !== a.team ? f.dir(a.pos, m.off, _d).negate() : d; o.dist = 9.5; o.h = 3.8; o.ahead = 9; }
    else if (hold) {
      const qb = m.mode === 'downs' && !m.crossed && !m.passed; if (m.mode === 'lts') { o.dir = a.vel.lengthSq() > 9 ? _d.copy(a.vel).normalize() : null; o.turn = 1.4; }
      else { if (!qb && a.vel.lengthSq() > 20) d.multiplyScalar(0.8).addScaledVector(_x.copy(a.vel).normalize(), 0.7); o.dir = d; }
      if (qb) { o.dist = 9; o.h = 3.6; o.ahead = 10; o.turn = 4; } o.fov = a.boosting || a.abT > 0 && a.ability === 'burner' ? 80 : 66; o.dist += a.boosting ? 0.8 : 0;
    } else {
      const tgt = b.state === 'pass' ? b.end : b.pos, dist = tgt.distanceTo(a.pos); _d.copy(tgt).sub(a.pos); o.dir = dist > 5 ? _d : null; o.turn = b.state === 'pass' && b.to === a.i ? 3.4 : 2.6; o.fov = a.boosting ? 78 : 66; o.dist = 8.2; o.h = 3; o.look = bp; o.lookK = b.state === 'pass' ? 0.32 : clamp(1 - dist / 60, 0, 0.3); if (!Number.isFinite(dist) || dist > 300) { o.dir = null; o.look = null; }
    }
    if (!a.grounded) o.dist += 1.4;
    c.follow(a.pos, a.up, o, dt, w);
  }
  unclip(from, to, w) { _v.copy(to).sub(from); const L = _v.length(); _v.divideScalar(L); let t = 0.9; while (t < L) { const d = w.d(_z.copy(from).addScaledVector(_v, t)); if (d < 0.3) break; t += Math.max(0.3, d * 0.8); } if (t < L) to.copy(from).addScaledVector(_v, Math.max(1.4, t - 0.4)); }

  destroy() { this.hud?.destroy(); this.app.hud.classList.remove('replay'); this.view.dispose(); this.gfx.fx.speed = 0; this.gfx.fx.chroma = 0; this.gfx.fx.sat = 1; this.gfx.fx.vig = 0.3; audio.crowd(0); this.cfg.net?.close?.(); }
}
const WIDE = { zenith: [-104, 46, 88, 0, 6, 0], blackout: [-54, 7, 13, -14, 0, 0], core: [-24, -22, 14, 8, 4, -4] }; // establishing shots the default framing cannot get
const IDLE = { mx: 0, my: 0, yaw: 0, pit: 0, throwTo: -1, play: -1 };
const B_fast = (b) => b.vel.lengthSq() > 500 && b.state !== 'held';
const UP = V(0, 1, 0), FZ = V(0, 0, 1), _v = V(), _x = V(), _y = V(), _z = V(), _b = V(), _p = V(), _l = V(), _u = V(), _f = V(), _d = V();
