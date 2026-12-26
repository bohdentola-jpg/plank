// Pose-space animation. Every clip outputs a small set of parameters (hips, spine, hand & foot
// targets...) and one IK solver turns them into bone rotations, so any clip blends with any other
// and works on every species.
import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from '../core/util.js';
import { ARM_DIR } from './body.js';

const KEYS = ['hx', 'hy', 'hz', 'hrx', 'hry', 'hrz', 'srx', 'sry', 'srz', 'nrx', 'nry', 'nrz', 'lhx', 'lhy', 'lhz', 'lex', 'ley', 'lez', 'rhx', 'rhy', 'rhz', 'rex', 'rey', 'rez', 'lfx', 'lfy', 'lfz', 'lfp', 'lft', 'rfx', 'rfy', 'rfz', 'rfp', 'rft', 'by', 'brx', 'bry', 'brz', 'brow', 'bz', 'tilt'];
const K = Object.fromEntries(KEYS.map((k, i) => [k, i])), N = KEYS.length;
const BASE = { lhx: .16, lhy: -.9, lhz: .06, lex: .35, ley: -.1, lez: -1, rhx: .16, rhy: -.9, rhz: .06, rex: .35, rey: -.1, rez: -1, lfx: .06, rfx: .06, lft: .18, rft: .18 };
const base = new Float32Array(N); for (const k in BASE) base[K[k]] = BASE[k];
const P = (o = {}) => { const a = new Float32Array(base); for (const k in o) { if (k[0] === '_') continue; if (K[k] === undefined) { // both-sided shorthand: hh (hands), ff (feet)
  const m = { ax: ['lhx', 'rhx'], ay: ['lhy', 'rhy'], az: ['lhz', 'rhz'], ex: ['lex', 'rex'], ey: ['ley', 'rey'], ez: ['lez', 'rez'], fx: ['lfx', 'rfx'], fy: ['lfy', 'rfy'], fz: ['lfz', 'rfz'], fp: ['lfp', 'rfp'] }[k]; if (!m) throw Error('pose key ' + k); a[K[m[0]]] = a[K[m[1]]] = o[k]; } else a[K[k]] = o[k]; } return a; };
