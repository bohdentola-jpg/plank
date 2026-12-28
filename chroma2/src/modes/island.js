// Story 2, "The Pale Tide": Old Prism, the abandoned first Prism City across the
// strait. Built on the story framework (modes/story.js): this subclass swaps in
// the island's levels, save (profile.island), props, mechanics, enemies and text,
// and reuses everything else (player, course, checkpoints, HUD, dialogue, shop).
import * as THREE from 'three';
import { Story } from './story.js';
import { Environment } from '../world/env.js';
import { Particles } from '../fx/particles.js';
import { Combat } from '../actors/weapons.js';
import { Fighter } from '../actors/fighter.js';
import { CameraRig, PlayerControl } from '../actors/player.js';
import { Course } from '../story/course.js';
import { Checkpoint, JumpPad, HueCore } from '../story/props.js';
import { StoryHUD } from '../story/hud.js';
import { upgradeEffects, UPGRADES, upgradeCost } from '../story/progress.js';
import { grantStoryReward } from '../actors/rewards.js';
import { ISLE, ISLE_ORDER, ACTS, CARDS, CARD_IDS, BLEACH_INK, ISKY, actOf } from '../island/info.js';
import { ensureIsland, readIsland, levelCardsFound, ISLE_CLEAR_SHARDS, ISLE_BOSS_SHARDS } from '../island/progress.js';
import { ISLE_LEVELS } from '../island/levels.js';
import { IslandMechanics } from '../island/mechanics.js';
import { spawnWan, ISLE_SHARDS } from '../island/enemies.js';
import { IslandGate, Postcard, Wick, BixShack, AlbumStand, PierBoat } from '../island/props.js';
import { AdmiralPallor } from '../island/boss.js';
import * as D from '../island/dialogue.js';
import { posOf } from '../story/kit.js';

const SHARD_DROP = { Smudge: 1, Splotch: 2, Splotchling: 1, Splotchlet: 0, Blotter: 2, 'Big Blotter': 6, 'Drab Drone': 2, Warden: 4, Glint: 3, Rumbler: 4, Gooper: 3, Pilfer: 2, ...ISLE_SHARDS };
const RAINBOW = ['#ff7f6b', '#ffd36b', '#9dff8a', '#5ec8ff', '#b06bff'];
const UP = new THREE.Vector3(0, 1, 0);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const damp = (r, dt) => 1 - Math.exp(-r * dt);
const rand = (a, b) => a + Math.random() * (b - a);
const fmtTime = (t) => { t = Math.max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const _v = new THREE.Vector3();

export class IslandStory extends Story {
  constructor(app, opts = {}) {
    super(app, opts);
    this.levelId = ISLE_LEVELS[opts.level] ? opts.level : 'ihub';
    this.isIsland = true;
  }

  get progress() { return readIsland(this.app.profile); }
  ensureStory() { return ensureIsland(this.app.profile); }

  hatchStatus(id) {
    const { cleared } = this.progress;
    if (cleared.includes(id)) return 'cleared';
    const i = ISLE_ORDER.indexOf(id);
    return i === 0 || cleared.includes(ISLE_ORDER[i - 1]) ? 'open' : 'locked';
  }

  // ================================================================ init
  async init() {
    const app = this.app, prof = app.profile;
    const id = this.levelId;
    this.def = ISLE_LEVELS[id];
    this.info = ISLE[id] || null;
    this.isHub = !!this.def.hub;
    this.act = actOf(id);
    this.sector = { num: this.act.num, name: this.act.name, color: this.act.color };
    try { await Promise.race([document.fonts?.load?.('48px "Lilita One"'), new Promise((r) => setTimeout(r, 1200))]); } catch { /* fonts optional */ }
    const st = this.story = this.ensureStory();
    const firstVisit = !st.flags.arrived;
    this.effects = upgradeEffects(st);

    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.08, 900);
    const sky = this.isHub && st.flags.ending ? ISKY.ihubLit : this.def.sky;
    this.env = new Environment(scene, app.renderer, sky);
    this.colors = { 0: new THREE.Color(0xffffff), 1: new THREE.Color(prof.ink || '#ff2e88'), 2: new THREE.Color(BLEACH_INK) };
    const c = this.course = new Course(scene, this.def);
    c.maxLights = app.qualityPreset === 'qa' ? 2 : app.qualityPreset === 'low' ? 3 : 6;
    if (this.def.dark) c.maxLights = Math.max(1, c.maxLights - 1);
    this.def.build(c, this);
    c.finish(app.renderer, this.colors);

    const fx = this.fx = new Particles(scene, 1300);
    const world = this.world = {
      scene, level: c.level, paint: c.paint, fx, colors: this.colors, audio: app.audio,
      fighters: [], listener: new THREE.Vector3(), combatOn: true, canRespawn: false, zipOn: false, flowOn: false, dmgMul: this.effects.power,
      onHit: (a, v, dmg) => this.onHit(a, v, dmg),
      onSplat: (v, a, kind) => this.onSplat(v, a, kind),
      onPlayerHurt: (dmg, a) => this.onPlayerHurt(dmg, a),
      onLowInk: () => this.onLowInk(),
      onSpecial: (f) => this.onSpecial(f),
      onExplosion: (p, r) => { if (this.player && p.distanceTo(this.player.pos) < r * 3) this.rig.shake((0.5 * r) / 3, 0.35); },
      onPop: () => {},
      onEnemyDefeated: (e, a, kind) => this.onEnemyDefeated(e, a, kind),
      onEnemyHurt: () => {},
      onInkStolen: () => { this.hud.toast('A <b>Pilfer</b> swiped your ink! Splash it to get it back!', 3); },
      spawnEnemy: (d) => this.spawnEnemy(d),
    };
    world.combat = this.combat = new Combat(world);

    // ---- player
    const player = this.player = new Fighter(world, { name: prof.name, team: 1, look: prof.look, weapon: prof.weapon, isPlayer: true, color: this.colors[1] });
    world.player = player;
    this.gearMods = { inkRecover: player.mods.inkRecover, special: player.mods.special };
    const baseHurt = Object.getPrototypeOf(player).takeDamage;
    player.takeDamage = (dmg, a, k) => baseHurt.call(player, dmg * this.effects.armor, a, k);
    this.applyUpgrades();
    const { pos: sp, yaw } = this.spawnFor();
    player.spawnPoint.copy(sp);
    player.spawnYaw = yaw;
    player.place(sp.clone(), yaw);
    world.fighters.push(player);
    this.rig = new CameraRig(this.camera);
    this.rig.snap(player, yaw);
    this.control = new PlayerControl(app.input, this.rig);
    if (this.def.dark && c.lights.length < c.maxLights + 1) {
      this.playerLight = new THREE.PointLight(this.colors[1], 7, 11, 1.6);
      this.playerLight.castShadow = false;
      scene.add(this.playerLight);
    }

    // ---- props
    const parent = c.decor, I = c.isle || {};
    this.checkpoints = c.checkpoints.map((d) => new Checkpoint(parent, d.pos, d.yaw));
    this.cpIndex = -1;
    this.pads = c.pads.map((d) => new JumpPad(parent, d));
    this.swatches = [];
    if (this.info) {
      c.swatches.forEach((d, i) => {
        const sid = this.info.cardIds[i];
        if (!sid) return;
        const s = new Postcard(parent, d.pos, CARDS[sid], st.cards.includes(sid));
        s.sid = sid;
        this.swatches.push(s);
      });
    }
    this.core = c.core && this.info ? new HueCore(parent, c.core.pos, this.info.color, { locked: !!(c.core.gate || c.core.need.length) }) : null;
    this.hatches = (I.gates || []).map((d) => new IslandGate(parent, d, ISLE[d.id], this.hatchStatus(d.id), { n: levelCardsFound(st, d.id), total: ISLE[d.id].cardIds.length }));
    this.lifts = [];
    this.gates = [];
    this.shelf = null;
    this.npcs = [];
    if (I.wick) { this.wick = new Wick(parent, { kind: 'wick', pos: I.wick.pos, yaw: I.wick.yaw }); this.npcs.push(this.wick); }
    if (I.shop) this.npcs.push(new BixShack(parent, { kind: 'bix', pos: I.shop.pos, yaw: I.shop.yaw }));
    if (I.album) this.npcs.push(new AlbumStand(parent, { kind: 'album', pos: I.album.pos, yaw: I.album.yaw }));
    this.pierBoat = I.boat ? new PierBoat(parent, I.boat.pos, I.boat.yaw) : null;
    this.boatSpot = I.boat ? I.boat.dock : null;

    // ---- enemies
    this.enemies = [];
    this.toRemove = [];
    for (const d of c.enemies) this.spawnEnemy(d);
    this.gate = c.core?.gate || null;
    this.gateTotal = this.gate ? this.enemies.filter((e) => e.group === this.gate).length : 0;
    this.kills = 0;

    // ---- mechanics
    this.shardsGot = [...(st.got?.[id] || [])];
    this.runShards = 0;
    this.mech = new IslandMechanics(this);

    // ---- boss
    if (this.def.boss) {
      this.boss = new AdmiralPallor(world, c, {
        shake: (a, t) => this.rig.shake(a, t),
        say: (lines) => this.hud.dialog(lines, { blocking: false }),
        warn: (html, t) => this.hud.warn(html, t),
        toast: (html, t) => this.hud.toast(html, t),
        spawn: (kind, pos, o = {}) => this.spawnEnemy({ kind, pos, group: 'boss', spawnIn: true, ...o }),
        minionCount: () => this.enemies.filter((e) => e.alive && e.group === 'boss').length,
        clearMinions: () => { for (const e of this.enemies) if (e.alive && e.group === 'boss') e.die(this.player, 'clear'); },
        onDefeated: (pos) => this.onBossDefeated(pos),
        music: (n) => this.app.audio?.music(n),
        flash: (col, k = 0.6) => { const u = this.app.post.uniforms; u.uFlash.value = k; u.uFlashColor.value.set(col); },
        cine: (shot) => { this.cine = shot; },
        mech: this.mech,
        story: this,
      });
    }

    // ---- HUD (the framework's, with the island's words)
    const hud = this.hud = new StoryHUD(app);
    this.reword(hud);
    hud.setInk('#' + this.colors[1].getHexString());
    if (this.isHub) {
      hud.setLevel('◆', 'OLD PRISM', '#ffb347');
      hud.swatches(st.cards.length, CARD_IDS.length, null, 'LOST POSTCARDS');
    } else {
      hud.setLevel(this.info.tag, this.info.name.toUpperCase(), this.info.color);
      this.updateSwatchHud();
    }
    hud.coins(prof.coins);
    hud.shards(st.shards);
    if (this.boss) hud.boss(false, this.boss.title, this.boss.marks);

    // ---- state
    this.state = 'play';
    this.time = 0; this.levelTime = 0;
    this.deadT = 0; this.flight = null;
    this.cine = null; this.cineK = 0; this.cineLast = null;
    this.paused = false; this.leaving = false;
    this.talkI = 0; this.lowInkT = -9; this.sparkT = 0;
    this.swatchCoins = 0; this.saveT = 0; this.dirty = false;
    app.audio?.music(null);
    app.audio?.music(this.def.music);
    if (this.isHub) this.initHubScenes(firstVisit, st);
    else {
      hud.banner(`ACT ${this.info.act} · ${this.info.num}`, this.info.name, 3.2);
      this.radioT = 1.6;
      this.radioLines = D.ISLE_RADIO[id];
    }
    app.renderer.compile(scene, this.camera);
  }

  // the HUD's story-1 words -> the island's
  reword(hud) {
    const showClear = hud.showClear.bind(hud);
    hud.showClear = (d, cb) => {
      showClear(d, cb);
      let k = 0;
      const h1 = hud.el.clearCard.querySelector('h1');
      if (h1) h1.innerHTML = 'PRISM RECOVERED!'.split(' ').map((w) => `<span class="w">${[...w].map((ch) => `<span style="--i:${k};--c:${RAINBOW[k++ % RAINBOW.length]}">${ch}</span>`).join('')}</span>`).join(' ');
      hud.el.clearCard.querySelectorAll('.rows span').forEach((s) => { if (s.textContent === 'Lost Swatches') s.textContent = 'Lost Postcards'; });
    };
    const openBook = hud.openBook.bind(hud);
    hud.openBook = (m, onClose) => {
      openBook(m, onClose);
      const card = hud.el.bookCard;
      card.querySelector('h2').textContent = 'THE POSTCARD ALBUM';
      card.querySelector('.sub').innerHTML = 'Postcards from Old Prism, before the fog. Hover one you\'ve found to read it.';
      card.querySelectorAll('.sec h3').forEach((h, i) => { h.firstChild.textContent = `ACT ${ACTS[i].num} · ${ACTS[i].name.toUpperCase()}`; });
      card.querySelectorAll('.tot span').forEach((s) => { s.innerHTML = s.innerHTML.replace('Swatches', 'Postcards').replace('Hue Cores', 'Prisms'); });
    };
    // the key that closes the shop / album is used up too (a ?sim=N re-step would read Esc as "pause")
    const eat = () => { for (const k of ['Escape', 'KeyQ', 'KeyE', 'Enter']) this.app.input.pressedKeys?.delete(k); };
    for (const fn of ['closeShop', 'closeBook']) {
      const orig = hud[fn].bind(hud);
      hud[fn] = (...a) => { eat(); return orig(...a); };
    }
  }

  spawnFor() {
    const c = this.course, from = this.opts.from;
    let sp = c.spawn.pos.clone(), yaw = c.spawn.yaw;
    if (!this.isHub || !from) return { pos: sp, yaw };
    const center = this.def.center ? new THREE.Vector3(...this.def.center) : new THREE.Vector3(0, 0, 5);
    const gate = (c.isle?.gates || []).find((g) => g.id === from);
    if (gate) {
      const dir = new THREE.Vector3(center.x - gate.pos.x, 0, center.z - gate.pos.z).normalize();
      sp = gate.pos.clone().addScaledVector(dir, 3.2); yaw = Math.atan2(dir.x, dir.z);
    } else if (from === 'boat' && c.isle?.boat) { sp = c.isle.boat.dock.clone(); yaw = c.isle.boat.arriveYaw ?? 0; }
    return { pos: sp, yaw };
  }

  initHubScenes(firstVisit, st) {
    const hud = this.hud, o = this.opts;
    this.ambient = this.app.audio?.loop('fountain', { x: 0, y: -2, z: 30, volume: 0.25 });
    if (firstVisit) { this.sceneT = { t: 1.4, lines: D.ARRIVAL, flag: 'arrived', shot: 'wick' }; return; }
    const fresh = o.justCleared;
    if (fresh && o.from === 'i9') { this.endingT = 1.0; return; }
    if (fresh && o.from === 'i3' && !st.flags.act1) { this.sceneT = { t: 1.0, lines: D.ACT1_DONE, flag: 'act1', shot: 'wick' }; return; }
    if (fresh && o.from === 'i6' && !st.flags.act2) { this.sceneT = { t: 1.0, lines: D.ACT2_DONE, flag: 'act2', shot: 'wick' }; return; }
    if (fresh) {
      const next = ISLE_ORDER.find((k) => !st.cleared.includes(k));
      hud.toast(next ? `Prism recovered! <b>${ISLE[next].name}</b> is open.` : 'Prism recovered!', 4);
    } else if (o.from === 'boat') hud.toast('Welcome back to <b>Old Prism</b>.', 3);
    else hud.toast('Click to look around · <b>E</b> to interact', 3);
  }

  spawnEnemy(d) {
    const e = spawnWan(this.world, d);
    if (d.spawnIn) e.aggro = true;
    if (d.foe) e.foe = d.foe;
    if (this.mech && (!this.gate || d.group !== this.gate)) e.spawnedLate = true;
    this.enemies.push(e);
    this.world.fighters.push(e);
    return e;
  }

  onEnemyDefeated(e, attacker, kind) {
    if (attacker === this.player && kind !== 'clear') { this.kills++; this.app.audio?.sfx('ko_confirm', { volume: 0.45 }); }
    if (kind !== 'clear' && kind !== 'fall') {
      let n = SHARD_DROP[e.name] ?? 1;
      if (e.name === 'Pilfer' && e.stolen > 0) { n = 6; this.player.ink = Math.min(1, this.player.ink + e.stolen + 0.25); this.hud.toast('Got your ink back! <b>+6 ◆</b>', 2.2); }
      if (n > 0) this.mech.dropShards(e.center(new THREE.Vector3()), n, 2.5);
    }
    if (e.escaped) this.hud.toast('The Pilfer got away with your ink…', 2.2);
    if (e.group === 'boss' || e.group === 'pump' || (e.group && e.group.startsWith('arena:')) || e.spawnedLate) this.toRemove.push(e);
    if (this.gate && this.core?.locked && e.group === this.gate) {
      const left = this.enemies.filter((x) => x.group === this.gate && x.alive).length;
      if (left === 0) this.checkSeal();
    }
  }

  onSplat(victim, attacker, kind) {
    super.onSplat(victim, attacker, kind);
    if (victim === this.player && kind === 'goo') this.hud.splatted(true, 'Bleached! Back to the last checkpoint…');
  }

  completeLevel() {
    if (this.state === 'clear') return;
    const app = this.app, prof = app.profile, id = this.levelId, hud = this.hud;
    this.state = 'clear';
    this.clearT = 0;
    const st = this.ensureStory();
    const first = !st.cleared.includes(id);
    if (first) { st.cleared.push(id); prof.coins += 400; this.addShards(this.info.boss ? ISLE_BOSS_SHARDS : ISLE_CLEAR_SHARDS); }
    if (!st.best[id] || this.levelTime < st.best[id]) st.best[id] = Math.round(this.levelTime);
    this.firstClear = first;
    this.saveNow();
    hud.coins(prof.coins);
    const core = this.core;
    core.take();
    const cp = core.pos.clone().setY(core.pos.y + 2.3);
    this.fx.explosion(cp, core.color, 3.2);
    this.fx.ring(core.pos.clone().setY(core.pos.y + 0.6), core.color, 0.5, 9, 1.1, { alpha: 0.9 });
    for (let i = 0; i < 5; i++) this.fx.splash(cp, UP, new THREE.Color().setHSL(i / 5, 0.85, 0.6), 14, 8, 0.1, 1.3);
    for (const e of this.enemies) if (e.alive) e.die(this.player, 'clear');
    this.world.combatOn = false;
    this.player.invuln = 999;
    app.audio?.sfx('core_get', { volume: 1 });
    app.audio?.music('story_clear');
    hud.banner('PRISM RECOVERED!', this.info.prism, 4, true);
    hud.tip(null); hud.prompt(null); hud.timer(null);
    this.clearData = {
      num: this.info.tag, name: this.info.name, core: this.info.prism, color: this.info.color, time: fmtTime(this.levelTime),
      swFound: levelCardsFound(st, id), swTotal: this.info.cardIds.length, shards: this.runShards,
      kills: this.kills, coins: (first ? 400 : 0) + this.swatchCoins,
      cta: this.info.boss && first ? 'RELIGHT THE CHROMA LANTERN ▶' : 'BACK TO OLD PRISM ▶',
    };
  }

  continueFromClear() {
    if (this.clearContinued) return;
    this.clearContinued = true;
    this.app.audio?.sfx('ui_select');
    this.leaveTo('ihub', { from: this.levelId, justCleared: this.firstClear }, 'Back to Old Prism…');
  }

  interact(it) {
    const app = this.app, hud = this.hud;
    // the press that opened something is used up (with ?sim=N the same frame is stepped
    // again, and the shop / album would read it as "buy" / "close")
    for (const k of ['KeyE', 'Enter']) app.input.pressedKeys?.delete(k);
    if (it.kind === 'npc') {
      const n = it.n;
      n.greet?.();
      if (n.kind === 'wick') this.talk(D.wickTalk(this.progress, this.talkI++), null, this.npcShot(n));
      else if (n.kind === 'bix') {
        const st = this.ensureStory();
        if (!st.flags.bixTalk) { st.flags.bixTalk = true; this.talk(D.BIX_FIRST, () => this.openShop(n), this.npcShot(n)); }
        else this.openShop(n);
      } else if (n.kind === 'album') this.openBook();
    } else if (it.kind === 'hatch') {
      if (it.h.status === 'locked') { hud.toast(D.ISLE_LOCKED, 2.6); app.audio?.sfx('ui_error'); return; }
      app.audio?.sfx('door_heavy', { volume: 0.9 });
      this.leaveTo(it.h.id, {}, `Heading into ${ISLE[it.h.id].name}…`);
    } else if (it.kind === 'boat') {
      app.input.unlock();
      app.audio?.sfx('door', { volume: 0.5, pitch: 0.7 });
      this.overlayT = this.time;
      this.paused = true;
      app.menus.confirm({
        title: 'THE WAYFINDER',
        text: 'Bix is snoozing in the wheelhouse with one eye open.<br><br><i>"Back to the bright side? Just say the word."</i>',
        yes: 'SAIL TO PRISM CITY', no: 'STAY',
        onYes: () => { this.paused = false; this.leaving = true; this.saveNow(); app.sailHome(); },
        onNo: () => { this.paused = false; app.input.lock(); },
      });
    }
  }

  shopModel(n) {
    const st = this.ensureStory();
    return {
      title: 'BIX\'S SALVAGE SHACK',
      shards: st.shards,
      who: { badge: 'B', color: '#ff7a4a', line: D.bixLine(st) },
      items: UPGRADES.map((u) => ({ id: u.id, name: u.name, icon: u.icon, color: u.color, level: st.up[u.id] || 0, max: u.cost.length, cost: upgradeCost(st, u.id), next: u.tiers[Math.min(u.tiers.length - 1, st.up[u.id] || 0)], blurb: u.blurb })),
    };
  }

  bookModel() {
    const st = this.progress;
    return {
      sectors: ACTS.map((a, ai) => {
        const open = ai === 0 || st.cleared.includes(ACTS[ai - 1].levels[2]);
        const lv = a.levels.map((id) => {
          const inf = ISLE[id];
          return {
            tag: inf.tag, name: inf.name, color: inf.color, done: st.cleared.includes(id), open: this.hatchStatus(id) !== 'locked',
            swatches: inf.cardIds.map((cid) => ({ got: st.cards.includes(cid), name: st.cards.includes(cid) ? `${CARDS[cid].name}: ${CARDS[cid].caption}` : '???', colors: CARDS[cid].colors })),
            shards: (st.got[id] || []).length,
          };
        });
        return { num: a.num, name: a.name, color: a.color, open, levels: lv, found: a.levels.reduce((s, id) => s + levelCardsFound(st, id), 0), total: a.levels.reduce((s, id) => s + ISLE[id].cardIds.length, 0) };
      }),
      totals: { swatches: st.cards.length, swatchTotal: CARD_IDS.length, cores: st.cleared.length, coreTotal: ISLE_ORDER.length, shards: st.shardsTotal },
    };
  }

  leaveTo(level, extra = {}, text) {
    if (this.leaving) return;
    this.leaving = true;
    const app = this.app;
    if (this.story) this.saveNow();
    app.input.unlock();
    app.setMode(() => new IslandStory(app, { level, ...extra }), text || 'Heading into the fog…');
  }

  nearestInteract() {
    const p = this.player.pos;
    for (const n of this.npcs) if (flat(p, n.pos) < n.radius && Math.abs(p.y - n.pos.y) < 2.5) return { kind: 'npc', n, label: n.label };
    for (const h of this.hatches) {
      if (flat(p, h.pos) < 2.4 && Math.abs(p.y - h.pos.y) < 2.5) {
        const inf = ISLE[h.id];
        return { kind: 'hatch', h, label: h.status === 'locked' ? `<b>${inf.tag}</b>: lost in the fog (sealed)` : `Go to <b>${inf.tag} ${inf.name}</b>` };
      }
    }
    if (this.boatSpot && flat(p, this.boatSpot) < 2.6 && Math.abs(p.y - this.boatSpot.y) < 2) return { kind: 'boat', label: 'Sail back to <b>Prism City</b> on the Wayfinder' };
    return null;
  }

  setPaused(on) {
    const app = this.app;
    this.paused = on;
    if (on) { const pl = this.player; if (pl.loops && typeof pl.stopLoop === 'function') for (const k of Object.keys(pl.loops)) pl.stopLoop(k); }
    const inLevel = !this.isHub;
    app.menus.pause(on, {
      onResume: () => { this.setPaused(false); app.input.lock(); },
      onQuit: () => {
        app.menus.pause(false);
        this.paused = false;
        if (inLevel) this.leaveTo('ihub', { from: this.levelId }, 'Retreating to the old plaza…');
        else { this.leaving = true; this.saveNow(); app.sailHome(); }
      },
      quitLabel: inLevel ? 'RETREAT TO OLD PRISM' : 'SAIL BACK TO PRISM CITY',
    });
  }

  objective() {
    const st = this.story || this.progress;
    if (this.isHub) {
      if (!st.flags.arrived) return 'Talk to <b>Keeper Wick</b>';
      const next = ISLE_ORDER.find((k) => !st.cleared.includes(k));
      if (!next) return st.flags.ending ? 'The Lantern is lit! Find the last <b>Lost Postcards</b>.' : 'Every prism is home!';
      return `Prisms <b>${st.cleared.length}/${ISLE_ORDER.length}</b> · Go to <b>${ISLE[next].tag} ${ISLE[next].name}</b>`;
    }
    if (this.state === 'clear') return 'Prism recovered!';
    if (this.boss) {
      if (this.boss.state === 'dormant') return this.boss.dormantText;
      if (this.boss.state === 'dead') return `Grab the <b>${this.info.prism}</b>!`;
      return this.boss.objective;
    }
    const ar = this.mech.arenaActive;
    if (ar) return `${ar.name ? `<b>${ar.name}</b>: ` : ''}splash the Wan! Wave <b>${ar.wave + 1}/${ar.waves.length}</b>`;
    if (this.core?.locked && this.player.pos.distanceTo(this.core.pos) < 30) {
      if (this.gate && this.enemies.some((e) => e.group === this.gate && e.alive)) {
        const dead = this.enemies.filter((e) => e.group === this.gate && !e.alive).length;
        const tot = Math.max(this.gateTotal, this.enemies.filter((e) => e.group === this.gate).length);
        return `Splash the guards to break the seal: <b>${dead}/${tot}</b>`;
      }
      const need = this.course.core.need.filter((f) => !this.mech.flag(f));
      if (need.length) return this.def.sealText ? this.def.sealText(need, this.mech) : 'Break the fog seal on the <b>prism</b>';
    }
    if (this.mech.fade > 0.3) return '<b>Fading!</b> Get into a beacon\'s light!';
    return this.def.objText || `Find the <b>${this.info.prism}</b>`;
  }

  update(dt) {
    super.update(dt);
    if (this.leaving || this.paused || this.hud.overlayOpen) return;
    // grading: the Underside's formula assumes 15 cores; the island has its own look
    const st = this.story || this.progress, p = this.player, u = this.app.post.uniforms;
    const frac15 = st.cleared.length / 15;
    let t1 = this.isHub ? 0.34 * (1 - frac15) : this.state === 'clear' ? 0 : this.def.desat ?? 0.14;
    let t2 = this.isHub ? (st.flags.ending ? 0 : 0.42 - 0.03 * st.cleared.length) : this.state === 'clear' ? 0 : this.def.desat ?? 0.14;
    if (this.boss?.desat) { t1 = Math.max(t1, this.boss.desat); t2 = Math.max(t2, this.boss.desat); }
    if (this.colorWave != null) { t1 *= Math.max(0, 1 - this.colorWave); t2 *= Math.max(0, 1 - this.colorWave); }
    t2 += (this.mech?.fade || 0) * 0.55;
    const hurtK = p.alive ? Math.max(0, 1 - p.hp / 100) : 0.6;
    if (p.alive) u.uDesat.value += (t2 - t1) * damp(5, dt);
    void hurtK;
    this.pierBoat?.update(dt);
    if (this.skyFade != null) this.updateSkyFade(dt);
  }

  updateScenes(dt) {
    const hud = this.hud;
    if (this.sceneT && (this.sceneT.t -= dt) <= 0) {
      const sc = this.sceneT; this.sceneT = null;
      const npc = this.npcs.find((n) => n.kind === sc.shot);
      const shot = npc ? this.npcShot(npc) : null;
      this.talk(sc.lines, () => {
        const st = this.ensureStory();
        st.flags[sc.flag] = true;
        this.saveNow();
        if (sc.flag === 'arrived') hud.toast('<b>1-1 Low Tide Landing</b> is open: the harbour steps by the south pier.', 5);
        if (sc.flag === 'act1') hud.toast('<b>Act 2: The Old Heights</b> is open!', 4);
        if (sc.flag === 'act2') hud.toast('<b>Act 3: The Pale Tide</b> is open!', 4);
      }, shot);
    }
    if (this.endingT != null && (this.endingT -= dt) <= 0) { this.endingT = null; this.startEnding(); }
    if (this.radioT != null && (this.radioT -= dt) <= 0) { this.radioT = null; hud.dialog(this.radioLines || D.ISLE_RADIO[this.levelId], { blocking: false }); }
    if (this.colorWave != null && this.colorWave < 1) this.colorWave = Math.min(1, this.colorWave + dt * 0.35);
    if (this.endingFxOn) this.endingFx(dt);
  }

  // ---- the ending: the Chroma Lantern is relit and color floods back over Old Prism
  startEnding() {
    const hud = this.hud, app = this.app;
    this.endingLock = true;
    this.colorWave = 0;
    this.endingFxOn = true;
    const u = app.post.uniforms;
    u.uFlash.value = 0.9; u.uFlashColor.value.set(0xfff1c8);
    app.audio?.sfx('core_get', { volume: 1 });
    app.audio?.music('story_clear');
    this.course.hubColor?.(1);
    this.skyFade = 0;
    hud.banner('THE CHROMA LANTERN', 'is lit again!', 4.5, true);
    const lh = this.course.isle?.lighthouse;
    this.cine = lh ? { pos: new THREE.Vector3(lh.x + 18, lh.y + 6, lh.z + 22), look: new THREE.Vector3(lh.x, lh.y + 14, lh.z) } : { pos: new THREE.Vector3(0, 9, 24), look: new THREE.Vector3(0, 4, 0) };
    setTimeout(() => {
      if (this.disposed) return;
      this.endingLock = false;
      const wick = this.npcs.find((n) => n.kind === 'wick');
      if (wick) wick.cheer = true;
      this.talk(D.ISLE_ENDING, async () => {
        const st = this.ensureStory();
        st.flags.ending = true;
        this.saveNow();
        app.input.unlock();
        await grantStoryReward(app, 'island');
        if (this.disposed) return;
        this.creditsAt = this.time;
        this.showCredits(st);
      }, wick ? this.npcShot(wick) : null);
    }, 4600);
  }

  showCredits(st) {
    const hud = this.hud;
    hud.showCredits({ cores: `${st.cleared.length}/${ISLE_ORDER.length}`, swatches: `${st.cards.length}/${CARD_IDS.length}`, shards: st.shardsTotal }, () => { this.app.audio?.music(this.def.music); hud.toast('Thanks for playing! Find every <b>Lost Postcard</b> to fill the album.', 5); });
    const card = hud.el.creditsCard;
    const roll = card.querySelectorAll('.roll');
    if (roll[0]) roll[0].innerHTML = 'The Chroma Lantern shines over Old Prism again, and the fog has lifted off the strait.<br><b>Keeper Wick</b> finally took a day off. He spent it fishing.<br><b>Bix</b> is opening a second shack. On the mainland. With a sign.<br>And on top of the old Clash Tower, <b>Admiral Pallor</b> is learning that a little mess never hurt anybody.';
    if (roll[1]) roll[1].innerHTML = 'CHROMA CLASH · Story Mode 2: The Pale Tide<br>Thanks for playing!';
    card.querySelectorAll('.stats div').forEach((d) => { d.firstChild.textContent = d.firstChild.textContent.replace('Hue Cores', 'Prisms').replace('Lost Swatches', 'Lost Postcards'); });
    const hint = card.querySelector('.hint');
    if (hint) hint.textContent = 'The boat knows the way back. Every Lost Postcard is still out there.';
  }

  updateSkyFade(dt) {
    this.skyFade = Math.min(1, this.skyFade + dt * 0.2);
    const k = this.skyFade, A = ISKY.ihub, B = ISKY.ihubLit, U = this.env.skyMat.uniforms;
    const lc = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    U.uZenith.value.copy(lc(A.zenith, B.zenith)); U.uHorizon.value.copy(lc(A.horizon, B.horizon)); U.uGround.value.copy(lc(A.ground, B.ground));
    U.uCloudColor.value.copy(lc(A.cloud, B.cloud)); U.uCloudShade.value.copy(lc(A.cloudShade, B.cloudShade));
    this.scene.fog.color.copy(lc(A.fog, B.fog)); this.scene.fog.density = A.fogD + (B.fogD - A.fogD) * k;
    if (this.mech?.baseFog) { this.mech.baseFog.d = this.scene.fog.density; this.mech.baseFog.c.copy(this.scene.fog.color); }
    this.env.sun.color.copy(lc(A.sun, B.sun)); this.env.sun.intensity = A.sunI + (B.sunI - A.sunI) * k;
    this.env.hemi.color.copy(lc(A.hemiSky, B.hemiSky)); this.env.hemi.intensity = A.hemiI + (B.hemiI - A.hemiI) * k;
    if (k >= 1) this.skyFade = null;
  }

  endingFx(dt) {
    this.fwT = (this.fwT || 0) - dt;
    if (this.fwT > 0) return;
    this.fwT = rand(0.25, 0.6);
    const p = new THREE.Vector3(rand(-24, 24), rand(9, 16), rand(-26, 10));
    const col = new THREE.Color().setHSL(Math.random(), 0.9, 0.62);
    this.fx.explosion(p, col, rand(0.8, 1.6));
    this.fx.splash(p, UP, col, 18, 6, 0.08, 1.4);
    this.app.audio?.sfx('pop_bomb', { x: p.x, y: p.y, z: p.z, volume: 0.35 });
  }

  updateSwatchHud() {
    if (!this.info) return;
    const st = this.story || this.progress;
    const ids = this.info.cardIds;
    const n = ids.filter((s) => st.cards.includes(s)).length;
    const show = ids.find((s) => !st.cards.includes(s)) || ids[0];
    this.hud.swatches(n, ids.length, CARDS[show].colors, 'LOST POSTCARDS');
  }

  collectSwatch(s) {
    const prof = this.app.profile;
    s.take();
    this.fx.explosion(s.pos.clone(), s.colors[1], 1.4);
    for (const col of s.colors) this.fx.splash(s.pos.clone(), UP, col, 10, 5, 0.07);
    this.app.audio?.sfx('pickup', { volume: 1 });
    const st = this.ensureStory();
    const cd = CARDS[s.sid];
    if (!st.cards.includes(s.sid)) {
      st.cards.push(s.sid);
      prof.coins += 150;
      this.swatchCoins += 150;
      const n = levelCardsFound(st, this.levelId), t = this.info.cardIds.length;
      this.hud.toast(`Lost Postcard: <b>${cd.name}</b> (${n}/${t}) <b>+150 ◉</b><br><i>"${cd.caption}"</i>`, 4);
    } else this.hud.toast(`Lost Postcard: <b>${cd.name}</b> (already in your album)`, 3);
    this.saveNow();
    this.updateSwatchHud();
    this.hud.coins(prof.coins);
  }

  dispose() {
    this.pierBoat?.dispose();
    super.dispose();
  }
}
export { posOf };
