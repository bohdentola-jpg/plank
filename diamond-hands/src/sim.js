// The House. One instance runs on the host (a browser tab); everyone else sends it actions
// and mirrors `S`. Knows nothing about rendering or the network.
import { B, BLOCKS, ORES, BASE_PRICE, SOLID, PLACEABLE } from './blocks.js';
import { World, idx, isLot, inHall, SPAWN, W, D, H, G } from './world.js';
import * as Gm from './games.js';

const rand = () => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] / 4294967296; };
const pick = (a) => a[(rand() * a.length) | 0];
const clampStr = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const int = (v) => (Number.isFinite(+v) ? Math.floor(+v) : 0);

const freshTables = () => ({
  slots: { m: [null, null, null, null, null, null] },
  roulette: { ph: 'idle', ends: 0, bets: {}, n: null, hist: [] },
  crash: { ph: 'idle', ends: 0, start: 0, bets: {}, point: null, hist: [] },
  bj: { ph: 'idle', ends: 0, seats: [], turn: -1, dealer: [] },
  mines: {},
  pigs: { ph: 'idle', ends: 0, start: 0, bets: {}, race: null, hist: [] },
  flip: { offers: [], live: null },
});
const freshStats = () => ({ mined: 0, wagered: 0, won: 0, best: 0, worst: 0, paid: 0, mugged: 0, goons: 0, deaths: 0 });
const PURSE = 100;

export class Sim {
  // send(msg) goes to every client including the host's own view
  constructor({ send, state = null, edits = null, seed = null }) {
    this.send = send;
    this.dirty = new Map();
    this.editQ = [];
    this.poses = new Map(); // uid -> [x,y,z,...]
    this.secret = { crash: 0, hole: null, mines: {} };
    this.fuses = [];
    this.mobs = [];
    this.shaken = new Map();
    this.mobId = 1;
    this.acc = { mob: 0, regen: 0, market: 0 };
    if (state) {
      this.S = state;
      this.now = state.now || 0;
      this.world = new World(state.m.seed, { light: false });
      for (const [i, id] of edits || []) this.world.put(i, id);
      this.recover();
    } else {
      this.now = 0;
      this.S = { now: 0, m: null, p: {}, t: freshTables(), due: [] };
      this.newRun(seed);
    }
  }

  // ---- lifecycle ------------------------------------------------------------------
  newRun(seed = null) {
    const S = this.S;
    S.m = {
      seed: (seed ?? rand() * 1e9) >>> 0, day: 1, t0: this.now, quota: 0, paid: 0, over: null, bought: false, jackpot: 500,
      price: { ...BASE_PRICE }, hist: Object.fromEntries(ORES.map((o) => [o, [BASE_PRICE[o]]])),
    };
    S.t = freshTables();
    S.due = [];
    this.secret = { crash: 0, hole: null, mines: {} };
    this.fuses = [];
    this.mobs = [];
    this.world = new World(S.m.seed, { light: false });
    for (const p of Object.values(S.p)) {
      Object.assign(p, { money: PURSE, inv: { [B.TORCH]: 8, [B.PLANKS]: 8 }, pick: 0, hp: 20, gear: {}, stats: freshStats() });
    }
    S.m.quota = Gm.quotaFor(1, this.online().length);
  }

  // A new host took over (or a save was loaded): secrets are gone, so open bets go back.
  recover() {
    const T = this.S.t, back = (uid, amt) => { if (this.S.p[uid] && amt > 0) this.S.p[uid].money += amt; };
    for (const [u, spots] of Object.entries(T.roulette.bets)) if (T.roulette.ph !== 'idle') for (const a of Object.values(spots)) back(u, a);
    for (const [u, b] of Object.entries(T.crash.bets)) if (['wait', 'run'].includes(T.crash.ph) && !b.out) back(u, b.amt);
    for (const s of T.bj.seats) if (!s.res) back(s.uid, s.bet);
    for (const [u, g] of Object.entries(T.mines)) if (g.live) back(u, g.bet);
    for (const [u, bets] of Object.entries(T.pigs.bets)) if (T.pigs.ph !== 'idle') for (const a of Object.values(bets)) back(u, a);
    for (const o of T.flip.offers) back(o.by, o.amt);
    const hist = { r: T.roulette.hist, c: T.crash.hist, g: T.pigs.hist };
    this.S.t = freshTables();
    Object.assign(this.S.t.roulette, { hist: hist.r }); Object.assign(this.S.t.crash, { hist: hist.c }); Object.assign(this.S.t.pigs, { hist: hist.g });
    for (const [i, id] of this.world.edits) if (id === B.TNT) this.world.b[i] = id;
  }

  snapshot() {
    return { k: 'snap', S: JSON.parse(JSON.stringify({ ...this.S, now: this.now })), edits: [...this.world.edits].flat() };
  }

  online() { return Object.values(this.S.p).filter((p) => p.peer); }
  byPeer(peer) { return Object.values(this.S.p).find((p) => p.peer === peer); }

  touch(...path) { this.dirty.set(path.join('/'), path); }
  tp(p) { this.touch('p', p.uid); }
  tt(name) { this.touch('t', name); }
  fx(k, o = {}) { this.send({ k: 'fx', e: k, ...o }); }
  feed(text, tone = '') { this.send({ k: 'feed', text, tone }); }
  tell(p, text, tone = '') { this.send({ k: 'tell', to: p.uid, text, tone }); }

  setBlock(x, y, z, id) {
    const i = idx(x, y, z);
    this.world.put(i, id);
    this.editQ.push(i, id);
  }

