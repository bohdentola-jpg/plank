// Game state and systems: movement, neighbours, fishing, insects, digging, talk, projects, saving.
import { buildIsland, buildHome, G, PLANK, findPath, nearestWalkable, objectsNear, addToSpatial, removeFromSpatial } from './world.js';
import { ITEMS, FISH, BUGS, SHELLS, RELICS, FURNITURE, PROJECTS, sellPrice } from './data.js';
import { PEOPLE, ORDER, scheduleAt, tierOf } from './people.js';
import { TALK, FINALE, SIGNS, REASON } from './talk.js';
import { SEASON } from './art.js';
import * as audio from './audio.js';
import { rng, strHash, hash2, clamp, dist, dayKey, seasonOf, inHours, weighted, pick, TAU } from './util.js';

const SAVE_KEY = 'larkspur.save.v1';
const SLOTS = 20;
const STACK = 10;
const FACE_V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function newState() {
  return {
    v: 1, created: Date.now(), name: '', look: { skin: '#e8c4a0', hairStyle: 'short', hair: '#3b2a20', shirt: '#4f7a9a' },
    coins: 300, inv: new Array(SLOTS).fill(null), tools: { rod: false, net: false, shovel: false },
    journal: {}, friends: {}, flags: {}, projects: { bridge: 0, lanterns: 0, lighthouse: 0 },
    day: { key: '', taken: [], shook: {}, drops: [] }, home: { furniture: [{ id: 'f_bed', x: 8, y: 3 }, { id: 'f_table', x: 5, y: 4 }, { id: 'f_chair', x: 4, y: 4 }, { id: 'f_rug', x: 5, y: 5 }, { id: 'f_lantern', x: 1, y: 6 }] },
    pos: null, stats: { fish: 0, bugs: 0, sold: 0, gifts: 0 }, today: { key: '', fish: null, bug: null },
    settings: { music: 0.55, sfx: 0.8, voices: true, fast: false },
  };
}

function weatherFor(key, season) {
  const r = rng(strHash('wx' + key))();
  if (season === 'winter') return r < 0.3 ? 'snow' : r < 0.55 ? 'cloudy' : 'clear';
  return r < 0.2 ? 'rain' : r < 0.42 ? 'cloudy' : 'clear';
}

// ====================================================================== characters
class Player {
  constructor(g) {
    this.g = g;
    this.type = 'player';
    this.x = 31; this.y = 53; this.face = 'up';
    this.walk = 0; this.moving = false; this.speed = 0;
    this.act = null; this.actT = 0; this.tool = null;
    this.blinkT = 2;
  }
  get spec() { const L = this.g.state.look; return { species: 'human', fur: L.skin, skin: L.skin, hair: L.hair, hairStyle: L.hairStyle, outfit: { type: 'tee', c: L.shirt }, feet: '#5a4a3a' }; }
  pose(t) {
    return { face: this.face, walk: this.walk, moving: this.moving, act: this.act, actT: this.actT, tool: this.tool, blink: (t % 4.3) < 0.12, time: t, expr: this.expr };
  }
}

class Npc {
  constructor(g, id) {
    this.g = g;
    this.id = id;
    this.def = PEOPLE[id];
    this.type = 'npc';
    this.spec = this.def.look;
    this.x = 30; this.y = 40; this.face = 'down';
    this.walk = 0; this.moving = false;
    this.path = null; this.visible = true; this.inside = false;
    this.mode = 'idle'; this.waitT = 0; this.schedKey = '';
    this.act = null; this.actT = 0; this.sit = false; this.tool = null;
    this.talking = false; this.mouth = false; this.expr = null;
    this.bubble = null; this.map = 'island'; this.seenToday = '';
    this.blinkOff = Math.random() * 4;
  }
  pose(t) {
    return {
      face: this.face, walk: this.walk, moving: this.moving, act: this.talking ? null : this.act, actT: this.actT,
      tool: this.talking ? null : this.tool, sit: this.sit, blink: ((t + this.blinkOff) % 3.7) < 0.12, time: t,
      expr: this.expr, mouth: this.mouth,
    };
  }
  get drawOffY() { return this.sit ? -0.72 : 0; }
}

// ====================================================================== game
export class Game {
  constructor(renderer, ui) {
    this.r = renderer;
    this.ui = ui;
    this.island = buildIsland();
    this.island.lanterns = this.island.lanternSpots.map(([x, y], i) => ({ type: 'lantern_post', x, y, id: 'lp' + i }));
    this.home = buildHome();
    this.map = this.island;
    this.state = newState();
    this.player = new Player(this);
    this.npcs = ORDER.map((id) => new Npc(this, id));
    this.npcById = Object.fromEntries(this.npcs.map((n) => [n.id, n]));
    this.bugs = []; this.fish = []; this.particles = []; this.ground = [];
    this.shakes = new Map();
    this.bobber = null;
    this.target = null;
    this.mode = 'title';
    this.t = 0; this.dt = 0.016;
    this.input = { jx: 0, jy: 0, mag: 0, keys: new Set() };
    this.auto = null;
    this.lights = [];
    this.forceHour = null;
    this.spawnT = 0; this.fishT = 0; this.stepT = 0; this.saveT = 0; this.secT = 0;
    this.clock();
  }

  get flags() { return this.state.flags; }

  // ------------------------------------------------------------------ time
  clock() {
    const d = new Date();
    const h = window.__hour ?? (d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600);
    this.hour = this.forceHour ?? h;
    this.date = d;
    this.key = window.__day ?? dayKey(d);
    const month = window.__month ?? d.getMonth() + 1;
    this.month = month;
    const season = seasonOf(month);
    if (season !== this.season && this.season) this.r.invalidate();
    this.season = season;
    this.weather = window.__weather ?? weatherFor(this.key, season);
    this.ferryDay = d.getDay() === 2 || d.getDay() === 5;
  }
  tod() { const h = this.hour; return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 21 ? 'evening' : 'night'; }
  isNight() { return this.hour >= 19 || this.hour < 5.5; }

  // ------------------------------------------------------------------ setup
  load(saved) {
    const s = newState();
    if (saved && saved.v === 1) {
      Object.assign(s, saved);
      s.inv = (saved.inv || []).concat(new Array(SLOTS).fill(null)).slice(0, SLOTS);
      s.settings = { ...newState().settings, ...(saved.settings || {}) };
    }
    this.state = s;
    for (const id of ORDER) this.friend(id);
    if (s.flags.bridge) this.applyBridge();
    this.buildHomeFurniture();
    for (const k of ['music', 'sfx', 'voices']) audio.setSetting(k, s.settings[k]);
    this.ui.textSpeed = s.settings.fast ? 1.9 : 1;
  }
  friend(id) {
    const f = this.state.friends;
    if (!f[id]) f[id] = { pts: 0, met: false, lastTalk: '', chats: 0, chatDay: '', seen: [], giftDay: '', request: null, reqDay: '', closeGiven: false, events: [], lastGossip: -1 };
    return f[id];
  }
  tier(id) { return tierOf(this.friend(id).pts); }

  startPlay(isNew) {
    this.mode = 'play';
    this.clock();
    this.dailyReset(true);
    if (isNew || !this.state.flags.arrived) {
      this.setMap(this.island);
      this.player.x = 30.7; this.player.y = 54.4; this.player.face = 'up';
    } else {
      const p = this.state.pos;
      this.setMap(p && p.map === 'home' ? this.home : this.island);
      if (p) { this.player.x = p.x; this.player.y = p.y; this.player.face = p.face || 'down'; }
      else { this.player.x = 22.5; this.player.y = 42; }
      const fx = Math.floor(this.player.x), fy = Math.floor(this.player.y);
      if (!this.map.walkable(fx, fy)) { const w = nearestWalkable(this.map, this.player.x, this.player.y); if (w) { this.player.x = w[0]; this.player.y = w[1]; } }
    }
    for (const n of this.npcs) this.placeNpc(n, true);
    this.r.follow(this.player.x, this.player.y, 1, true, this.map);
    this.ui.hud(true);
    this.ui.setAction(null);
    this.updateHud();
    if (!this.state.flags.arrived) this.arrival();
  }

  setMap(m) {
    this.map = m;
    this.bugs = []; this.fish = []; this.particles = [];
    this.bobber = null;
    this.auto = null;
    this.ground = m.kind === 'island' ? this.dailyGround() : [];
  }

  // ------------------------------------------------------------------ daily
  dailyReset(force) {
    const st = this.state;
    if (st.day.key !== this.key) {
      st.day = { key: this.key, taken: [], shook: {}, drops: [] };
      st.today = { key: this.key, fish: null, bug: null };
      if (this.map === this.island) this.ground = this.dailyGround();
      this.shopStock = null;
    } else if (force && this.map === this.island) this.ground = this.dailyGround();
  }

  dailyGround() {
    const m = this.island, st = this.state;
    const R = rng(strHash('ground' + this.key));
    const out = [];
    const taken = new Set(st.day.taken);
    const used = new Set();
    const spot = (ok, tries = 300) => {
      for (let i = 0; i < tries; i++) {
        const x = 2 + Math.floor(R() * (m.w - 4)), y = 2 + Math.floor(R() * (m.h - 4));
        const k = x + ',' + y;
        if (used.has(k) || m.block[m.i(x, y)] || m.plank[m.i(x, y)] || !ok(x, y)) continue;
        used.add(k);
        return [x + 0.3 + R() * 0.4, y + 0.35 + R() * 0.4];
      }
      return null;
    };
    const sand = (x, y) => m.g(x, y) === G.SAND;
    const grass = (x, y) => m.g(x, y) === G.GRASS && !(x >= m.garden.x0 && x <= m.garden.x1 && y >= m.garden.y0 && y <= m.garden.y1);
    for (let i = 0; i < 11; i++) {
      const p = spot(sand);
      if (!p) continue;
      const it = weighted(SHELLS, (s) => s.w, R);
      out.push({ type: 'shell', item: it.id, x: p[0], y: p[1], id: 'sh' + i });
    }
    for (let i = 0; i < 6; i++) {
      const p = spot(i < 4 ? grass : sand);
      if (!p) continue;
      const item = i < 4 || R() < 0.5 ? weighted(RELICS, (s) => s.w, R).id : weighted(SHELLS.filter((s) => ['razor', 'cockle', 'whelk'].includes(s.id)), (s) => s.w, R).id;
      out.push({ type: 'dig', item, x: p[0], y: p[1], id: 'dg' + i });
    }
    for (let i = 0; i < 9; i++) {
      const p = spot(grass);
      if (p) out.push({ type: 'weed', item: 'nettles', x: p[0], y: p[1] + 0.1, id: 'wd' + i });
    }
    const flowerTypes = { spring: ['buttercups', 'thrift', 'cornflowers'], summer: ['cornflowers', 'buttercups', 'thrift'], autumn: ['heather', 'heather', 'thrift'], winter: ['snowdrops'] }[this.season];
    for (let i = 0; i < (this.season === 'winter' ? 12 : 26); i++) {
      const p = spot(grass);
      if (!p) continue;
      const it = flowerTypes[Math.floor(R() * flowerTypes.length)];
      out.push({ type: 'flower', item: it, x: p[0], y: p[1] + 0.1, id: 'fl' + i, color: ITEMS[it].look.c, drop: ITEMS[it].look.drop });
    }
    for (const d of st.day.drops) out.push({ ...d });
    return out.filter((o) => !taken.has(o.id));
  }

