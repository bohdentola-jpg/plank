// Runs one match on screen: turns input into sim commands, reacts to events, handles
// the huddle between points, replays, online hosting/joining, and the final result.
import { Match, OSETS, DSETS, DIFF, STALL } from './sim.js';
import { frameOf } from './stage.js';
import { HUD, SETN, esc, GLY } from './hud.js';
import { input, BTN } from './input.js';
import { audio } from './audio.js';
import { line } from './commentary.js';
import { teamOvr, ovr } from './ratings.js';
import { settings } from './store.js';
import { htFt, lookOf } from './look.js';
const { hypot, min, max, abs, sin, cos, atan2, PI } = Math; const clamp = (v, a, b) => min(b, max(a, v));
const K = { DEF: ['fh', 'bh', 'flat', 'cup', 'poach'] };
export const SETD = { ho: 'Four cutters spread wide, three handlers back. Isolate and attack.', vert: 'Everyone in one line. Cuts come off the stack.', side: 'Clear a whole side for one-on-one cuts.', hex: 'No stack. Quick, short, always moving.', fh: 'Take away the backhand side.', bh: 'Take away the forehand side.', flat: 'Stop the deep look, give up both sides short.', cup: 'Surround the thrower and clog the lanes.', poach: 'Help over the top against hucks.' };

const CAMN = { field: 'Behind the disc', sky: 'High', broadcast: 'Sideline' };
export class Game {
  /** o: {teams:[home,away], me:0|1|null, lock, quarter, diff, time, weather, net, practice, onEnd, onQuit, title, ot} */
  constructor(stage, ui, o) {
    this.stage = stage; this.ui = ui; this.o = o; this.me = o.me; this.T = o.teams; this.net = o.net || null; this.client = this.net?.role === 'client';
    const wk = o.weather === 'windy' ? 7 : o.weather === 'rain' ? 3.5 : 1.6, wa = o.windA ?? Math.random() * 6.283; const wind = [sin(wa) * wk, cos(wa) * wk]; this.windV = wind;
    const humans = [o.me === 0, o.me === 1]; if (this.net) humans[0] = humans[1] = true;
    if (!this.client) this.m = new Match(o.teams, { quarter: o.quarter, diff: o.diff ?? 1, humans, wind, lock: [o.lock && o.me === 0 ? o.lock : null, o.lock && o.me === 1 ? o.lock : null], ot: min(90, o.quarter * .5), practice: o.practice, seed: o.seed });
    stage.venue({ team: o.home || o.teams[0], away: o.home === o.teams[1] ? o.teams[0] : o.teams[1], time: o.time || 'day', weather: o.weather || 'clear' }); stage.teams(o.teams); stage.cut = true; stage.camMode = settings.cam;
    this.hud = new (o.HUD || HUD)(document.getElementById('game'), stage, o.teams, o.me); this.hud.hide(true); this.mode = 'intro'; this.t = 0; this.buf = []; this.labels = null; this.charge = null; this.ham = false; this.paused = false; this.evq = []; this.slow = 1; this.msgT = 0; this.hist = { pts: 0 }; this.lineup = [];
    if (this.m) { this.pre = this.m.pickLine(0, true).map((i) => [0, i]).concat(this.m.pickLine(1, true).map((i) => [1, i])); } audio.bed(true); this.net?.bind?.(this);
  }
  name(t, id) { return this.stage.roster[t]?.[id]?.l || ''; }
  get f() { return this.fr; }
  dispose() { this.hud.dispose(); this.panel(null); this.pauseEl?.remove(); audio.bed(false); this.dead = true; this.net?.close?.(); }
  cmd(c) { if (this.client) this.net.cmd(c); else if (this.m && this.me != null) this.m.cmds[this.me].push(c); }

