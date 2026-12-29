// The phone match. Same rules, AI and physics as Brooks 27, driven by one thumb.
import { Game, SETD } from '../game.js';
import { MobileHUD, buzz, esc } from './hud.js';
import { SETN } from '../hud.js';
import { OSETS, DSETS, DIFF } from '../sim.js';
import { solve, launch, stepDisc } from '../disc.js';
import { audio } from '../audio.js';
import { settings } from '../store.js';
const { hypot, abs, min, max, atan2, sign } = Math; const clamp = (v, a, b) => min(b, max(a, v));
const FLICK = .24;            // seconds: anything shorter is a quick throw
const HAND = { on: false };   // left-handed layout
const loftOf = (d, curve) => (d > 30 || (d > 15 && abs(curve) > .4) ? .55 : .3);
export const lefty = (v) => { HAND.on = v; };

export class MobileGame extends Game {
  /** extra options: target (first to n), chal (challenge), reward(result, game) -> {title, sub, lines}, coach */
  constructor(stage, ui, o) {
    super(stage, ui, { introT: 7.4, ...o, HUD: MobileHUD });
    stage.camMode = 'portrait'; this.t = 2.6; this.hud.el.classList.toggle('left', HAND.on);
    if (o.target) this.hud.goalText = o.target === 1 ? 'Next goal' : `First to ${o.target}`;
    if (this.m && !o.net) { const d = o.diff ?? 1; this.m.o.help = [.46, .32, .18, .06][d]; this.m.D = { ...this.m.D, err: this.m.D.err * [2.3, 1.8, 1.35, 1.1][d] }; } // thumbs aim slower than sticks: defenders read the throw a beat later
    if (o.recv && this.m) this.m.firstO = this.m.nextO = 0;
    const c = o.chal; this.track = { perfect: 0, streak: 0, best: 0, blocks: 0 };
    if (c && this.m) Object.assign(this.m, { q: c.q || 4, clock: c.clock ?? this.m.clock, nextO: c.nextO ?? 0, score: [...(c.score || [0, 0])] });
    this.vis = () => { if (document.hidden && !this.paused && !this.net && !this.ended && this.mode !== 'intro') this.togglePause(); }; document.addEventListener('visibilitychange', this.vis);
  }
  dispose() { document.removeEventListener('visibilitychange', this.vis); super.dispose(); }

  frame(dt) {
    if (this.dead) return; if (this.hud.hits.delete('pause') && !this.ended) this.togglePause();
    const f = this.fr; this.speed = !this.net && this.mode === 'play' && f && f.off === this.me && ['pull', 'pulled'].includes(f.phase) ? 1.9 : !this.net && this.charge && settings.aimslow !== false ? .36 : 1; // hurry through pulls you only receive; slow time while a throw is being aimed
    super.frame(dt); if (this.dead) return; if (this.mode !== 'play' || this.paused) { this.hud.drop(); this.hud.buttons('', null, false); }
    if (this.chOver && !this.ended && (this.chT -= dt) <= 0) this.finish();
  }
  flow(dt) { const m = this.m; if (this.o.target && !m.over && max(...m.score) >= this.o.target) m.over = true; if (this.chOver && !this.m.over) return; super.flow(dt); }

  // ------------------------------------------------------------ challenges
  event(e, f) {
    const t = this.track, mine = e.t === this.me;
    if (mine) {
      if (e.type === 'catch') { t.streak++; t.best = max(t.best, t.streak); buzz(18); } if (e.type === 'throw' && e.perfect) { t.perfect++; buzz([12, 30, 12]); }
      if (['block', 'intercept', 'handblock'].includes(e.type)) { t.blocks++; buzz([40, 40, 70]); } if (e.type === 'goal') buzz([60, 50, 60, 50, 140]);
      if (['drop', 'stall'].includes(e.type)) t.streak = 0;
    }
    if (e.type === 'throw' && mine) this.lastK = e.k; if (e.type === 'incomplete') t.streak = 0;
    super.event(e, f); const c = this.o.chal; if (!c || this.chOver) return; const v = c.judge(e, t, this); if (v == null) return this.o.chal.note && this.hud.say(this.o.chal.note(t));
    this.chOver = true; this.chWin = v; this.chT = e.type === 'goal' ? 1e9 : 1.5; if (e.type === 'goal') this.m.over = true; else this.hud.call(v ? 'Challenge complete' : 'Challenge failed', '', v ? 'good' : 'bad');
  }