  flush() {
    if (this.editQ.length) { this.send({ k: 'b', e: this.editQ }); this.editQ = []; }
    if (this.dirty.size) {
      const u = [];
      for (const path of this.dirty.values()) {
        let v = this.S;
        for (const key of path) v = v?.[key];
        u.push([path, v === undefined ? null : JSON.parse(JSON.stringify(v))]);
      }
      this.dirty.clear();
      this.send({ k: 's', now: this.now, u });
    }
  }

  // ---- money ------------------------------------------------------------------------
  // Take a stake. Returns false (and tells the player) if they can't cover it.
  stake(p, amt) {
    if (amt < 1 || amt > 1e12) return false;
    if (p.money < amt) { this.tell(p, "You can't cover that.", 'bad'); return false; }
    p.money -= amt;
    p.stats.wagered += amt;
    this.tp(p);
    return true;
  }
  // Schedule a settled bet, so the payout lands when the animation does.
  settle(p, bet, win, game, delay = 0) {
    this.S.due.push({ at: this.now + delay, uid: p.uid, bet, win: Math.floor(win), game });
    this.touch('due');
  }
  pay(d) {
    const p = this.S.p[d.uid];
    if (!p) return;
    const net = d.win - d.bet;
    p.money += d.win;
    if (net > 0) { p.stats.won += net; p.stats.best = Math.max(p.stats.best, net); }
    if (net < 0) p.stats.worst = Math.max(p.stats.worst, -net);
    this.tp(p);
    this.fx('settle', { uid: p.uid, bet: d.bet, win: d.win, game: d.game });
    const big = Math.max(150, this.S.m.quota * 0.2);
    if (net >= big) this.feed(`${p.name} won $${net.toLocaleString('en-US')} on ${d.game}`, 'good');
    else if (-net >= big) this.feed(`${p.name} lost $${(-net).toLocaleString('en-US')} on ${d.game}`, 'bad');
  }

  give(p, id, n) { p.inv[id] = (p.inv[id] || 0) + n; if (p.inv[id] <= 0) delete p.inv[id]; this.tp(p); }

  hurt(p, n, why) {
    if (p.hp <= 0 || this.S.m.over) return;
    p.hp = Math.max(0, p.hp - n);
    this.fx('hurt', { uid: p.uid, n });
    if (p.hp === 0) {
      let lost = 0;
      for (const o of ORES) { const n2 = Math.floor((p.inv[o] || 0) / 2); if (n2) { this.give(p, o, -n2); lost += n2; } }
      p.stats.deaths++;
      p.hp = 20;
      this.fx('die', { uid: p.uid });
      this.feed(`${p.name} ${why}${lost ? ` and dropped ${lost} ore` : ''}`, 'bad');
    }
    this.tp(p);
  }

  // ---- players ------------------------------------------------------------------------
  join(peer, a) {
    let uid = clampStr(a.uid, 40).replace(/[^\w-]/g, '') || `u${peer}`;
    while (Object.hasOwn(this.S.p, uid) ? this.S.p[uid].peer && this.S.p[uid].peer !== peer : uid in {}) uid += 'x';
    const S = this.S, isNew = !S.p[uid];
    const p = S.p[uid] || (S.p[uid] = {
      uid, money: PURSE, inv: { [B.TORCH]: 8, [B.PLANKS]: 8 }, pick: 0, hp: 20, gear: {}, stats: freshStats(),
    });
    const wasOff = !p.peer;
    Object.assign(p, {
      peer, name: clampStr(a.name, 14) || 'Mystery guest',
      color: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : '#d8432f', hat: int(a.hat) % 7,
    });
    this.tp(p);
    if (S.m.day === 1 && !S.m.over) { const q = Gm.quotaFor(1, this.online().length); if (q > S.m.quota) { S.m.quota = q; this.touch('m'); } }
    if (wasOff) this.feed(`${p.name} ${isNew ? 'walked in with $' + PURSE : 'is back'}`);
    return p;
  }
  leave(peer) {
    const p = this.byPeer(peer);
    if (!p) return;
    p.peer = null;
    this.poses.delete(p.uid);
    const f = this.S.t.flip;
    for (const o of f.offers.filter((q) => q.by === p.uid)) p.money += o.amt;
    f.offers = f.offers.filter((q) => q.by !== p.uid);
    this.tt('flip'); this.tp(p);
    this.feed(`${p.name} left the table`);
  }

  // ---- actions --------------------------------------------------------------------------
  act(peer, a) {
    if (!a || typeof a !== 'object' || typeof a.a !== 'string') return;
    if (a.a === 'hello') return this.join(peer, a);
    const p = this.byPeer(peer);
    if (!p) return;
    if (this.S.m.over && !['restart', 'chat', 'emote'].includes(a.a)) return;
    const f = Object.hasOwn(ACTIONS, a.a) && ACTIONS[a.a];
    if (f) f.call(this, p, a);
  }

  near(p, x, y, z, r = 8) {
    const q = this.poses.get(p.uid);
    return !q || Math.hypot(q[0] - x, q[1] + 1.5 - y, q[2] - z) < r;
  }

