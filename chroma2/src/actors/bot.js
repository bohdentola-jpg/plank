// Bot brains: grid navigation + a small utility-style decision maker.
import * as THREE from 'three';
import { clamp, rand, chance, pick } from '../util.js';

const _v = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3();

export const BOT_NAMES = ['Blip', 'Mochi', 'Tidal', 'Zest', 'Pip', 'Drizzle', 'Kiki', 'Juno', 'Bix', 'Sprout', 'Glim', 'Rio', 'Taffy', 'Moss', 'Pico', 'Fizz', 'Lumen', 'Yuzu', 'Wren', 'Coco', 'Dot', 'Jinx', 'Nori', 'Suki', 'Bubbles', 'Marlo', 'Tango', 'Vee', 'Puddle', 'Ziggy'];

export const SKILL = {
  easy: { react: 0.65, aimErr: 0.16, fireChance: 0.65, think: 0.4, lead: 0.3, bomb: 0.08 },
  normal: { react: 0.38, aimErr: 0.085, fireChance: 0.85, think: 0.28, lead: 0.7, bomb: 0.16 },
  hard: { react: 0.2, aimErr: 0.045, fireChance: 1, think: 0.18, lead: 1, bomb: 0.25 },
};

// ------------------------------------------------------------------ nav grid
// A grid of 1 m cells with up to MAX_LAYERS standable surfaces per cell, so
// bots can path along a floor that runs under a bridge, a roof or a tunnel as
// well as across the deck above it. Node k = layer * N + cell; layer 0 is the
// topmost surface (on single-layer maps this is exactly the old heightfield).
const MAX_LAYERS = 4, CLEAR = 1.5;
export class NavGrid {
  constructor(level, bounds, cell = 1) {
    this.level = level;
    this.cell = cell;
    this.x0 = bounds.minX; this.z0 = bounds.minZ;
    this.w = Math.ceil((bounds.maxX - bounds.minX) / cell);
    this.h = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
    const N = this.N = this.w * this.h;
    const surf = [];
    const cols = new Array(N);
    let L = 1;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.x0 + (i + 0.5) * cell, z = this.z0 + (j + 0.5) * cell;
      const list = level.surfacesAt(x, z, CLEAR, surf).filter((e) => e.y > level.killY).slice(0, MAX_LAYERS);
      cols[j * this.w + i] = list.map((e) => ({ ...e }));
      L = Math.max(L, list.length);
    }
    this.L = L;
    const M = N * L;
    this.hgt = new Float32Array(M).fill(-Infinity);
    this.ceil = new Float32Array(M).fill(Infinity);
    this.solid = new Array(M);
    this.edge = new Uint8Array(M);
    this.count = new Uint8Array(N);
    for (let c = 0; c < N; c++) {
      const list = cols[c];
      this.count[c] = list.length;
      list.forEach((e, l) => { const k = l * N + c; this.hgt[k] = e.y; this.ceil[k] = e.ceil; this.solid[k] = e.solid; });
    }
    // corner variation => node straddles a ledge (compare the surface nearest in height)
    const near = (x, z, y) => {
      let best = null;
      for (const e of level.surfacesAt(x, z, CLEAR, surf)) if (best === null || Math.abs(e.y - y) < Math.abs(best - y)) best = e.y;
      return best;
    };
    for (let c = 0; c < N; c++) {
      const i = c % this.w, j = Math.floor(c / this.w);
      const x = this.x0 + (i + 0.5) * cell, z = this.z0 + (j + 0.5) * cell;
      for (let l = 0; l < this.count[c]; l++) {
        const k = l * N + c, y = this.hgt[k];
        let mn = Infinity, mx = -Infinity;
        for (const [ox, oz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
          const cy = near(x + ox * cell, z + oz * cell, y);
          if (cy === null) { mn = -Infinity; break; }
          mn = Math.min(mn, cy); mx = Math.max(mx, cy);
        }
        if (mx - mn > 0.6 || !Number.isFinite(mn)) this.edge[k] = 1;
        // cells next to the void are risky
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= this.w || jj >= this.h || !this.count[jj * this.w + ii]) { this.edge[k] = 2; break; }
        }
      }
    }
    this.maxIter = Math.min(16000, Math.max(6000, Math.round(M * 0.4)));
    this.open = new Float32Array(M);
    this.g = new Float32Array(M);
    this.parent = new Int32Array(M);
    this.stamp = new Uint32Array(M);
    this.closedStamp = new Uint32Array(M);
    this.run = 0;
  }

  // topmost node of the cell under (x, z)
  idx(x, z, clampToGrid = true) {
    let i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (!clampToGrid && (i < 0 || j < 0 || i >= this.w || j >= this.h)) return -1;
    i = clamp(i, 0, this.w - 1); j = clamp(j, 0, this.h - 1);
    return j * this.w + i;
  }
  // the node someone at (x, y, z) stands on (or is above)
  idxAt(x, y, z) {
    const c = this.idx(x, z);
    const n = this.count[c];
    for (let l = 0; l < n; l++) if (this.hgt[l * this.N + c] <= y + 0.6) return l * this.N + c;
    return n ? (n - 1) * this.N + c : c;
  }
  center(k, out) {
    const c = k % this.N, i = c % this.w, j = Math.floor(c / this.w);
    return out.set(this.x0 + (i + 0.5) * this.cell, this.hgt[k], this.z0 + (j + 0.5) * this.cell);
  }
  walkable(k) { return k >= 0 && Number.isFinite(this.hgt[k]); }

  // node reached by stepping from node a into cell c (highest surface we can
  // get onto without bumping our head), or -1
  into(a, c) {
    const ha = this.hgt[a], N = this.N;
    for (let l = 0, n = this.count[c]; l < n; l++) {
      const b = l * N + c, hb = this.hgt[b];
      if (hb > ha + 1.05) continue;
      if (this.ceil[b] < Math.max(ha, hb) + 1.25) continue;
      return b;
    }
    return -1;
  }

  step(a, b) {
    const dh = this.hgt[b] - this.hgt[a];
    if (!Number.isFinite(dh) || dh > 1.05) return -1;
    return dh > 0.5 ? 2.2 : 0;
  }

  // A* over 8-connected cells. Returns array of Vector3 (with .jump flag) or null.
  path(from, to, maxIter = this.maxIter) {
    let s = this.idxAt(from.x, from.y ?? 99, from.z), t = this.idxAt(to.x, to.y ?? 99, to.z);
    if (!this.walkable(t)) return null;
    if (!this.walkable(s)) s = this.nearestWalkable(s, from.y);
    if (s < 0) return null;
    const run = ++this.run;
    const W = this.w, N = this.N;
    const heap = [];
    const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const tc = t % N, tx = tc % W, tz = Math.floor(tc / W);
    const hfn = (k) => { const c = k % N, dx = Math.abs(c % W - tx), dz = Math.abs(Math.floor(c / W) - tz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    this.stamp[s] = run; this.g[s] = 0; this.parent[s] = -1;
    push(s, hfn(s));
    let iter = 0, found = false;
    while (heap.length && iter++ < maxIter) {
      const [, k] = pop();
      if (this.closedStamp[k] === run) continue;
      this.closedStamp[k] = run;
      if (k === t) { found = true; break; }
      const kc = k % N, ki = kc % W, kj = Math.floor(kc / W), hk = this.hgt[k];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ki + di, nj = kj + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= this.h) continue;
        const n = this.into(k, nj * W + ni);
        if (n < 0 || this.closedStamp[n] === run) continue;
        const extra = this.step(k, n);
        if (extra < 0) continue;
        if (di && dj) {
          const a = this.into(k, kj * W + ni), b = this.into(k, nj * W + ki);
          if (a < 0 || b < 0 || Math.abs(this.hgt[a] - hk) > 0.3 || Math.abs(this.hgt[b] - hk) > 0.3) continue;
        }
        const base = di && dj ? 1.414 : 1;
        const cost = base + extra + (this.edge[n] === 2 ? 2.5 : this.edge[n] ? 0.6 : 0);
        const g = this.g[k] + cost;
        if (this.stamp[n] !== run || g < this.g[n]) {
          this.stamp[n] = run; this.g[n] = g; this.parent[n] = k;
          push(n, g + hfn(n));
        }
      }
    }
    if (!found) return null;
    const out = [];
    for (let k = t; k !== -1; k = this.parent[k]) {
      const p = this.center(k, new THREE.Vector3());
      p.k = k;
      out.push(p);
    }
    out.reverse();
    for (let i = 1; i < out.length; i++) out[i].jump = out[i].y - out[i - 1].y > 0.45;
    return this.simplify(out);
  }

  // drop intermediate points on straight, flat runs
  simplify(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      const flat = Math.abs(b.y - a.y) < 0.05 && Math.abs(c.y - b.y) < 0.05;
      const dx1 = b.x - a.x, dz1 = b.z - a.z, dx2 = c.x - b.x, dz2 = c.z - b.z;
      const straight = Math.abs(dx1 * dz2 - dz1 * dx2) < 1e-6;
      if (!(flat && straight) || b.jump) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  nearestWalkable(k, y = 99) {
    const W = this.w, N = this.N, c = k % N;
    const ki = c % W, kj = Math.floor(c / W);
    for (let r = 1; r < 6; r++) {
      let best = -1, bd = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const ni = ki + di, nj = kj + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= this.h) continue;
        const nc = nj * W + ni;
        for (let l = 0; l < this.count[nc]; l++) {
          const n = l * N + nc;
          if (this.edge[n]) continue;
          const d = Math.abs(this.hgt[n] - y);
          if (d < bd) { bd = d; best = n; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  randomCell(filter, tries = 40) {
    for (let i = 0; i < tries; i++) {
      const c = Math.floor(Math.random() * this.N), n = this.count[c];
      if (!n) continue;
      const k = Math.floor(Math.random() * n) * this.N + c;
      if (this.edge[k] !== 2 && (!filter || filter(k))) return k;
    }
    return -1;
  }
}

// ------------------------------------------------------------------ bot brain
export class Bot {
  constructor(fighter, world, nav, skill = 'normal') {
    this.f = fighter;
    this.world = world;
    this.nav = nav;
    this.sk = SKILL[skill] || SKILL.normal;
    this.path = null; this.pi = 0;
    this.goal = null;
    this.mode = 'paint';
    this.thinkT = rand(0, 0.3);
    this.target = null; this.seenT = 0; this.reactT = 0;
    this.strafe = chance(0.5) ? 1 : -1; this.strafeT = 0;
    this.stuckT = 0; this.lastPos = new THREE.Vector3(); this.progressT = 0;
    this.sweep = rand(0, 6);
    this.aim = new THREE.Vector3();
    this.aimErr = new THREE.Vector3();
    this.errT = 0;
    this.goalT = 0;
    this.specialT = rand(2, 6);
    this.chargeHold = 0;
    this.prefer = preferredRange(fighter.weapon);
    this.tapT = 0; this.tapOn = false;
    this.homeZ = fighter.spawnPoint.z || (fighter.team === 1 ? -36 : 36);
    this.enemyBaseZ = -this.homeZ;
  }

  enemyVisible(e) {
    const f = this.f;
    _v.set(f.pos.x, f.pos.y + 1.2, f.pos.z);
    _e.set(e.pos.x, e.pos.y + e.hitHeight() * 0.6, e.pos.z);
    return this.world.level.visible(_v, _e);
  }

  findTarget() {
    const f = this.f;
    let best = null, bd = Infinity;
    const range = (this.prefer + 9) * (this.f.weapon.type === 'charger' || this.f.weapon.type === 'stringer' ? 1.2 : 1);
    const pref = this.plan?.prefer; // mode objective (e.g. the enemy ball carrier)
    if (pref && pref.alive && pref.team !== f.team && pref.pos.distanceTo(f.pos) < range * 1.3 && this.enemyVisible(pref)) return pref;
    for (const e of this.world.fighters) {
      if (!e.alive || e.team === f.team) continue;
      const d = e.pos.distanceTo(f.pos);
      if (d > range) continue;
      // submerged & still enemies are hard to spot; camouflaged ones only up close
      // (a glowing ball carrier can't hide)
      const glow = this.world.rules?.ball?.carrier === e;
      if (!glow && e.submerged && Math.hypot(e.vel.x, e.vel.z) < 4 && d > 4) continue;
      if (!glow && e.camoT > 0 && d > 2.5) continue;
      if (d < bd && this.enemyVisible(e)) { bd = d; best = e; }
    }
    return best;
  }

  ownerAround(p) {
    const r = this.world.level.groundAt(p.x, p.z, p.y + 0.5, 0.05, 0.8); // the surface at p's height (floors under bridges too)
    if (!r.solid?.sideFace?.top) return -1;
    _t.set(p.x, r.y, p.z);
    return this.world.paint.ownerAt(r.solid.sideFace.top, _t);
  }

  pickPaintGoal() {
    const f = this.f, nav = this.nav;
    let best = -1, bs = -Infinity;
    for (let i = 0; i < 24; i++) {
      const k = nav.randomCell();
      if (k < 0) continue;
      nav.center(k, _t);
      const d = _t.distanceTo(f.pos);
      if (d < 5 || d > 34) continue;
      const own = this.ownerAround(_t);
      let s = own === f.team ? -6 : own === 0 ? 4 : 6;
      // advance toward enemy side but not into their base
      const prog = (_t.z - this.homeZ) / (this.enemyBaseZ - this.homeZ);
      s += clamp(prog, 0, 0.8) * 5 - (prog > 0.85 ? 8 : 0);
      s -= d * 0.08;
      s += rand(0, 3);
      if (s > bs) { bs = s; best = k; }
    }
    if (best < 0) return false;
    return this.goTo(nav.center(best, new THREE.Vector3()));
  }

  pickRefillGoal() {
    const f = this.f, nav = this.nav;
    let best = null, bd = Infinity;
    for (let i = 0; i < 30; i++) {
      const k = nav.randomCell();
      if (k < 0) continue;
      nav.center(k, _t);
      const d = _t.distanceTo(f.pos);
      if (d > 16) continue;
      if (this.ownerAround(_t) === f.team && d < bd) { bd = d; best = _t.clone(); }
    }
    if (!best) {
      // fall back toward base
      best = new THREE.Vector3(f.pos.x * 0.5, f.pos.y, this.homeZ * 0.8);
    }
    return this.goTo(best);
  }

  goTo(p) {
    const path = this.nav.path(this.f.pos, p);
    if (!path || path.length < 2) return false;
    this.path = path; this.pi = 1; this.goal = p.clone(); this.goalT = 0;
    return true;
  }

  update(dt) {
    const f = this.f, w = this.world, I = f.intent;
    I.jump = false; I.sub = false; I.special = false; I.firePressed = false; I.zip = false;
    if (!f.alive) { this.path = null; this.target = null; I.fire = false; return; }
    if (!w.combatOn) { I.mx = I.mz = 0; I.fire = false; I.goo = false; return; }
    this.thinkT -= dt;
    this.goalT += dt;
    if (this.thinkT <= 0) {
      this.thinkT = this.sk.think * rand(0.8, 1.2);
      const t = this.findTarget();
      if (t !== this.target) { this.reactT = t ? this.sk.react * rand(0.7, 1.3) : 0; this.target = t; }
      if (t) this.seenT = 0;
      const prev = this.mode;
      // battle-mode objective (Zone Clash / Hue Hoops); null in Turf Rush
      const plan = this.plan = w.rules?.botPlan ? w.rules.botPlan(this) : null;
      if (plan?.carry) this.mode = 'carry';
      else if (plan?.key === 'ball' && !(this.target && this.target.pos.distanceTo(f.pos) < 4)) this.mode = 'objective'; // loose ball beats a refill (and most fights)
      else if (f.ink < Math.max(0.14, f.weapon.type === 'charger' || f.weapon.type === 'stringer' ? f.weapon.ink : 0) && !(this.target && f.weapon.type === 'roller' && f.ink > 0.05)) this.mode = 'refill';
      else if (this.mode === 'refill' && f.ink < 0.85 && !(this.target && this.target.pos.distanceTo(f.pos) < 5)) this.mode = 'refill';
      else if (this.target && !(plan?.urgent && this.target !== plan.prefer && this.target.pos.distanceTo(f.pos) > 6)) this.mode = f.hp < 35 && f.ink < 0.3 ? 'retreat' : 'fight';
      else if (plan?.urgent) this.mode = 'objective';
      else this.mode = 'paint';
      if (this.mode !== prev) { this.path = null; }
      if (plan && plan.key !== this.planKey) { this.planKey = plan.key; if (this.mode === 'paint') this.path = null; }
      this.direct = null;
      if ((this.mode === 'carry' || this.mode === 'objective') && plan.goal) {
        if (!this.path || this.pi >= this.path.length || this.goalT > 3 || !this.goal || this.goal.distanceTo(plan.goal) > 1.5) {
          if (!this.goTo(plan.goal)) { this.path = null; this.direct = plan.goal; }
        }
      } else if (this.mode === 'carry') this.path = null;
      if (this.mode === 'paint' && plan?.goal && (!this.path || this.pi >= this.path.length || this.goalT > 7) && !(plan.keep && this.path)) { if (!this.goTo(plan.goal)) this.pickPaintGoal(); }
      else if (this.mode === 'paint' && plan?.keep && !plan.goal) { /* already in the objective area: paint around */ }
      else if (this.mode === 'paint' && (!this.path || this.pi >= this.path.length || this.goalT > 9)) this.pickPaintGoal();
      if (this.mode === 'refill' && (!this.path || this.pi >= this.path.length) && this.ownerAround(f.pos) !== f.team) this.pickRefillGoal();
      if (this.mode === 'retreat' && !this.path) this.goTo(new THREE.Vector3(f.pos.x * 0.6, 0, this.homeZ * 0.85));
      if (this.mode === 'fight') this.planFight();
      // special
      if (f.specialReady) {
        this.specialT -= this.sk.think;
        if (this.specialT <= 0 && (this.target || chance(0.15))) { I.special = true; this.specialT = rand(1, 4); }
      }
    }
    this.reactT -= dt;
    // ---- movement along path
    let mx = 0, mz = 0;
    if (this.path && this.pi < this.path.length) {
      const wp = this.path[this.pi];
      const dx = wp.x - f.pos.x, dz = wp.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < (this.pi === this.path.length - 1 ? 0.8 : 0.55)) this.pi++;
      else {
        mx = dx / d; mz = dz / d;
        if (wp.jump && d < 1.6 && f.onGround && wp.y - f.pos.y > 0.4) I.jump = true;
      }
    } else if (this.direct) {
      const dx = this.direct.x - f.pos.x, dz = this.direct.z - f.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.6) { mx = dx / d; mz = dz / d; if (this.direct.y - f.pos.y > 0.6 && f.onGround && d < 2) I.jump = true; }
    }
    // ---- stuck handling
    this.progressT += dt;
    if (this.progressT > 1.0) {
      const moved = this.lastPos.distanceTo(f.pos);
      if ((mx || mz) && moved < 0.5) {
        this.stuckT++;
        I.jump = true;
        if (this.stuckT > 2) { this.path = null; this.stuckT = 0; this.goalT = 99; }
      } else this.stuckT = 0;
      this.lastPos.copy(f.pos);
      this.progressT = 0;
    }
    // ---- behaviour per mode
    let fire = false, goo = false;
    const type = f.weapon.type;
    if (this.mode === 'fight' && this.target && this.target.alive) {
      const e = this.target;
      const dist = e.pos.distanceTo(f.pos);
      // strafe around the preferred distance
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafeT = rand(0.6, 1.6); if (chance(0.5)) this.strafe *= -1; if (chance(0.15) && f.onGround) I.jump = true; }
      const ex = (e.pos.x - f.pos.x) / (dist || 1), ez = (e.pos.z - f.pos.z) / (dist || 1);
      let adv = dist > this.prefer + 1.5 ? 1 : dist < this.prefer - 2 ? -0.8 : 0;
      if (type === 'roller' || type === 'brush' || type === 'splatana' || type === 'mallet') adv = 1;
      if (!this.path || this.pi >= this.path.length) { mx = ex * adv - ez * this.strafe * 0.8; mz = ez * adv + ex * this.strafe * 0.8; }
      // aim with lead + error
      const lead = type === 'charger' ? 0 : dist / 30 * this.sk.lead;
      this.errT -= dt;
      if (this.errT <= 0) {
        this.errT = rand(0.2, 0.5);
        const m = this.sk.aimErr * dist;
        this.aimErr.set(rand(-m, m), rand(-m, m) * 0.6, rand(-m, m));
      }
      this.aim.set(e.pos.x + e.vel.x * lead, e.pos.y + e.hitHeight() * 0.55 + e.vel.y * lead * 0.5, e.pos.z + e.vel.z * lead).add(this.aimErr);
      const canShoot = this.reactT <= 0 && dist < this.prefer + 7;
      fire = this.fireFor(type, canShoot, dist, dt);
      if (type === 'charger' || type === 'stringer' || type === 'splatling') { if (f.charging) { mx *= 0.3; mz *= 0.3; } }
      if ((type === 'roller' || type === 'brush') && dist > 3.2 && dist < 6.5 && canShoot && f.flickCd <= 0 && chance(0.08)) fire = true;
      // dualies dodge-roll sideways now and then
      if (type === 'dualies' && canShoot && f.onGround && f.dodges < (f.weapon.maxDodges || 2) && chance(dt * 0.8)) { I.jump = true; mx = -ez * this.strafe; mz = ex * this.strafe; }
      // bombs
      if (dist > 5 && dist < 13 && f.ink > 0.8 && chance(this.sk.bomb * dt * 2)) I.sub = true;
    } else {
      // painting / travelling: aim at the floor ahead and sweep
      this.sweep += dt * (type === 'charger' ? 1.2 : 3.2);
      const yaw = Math.atan2(mx || Math.sin(f.yaw), mz || Math.cos(f.yaw)) + Math.sin(this.sweep) * 0.6;
      const reach = type === 'charger' ? 16 : type === 'blaster' ? 8 : type === 'hose' ? f.weapon.hoseRange * 0.7 : type === 'ringer' ? 6 : 5;
      const pa = this.plan?.aim;
      if (pa && this.mode !== 'carry' && pa.distanceToSquared(f.pos) < 81) this.aim.set(pa.x + Math.sin(this.sweep * 1.7) * 0.8, pa.y, pa.z + Math.cos(this.sweep * 1.3) * 0.8);
      else this.aim.set(f.pos.x + Math.sin(yaw) * reach, f.pos.y, f.pos.z + Math.cos(yaw) * reach);
      const aheadOwn = this.ownerAround(this.aim) === f.team;
      const hereOwn = f.surface === f.team;
      if (this.mode === 'carry') {
        goo = hereOwn && !this.plan?.walk; // swim / lurk in our ink with the ball (it still glows), unless the mode wants a walk
      } else if (this.mode === 'refill') {
        goo = hereOwn || (f.ink < 0.02);
        if (hereOwn && f.ink < 0.85) { mx *= 0.2; mz *= 0.2; if (!this.path || this.pi >= this.path.length) { mx = 0; mz = 0; } }
      } else if (this.mode === 'retreat') {
        goo = true;
      } else {
        if (type === 'roller' || type === 'brush') fire = f.ink > 0.05 && !(hereOwn && aheadOwn && chance(0.6));
        else if (type === 'charger' || type === 'stringer') fire = !aheadOwn && f.ink > 0.3 ? this.chargeCycle(0.6) : false;
        else if (type === 'splatling') fire = (!aheadOwn || f.spray.n > 0) && f.ink > 0.15 ? this.chargeCycle(0.8) : false;
        else if (type === 'brella' || type === 'splatana') fire = !aheadOwn && f.ink > 0.1 && this.tap(dt);
        else if (type === 'mallet') fire = !aheadOwn && f.ink > 0.18 ? this.chargeCycle(1.0) : false;
        else fire = !aheadOwn && f.ink > 0.1;
        if (hereOwn && aheadOwn && !fire) goo = true;
        if (f.ink < 0.35 && hereOwn) goo = true;
      }
    }
    if (fire) goo = false;
    if (this.mode === 'carry') fire = false;
    // never walk off the map: check the cell we're heading into
    if (mx || mz) {
      const k = this.nav.idx(f.pos.x + mx * 0.9, f.pos.z + mz * 0.9, false);
      if (!this.nav.walkable(k) || this.nav.edge[k] === 2 && !this.path) { if (!this.nav.walkable(k)) { mx = -mx * 0.3; mz = -mz * 0.3; this.path = null; } }
    }
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    I.mx = mx; I.mz = mz;
    I.goo = goo;
    I.fire = fire;
    if (this.plan) w.rules?.botFrame?.(this, dt); // fine control for mode moves (dunks)
    // aim angles
    _v.set(f.pos.x, f.pos.y + 1.2, f.pos.z);
    _e.subVectors(this.aim, _v);
    const hd = Math.hypot(_e.x, _e.z);
    I.aimYaw = Math.atan2(_e.x, _e.z);
    I.aimPitch = Math.atan2(_e.y, hd);
    // tongue zip along the route now and then: a long clear stretch, or a way out of trouble
    if (!I.zip && f.zipCd <= 0 && !f.zip && w.zipOn !== false && f.ink > 0.3 && this.path && this.mode !== 'fight' && (this.zipT = (this.zipT ?? rand(1, 5)) - dt) <= 0) {
      this.zipT = rand(0.6, 1.4);
      for (let i = Math.min(this.path.length - 1, this.pi + 8); i > this.pi; i--) {
        const p = this.path[i], d = p.distanceTo(f.pos);
        if (d < 6.5 || d > 13) continue;
        _e.copy(p).setY(p.y + 0.25);
        if (!w.level.visible(_v, _e) || this.nav.edge[p.k]) continue;
        I.zip = true; I.goo = false; I.aimPoint = (I.aimPoint || new THREE.Vector3()).copy(p); this.pi = i; this.zipT = rand(2, 9);
        return;
      }
    }
    I.aimPoint = this.mode === 'fight' ? (I.aimPoint || new THREE.Vector3()).copy(this.aim) : null;
  }

  // press/release rhythm for tap weapons
  tap(dt, period = 0.12) {
    this.tapT -= dt;
    if (this.tapT <= 0) { this.tapT = period; this.tapOn = !this.tapOn; }
    return this.tapOn;
  }

  // hold to charge up to `cap`, then let go (release fires)
  chargeCycle(cap) {
    const f = this.f;
    if (f.spray.n > 0) return false;
    const limit = f.ink >= f.weapon.ink * (f.weapon.type === 'splatling' ? f.weapon.maxShots * 0.6 : 1) ? cap : 0.38;
    if (f.charging && f.charge >= limit) return false;
    return true;
  }

  fireFor(type, canShoot, dist, dt) {
    const f = this.f;
    if (!canShoot) return type === 'splatling' && f.charging ? f.charge < 0.4 : false;
    switch (type) {
      case 'charger': case 'stringer': {
        const cap = f.ink >= f.weapon.ink ? 0.98 : 0.39;
        const fire = f.charge < cap || this.chargeHold < 0.15;
        this.chargeHold = f.charge >= cap ? this.chargeHold + dt : 0;
        return fire;
      }
      case 'splatling': return this.chargeCycle(0.95);
      case 'roller': case 'brush': return dist < 3.2 || Math.random() < 0.05;
      case 'brella': return this.tap(dt, 0.15);
      case 'splatana': return dist < 4 ? this.tap(dt, 0.1) : false;
      case 'hose': return dist < f.weapon.hoseRange + 0.5;
      case 'ringer': return Math.random() < 0.75;
      case 'mallet': {
        // wind up while closing in, slam once they're in the splash ring
        const near = dist < f.weapon.reach + f.weapon.slamR * 0.75;
        if (!f.charging) return near || dist < 6;
        if (f.charge < (f.ink >= f.weapon.chargeInk ? 0.999 : 0.59)) return true;
        return !near;
      }
      default: return Math.random() < this.sk.fireChance + 0.1;
    }
  }

  planFight() {
    const f = this.f;
    if (!this.target) return;
    const dist = this.target.pos.distanceTo(f.pos);
    if (dist > this.prefer + 6 || ((f.weapon.type === 'roller' || f.weapon.type === 'brush' || f.weapon.type === 'splatana' || f.weapon.type === 'mallet') && dist > 2)) {
      if (!this.path || this.goalT > 1.2) this.goTo(this.target.pos);
    } else this.path = null;
  }
}

// how far from a target a CPU likes to fight with this weapon
export function preferredRange(d) {
  const base = { shooter: 7, dualies: 6, blaster: 6.5, slosher: 7, splatling: 13, brella: 5.5, roller: 1.5, brush: 1.5, charger: 19, stringer: 15, splatana: 2.2, hose: 6, ringer: 7, mallet: 1.8 }[d.type] || 7;
  switch (d.type) {
    case 'shooter': case 'dualies': return clamp(d.range * 0.65, 5, 10);
    case 'blaster': return clamp(d.range * 0.7, 4.5, 10);
    case 'splatling': return clamp(d.range * 0.86, 9, 16);
    case 'charger': case 'stringer': return clamp(d.maxRange * 0.58, 11, 24);
    case 'hose': return Math.max(3, d.hoseRange - 1.6);
    case 'ringer': return d.reachR * 0.72;
    default: return base;
  }
}

export function botNames(n, exclude = []) {
  const pool = BOT_NAMES.filter((x) => !exclude.includes(x));
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
export { pick };