  // ------------------------------------------------------------ one-thumb controls
  controls(dt) {
    const f = this.fr, me = this.me, H = this.hud; if (me == null || !f.ps.length) return;
    const c = f.ctrl[me], p = c >= 0 ? f.ps[c] : null, holding = !!p && c === f.holder && f.phase === 'live', pulling = f.phase === 'pull' && !!p && c === f.holder;
    const ended = !H.g && !!H.up, g = H.g || H.up; H.up = null; if (g) { g.age += dt; if (!g.kind) g.kind = pulling ? 'pull' : holding && p.act !== 'wind' ? 'aim' : 'run'; if (g.kind === 'aim' && !holding) { g.kind = 'run'; g.x0 = g.x; g.y0 = g.y; g.max = 99; } }
    this.reads(f, holding);
    const act = this.actKind(f, p, holding, pulling), tap = ended && g.max < 15 && g.age < .32 && g.icon < 0;
    H.buttons(act, holding && p.act !== 'wind' ? this.ham : null, f.off !== me && f.phase === 'live' && act !== 'Switch' && !this.o.lock);
    if (H.hits.has('ham') && holding) { this.ham = !this.ham; H.call(this.ham ? 'Hammer armed' : 'Hammer off', '', 'sm'); audio.play('nav'); } if (H.hits.has('switch')) this.cmd({ t: 'switch' });
    if (H.hits.has('act') || H.second || (tap && !pulling)) { if (this.m && (act === 'Sky it' || act === 'Lay out')) this.arm = { k: act, t: .75 }; else this.play(act, p); } this.armed(dt, f, p); H.hits.clear(); H.second = false;
    if (pulling) { this.pullG(dt, g, ended); return this.sendIn({}); } this.pullM = null;
    if (holding) { this.aim(dt, g?.kind === 'aim' ? g : null, ended, f, p); H.knob(null); return this.sendIn({}); }
    this.charge = null; H.aimLine(null); const I = {};
    if (g && !ended && g.kind === 'run' && g.max > 9) { let dx = g.x - g.x0, dy = g.y - g.y0; const d = hypot(dx, dy); const air = f.phase === 'air', mine = f.off === me; if (d > 62) { const k = 1 - 62 / d; g.x0 += dx * k; g.y0 += dy * k; dx *= 1 - k; dy *= 1 - k; } const w = this.stage.stick(dx / 46, -dy / 46), m = max(1, hypot(w.x, w.z)); let mx = w.x / m, mz = w.z / m; const ch = air && this.m?.ps[c]?.chase; if (air && mine && !this.o.lock) { mx = mz = 0; } else if (ch) { const cx = ch.x - p.x, cz = ch.z - p.z, l = hypot(cx, cz) || 1; mx = mx * .45 + cx / l * .55; mz = mz * .45 + cz / l * .55; } /* receivers run to the disc themselves; defenders get a nudge toward it */ I.mx = mx; I.mz = mz; I.sprint = d > 30; H.knob(air && mine && !this.o.lock ? null : g); } else H.knob(null);
    this.sendIn(I);
  }
  reads(f, on) {
    const H = this.hud, m = this.m; if (!on || !m?.holder) { H.reads = null; return; } if (H.reads && (this.rdN = (this.rdN || 0) + 1) % 5) return; const R = H.reads || {}; f.ps.forEach((q, i) => { if (q.team !== this.me || i === f.holder) return; const v = m.passRead(m.holder, m.ps[i]); R[i] = R[i] == null ? v : R[i] * .5 + v * .5; }); H.reads = R;
  }
  /** What the action button (and a tap anywhere) does right now. */
  actKind(f, p, holding, pulling) {
    if (!p || pulling) return ''; const D = f.disc;
    if (holding) return p.act === 'wind' ? '' : 'Fake';
    const mp = this.m?.ps[f.ctrl[this.me]], ch = f.phase === 'air' && mp?.chase; if (ch && f.off === this.me) return ch.y > mp.reach - .1 || ch.y > 2.05 ? 'Sky it' : ch.sl < .1 ? 'Lay out' : ''; // routine catches need no tap
    if (f.phase === 'air') { const h = D.y + (D.vy || 0) * .28, d = hypot(D.x + (D.vx || 0) * .28 - p.x, D.z + (D.vz || 0) * .28 - p.z); return h > 1.75 || d < 1.1 ? 'Sky it' : 'Lay out'; }
    if (f.phase !== 'live') return ''; if (f.off === this.me) return this.o.lock ? 'Call for it' : '';
    const h = f.ps[f.holder]; return h && f.ctrl[this.me] === f.marker && hypot(h.x - p.x, h.z - p.z) < 2.6 ? 'Block it' : this.o.lock ? '' : 'Switch';
  }
  /** A leap or layout tapped early waits for the right moment instead of whiffing. */
  armed(dt, f, p) {
    const a = this.arm; if (!a) return; const mp = this.m.ps[f.ctrl[this.me]]; a.t -= dt; if (f.phase !== 'air' || !p || a.t < 0) { this.arm = null; return; } const D = this.m.disc, d = hypot(D.x - p.x, D.z - p.z), v = hypot(D.vx, D.vz) + hypot(p.vx, p.vz) * .5, eta = d / max(4, v);
    const now = a.k === 'Sky it' ? eta < .3 || (mp?.chase && mp.chase.t < .3) : eta < .34; if (now) { this.arm = null; this.play(a.k, p); }
  }
  play(k, p) {
    if (k === 'Fake') { if (!p.act || p.act === 'catch') { this.fk = !this.fk; this.cmd({ t: 'fake', k: this.fk ? 'bh' : 'fh' }); buzz(8); } } else if (k === 'Sky it' || k === 'Block it') { this.cmd({ t: 'jump', s: 0 }); buzz(14); } else if (k === 'Lay out') { this.cmd({ t: 'layout' }); buzz(20); } else if (k === 'Switch') this.cmd({ t: 'switch' }); else if (k === 'Call for it') this.cmd({ t: 'call' });
  }