  // ------------------------------------------------------------ per frame
  frame(dt) {
    if (this.dead) return; this.t += dt; const m = this.m;
    if ((input.hit('Escape') || input.hit('KeyP') || input.bhit(BTN.START) || input.touch.hit?.has('pause')) && !this.ended) this.togglePause(); if (this.paused && !this.net) { this.ui.nav(dt); this.after(); return this.show(0); } if (this.paused) this.ui.nav(dt);
    if (this.mode === 'final') { this.ui.nav(dt); this.net?.tick?.(dt); this.fr.t += dt; this.show(dt); return this.after(); } if (this.mode === 'intro') return this.intro(dt); if (this.mode === 'replay') return this.replay(dt); if (this.mode === 'huddle' && !this.paused) { this.ui.nav(dt); this.hT -= dt; this.hTick(); if (this.hT <= 0) this.ready(); }
    if (this.client) { this.net.tick(dt); const f = this.net.frame(dt); if (!f) { this.after(); return this.stage.R.render(this.stage.scene, this.stage.cam); } this.fr = f; for (const e of this.net.events()) this.event(e, f); this.clientFlow(f); }
    else {
      let k = 1; const f0 = this.fr; if (!this.net && settings.slowmo && f0 && f0.phase === 'air' && this.me != null) { const p = f0.ps[f0.ctrl[this.me]]; if (p && (p.act === 'jump' || p.act === 'layout') && p.at < .5 && hypot(p.x - f0.disc.x, p.z - f0.disc.z) < 4.5) k = .42; } this.slow += (k - this.slow) * min(1, dt * 14); const sd = dt * this.slow * (this.speed || 1); this.sdt = sd;
      if (this.net) this.net.tick(dt); if (this.mode === 'play' || this.mode === 'goal' || this.mode === 'huddle' || this.net) { let left = min(sd, .1); while (left > 1e-5) { const s = min(left, 1 / 50); m.step(s); left -= s; } }
      const ev = m.drain(); this.fr = frameOf(m); if (this.net) this.net.push(this.fr, ev); for (const e of ev) this.event(e, this.fr); this.flow(dt);
    }
    if (this.mode === 'play' && !this.paused) this.controls(dt); else this.charge = null; this.show(dt); this.after();
  }
  after() { input.touch.hit?.clear(); }
  show(dt) {
    const f = this.fr; if (!f) return; const cine = this.cine; this.stage.draw(f, dt * (this.net ? 1 : this.slow), { me: this.me, lock: !!this.o.lock, vs: !!this.net, emotes: this.emote, cine: cine || null, cineK: this.cineK, close: !!cine });
    if (f.phase !== 'pre' && !this.paused) { this.buf.push(f); if (this.buf.length > 420) this.buf.shift(); }
    const p = this.me != null && f.ctrl[this.me] >= 0 ? f.ps[f.ctrl[this.me]] : f.holder >= 0 && this.me == null ? f.ps[f.holder] : null; const r = p && this.stage.roster[p.team][p.id]; const s = p && this.stat(p.team, p.id);
    if (this.client && f.phase === 'live' && f.off === this.me && f.holder >= 0) { const q = f.ps[f.holder].slot; if (q >= 0 && (!this.labels || this.labels[q] !== -1)) this.relabel(f, { caught: !!this.labels }); }
    this.hud.update(f, { labels: this.labels, charge: this.charge, name: (q) => this.name(q.team, q.id), lock: this.o.lock, quiet: !!cine || this.mode !== 'play', pull: this.pullM, info: r ? { n: r.n, name: `${r.f} ${r.l}`, line: `${r.r === 'H' ? 'Handler' : 'Cutter'}, ${ovr(r)} overall${s && (s.G || s.A || s.B) ? `. ${s.G}G ${s.A}A ${s.B}B` : ''}`, e: Math.round(p.e * 100) } : null, hint: this.hint(f), wind: this.windLabel(), windA: this.windV ? atan2(this.windV[0], this.windV[1]) * -1 + this.stage.yaw + 0 : null });
  }
  windLabel() { const w = this.windV; if (!w) return ''; const v = hypot(...w) * 2.05; return `${Math.round(v)} mph`; }
  stat(t, id) { return this.m ? this.m.stats[t + id] : this.net?.stats?.[t + id]; }

  // ------------------------------------------------------------ intro
  intro(dt) {
    const S = this.stage, u = this.t; if (!this.introEl) { this.introEl = document.createElement('div'); this.introEl.className = 'matchup'; const T = this.T, O = T.map(teamOvr); const rec = (t) => (t.w != null ? `${t.w}-${t.l}` : ''); this.introEl.innerHTML = T.map((t, i) => `<div class="mu" style="--c:${this.hud.$.bug[i].style.getPropertyValue('--c')};--i:${this.hud.$.bug[i].style.getPropertyValue('--i')}"><span>${esc(t.city)}</span><b>${esc(t.name)}</b><em>${O[i].all}</em><i>${rec(t)}</i></div>`).join('') + `<p>${esc(this.o.title || 'Exhibition')}<small>${input.device === 'touch' ? 'Tap' : 'Press any button'} to skip</small></p>`; document.getElementById('game').append(this.introEl); const f = { phase: 'pre', t: 0, score: [0, 0], q: 1, clock: this.o.quarter, stall: 0, flow: [0, 0], off: 0, dir: [1, -1], set: [{ o: 'ho', d: 'fh' }, { o: 'ho', d: 'fh' }], ps: [], disc: { x: 0, y: -5, z: 0, az: 0, np: 0, bk: 0, spin: 1, mode: 'ground' }, holder: -1, marker: -1, ctrl: [-1, -1], to: -1, pick: -1, thr: -1 }; const L = this.pre || (this.T.map((t, k) => (t.lines?.O || t.players.slice(0, 7).map((p) => p.i)).slice(0, 7).map((i) => [k, i])).flat()); f.ps = L.map(([t, id], k) => { const j = k % 7; return { team: t, id, x: t ? 3.4 : -3.4, z: (j - 3) * 1.5, y: 0, vx: 0, vz: 0, face: t ? PI / 2 : -PI / 2, act: null, at: 0, ad: 0, e: 1, slot: -1 }; }); this.introF = f; this.warmL = L; }
    this.stage.warm(this.warmL); const end = u > (this.o.introT || 9.5) || (u > .8 && (input.hit('Space') || input.hit('Enter') || input.bhit(0) || input.bhit(1) || input.mhit || this.tapped)); this.tapped = false;
    const c = (P, L) => { if (u < 4) { const a = u * .09 - .6; P.set(sin(a) * 58, 20 - u * 2.4, -cos(a) * 70); L.set(0, 3, 0); S.cfov = 46; } else { const k = (u - 4) / 5.5; const side = k < .5 ? -1 : 1, w = (k * 2) % 1; P.set(side * 7.4, 1.75, 5.2 - w * 9.2); L.set(side * 3.4, 1.35, 3.4 - w * 7.4); S.cfov = 36; } }; S.draw(this.introF, dt, { cine: c, close: u > 4, noDisc: true }); this.after();
    this.introEl.classList.toggle('low', u > 4); if (end && this.stage.warm(this.warmL)) { this.introEl.remove(); this.introEl = null; this.hud.hide(false); this.mode = 'play'; this.stage.cut = true; if (this.client) { this.net.ready?.(); return; } if (this.net) { this.huddle(true); } else if (this.me != null && !this.o.lock && !this.o.practice) this.huddle(true); else this.start(); }
  }