  openLucky(p, x, y, z) {
    const r = rand(), day = this.S.m.day, name = p.name;
    this.fx('lucky', { x, y, z });
    const cash = (n) => { p.money += n; this.tp(p); this.tell(p, `Lucky block: $${n}!`, 'good'); };
    const ore = (id, n) => { this.give(p, id, n); this.fx('got', { uid: p.uid, id, n }); this.tell(p, `Lucky block: ${n} ${BLOCKS[id].name.toLowerCase()}`, 'good'); };
    const safe = p.gear.charm;
    if (r < 0.28) cash(Math.round((20 + rand() * 80) * day));
    else if (r < 0.48) ore(B.GOLD, 3 + (rand() * 6 | 0));
    else if (r < 0.6) ore(B.DIAMOND, 1 + (rand() * 4 | 0));
    else if (r < 0.7) ore(B.TNT, 3);
    else if (r < 0.74) { cash(500 * day); this.feed(`${name} cracked a golden lucky block`, 'good'); }
    else if (safe) ore(B.EMERALD, 2);
    else if (r < 0.86) { this.setBlock(x, y, z, B.TNT); this.light(x, y, z, p, 1.4); this.tell(p, 'Lucky block: that is ticking.', 'bad'); }
    else if (r < 0.95) { for (let i = 0; i < 2; i++) this.spawnMob(x + 0.5, y + 0.2, z + 0.5); this.tell(p, 'Lucky block: debt collectors!', 'bad'); }
    else { const cut = Math.floor(p.money * 0.1); p.money -= cut; this.tp(p); this.tell(p, `Lucky block: surprise tax, -$${cut}`, 'bad'); }
  }

  light(x, y, z, p, delay = 2.4) {
    if (this.fuses.some((q) => q.x === x && q.y === y && q.z === z)) return;
    this.fuses.push({ x, y, z, uid: p?.uid, at: this.now + delay });
    this.fx('fuse', { x, y, z, d: delay });
  }