const mixp = (o, a, b, t) => { for (let i = 0; i < N; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };

// keyframed clips: [time, pose, mouth?]
const kf = (keys, o = {}) => { const ks = keys.map(([t, p, m]) => ({ t, p: P(p), m })); return { dur: ks.at(-1).t, ks, ...o }; };
const evalKf = (c, t, out) => { const ks = c.ks; if (c.loop) t %= c.dur; let i = 0; while (i < ks.length - 2 && t > ks[i + 1].t) i++; const a = ks[i], b = ks[i + 1] ?? a; const u = b === a ? 0 : clamp((t - a.t) / (b.t - a.t || 1)); mixp(out, a.p, b.p, c.lin ? u : smooth(u)); return u > .5 ? b.m : a.m; };

const TUCK = { rhx: -.12, rhy: -.52, rhz: .34, rex: .9, rey: -.35, rez: -.6 };
const FALLEN = { ay: .55, ax: .55, az: .2, fx: .3, by: -.76 };

export const CLIPS = {
  // --- football ---
  throw: kf([[0, { hry: -.5, sry: -.5, rhx: .35, rhy: .25, rhz: -.15, rex: 1, rey: .1, rez: -.3, lhx: .2, lhy: .05, lhz: .7, lfz: .35, rfz: -.3, hy: -.06, nry: .7 }], [.13, { hry: -.8, sry: -.7, srx: -.12, rhx: .55, rhy: .42, rhz: -.4, rex: 1, rey: .3, rez: -.3, lhx: .25, lhy: .1, lhz: .8, lfz: .5, rfz: -.4, hy: -.1, nry: 1.1 }, 3], [.25, { hry: .1, sry: .35, srx: .12, rhx: .42, rhy: .8, rhz: .55, rex: 1, rey: .3, rez: -.4, lhx: .3, lhy: -.4, lhz: .1, lfz: .5, rfz: -.45, rfp: .6, hy: -.08, nry: -.2 }, 3], [.4, { hry: .5, sry: .6, srx: .3, rhx: -.2, rhy: -.4, rhz: .6, lhx: .4, lhy: -.6, lhz: -.35, lfz: .45, rfz: -.45, rfp: .9, hy: -.1, nry: -.6 }, 1], [.62, { hry: .2, sry: .2, rhx: 0, rhy: -.8, rhz: .3, lfz: .2, rfz: -.1 }]]),
  windup: kf([[0, { hry: -.7, sry: -.6, rhx: .5, rhy: .35, rhz: -.3, rex: 1, rey: .2, lhx: .2, lhy: .05, lhz: .75, lfz: .4, rfz: -.35, hy: -.08, nry: .95 }, 3], [1, { hry: -.7, sry: -.6, rhx: .5, rhy: .35, rhz: -.3, rex: 1, rey: .2, lhx: .2, lhy: .05, lhz: .75, lfz: .4, rfz: -.35, hy: -.08, nry: .95 }, 3]]),
  pitch: kf([[0, { hy: -.12, srx: .3, ax: -.1, ay: -.75, az: .25, lfz: .2, rfz: -.2 }], [.12, { hy: -.16, srx: .35, hry: -.4, ax: -.05, ay: -.8, az: -.05, lfz: .2, rfz: -.25 }], [.26, { hy: -.08, srx: .15, hry: .4, ax: .05, ay: -.2, az: .8, lfz: .3, rfz: -.25 }, 7], [.45, { ay: -.6, az: .4 }]]),
  handoff: kf([[0, { hy: -.1, srx: .15, ax: -.1, ay: -.7, az: .4 }], [.15, { hy: -.12, srx: .2, hry: -.9, ax: 0, ay: -.55, az: .8 }], [.4, { hry: -.4, ax: .1, ay: -.75, az: .2 }]]),
  catch: kf([[0, { ax: -.05, ay: .3, az: .75, srx: .05, hy: -.04 }, 2], [.22, { ax: -.08, ay: .1, az: .8, srx: .05 }, 2], [.4, { ...TUCK, lhx: -.2, lhy: -.45, lhz: .45, srx: .18 }, 1]]),
  leap: kf([[0, { hy: -.22, srx: .3, ay: -.6, az: -.4 }], [.16, { hy: .1, srx: -.12, ay: .92, az: .35, ax: .02, fy: .25, fz: -.3, fp: .8, nrx: -.4 }, 2], [.42, { hy: .06, srx: -.05, ay: .85, az: .4, ax: 0, lfy: .4, rfy: .15, lfz: .1, rfz: -.35, fp: .6, nrx: -.3 }, 2], [.62, { hy: -.25, srx: .25, ...TUCK, lhx: -.2, lhy: -.45, lhz: .45, lfz: .25, rfz: -.25 }, 1]]),
  swat: kf([[0, { hy: -.2, srx: .2, rhy: -.4 }], [.14, { hy: .08, rhx: .1, rhy: .98, rhz: .2, lhy: -.3, lhx: .5, fy: .2, fz: -.2, fp: .7, srz: .15 }, 7], [.32, { hy: .02, rhx: -.2, rhy: .5, rhz: .8, lhx: .6, lhy: -.4, fy: .1, srx: .2 }, 7], [.5, { hy: -.2, srx: .2 }]]),
  dive: kf([[0, { hy: -.2, srx: .4, hrx: .3, az: .4 }], [.16, { by: -.12, brx: 1.0, ay: .85, az: .5, ax: .05, fz: -.3, fp: .9, nrx: -.8 }, 7], [.36, { by: -.62, brx: 1.45, ay: .95, az: .25, ax: .05, fp: 1, nrx: -.9 }, 3], [.55, { by: -.78, brx: 1.55, ay: .9, az: .15, fp: 1, nrx: -.6 }, 3], [.95, { by: -.78, brx: 1.55, ay: .8, az: .1, fp: 1, nrx: -.2 }]]),
  carrydive: kf([[0, { hy: -.2, srx: .4, hrx: .3, ...TUCK }], [.16, { by: -.12, brx: 1.0, rhx: .02, rhy: .95, rhz: .4, lhx: .3, lhy: .4, lhz: .3, fz: -.3, fp: .9, nrx: -.9 }, 7], [.36, { by: -.62, brx: 1.45, rhx: 0, rhy: .98, rhz: .2, lhx: .3, lhy: .4, fp: 1, nrx: -.9 }, 3], [.95, { by: -.78, brx: 1.55, rhy: .98, rhx: 0, lhx: .4, lhy: .4, fp: 1, nrx: -.5 }, 1]]),
  tackle: kf([[0, { hy: -.18, srx: .5, hrx: .3, ax: .5, ay: -.1, az: .7 }, 3], [.14, { by: -.15, brx: .8, hy: -.1, ax: .15, ay: .2, az: .95, fz: -.35, fp: .9, nrx: -.5 }, 3], [.34, { by: -.6, brx: 1.4, ax: -.1, ay: .4, az: .8, fp: 1, lfy: .15, nrx: -.6 }, 3], [.7, { by: -.76, brx: 1.55, ax: .1, ay: .7, az: .5, fp: 1, nrx: -.3 }, 3], [1.1, { by: -.77, brx: 1.55, ax: .2, ay: .6, az: .3, fp: 1 }]]),
  hit: kf([[0, { hy: -.2, srx: .3, sry: .4, lhx: -.1, lhy: -.35, lhz: .5, rhx: .2, rhy: -.5, rhz: -.2 }, 3], [.1, { hy: -.1, srx: .55, sry: -.5, hrx: .2, lhx: .2, lhy: -.3, lhz: -.2, rhx: -.1, rhy: -.2, rhz: .6, lfz: .5, rfz: -.45, rfp: .8 }, 7], [.3, { hy: -.18, srx: .5, sry: -.3, ax: .3, ay: -.4, az: .5, lfz: .4, rfz: -.4 }, 7], [.6, { srx: .1, az: .2 }]]),
  fallF: kf([[0, { srx: .3, ...TUCK, lhx: .4, lhy: -.2, lhz: .3 }, 5], [.16, { brx: .7, by: -.18, srx: .1, ...TUCK, lhx: .4, lhy: .4, lhz: .6, lfy: .3, lfz: -.4, rfz: -.1, fp: .8, nrx: -.5 }, 7], [.38, { brx: 1.45, by: -.68, ...TUCK, lhx: .5, lhy: .6, lhz: .3, lfy: .5, lfz: -.3, fp: 1, nrx: -.4 }, 3], [.52, { brx: 1.62, by: -.8, ...TUCK, lhx: .6, lhy: .6, lhz: .1, lfy: .1, fp: 1 }, 3], [1, { brx: 1.57, by: -.78, ...TUCK, lhx: .6, lhy: .5, lhz: .1, fp: 1 }, 4]]),
  fallB: kf([[0, { srx: -.2, ax: .3, ay: -.2, az: .6 }, 5], [.18, { brx: -.7, by: -.18, srx: .4, ax: .6, ay: .1, az: .6, fy: .25, fz: .4, nrx: .4 }, 7], [.4, { brx: -1.45, by: -.7, srx: .2, ax: .8, ay: .1, az: .2, fy: .3, fz: .5, nrx: .3 }, 3], [.58, { brx: -1.6, by: -.82, ax: .9, ay: 0, az: 0, lfy: .2, lfz: .4, rfz: .1 }, 3], [1.1, { brx: -1.57, by: -.8, ax: .8, ay: -.1, lfy: .15, lfz: .3 }, 4]]),
  fallS: kf([[0, { srz: .2, ...TUCK }, 5], [.18, { brz: .8, by: -.2, srx: .2, ...TUCK, lhx: .7, lhy: .3, lhz: .3, lfy: .3, lfx: .3, nrz: -.4 }, 7], [.4, { brz: 1.45, by: -.7, ...TUCK, lhx: .5, lhy: .7, lfy: .3, lfx: .2, rfz: .3 }, 3], [.55, { brz: 1.62, by: -.8, ...TUCK, lhx: .4, lhy: .7, rfz: .3 }, 3], [1, { brz: 1.57, by: -.78, ...TUCK, lhx: .3, lhy: .5, rfz: .3 }, 4]]),
  flip: kf([[0, { srx: .3, ...TUCK }, 5], [.2, { brx: 1.6, by: .35, srx: .5, ...TUCK, lhx: .7, lhy: .5, fy: .4, fz: .2 }, 7], [.42, { brx: 3.6, by: .2, srx: .5, ...TUCK, lhx: .7, lhy: .5, fy: .4, fz: .3 }, 7], [.62, { brx: 4.7, by: -.74, ax: .8, ay: .2, lfy: .3, lfz: .4 }, 3], [.75, { brx: 4.55, by: -.7, ax: .8, ay: .1, lfy: .2, lfz: .4 }, 3], [1.2, { brx: 4.71, by: -.8, ax: .8, ay: 0 }, 4]]),
  getup: kf([[0, { brx: 1.57, by: -.78, ay: .3, ax: .4, az: .4, fp: 1 }, 4], [.3, { brx: .9, by: -.55, srx: .2, ay: -.5, az: .6, lfy: .3, lfz: .4, rfz: -.2, fp: .5 }, 3], [.6, { brx: .2, by: -.1, hy: -.3, srx: .4, ay: -.6, az: .4, lfz: .25, rfz: -.25 }, 3], [.85, {}, 0]]),
  getupB: kf([[0, { brx: -1.57, by: -.8, ax: .8, ay: -.1, lfy: .15, lfz: .3 }, 4], [.35, { brx: -.7, by: -.55, srx: .6, ay: -.6, az: -.3, ax: .5, fz: .5, fy: .2 }, 3], [.65, { brx: 0, by: 0, hy: -.4, srx: .5, ay: -.5, az: .5 }, 3], [.9, {}, 0]]),
  juke: kf([[0, { hy: -.16, hrz: .3, srz: -.2, lfx: .5, ...TUCK, lhx: .5, lhy: -.3, lhz: .3 }, 3], [.14, { hy: -.22, hx: -.12, hrz: -.35, srz: .3, sry: .4, rfx: .7, lfx: .1, ...TUCK, lhx: .7, lhy: -.1, lhz: .2 }, 3], [.34, { hy: -.06, ...TUCK, lhx: .3, lhy: -.6, lhz: .3, lfz: .3, rfz: -.3 }, 3]]),
  spin: kf([[0, { hy: -.14, srx: .2, ...TUCK, lhx: -.1, lhy: -.5, lhz: .4 }, 3], [.4, { hy: -.14, srx: .2, bry: TAU, ...TUCK, lhx: -.1, lhy: -.5, lhz: .4, lfz: .2, rfz: -.2 }, 3]], { lin: 1, spin: 1 }),
  stiff: kf([[0, { srx: .25, sry: -.3, ...TUCK, lhx: .2, lhy: -.2, lhz: .3, lfz: .3, rfz: -.3 }, 3], [.1, { srx: .2, sry: -.6, ...TUCK, lhx: .75, lhy: .12, lhz: .62, lex: 1, ley: -.5, lez: 0, lfz: -.2, rfz: .3 }, 7], [.38, { srx: .2, sry: -.55, ...TUCK, lhx: .75, lhy: .12, lhz: .62, lex: 1, ley: -.5, lez: 0, lfz: .3, rfz: -.3 }, 3], [.5, { ...TUCK, srx: .2 }]]),
  truck: kf([[0, { hy: -.2, srx: .6, hrx: .3, ...TUCK, lhx: -.05, lhy: -.35, lhz: .5, lfz: .3, rfz: -.3, nrx: .2 }, 3], [.4, { hy: -.16, srx: .65, hrx: .35, sry: -.4, ...TUCK, lhx: -.05, lhy: -.3, lhz: .6, lfz: -.3, rfz: .4, nrx: .1 }, 7]]),
  hurdle: kf([[0, { hy: -.2, srx: .4, ...TUCK, lhy: -.4, lhz: -.4 }, 3], [.18, { hy: .12, srx: .25, ...TUCK, lhx: .7, lhy: .1, lhz: .3, lfy: .75, lfz: .7, rfy: .5, rfz: -.7, rfp: .8 }, 7], [.42, { hy: .08, srx: .3, ...TUCK, lhx: .8, lhy: .1, lhz: 0, lfy: .55, lfz: .6, rfy: .7, rfz: -.2, rfp: .6 }, 7], [.6, { hy: -.18, srx: .3, ...TUCK, lfz: .3, rfz: -.3 }, 3]]),
  stumble: kf([[0, { srx: .7, hrx: .3, hy: -.2, ax: .6, ay: -.1, az: .4, lfz: .4, rfz: -.4 }, 5], [.2, { srx: .9, hrx: .4, hy: -.3, ax: .7, ay: .1, az: .3, lfz: -.4, rfz: .5 }, 7], [.4, { srx: .6, hrx: .3, hy: -.22, ax: .6, ay: -.2, az: .5, lfz: .5, rfz: -.4 }, 5], [.6, { srx: .2, az: .2 }]]),
  block: kf([[0, { hy: -.2, srx: .35, ax: .02, ay: -.05, az: .75, ex: .8, ey: -.6, ez: -.3, lfz: .25, rfz: -.3, fx: .15 }, 3], [.3, { hy: -.24, srx: .4, sry: .1, ax: .04, ay: .02, az: .78, ex: .8, ey: -.6, ez: -.3, lfz: -.2, rfz: .25, fx: .15 }, 3], [.6, { hy: -.2, srx: .35, ax: .02, ay: -.05, az: .75, ex: .8, ey: -.6, ez: -.3, lfz: .25, rfz: -.3, fx: .15 }, 3]], { loop: 1 }),
  kick: kf([[0, { lfz: .2, rfz: -.3, srx: .1, ax: .5, ay: -.4 }], [.2, { hy: -.08, hry: .3, lfz: .25, rfz: -.75, rfy: .55, rfp: .9, srx: .1, lhx: .7, lhy: .1, rhx: .4, rhy: -.4, rhz: -.3 }, 3], [.34, { hy: -.02, hry: -.3, lfz: 0, rfz: .7, rfy: .3, srx: -.05, lhx: .7, lhy: 0, rhx: .5, rhy: -.2, rhz: -.3 }, 7], [.5, { hy: .02, hry: -.5, lfz: -.1, lfp: .5, rfz: .85, rfy: 1.0, srx: .1, lhx: .5, lhy: 0, lhz: .5, rhx: .6, rhy: -.2, rhz: -.4 }, 7], [.85, {}, 1]]),
  punt: kf([[0, { ax: -.05, ay: -.5, az: .7, srx: .15 }], [.25, { ax: -.05, ay: -.6, az: .8, srx: .2, lfz: .35, rfz: -.7, rfy: .4, rfp: .8 }, 3], [.42, { ax: .7, ay: 0, az: .1, srx: -.12, rfz: .8, rfy: .6 }, 7], [.6, { ax: .8, ay: .2, srx: -.15, lfp: .6, lfy: .05, rfz: .75, rfy: 1.2 }, 7], [.95, {}, 1]]),
  hold: kf([[0, { hy: -.45, srx: .7, ax: .1, ay: -.75, az: .55, lfz: .3, rfz: -.3, rfp: .8 }], [2, { hy: -.45, srx: .7, ax: .1, ay: -.75, az: .55, lfz: .3, rfz: -.3, rfp: .8 }]]),
  // --- stances ---
  st_qb: kf([[0, { hy: -.13, srx: .16, ax: -.12, ay: -.55, az: .55, fx: .16, nrx: -.1 }], [.9, { hy: -.16, srx: .2, ax: -.12, ay: -.5, az: .58, fx: .16, nrx: -.12 }], [1.8, { hy: -.13, srx: .16, ax: -.12, ay: -.55, az: .55, fx: .16, nrx: -.1 }]], { loop: 1 }),
  st_wr: kf([[0, { hy: -.16, srx: .42, lfz: .32, rfz: -.36, rfp: .5, ay: -.72, az: .1, lhz: .3, rhz: -.1, nrx: -.38 }], [1.1, { hy: -.19, srx: .46, lfz: .32, rfz: -.36, rfp: .5, ay: -.72, lhz: .25, rhz: 0, nrx: -.42 }], [2.2, { hy: -.16, srx: .42, lfz: .32, rfz: -.36, rfp: .5, ay: -.72, lhz: .3, rhz: -.1, nrx: -.38 }]], { loop: 1 }),
  st_line: kf([[0, { hy: -.34, hz: -.12, hrx: .55, srx: .62, rhx: -.02, rhy: -.78, rhz: .5, lhx: .1, lhy: -.3, lhz: .4, fx: .2, lfz: .2, rfz: -.28, rfp: .5, nrx: -1.05 }, 3], [1.3, { hy: -.36, hz: -.12, hrx: .57, srx: .63, rhx: -.02, rhy: -.78, rhz: .5, lhx: .1, lhy: -.3, lhz: .4, fx: .2, lfz: .2, rfz: -.28, rfp: .5, nrx: -1.05 }, 3], [2.6, { hy: -.34, hz: -.12, hrx: .55, srx: .62, rhx: -.02, rhy: -.78, rhz: .5, lhx: .1, lhy: -.3, lhz: .4, fx: .2, lfz: .2, rfz: -.28, rfp: .5, nrx: -1.05 }, 3]], { loop: 1 }),
  st_center: kf([[0, { hy: -.3, hz: -.1, hrx: .6, srx: .7, ax: -.14, ay: -.85, az: .42, fx: .24, nrx: -1.05 }, 3], [2, { hy: -.31, hz: -.1, hrx: .6, srx: .7, ax: -.14, ay: -.85, az: .42, fx: .24, nrx: -1.05 }, 3]], { loop: 1 }),
  st_db: kf([[0, { hy: -.17, srx: .28, ax: .32, ay: -.55, az: .32, fx: .2, nrx: -.2, hrz: .04 }], [.55, { hy: -.21, srx: .3, ax: .34, ay: -.5, az: .35, fx: .2, nrx: -.22, hrz: -.04 }], [1.1, { hy: -.17, srx: .28, ax: .32, ay: -.55, az: .32, fx: .2, nrx: -.2, hrz: .04 }]], { loop: 1 }),
  // --- acting ---
  idle: kf([[0, { hrz: .03, ax: .18, ay: -.88 }], [1.4, { hy: -.015, hrz: .03, srx: .035, ax: .21, ay: -.86, nry: .08 }], [2.8, { hrz: -.03, ax: .18, ay: -.88 }], [4.2, { hy: -.015, hrz: -.03, srx: .035, ax: .21, ay: -.86, nry: -.1 }], [5.6, { hrz: .03, ax: .18, ay: -.88 }]], { loop: 1 }),
  talk: kf([[0, { rhx: .15, rhy: -.35, rhz: .55, nrx: .05 }, 2], [.35, { rhx: .35, rhy: -.2, rhz: .6, nrx: -.08, srz: .04 }, 0], [.75, { rhx: .1, rhy: -.4, rhz: .5, lhx: .3, lhy: -.35, lhz: .5, nry: .12 }, 5], [1.2, { rhx: .4, rhy: -.3, rhz: .5, lhx: .4, lhy: -.3, lhz: .5, nrx: -.06, nry: -.1 }, 1], [1.6, { rhx: .15, rhy: -.35, rhz: .55, nrx: .05 }, 2]], { loop: 1 }),
  point: kf([[0, {}], [.25, { rhx: .05, rhy: .05, rhz: .98, rex: .8, sry: .25, lhx: .35, lhy: -.35, lhz: -.05, lex: 1, lez: 0 }, 2], [1.4, { rhx: .05, rhy: .08, rhz: .98, rex: .8, sry: .25, lhx: .35, lhy: -.35, lhz: -.05, lex: 1, lez: 0 }, 0]]),
  pointUp: kf([[0, {}], [.3, { rhx: .1, rhy: .8, rhz: .55, rex: .8, srx: -.12, nrx: -.55 }, 5], [2, { rhx: .1, rhy: .85, rhz: .5, rex: .8, srx: -.14, nrx: -.6 }, 5]]),
  shock: kf([[0, {}], [.12, { hy: .04, ax: .6, ay: .35, az: .3, srx: -.15, nrx: -.2, brow: 1 }, 7], [.5, { hy: -.05, ax: .55, ay: .25, az: .35, srx: -.1, nrx: -.2, brow: 1 }, 7], [1.6, { hy: -.05, ax: .5, ay: .2, az: .35, srx: -.1, nrx: -.25, brow: 1 }, 5]]),
  sad: kf([[0, { srx: .3, nrx: .4, ax: .08, ay: -.95, az: .18, brow: .8 }, 4], [2, { srx: .34, nrx: .45, ax: .08, ay: -.95, az: .2, brow: .8, nry: .1 }, 4], [4, { srx: .3, nrx: .4, ax: .08, ay: -.95, az: .18, brow: .8 }, 4]], { loop: 1 }),
  proud: kf([[0, { ax: .32, ay: -.42, az: 0, ex: 1, ez: -.2, ey: .1, srx: -.12, nrx: -.12, fx: .22 }, 6], [2, { ax: .32, ay: -.42, az: 0, ex: 1, ez: -.2, ey: .1, srx: -.16, nrx: -.14, fx: .22 }, 1], [4, { ax: .32, ay: -.42, az: 0, ex: 1, ez: -.2, ey: .1, srx: -.12, nrx: -.12, fx: .22 }, 6]], { loop: 1 }),
  think: kf([[0, { rhx: -.25, rhy: -.05, rhz: .5, rex: .6, rey: -1, rez: 0, lhx: -.35, lhy: -.45, lhz: .4, nrz: .12, nrx: .05 }, 6], [2, { rhx: -.25, rhy: -.03, rhz: .5, rex: .6, rey: -1, rez: 0, lhx: -.35, lhy: -.45, lhz: .4, nrz: -.05, nrx: -.12 }, 5], [4, { rhx: -.25, rhy: -.05, rhz: .5, rex: .6, rey: -1, rez: 0, lhx: -.35, lhy: -.45, lhz: .4, nrz: .12, nrx: .05 }, 6]], { loop: 1 }),
  wave: kf([[0, { rhx: .4, rhy: .7, rhz: .2, rex: 1, rey: -.4, rez: 0, nrz: .08 }, 1], [.25, { rhx: .1, rhy: .8, rhz: .2, rex: 1, rey: -.4, rez: 0, nrz: -.04 }, 1], [.5, { rhx: .4, rhy: .7, rhz: .2, rex: 1, rey: -.4, rez: 0, nrz: .08 }, 1]], { loop: 1 }),
  shrug: kf([[0, {}], [.2, { ax: .55, ay: -.4, az: .45, ex: .3, ey: -1, ez: 0, srx: -.05, nrz: .22, hy: -.02 }, 6], [1.2, { ax: .55, ay: -.36, az: .45, ex: .3, ey: -1, ez: 0, srx: -.05, nrz: .2, hy: -.02 }, 6], [1.5, {}]]),
  facepalm: kf([[0, {}], [.3, { rhx: -.42, rhy: .42, rhz: .5, rex: .8, rey: -.8, rez: .2, nrx: .4, srx: .15 }, 4], [2.4, { rhx: -.42, rhy: .4, rhz: .5, rex: .8, rey: -.8, rez: .2, nrx: .45, srx: .18 }, 4]]),
  crossed: kf([[0, { lhx: -.45, lhy: -.38, lhz: .42, rhx: -.4, rhy: -.46, rhz: .46, lex: 1, rex: 1, lez: 0, rez: 0, srx: -.05 }, 6], [2.5, { lhx: -.45, lhy: -.36, lhz: .42, rhx: -.4, rhy: -.44, rhz: .46, lex: 1, rex: 1, lez: 0, rez: 0, srx: -.08, nry: .15 }, 0], [5, { lhx: -.45, lhy: -.38, lhz: .42, rhx: -.4, rhy: -.46, rhz: .46, lex: 1, rex: 1, lez: 0, rez: 0, srx: -.05 }, 6]], { loop: 1 }),
  sit: kf([[0, { by: -.34, fz: .75, fy: .3, ay: -.6, az: .45, srx: .05 }, 0], [2, { by: -.34, fz: .75, fy: .3, ay: -.6, az: .45, srx: .08, nry: .1 }, 0], [4, { by: -.34, fz: .75, fy: .3, ay: -.6, az: .45, srx: .05 }, 0]], { loop: 1 }),
  floaty: kf([[0, { by: .1, brx: .15, ax: .7, ay: .1, az: .2, lfy: .25, lfz: .2, rfy: .1, rfz: -.3 }, 5], [1.6, { by: .2, brx: -.12, brz: .15, ax: .6, ay: .4, az: .3, lfy: .15, lfz: -.2, rfy: .3, rfz: .2 }, 2], [3.2, { by: .1, brx: .15, ax: .7, ay: .1, az: .2, lfy: .25, lfz: .2, rfy: .1, rfz: -.3 }, 5]], { loop: 1 }),
  cheer: kf([[0, { hy: -.12, ax: .4, ay: .3, az: .3 }, 1], [.22, { hy: .06, by: .16, ax: .3, ay: .92, az: .1, fp: .7 }, 7], [.45, { hy: -.12, ax: .4, ay: .3, az: .3 }, 1]], { loop: 1 }),
  // --- touchdown dances ---
  d_spike: kf([[0, { rhx: .3, rhy: .85, rhz: -.1, srx: -.2, hy: .02 }, 7], [.3, { rhx: .3, rhy: .9, rhz: -.2, srx: -.3, hy: .04, fp: .5 }, 7], [.45, { rhx: .05, rhy: -.7, rhz: .6, srx: .7, hy: -.25 }, 7], [.8, { ax: .7, ay: .2, srx: -.15, fx: .3 }, 7], [1.6, { ax: .75, ay: .5, srx: -.2, fx: .3 }, 1], [2.4, { ax: .5, ay: .85, srx: -.2, fx: .3 }, 7]]),
  d_floss: kf([[0, { hx: .1, lhx: .5, lhy: -.7, lhz: .25, rhx: -.4, rhy: -.7, rhz: -.3, hrz: .15 }, 1], [.18, { hx: -.1, lhx: -.4, lhy: -.7, lhz: .25, rhx: .5, rhy: -.7, rhz: .25, hrz: -.15 }, 1], [.36, { hx: .1, lhx: .5, lhy: -.7, lhz: -.3, rhx: -.4, rhy: -.7, rhz: .25, hrz: .15 }, 1], [.54, { hx: -.1, lhx: -.4, lhy: -.7, lhz: -.3, rhx: .5, rhy: -.7, rhz: -.3, hrz: -.15 }, 1], [.72, { hx: .1, lhx: .5, lhy: -.7, lhz: .25, rhx: -.4, rhy: -.7, rhz: -.3, hrz: .15 }, 1]], { loop: 1 }),
  d_robot: kf([[0, { lhx: .3, lhy: -.35, lhz: .6, rhx: .4, rhy: .3, rhz: .3, rex: 1, rey: -.6, sry: .4 }, 3], [.3, { lhx: .3, lhy: -.35, lhz: .6, rhx: .4, rhy: .3, rhz: .3, rex: 1, rey: -.6, sry: .4 }, 3], [.36, { lhx: .4, lhy: .3, lhz: .3, rhx: .3, rhy: -.35, rhz: .6, lex: 1, ley: -.6, sry: -.4, nry: .4 }, 3], [.7, { lhx: .4, lhy: .3, lhz: .3, rhx: .3, rhy: -.35, rhz: .6, lex: 1, ley: -.6, sry: -.4, nry: .4 }, 3], [.76, { ax: .5, ay: -.2, az: .5, hy: -.15, nry: -.4 }, 3], [1.05, { ax: .5, ay: -.2, az: .5, hy: -.15, nry: -.4 }, 3], [1.12, { lhx: .3, lhy: -.35, lhz: .6, rhx: .4, rhy: .3, rhz: .3, rex: 1, rey: -.6, sry: .4 }, 3]], { loop: 1 }),
  d_flex: kf([[0, { ax: .55, ay: .35, az: .1, ex: 1, ey: -.8, ez: 0, srx: -.1, fx: .3, hy: -.08 }, 3], [.4, { ax: .42, ay: .3, az: .15, ex: 1, ey: -.8, ez: 0, srx: -.05, fx: .3, hy: -.14, sry: .3 }, 7], [.9, { ax: -.15, ay: -.35, az: .5, ex: 1, ey: 0, ez: -.2, srx: .3, fx: .3, hy: -.18 }, 7], [1.3, { ax: .55, ay: .35, az: .1, ex: 1, ey: -.8, ez: 0, srx: -.1, fx: .3, hy: -.08 }, 3]], { loop: 1 }),
  d_backflip: kf([[0, { hy: -.3, srx: .3, ay: -.6, az: -.5 }, 3], [.18, { hy: .05, by: .5, brx: -1, ay: .8, fp: .6 }, 7], [.42, { by: .9, brx: -3.4, srx: .7, ax: .2, ay: -.4, az: .6, fy: .6, fz: .5 }, 7], [.66, { by: .25, brx: -5.8, ax: .5, ay: .2 }, 7], [.78, { brx: -6.283, hy: -.3, srx: .3, ax: .6 }, 1], [1.3, { brx: -6.283, ax: .5, ay: .85, fx: .25 }, 7], [1.9, { brx: -6.283, ax: .5, ay: .85, fx: .25 }, 1]], { loop: 1, nowrap: 1 }),
  d_worm: kf([[0, { brx: 1.57, by: -.72, ay: -.3, az: .4, srx: -.5, fy: 0, fp: 1 }, 1], [.25, { brx: 1.57, by: -.6, ay: -.3, az: .4, srx: .4, hrx: .4, fz: -.1, fp: 1 }, 1], [.5, { brx: 1.57, by: -.74, ay: -.3, az: .5, srx: -.6, fz: -.5, fy: .2, fp: 1 }, 7], [.75, { brx: 1.57, by: -.72, ay: -.3, az: .4, srx: -.5, fp: 1 }, 1]], { loop: 1 }),
  d_disco: kf([[0, { rhx: .5, rhy: .85, rhz: .2, lhx: .35, lhy: -.4, lhz: 0, lex: 1, lez: 0, hx: -.08, hrz: -.15, nry: -.3 }, 1], [.32, { rhx: -.45, rhy: -.65, rhz: .4, lhx: .35, lhy: -.4, lhz: 0, lex: 1, lez: 0, hx: .08, hrz: .15, srx: .15 }, 6], [.64, { rhx: .5, rhy: .85, rhz: .2, lhx: .35, lhy: -.4, lhz: 0, lex: 1, lez: 0, hx: -.08, hrz: -.15, nry: -.3 }, 1]], { loop: 1 }),
  d_chicken: kf([[0, { ax: .3, ay: -.25, az: .05, ex: 1, ey: .3, ez: 0, hy: -.2, srx: .25, nrx: .15 }, 5], [.14, { ax: .3, ay: -.35, az: .05, ex: 1, ey: -.7, ez: 0, hy: -.26, srx: .3, nrx: -.2 }, 2], [.28, { ax: .3, ay: -.25, az: .05, ex: 1, ey: .3, ez: 0, hy: -.2, srx: .25, nrx: .15 }, 5]], { loop: 1 }),
  d_moonwalk: kf([[0, { lfz: .3, rfz: -.3, rfp: .9, hy: -.05, srx: .1, rhx: -.2, rhy: .45, rhz: .4, rex: 1, lhy: -.8, lhz: -.2, nrx: .3 }, 6], [.35, { lfz: -.25, rfz: .25, lfp: .9, hy: -.05, srx: .1, rhx: -.2, rhy: .45, rhz: .4, rex: 1, lhy: -.8, lhz: .2, nrx: .3 }, 6], [.7, { lfz: .3, rfz: -.3, rfp: .9, hy: -.05, srx: .1, rhx: -.2, rhy: .45, rhz: .4, rex: 1, lhy: -.8, lhz: -.2, nrx: .3 }, 6]], { loop: 1 }),
  d_row: kf([[0, { by: -.35, fz: .8, fy: .3, ax: 0, ay: -.1, az: .9, srx: .4 }, 1], [.45, { by: -.35, fz: .6, fy: .35, ax: .2, ay: -.35, az: .3, srx: -.35 }, 7], [.9, { by: -.35, fz: .8, fy: .3, ax: 0, ay: -.1, az: .9, srx: .4 }, 1]], { loop: 1 }),
  d_ufo: kf([[0, { by: .1, bry: 0, ax: .85, ay: .1, fy: .15 }, 7], [.8, { by: .45, bry: Math.PI, ax: .85, ay: .25, fy: .3 }, 5], [1.6, { by: .1, bry: TAU, ax: .85, ay: .1, fy: .15 }, 7]], { loop: 1, lin: 1 }),
};

const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m0 = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _e = new THREE.Euler(), _t = new THREE.Vector3();
// bind frames: primary = limb direction, secondary = bend pole
const frame = (dx, dy, dz, px, py, pz) => { const a = new THREE.Vector3(dx, dy, dz).normalize(), b = new THREE.Vector3(px, py, pz); b.addScaledVector(a, -b.dot(a)).normalize(); const c = new THREE.Vector3().crossVectors(a, b); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, c)).invert(); };
const BIND = { L: frame(ARM_DIR[0], ARM_DIR[1], 0, 0, 0, -1), R: frame(-ARM_DIR[0], ARM_DIR[1], 0, 0, 0, -1), leg: frame(0, -1, 0, 0, 0, 1) };
const aim = (out, dir, pole, inv) => { _x.copy(dir).normalize(); _y.copy(pole).addScaledVector(_x, -pole.dot(_x)); if (_y.lengthSq() < 1e-6) _y.set(0, 0, 1); _y.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).multiply(inv); };