  /** Which receiver is the thumb pointing at? Direction first, then drag length against distance. */
  pick(f, g, len) {
    const S = this.stage, h = f.ps[f.holder], o = S.project(h.x, 1, h.z, {}), a = atan2(g.y - g.y0, g.x - g.x0); let best = -1, bs = 9;
    f.ps.forEach((q) => { if (q.team !== this.me || q === h || q.slot < 0) return; const s = S.project(q.x, 1, q.z, {}); let dx = s.x - o.x, dy = s.y - o.y; if (!s.on) { dx = -dx; dy = abs(dy) + 200; } const d = hypot(dx, dy); let da = abs(atan2(dy, dx) - a); if (da > Math.PI) da = 2 * Math.PI - da; if (da > .62) return; const v = da / .62 + abs(Math.log((d + 30) / (len * 2.1 + 30))) * .34 - (this.charge?.to === q.slot ? .13 : 0) + (1 - (this.hud.reads?.[f.ps.indexOf(q)] ?? 1)) * .16; if (v < bs) { bs = v; best = q.slot; } }); return best;
  }
  bend(g) { // signed bow of the finger's path; bow it left and the disc swings out left
    const dx = g.x - g.x0, dy = g.y - g.y0, l = hypot(dx, dy); if (l < 30) return 0; let m = 0; for (const [x, y] of g.path) { const c = (dx * (y - g.y0) - dy * (x - g.x0)) / l; if (abs(c) > abs(m)) m = c; } const v = -m / l * 3.4; return abs(v) < .22 ? 0 : clamp(v, -1, 1);
  }
  aim(dt, g, ended, f, p) {
    const H = this.hud, S = this.stage; if (!g || (p.act === 'wind')) { if (!g) this.charge = null; return H.aimLine(null); }
    const len = hypot(g.x - g.x0, g.y - g.y0); let to = -1, free = null, curve = 0;
    if (g.icon >= 0) { to = this.labels ? this.labels.indexOf(g.icon) : -1; const dx = (g.x - g.x0) / 90; curve = abs(dx) < .3 ? 0 : clamp(-dx, -1, 1); }
    else if (len > 22) { to = this.pick(f, g, len); curve = this.bend(g); if (to < 0) { const d = clamp(len / 190, .12, 1) * 58, w = S.stick((g.x - g.x0) / len, -(g.y - g.y0) / len); free = { x: clamp(p.x + w.x * d, -25, 25), z: clamp(p.z + w.z * d, -58, 58) }; } }
    if (to < 0 && !free) { this.charge = null; return H.aimLine(null); }
    const q = to >= 0 ? f.ps.find((z) => z.slot === to && z.team === this.me) : null; if (to >= 0 && !q) { this.charge = null; return H.aimLine(null); }
    const d = q ? hypot(q.x - p.x, q.z - p.z) : hypot(free.x - p.x, free.z - p.z); let c = this.charge;
    if (!c) { const r = S.roster[p.team][p.id], mk = f.ps[f.marker], near = mk ? clamp(1 - (hypot(mk.x - p.x, mk.z - p.z) - 1.2) / 2, 0, 1) : 0, D = DIFF[this.o.diff ?? 1]; c = this.charge = { t: 0, src: {}, w: max(.04, (.078 + (max(r.a[4], r.a[5]) - 70) * .0011 - near * .008 + (f.flow[this.me] > 85 ? .02 : 0)) * D.win) }; }
    if (c.to !== to && to >= 0) { audio.play('tick'); buzz(6); } c.to = to; c.free = free; c.d = d; c.curve = curve; if (c.center == null || c.t < .3) c.center = .36 + min(.22, d * .0048); c.t = min(c.t + dt, 1.09); const ing = abs(c.t - c.center) < c.w; if (ing && !c.was) buzz(16); c.was = ing;
    this.preview(p, q, free, c); if (!ended) return;
    const quick = g.age < FLICK, off = c.t - c.center, perfect = !quick && ing; const e = quick ? (this.rq = -(this.rq || .22)) : clamp(off / .34, -.95, .62);
    const cm = { t: 'throw', to, lx: 0, lz: 0, loft: loftOf(d, curve), curve, q: e, perfect }; if (free) { cm.x = free.x; cm.z = free.z; } if (this.ham) { cm.k = 'ham'; cm.loft = .4; this.ham = false; }
    this.cmd(cm); this.charge = null; H.aimLine(null); if (!perfect && !quick) H.call(e < 0 ? (e < -.5 ? 'Way early' : 'Early') : e > .45 ? 'Way late' : 'Late', '', 'sm');
  }
  /** Draw the flight the disc would really take. */
  preview(p, q, free, c) {
    const S = this.stage, tt = c.d / 17, tx = q ? q.x + q.vx * tt : free.x, tz = q ? q.z + q.vz * tt : free.z, from = { x: p.x, y: 1.1, z: p.z }; const s = solve(from, tx, tz, { loft: loftOf(c.d, c.curve), bank: c.curve * .55, spin: 1 }); const D = launch(from, s.az, s.sp, s.elev, s.bank, s.spin, s.ham), P = [];
    for (let i = 0; i < 260; i++) { if (i % 5 === 0) { const o = S.project(D.x, D.y, D.z, {}); if (o.on) P.push([o.x, o.y]); } stepDisc(D, 1 / 60, 0, 0); if (D.y < .7 && D.vy < 0) break; }
    let nd = 99; const x = q ? q.x : tx, z = q ? q.z : tz; for (const o of this.fr.ps) if (o.team !== p.team) nd = min(nd, hypot(o.x - x, o.z - z)); const rd = q ? this.hud.reads?.[this.fr.ps.indexOf(q)] : null; this.hud.aimLine(P.length > 1 ? P : null, (rd != null ? rd > .8 : nd > 3.6) ? 'open' : (rd != null ? rd > .55 : nd > 1.9) ? 'tight' : 'covered', c.was);
  }

  /** Swipe up to pull: speed is power, angle is aim, a crooked swipe sprays it. */
  pullG(dt, g, ended) {
    this.pullI = (this.pullI || 0) + dt; const go = (c) => { this.cmd({ t: 'pull', bank: 0, ...c }); this.pullI = -9; }; if (this.pullI > 11) return go({ pw: .7, acc: 0, aim: 0 }); if (!g || !ended || g.kind !== 'pull') return;
    const dy = g.y0 - g.y, dx = g.x - g.x0, len = hypot(dx, dy); if (dy < 45) return this.hud.call('Swipe up', 'Faster goes farther', 'sm'); const v = len / max(.05, g.age), pw = clamp(.5 + v / 2600, .5, 1), sd = sign(this.stage.stick(1, 0).x), b = -this.bend(g);
    go({ pw, acc: abs(b) < .3 ? 0 : b * .6 * sd, aim: clamp(dx / dy, -.8, .8) * sd }); this.hud.call(pw > .9 ? 'Huge pull' : pw > .72 ? 'Good pull' : 'Short pull', '', 'sm'); buzz(25);
  }

  hint(f) {
    const me = this.me; if (me == null || this.mode !== 'play' || this.o.hints === false) return ''; const c = f.ctrl[me], hold = c >= 0 && c === f.holder;
    if (this.o.practice?.say) return this.o.practice.say(); if (f.phase === 'pull') return hold ? 'Swipe up to pull' : ''; if (f.phase === 'live' && f.off === me) return hold ? 'Drag toward a teammate. Let go in the green.' : this.o.lock ? 'Drag to cut. Tap to call for the disc.' : ''; if (f.phase === 'air') return f.off === me ? (this.hud.memo.act ? 'Tap now to make the play' : '') : 'Drag to chase it. Tap to go up or lay out.'; if (f.phase === 'live') return c === f.marker ? 'Tap as they throw to block it' : 'Drag to cover. Tap to switch.'; return '';
  }