  explode({ x, y, z, uid }) {
    const wd = this.world, R = 3.6, p = this.S.p[uid], got = {};
    if (wd.get(x, y, z) !== B.TNT) return;
    this.setBlock(x, y, z, 0);
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) {
      const X = x + dx, Y = y + dy, Z = z + dz, d = Math.hypot(dx, dy, dz) + rand() * 0.7;
      if (d > R || X < 0 || Z < 0 || X >= W || Z >= D || Y < 1 || Y >= H || isLot(X, Y, Z)) continue;
      const id = wd.get(X, Y, Z);
      if (!id || !Number.isFinite(BLOCKS[id].hard) || id === B.WATER) continue;
      if (id === B.TNT) { this.light(X, Y, Z, p, 0.15 + rand() * 0.3); continue; }
      if (BLOCKS[id].ore) got[id] = (got[id] || 0) + 1;
      this.setBlock(X, Y, Z, 0);
    }
    this.fx('boom', { x, y, z });
    if (p) for (const [id, n] of Object.entries(got)) { this.give(p, id, n); p.stats.mined += n; this.fx('got', { uid, id: +id, n }); }
    for (const q of this.online()) {
      const o = this.poses.get(q.uid);
      if (!o) continue;
      const d = Math.hypot(o[0] - x - 0.5, o[1] + 0.9 - y - 0.5, o[2] - z - 0.5);
      if (d < 6) this.hurt(q, Math.ceil((6 - d) * 3.2), 'stood too close to the TNT');
    }
    for (const m of [...this.mobs]) if (Math.hypot(m.x - x, m.y - y, m.z - z) < 5) this.killMob(m, p);
  }

  // ---- debt collectors ----------------------------------------------------------------
  spawnMob(x, y, z) { if (this.mobs.length < 14) this.mobs.push({ id: this.mobId++, x, y, z, vy: 0, yaw: 0, hp: 3, born: this.now, kx: 0, kz: 0 }); }
  killMob(m, p) {
    this.mobs = this.mobs.filter((q) => q !== m);
    this.fx('poof', { x: m.x, y: m.y + 1, z: m.z });
    if (!p) return;
    const loot = Math.round((15 + rand() * 15) * this.S.m.day);
    p.money += loot; p.stats.goons++;
    this.tp(p);
    this.tell(p, `Collector dropped $${loot}`, 'good');
  }
  tickMobs(dt) {
    const wd = this.world, S = this.S, night = this.phase() > Gm.NIGHT_AT;
    const targets = this.online().map((p) => [p, this.poses.get(p.uid)]).filter(([, q]) => q);
    const cap = night ? Math.min(12, targets.length * 2 + Math.floor(S.m.day / 2)) : 0;
    if (this.mobs.length < cap && rand() < dt * 0.22) {
      const [, q] = pick(targets) || [];
      if (q && !isLot(q[0] | 0, 60, q[2] | 0)) {
        // caves are mostly rock, so probe a few directions before giving up
        for (let tries = 0, done = false; tries < 14 && !done; tries++) {
          const an = rand() * 6.283, r = 9 + rand() * 11;
          const x = Math.floor(q[0] + Math.cos(an) * r), z = Math.floor(q[2] + Math.sin(an) * r);
          if (x < 2 || z < 2 || x > W - 3 || z > D - 3 || isLot(x, 60, z)) continue;
          for (let k = 0; k < 14; k++) {
            const y = Math.floor(q[1]) + (k % 2 ? -(k >> 1) : k >> 1);
            if (y > 1 && y < H - 3 && wd.solid(x, y - 1, z) && !wd.get(x, y, z) && !wd.get(x, y + 1, z)) { this.spawnMob(x + 0.5, y, z + 0.5); done = true; break; }
          }
        }
      }
    }
    for (const m of [...this.mobs]) {
      let best = null, bd = 34;
      for (const [p, q] of targets) {
        const d = Math.hypot(q[0] - m.x, (q[1] - m.y) * 1.5, q[2] - m.z);
        if (d < bd && !isLot(q[0] | 0, 60, q[2] | 0)) { bd = d; best = [p, q]; }
      }
      if (!best || (!night && this.now - m.born > 25)) {
        if (this.now - m.born > 20) { this.mobs = this.mobs.filter((o) => o !== m); this.fx('poof', { x: m.x, y: m.y + 1, z: m.z }); continue; }
      }
      // walled off from the target? give up the spot so another can try from elsewhere
      if (best && !(bd > (m.best ?? 99) - 0.5)) { m.best = bd; m.gain = this.now; }
      if (best && this.now - (m.gain ?? m.born) > 5) { this.mobs = this.mobs.filter((o) => o !== m); continue; }
      const speed = 3.3 + S.m.day * 0.12;
      let vx = 0, vz = 0;
      if (best) {
        const dx = best[1][0] - m.x, dz = best[1][2] - m.z, l = Math.hypot(dx, dz) || 1;
        m.yaw = Math.atan2(-dx, -dz);
        if (l > 0.95) { vx = dx / l * speed; vz = dz / l * speed; }
        if (Math.hypot(dx, dz) < 1.15 && Math.abs(best[1][1] - m.y) < 1.6 && this.now - m.born > 0.8 && !(this.now < (this.shaken.get(best[0].uid) || 0))) {
          this.shaken.set(best[0].uid, this.now + 4); // one mugging at a time
          const p = best[0], cut = Math.min(p.money, Math.max(10, Math.floor(p.money * 0.15)));
          p.money -= cut; p.stats.mugged += cut;
          this.mobs = this.mobs.filter((o) => o !== m);
          this.fx('poof', { x: m.x, y: m.y + 1, z: m.z });
          this.fx('mug', { uid: p.uid });
          this.hurt(p, 4, 'got a visit from the collectors');
          this.tp(p);
          this.tell(p, `A collector took $${cut.toLocaleString('en-US')}`, 'bad');
          continue;
        }
      }
      for (const o of this.mobs) { // keep out of each other's pockets
        const ax = m.x - o.x, az = m.z - o.z, q = Math.hypot(ax, az);
        if (o !== m && q < 1.3 && Math.abs(m.y - o.y) < 2) { const push = (1.3 - q) * 4; vx += (q > 0.01 ? ax / q : m.id % 2 - 0.5) * push; vz += (q > 0.01 ? az / q : o.id % 2 - 0.5) * push; }
      }
      m.kx *= 0.82; m.kz *= 0.82;
      vx += m.kx; vz += m.kz;
      const free = (x, y, z) => ![-0.28, 0.28].some((ax) => [-0.28, 0.28].some((az) => [0.05, 1, 1.7].some((h) => wd.solid(Math.floor(x + ax), Math.floor(y + h), Math.floor(z + az)))));
      let blocked = false;
      if (free(m.x + vx * dt, m.y, m.z)) m.x += vx * dt; else blocked = true;
      if (free(m.x, m.y, m.z + vz * dt)) m.z += vz * dt; else blocked = true;
      const ground = !free(m.x, m.y - 0.06, m.z);
      if (ground && m.vy <= 0) m.vy = blocked ? 8.2 : 0; else m.vy = Math.max(-30, m.vy - 24 * dt);
      if (free(m.x, m.y + m.vy * dt, m.z)) m.y += m.vy * dt;
      else { if (m.vy < 0) { m.y = Math.floor(m.y + 0.01); if (!free(m.x, m.y, m.z)) m.y += 1; } m.vy = 0; }
      if (m.y < 1) this.killMob(m, null);
    }
    this.send({ k: 'mobs', l: this.mobs.map((m) => [m.id, +m.x.toFixed(2), +m.y.toFixed(2), +m.z.toFixed(2), +m.yaw.toFixed(2)]) });
  }

  // ---- clock ---------------------------------------------------------------------------
  phase() { return (this.now - this.S.m.t0) / Gm.DAY_LEN; }

  dawn() {
    const { m } = this.S;
    if (m.paid >= m.quota) {
      const extra = m.paid - m.quota;
      if (m.day === Gm.DAYS && !m.bought) {
        m.bought = true;
        this.fx('bought');
        this.feed('The debt is cleared. You own the casino now.', 'good');
      }
      m.day++;
      m.t0 = this.now;
      m.quota = Gm.quotaFor(m.day, this.online().length);
      m.paid = Math.min(extra, m.quota);
      this.fx('dawn', { day: m.day });
    } else {
      m.over = { day: m.day, short: m.quota - m.paid };
      this.recoverBets();
      this.fx('over');
    }
    this.touch('m');
  }
  recoverBets() { this.S.due.forEach((d) => this.pay(d)); this.S.due = []; this.touch('due'); }

  tick(dt) {
    this.now += dt;
    const S = this.S, { m, t: T } = S, now = this.now;
    if (!m.over) {
      if (S.due.some((d) => d.at <= now)) {
        const ready = S.due.filter((d) => d.at <= now);
        S.due = S.due.filter((d) => d.at > now);
        this.touch('due');
        ready.forEach((d) => this.pay(d));
      }
      for (const f of this.fuses.filter((q) => q.at <= now)) { this.fuses = this.fuses.filter((q) => q !== f); this.explode(f); }
      this.tickRoulette(T.roulette); this.tickCrash(T.crash); this.tickBJ(T.bj); this.tickPigs(T.pigs); this.tickFlip(T.flip);
      if ((this.acc.mob += dt) >= 0.1) { const had = this.mobs.length; if (had || this.phase() > Gm.NIGHT_AT) this.tickMobs(this.acc.mob); this.acc.mob = 0; }
      if ((this.acc.regen += dt) >= 4) { this.acc.regen = 0; for (const p of this.online()) if (p.hp < 20) { p.hp++; this.tp(p); } }
      if ((this.acc.market += dt) >= 12) { this.acc.market = 0; this.tickMarket(); }
      if (this.phase() >= 1) this.dawn();
    }
    this.flush();
  }

  // Prices wander, get pulled back toward base, and now and then lurch.
  tickMarket() {
    const { m } = this.S;
    for (const o of ORES) {
      const b = BASE_PRICE[o];
      let r = m.price[o] / b;
      r *= 1 + (rand() - 0.5) * 0.22 + (1.05 - r) * 0.09;
      if (rand() < 0.025) { const up = rand() < 0.5; r *= up ? 1.7 : 0.55; this.feed(`${BLOCKS[o].name} ${up ? 'is spiking' : 'just crashed'}`, up ? 'good' : 'bad'); }
      m.price[o] = Math.max(1, Math.round(b * Math.min(3.2, Math.max(0.3, r))));
      m.hist[o] = [...m.hist[o], m.price[o]].slice(-30);
    }
    this.touch('m');
  }

  tickRoulette(t) {
    if (t.ph === 'bet' && this.now >= t.ends) {
      t.ph = 'spin'; t.n = (rand() * 37) | 0; t.ends = this.now + 9;
      for (const [uid, spots] of Object.entries(t.bets)) {
        const p = this.S.p[uid]; let bet = 0, win = 0;
        for (const [s, a] of Object.entries(spots)) { bet += a; win += a * Gm.roulettePay(s, t.n); }
        if (p) this.settle(p, bet, win, 'roulette', 6.2);
      }
      this.tt('roulette');
    } else if (t.ph === 'spin' && this.now >= t.ends) {
      t.ph = 'idle'; t.hist = [t.n, ...t.hist].slice(0, 12); t.bets = {};
      this.tt('roulette');
    }
  }

  cashCrash(uid, mult) {
    const t = this.S.t.crash, b = t.bets[uid], p = this.S.p[uid];
    if (!b || b.out) return;
    b.out = mult;
    this.tt('crash');
    if (p) this.settle(p, b.amt, b.amt * mult, 'TNT crash');
    this.fx('cashout', { uid, mult });
  }
  tickCrash(t) {
    if (t.ph === 'wait' && this.now >= t.ends) {
      t.ph = 'run'; t.start = this.now; t.point = null;
      this.secret.crash = Gm.crashPoint(rand());
      this.tt('crash');
    } else if (t.ph === 'run') {
      const e = this.now - t.start, end = this.secret.crash, m = Math.min(Gm.crashMult(e), end);
      for (const [u, b] of Object.entries(t.bets)) if (!b.out && b.auto && m >= b.auto && b.auto <= end) this.cashCrash(u, b.auto);
      if (Gm.crashMult(e) >= end) {
        t.ph = 'boom'; t.point = end; t.ends = this.now + 5;
        t.hist = [end, ...t.hist].slice(0, 12);
        for (const [u, b] of Object.entries(t.bets)) if (!b.out && this.S.p[u]) this.settle(this.S.p[u], b.amt, 0, 'TNT crash');
        this.tt('crash');
      }
    } else if (t.ph === 'boom' && this.now >= t.ends) { t.ph = 'idle'; t.bets = {}; this.tt('crash'); }
  }

  card() { return (rand() * 52) | 0; }
  bjNext(t) {
    // advance to the next live hand, or to the dealer
    do { t.turn++; } while (t.turn < t.seats.length && t.seats[t.turn].done);
    if (t.turn < t.seats.length) t.ends = this.now + 20;
    else {
      t.ph = 'dealer'; t.turn = -1;
      t.dealer = [t.dealer[0], this.secret.hole];
      t.ends = this.now + 1.1;
    }
    this.tt('bj');
  }
  tickBJ(t) {
    if (t.ph === 'idle' || this.now < t.ends) return;
    if (t.ph === 'bet') {
      t.ph = 'play'; t.turn = -1;
      for (const s of t.seats) { s.cards = [this.card(), this.card()]; s.done = Gm.isBJ(s.cards); }
      t.dealer = [this.card(), null]; this.secret.hole = this.card();
      // dealer peeks: a natural ends the round before anyone can double into it
      if (Gm.isBJ([t.dealer[0], this.secret.hole])) t.seats.forEach((s) => { s.done = true; });
      this.bjNext(t);
    } else if (t.ph === 'play') { t.seats[t.turn].done = true; this.bjNext(t); }
    else if (t.ph === 'dealer') {
      const d = Gm.handTotal(t.dealer).t, live = t.seats.some((s) => Gm.handTotal(s.cards).t <= 21 && !Gm.isBJ(s.cards));
      if (d < 17 && live) { t.dealer.push(this.card()); t.ends = this.now + 0.9; } else {
        const dbj = Gm.isBJ(t.dealer);
        for (const s of t.seats) {
          const h = Gm.handTotal(s.cards).t, bj = Gm.isBJ(s.cards);
          const [res, mult] = h > 21 ? ['Bust', 0] : bj && dbj ? ['Push', 1] : bj ? ['Blackjack', 2.5] : dbj ? ['Lose', 0]
            : d > 21 || h > d ? ['Win', 2] : h === d ? ['Push', 1] : ['Lose', 0];
          s.res = res;
          const p = this.S.p[s.uid];
          if (p) this.settle(p, s.bet, s.bet * mult, 'blackjack');
        }
        t.ph = 'done'; t.ends = this.now + 4.5;
      }
      this.tt('bj');
    } else if (t.ph === 'done') { Object.assign(t, { ph: 'idle', seats: [], dealer: [], turn: -1 }); this.tt('bj'); }
  }

  tickPigs(t) {
    if (t.ph === 'bet' && this.now >= t.ends) {
      let r = rand(), w = 0;
      while (w < 4 && (r -= Gm.PIGS[w].p) > 0) w++;
      t.ph = 'race'; t.start = this.now; t.race = { winner: w, seed: (rand() * 1e4) | 0 }; t.ends = this.now + Gm.RACE_LEN + 4;
      for (const [u, bets] of Object.entries(t.bets)) {
        let bet = 0; for (const a of Object.values(bets)) bet += a;
        if (this.S.p[u]) this.settle(this.S.p[u], bet, (bets[w] || 0) * Gm.PIGS[w].odds, 'the pigs', Gm.RACE_LEN - 1.4);
      }
      this.tt('pigs');
    } else if (t.ph === 'race' && this.now >= t.ends) {
      t.hist = [t.race.winner, ...t.hist].slice(0, 12); t.ph = 'idle'; t.bets = {}; t.race = null; this.tt('pigs');
    }
  }
  tickFlip(t) { if (t.live && this.now >= t.live.ends) { t.live = null; this.tt('flip'); } }
}