  fruitOn(tree) {
    if (this.season === 'winter') return 0;
    return this.state.day.shook[tree.id] ? 0 : 3;
  }

  // ------------------------------------------------------------------ inventory
  addItem(id, n = 1) {
    const inv = this.state.inv;
    for (let i = 0; i < SLOTS && n > 0; i++) {
      const s = inv[i];
      if (s && s.id === id && s.n < STACK) { const k = Math.min(n, STACK - s.n); s.n += k; n -= k; }
    }
    for (let i = 0; i < SLOTS && n > 0; i++) if (!inv[i]) { const k = Math.min(n, STACK); inv[i] = { id, n: k }; n -= k; }
    this.dirty();
    return n === 0;
  }
  hasRoom(id) { return this.state.inv.some((s) => !s || (s.id === id && s.n < STACK)); }
  removeAt(i, n = 1) {
    const s = this.state.inv[i];
    if (!s) return;
    s.n -= n;
    if (s.n <= 0) this.state.inv[i] = null;
    this.dirty();
  }
  findSlot(test) { return this.state.inv.findIndex((s) => s && test(s.id, ITEMS[s.id])); }
  record(id) {
    const j = this.state.journal;
    if (!j[id]) { j[id] = { n: 0, first: this.key }; this.newEntry = true; }
    j[id].n++;
  }

  // ------------------------------------------------------------------ loop
  update(dt, t) {
    this.dt = dt;
    this.t = t;
    this.secT -= dt;
    if (this.secT <= 0) { this.secT = 1; this.clock(); if (this.mode === 'play') { this.dailyReset(); this.updateHud(); } }
    if (this.mode === 'title') {
      this.titleCam = (this.titleCam || 0) + dt;
      const a = this.titleCam * 0.035;
      this.r.follow(29.5 + Math.sin(a) * 6, 45.5 + Math.sin(a * 0.7) * 2.5, this.titleCam < 0.1 ? 1 : dt * 0.25, this.titleCam < 0.1, this.island);
      for (const n of this.npcs) this.updateNpc(n, dt);
      this.updateParticles(dt);
      this.computeLights();
      return;
    }
    if (this.mode !== 'play') return;
    if (!this.ui.busy && !this.locked) this.movePlayer(dt);
    else { this.player.moving = false; }
    for (const n of this.npcs) this.updateNpc(n, dt);
    this.updateBugs(dt);
    this.updateFish(dt);
    this.updateParticles(dt);
    for (const [k, v] of this.shakes) { const nv = v - dt; if (nv <= 0) this.shakes.delete(k); else this.shakes.set(k, nv); }
    if (this.player.act) this.player.actT += dt;
    if (!this.ui.busy && !this.locked) this.findTarget();
    else this.target = null;
    this.r.follow(this.player.x, this.player.y + (this.camShift || 0), dt, false, this.map);
    this.computeLights();
    if (this.tapMark) this.tapMark.life -= dt * 1.5;
    // ambience
    this.moodT = (this.moodT || 0) - dt;
    if (this.moodT <= 0) {
      this.moodT = 0.5;
      audio.setMood({ hour: this.hour, indoors: this.map.kind === 'home', weather: this.weather, season: this.season, seaNear: this.seaNear() });
    }
    audio.tick();
    this.saveT -= dt;
    if (this.saveT <= 0 && this._dirty) { this.saveT = 2; this.save(); }
    // chimney smoke
    this.smokeT = (this.smokeT || 0) - dt;
    if (this.smokeT <= 0 && this.map.kind === 'island') {
      this.smokeT = 0.35;
      for (const o of this.map.objects) {
        if (o.type !== 'building' || !o.b._chimney) continue;
        if (!(this.season === 'winter' || this.season === 'autumn' || this.isNight() || this.hour < 9)) continue;
        if (o.b.owner && o.b.owner !== 'player' && !this.isHome(o.b.owner)) continue;
        if (Math.abs(o.x - this.player.x) > 14 || Math.abs(o.y - this.player.y) > 16) continue;
        const cx = o.b.x + o.b._chimney.x, cy = o.b.y + o.b.h + o.b._chimney.y;
        this.particles.push({ type: 'smoke', x: cx + (Math.random() - 0.5) * 0.1, y: cy, gy: o.b.y + o.b.h + (o.b._chimney.gz || 0), vx: 0.15 + Math.random() * 0.1, vy: -0.45, life: 2.4, max: 2.4, size: 0.1 });
      }
    }
  }

  seaNear() {
    if (this.map.kind !== 'island') return 0;
    const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
    let best = 9;
    for (let dy = -7; dy <= 7; dy += 1) for (let dx = -7; dx <= 7; dx += 1) {
      const t = this.map.g(px + dx, py + dy);
      if (t === G.SEA || t === G.DEEP) best = Math.min(best, Math.hypot(dx, dy));
    }
    return clamp(1 - best / 8, 0, 1);
  }

  // ------------------------------------------------------------------ movement
  tileSolid(tx, ty, cx, cy) {
    const m = this.map;
    if (!m.in(tx, ty)) return true;
    const i = m.i(tx, ty);
    if (m.block[i] === 1) return true;
    const p = m.plank[i];
    if (!(p === PLANK.PIER || p === PLANK.BRIDGE)) {
      const t = m.ground[i];
      if (!(t === G.SAND || t === G.GRASS || t === G.PATH || t === G.FLOOR)) return true;
    }
    if (m.kind === 'island' && m.in(cx, cy)) {
      const j = m.i(cx, cy);
      if (m.elev[i] !== m.elev[j] && !m.ramp[i] && !m.ramp[j]) return true;
    }
    return false;
  }
  blocked(x, y, r, self) {
    const cx = Math.floor(self.x), cy = Math.floor(self.y);
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      if (!this.tileSolid(tx, ty, cx, cy)) continue;
      const nx = clamp(x, tx, tx + 1), ny = clamp(y, ty, ty + 1);
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
    for (const o of objectsNear(this.map, x, y, 1.2)) if (o.r && dist(o.x, o.y, x, y) < r + o.r) return true;
    if (this.map.kind === 'island') for (const n of this.npcs) if (n !== self && n.visible && dist(n.x, n.y, x, y) < r + 0.24 && dist(n.x, n.y, self.x, self.y) > dist(n.x, n.y, x, y)) return true;
    return false;
  }