  // ------------------------------------------------------------ between points: a quick sheet, not a menu
  hPanel(off, first) {
    const cur = (this.m ? this.m.set[this.me] : this.fr?.set[this.me]) || { o: 'ho', d: 'fh' }, key = off ? 'o' : 'd', sc = this.m ? this.m.score : this.fr?.score || [0, 0]; this.hoff = off; if (!this.net) this.hT = first ? 9 : 6;
    this.panel(`<div class="sheet"><header><h2>${off ? 'You receive' : 'You pull'}</h2><p>${esc(this.T[0].ab)} ${sc[0]}, ${esc(this.T[1].ab)} ${sc[1]}</p></header><div class="chips">${(off ? OSETS : DSETS).map((s) => `<button data-a="g:set:${s}" class="${cur[key] === s ? 'sel' : ''}">${SETN[s]}</button>`).join('')}</div><p class="sd">${SETD[cur[key]]}</p><button class="go" data-a="g:go" data-focus>${this.net ? 'Ready' : 'Go'} <small></small></button></div>`);
  }
  mark(g, v) { super.mark(g, v); const d = this.pEl?.querySelector('.sd'); if (d && SETD[v]) d.textContent = SETD[v]; if (!this.net) this.hT = max(this.hT, 5); }
  hTick() { super.hTick(); const s = this.pEl?.querySelector('.go small'), v = String(Math.ceil(max(0, this.hT))); if (s && s.textContent !== v) s.textContent = v; }

  pauseHtml() { return `<div class="sheet"><header><h2>Paused</h2><p>${this.net ? 'The match keeps going online' : esc(this.o.title || '')}</p></header><div class="stack"><button class="go" data-a="g:resume" data-focus>Resume</button>${this.net || this.o.practice || this.o.chal ? '' : '<button class="alt" data-a="g:simend">Sim to the end</button>'}<button class="alt" data-a="g:quit">${esc(this.o.quitT || 'Quit match')}</button></div>${howTo()}</div>`; }

  finalHtml(win, sc, mvp, stats, ts) {
    const c = this.o.chal, me = this.me; this.result.won = c ? !!this.chWin : win === me; const R = this.o.reward?.(this.result, this) || {}, T = this.T; const by = (s) => this.stage.roster[s.t][s.i]; buzz(this.result.won ? [80, 60, 160] : 60);
    const top = Object.values(stats).filter((s) => s.G + s.A + s.B > 0).sort((a, b) => b.G + b.A + b.B * 1.5 - a.G - a.A - a.B * 1.5).slice(0, 4);
    return `<div class="sheet fin ${this.result.won ? 'won' : 'lost'}"><header><h2>${esc(R.title || (me == null ? `${T[win].name} win` : this.result.won ? 'You win' : 'You lose'))}</h2><p>${esc(R.sub || (c ? c.n : this.o.title || ''))}</p></header>
<div class="fs">${[0, 1].map((t) => `<div style="--c:${this.hud.$.bug[t].style.getPropertyValue('--c')};--i:${this.hud.$.bug[t].style.getPropertyValue('--i')}"><b>${esc(T[t].ab)}</b><em>${sc[t]}</em></div>`).join('')}</div>${R.lines?.length ? `<ul class="rw">${R.lines.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>` : ''}
${top.length ? `<table class="tops"><tr><th>Top players</th><th>G</th><th>A</th><th>B</th></tr>${top.map((s) => `<tr><td>${esc(by(s)?.f)} ${esc(by(s)?.l)} <small>${esc(T[s.t].ab)}</small></td><td>${s.G}</td><td>${s.A}</td><td>${s.B}</td></tr>`).join('')}</table>` : ''}<button class="go" data-a="g:done" data-focus>Continue</button></div>`;
  }
}
export const howTo = () => `<dl class="how"><div><dt>Throw</dt><dd>Drag toward a teammate, let go in the green. A quick flick gets it out faster but is less accurate.</dd></div><div><dt>Curve</dt><dd>Bend your swipe. Long throws swing the most.</dd></div><div><dt>Fake</dt><dd>Tap while you hold the disc.</dd></div><div><dt>Run</dt><dd>Drag anywhere.</dd></div><div><dt>Make a play</dt><dd>Tap to jump, lay out, block or switch. The button shows which.</dd></div><div><dt>Pull</dt><dd>Swipe up.</dd></div></dl>`;