const bump = (map, key, amt) => { map[key] = (map[key] || 0) + amt; };

const ACTIONS = {
  break(p, a) {
    const x = int(a.x), y = int(a.y), z = int(a.z), id = this.world.get(x, y, z), b = BLOCKS[id];
    const undo = () => this.send({ k: 'b', e: [idx(x, y, z), id] });
    if (x < 0 || z < 0 || x >= W || z >= D || y < 0 || y >= H) return;
    if (!id || !Number.isFinite(b.hard) || isLot(x, y, z) || !this.near(p, x + 0.5, y + 0.5, z + 0.5)) return undo();
    // sustained rate check: nobody mines faster than their pickaxe allows (with slack for lag)
    const cost = b.hard / Gm.pickSpeed(p.pick);
    const bank = this.bank ||= new Map(), last = bank.get(p.uid) || { t: this.now, v: 3 };
    const v = Math.min(3, last.v + this.now - last.t) - cost * 0.8;
    if (v < -0.5) return undo();
    bank.set(p.uid, { t: this.now, v });
    if (id === B.TNT) { this.light(x, y, z, p); return undo(); }
    this.setBlock(x, y, z, 0);
    // a torch standing on the broken block falls too
    if (y + 1 < H && this.world.get(x, y + 1, z) === B.TORCH) { this.setBlock(x, y + 1, z, 0); this.give(p, B.TORCH, 1); }
    if (id === B.LUCKY) return this.openLucky(p, x, y, z);
    const drop = b.drop === undefined ? id : b.drop;
    if (!drop) return;
    const n = b.ore ? 1 + Math.floor(Gm.pickFortune(p.pick)) + (rand() < Gm.pickFortune(p.pick) % 1 ? 1 : 0) : 1;
    if (b.ore) p.stats.mined += n;
    this.give(p, drop, n);
    this.fx('got', { uid: p.uid, id: drop, n });
  },
  place(p, a) {
    const x = int(a.x), y = int(a.y), z = int(a.z), id = int(a.id), cur = this.world.get(x, y, z);
    if (x < 0 || z < 0 || x >= W || z >= D || y < 1 || y >= H - 1) return;
    const ok = PLACEABLE.includes(id) && (p.inv[id] || 0) > 0 && (cur === B.AIR || cur === B.WATER || cur === B.LAVA)
      && !isLot(x, y, z) && !(isLot(x, 60, z)) && this.near(p, x + 0.5, y + 0.5, z + 0.5);
    if (!ok) { this.send({ k: 'b', e: [idx(x, y, z), cur] }); return this.tp(p); }
    this.setBlock(x, y, z, id);
    this.give(p, id, -1);
  },
  hit(p, a) {
    const m = this.mobs.find((q) => q.id === a.id), q = this.poses.get(p.uid);
    if (!m || (q && Math.hypot(q[0] - m.x, q[1] - m.y, q[2] - m.z) > 6)) return;
    m.hp -= 1 + (p.pick >= 5 ? 1 : 0);
    this.fx('whack', { x: m.x, y: m.y + 1.2, z: m.z });
    if (m.hp <= 0) return this.killMob(m, p);
    if (q) { const l = Math.hypot(m.x - q[0], m.z - q[2]) || 1; m.kx = (m.x - q[0]) / l * 14; m.kz = (m.z - q[2]) / l * 14; m.vy = 4; }
  },
  hurt(p, a) {
    const why = { fall: 'forgot about gravity', lava: 'took a lava bath', drown: 'forgot to breathe', void: 'left the map' }[a.why];
    if (why) this.hurt(p, Math.min(20, Math.max(1, int(a.n))), why);
  },

  // ---- cashier, shop, forge, vault ----
  sell(p, a) {
    const { price } = this.S.m, list = a.id ? [int(a.id)] : ORES;
    let sum = 0, n = 0;
    for (const o of list) if (ORES.includes(o) && p.inv[o]) { sum += p.inv[o] * price[o]; n += p.inv[o]; delete p.inv[o]; }
    if (!sum) return this.tell(p, 'No ore to sell.', 'bad');
    this.tp(p);
    if (!a.double) { p.money += sum; this.fx('sold', { uid: p.uid, amt: sum }); return; }
    p.stats.wagered += sum;
    const win = rand() < 0.49;
    this.fx('dbl', { uid: p.uid, win, amt: sum });
    this.settle(p, sum, win ? sum * 2 : 0, 'double or nothing', 1.6);
  },
  buy(p, a) {
    const it = Gm.SHOP.find((s) => s.id === a.id);
    if (!it || (it.once && p.gear[it.id])) return;
    if (it.id === 'medkit' && p.hp >= 20) return this.tell(p, 'You feel fine already.');
    if (p.money < it.price) return this.tell(p, "You can't cover that.", 'bad');
    p.money -= it.price;
    if (it.block) p.inv[it.block] = (p.inv[it.block] || 0) + it.n;
    if (it.once) p.gear[it.id] = 1;
    if (it.id === 'medkit') p.hp = 20;
    this.tp(p);
    this.fx('buy', { uid: p.uid });
    if (it.id === 'gold') this.feed(`${p.name} bought a gold brick. Why?`);
  },
  forge(p) {
    if (p.pick >= Gm.MAX_PICK) return;
    const c = Gm.forgeCost(p.pick);
    if (p.money < c) return this.tell(p, "You can't cover that.", 'bad');
    p.money -= c;
    const win = rand() < Gm.forgeOdds(p.pick), was = p.pick;
    p.pick = win ? p.pick + 1 : Math.max(0, p.pick - (p.pick >= 4 ? 1 : 0));
    this.tp(p);
    this.fx('forge', { uid: p.uid, win, was, lvl: p.pick });
    if (win && p.pick >= 6) this.feed(`${p.name} forged a ${Gm.PICK_NAMES[p.pick]} pickaxe`, 'good');
    if (!win && was >= 6) this.feed(`${p.name}'s ${Gm.PICK_NAMES[was]} pickaxe cracked`, 'bad');
  },
  pay(p, a) {
    const { m } = this.S, amt = Math.min(int(a.amt), p.money, m.quota - m.paid);
    if (amt < 1) return;
    p.money -= amt; m.paid += amt; p.stats.paid += amt;
    this.tp(p); this.touch('m');
    this.fx('paid', { uid: p.uid, amt });
    this.feed(`${p.name} paid $${amt.toLocaleString('en-US')} of the debt`, 'good');
    if (m.paid >= m.quota) this.feed('Debt covered for today. The rest of the night is yours.', 'good');
  },
  dawn(p) {
    if (this.S.m.paid < this.S.m.quota) return;
    this.feed(`${p.name} rang in the dawn`);
    this.dawn();
  },
  gift(p, a) {
    const q = this.S.p[a.to], amt = int(a.amt);
    if (!Object.hasOwn(this.S.p, a.to) || q === p || amt < 1 || amt > p.money) return;
    p.money -= amt; q.money += amt;
    this.tp(p); this.tp(q);
    this.feed(`${p.name} slipped ${q.name} $${amt.toLocaleString('en-US')}`);
    this.fx('gift', { uid: q.uid });
  },
  chat(p, a) { const text = clampStr(a.text, 140); if (text) this.send({ k: 'chat', uid: p.uid, name: p.name, color: p.color, text }); },
  emote(p, a) { this.fx('emote', { uid: p.uid, n: int(a.n) % 6 }); },
  restart() {
    if (!this.S.m.over) return;
    this.newRun();
    this.dirty.clear(); this.editQ = [];
    this.send(this.snapshot());
  },

  // ---- casino ----
  slot(p, a) {
    const t = this.S.t.slots, i = int(a.m), cur = t.m[i], bet = int(a.bet);
    if (i < 0 || i > 5 || (cur && this.now < cur.t + 2.6)) return;
    if (!this.stake(p, bet)) return;
    const r = [Gm.spinReel(rand()), Gm.spinReel(rand()), Gm.spinReel(rand())], res = Gm.slotPay(...r);
    let win = bet * res.mult;
    this.S.m.jackpot += bet * Gm.JACKPOT_CUT;
    if (res.jackpot) { const j = Math.floor(this.S.m.jackpot); win += j; this.S.m.jackpot = 500; this.feed(`JACKPOT: ${p.name} takes $${j.toLocaleString('en-US')}`, 'good'); }
    t.m[i] = { uid: p.uid, r, t: this.now, bet, win, line: res.line };
    this.tt('slots'); this.touch('m');
    this.settle(p, bet, win, 'slots', 2.3);
  },
  rbet(p, a) {
    const t = this.S.t.roulette, amt = int(a.amt);
    if (t.ph === 'spin' || !Gm.validSpot(a.spot) || !this.stake(p, amt)) return;
    if (t.ph === 'idle') { t.ph = 'bet'; t.ends = this.now + 16; t.bets = {}; t.n = null; }
    bump(t.bets[p.uid] ||= {}, a.spot, amt);
    this.tt('roulette');
  },
  rclear(p) {
    const t = this.S.t.roulette, b = t.bets[p.uid];
    if (t.ph !== 'bet' || !b) return;
    for (const v of Object.values(b)) { p.money += v; p.stats.wagered -= v; }
    delete t.bets[p.uid];
    if (!Object.keys(t.bets).length) t.ph = 'idle';
    this.tp(p); this.tt('roulette');
  },
  cbet(p, a) {
    const t = this.S.t.crash;
    if (!['idle', 'wait'].includes(t.ph) || t.bets[p.uid] || !this.stake(p, int(a.amt))) return;
    if (t.ph === 'idle') { t.ph = 'wait'; t.ends = this.now + 9; t.bets = {}; }
    const auto = +a.auto;
    t.bets[p.uid] = { amt: int(a.amt), auto: auto >= 1.01 && auto < 1000 ? Math.floor(auto * 100) / 100 : 0, out: 0 };
    this.tt('crash');
  },
  cout(p) {
    const t = this.S.t.crash;
    if (t.ph !== 'run') return;
    const m = Gm.crashMult(this.now - t.start);
    if (m < this.secret.crash) this.cashCrash(p.uid, m);
  },
  bjbet(p, a) {
    const t = this.S.t.bj;
    if (!['idle', 'bet'].includes(t.ph) || t.seats.length >= 6 || t.seats.some((s) => s.uid === p.uid) || !this.stake(p, int(a.amt))) return;
    if (t.ph === 'idle') { t.ph = 'bet'; t.ends = this.now + (this.online().length > 1 ? 10 : 2.5); t.seats = []; t.dealer = []; }
    t.seats.push({ uid: p.uid, bet: int(a.amt), cards: [], done: false, res: null });
    this.tt('bj');
  },
  bj(p, a) {
    const t = this.S.t.bj, s = t.seats[t.turn];
    if (t.ph !== 'play' || !s || s.uid !== p.uid) return;
    if (a.m === 'stand') s.done = true;
    else if (a.m === 'hit') { s.cards.push(this.card()); if (Gm.handTotal(s.cards).t >= 21) s.done = true; }
    else if (a.m === 'double') {
      if (s.cards.length !== 2 || !this.stake(p, s.bet)) return;
      s.bet *= 2; s.cards.push(this.card()); s.done = true;
    } else return;
    t.ends = this.now + 20;
    if (s.done) this.bjNext(t);
    this.tt('bj');
  },
  mstart(p, a) {
    const g = this.S.t.mines[p.uid], bombs = int(a.bombs);
    if ((g && g.live) || bombs < 1 || bombs > 20 || !this.stake(p, int(a.bet))) return;
    const cells = [...Array(25).keys()];
    for (let i = 24; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
    this.secret.mines[p.uid] = new Set(cells.slice(0, bombs));
    this.S.t.mines[p.uid] = { bet: int(a.bet), bombs, open: [], live: true, mult: 1, shown: null };
    this.tt('mines');
  },
  mopen(p, a) {
    const g = this.S.t.mines[p.uid], i = int(a.i), sec = this.secret.mines[p.uid];
    if (!g?.live || !sec || i < 0 || i > 24 || g.open.includes(i)) return;
    if (sec.has(i)) {
      g.live = false; g.shown = [...sec]; g.hit = i; g.mult = 0;
      this.settle(p, g.bet, 0, 'mines');
    } else {
      g.open.push(i); g.mult = Gm.minesMult(g.bombs, g.open.length);
      if (g.open.length === 25 - g.bombs) return ACTIONS.mcash.call(this, p);
    }
    this.tt('mines');
  },
  mcash(p) {
    const g = this.S.t.mines[p.uid];
    if (!g?.live || !g.open.length) return;
    g.live = false; g.shown = [...this.secret.mines[p.uid]];
    this.settle(p, g.bet, g.bet * g.mult, 'mines');
    this.tt('mines');
  },
  pbet(p, a) {
    const t = this.S.t.pigs, i = int(a.i), amt = int(a.amt);
    if (t.ph === 'race' || i < 0 || i > 4 || !this.stake(p, amt)) return;
    if (t.ph === 'idle') { t.ph = 'bet'; t.ends = this.now + 16; t.bets = {}; }
    bump(t.bets[p.uid] ||= {}, i, amt);
    this.tt('pigs');
  },
  fopen(p, a) {
    const t = this.S.t.flip, amt = int(a.amt);
    if (t.offers.some((o) => o.by === p.uid) || !this.stake(p, amt)) return;
    t.offers.push({ id: `${p.uid}${Math.floor(this.now * 10)}`, by: p.uid, amt, side: a.side ? 1 : 0 });
    this.tt('flip');
    this.feed(`${p.name} wants a coin flip for $${amt.toLocaleString('en-US')}`);
  },
  fcancel(p) {
    const t = this.S.t.flip, o = t.offers.find((q) => q.by === p.uid);
    if (!o) return;
    t.offers = t.offers.filter((q) => q !== o);
    p.money += o.amt; p.stats.wagered -= o.amt;
    this.tp(p); this.tt('flip');
  },
  // vs "house" plays the dealer at 49%; vs a friend it is a clean 50/50 with no cut
  fhouse(p, a) {
    const t = this.S.t.flip, amt = int(a.amt), side = a.side ? 1 : 0;
    if (t.live || !this.stake(p, amt)) return;
    const win = rand() < 0.49;
    t.live = { a: p.uid, b: null, amt, side, res: win ? side : 1 - side, start: this.now, ends: this.now + 5 };
    this.settle(p, amt, win ? amt * 2 : 0, 'a coin flip', 2.6);
    this.tt('flip');
  },
  faccept(p, a) {
    const t = this.S.t.flip, o = t.offers.find((q) => q.id === a.id), q = o && this.S.p[o.by];
    if (!o || !q || q === p || t.live || !this.stake(p, o.amt)) return;
    t.offers = t.offers.filter((r) => r !== o);
    const res = rand() < 0.5 ? 1 : 0, first = res === o.side;
    t.live = { a: q.uid, b: p.uid, amt: o.amt, side: o.side, res, start: this.now, ends: this.now + 5 };
    this.settle(q, o.amt, first ? o.amt * 2 : 0, 'a coin flip', 2.6);
    this.settle(p, o.amt, first ? 0 : o.amt * 2, 'a coin flip', 2.6);
    this.tt('flip');
  },
};