export class Animator {
  constructor(ch) {
    this.ch = ch; this.pose = new Float32Array(base); this.from = new Float32Array(base); this.tgt = new Float32Array(base); this.tmp = new Float32Array(N);
    this.w = 1; this.fade = .15; this.clip = 'idle'; this.ct = Math.random() * 2; this.key = ''; this.phase = Math.random();
    this.speed = 0; this.dirX = 0; this.dirZ = 1; this.carry = false; this.stance = 'idle'; this.face = null; this.lookX = 0; this.lookY = 0; this.blink = Math.random() * 3; this.mood = 0; this.reach = null; this.reachW = 0; this.talking = 0; this.spring = [0, 0, 0, 0]; this.lean = 0; this.mirror = false; this.onDone = null; this.rate = 1;
  }
  play(name, { fade = .1, rate = 1, mirror = false, at = 0, onDone = null, hold = false } = {}) { if (!CLIPS[name]) return; this.action = name; this.ct = at; this.rate = rate; this.fadeIn(fade); this.mirror = mirror; this.onDone = onDone; this.holdEnd = hold; }
  stop(fade = .18) { if (this.action) { this.action = null; this.mirror = false; this.fadeIn(fade); } }
  setStance(s) { if (this.stance !== s) { this.stance = s; if (!this.action) this.fadeIn(.25); this.st = Math.random() * 2; } }
  fadeIn(f) { this.from.set(this.pose); this.w = 0; this.fade = Math.max(.001, f); }