  movePlayer(dt) {
    const p = this.player;
    let ix = this.input.jx, iy = this.input.jy, mag = this.input.mag;
    const k = this.input.keys;
    const kx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), ky = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); ix = kx / l; iy = ky / l; mag = k.has('slow') ? 0.4 : 1; }
    if (mag > 0.05 || kx || ky) this.auto = null;
    if (this.auto) {
      const a = this.auto;
      const wp = a.path[a.i];
      if (!wp) { this.finishAuto(); mag = 0; }
      else {
        const dx = wp[0] - p.x, dy = wp[1] - p.y, d = Math.hypot(dx, dy);
        if (d < 0.12) { a.i++; }
        else { ix = dx / d; iy = dy / d; mag = 1; }
        a.stuck = (a.stuck || 0) + dt;
        if (a.stuck > 12) this.auto = null;
        if (a.near && dist(p.x, p.y, a.near.x, a.near.y) < a.near.r) { this.finishAuto(); mag = 0; }
      }
    }
    if (mag > 0.05 && (this.bobber || p.act === 'fish')) this.reelIn(false);
    if (mag > 0.05 && p.act && p.act !== 'fish') return;
    const sp = 3.3 * mag;
    p.speed = sp;
    if (sp > 0.05) {
      if (Math.abs(ix) > Math.abs(iy) * 1.05) p.face = ix > 0 ? 'right' : 'left';
      else p.face = iy > 0 ? 'down' : 'up';
      p.dir = [ix, iy];
      const steps = Math.ceil(sp * dt / 0.1);
      const sdt = dt / steps;
      let moved = 0;
      for (let s = 0; s < steps; s++) {
        const dx = ix * sp * sdt, dy = iy * sp * sdt;
        if (!this.blocked(p.x + dx, p.y, 0.26, p)) { p.x += dx; moved += Math.abs(dx); }
        if (!this.blocked(p.x, p.y + dy, 0.26, p)) { p.y += dy; moved += Math.abs(dy); }
      }
      p.moving = moved > 0.001;
      if (p.moving) {
        p.walk += dt * (4 + sp * 2.4);
        this.stepT -= dt * sp;
        if (this.stepT <= 0) { this.stepT = 1.05; audio.sfx('step', { surf: this.surface(p.x, p.y) }); if (this.season === 'winter' && this.map.kind === 'island' && this.surface(p.x, p.y) === 'snow') this.particles.push({ type: 'snowpuff', x: p.x, y: p.y, vx: 0, vy: -0.1, life: 0.4, max: 0.4, size: 0.05 }); }
      }
      else if (this.auto) this.auto.stuck += dt * 3;
    } else { p.moving = false; p.speed = 0; }
    // doors in the home: walking out of the doorway
    if (this.map.kind === 'home' && p.y > this.map.h - 0.75 && !this.locked) this.exitHome();
  }

  surface(x, y) {
    const m = this.map, tx = Math.floor(x), ty = Math.floor(y);
    if (m.kind === 'home') return 'floor';
    if (m.in(tx, ty) && m.plank[m.i(tx, ty)]) return 'wood';
    const t = m.g(tx, ty);
    if (t === G.SAND) return 'sand';
    if (this.season === 'winter' && t === G.GRASS) return 'snow';
    return 'grass';
  }

  setStick(x, y, mag) { this.input.jx = x; this.input.jy = y; this.input.mag = mag; }

  tap(sx, sy) {
    if (this.mode !== 'play' || this.ui.busy || this.locked) return;
    const w = this.r.toWorld(sx, sy);
    // what was tapped? (a 3D view measures distances on screen, so tall things are easy to hit)
    let near = null, goal = [w.x, w.y];
    const sd = this.r.screenDist ? (ox, oy, h) => this.r.screenDist(sx, sy, ox, oy, h) : null;
    const pick = this.pickAt(w.x, w.y, sd);
    if (pick) {
      near = { x: pick.x, y: pick.y, r: pick.reach || 1.25, obj: pick };
      goal = [pick.x, pick.y + (pick.kind === 'door' ? 0.1 : 0)];
    }
    const g = nearestWalkable(this.map, goal[0], goal[1], 4);
    if (!g) return;
    const path = findPath(this.map, this.player.x, this.player.y, g[0], g[1]);
    if (!path) return;
    if (!pick) path[path.length - 1] = [clamp(w.x, g[0] - 0.45, g[0] + 0.45), clamp(w.y, g[1] - 0.45, g[1] + 0.45)];
    this.auto = { path, i: 0, near };
    this.tapMark = { x: goal[0], y: goal[1], life: 1 };
    if (this.bobber) this.reelIn(false);
  }
  // sd(ox, oy, h): how far the tap is from the point h units above (ox, oy); flat view by default
  pickAt(x, y, sd) {
    const D = sd || ((ox, oy, h) => dist(ox, oy - h, x, y));
    const cands = [];
    for (const n of this.npcs) {
      if (!n.visible || n.map !== this.map.kind) continue;
      const d = sd && n.sit ? D(n.x, n.y - 1.1, 0.9) : D(n.x, n.y, 0.6);
      if (d < 0.8) cands.push({ kind: 'npc', o: n, x: n.x, y: n.y, d, reach: 1.3 });
    }
    for (const dr of this.map.doors) { const d = D(dr.x, dr.y, 0.8); if (d < 1.2) cands.push({ kind: 'door', o: dr, x: dr.x, y: dr.y, d: d + 0.3, reach: 0.7 }); }
    for (const o of this.ground) { const d = D(o.x, o.y, 0); if (d < 0.6) cands.push({ kind: 'ground', o, x: o.x, y: o.y, d, reach: 0.9 }); }
    for (const o of objectsNear(this.map, x, y + 1, sd ? 3 : 1.3)) {
      if (o.type === 'tree') { const d = D(o.x, o.y, 1.1); if (d < 0.9) cands.push({ kind: 'tree', o, x: o.x, y: o.y, d: d + 0.2, reach: 1.15 }); }
      if (['board', 'sign', 'easel', 'mothtrap', 'well', 'nets', 'crates', 'bench'].includes(o.type) && D(o.x, o.y, 0.5) < 0.9) cands.push({ kind: 'prop', o, x: o.x, y: o.y, d: 0.5, reach: 1.3 });
      if (o.type === 'furniture' && D(o.x, o.y, 0.4) < 0.7) cands.push({ kind: 'furn', o, x: o.x, y: o.y, d: 0.4, reach: 1.25 });
    }
    cands.sort((a, b) => a.d - b.d);
    return cands[0] || null;
  }
  finishAuto() {
    const a = this.auto;
    this.auto = null;
    if (!a || !a.near) return;
    const p = this.player, o = a.near;
    const dx = o.x - p.x, dy = o.y - p.y;
    if (Math.abs(dx) > Math.abs(dy)) p.face = dx > 0 ? 'right' : 'left'; else p.face = dy > 0 ? 'down' : 'up';
    p.dir = FACE_V[p.face];
    this.findTarget();
    if (this.target && this.target.obj === o.obj.o) this.action();
  }

  // ------------------------------------------------------------------ interaction
  findTarget() {
    const p = this.player, m = this.map;
    const fv = FACE_V[p.face];
    const px = p.x + fv[0] * 0.7, py = p.y + fv[1] * 0.7;
    const T = (o) => { this.target = o; this.ui.setAction(o); };
    if (this.bobber) return T({ kind: 'reel', label: this.bobber.state === 'bite' ? 'Reel in' : 'Reel in', icon: 'rod' });
    if (p.act) return T(null);
    // neighbours
    let best = null, bd = 1e9;
    for (const n of this.npcs) {
      if (!n.visible || n.map !== m.kind) continue;
      const d = dist(n.x, n.y, px, py);
      if (dist(n.x, n.y, p.x, p.y) < 1.55 && d < bd) { bd = d; best = n; }
    }
    if (best) return T({ kind: 'talk', obj: best, label: 'Talk', icon: 'talk', mark: { x: best.x, y: best.y + best.drawOffY, h: 1.72 } });
    // doors
    for (const d of m.doors) {
      if (dist(d.x, d.y, p.x, p.y) < 0.95 && (p.face === 'up' || d.id === 'wes' || d.id === 'exit')) {
        const lbl = d.id === 'exit' ? 'Go outside' : d.id === 'home' ? 'Go in' : d.id === 'shop' ? (this.shopOpen() ? 'Shop' : 'Knock') : d.id === 'lighthouse' ? 'Look' : 'Knock';
        return T({ kind: 'door', obj: d, label: lbl, icon: 'door', mark: d.id === 'exit' ? null : { x: d.x, y: d.y - 0.35, h: 1.1 } });
      }
    }
    // props
    for (const o of objectsNear(m, px, py, 1.3)) {
      if (o.type === 'board' && dist(o.x, o.y, p.x, p.y) < 1.4) return T({ kind: 'board', obj: o, label: 'Read', icon: 'read', mark: { x: o.x, y: o.y, h: 1.25 } });
      if (['sign', 'easel', 'mothtrap', 'well', 'nets', 'crates', 'bench', 'ferry'].includes(o.type) && dist(o.x, o.y, px, py) < 1.0) return T({ kind: 'look', obj: o, label: 'Look', icon: 'read', mark: { x: o.x, y: o.y, h: o.type === 'bench' ? 0.7 : 1.15 } });
    }
    // ground pickups and dig spots
    let g = null; bd = 0.75;
    for (const o of this.ground) { const d = dist(o.x, o.y, px, py); if (d < bd) { bd = d; g = o; } }
    if (g) {
      if (g.type === 'dig') return T({ kind: 'dig', obj: g, label: this.state.tools.shovel ? 'Dig' : 'Look', icon: this.state.tools.shovel ? 'shovel' : 'read', mark: { x: g.x, y: g.y, h: 0.3 } });
      return T({ kind: 'pick', obj: g, label: 'Pick up', icon: 'hand', mark: { x: g.x, y: g.y, h: g.type === 'flower' || g.type === 'weed' ? 0.45 : 0.3 } });
    }
    // furniture at home
    if (m.kind === 'home') {
      for (const o of objectsNear(m, px, py, 0.9)) if (o.type === 'furniture') return T({ kind: 'furn', obj: o, label: 'Pick up', icon: 'hand', mark: { x: o.x, y: o.y, h: 1.0 } });
    }
    // insects
    if (this.state.tools.net) {
      let b = null; bd = 1e9;
      for (const bug of this.bugs) {
        if (bug.fleeing) continue;
        const d = dist(bug.x, bug.y, px, py);
        if (d < 1.6 && d < bd) { bd = d; b = bug; }
      }
      if (b) return T({ kind: 'net', obj: b, label: 'Swing net', icon: 'net' });
    }
    // trees
    for (const o of objectsNear(m, px, py, 1.15)) if (o.type === 'tree') return T({ kind: 'shake', obj: o, label: 'Shake', icon: 'shake', mark: { x: o.x, y: o.y, h: 2.25 } });
    // water
    if (this.state.tools.rod && m.kind === 'island') {
      const spot = this.castSpot();
      if (spot) return T({ kind: 'fish', spot, label: 'Cast', icon: 'rod' });
    }
    T(null);
  }

  castSpot() {
    const p = this.player, fv = FACE_V[p.face], m = this.map;
    for (let d = 1.4; d <= 2.8; d += 0.2) {
      const x = p.x + fv[0] * d, y = p.y + fv[1] * d;
      const tx = Math.floor(x), ty = Math.floor(y);
      if (m.isWater(tx, ty) && !m.plank[m.i(tx, ty)] && !m.block[m.i(tx, ty)]) return { x, y: y + 0.1, kind: m.waterKind(tx, ty) };
    }
    return null;
  }

  async action() {
    if (this.mode !== 'play' || this.ui.busy || this.locked) return;
    const tg = this.target;
    if (!tg) {
      if (this.state.tools.net && !this.player.act) return this.swingNet(null);
      return;
    }
    switch (tg.kind) {
      case 'reel': return this.reelIn(true);
      case 'talk': return this.talkTo(tg.obj);
      case 'door': return this.door(tg.obj);
      case 'board': return this.ui.openBoard(this);
      case 'look': return this.look(tg.obj);
      case 'pick': return this.pickUp(tg.obj);
      case 'dig': return this.dig(tg.obj);
      case 'net': return this.swingNet(tg.obj);
      case 'shake': return this.shake(tg.obj);
      case 'fish': return this.cast(tg.spot);
      case 'furn': return this.takeFurniture(tg.obj);
    }
  }

  async narrate(lines) {
    this.ui.busy = true;
    try { for (const l of lines) await this.ui.say(null, this.sub(l)); } finally { this.ui.endTalk(); this.ui.busy = false; }
  }

  async look(o) {
    const key = o.type === 'ferry' ? 'ferry' : o.type;
    let lines = SIGNS[key];
    if (o.type === 'easel') lines = SIGNS.easel;
    if (o.type === 'bench' && o.x > 40) lines = ['A bench facing the water. Somebody has worn a smooth place on the left end.'];
    if (lines) await this.narrate(lines);
  }

  // ---------------------------------------------------------------- picking up
  async pickUp(o) {
    const id = o.item;
    if (!this.hasRoom(id)) return this.ui.notice("Your bag's full. Marge will buy things off you.");
    this.addItem(id);
    this.removeGround(o);
    audio.sfx('pick');
    this.player.act = 'pick'; this.player.actT = 0;
    setTimeout(() => { if (this.player.act === 'pick') this.player.act = null; }, 220);
    const it = ITEMS[id];
    if (it.cat === 'shell') { const first = !this.state.journal[id]; this.record(id); if (first) this.ui.toast(id, `Found: ${it.name}`, it.note); else this.ui.toast(id, it.name, null, true); }
    else this.ui.toast(id, it.name, null, true);
    this.updateHud();
  }
  removeGround(o) {
    const k = this.ground.indexOf(o);
    if (k >= 0) this.ground.splice(k, 1);
    this.state.day.taken.push(o.id);
    const di = this.state.day.drops.findIndex((d) => d.id === o.id);
    if (di >= 0) this.state.day.drops.splice(di, 1);
    this.dirty();
  }

  async dig(o) {
    if (!this.state.tools.shovel) return this.narrate(['The ground here has been disturbed. Something might be buried. You would need a shovel.', "Marge sells them. She'll tell you how good it is."]);
    if (!this.hasRoom(o.item)) return this.ui.notice("Your bag's full. You'd have nowhere to put it.");
    this.locked = true;
    const p = this.player;
    p.tool = 'shovel'; p.act = 'dig'; p.actT = 0;
    for (let k = 0; k < 3; k++) {
      audio.sfx('dig');
      for (let i = 0; i < 4; i++) this.particles.push({ type: 'dirt', x: o.x, y: o.y, vx: (Math.random() - 0.5) * 1.6, vy: -1 - Math.random(), g: 6, life: 0.5, max: 0.5, size: 0.04, color: this.season === 'winter' ? '#e8eef2' : '#8a6a44' });
      await wait(200);
    }
    p.act = null; p.tool = null;
    this.locked = false;
    this.removeGround(o);
    this.addItem(o.item);
    const it = ITEMS[o.item];
    const first = !this.state.journal[o.item];
    this.record(o.item);
    audio.sfx('find');
    this.ui.toast(o.item, first ? `Dug up: ${it.name}` : it.name, first ? it.note : null);
    this.updateHud();
  }

  async shake(tree) {
    this.locked = true;
    const p = this.player;
    p.act = 'shake'; p.actT = 0;
    this.shakes.set(tree.id, 0.6);
    audio.sfx('rustle');
    await wait(450);
    p.act = null;
    this.locked = false;
    const st = this.state.day;
    if (this.season === 'winter' && tree.kind !== 'pine') {
      for (let i = 0; i < 14; i++) this.particles.push({ type: 'snowpuff', x: tree.x + (Math.random() - 0.5) * 1.2, y: tree.y - 0.4 - Math.random() * 0.5, gy: tree.y, vx: (Math.random() - 0.5) * 0.4, vy: 0.6 + Math.random() * 0.5, life: 0.8, max: 0.8, size: 0.04 + Math.random() * 0.04 });
      if (!st.shook[tree.id]) { st.shook[tree.id] = true; this.dirty(); }
      return;
    }
    if (this.season === 'winter' || this.season === 'autumn') for (let i = 0; i < 6; i++) this.particles.push({ type: this.season === 'winter' ? 'snowpuff' : 'leaf', x: tree.x + (Math.random() - 0.5), y: tree.y - 1 - Math.random() * 0.5, gy: tree.y, vx: (Math.random() - 0.5) * 0.6, vy: 0.5, life: 1.2, max: 1.2, size: 0.05, rot: Math.random() * 6, color: SEASON[this.season].leaf[i % 3] });
    else for (let i = 0; i < 4; i++) this.particles.push({ type: 'leaf', x: tree.x + (Math.random() - 0.5), y: tree.y - 1 - Math.random() * 0.5, gy: tree.y, vx: (Math.random() - 0.5) * 0.6, vy: 0.5, life: 1.2, max: 1.2, rot: Math.random() * 6, color: SEASON[this.season].leaf[i % 3] });
    if (st.shook[tree.id]) return;
    st.shook[tree.id] = true;
    this.dirty();
    let drop = null, n = 0;
    if (tree.kind === 'pear' || tree.kind === 'apple') { drop = tree.kind; n = 3; }
    else if (tree.kind === 'pine' && Math.random() < 0.45) { drop = 'pinecone'; n = 1; }
    if (!drop) return;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + Math.random();
      let x = tree.x + Math.cos(a) * 0.75, y = tree.y + 0.25 + Math.abs(Math.sin(a)) * 0.45;
      const o = { type: 'fruit', item: drop, x, y, id: `dr_${tree.id}_${k}` };
      this.ground.push(o);
      st.drops.push({ ...o });
    }
    audio.sfx('thud');
  }

  // ---------------------------------------------------------------- fishing
  async cast(spot) {
    const p = this.player;
    this.locked = true;
    p.tool = 'rod'; p.act = 'cast'; p.actT = 0;
    audio.sfx('cast');
    const sx = p.x, sy = p.y - 1;
    this.bobber = { x: sx, y: sy, z: 0, sx, sy, tx: spot.x, ty: spot.y, state: 'fly', t: 0, dip: 0, kind: spot.kind, fish: null, nibbles: 0, nextNib: 0 };
    await wait(380);
    this.locked = false;
    if (this.bobber) p.act = 'fish';
  }
  reelIn(manual) {
    const b = this.bobber, p = this.player;
    if (!b) { p.act = null; p.tool = null; return; }
    if (b.state === 'bite' && manual) {
      const f = b.fish;
      this.bobber = null;
      p.act = null; p.tool = null;
      this.removeFishShadow(f);
      return this.landFish(f.species, b.x, b.y);
    }
    if (b.fish) { b.fish.flee = 1.2; b.fish.target = null; }
    if (b.state !== 'fly') { audio.sfx('splash'); this.particles.push({ type: 'ripple', x: b.x, y: b.y, life: 0.6, max: 0.6, size: 0.4 }); }
    this.bobber = null;
    p.act = null; p.tool = null;
    if (manual && b.state === 'nibble') this.ui.notice('Too soon. It was only thinking about it.', 1800);
  }
  removeFishShadow(f) { const k = this.fish.indexOf(f); if (k >= 0) this.fish.splice(k, 1); }

  async landFish(id, x, y) {
    const it = ITEMS[id];
    audio.sfx('splash');
    for (let i = 0; i < 10; i++) this.particles.push({ type: 'splash', x, y, vx: (Math.random() - 0.5) * 2, vy: -2 - Math.random() * 1.5, g: 8, life: 0.6, max: 0.6, size: 0.04 });
    if (!this.hasRoom(id)) { this.ui.notice(`A ${it.name.toLowerCase()}! But your bag's full, so you let it go.`); return; }
    this.addItem(id);
    const first = !this.state.journal[id];
    this.record(id);
    this.state.stats.fish++;
    this.state.today = { ...this.state.today, key: this.key, fish: it.name.toLowerCase() };
    audio.sfx('catch');
    this.player.expr = 'happy';
    setTimeout(() => { this.player.expr = null; }, 1600);
    this.ui.toast(id, first ? `New: ${it.name}` : `Caught a ${it.name.toLowerCase()}`, first ? it.note : null);
    this.updateHud();
  }

  speciesFor(kind) {
    const m = this.month, h = this.hour;
    const list = FISH.filter((f) => f.where === kind && f.months.includes(m) && inHours(f.hours, h));
    if (!list.length) return null;
    return weighted(list, (f) => f.w * (this.weather === 'rain' && f.size >= 4 ? 1.6 : 1));
  }

  updateFish(dt) {
    if (this.map.kind !== 'island') return;
    const p = this.player, m = this.map;
    this.fishT -= dt;
    if (this.fishT <= 0) {
      this.fishT = 1.2;
      for (let i = this.fish.length - 1; i >= 0; i--) if (dist(this.fish[i].x, this.fish[i].y, p.x, p.y) > 15) this.fish.splice(i, 1);
      if (this.fish.length < 6) {
        for (let tries = 0; tries < 12; tries++) {
          const a = Math.random() * TAU, d = 3 + Math.random() * 8;
          const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
          const tx = Math.floor(x), ty = Math.floor(y);
          if (!m.isWater(tx, ty) || m.plank[m.i(tx, ty)] || m.block[m.i(tx, ty)]) continue;
          const kind = m.waterKind(tx, ty);
          if (kind === 'sea' && m.landDist[m.i(tx, ty)] > 4) continue;
          const sp = this.speciesFor(kind);
          if (!sp) continue;
          this.fish.push({ x: tx + 0.5, y: ty + 0.5, species: sp.id, size: sp.size, kind, ang: Math.random() * TAU, phase: Math.random() * 10, alpha: 0, wait: 0, tx: null, ty: null, flee: 0 });
          break;
        }
      }
    }
    const b = this.bobber;
    for (const f of this.fish) {
      f.alpha = Math.min(1, f.alpha + dt * 0.8);
      if (f.flee > 0) {
        f.flee -= dt;
        f.x += Math.cos(f.ang) * dt * 3; f.y += Math.sin(f.ang) * dt * 3;
        f.alpha = Math.max(0, f.flee);
        if (f.flee <= 0) f.dead = true;
        continue;
      }
      if (b && b.state !== 'fly' && !b.fish && f.kind === b.kind && dist(f.x, f.y, b.x, b.y) < 3.6 && Math.random() < dt * 0.5) {
        b.fish = f; f.target = true; b.nibbles = 1 + Math.floor(Math.random() * 3); b.nextNib = 1.2 + Math.random();
      }
      let tx, ty, speed = 0.6;
      if (b && b.fish === f) {
        const ang = Math.atan2(f.y - b.y, f.x - b.x);
        tx = b.x + Math.cos(ang) * 0.42; ty = b.y + Math.sin(ang) * 0.42; speed = 0.9;
      } else {
        f.wait -= dt;
        if (f.wait <= 0 || f.tx == null) {
          f.wait = 2 + Math.random() * 3;
          for (let k = 0; k < 6; k++) {
            const nx = f.x + (Math.random() - 0.5) * 3, ny = f.y + (Math.random() - 0.5) * 3;
            if (m.isWater(Math.floor(nx), Math.floor(ny)) && !m.plank[m.i(Math.floor(nx), Math.floor(ny))]) { f.tx = nx; f.ty = ny; break; }
          }
        }
        tx = f.tx ?? f.x; ty = f.ty ?? f.y;
      }
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
      if (d > 0.05) {
        const want = Math.atan2(dy, dx);
        let da = want - f.ang;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        f.ang += da * Math.min(1, dt * 3);
        const s = Math.min(speed, d * 1.5) * dt;
        f.x += Math.cos(f.ang) * s; f.y += Math.sin(f.ang) * s;
      }
    }
    this.fish = this.fish.filter((f) => !f.dead);
    // bobber
    if (b) {
      b.t += dt;
      if (b.state === 'fly') {
        const k = Math.min(1, b.t / 0.45);
        b.x = b.sx + (b.tx - b.sx) * k;
        b.y = b.sy + 1 + (b.ty - b.sy - 1) * k;
        b.z = Math.sin(k * Math.PI) * 1.2 + (1 - k) * 0.8;
        if (k >= 1) { b.state = 'float'; b.z = 0; b.t = 0; audio.sfx('plop'); this.particles.push({ type: 'ripple', x: b.x, y: b.y, life: 0.8, max: 0.8, size: 0.5 }); }
      } else {
        b.dip *= Math.pow(0.02, dt);
        if (b.fish && dist(b.fish.x, b.fish.y, b.x, b.y) < 0.6) {
          if (b.state === 'float') b.state = 'nibble';
          if (b.state === 'nibble') {
            b.nextNib -= dt;
            if (b.nextNib <= 0) {
              if (b.nibbles > 0) { b.nibbles--; b.dip = 0.5; audio.sfx('nibble'); this.particles.push({ type: 'ripple', x: b.x, y: b.y, life: 0.5, max: 0.5, size: 0.3 }); b.nextNib = 0.8 + Math.random() * 1.2; }
              else { b.state = 'bite'; b.dip = 1.8; b.biteT = 0; audio.sfx('bite'); this.particles.push({ type: 'ripple', x: b.x, y: b.y, life: 0.7, max: 0.7, size: 0.7 }); for (let i = 0; i < 5; i++) this.particles.push({ type: 'splash', x: b.x, y: b.y, vx: (Math.random() - 0.5) * 1.5, vy: -1.5, g: 8, life: 0.4, max: 0.4, size: 0.035 }); this.ui.pulseAction(); }
            }
          }
          if (b.state === 'bite') {
            b.dip = Math.max(b.dip, 1.2);
            b.biteT += dt;
            const window = 0.75 - (ITEMS[b.fish.species].size - 1) * 0.06;
            if (b.biteT > window) { b.fish.flee = 1.2; b.fish = null; b.state = 'float'; audio.sfx('miss'); this.ui.notice('It got away.', 1400); }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- insects
  bugSpecies(where) {
    const m = this.month, h = this.hour;
    return BUGS.filter((b) => b.months.includes(m) && inHours(b.hours, h) && (!where || where.includes(b.where)) && !(this.weather === 'rain' && (b.where === 'air' || b.where === 'flower')));
  }
  updateBugs(dt) {
    if (this.map.kind !== 'island') return;
    const p = this.player, m = this.map;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2.2;
      for (let i = this.bugs.length - 1; i >= 0; i--) if (dist(this.bugs[i].x, this.bugs[i].y, p.x, p.y) > 14) this.bugs.splice(i, 1);
      const cap = this.weather === 'rain' ? 2 : this.season === 'winter' ? 3 : 5;
      if (this.bugs.length < cap) this.spawnBug();
    }
    for (const b of this.bugs) {
      b.t += dt;
      const dp = dist(b.x, b.y, p.x, p.y);
      const it = ITEMS[b.id];
      if (!b.fleeing && dp < 2.3 && p.speed > 2.0 && it.where !== 'tree') { b.fleeing = true; b.fleeT = 1.2; }
      if (!b.fleeing && dp < 1.3 && p.speed > 2.9) { b.fleeing = true; b.fleeT = 1.2; }
      if (b.fleeing) {
        b.fleeT -= dt;
        const a = Math.atan2(b.y - p.y, b.x - p.x);
        if (b.mode === 'fly') { b.x += Math.cos(a) * dt * 4; b.y += Math.sin(a) * dt * 4; b.alt += dt * 1.5; }
        else { b.x += Math.cos(a) * dt * 1.5; b.y += Math.sin(a) * dt * 1.5; }
        if (b.fleeT <= 0) b.dead = true;
        continue;
      }
      if (b.mode === 'fly' && it.where !== 'tree') {
        const k = it.look.kind;
        const amp = k === 'gnat' ? 0.4 : k === 'dragon' || k === 'damsel' ? 1.6 : 1.1;
        const sp = k === 'dragon' ? 0.6 : 0.35;
        b.x = b.hx + Math.sin(b.t * sp + b.phase) * amp + Math.sin(b.t * sp * 2.3) * amp * 0.3;
        b.y = b.hy + Math.cos(b.t * sp * 0.8 + b.phase) * amp * 0.6;
        b.alt = b.baseAlt + Math.sin(b.t * 3 + b.phase) * 0.12;
        b.ang = Math.cos(b.t * sp + b.phase) * 0.3;
      } else if (b.mode === 'crawl') {
        b.wait -= dt;
        if (b.wait <= 0) { b.wait = 1 + Math.random() * 2.5; b.dir = Math.random() * TAU; b.go = Math.random() < 0.6; }
        if (b.go) {
          const nx = b.x + Math.cos(b.dir) * dt * 0.35, ny = b.y + Math.sin(b.dir) * dt * 0.35;
          if (m.isLand(Math.floor(nx), Math.floor(ny)) && dist(nx, ny, b.hx, b.hy) < 1.5) { b.x = nx; b.y = ny; b.ang = b.dir + Math.PI / 2; }
          else b.go = false;
        }
      }
    }
    this.bugs = this.bugs.filter((b) => !b.dead);
  }
  spawnBug() {
    const p = this.player, m = this.map;
    const avail = this.bugSpecies();
    if (!avail.length) return;
    for (let tries = 0; tries < 10; tries++) {
      const sp = weighted(avail, (b) => b.w);
      const a = Math.random() * TAU, d = 4.5 + Math.random() * 6;
      let x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      let mode = 'crawl', alt = 0;
      const w = sp.where;
      if (w === 'tree') {
        const trees = objectsNear(m, x, y, 4).filter((o) => o.type === 'tree');
        if (!trees.length) continue;
        const t = pick(trees);
        x = t.x + 0.02; y = t.y + 0.03; mode = 'fly'; alt = 0.55;
      } else if (w === 'rock') {
        const rocks = objectsNear(m, x, y, 5).filter((o) => o.type === 'rock');
        if (!rocks.length) continue;
        const r = pick(rocks);
        x = r.x + 0.5; y = r.y + 0.15;
      } else if (w === 'light') {
        const lamps = this.lights.filter((L) => L.bugs && dist(L.x, L.y, p.x, p.y) < 12);
        if (!lamps.length) continue;
        const L = pick(lamps);
        x = L.x + (Math.random() - 0.5); y = L.y + 0.8; mode = 'fly'; alt = 1.0;
      } else if (w === 'water') {
        const tx = Math.floor(x), ty = Math.floor(y);
        const t = m.g(tx, ty);
        if (!(t === G.RIVER || t === G.POND || (m.isLand(tx, ty) && (m.g(tx + 1, ty) === G.RIVER || m.g(tx - 1, ty) === G.RIVER || m.g(tx, ty + 1) === G.POND)))) continue;
        mode = 'fly'; alt = 0.6;
      } else {
        const tx = Math.floor(x), ty = Math.floor(y);
        if (m.g(tx, ty) !== G.GRASS && !(w === 'ground' && m.g(tx, ty) === G.SAND)) continue;
        if (w === 'air' || w === 'flower') { mode = 'fly'; alt = 0.7; }
        if (w === 'flower') {
          const f = this.ground.filter((o) => o.type === 'flower' && dist(o.x, o.y, x, y) < 4);
          if (f.length) { const fl = pick(f); x = fl.x; y = fl.y; alt = 0.45; }
        }
      }
      this.bugs.push({ type: 'bug', id: sp.id, x, y, hx: x, hy: y, mode, alt, baseAlt: alt, t: 0, phase: Math.random() * 10, ang: 0, wait: 0, dir: 0 });
      return;
    }
  }
  async swingNet(bug) {
    if (!this.state.tools.net) return;
    const p = this.player;
    if (bug) {
      const dx = bug.x - p.x, dy = bug.y - p.y;
      if (Math.abs(dx) > Math.abs(dy)) p.face = dx > 0 ? 'right' : 'left'; else p.face = dy > 0 ? 'down' : 'up';
    }
    this.locked = true;
    p.tool = 'net'; p.act = 'net'; p.actT = 0;
    audio.sfx('swish');
    await wait(260);
    const fv = FACE_V[p.face];
    const hx = p.x + fv[0] * 1.0, hy = p.y + fv[1] * 1.0;
    let caught = null;
    for (const b of this.bugs) {
      if (b.fleeing) continue;
      const d = dist(b.x, b.y, hx, hy);
      if (d < 0.95 || (ITEMS[b.id].where === 'tree' && dist(b.x, b.y, p.x, p.y) < 1.35)) { caught = b; break; }
    }
    await wait(140);
    p.act = null; p.tool = null;
    this.locked = false;
    if (!caught) {
      for (const b of this.bugs) if (dist(b.x, b.y, p.x, p.y) < 2.6) { b.fleeing = true; b.fleeT = 1.2; }
      return;
    }
    this.bugs.splice(this.bugs.indexOf(caught), 1);
    const it = ITEMS[caught.id];
    if (!this.hasRoom(caught.id)) return this.ui.notice(`A ${it.name.toLowerCase()}. Your bag's full, so you let it go.`);
    this.addItem(caught.id);
    const first = !this.state.journal[caught.id];
    this.record(caught.id);
    this.state.stats.bugs++;
    this.state.today = { ...this.state.today, key: this.key, bug: it.name.toLowerCase() };
    audio.sfx('catch');
    this.ui.toast(caught.id, first ? `New: ${it.name}` : `Caught a ${it.name.toLowerCase()}`, first ? it.note : null);
    this.updateHud();
  }

  // ---------------------------------------------------------------- particles & lights
  updateParticles(dt) {
    for (const q of this.particles) {
      q.life -= dt;
      q.x += (q.vx || 0) * dt;
      q.y += (q.vy || 0) * dt;
      if (q.g) q.vy += q.g * dt;
      if (q.type === 'smoke') { q.vx *= 0.99; q.size += dt * 0.05; }
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
    for (const n of this.npcs) if (n.bubble) { n.bubble.life -= dt; if (n.bubble.life <= 0) n.bubble = null; }
  }

  isHome(owner) {
    if (!owner) return false;
    if (owner === 'player') return this.hour >= 16 || this.hour < 7;
    const n = this.npcById[owner];
    if (owner === 'marge') return true;
    return n ? n.inside : false;
  }

  computeLights() {
    const L = [];
    const h = this.hour;
    const night = h >= 17.5 || h < 7;
    const p = this.player;
    if (this.map.kind === 'island') {
      if (this.mode === 'play') L.push({ x: p.x, y: p.y - 0.5, h: 0.5, r: 2.7, s: 0.75 });
      const sq = this.map.objects.find((o) => o.type === 'lamp');
      if (sq) L.push({ x: sq.x + 0.18, y: sq.y - 1.5, h: 1.45, r: 3.4, warm: 1, bugs: true });
      if (this.flags.lanterns) for (const o of this.map.lanterns) L.push({ x: o.x + 0.18, y: o.y - 1.5, h: 1.45, r: 3.2, warm: 1, bugs: true });
      if (night) {
        for (const o of this.map.objects) {
          if (o.type !== 'building' || o.b.kind === 'lighthouse') continue;
          const b = o.b;
          if (!this.isHome(b.owner) && b.owner !== 'player') continue;
          if (b.owner === 'marge' && !(this.flags.margeLight || h < 23)) continue;
          const yb = b.y + b.h - 0.72;
          L.push({ x: b.x + 0.62, y: yb, h: 0.72, r: 1.7, warm: 0.8, flicker: true });
          L.push({ x: b.x + b.w - 0.62, y: yb, h: 0.72, r: 1.7, warm: 0.8, flicker: true });
          if (b.owner !== 'player') L[L.length - 1].bugs = true;
        }
        const mt = this.map.objects.find((o) => o.type === 'mothtrap');
        if (mt && (h >= 19 || h < 1)) L.push({ x: mt.x, y: mt.y - 1.2, h: 1.2, r: 2.2, s: 0.9, bugs: true });
        L.push({ x: 27.6, y: 52.2, h: 0.6, r: 2.0, warm: 0.8, flicker: true });
        const wes = this.npcById.wes;
        if (wes.visible && wes.act === 'fish') L.push({ x: wes.x, y: wes.y - 0.5, h: 0.5, r: 2.2, warm: 1, flicker: true });
      }
      if (this.flags.lighthouse && (h >= 17 || h < 7.5)) {
        const lh = this.map.objects.find((o) => o.type === 'building' && o.b.kind === 'lighthouse');
        const lp = lh.b._lamp || { x: 1, y: -5.1 };
        const x = lh.b.x + lp.x, y = lh.b.y + lh.b.h + lp.y;
        this.beam = { x, y, ang: this.t * 0.55 };
        L.push({ x, y: y + 1.5, r: 3.5, warm: 1.2, lh: true });
      } else this.beam = null;
    } else {
      this.beam = null;
      L.push({ x: 2, y: 1.8, h: 0.6, r: 4.6, warm: 1.2, flicker: true });
      L.push({ x: 7, y: 2.4, h: 1.2, r: 3.5, s: clamp((h > 6 && h < 19 ? 1 : 0.2), 0, 1) });
      L.push({ x: p.x, y: p.y - 0.5, h: 0.5, r: 2, s: 0.5 });
      for (const o of this.map.objects) if (o.type === 'furniture' && ITEMS[o.id] && ITEMS[o.id].light) { const lh = o.kind === 'lamp' ? 1.3 : 0.3; L.push({ x: o.x, y: o.y - lh, h: lh, r: 3.6, warm: 1, flicker: o.kind === 'lantern' }); }
    }
    this.lights = L;
  }

  // ---------------------------------------------------------------- neighbours
  placeNpc(n, snap) {
    const s = scheduleAt(n.id, this.hour, this.flags);
    n.sched = s;
    n.schedKey = s.from + s.act + (s.at || '');
    n.path = null; n.act = null; n.sit = false; n.tool = null; n.mode = 'idle'; n.waitT = Math.random() * 3;
    if (!this.flags.arrived && n.id === 'bram') {
      n.visible = true; n.inside = false; n.x = 30.7; n.y = 52.6; n.face = 'down'; n.mode = 'hold';
      return;
    }
    if (s.act === 'home') { this.goInside(n); return; }
    n.inside = false; n.visible = true;
    const a = this.island.anchors[s.at] || this.island.anchors[s.spots?.[0]] || this.island.anchors.square;
    let x = a.x, y = a.y;
    if (s.act === 'wander' || s.act === 'roam' || s.act === 'garden') {
      const p = this.randomNear(a, s.r || 2);
      if (p) { x = p[0]; y = p[1]; }
    }
    n.x = x; n.y = y;
    this.arrive(n);
  }
  goInside(n) {
    n.inside = true; n.visible = false; n.path = null; n.act = null; n.sit = false; n.tool = null; n.mode = 'inside';
  }
  randomNear(a, r) {
    const m = this.island;
    for (let k = 0; k < 12; k++) {
      const x = a.x + (Math.random() - 0.5) * 2 * r, y = a.y + (Math.random() - 0.5) * 2 * r;
      const tx = Math.floor(x), ty = Math.floor(y);
      if (m.walkable(tx, ty) && m.elev[m.i(tx, ty)] === m.elev[m.i(Math.floor(a.x), Math.floor(a.y))]) {
        if (m.garden && a === m.anchors.garden && !(tx > m.garden.x0 && tx < m.garden.x1 && ty > m.garden.y0 && ty < m.garden.y1)) continue;
        return [tx + 0.5, ty + 0.5];
      }
    }
    return null;
  }
  arrive(n) {
    const s = n.sched;
    const a = this.island.anchors[s.at];
    n.mode = 'idle';
    n.act = null; n.sit = false; n.tool = null;
    if (s.act === 'sit') { n.sit = true; n.face = 'down'; }
    else if (s.act === 'fish') { n.act = 'fish'; n.tool = 'rod'; n.face = a?.face || 'down'; }
    else if (s.act === 'paint') { n.act = 'paint'; n.tool = 'brush'; n.face = a?.face || 'up'; }
    else if (s.act === 'garden') { n.act = 'garden'; n.tool = 'trowel'; n.face = 'down'; }
    else if (s.act === 'stand') { n.face = a?.face || 'down'; }
    else if (n.def.tool === 'notebook' && Math.random() < 0.5) n.tool = 'notebook';
    else if (n.def.tool === 'net' && Math.random() < 0.6) n.tool = 'net';
    n.waitT = 2 + Math.random() * 5;
  }
  walkTo(n, x, y) {
    const path = findPath(this.island, n.x, n.y, x, y, 9000);
    if (!path) return false;
    path[path.length - 1] = [x, y];
    n.path = path; n.pi = 0; n.mode = 'walk'; n.act = null; n.sit = false;
    if (n.def.tool !== 'notebook' && n.def.tool !== 'net') n.tool = null;
    return true;
  }
  updateNpc(n, dt) {
    if (n.talking) { n.moving = false; return; }
    if (n.mode === 'hold') return;
    n.actT += dt;
    const s = scheduleAt(n.id, this.hour, this.flags);
    const key = s.from + s.act + (s.at || '');
    if (key !== n.schedKey && n.mode !== 'leaving') {
      n.schedKey = key;
      n.sched = s;
      if (n.inside) {
        if (s.act !== 'home') {
          const d = this.island.anchors['door_' + (n.def.home === 'shop' ? 'shop' : n.def.home)] || this.island.anchors['door_' + n.id];
          n.x = d.x; n.y = d.y; n.inside = false; n.visible = true;
          this.planNext(n);
        }
      } else this.planNext(n);
    }
    if (n.inside) return;
    if (n.mode === 'walk' && n.path) {
      const wp = n.path[n.pi];
      if (!wp) { n.path = null; n.moving = false; if (n.goingHome) { n.goingHome = false; this.goInside(n); return; } this.arrive(n); return; }
      const dx = wp[0] - n.x, dy = wp[1] - n.y, d = Math.hypot(dx, dy);
      const p = this.player;
      const blockedByPlayer = this.map === this.island && dist(p.x, p.y, n.x + dx / (d || 1) * 0.5, n.y + dy / (d || 1) * 0.5) < 0.45;
      if (blockedByPlayer) { n.moving = false; n.blockT = (n.blockT || 0) + dt; if (n.blockT > 2) { n.blockT = 0; n.pi = Math.min(n.pi + 1, n.path.length); } return; }
      if (d < 0.08) { n.pi++; return; }
      const sp = n.def.speed * (n.id === 'hollis' ? 0.9 : 1);
      const st = Math.min(d, sp * dt);
      n.x += dx / d * st; n.y += dy / d * st;
      if (Math.abs(dx) > Math.abs(dy)) n.face = dx > 0 ? 'right' : 'left'; else n.face = dy > 0 ? 'down' : 'up';
      n.moving = true;
      n.walk += dt * (4 + sp * 2.4);
      return;
    }
    n.moving = false;
    // idle behaviour
    n.waitT -= dt;
    const p = this.player;
    const near = this.mode === 'play' && this.map === this.island && dist(p.x, p.y, n.x, n.y) < 2.6;
    if (near && !n.sit && !n.act && (n.lookT = (n.lookT || 0) - dt) <= 0) {
      n.lookT = 1.5;
      const dx = p.x - n.x, dy = p.y - n.y;
      n.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    }
    if (near && n.seenToday !== this.key && this.friend(n.id).met) {
      n.seenToday = this.key;
      const t = this.tier(n.id);
      n.bubble = { kind: n.id === 'juniper' ? 'bang' : t >= 2 ? 'note' : 'dots', life: 1.6 };
    }
    if (n.waitT <= 0) {
      n.waitT = 3 + Math.random() * 6;
      const sch = n.sched;
      if (!sch) return;
      if (sch.act === 'wander' || sch.act === 'garden') {
        if (near && Math.random() < 0.6) return;
        const a = this.island.anchors[sch.at];
        const q = a && this.randomNear(a, sch.r || 2);
        if (q) this.walkTo(n, q[0], q[1]);
        if (sch.act === 'garden') n.waitT = 4 + Math.random() * 4;
      } else if (sch.act === 'roam') {
        const spots = sch.spots;
        const a = this.island.anchors[pick(spots)];
        const q = this.randomNear(a, 2);
        if (q) this.walkTo(n, q[0], q[1]);
        n.waitT = 8 + Math.random() * 8;
      } else if (sch.act === 'stand' && Math.random() < 0.4) {
        n.face = pick(['down', 'left', 'right', sch.at && this.island.anchors[sch.at]?.face || 'down']);
      }
    }
  }
  planNext(n) {
    const s = n.sched;
    if (s.act === 'home') {
      const d = this.island.anchors['door_' + (n.def.home === 'shop' ? 'shop' : n.def.home)] || this.island.anchors['door_' + n.id];
      if (d && this.walkTo(n, d.x, d.y)) n.goingHome = true;
      else this.goInside(n);
      return;
    }
    const a = this.island.anchors[s.at] || this.island.anchors[(s.spots || ['square'])[0]];
    let tx = a.x, ty = a.y;
    if (s.act === 'wander' || s.act === 'roam' || s.act === 'garden') { const q = this.randomNear(a, s.r || 2); if (q) { tx = q[0]; ty = q[1]; } }
    if (!this.walkTo(n, tx, ty)) { n.x = tx; n.y = ty; this.arrive(n); }
  }

  // ---------------------------------------------------------------- talking
  sub(text) {
    return text.replace(/\{name\}/g, this.state.name || 'friend');
  }
  ctxFor(id, extra = {}) {
    return { name: this.state.name, flags: this.flags, tier: id ? this.tier(id) : 0, season: this.season, weather: this.weather, tod: this.tod(), ferryDay: this.ferryDay, today: this.state.today.key === this.key ? this.state.today : {}, ...extra };
  }
  speakerSpec(id) { return id ? { name: PEOPLE[id].name, spec: PEOPLE[id].look, plate: PEOPLE[id].plate, voice: PEOPLE[id].voice } : null; }
  async say(id, text) {
    const n = id && this.npcById[id];
    let expr = null;
    const m = /^\[(\w+)\]\s*/.exec(text);
    if (m) { expr = m[1]; text = text.slice(m[0].length); }
    text = this.sub(text);
    if (n) n.expr = expr;
    await this.ui.say(this.speakerSpec(id), text, expr, (open) => { if (n) n.mouth = open; });
    if (n) { n.mouth = false; }
  }
  async run(id, steps, ctx) {
    if (!steps) return;
    for (const st of steps) {
      if (st == null) continue;
      if (typeof st === 'function') {
        const r = st(ctx);
        if (Array.isArray(r)) await this.run(id, r, ctx);
        else if (r) await this.say(id, r);
      } else if (typeof st === 'string') await this.say(id, st);
      else if (st.c) {
        const i = await this.ui.choose(st.c.map((o) => this.sub(o[0])));
        const [, then, fx] = st.c[i];
        if (fx) await this.applyFx(id, fx);
        await this.run(id, then, ctx);
      } else if (st.fx) await this.applyFx(id, st.fx);
      else if (st.who) await this.say(st.who, st.t);
    }
  }
  async applyFx(id, fx) {
    if (fx.pts && id) this.addPts(id, fx.pts);
    if (fx.flag) { if (Array.isArray(fx.flag)) this.flags[fx.flag[0]] = fx.flag[1]; else this.flags[fx.flag] = true; }
    if (fx.flagFor) this.addPts(fx.flagFor[0], fx.flagFor[1]);
    if (fx.tool) {
      this.state.tools[fx.tool] = true;
      const nm = { rod: 'Fishing rod', net: 'Insect net', shovel: 'Shovel' }[fx.tool];
      audio.sfx('find');
      await this.ui.toastWait('tool:' + fx.tool, `Received: ${nm}`, fx.tool === 'rod' ? 'Face the water and press Cast. Wait for it to go properly under.' : fx.tool === 'net' ? 'Walk up slowly. Push the stick only a little to creep.' : 'Dig where the ground looks disturbed.');
    }
    if (fx.give) { this.addItem(fx.give); audio.sfx('pick'); await this.ui.toastWait(fx.give, `Received: ${ITEMS[fx.give].name}`, null); }
    if (fx.lightOn) { this.flags.lighthouse = true; audio.sfx('light'); await wait(1800); }
    this.dirty();
  }
  addPts(id, n) {
    const f = this.friend(id);
    const before = tierOf(f.pts);
    f.pts = Math.max(0, f.pts + n);
    const after = tierOf(f.pts);
    if (n > 0) { const npc = this.npcById[id]; if (npc && npc.visible) this.particles.push({ type: 'heart', x: npc.x + 0.25, y: npc.y - 1.6, gy: npc.y, vx: 0, vy: -0.5, life: 1, max: 1 }); }
    if (after > before) audio.sfx('heart');
    this.dirty();
  }

  faceEach(n) {
    const p = this.player;
    const dx = n.x - p.x, dy = n.y - p.y;
    if (Math.abs(dx) > Math.abs(dy)) { p.face = dx > 0 ? 'right' : 'left'; if (!n.sit && !n.act) n.face = dx > 0 ? 'left' : 'right'; }
    else { p.face = dy > 0 ? 'down' : 'up'; if (!n.sit && !n.act) n.face = dy > 0 ? 'up' : 'down'; }
  }

  async talkTo(n) {
    if (this.ui.busy) return;
    this.ui.busy = true;
    n.talking = true;
    n.path && (n.mode = 'idle', n.path = null);
    this.faceEach(n);
    try { await this.conversation(n.id); }
    finally {
      n.talking = false; n.expr = null; n.mouth = false;
      if (n.sched && n.mode !== 'hold') { n.mode = 'idle'; if (!n.sit && !n.act) n.waitT = 2; }
      this.ui.endTalk();
      this.ui.busy = false;
      this.updateHud();
    }
  }

  async conversation(id) {
    const T = TALK[id], f = this.friend(id);
    const c = this.ctxFor(id);
    if (!f.met) {
      await this.run(id, T.intro, c);
      f.met = true;
      f.lastTalk = this.key;
      this.addPts(id, 5);
      this.dirty();
      return;
    }
    if (this.tier(id) >= 3 && !f.closeGiven) {
      await this.run(id, T.close, c);
      const gift = FURNITURE.find((x) => x.gift === id);
      f.closeGiven = true;
      this.addItem(gift.id);
      audio.sfx('find');
      await this.ui.toastWait(gift.id, `Received: ${gift.name}`, 'Put it somewhere at home. Open your bag indoors to place it.');
      return;
    }
    const first = f.lastTalk !== this.key;
    if (first) { f.lastTalk = this.key; this.addPts(id, 1); }
    if (f.events.length) {
      const ev = f.events.shift();
      await this.run(id, T.events[ev], c);
      this.addPts(id, 2);
    } else {
      let line = first ? T.greet(c) : pick(T.again);
      const w = first && T.watch && T.watch(c);
      await this.say(id, line);
      if (w && Math.random() < 0.6) await this.say(id, w);
    }
    // what next?
    const opts = [['Chat', 'chat']];
    if (this.state.inv.some((s) => s && ITEMS[s.id] && ITEMS[s.id].cat !== 'furniture')) opts.push(['I brought you something', 'gift']);
    if (f.request) opts.push(['About that favour', 'favour']);
    opts.push(['See you later', 'bye']);
    const i = await this.ui.choose(opts.map((o) => o[0]));
    const choice = opts[i][1];
    if (choice === 'chat') await this.chat(id);
    else if (choice === 'gift') await this.giveGift(id);
    else if (choice === 'favour') await this.favour(id);
  }

  async chat(id) {
    const T = TALK[id], f = this.friend(id);
    const c = this.ctxFor(id);
    if (f.chatDay !== this.key) { f.chatDay = this.key; f.chats = 0; }
    if (f.chats >= 3) { await this.say(id, pick(T.tired)); return; }
    f.chats++;
    const tier = this.tier(id);
    const fresh = T.topics.filter((t) => t.tier <= tier && !f.seen.includes(t.id) && (!t.when || t.when(c)));
    if (fresh.length && (f.chats <= 2 || Math.random() < 0.5)) {
      const minT = Math.min(...fresh.map((t) => t.tier));
      const tp = pick(fresh.filter((t) => t.tier === minT));
      await this.run(id, tp.steps, c);
      f.seen.push(tp.id);
      if (tp.fx) await this.applyFx(id, tp.fx);
      this.addPts(id, (tp.pts || 0) + (f.chats <= 2 ? 2 : 1));
    } else {
      let k = Math.floor(Math.random() * T.gossip.length);
      if (k === f.lastGossip) k = (k + 1) % T.gossip.length;
      f.lastGossip = k;
      await this.say(id, T.gossip[k]);
      if (f.chats <= 2) this.addPts(id, 1);
    }
    // maybe ask a favour
    if (tier >= 1 && !f.request && f.reqDay !== this.key && Math.random() < 0.4) {
      const want = T.request.pick(c);
      f.request = want; f.reqDay = this.key;
      const ask = typeof T.request.ask === 'function' ? T.request.ask(want) : T.request.ask;
      await this.run(id, ask, c);
      this.ui.notice(`${PEOPLE[id].name} would like ${want.label}.`, 2600);
    }
    this.dirty();
  }

  matches(want, itemId) {
    const it = ITEMS[itemId];
    if (!it) return false;
    if (want.id) return want.id === itemId;
    if (want.cat !== it.cat) return false;
    if (want.where && it.where !== want.where) return false;
    return true;
  }
  async favour(id) {
    const T = TALK[id], f = this.friend(id), want = f.request;
    const slot = this.findSlot((sid) => this.matches(want, sid));
    if (slot < 0) {
      await this.say(id, pick([`No hurry. Whenever you find ${want.label}.`, `It's still ${want.label}, if you come across it. No rush.`, `Still after ${want.label}. Don't put yourself out.`]));
      return;
    }
    const iid = this.state.inv[slot].id;
    this.removeAt(slot, 1);
    await this.run(id, T.request.thanks, this.ctxFor(id));
    const reward = 250 + Math.round(sellPrice(iid) * 0.5 / 10) * 10;
    this.state.coins += reward;
    audio.sfx('coin');
    this.ui.notice(`${PEOPLE[id].name} gave you ${reward} coins.`, 2400);
    f.request = null;
    this.addPts(id, 6);
    this.updateHud();
  }
  async giveGift(id) {
    const T = TALK[id], f = this.friend(id);
    const slot = await this.ui.pickItem(this, `Give ${PEOPLE[id].name} something`, (s) => ITEMS[s.id].cat !== 'furniture');
    if (slot == null) { await this.say(id, pick(['Oh. Never mind, then.', 'No? That\'s all right.'])); return; }
    if (f.giftDay === this.key) { await this.run(id, T.gift.again, this.ctxFor(id)); return; }
    const iid = this.state.inv[slot].id;
    const it = ITEMS[iid];
    const want = f.request;
    if (want && this.matches(want, iid)) {
      this.removeAt(slot, 1);
      await this.run(id, T.request.thanks, this.ctxFor(id));
      const reward = 250 + Math.round(sellPrice(iid) * 0.5 / 10) * 10;
      this.state.coins += reward;
      audio.sfx('coin');
      this.ui.notice(`${PEOPLE[id].name} gave you ${reward} coins.`, 2400);
      f.request = null;
      this.addPts(id, 6);
      f.giftDay = this.key;
      return;
    }
    this.removeAt(slot, 1);
    f.giftDay = this.key;
    this.state.stats.gifts++;
    const pref = T.prefs(iid, it, sellPrice(iid));
    const c = this.ctxFor(id, { giftCat: it.cat });
    await this.run(id, T.gift[pref], c);
    this.addPts(id, { love: 8, like: 4, neutral: 1, dislike: -3 }[pref]);
    const n = this.npcById[id];
    if (n && pref === 'love') n.bubble = { kind: 'heart', life: 2 };
    this.updateHud();
  }

  // ---------------------------------------------------------------- doors
  shopOpen() { return this.hour >= 8 && this.hour < 22; }
  async door(d) {
    const id = d.id;
    const p = this.player;
    if (id === 'exit') return this.exitHome();
    if (id === 'home') {
      if (!this.flags.gotKey) return this.narrate(["It's locked. Juniper has the key."]);
      return this.enterHome();
    }
    if (id === 'lighthouse') return this.narrate(this.flags.lighthouse ? SIGNS.lighthouseOn : SIGNS.lighthouseLocked);
    if (id === 'shop' && this.shopOpen()) {
      audio.sfx('door');
      if (!this.friend('marge').met) {
        this.ui.busy = true;
        try { await this.run('marge', TALK.marge.intro, this.ctxFor('marge')); this.friend('marge').met = true; this.friend('marge').lastTalk = this.key; this.addPts('marge', 5); } finally { this.ui.endTalk(); this.ui.busy = false; }
      }
      return this.ui.openShop(this);
    }
    // knocking
    const owner = d.b.owner;
    audio.sfx('knock');
    this.ui.busy = true;
    try {
      await wait(600);
      const n = this.npcById[owner];
      const inside = owner === 'marge' ? true : n && n.inside;
      if (!inside) {
        await this.ui.say(null, pick(['Nobody answers.', 'No answer. They must be out.', 'You knock. Nothing. The house sounds empty in that particular way.']));
        if (owner === 'wes') await this.ui.say(null, 'The houseboat rocks gently. The hammock on deck is empty.');
        return;
      }
      if (!this.friend(owner).met) {
        await this.ui.say(null, 'The door opens a crack.');
        await this.run(owner, TALK[owner].intro, this.ctxFor(owner));
        this.friend(owner).met = true;
        this.friend(owner).lastTalk = this.key;
        this.addPts(owner, 5);
        return;
      }
      const T = TALK[owner];
      const night = this.hour >= 20 || this.hour < 7;
      const lines = (owner === 'wes' && !night) ? T.knock.day : (T.knock.night || T.knock.day);
      if (owner === 'wes' && !night) await this.ui.say(null, SIGNS.houseboatDay[0]);
      await this.run(owner, lines, this.ctxFor(owner));
    } finally { this.ui.endTalk(); this.ui.busy = false; }
  }

  async enterHome() {
    this.locked = true;
    audio.sfx('door');
    await this.ui.fade(1);
    this.setMap(this.home);
    this.player.x = 5; this.player.y = this.home.h - 1.6; this.player.face = 'up';
    this.r.follow(5, 4, 1, true, this.home);
    if (!this.flags.enteredHome) { this.flags.enteredHome = true; this.dirty(); }
    await this.ui.fade(0);
    this.locked = false;
    this.updateHud();
    if (!this.flags.homeIntro) {
      this.flags.homeIntro = true;
      await this.narrate(['It smells of woodsmoke and old paper. Someone has lit the stove for you.', 'There is a bed, a table, a chair, a lantern. A rag rug that has seen things.', 'Anything you buy at Marge\u2019s can go in here. Open your bag indoors to place it.']);
    }
  }
  async exitHome() {
    if (this.locked) return;
    this.locked = true;
    audio.sfx('door');
    await this.ui.fade(1);
    this.setMap(this.island);
    const d = this.island.doors.find((x) => x.id === 'home');
    this.player.x = d.x; this.player.y = d.y + 0.45; this.player.face = 'down';
    this.r.follow(this.player.x, this.player.y, 1, true, this.island);
    await this.ui.fade(0);
    this.locked = false;
    this.updateHud();
  }

  // ---------------------------------------------------------------- home furniture
  buildHomeFurniture() {
    const m = this.home;
    m.objects = m.objects.filter((o) => o.type !== 'furniture');
    m.block.fill(0);
    m.block[2 * m.w + 1] = 1; m.block[2 * m.w + 2] = 1;
    for (const f of this.state.home.furniture) {
      const it = ITEMS[f.id];
      if (!it) continue;
      const o = { type: 'furniture', id: f.id, kind: it.kind, x: f.x + 0.5, y: f.y + 0.82, tx: f.x, ty: f.y, uid: f.x + ',' + f.y, sortBias: it.flat ? -1 : 0 };
      m.objects.push(o);
      if (!it.flat) m.block[f.y * m.w + f.x] = 1;
    }
    for (const o of m.objects) delete o._cell;
    // rebuild spatial
    m.cells = new Array(m.w * m.h);
    for (const o of m.objects) addToSpatial(m, o);
  }
  placeSpot() {
    const p = this.player, fv = FACE_V[p.face];
    const tx = Math.floor(p.x + fv[0] * 0.9), ty = Math.floor(p.y + fv[1] * 0.9);
    const m = this.home;
    if (!m.in(tx, ty) || m.ground[m.i(tx, ty)] !== G.FLOOR || ty >= m.h - 1) return null;
    if (tx === Math.floor(p.x) && ty === Math.floor(p.y)) return null;
    if (this.state.home.furniture.some((f) => f.x === tx && f.y === ty)) return null;
    if (m.block[m.i(tx, ty)]) return null;
    if ((tx === 4 || tx === 5) && ty >= m.h - 2) return null;
    return [tx, ty];
  }
  placeFurniture(slot) {
    const s = this.state.inv[slot];
    if (!s) return false;
    const spot = this.placeSpot();
    if (!spot) { this.ui.notice('There\u2019s no room right in front of you. Face an empty bit of floor.'); return false; }
    this.state.home.furniture.push({ id: s.id, x: spot[0], y: spot[1] });
    this.removeAt(slot, 1);
    this.buildHomeFurniture();
    audio.sfx('place');
    this.dirty();
    return true;
  }
  takeFurniture(o) {
    if (!this.hasRoom(o.id)) return this.ui.notice("Your bag's full.");
    const k = this.state.home.furniture.findIndex((f) => f.x === o.tx && f.y === o.ty);
    if (k < 0) return;
    this.state.home.furniture.splice(k, 1);
    this.addItem(o.id);
    this.buildHomeFurniture();
    audio.sfx('pick');
    this.ui.toast(o.id, ITEMS[o.id].name, null, true);
    this.dirty();
  }

  dropItem(slot) {
    const s = this.state.inv[slot];
    if (!s || this.map.kind !== 'island') return;
    const it = ITEMS[s.id], p = this.player;
    this.removeAt(slot, 1);
    if (it.cat === 'fish' || it.cat === 'bug') {
      audio.sfx(it.cat === 'fish' ? 'splash' : 'swish');
      this.ui.notice(it.cat === 'fish' ? `You let the ${it.name.toLowerCase()} go. It doesn't look back.` : `The ${it.name.toLowerCase()} is off without a word.`, 2000);
      return;
    }
    const fv = FACE_V[p.face];
    const o = { type: it.cat === 'fruit' ? 'fruit' : 'shell', item: s.id, x: p.x + fv[0] * 0.55, y: p.y + fv[1] * 0.45 + 0.08, id: 'pd' + Date.now().toString(36) + Math.floor(Math.random() * 1e4) };
    this.ground.push(o);
    this.state.day.drops.push({ ...o });
    audio.sfx('place');
    this.dirty();
  }
  restart() { if (this.onRestart) this.onRestart(); }

  // ---------------------------------------------------------------- shop
  stock() {
    if (this.shopStock && this.shopStock.key === this.key) return this.shopStock;
    const R = rng(strHash('shop' + this.key));
    const pool = FURNITURE.filter((f) => !f.gift);
    const items = [];
    while (items.length < 5) { const f = pool[Math.floor(R() * pool.length)]; if (!items.includes(f.id)) items.push(f.id); }
    this.shopStock = { key: this.key, items };
    return this.shopStock;
  }
  sell(slot, n) {
    const s = this.state.inv[slot];
    if (!s) return 0;
    const k = Math.min(n, s.n);
    const price = sellPrice(s.id);
    if (!price) return 0;
    this.removeAt(slot, k);
    this.state.coins += price * k;
    this.state.stats.sold += k;
    this.flags.soldSomething = true;
    audio.sfx('coin');
    this.updateHud();
    this.dirty();
    return price * k;
  }
  buy(id, price) {
    if (this.state.coins < price) return 'poor';
    if (id.startsWith('tool:')) {
      const t = id.slice(5);
      this.state.tools[t] = true;
    } else {
      if (!this.hasRoom(id)) return 'full';
      this.addItem(id);
    }
    this.state.coins -= price;
    audio.sfx('coin');
    this.updateHud();
    this.dirty();
    return 'ok';
  }

  // ---------------------------------------------------------------- projects
  currentProject() {
    for (const p of PROJECTS) if (!this.flags[p.id]) return p;
    return null;
  }
  async contribute(pid, amount) {
    const p = PROJECTS.find((x) => x.id === pid);
    const have = this.state.projects[pid] || 0;
    const k = Math.min(amount, this.state.coins, p.cost - have);
    if (k <= 0) return false;
    this.state.coins -= k;
    this.state.projects[pid] = have + k;
    audio.sfx('coin');
    this.dirty();
    this.updateHud();
    if (this.state.projects[pid] >= p.cost) await this.completeProject(pid);
    return true;
  }
  applyBridge() {
    const m = this.island;
    for (let i = 0; i < m.plank.length; i++) if (m.plank[i] === PLANK.BROKEN) m.plank[i] = PLANK.BRIDGE;
    m.version++;
  }
  async completeProject(pid) {
    this.flags[pid] = true;
    this.dirty();
    this.ui.closePanel();
    if (pid === 'lighthouse') return this.finale();
    for (const id of ORDER) if (this.friend(id).met) this.friend(id).events.push(pid);
    this.locked = true;
    await this.ui.fade(1);
    if (pid === 'bridge') this.applyBridge();
    this.r.invalidate();
    await wait(400);
    await this.ui.fade(0);
    this.locked = false;
    audio.sfx('find');
    await this.ui.toastWait(null, pid === 'bridge' ? 'The footbridge is mended' : 'The lanterns are up', pid === 'bridge' ? 'The east side of the island, and the lighthouse, are open again.' : 'Twelve lanterns, from the dock to the houses. They come on at dusk.');
    this.updateHud();
  }
  async finale() {
    this.ui.busy = true;
    this.locked = true;
    await this.ui.fade(1);
    this.ui.hud(false);
    this.forceHour = 21.3;
    this.clock();
    if (this.map !== this.island) this.setMap(this.island);
    const p = this.player;
    p.x = 55.5; p.y = 19.6; p.face = 'up';
    const spots = { bram: [56.6, 18.4, 'up'], juniper: [54.2, 18.9, 'up'], wes: [57.8, 19.4, 'up'], marge: [53.2, 19.8, 'up'], fennel: [58.6, 18.6, 'up'], ines: [54.6, 20.6, 'up'], hollis: [56.6, 20.2, 'up'] };
    for (const n of this.npcs) {
      const [x, y, f] = spots[n.id];
      n.x = x; n.y = y; n.face = f; n.visible = true; n.inside = false; n.mode = 'hold'; n.act = null; n.sit = false; n.tool = null; n.path = null;
    }
    // frame the lighthouse: in 3D it stands tall, so look further up the hill
    this.camShift = this.r.screenDist ? -3.4 : -1;
    this.r.follow(p.x, p.y + this.camShift, 1, true, this.island);
    await this.ui.fade(0);
    await wait(900);
    await this.run(null, FINALE, this.ctxFor(null));
    this.ui.endTalk();
    await wait(2400);
    await this.ui.fade(1);
    this.forceHour = null;
    this.camShift = 0;
    this.clock();
    for (const id of ORDER) { this.friend(id).events.push('lighthouse'); this.addPts(id, 10); }
    for (const n of this.npcs) this.placeNpc(n, true);
    this.ui.hud(true);
    this.updateHud();
    await this.ui.fade(0);
    this.locked = false;
    this.ui.busy = false;
    await this.ui.toastWait(null, 'The lighthouse is lit', 'It will turn every night now, from dusk till morning. Everyone on the island can see it from their window.');
    this.updateHud();
  }

  // ---------------------------------------------------------------- arrival
  async arrival() {
    this.ui.busy = true;
    await wait(700);
    const bram = this.npcById.bram;
    this.faceEach(bram);
    bram.talking = true;
    try {
      await this.run('bram', TALK.bram.arrival, this.ctxFor('bram'));
      const f = this.friend('bram');
      f.met = true; f.lastTalk = this.key;
      this.addPts('bram', 5);
      this.flags.arrived = true;
      this.flags.arrivedKey = this.key;
      this.dirty();
    } finally {
      bram.talking = false;
      this.ui.endTalk();
      this.ui.busy = false;
    }
    bram.mode = 'idle';
    bram.sched = scheduleAt('bram', this.hour, this.flags);
    bram.schedKey = bram.sched.from + bram.sched.act + (bram.sched.at || '');
    this.planNext(bram);
    this.updateHud();
  }

  // ---------------------------------------------------------------- objectives
  objectives() {
    const f = this.flags, out = [];
    if (!f.gotKey) out.push('Find Juniper. She has your key. Try the square, or knock at her house.');
    else if (!f.enteredHome) out.push('Find your cottage, just west of the square.');
    const met = ORDER.filter((id) => this.friend(id).met).length;
    if (met < 7) {
      let hint = '';
      if (!this.friend('wes').met && met >= 4) hint = ' Wes keeps late hours.';
      else if (!this.friend('marge').met) hint = ' Marge runs the shop.';
      out.push(`Say hello to everyone on the island (${met}/7).${hint}`);
    }
    if (f.gotKey && !f.soldSomething) out.push('Catch or find something and sell it at Marge\u2019s.');
    const pr = this.currentProject();
    if (pr && f.gotKey) out.push(`${pr.name}: ${(this.state.projects[pr.id] || 0).toLocaleString()} of ${pr.cost.toLocaleString()}. The noticeboard is by the bench.`);
    if (!pr) {
      const close = ORDER.filter((id) => this.tier(id) >= 3).length;
      if (close < 7) out.push(`Get to know your neighbours properly (${close}/7 close).`);
    }
    return out.slice(0, 2);
  }
  updateHud() {
    if (this.mode !== 'play') return;
    this.ui.updateHud(this);
  }

  // ---------------------------------------------------------------- saving
  dirty() { this._dirty = true; }
  snapshot() {
    const s = this.state;
    s.pos = { map: this.map.kind, x: +this.player.x.toFixed(2), y: +this.player.y.toFixed(2), face: this.player.face };
    s.savedAt = Date.now();
    return s;
  }
  save() {
    this._dirty = false;
    if (this.mode !== 'play') return;
    const s = this.snapshot();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch {}
    if (this.onSave) this.onSave(s);
  }
}

export function readLocalSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function clearLocalSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }
