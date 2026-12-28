// Turns sim player state into a full-body pose: phase-synced gait blending from
// motion data, plus IK-driven ultimate-specific actions layered on top.
import * as THREE from 'three';
import { Pose, sample, clipDur, ik, rotBone, DATA, turn, YD } from './athlete.js';

const V = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const GAIT = { walk: 1.35, walkB: 1.2, jog: 3.4, jogB: 2.6, jogL: 2.5, jogR: 2.5, sprint: 6.4, crL: 1.2, crR: 1.2, crF: 1.3, crB: 1.1 };
const A = new Array(8).fill(0).map(() => null); let T1, T2, T3;
const v = new V(), w = new V(), pole = new V(), t0 = new V(), dv = new V(), q = new THREE.Quaternion(), X = new V(1, 0, 0), Yx = new V(0, 1, 0);

// key: [t, twist, pitch, roll, drop, shiftX, shiftZ, stepX, stepZ, hx,hy,hz, hw, lx,ly,lz, lw]   (right-hander, right = -x, metres)
const K = {
  ready: [[0, 0, .18, 0, .10, 0, 0, 0, 0, -.06, 1.12, .40, 1, .10, 1.10, .40, 1]],
  bh: [[0, .15, .2, 0, .12, 0, 0, .05, .05, .1, 1.1, .38, 1, .12, 1.08, .36, 1], [.45, 1.05, .28, -.10, .26, .16, .04, .52, .22, .52, 1.02, -.12, 1, .45, 1.05, .10, .5], [1, .25, .30, -.06, .30, .26, .12, .66, .34, .46, 1.02, .62, 1, .25, 1.15, -.15, .5], [1.45, -.45, .22, 0, .24, .22, .12, .60, .30, -.34, 1.25, .66, 1, .35, 1.05, -.25, .35], [2, 0, .1, 0, .06, .05, 0, .15, .1, -.1, 1.1, .4, .3, .1, 1.1, .4, 0]],
  fh: [[0, -.1, .2, 0, .12, 0, 0, -.05, .05, -.25, 1.05, .32, 1, .1, 1.08, .36, .8], [.45, -.75, .26, .10, .24, -.14, .02, -.42, .12, -.72, .98, -.20, 1, .20, 1.15, .30, .5], [1, -.05, .26, .14, .28, -.18, .08, -.50, .20, -.74, .98, .36, 1, .28, 1.1, -.05, .4], [1.45, .28, .2, .06, .20, -.14, .08, -.44, .18, -.42, 1.12, .64, 1, .3, 1.05, -.1, .3], [2, 0, .1, 0, .06, 0, 0, -.1, .1, -.2, 1.1, .4, .3, .1, 1.1, .4, 0]],
  ham: [[0, -.2, 0, 0, .06, 0, 0, 0, .05, -.28, 1.35, .15, 1, .1, 1.2, .35, .7], [.45, -.62, -.22, 0, .10, -.02, -.04, .08, .24, -.34, 1.92, -.34, 1, .28, 1.45, .45, .7], [1, .2, .16, 0, .14, 0, .12, .12, .46, -.24, 2.12, .40, 1, .25, 1.0, .05, .4], [1.45, .55, .36, 0, .14, 0, .14, .12, .44, .05, 1.35, .62, 1, .3, 1.0, -.1, .3], [2, 0, .1, 0, .04, 0, 0, .05, .1, -.2, 1.1, .4, .3, .1, 1.1, .4, 0]],
  block: [[0, 0, .2, 0, .2, 0, 0, 0, 0, -.7, 1.1, .4, 1, .7, 1.1, .4, 1], [.4, -.3, .35, .25, .38, -.22, .16, -.5, .2, -1.05, .85, .55, 1, .6, 1.25, .2, 1], [1, 0, .15, 0, .12, 0, 0, 0, 0, -.6, 1.1, .4, .6, .6, 1.1, .4, .6]],
};
const cur = new Float32Array(17);
function keys(name, t) { const k = K[name]; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const a = k[i], b = k[Math.min(k.length - 1, i + 1)]; const u = a === b ? 0 : sm((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < 17; j++) cur[j] = a[j] + (b[j] - a[j]) * u; return cur; }

export class Motion {
  constructor(ath) {
    this.a = ath; this.ph = Math.random(); this.t = Math.random() * 3; this.pose = new Pose(); this.tmp = new Pose(); this.last = new Pose(); this.fresh = true; this.wF = 0; this.st = 0; this.reach = 0; this.lay = 0; this.hold = 0; this.mark = 0; this.disc = new V(); this.discN = new V(0, 1, 0); this.look = 0; this.idle = ['idle', 'idle', 'talk'][(Math.random() * 3) | 0]; if (!T1) { T1 = new V(); T2 = new V(); T3 = new V(); } this.cel = null; this.clipT = 0;
  }
  /** s: {vx,vz,face,y,act,at,ad,hand,holder,marker,def,lefty,hside,slide,disc:{x,y,z}|null, emote} (yards) */
  update(s, dt) {
    const a = this.a, B = DATA.bi, fk = a.fk, P = this.pose, tm = this.tmp; const MS = .9144; this.t += dt;
    const fx = Math.sin(s.face), fz = Math.cos(s.face); const f = (s.vx * fx + s.vz * fz) * MS, l = (s.vx * fz - s.vz * fx) * MS, sp = Math.hypot(f, l); // l>0: toward +x (character's left)
    // ---- base gait
    const stance = s.marker ? .5 : s.def && !s.holder ? .24 : s.holder ? .12 : 0; this.st += (stance - this.st) * Math.min(1, dt * 6);
    sample(this.idle, this.t, P); if (this.st > .01) { sample('crouch', this.t, tm); P.lerp(tm, this.st); }
    if (sp > .15) {
      const an = Math.atan2(l, f), c = Math.cos(an), si = Math.sin(an); let wf = Math.max(0, c), wb = Math.max(0, -c), wl = Math.max(0, si), wr = Math.max(0, -si); if (sp > 4.2) { wf = Math.max(wf, .6); } const tot = wf + wb + wl + wr; const L = []; const low = this.st > .35 && sp < 2;
      if (wf > 0) { if (low) L.push(['crF', wf]); else if (sp < 1.6) L.push(['walk', wf]); else if (sp < 3.2) { const u = (sp - 1.6) / 1.6; L.push(['walk', wf * (1 - u)], ['jog', wf * u]); } else { const u = clamp((sp - 3.6) / 2.4, 0, 1); L.push(['jog', wf * (1 - u)], ['sprint', wf * u]); } } if (wb > 0) L.push([low ? 'crB' : sp < 1.6 ? 'walkB' : 'jogB', wb]); if (wl > 0) L.push([low ? 'crL' : 'jogL', wl]); if (wr > 0) L.push([low ? 'crR' : 'jogR', wr]);
      let rate = 0; for (const [n, k] of L) rate += (sp / GAIT[n]) / clipDur(n) * k / tot; this.ph = (this.ph + dt * clamp(rate, .5, 2.6)) % 1;
      let acc = 0; const G = this.g2 || (this.g2 = new Pose()); for (const [n, k] of L) { if (k < .02) continue; sample(n, this.ph * clipDur(n) * .9999, tm); if (!acc) G.copy(tm); else G.lerp(tm, k / (acc + k)); acc += k; } const mv = sm((sp - .15) / .9); P.lerp(G, mv);
    }
    // ---- clip actions
    const act = s.act; let clip = null, ct = 0; if (act === 'pickup') { clip = 'pickup'; ct = .15 + s.at / s.ad * 1.15; } else if (s.emote) { clip = s.emote; if (this.cel !== clip) { this.cel = clip; this.clipT = 0; } this.clipT += dt; ct = this.clipT; } if (!s.emote) this.cel = null;
    if (clip) { sample(clip, ct, tm); this.cw = Math.min(1, (this.cw || 0) + dt * 7); P.lerp(tm, this.cw); } else this.cw = 0;
    a.fit(P);
    // ---- airborne / layout
    const lay = act === 'layout', gu = act === 'getup'; const air = s.y > .05 && !lay; if (air) { sample('jumpL', .6, tm); a.fit(tm); P.lerp(tm, .75); }
    const layT = lay ? 1 : gu ? 1 - sm(s.at / s.ad) : 0; this.lay += (layT - this.lay) * Math.min(1, dt * (lay ? 13 : 14)); if (this.lay < .01) this.lay = 0;
    if (this.lay) { const k = this.lay; sample('swim', .35, tm); a.fit(tm); const up = P.p.y; for (let i = 1; i < P.q.length; i++) if (!/arm|hand|clav/.test(DATA.bones[i])) P.q[i].slerp(tm.q[i], .55 * k); fk.run(P); P.p.y = lerp(up, .19 + (s.slide ? 0 : .05), k); q.setFromAxisAngle(X, 1.42 * k); P.q[0].premultiply(q); }
    // ---- ultimate actions
    let kk = null, u = 0; if (act === 'wind' || act === 'follow') { const up = { bh: .34, fh: .28, ham: .42 }[s.hand] || .34; u = act === 'wind' ? s.at / up : 1 + s.at / (s.ad || .32); kk = keys(s.hand || 'bh', Math.min(2, u)); } else if (act === 'pullwind') kk = keys('bh', Math.min(2, s.at / .62)); else if (act === 'fake') kk = keys(s.hand || 'bh', Math.sin(Math.min(1, s.at / s.ad) * Math.PI) * .75); else if (act === 'block') { kk = keys('block', s.at / s.ad); } else if (s.holder && !clip) kk = keys('ready', 0);
    this.hold += ((kk ? 1 : 0) - this.hold) * Math.min(1, dt * 14); const mir = (s.lefty ? -1 : 1) * (act === 'block' && s.hside ? (s.blkFlip || 1) : 1); fk.run(P);
    if (kk && this.hold > .02) {
      const h = this.hold, [, tw, pi, ro, dr, sx, sz, stx, stz, hx, hy, hz, hw, lx, ly, lz, lw] = kk; const sc = a.v.arm / .52; const FL = B.foot_l, FR = B.foot_r; const fl = T1.copy(fk.P[FL]), fr = T2.copy(fk.P[FR]); // plant feet
      const lead = mir > 0 ? fr : fl; lead.x += stx * mir * h; lead.z += stz * h; P.p.y -= dr * h * a.v.ratio; P.p.x += sx * mir * h; P.p.z += sz * h; fk.run(P);
      rotBone(P, fk, B.pelvis, 0, tw * mir * .3 * h, 0); rotBone(P, fk, B.spine_01, pi * .5 * h, tw * mir * .22 * h, ro * mir * .5 * h); rotBone(P, fk, B.spine_02, pi * .3 * h, tw * mir * .25 * h, ro * mir * .5 * h); rotBone(P, fk, B.spine_03, pi * .2 * h, tw * mir * .23 * h, 0); this.leg(P, fk, 'l', fl); this.leg(P, fk, 'r', fr);
      const R = mir > 0 ? 'r' : 'l', L = mir > 0 ? 'l' : 'r', H = a.v.ratio; this.arm(P, fk, R, v.set(hx * mir * sc, (hy - dr * .4) * H, hz * sc), hw * h); if (lw > .02) this.arm(P, fk, L, v.set(lx * mir * sc, (ly - dr * .4) * H, lz * sc), lw * h);
    } else if (this.mark > .02 || s.marker) { this.mark += ((s.marker ? 1 : 0) - this.mark) * Math.min(1, dt * 8); const b = Math.sin(this.t * 9) * .05, H = a.v.ratio; this.arm(P, fk, 'l', v.set(.78, (1.18 + b) * H, .22), this.mark * .9); this.arm(P, fk, 'r', v.set(-.78, (1.12 - b) * H, .22), this.mark * .9); }
    // ---- reach for the disc
    let rw = 0; if (s.disc && !s.holder && act !== 'getup' && act !== 'block') { a.toModel(s.disc, dv); const d = Math.hypot(dv.x, dv.z), dy = dv.y; const maxR = lay ? 2.4 : 1.7; rw = clamp((maxR - d) / (lay ? 1 : .8), 0, 1) * (dy < 3.1 ? 1 : 0) * (dv.z > -.3 ? 1 : .4); if (lay) rw = Math.max(rw, .0); }
    this.reach += (rw - this.reach) * Math.min(1, dt * 16);
    if (lay || this.lay > .3) { const k = this.lay; const sh = fk.P[B.neck_01]; const useD = this.reach > .1 && s.disc; for (const S of ['l', 'r']) { const sg = S === 'l' ? 1 : -1; v.set(sg * .16, sh.y - .02, sh.z + .62); if (useD && (S === 'r') === !s.lefty) v.lerp(dv, this.reach); this.arm(P, fk, S, v, k * .95); } } else if (this.reach > .03 && s.disc) { const high = dv.y > 1.75 * a.v.ratio, R = s.lefty ? 'l' : 'r', L = s.lefty ? 'r' : 'l', sg = s.lefty ? 1 : -1; if (dv.y < .8) { P.p.y -= .28 * this.reach; const fl = T1.copy(fk.P[B.foot_l]), fr = T2.copy(fk.P[B.foot_r]); fk.run(P); rotBone(P, fk, B.spine_01, .5 * this.reach, 0, 0); if (s.y < .05) { this.leg(P, fk, 'l', fl); this.leg(P, fk, 'r', fr); } } this.arm(P, fk, R, v.copy(dv).add(w.set(sg * .02, high ? .03 : .06, 0)), this.reach); if (!high) this.arm(P, fk, L, v.copy(dv).add(w.set(-sg * .02, -.07, 0)), this.reach * .95); else this.arm(P, fk, L, v.set(-sg * .5, 1.35, .25), this.reach * .5); }
    // ---- head tracks the disc
    const lk = s.look || s.disc; if (lk && !clip) { a.toModel(lk, dv); const hd = fk.P[B.Head]; const yaw = clamp(Math.atan2(dv.x - hd.x, dv.z - hd.z), -1.15, 1.15), pt = clamp(Math.atan2(dv.y - hd.y, Math.hypot(dv.x, dv.z)), -.6, .7); const ok = dv.z > -1.5 ? 1 : .3; this.look += (yaw * ok - this.look) * Math.min(1, dt * 8); this.lookP = (this.lookP || 0) + (-pt * ok - (this.lookP || 0)) * Math.min(1, dt * 8); q.setFromAxisAngle(Yx, this.look * .75); turn(P, fk, B.Head, q); fk.run(P, B.Head); w.set(Math.cos(this.look), 0, -Math.sin(this.look)); q.setFromAxisAngle(w, this.lookP * .6 * (1 - this.lay) - this.lay * .8 - (kk ? kk[2] * this.hold * .85 : 0) - this.st * .22); turn(P, fk, B.Head, q); fk.run(P, B.Head); }
    // ---- smooth + write
    if (this.fresh) { this.last.copy(P); this.fresh = false; } else this.last.lerp(P, 1 - Math.exp(-dt * (this.reach > .2 || kk ? 34 : 20))); a.apply(this.last, true);
    // ---- where the disc sits when held
    const hb = s.lefty ? B.hand_l : B.hand_r; w.copy(fk.P[hb]).sub(fk.P[s.lefty ? B.lowerarm_l : B.lowerarm_r]).normalize(); this.disc.copy(fk.P[hb]).addScaledVector(w, .17).multiplyScalar(a.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
    const tilt = s.hand === 'ham' && (act === 'wind' || act === 'fake') ? 1.35 : act === 'wind' ? .25 : .12; this.discN.set(Math.sin(tilt) * (s.lefty ? -1 : 1), Math.cos(tilt), -.12).applyQuaternion(a.group.quaternion).normalize();
  }
  arm(P, fk, S, target, wt) { const B = DATA.bi, sg = S === 'l' ? 1 : -1; const sh = fk.P[B['upperarm_' + S]]; pole.set(sh.x + sg * .35, Math.min(sh.y - .35, (sh.y + target.y) / 2 - .1), sh.z - .30); if (target.y > sh.y + .25) pole.set(sh.x + sg * .5, sh.y + .1, sh.z + .1); ik(P, fk, B['upperarm_' + S], B['lowerarm_' + S], B['hand_' + S], t0.copy(target), pole, clamp(wt, 0, 1)); }
  leg(P, fk, S, target) { const B = DATA.bi; const hp = fk.P[B['thigh_' + S]]; pole.set((hp.x + target.x) / 2 + (S === 'l' ? .06 : -.06), .6, Math.max(hp.z, target.z) + 1); const F = B['foot_' + S]; q.copy(fk.Q[F]); const keep = this.kq || (this.kq = new THREE.Quaternion()); keep.copy(q); ik(P, fk, B['thigh_' + S], B['calf_' + S], F, t0.copy(target), pole, 1); P.q[F].copy(fk.Q[B['calf_' + S]]).invert().multiply(keep).normalize(); fk.run(P, F); }
}