  loco(o, dt) {
    const ch = this.ch, D = ch.D, sc = ch.scale, sp = this.speed / sc, L = D.upLen + D.loLen, r = clamp((sp - 1.2) / 6), walk = sp < 2;
    const stride = lerp(1.0, 3.1, clamp(sp / 8.5)) * (D.leg / .5), duty = lerp(.6, .3, clamp(sp / 5));
    this.phase = (this.phase + dt * sp / stride) % 1; const A = Math.min(stride * duty / 2 / L, .95);
    o.set(base);
    const dx = this.dirX, dz = this.dirZ, foot = (ph, X, Y, Z, PP) => {
      let z, y, p;
      if (ph < duty) { const u = ph / duty; z = lerp(A, -A, u); y = 0; p = u > .6 ? (u - .6) * 1.6 : u < .15 ? -(.15 - u) * 2 : 0; }
      else { const u = (ph - duty) / (1 - duty); z = lerp(-A, A, smooth(u)); y = Math.sin(u * Math.PI) ** .8 * lerp(.12, .52, r) * (u < .5 ? 1 : .8); p = lerp(.9, -.25, smooth(u * 1.1)) * lerp(.5, 1, r); }
      o[X] = base[X] * (1 - r * .7) + dx * z * (X === K.lfx ? 1 : -1); o[Y] = y; o[Z] = dz * z; o[PP] = p * Math.max(.25, dz);
    };
    foot(this.phase, K.lfx, K.lfy, K.lfz, K.lfp); foot((this.phase + .5) % 1, K.rfx, K.rfy, K.rfz, K.rfp);
    const a = this.phase * TAU, sw = Math.cos(a) * dz, bob = Math.sin(a * 2 + .6);
    o[K.hy] = -.05 - r * .05 + bob * lerp(.02, .055, r); o[K.hrx] = lerp(.03, .2, r) * dz; o[K.srx] = lerp(.03, .2, r) * dz + (dz < -.3 ? .3 : 0); o[K.hrz] = Math.sin(a) * .06 - dx * .1 * r; o[K.hry] = sw * .14 * r; o[K.sry] = -sw * lerp(.08, .36, r); o[K.nry] = sw * .2 * r; o[K.nrx] = -lerp(.03, .3, r) * dz; o[K.srz] = -dx * .12 * r - this.lean * .25;
    const arm = (s, X, Y, Z) => { o[X] = lerp(.17, .08, r) - Math.max(0, s) * .2 * r; o[Y] = lerp(-.88, -.5, r) + s * .26 * r; o[Z] = lerp(.05, .14, r) + s * lerp(.22, .58, r); };
    arm(-sw, K.lhx, K.lhy, K.lhz); arm(sw, K.rhx, K.rhy, K.rhz);
    if (dz < -.3 || Math.abs(dx) > .7) { o[K.lhx] = o[K.rhx] = .3; o[K.lhy] = o[K.rhy] = -.5; o[K.lhz] = o[K.rhz] = .35; }
    if (this.carry) { for (const k in TUCK) o[K[k]] = TUCK[k]; o[K.rhy] += sw * .04; }
    if (this.throwReady) { o[K.lhx] = -.1; o[K.lhy] = -.28; o[K.lhz] = .5; o[K.rhx] = -.1; o[K.rhy] = -.18; o[K.rhz] = .5; o[K.sry] *= .4; o[K.srx] = .06; }
  }

  update(dt, time) {
    const ch = this.ch, o = this.tgt; let mouth;
    const moving = this.speed > .35;
    if (this.action) {
      this.ct += dt * this.rate; const c = CLIPS[this.action];
      mouth = evalKf(c, this.ct, o);
      if (this.mirror) this.flip(o);
      if (!c.loop && this.ct >= c.dur && !this.holdEnd) { const f = this.onDone; this.onDone = null; const spun = c.spin; this.action = null; this.mirror = false; if (spun) { this.pose[K.bry] = 0; this.from[K.bry] = 0; } if (Math.abs(this.pose[K.brx]) > 4) this.pose[K.brx] -= Math.sign(this.pose[K.brx]) * TAU; this.fadeIn(.16); f?.(); }
    } else if (moving) { if (this.key !== 'run') { this.key = 'run'; this.fadeIn(.14); } this.loco(o, dt); }
    else {
      if (this.key !== 'st') { this.key = 'st'; this.fadeIn(.2); } this.st = (this.st ?? 0) + dt; mouth = evalKf(CLIPS[this.stance] ?? CLIPS.idle, this.st, o);
      if (this.carry && this.stance === 'idle') for (const k in TUCK) o[K[k]] = TUCK[k];
      if (this.throwReady) { o[K.lhx] = -.1; o[K.lhy] = -.28; o[K.lhz] = .5; o[K.rhx] = -.1; o[K.rhy] = -.18; o[K.rhz] = .5; }
    }
    this.w = Math.min(1, this.w + dt / this.fade); const p = this.w < 1 ? mixp(this.pose, this.from, o, smooth(this.w)) : (this.pose.set(o), this.pose);
    this.apply(p, dt); this.facial(dt, time, mouth);
  }
  flip(o) { for (const [a, b] of [['lhx', 'rhx'], ['lhy', 'rhy'], ['lhz', 'rhz'], ['lex', 'rex'], ['ley', 'rey'], ['lez', 'rez'], ['lfx', 'rfx'], ['lfy', 'rfy'], ['lfz', 'rfz'], ['lfp', 'rfp']]) { const t = o[K[a]]; o[K[a]] = o[K[b]]; o[K[b]] = t; } for (const k of ['hx', 'hry', 'hrz', 'sry', 'srz', 'nry', 'nrz', 'bry', 'brz']) o[K[k]] *= -1; }