  // ------------------------------------------------------------ point flow
  start() { this.panel(null); this.mode = 'play'; this.cine = null; this.buf.length = 0; this.stage.cut = true; const m = this.m; if (!m) return; if (this.o.practice) return this.o.practice.start(this); m.startPoint(); this.fr = frameOf(m); this.wipe(); if (m.lockOut[this.me] && this.o.lock) this.bench(); }
  wipe() { const w = document.createElement('div'); w.className = 'wipe'; document.getElementById('game').append(w); setTimeout(() => w.remove(), 700); }
  flow(dt) {
    const m = this.m, f = this.fr; if (this.o.practice) return this.o.practice.tick(this, dt); if (this.mode === 'play' && f.phase === 'goal') { this.mode = 'goal'; this.gT = 0; }
    if (this.mode === 'goal') { this.gT += dt; this.goalCam(f); const skip = this.gT > .7 && (input.hit('Space') || input.hit('Enter') || input.bhit(0) || input.mhit || this.tapped); this.tapped = false; if (this.gT > 3.6 || skip) { this.cine = null; if (m.over) return this.finish(); if (settings.replays && !this.net && !skip && this.goalBuf?.length > 30) { this.mode = 'replay'; this.rI = 0; this.rA = (Math.random() * 3) | 0; this.hud.call('Replay', '', 'rep'); this.stage.cut = true; return; } this.next(); } return; }
    if (m.over && this.mode !== 'final') return this.finish(); if (this.mode === 'play' && f.phase === 'between') { this.pT = (this.pT || 0) + dt; if (this.pT > 1.6) { this.pT = 0; this.next(); } }
  }
  next() { const m = this.m; if (m.over) return this.finish(); if (m.phase === 'goal' && m.clock <= 0) { m.step(1 / 60); if (m.over) return this.finish(); } if (this.me == null || this.o.lock) { if (this.o.lock && m.phase === 'between') return this.huddle(); return this.start(); } this.huddle(); }
  goalCam(f) { const s = f.ps[f.scorer]; if (!s) return; const a0 = this.ga0 ??= s.face + .5; const t = this.gT; this.cine = (P, L, S) => { const a = a0 + t * .32, d = 5.6 + t * .35; const p = this.fr.ps[this.fr.scorer] || s; P.set(p.x + sin(a) * d, 1.35 + t * .25, p.z + cos(a) * d); L.set(p.x, 1.25, p.z); S.cfov = 42; }; this.cineK = 6; if (t < dtE) this.stage.cut = true; }
  replay(dt) { const B = this.goalBuf, end = B.length - 1; const near = this.rI > end - 55; this.rI += dt * 60 * (near ? .42 : .8); const skip = input.hit('Space') || input.hit('Enter') || input.bhit(0) || input.bhit(1) || input.mhit || this.tapped; this.tapped = false; const f = B[min(end, this.rI | 0)]; this.stage.draw(f, dt * (near ? .42 : .8), { me: this.me, replay: true, angle: this.rA, close: true }); this.after(); if (skip || this.rI >= end) { this.stage.cut = true; this.next(); } }
  emote = (p, i, f) => { if (f.phase !== 'goal') return null; const s = f.ps[f.scorer]; if (!s || hypot(p.vx, p.vz) > 1.4) return null; const t = f.t; if (i === f.scorer) return t < .55 ? null : t < 1.95 ? 'slam' : 'dance'; if (p.team === s.team) return t < .5 ? null : (i % 3 ? 'yes' : 'dance'); return t < .4 ? null : i % 2 ? 'no' : null; };

  // ------------------------------------------------------------ huddle (between points)
  huddle(first) {
    const m = this.m, me = this.me; this.mode = 'huddle'; this.cine = (P, L, S) => { const t = performance.now() / 1000 * .05; P.set(sin(t) * 40, 13, cos(t) * 46); L.set(0, 1, 0); S.cfov = 48; }; this.cineK = 1e3; this.hT = this.net ? 14 : 45; this.readyF = [!this.net || this.o.solo, !this.net]; this.hud.hide(false); if (this.net && !this.client) this.net.phase('huddle');
    const off = m ? m.nextO === me : this.net.nextO === me; this.hPanel(off, first);
  }
  hPanel(off, first) {
    const f = this.fr, me = this.me, sc = this.m ? this.m.score : f?.score || [0, 0], q = this.m ? this.m.q : f?.q || 1; const cur = this.m ? this.m.set[me] : f?.set[me] || { o: 'ho', d: 'fh' }; const st = this.m ? this.leaders() : []; this.hoff = off; this.hset = { ...cur }; this.hline = this.hline || 'A'; const list = off ? OSETS : DSETS, key = off ? 'o' : 'd';
    this.panel(`<div class="hud-p"><header><h2>${first ? 'Opening point' : q > 4 ? 'Overtime' : off ? 'You receive' : 'You pull'}</h2><p>${esc(this.T[0].name)} ${sc[0]}, ${esc(this.T[1].name)} ${sc[1]}</p></header>
<h3>${off ? 'Offense' : 'Defense'}</h3><div class="opts" data-g="set">${list.map((s) => `<button data-a="g:set:${s}" class="${cur[key] === s ? 'sel' : ''}"><b>${SETN[s]}</b><span>${SETD[s]}</span></button>`).join('')}</div>
<h3>Line</h3><div class="opts four">${[['A', off ? 'Starting O' : 'Starting D', 'Default'], ['O', 'O-line', 'Best throwers'], ['D', 'D-line', 'Best defenders'], ['F', 'Fresh legs', 'Most rested']].map(([k, n, d]) => `<button data-a="g:line:${k}" class="${this.hline === k ? 'sel' : ''}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
${st.length ? `<p class="ld">${st.map(esc).join('<br>')}</p>` : ''}<button class="go" data-a="g:go" data-focus>${this.net ? 'Ready' : off ? 'Receive the pull' : 'Line up'} <small></small></button></div>`);
  }
  hTick() { const s = this.pEl?.querySelector('.go small'); if (s) { const v = this.net ? `${Math.ceil(max(0, this.hT))}` : ''; if (s.textContent !== v) s.textContent = v; } if (this.net && !this.client && this.readyF[0] && this.readyF[1]) this.hT = 0; }
  leaders() { const S = Object.values(this.m.stats).filter((s) => s.G + s.A + s.B > 0); const best = (k) => [...S].sort((a, b) => b[k] - a[k])[0]; const r = []; for (const [k, n] of [['G', 'goal'], ['A', 'assist'], ['B', 'block']]) { const s = best(k); if (s && s[k]) r.push(`${this.name(s.t, s.i)} ${s[k]} ${n}${s[k] > 1 ? 's' : ''}`); } return r.length ? [r.join(', ')] : []; }
  action(a) { // from ui
    const [, k, v] = a.split(':'); if (k === 'set') { this.cmdNow({ t: 'set', [this.hoff ? 'o' : 'd']: v }); this.mark('set', v); } else if (k === 'line') { this.hline = v; this.cmdNow({ t: 'line', k: v }); this.mark('line', v); } else if (k === 'go') { if (this.net) { this.readyF[this.me] = true; const b = this.pEl?.querySelector('.go'); if (b) b.firstChild.textContent = 'Waiting for opponent '; if (this.client) this.net.cmd({ t: 'ready' }); } else this.ready(); }
    else if (k === 'resume') this.togglePause(); else if (k === 'quit') { const cb = this.o.onQuit; this.dispose(); cb?.(); } else if (k === 'simend') { this.togglePause(); this.simRest(); } else if (k === 'cam') { const C = ['field', 'sky', 'broadcast']; settings.cam = C[(C.indexOf(settings.cam) + 1) % 3]; settings.save(); this.stage.camMode = settings.cam; const b = this.pauseEl?.querySelector('[data-a="g:cam"]'); if (b) b.lastChild.textContent = CAMN[settings.cam]; } else if (k === 'done') { const cb = this.o.onEnd, r = this.result; this.dispose(); cb?.(r); }
  }
  cmdNow(c) { if (this.client) this.net.cmd(c); else this.m.command(this.me, c); }
  mark(g, v) { this.pEl?.querySelectorAll(`[data-a^="g:${g}:"]`).forEach((b) => b.classList.toggle('sel', b.dataset.a.endsWith(':' + v))); }
  ready() { if (this.client) { this.panel(null); this.mode = 'play'; this.cine = null; return; } if (this.net) this.net.phase('play'); this.start(); }
  panel(html) { this.pEl?.remove(); this.pEl = null; if (html) { this.pEl = document.createElement('div'); this.pEl.className = 'panel'; this.pEl.innerHTML = html; document.getElementById('game').append(this.pEl); this.ui.focusIn(this.pEl); } }
  togglePause() { this.paused = !this.paused; if (this.paused) { const e = this.pauseEl = document.createElement('div'); e.className = 'panel pause'; e.innerHTML = this.pauseHtml(); document.getElementById('game').append(e); this.ui.focusIn(e); } else { this.pauseEl?.remove(); this.pauseEl = null; if (this.pEl) this.ui.focusIn(this.pEl); } }
  pauseHtml() { return `<div class="hud-p"><header><h2>Paused</h2><p>${this.net ? 'The match keeps going online' : esc(this.o.title || '')}</p></header><div class="opts one"><button data-a="g:resume" data-focus><b>Resume</b></button><button data-a="g:cam"><b>Camera</b><span>${CAMN[settings.cam]}</span></button>${this.net || this.o.practice ? '' : '<button data-a="g:simend"><b>Sim to the end</b></button>'}<button data-a="g:quit"><b>${this.o.quitT || 'Quit match'}</b></button></div>${controlsTable()}</div>`; }
  /** RTG: your player is on the bench, so fast-forward the point */
  bench() { const m = this.m; const e = m.score.join(); let n = 0; m.o.fast = true; while (m.score.join() === e && !m.over && m.phase !== 'between' && n++ < 30 * 240) m.step(1 / 30); m.o.fast = false; const ev = m.drain(); const g = ev.find((x) => x.type === 'goal'); this.fr = frameOf(m); this.buf.length = 0; const msg = g ? `${this.name(g.t, g.a) || 'Callahan'}${g.a ? ' to ' + this.name(g.t, g.p) : ''}. ${this.T[0].ab} ${m.score[0]}, ${this.T[1].ab} ${m.score[1]}` : `End of the ${['first', 'second', 'third', 'fourth'][m.q - 2] || 'period'}`; this.hud.call('On the bench', msg, 'sm'); this.mode = 'wait'; this.cine = (P, L, S) => { P.set(24, 2.3, -26); L.set(33, 1.2, -14); S.cfov = 44; }; this.cineK = 1e3; setTimeout(() => { if (this.dead) return; this.cine = null; this.next(); }, 1500); }
  simRest() { const m = this.m; this.hud.call('Simulating', '', 'sm'); const h = m.o.humans, l = m.o.lock; m.o.humans = [false, false]; m.o.lock = [null, null]; m.ctrl = [null, null]; m.auto(); m.o.humans = h; m.o.lock = l; m.drain(); this.fr = frameOf(m); this.finish(); }

  finish() {
    if (this.ended) return; this.ended = true; this.mode = 'final'; this.goalBuf = null; const m = this.m, sc = this.m ? m.score : this.net.fin?.score || this.fr.score; if (!m) this.fr.score = [...sc]; const stats = m ? m.stats : this.net.stats || {}, ts = m ? m.tstat : this.net.tstat; const win = sc[0] > sc[1] ? 0 : 1; this.result = { score: [...sc], stats, tstat: ts, win, qscore: m ? m.qscore : null, me: this.me }; audio.play('horn'); audio.roar(1, 4); this.stage.stad.cheer(1); const f = this.fr; f.phase = 'goal'; f.scorer = f.ps.findIndex((p) => p.team === win); f.t = 3; f.holder = -1; f.disc.mode = 'ground'; f.ps.forEach((p) => { p.vx = p.vz = p.y = 0; p.act = null; }); this.fr = f; this.gT = 0; this.ga0 = null; const s = f.ps[f.scorer]; if (s) this.cine = (P, L, S) => { const a = performance.now() / 6000; P.set(s.x + sin(a) * 9, 2.4, s.z + cos(a) * 9); L.set(s.x, 1.2, s.z); S.cfov = 42; }; this.cineK = 1e3;
    if (this.net && !this.client) this.net.final(this.result); const mvp = Object.values(stats).filter((s) => s.t === win).sort((a, b) => sc2(b) - sc2(a))[0]; this.result.mvp = mvp;
    setTimeout(() => { if (this.dead) return; this.panel(this.finalHtml(win, sc, mvp, stats, ts)); }, 1200);
    this.stepFinal = true;
  }
  finalHtml(win, sc, mvp, stats, ts) { return `<div class="hud-p wide"><header><h2>${esc(this.T[win].name)} win, ${max(...sc)}-${min(...sc)}</h2><p>${mvp ? `Player of the match: ${esc(this.stage.roster[mvp.t][mvp.i]?.f)} ${esc(this.name(mvp.t, mvp.i))}, ${[[mvp.G, 'goal'], [mvp.A, 'assist'], [mvp.B, 'block']].filter((x) => x[0]).map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`).join(', ')}` : ''}</p></header>${boxScore(this.T, stats, ts)}<button class="go" data-a="g:done" data-focus>Continue <small></small></button></div>`; }