  apply(p, dt) {
    const { ch } = this, B = ch.bones, D = ch.D, L = D.upLen + D.loLen, hipH = D.hips, dna = ch.dna;
    // whole-body transform (falls, flips, dives) around the hips
    _e.set(p[K.brx], p[K.bry], p[K.brz], 'YXZ'); ch.tilt.quaternion.setFromEuler(_e); _v.set(0, hipH, 0).applyQuaternion(ch.tilt.quaternion);
    ch.tilt.position.set(-_v.x, hipH - _v.y + p[K.by] * hipH, -_v.z);
    const float = dna.base === 'tail' ? .1 + Math.sin((this.ft = (this.ft ?? Math.random() * 6) + dt * 2.4)) * .04 : 0;
    B.hips.position.set(p[K.hx] * L, D.J.hips[1] + p[K.hy] * L + float, p[K.hz] * L); _e.set(p[K.hrx], p[K.hry], p[K.hrz], 'YXZ'); B.hips.quaternion.setFromEuler(_e);
    _e.set(p[K.srx] * .5, p[K.sry] * .45, p[K.srz] * .5, 'YXZ'); B.spine.quaternion.setFromEuler(_e); B.chest.quaternion.setFromEuler(_e.set(p[K.srx] * .5, p[K.sry] * .55, p[K.srz] * .5, 'YXZ'));
    B.neck.quaternion.setFromEuler(_e.set(p[K.nrx] * .4, p[K.nry] * .4, p[K.nrz] * .4, 'YXZ')); B.head.quaternion.setFromEuler(_e.set(p[K.nrx] * .6 + (this.headX ?? 0), p[K.nry] * .6 + (this.headY ?? 0), p[K.nrz] * .6, 'YXZ'));
    // arms
    const Ln = D.arm * 2, hold = this.reach && this.reachW > 0;
    if (hold) { ch.root.updateWorldMatrix(true, false); B.chest.updateWorldMatrix(true, false); _m0.copy(B.chest.matrixWorld).invert(); }
    for (const [k, s, o] of [['L', 1, K.lhx], ['R', -1, K.rhx]]) for (const n of dna.arms === 4 ? ['', '2'] : ['']) {
      const up = B['ua' + n + k], fo = B['fa' + n + k], S = up.userData.rest;
      _t.set(S.x + p[o] * s * Ln * (n ? 1.25 : 1), S.y + p[o + 1] * Ln * (n ? .85 : 1), S.z + p[o + 2] * Ln);
      if (hold && (this.reach.side ?? k) === k) { _v.copy(this.reach.pos).applyMatrix4(_m0); _v.x += s * .035; const lim = Ln * 1.0; _d.subVectors(_v, S); if (_d.length() > lim) _d.setLength(lim); _v.copy(S).add(_d); _t.lerp(_v, this.reachW); }
      _p.set(p[o + 3] * s, p[o + 4], p[o + 5]);
      this.ik(up, fo, S, _t, _p, D.arm, D.arm, BIND[k]);
    }
    // legs: feet are planted in body space, so they stay on the ground while hips move
    if (dna.base !== 'blob' && dna.base !== 'tail') {
      B.hips.updateMatrix(); _m0.copy(B.hips.matrix).invert(); _q2.copy(B.hips.quaternion).invert();
      for (const [k, s, o] of [['L', 1, K.lfx], ['R', -1, K.rfx]]) {
        const up = B['ul' + k], lo = B['ll' + k], ft = B['ft' + k], x0 = D.lx * s;
        const toe = Math.max(0, Math.sin(p[o + 3])) * .13;
        _t.set(x0 + p[o] * s * L, D.ankle + p[o + 1] * L + toe, p[o + 2] * L).applyMatrix4(_m0);
        _p.set(.12 * s, 0, 1).applyQuaternion(_q2);
        this.ik(up, lo, up.userData.rest, _t, _p, D.upLen, D.loLen, BIND.leg);
        _q.setFromEuler(_e.set(p[o + 3], p[o + 4] * s, 0, 'YXZ')).premultiply(_q2);
        _q3.copy(up.quaternion).multiply(lo.quaternion).invert(); ft.quaternion.copy(_q3.multiply(_q));
      }
      if (dna.base === 'wheel') { B.ftL.quaternion.setFromAxisAngle(_x.set(1, 0, 0), (this.wheel = (this.wheel ?? 0) + this.speed * dt * 5)); B.ftL.position.y = D.J.ftL[1] - D.J.llL[1]; B.ulL.quaternion.identity(); B.llL.quaternion.identity(); }
    } else { const w = Math.sin(this.ft ?? (this.ft = 0)); this.ft += dt * (3 + this.speed); B.ulL.rotation.set(-this.speed * .03 + w * .05, 0, 0); B.ulR.rotation.set(-this.speed * .03 - w * .05, 0, 0); }
    // secondary motion: ears, tails, wings
    const S = this.spring, acc = (p[K.hy] - (this.lhy ?? 0)) / Math.max(dt, .004); this.lhy = p[K.hy];
    const drive = clamp(this.speed * .05 + acc * .08, -.6, .8); S[1] += ((drive - S[0]) * 130 - S[1] * 9) * Math.min(dt, .033); S[0] += S[1] * Math.min(dt, .033); S[0] = clamp(S[0], -1, 1.2);
    this.wt = (this.wt ?? Math.random() * 9) + dt; const sway = Math.sin(this.wt * 2.3) * .1;
    B.earL.rotation.set(-S[0] * .55, 0, sway * .5 - S[0] * .1); B.earR.rotation.set(-S[0] * .55, 0, sway * .5 + S[0] * .1);
    B.tail1.rotation.set(S[0] * .4, sway * 2.2, 0); B.tail2.rotation.set(S[0] * .3, Math.sin(this.wt * 2.3 - .8) * .24, 0); B.tail3.rotation.set(S[0] * .3, Math.sin(this.wt * 2.3 - 1.6) * .3, 0);
    const fl = dna.extras?.includes('wings') ? Math.sin(this.wt * 46) * .5 : dna.extras?.includes('windKey') ? 0 : Math.sin(this.wt * 3) * .1 + S[0] * .5; B.wingL.rotation.set(0, -fl, 0); B.wingR.rotation.set(0, fl, 0);
    if (dna.extras?.includes('windKey')) B.wingL.rotation.z = this.wt * 2;
  }
  ik(up, lo, S, T, pole, a, b, bind) {
    _d.subVectors(T, S); let d = _d.length(); const mx = (a + b) * .998; if (d > mx) d = mx; if (d < .04) d = .04; _d.normalize();
    _s.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_s.lengthSq() < 1e-5) _s.set(0, 0, 1); _s.normalize();
    const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), s = Math.sqrt(1 - c * c);
    const ex = _d.x * c * a + _s.x * s * a, ey = _d.y * c * a + _s.y * s * a, ez = _d.z * c * a + _s.z * s * a;
    const lx = _d.x * d - ex, ly = _d.y * d - ey, lz = _d.z * d - ez, px = _s.x, py = _s.y, pz = _s.z;
    aim(up.quaternion, _v.set(ex, ey, ez), _t2.set(px, py, pz), bind); aim(lo.quaternion, _v.set(lx, ly, lz), _t2.set(px, py, pz), bind); lo.quaternion.premultiply(_q.copy(up.quaternion).invert());
  }
  facial(dt, time, mouth) {
    const u = this.ch.u, B = this.ch.bones; this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3.5;
    const bl = this.blink < .13 ? 1 : 0, f = this.face ?? {}; const lid = Math.max(bl, f.lid ?? .1);
    u.uFace.value.x += ((f.lx ?? this.lookX) - u.uFace.value.x) * Math.min(1, dt * 12); u.uFace.value.y += ((f.ly ?? this.lookY) - u.uFace.value.y) * Math.min(1, dt * 12);
    u.uFace.value.z += (lid - u.uFace.value.z) * Math.min(1, dt * 30); u.uLid.value += ((f.tilt ?? 0) - u.uLid.value) * Math.min(1, dt * 14);
    if (this.talking > 0) { this.talking -= dt; mouth = [2, 5, 0, 2, 1, 5][Math.floor(time * 11) % 6]; } else if (f.mouth !== undefined && !this.action) mouth = f.mouth;
    u.uFace.value.w = mouth ?? f.mouth ?? 0;
    const br = (f.brow ?? 0) + this.pose[K.brow], bt = f.tilt ?? 0, y = br * .07 * this.ch.D.hr / .385;
    B.browL.position.y = B.browL.userData.rest.y + y; B.browR.position.y = B.browR.userData.rest.y + y; B.browL.rotation.z = bt * .5; B.browR.rotation.z = -bt * .5;
  }
}
const _t2 = new THREE.Vector3();
export const FACES = {
  normal: { mouth: 0 }, happy: { mouth: 1, brow: .5 }, angry: { mouth: 3, tilt: 1, lid: .22, brow: -.5 }, sad: { mouth: 4, tilt: -.8, lid: .22 }, shock: { mouth: 5, brow: 1.4, lid: 0 }, smug: { mouth: 6, lid: .42, tilt: .35 }, sleepy: { mouth: 0, lid: .62 }, yell: { mouth: 7, brow: .8, lid: 0 }, focus: { mouth: 0, tilt: .8, lid: .18 }, worry: { mouth: 4, tilt: -1, brow: .8, lid: .05 }, worried: { mouth: 4, tilt: -1, brow: .8, lid: .05 },
};