  // ------------------------------------------------------------ events
  event(e, f) {
    const me = this.me, mine = e.t === me, S = this.stage, H = this.hud, st = S.stad, home = e.t === 0; const t = line(e, (tt, id) => this.name(tt, id), this.T, f); if (t && this.mode !== 'wait') { H.say(t); audio.say(t); }
    switch (e.type) {
      case 'possess': this.relabel(f, e); if (mine && e.caught) input.rumble(.25, 60); break; case 'point': this.labels = null; this.pullM = null; this.ga0 = null; break;
      case 'whistle': audio.play('whistle', .8); break; case 'pull': audio.play('huck'); audio.roar(.35); this.pullM = null; break; case 'wind': break;
      case 'throw': audio.play(e.huck ? 'huck' : 'throw', min(1, e.d / 30)); if (e.huck) { audio.roar(.45, 2); st.cheer(.6); } if (e.perfect && mine) { H.call('Perfect', '', 'sm good'); audio.play('perfect'); } break;
      case 'catch': audio.play('catch'); if (e.lay && !e.goal) { H.call('Layout grab', this.name(e.t, e.p), mine ? 'good' : ''); audio.roar(.7); st.cheer(.8); S.shake = .5; } else if (e.high && e.cont && !e.goal) { H.call('Skied', this.name(e.t, e.p), mine ? 'good' : ''); audio.roar(.6); } else if (e.dist > 40 && !e.goal) { H.call(`${Math.round(e.dist)} yards`, `${this.name(e.t, e.p)} brings it in`, mine ? 'good' : ''); audio.roar(.55); } break;
      case 'goal': { const c = e.call ? 'Callahan' : e.brk ? 'Break' : 'Goal'; H.call(c, `${e.a ? this.name(e.t, e.a) + ' to ' : ''}${this.name(e.t, e.p)}`, 'big' + (mine ? ' good' : '')); audio.play('whistle', 1); audio.roar(home ? 1 : .5, 3.5); st.cheer(home ? 1.15 : .5); input.rumble(.7, 300); const B = this.buf; let k = B.length - 1; while (k > 0 && B[k].phase !== 'live') k--; this.goalBuf = B.slice(max(0, k - 40)); this.gT = 0; this.ga0 = null; break; }
      case 'block': audio.play('block'); audio.roar(home ? .8 : .4); st.cheer(home ? .9 : .4); H.call(e.lay ? 'Layout block' : 'Block', this.name(e.t, e.p), mine ? 'good' : 'bad'); S.shake = .7; input.rumble(.6, 160); break; case 'intercept': audio.play('catch'); audio.roar(.8); H.call('Interception', this.name(e.t, e.p), mine ? 'good' : 'bad'); break; case 'handblock': audio.play('block'); audio.roar(.9); H.call('Hand block', this.name(e.t, e.p), mine ? 'good' : 'bad'); S.shake = .6; input.rumble(.7, 200); break;
      case 'drop': audio.play('drop'); audio.ooh(); H.call('Drop', this.name(e.t, e.p), mine ? 'bad' : 'good'); break; case 'incomplete': audio.play('ground'); audio.ooh(); H.call('Turnover', 'Incomplete', mine ? 'bad' : 'good'); break; case 'stall': audio.play('whistle', 1); H.call('Stalled out', this.name(e.t, e.p), mine ? 'bad' : 'good'); break; case 'ob': audio.play('whistle', .6); H.call(e.pull ? 'Pull out of bounds' : 'Out of bounds', e.pull ? 'Disc at the brick' : '', 'sm'); break;
      case 'penalty': audio.play('whistle', 1); H.call(e.why, '10 yards', mine ? 'bad' : 'good'); break; case 'bite': if (f.off === me) H.call('Bit on the fake', '', 'sm good'); break; case 'jump': audio.play('jump'); break; case 'layout': audio.play('ground'); break; case 'tipped': audio.play('block'); H.call('Tipped', '', 'sm'); break; case 'call': if (mine) H.call('Calling for it', '', 'sm'); break;
      case 'period': audio.play('horn'); H.call(e.q === 2 ? 'Halftime' : e.q >= 4 ? 'End of regulation' : `End of ${['', '1st', '2nd', '3rd'][e.q]}`, `${this.T[0].ab} ${f.score[0]}, ${this.T[1].ab} ${f.score[1]}`, 'big'); break; default:
    }
  }
  relabel(f, e) { // keep receiver buttons stable: only the catcher's button moves
    const h = f.holder; const hs = h >= 0 ? f.ps[h].slot : -1; if (f.off !== this.me) { this.labels = null; return; } let L = this.labels; if (!L || !e.caught || L[hs] == null) { L = Array(7).fill(-1); let k = 0; for (let s = 0; s < 7; s++) if (s !== hs && k < 6) L[s] = k++; } else { const free = L[hs]; for (let s = 0; s < 7; s++) if (s !== hs && L[s] === -1) L[s] = free; L[hs] = -1; } this.labels = L; this.charge = null;
  }

  // ------------------------------------------------------------ controls
  controls(dt) {
    const f = this.fr, me = this.me; if (me == null || !f.ps.length) return; const S = this.stage, T = input.touch, th = T.hit || new Set(); const mv = input.move(), w = S.stick(mv.x, mv.y); const c = f.ctrl[me], p = f.ps[c], holding = c >= 0 && c === f.holder && f.phase === 'live'; const I = { mx: w.x, mz: w.z, sprint: input.key('ShiftLeft') || input.key('ShiftRight') || input.btn(BTN.RT) || T.btn.has('run') || (T.on && hypot(T.x, T.y) > .92) || settings.autosprint, ax: null, az: null };
    if (input.hit('KeyC') && !holding || input.bhit(BTN.BACK)) { const C = ['field', 'sky', 'broadcast']; settings.cam = S.camMode = C[(C.indexOf(S.camMode) + 1) % 3]; settings.save(); S.cut = true; }
    if (f.phase === 'pull' && c >= 0 && c === f.holder) { this.pull(dt, mv); return this.sendIn({}); } this.pullM = null;
    if (holding) this.offense(dt, f, p, mv, w, I, th); else {
      this.charge = null; this.hud.press = this.hud.rel = null; const off = f.off === me; const mark = c === f.marker;
      if (input.hit('Space') || input.bhit(BTN.Y) || th.has('jump')) this.cmd({ t: 'jump', s: 0 }); if (input.hit('KeyF') || input.bhit(BTN.X) || th.has('lay')) this.cmd({ t: 'layout' }); if (input.hit('KeyG') || (input.bhit(BTN.B) && mark)) this.cmd({ t: 'jump', s: 0 });
      if (off && this.o.lock) { if (input.hit('KeyT') || input.bhit(BTN.A) || th.has('switch') || (input.mhit && f.phase === 'live')) this.cmd({ t: 'call' }); } else if (input.hit('Tab') || input.hit('KeyQ') || input.bhit(BTN.A) || th.has('switch')) this.cmd({ t: 'switch' });
      if (mark && f.holder >= 0 && abs(input.axes[2]) > .75 && !this.rsH) { this.rsH = 1; this.cmd({ t: 'jump', s: Math.sign(S.stick(Math.sign(input.axes[2]), 0).x) }); } if (abs(input.axes[2]) < .3) this.rsH = 0;
    }
    const sets = f.off === me ? OSETS : DSETS, key = f.off === me ? 'o' : 'd'; let ds = 0; if (input.hit('KeyX') || input.bhit(BTN.RIGHT)) ds = 1; if (input.hit('KeyZ') || input.bhit(BTN.LEFT)) ds = -1; if (ds && !this.o.lock) { const n = sets[(sets.indexOf(f.set[me][key]) + ds + sets.length) % sets.length]; this.cmd({ t: 'set', [key]: n }); this.hud.call(SETN[n], '', 'sm'); audio.play('nav'); }
    this.sendIn(I);
  }
  sendIn(I) { if (this.client) this.net.input(I); else this.m.input[this.me] = I; }
  offense(dt, f, p, mv, w, I, th) {
    const S = this.stage, H = this.hud, D = DIFF[this.o.diff ?? 1], r = S.roster[p.team][p.id]; const inv = (lb) => this.labels ? this.labels.indexOf(lb) : -1; if (input.hit('KeyR') || input.bhit(BTN.UP) || th.has('ham')) { this.ham = !this.ham; H.call(this.ham ? 'Hammer armed' : 'Hammer off', '', 'sm'); }
    const mouse = input.device === 'kb' && performance.now() - input.mouse.moved < 6000; const mg = mouse ? S.ground(input.mouse.x, input.mouse.y) : null; if (mg) { I.ax = mg.x; I.az = mg.z; } else if (hypot(mv.x, mv.y) > .3) { I.ax = p.x + w.x * 12; I.az = p.z + w.z * 12; }
    if (!p.act || p.act === 'catch') { let k = null; if (input.rhit || input.hit('KeyF') || input.hit('Space') || th.has('fake')) { this.fk = !this.fk; k = this.fk ? 'bh' : 'fh'; } if (!this.charge && abs(input.axes[2]) > .8 && !this.rsF) { this.rsF = 1; k = input.axes[2] < 0 ? 'bh' : 'fh'; } if (abs(input.axes[2]) < .3) this.rsF = 0; if (k && !this.charge) { this.cmd({ t: 'fake', k }); return; } }
    // start a throw
    let src = null, to = -1, free = null; if (!this.charge && p.act !== 'wind') {
      for (let i = 0; i < 6; i++) if (input.hit('Digit' + (i + 1)) || input.hit('Numpad' + (i + 1))) { to = inv(i); src = { k: 'Digit' + (i + 1), k2: 'Numpad' + (i + 1) }; } const PB = [BTN.A, BTN.B, BTN.X, BTN.Y, BTN.LB, BTN.RB]; PB.forEach((b, i) => { if (input.bhit(b)) { to = inv(i); src = { b }; } }); if (H.press != null) { to = inv(H.press); src = { h: H.press }; H.held = H.press; H.press = null; H.rel = H.rel === H.held ? H.rel : null; }
      if (input.mhit) { let bd = 74; for (const q of H.rpos) { const d = min(hypot(q.x - input.mouse.x, q.y - input.mouse.y), hypot(q.bx - input.mouse.x, q.by - input.mouse.y)); if (d < bd) { bd = d; to = q.slot; } } src = { m: 1 }; if (to < 0) free = S.ground(input.mouse.x, input.mouse.y); }
      if (src && (to >= 0 || free)) { const q = to >= 0 ? f.ps.find((z) => z.slot === to) : null; const d = q ? hypot(q.x - p.x, q.z - p.z) : hypot(free.x - p.x, free.z - p.z); const rate = max(r.a[4], r.a[5]); const mk = f.ps[f.marker]; const near = mk ? clamp(1 - (hypot(mk.x - p.x, mk.z - p.z) - 1.2) / 2, 0, 1) : 0; const w0 = (.062 + (rate - 70) * .0011 - near * .008 + (f.flow[this.me] > 85 ? .02 : 0)) * D.win; this.charge = { to, free, t: 0, src, d, center: .46 + min(.3, d * .0062), w: max(.028, w0), curve: 0 }; audio.play('tick'); }
    }
    const c = this.charge; if (!c) return; c.t += dt; const s = c.src; const cv = (input.key('KeyE') ? 1 : 0) - (input.key('KeyQ') ? 1 : 0); c.curve = cv || (abs(input.axes[2]) > .25 ? input.axes[2] : 0); if (c.free && mg) c.free = mg; const rel = s.k ? input.up.has(s.k) || input.up.has(s.k2) || (!input.key(s.k) && !input.key(s.k2)) : s.b != null ? !input.btn(s.b) : s.m ? input.mup || !input.mdown : s.h != null ? H.rel === s.h : false;
    if (rel || c.t > 1.1) { H.rel = null; H.held = null; const off = c.t - c.center, perfect = abs(off) < c.w; const q = clamp(off / .30, -1, 1); let loft = c.d > 30 ? .55 : .3; if (input.key('KeyV') || input.btn(BTN.RT)) loft = .1; if (input.key('KeyC') || input.btn(BTN.LT)) loft = min(.95, loft + .4); const lead = c.to >= 0 ? w : { x: 0, z: 0 }; const cm = { t: 'throw', to: c.to, lx: lead.x, lz: lead.z, loft, curve: c.curve, q, perfect }; if (c.free) { cm.x = c.free.x; cm.z = c.free.z; } if (this.ham) { cm.k = 'ham'; cm.loft = .4; this.ham = false; } this.cmd(cm); this.last = { q, perfect }; this.charge = null; if (!perfect) H.call(q < 0 ? (q < -.5 ? 'Very early' : 'Early') : q > .5 ? 'Very late' : 'Late', '', 'sm'); }
  }
  pull(dt, mv) {
    let P = this.pullM; const hit = input.hit('Space') || input.hit('Enter') || input.bhit(BTN.A) || input.mhit || this.tapped || input.touch.hit?.has('jump'); this.tapped = false; if (!P) P = this.pullM = { st: 0, p: 0, n: 0, msg: '', aim: 0, idle: 0 }; P.aim = clamp(P.aim + mv.x * dt * 1.2, -1, 1); P.idle += dt; const act = input.device === 'touch' ? 'Tap' : input.device === 'pad' ? 'Press A' : 'Press Space'; const ai = abs(P.aim) > .08 ? ` Aim ${P.aim < 0 ? 'left' : 'right'}.` : '';
    if (P.st === 0) { P.msg = `${act} to start the pull.` + ai; P.n = 0; if (hit) { P.st = 1; P.v = 0; } else if (this.net && P.idle > 8) { this.cmd({ t: 'pull', pw: .75, acc: 0 }); P.st = 3; } } else if (P.st === 1) { P.v += dt * 1.05; P.n = P.v <= 1 ? P.v : 2 - P.v; P.msg = `${act} for power.` + ai; if (hit) { P.p = P.n; P.st = 2; P.v = P.n; } else if (P.v >= 1.7) { P.p = .3; P.st = 2; P.v = .3; } } else if (P.st === 2) { P.v -= dt * 1.35; P.n = P.v; P.msg = `${act} on the mark.`; if (hit || P.v < -.16) { const acc = clamp(P.v / .16, -1, 1) * -1; const sd = Math.sign(this.stage.stick(1, 0).x); this.cmd({ t: 'pull', pw: P.p, acc: abs(acc) < .22 ? 0 : acc * sd, aim: P.aim * sd, bank: 0 }); P.st = 3; P.msg = abs(acc) < .22 ? 'Pure.' : 'Pulled it a bit.'; if (abs(acc) < .22) audio.play('perfect'); } } else P.n = max(-.16, P.n);
  }
  hint(f) {
    if (!settings.hints || this.me == null || this.mode !== 'play') return ''; if ((this.hist.n = (this.hist.n || 0)) > 1e9) return ''; const d = input.device, me = this.me; if (f.pullM) return ''; const mk = f.ctrl[me] === f.marker && f.marker >= 0; const L = (a, b, c) => (d === 'pad' ? b : d === 'touch' ? c : a);
    if (f.phase === 'pull') return f.off === me ? 'Pull coming' : ''; if (f.off === me && f.phase === 'live' && f.ctrl[me] === f.holder) return L('Hold 1-6 or click a receiver, release in the green. Space to fake, V bullet, C float, Q/E curve, R hammer', 'Hold a receiver button, release in the green. RS fake or curve, RT bullet, LT float, D-pad up hammer', 'Hold a receiver, release in the green'); if (f.off === me && this.o.lock && f.phase === 'live') return L('WASD to cut, Shift to sprint, T to call for it', 'Left stick to cut, RT to sprint, A to call for it', 'Move to cut, Switch to call for it');
    if (f.phase === 'air') return L('WASD move, Space jump, F lay out', 'Left stick move, Y jump, X lay out', 'Jump or lay out for the disc'); if (f.off !== me && f.phase === 'live') return mk ? L('Space for a hand block as they throw', 'Flick RS or press B for a hand block', 'Jump for a hand block') : L('WASD move, Shift sprint, Tab switch, Z/X change defense', 'Left stick move, RT sprint, A switch, D-pad changes defense', 'Move, Sprint, Switch'); return '';
  }
  // ------------------------------------------------------------ online client flow, driven by host phase
  clientFlow(f) { const h = this.net.hostPhase; if (h === 'huddle' && this.mode !== 'huddle' && f.phase !== 'goal') this.huddle(); if (h === 'play' && this.mode === 'huddle') { this.panel(null); this.mode = 'play'; this.cine = null; this.stage.cut = true; this.wipe(); } if (f.phase === 'goal' && this.mode === 'play') { this.gT = 0; this.mode = 'goal'; } if (this.mode === 'goal') { this.gT += 1 / 60; this.goalCam(f); if (f.phase !== 'goal' || h === 'huddle') { this.cine = null; this.mode = 'play'; if (h === 'huddle') this.huddle(); } } if (this.net.fin && !this.ended) { this.net.stats = this.net.fin.stats; this.net.tstat = this.net.fin.tstat; this.finish(); } }
}
const dtE = 1 / 30; const sc2 = (s) => s.G * 1.0 + s.A * 1.0 + s.B * 1.5 + s.HA * .4 + (s.YT + s.YR) / 150 - s.T * .6 - s.D * .6;
export const mvpScore = sc2;
export function boxScore(T, stats, ts) {
  const pc = (a, b) => (b ? Math.round(a / b * 100) + '%' : '0%'); const rows = ts ? [['Completions', (t) => `${ts[t].comp}/${ts[t].att}`], ['Completion', (t) => pc(ts[t].comp, ts[t].att)], ['Hucks', (t) => `${ts[t].hk}/${ts[t].hka}`], ['Blocks', (t) => ts[t].blk], ['Turnovers', (t) => ts[t].to], ['Breaks', (t) => ts[t].brk]] : [];
  return `<div class="box"><table class="ts"><tr><th></th><th>${esc(T[0].ab)}</th><th>${esc(T[1].ab)}</th></tr>${rows.map(([n, f]) => `<tr><td>${n}</td><td>${f(0)}</td><td>${f(1)}</td></tr>`).join('')}</table>${[0, 1].map((t) => { const by = Object.fromEntries([...T[t].players, ...(T[t].reserves || [])].map((p) => [p.i, p])); const L = Object.values(stats).filter((s) => s.t === t && s.Pts > 0).sort((a, b) => sc2(b) - sc2(a)).slice(0, 7); return `<table><tr><th>${esc(T[t].name)}</th><th>G</th><th>A</th><th>B</th><th>T</th><th>Yds</th></tr>${L.map((s) => `<tr><td>${esc(by[s.i]?.l || '')}</td><td>${s.G}</td><td>${s.A}</td><td>${s.B}</td><td>${s.T + s.D}</td><td>${Math.round(s.YT + s.YR)}</td></tr>`).join('')}</table>`; }).join('')}</div>`;
}
export function controlsTable() {
  const R = [['Throw', 'Hold 1-6 or click a player', 'Hold A B X Y LB RB'], ['Bullet / float', 'V / C while releasing', 'RT / LT'], ['Curve', 'Q / E', 'Right stick'], ['Hammer', 'R, then throw', 'D-pad up, then throw'], ['Fake', 'Space or right-click', 'Right stick flick'], ['Move / sprint', 'WASD / Shift', 'Left stick / RT'], ['Jump / lay out', 'Space / F', 'Y / X'], ['Hand block', 'Space on the mark', 'B or right stick'], ['Switch player', 'Tab', 'A'], ['Call for disc (career)', 'T', 'A'], ['Change set', 'Z / X', 'D-pad left / right'], ['Camera', 'C on defense', 'Back']];
  return `<table class="ctl"><tr><th></th><th>Keyboard</th><th>Controller</th></tr>${R.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
}
