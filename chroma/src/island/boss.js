// Admiral Pallor, on the roof of the snapped Clash Tower, with the stolen heart of
// the Chroma Lantern mounted in his Pale Lens.
//   Phase 1  The Fog Shield: he circles the roof on a fog cloud behind a shield of
//            swirling fog, lobbing harpoon volleys and rolling fog rings (jump them).
//            Light all three braziers (paint the floor at their feet): the light
//            burns the fog off and dazzles him. He drops to the roof: hit him. Then
//            his fog snuffs the braziers and it starts again.
//   Phase 2  High Tide: back on his dais, he rings the tide bell and floods the roof
//            on a cycle (get onto the pillar stubs or the dais). He sweeps a fog beam
//            at chest height (swim under it, or be up high) and shoves anyone who
//            crowds the dais. Burst the four brass clamps holding the Lens.
//   Phase 3  The Pale Lens: the Lens tears free and Pallor fuses with it. Fog rolls
//            over the roof (stand in a lit brazier's light), and the Lens tracks you
//            with a laser (it flashes red before it fires). After each shot it opens
//            and its core is exposed: hit it.
// The finish: the Lens shatters into a rainbow, and Pallor sits down in the sunlight.
import * as THREE from 'three';
import { part, rod, std, gooMat, glowMat, OUTLINE_S, OUTLINE_M, posOf, disposeTree } from '../story/kit.js';
import * as D from './dialogue.js';
import { BLEACH_HEX } from './info.js';

const P1_HP = 650, CLAMP_HP = 140, P3_HP = 600;
const SCALE = 2.4;
const HOME = new THREE.Vector3(0, 1.6, 16.2);
const LENS_AT = new THREE.Vector3(0, 4.2, 18.2);
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const GLOB = { speed: 14, range: 44, dmgDirect: 36, dmgSplash: 22, blastR: 2.0, splat: 1.5 };
const SNIPE = { minRange: 50, maxRange: 50, dmgFull: 60, dmgMin: 60, splat: 1.6 };
const rand = (a, b) => a + Math.random() * (b - a);
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3();

class Part {
  constructor(boss, kind, i, hh) {
    this.boss = boss; this.kind = kind; this.i = i; this.hh = hh;
    this.team = 2; this.name = kind === 'clamp' ? 'Lens Clamp' : kind === 'lens' ? 'The Pale Lens' : 'Admiral Pallor';
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.alive = false; this.invuln = 0; this.hp = 1; this.submerged = false; this.form = 'kid'; this.time = 0;
    this.lastAttacker = null; this.lastAttackT = -9;
    this.stats = { kills: 0, deaths: 0, turf: 0, assists: 0, specials: 0 };
    this.boss_part = true;
  }
  get color() { return this.boss.world.colors[2]; }
  get shield() { return this.boss.shieldOn(this); }
  hitHeight() { return this.hh; }
  takeDamage(dmg, attacker, kind) { this.boss.hurt(this, dmg, attacker, kind); }
}

export class AdmiralPallor {
  constructor(world, course, hooks) {
    this.world = world; this.course = course; this.hooks = hooks;
    this.team = 2; this.name = 'Admiral Pallor'; this.alive = true;
    this.state = 'dormant'; this.t = 0; this.stateT = 0;
    this.hp = [P1_HP, CLAMP_HP * 4, P3_HP];
    this.clampHp = [CLAMP_HP, CLAMP_HP, CLAMP_HP, CLAMP_HP];
    this.max = P1_HP + CLAMP_HP * 4 + P3_HP;
    this.pos = HOME.clone();
    this.ang = -Math.PI / 2; this.yaw = Math.PI;
    this.flash = 0; this.hurtSfxT = 0;
    this.rings = []; this.lobQueue = [];
    this.tideY = -0.6; this.tideT = 0; this.tideHurtT = 0;
    this.desat = 0;
    this.body = new Part(this, 'pallor', 0, 4.2);
    this.clamps = [0, 1, 2, 3].map((i) => new Part(this, 'clamp', i, 1.2));
    this.lens = new Part(this, 'lens', 0, 2.4);
    this.parts = [this.body, ...this.clamps, this.lens];
    for (const p of this.parts) world.fighters.push(p);
    this.build();
  }

  get color() { return this.world.colors[2]; }
  get title() { return 'ADMIRAL PALLOR'; }
  get marks() { return [(CLAMP_HP * 4 + P3_HP) / this.max, P3_HP / this.max]; }
  get frac() { return Math.max(0, Math.max(0, this.hp[0]) + this.clampHp.reduce((a, b) => a + Math.max(0, b), 0) + Math.max(0, this.hp[2])) / this.max; }
  get intro() { return D.PALLOR_INTRO; }
  get introShot() { return { pos: new THREE.Vector3(6, 4.2, -6), look: new THREE.Vector3(0, 4.5, 15) }; }
  get dormantText() { return 'Climb up to the <b>tower roof</b>'; }
  get downText() { return 'Admiral Pallor is beaten!'; }
  get fighting() { return ['p1', 'p2', 'p3'].includes(this.state); }
  get mech() { return this.hooks.mech; }
  get braziersLit() { return (this.mech?.lanterns || []).filter((l) => l.lit).length; }
  get clampsLeft() { return this.clampHp.filter((h) => h > 0).length; }
  shieldOn(part) {
    if (part.kind === 'pallor') return this.state === 'p1' ? !this.dazed : true;
    if (part.kind === 'lens') return this.state !== 'p3' || !this.lensOpen;
    return false;
  }
  get objective() {
    if (this.state === 'p1') return this.dazed ? 'He\'s dazzled! <b>Hit him!</b>' : `Light the <b>braziers</b> to burn off his fog: <b>${this.braziersLit}/3</b>`;
    if (this.state === 'p2' || this.state === 'p2t') return `Burst the <b>lens clamps</b>: <b>${4 - this.clampsLeft}/4</b> · get up high when the <b>bell</b> rings`;
    if (this.state === 'p3' || this.state === 'p3t') return this.lensOpen ? 'The Lens is open! <b>Hit its core!</b>' : 'Dodge the beam, stay in a <b>brazier\'s</b> light, hit the Lens when it <b>opens</b>';
    return 'Defeat <b>Admiral Pallor</b>';
  }
  get label() {
    if (this.state === 'p1') return this.dazed ? 'DAZZLED! STRIKE!' : `PHASE 1 · THE FOG SHIELD · LIGHT THE BRAZIERS (${this.braziersLit}/3)`;
    if (this.state === 'p2t') return 'THE TIDE IS TURNING!';
    if (this.state === 'p2') return `PHASE 2 · HIGH TIDE · BURST THE CLAMPS (${4 - this.clampsLeft}/4)`;
    if (this.state === 'p3t') return 'THE LENS TEARS FREE!';
    if (this.state === 'p3') return this.lensOpen ? 'THE LENS IS OPEN! STRIKE!' : 'PHASE 3 · THE PALE LENS';
    if (this.state === 'dying' || this.state === 'dead') return 'COLOR WINS!';
    return '';
  }

  // ------------------------------------------------------------ visuals
  build() {
    const root = this.root = new THREE.Group();
    root.name = 'pallor';
    this.world.scene.add(root);
    const M = this.mats = {
      coat: std(0xe8eef0, 0.6), skin: std(0xd8dee0, 0.5), dark: std(0x2b3036, 0.5, 0.2), gold: std(0xc9a640, 0.3, 0.8),
      trim: std(0x9aa8b0, 0.5), hat: std(0x3a4048, 0.6),
    };
    const g = this.model = new THREE.Group();
    g.scale.setScalar(SCALE);
    root.add(g);
    // long coat, shoulders with epaulettes, a tall collar
    part(g, new THREE.ConeGeometry(0.5, 0.95, 16), M.coat, { pos: [0, 0.47, 0], outline: OUTLINE_S });
    part(g, new THREE.CapsuleGeometry(0.27, 0.5, 6, 14), M.coat, { pos: [0, 0.98, 0], outline: OUTLINE_S });
    for (let i = 0; i < 4; i++) part(g, new THREE.SphereGeometry(0.03, 6, 4), M.gold, { pos: [0.06, 0.82 + i * 0.1, 0.26], shadow: false });
    for (const s of [-1, 1]) { part(g, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), M.gold, { pos: [0.3 * s, 1.24, 0], shadow: false }); for (let k = 0; k < 5; k++) part(g, new THREE.CylinderGeometry(0.008, 0.008, 0.08, 4), M.gold, { pos: [0.3 * s + Math.cos(k * 1.2) * 0.1, 1.2, Math.sin(k * 1.2) * 0.1], shadow: false }); }
    part(g, new THREE.CylinderGeometry(0.2, 0.26, 0.18, 14, 1, true), M.trim, { pos: [0, 1.32, 0], shadow: false });
    const head = this.head = new THREE.Group(); head.position.y = 1.58; g.add(head);
    part(head, new THREE.SphereGeometry(0.27, 20, 14), M.skin, { outline: OUTLINE_S, scale: [1, 1.08, 1] });
    this.eyeMat = glowMat(0xdff8ff, 2.2);
    part(head, new THREE.SphereGeometry(0.06, 10, 8), this.eyeMat, { pos: [0.1, 0.04, 0.24], shadow: false });
    part(head, new THREE.SphereGeometry(0.045, 8, 6), M.dark, { pos: [-0.1, 0.04, 0.24], shadow: false });
    part(head, new THREE.BoxGeometry(0.16, 0.025, 0.02), M.dark, { pos: [0, -0.1, 0.25], shadow: false });
    // the tricorn hat
    const hat = new THREE.Group(); hat.position.y = 0.24; head.add(hat);
    part(hat, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 3), M.hat, { rot: [0, Math.PI / 6, 0], outline: OUTLINE_S });
    part(hat, new THREE.CylinderGeometry(0.2, 0.24, 0.2, 14), M.hat, { pos: [0, 0.1, 0], outline: OUTLINE_S });
    part(hat, new THREE.TorusGeometry(0.4, 0.02, 4, 3), M.gold, { rot: [Math.PI / 2, 0, Math.PI / 6], pos: [0, 0.03, 0], shadow: false });
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(0.32 * s, 1.18, 0); g.add(sh);
      part(sh, new THREE.CapsuleGeometry(0.08, 0.4, 4, 8), M.coat, { pos: [0, -0.24, 0], outline: OUTLINE_S });
      part(sh, new THREE.SphereGeometry(0.09, 10, 8), M.skin, { pos: [0, -0.5, 0], shadow: false });
      this.arms.push(sh);
    }
    // the spyglass harpoon
    const cane = this.cane = new THREE.Group(); cane.position.set(0, -0.5, 0.06); this.arms[1].add(cane);
    rod(cane, [0, 0.25, 0], [0, -0.9, 0.05], 0.035, M.gold, { seg: 8 });
    this.tipMat = glowMat(0xdff8ff, 1.2);
    part(cane, new THREE.ConeGeometry(0.06, 0.16, 8), this.tipMat, { pos: [0, 0.32, 0], shadow: false });
    // fog cloud he rides, and the fog shield
    this.cloud = new THREE.Group(); root.add(this.cloud);
    const cm = gooMat(0xf0f6f8, { transparent: true, opacity: 0.8, emissive: 0x203034, depthWrite: false });
    this.cloudMat = cm;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; part(this.cloud, new THREE.SphereGeometry(0.8 + (i % 3) * 0.25, 12, 10), cm, { pos: [Math.cos(a) * 1.1, -0.3 + (i % 2) * 0.2, Math.sin(a) * 1.1], shadow: false }); }
    this.shieldMat = new THREE.MeshPhysicalMaterial({ color: 0xe8f4f8, emissive: 0x9ab0b8, emissiveIntensity: 0.4, transparent: true, opacity: 0.32, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide });
    this.shieldMesh = part(root, new THREE.SphereGeometry(3.2, 24, 16), this.shieldMat, { pos: [0, 2.6, 0], shadow: false });
    // the Pale Lens on its brass frame, held by four clamps
    const L = this.lensG = new THREE.Group(); L.position.copy(LENS_AT); this.world.scene.add(L);
    this.lensMat = new THREE.MeshPhysicalMaterial({ color: 0xe8f8ff, emissive: 0xb8d8e8, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1 });
    part(L, new THREE.CylinderGeometry(2.6, 2.6, 0.3, 32), this.lensMat, { rot: [Math.PI / 2, 0, 0], shadow: false });
    part(L, new THREE.TorusGeometry(2.7, 0.18, 8, 36), M.gold, { outline: OUTLINE_S });
    this.coreMat = glowMat(0xffffff, 1.4);
    this.coreMesh = part(L, new THREE.OctahedronGeometry(0.7, 0), this.coreMat, { scale: [0.8, 1.3, 0.8], shadow: false });
    this.frame = new THREE.Group(); this.world.scene.add(this.frame);
    for (const s of [-1, 1]) rod(this.frame, [s * 3.1, 1.6, 18.2], [s * 3.1, 7.2, 18.2], 0.14, M.gold);
    rod(this.frame, [-3.1, 7.2, 18.2], [3.1, 7.2, 18.2], 0.12, M.gold);
    this.clampMeshes = [];
    const clampPos = [[-2.4, 2.2], [2.4, 2.2], [-2.4, 6.2], [2.4, 6.2]];
    clampPos.forEach(([x, y], i) => {
      const cg = new THREE.Group(); cg.position.set(x, y, 18.2); this.frame.add(cg);
      part(cg, new THREE.BoxGeometry(0.9, 0.6, 0.9), std(0x9a7a40, 0.35, 0.8), { outline: OUTLINE_S });
      const bolt = part(cg, new THREE.SphereGeometry(0.26, 12, 10), glowMat(0xffd070, 2), { pos: [0, 0, -0.5], shadow: false });
      this.clampMeshes.push({ g: cg, bolt });
      this.clamps[i].pos.set(x, y - 0.6, 17.6);
    });
    // tide water (phase 2) and the fog beam (phase 2 sweep) + the tracking laser (phase 3)
    this.waterMat = new THREE.MeshPhysicalMaterial({ color: 0xc8e0e0, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85, emissive: 0x30484a, depthWrite: false });
    this.water = part(this.world.scene, new THREE.PlaneGeometry(44, 42).rotateX(-Math.PI / 2), this.waterMat, { pos: [0, -0.6, 1], shadow: false, receive: true });
    this.water.visible = false;
    const bg = new THREE.BoxGeometry(1, 0.5, 0.5); bg.translate(0.5, 0, 0);
    this.beamMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.0, depthWrite: false });
    this.beam = part(this.world.scene, bg, this.beamMat, { shadow: false });
    this.beam.scale.set(30, 1, 1);
    this.beam.visible = false;
    const lg = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); lg.rotateX(Math.PI / 2); lg.translate(0, 0, 0.5);
    this.laserMat = new THREE.MeshBasicMaterial({ color: 0xff5050, transparent: true, opacity: 0.6, depthWrite: false });
    this.laser = new THREE.Mesh(lg, this.laserMat); this.laser.frustumCulled = false; this.laser.visible = false; this.world.scene.add(this.laser);
    this.ringGeo = new THREE.TorusGeometry(1, 0.22, 6, 48).rotateX(Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85, depthWrite: false });
  }

  // ------------------------------------------------------------ flow
  start() { if (this.state === 'dormant') { this.state = 'intro'; this.stateT = 0; } }
  begin() {
    this.state = 'p1'; this.stateT = 0;
    this.body.alive = true; this.body.hp = 1;
    this.volleyT = 2.0; this.ringT = 5; this.summonT = 4;
    this.hooks.shake(0.5, 0.6);
    this.world.audio?.sfx('boss_roar', { volume: 1, pitch: 0.7 });
  }
  hurt(part, dmg, attacker, kind) {
    if (!this.fighting || part.invuln > 0) return;
    if (attacker && attacker === this.world.player) dmg *= this.world.dmgMul || 1;
    if (part.shield) { this.clank(part); return; }
    if (part.kind === 'pallor' && this.state === 'p1') {
      this.hp[0] -= dmg;
      if (this.hp[0] <= 0) { this.hp[0] = 0; this.toTide(); }
    } else if (part.kind === 'clamp' && this.state === 'p2') {
      const i = part.i;
      if (this.clampHp[i] <= 0) return;
      this.clampHp[i] -= dmg;
      if (this.clampHp[i] <= 0) this.burstClamp(i);
    } else if (part.kind === 'lens' && this.state === 'p3') {
      this.hp[2] -= dmg;
      if (this.hp[2] <= 0) { this.hp[2] = 0; this.defeat(); }
    } else return;
    this.flash = 1;
    if (this.t - this.hurtSfxT > 0.15) { this.hurtSfxT = this.t; this.world.audio?.sfx('boss_hurt', { ...posOf(part.pos), volume: 0.8, pitch: 0.9 }); }
  }
  clank(part) {
    if (this.t - (this.clankT || -9) < 0.25) return;
    this.clankT = this.t;
    this.world.audio?.sfx('shield_block', { ...posOf(part.pos), volume: 0.5 });
    if (part.kind === 'pallor' && this.state === 'p1') this.hooks.toast?.('His <b>fog shield</b> eats your ink. Light all three <b>braziers</b>!', 2.2);
    if (part.kind === 'pallor' && this.state === 'p2') this.hooks.toast?.('Not him. The <b>clamps</b> on the Lens!', 2);
    if (part.kind === 'lens' && this.state === 'p3') this.hooks.toast?.('Wait for the Lens to <b>open</b> after it fires!', 2);
  }
  daze() {
    this.dazed = true; this.dazeT = 6;
    this.hooks.shake(0.6, 0.5);
    this.hooks.flash?.(0xfff1c8, 0.6);
    this.hooks.warn('⚠ <b>The light burns his fog away!</b> He\'s dazzled: <b>hit him!</b>', 2.6);
    this.world.audio?.sfx('shield_break', { ...posOf(this.pos), volume: 1, pitch: 0.7 });
    if (!this.saidDaze) { this.saidDaze = true; this.hooks.say([{ who: 'pallor', text: 'Ahh! Light! Glaring, vulgar, <b>colorful</b> light!' }]); }
  }
  undaze() {
    this.dazed = false;
    for (let i = 0; i < 3; i++) this.mech?.setLantern(i, false);
    this.hooks.toast?.('His fog snuffed the braziers. <b>Light them again!</b>', 2.6);
  }
  toTide() {
    this.state = 'p2t'; this.stateT = 0; this.dazed = false;
    for (let i = 0; i < 3; i++) this.mech?.setLantern(i, false);
    this.hooks.clearMinions();
    this.lobQueue.length = 0;
    this.hooks.say([
      { who: 'pallor', text: 'Enough. If you won\'t stay clean, I\'ll <b>rinse</b> you clean.' },
      { who: 'wick', radio: true, text: 'He\'s ringing the tide bell! Get up on the <b>pillars</b> when it rings, and smash the <b>clamps</b> holding the Lens!' },
    ]);
    this.hooks.music?.('battle_c');
  }
  burstClamp(i) {
    this.clampHp[i] = 0;
    this.clamps[i].alive = false;
    const cm = this.clampMeshes[i];
    const p = cm.g.getWorldPosition(new THREE.Vector3());
    this.world.fx.explosion(p, 0xffd070, 2.2);
    this.world.audio?.sfx('explode', { ...posOf(p), volume: 0.9 });
    this.hooks.shake(0.5, 0.5);
    cm.g.visible = false;
    const left = this.clampsLeft;
    if (left === 0) this.toLens();
    else this.hooks.say(left === 3 ? [{ who: 'pallor', text: 'That brass was <b>polished</b>!' }] : left === 2 ? [{ who: 'wick', radio: true, text: 'Two to go! The Lens is wobbling!' }] : [{ who: 'pallor', text: 'Hold, you shining wretch, HOLD!' }]);
  }
  toLens() {
    this.state = 'p3t'; this.stateT = 0;
    this.hooks.clearMinions();
    this.lobQueue.length = 0;
    this.beam.visible = false;
    this.hooks.say([
      { who: 'pallor', text: 'Then I will hold the light <b>myself</b>.' },
      { who: 'wick', radio: true, text: 'He\'s fused with the Lens! The fog\'s coming: <b>relight the braziers</b>, and hit the Lens when it opens!' },
    ]);
    this.hooks.music?.('battle_c_final');
  }
  defeat() {
    this.state = 'dying'; this.stateT = 0;
    this.lensOpen = false;
    this.lens.alive = false; this.body.alive = false;
    this.laser.visible = false;
    this.hooks.clearMinions();
    this.hooks.music?.(null);
    this.hooks.cine?.({ pos: new THREE.Vector3(5, 4.6, 4), look: new THREE.Vector3(0, 3.6, 16) });
    this.hooks.say([
      { who: 'pallor', text: 'No… no, no, it\'s <b>leaking</b>… colors everywhere… on my COAT…' },
      { who: 'pallor', text: '…It\'s… warm. Is it supposed to be warm?' },
    ]);
  }

  // ------------------------------------------------------------ attacks
  volley(p, n = 3) { for (let i = 0; i < n; i++) this.lobQueue.push({ t: 0.45 + i * 0.16, spread: (i - (n - 1) / 2) * 2.0 }); this.tipT = 0.5; }
  updateLobs(dt, p) {
    for (let i = this.lobQueue.length - 1; i >= 0; i--) {
      const q = this.lobQueue[i];
      q.t -= dt;
      if (q.t > 0) continue;
      this.lobQueue.splice(i, 1);
      const o = this.cane.getWorldPosition(new THREE.Vector3());
      const dx = p.pos.x - o.x, dz = p.pos.z - o.z, dl = Math.hypot(dx, dz) || 1;
      const t = _w.set(p.pos.x + p.vel.x * 0.5 - (dz / dl) * q.spread, p.pos.y, p.pos.z + p.vel.z * 0.5 + (dx / dl) * q.spread);
      const T = Math.max(0.7, Math.min(1.5, dl / 14));
      const v = new THREE.Vector3((t.x - o.x) / T, (t.y - o.y + 0.5 * 20 * T * T) / T, (t.z - o.z) / T);
      const sp = v.length();
      this.world.combat.blaster(this.body, o, v.divideScalar(sp), GLOB, { speed: sp, grav: 1, range: 99 });
      this.world.audio?.sfx('shoot_heavy', { ...posOf(o), volume: 0.6, pitch: 0.6 });
    }
  }
  launchRing(at, speed = 9) {
    const m = new THREE.Mesh(this.ringGeo, this.ringMat);
    m.position.set(at.x, 0.25, at.z);
    this.world.scene.add(m);
    this.rings.push({ m, r: 0.5, speed, hit: false, x: at.x, z: at.z });
    this.world.audio?.sfx('land_heavy', { ...posOf(at), volume: 0.8, pitch: 0.6 });
    this.hooks.shake(0.3, 0.3);
  }
  updateRings(dt, p) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += r.speed * dt;
      r.m.scale.set(r.r, 1, r.r);
      r.m.position.y = Math.max(0.25, this.tideY + 0.15);
      if (!r.hit && p.alive) {
        const d = Math.hypot(p.pos.x - r.x, p.pos.z - r.z);
        const floorY = Math.max(0, this.tideY);
        if (Math.abs(d - r.r) < 0.7 && p.pos.y < floorY + 0.55) {
          r.hit = true;
          this.world.combat.damage(p, 28, this.body, 'ring');
          const k = 1 / Math.max(d, 0.01);
          p.vel.x += (p.pos.x - r.x) * k * 7; p.vel.z += (p.pos.z - r.z) * k * 7; p.vel.y = Math.max(p.vel.y, 5);
        }
      }
      if (r.r > 30) { this.world.scene.remove(r.m); this.rings.splice(i, 1); }
    }
  }
  updateTide(dt, p) {
    // calm -> bell -> surge -> hold -> ebb
    const C = 5.5, W = 2.2, S = 1.0, H = 3.2, E = 2.0, cyc = C + W + S + H + E;
    this.tideT += dt;
    if (this.tideT >= cyc) { this.tideT -= cyc; this.rang = false; }
    const t = this.tideT;
    let y;
    if (t < C) y = -0.6;
    else if (t < C + W) { y = -0.6 + 0.4 * ((t - C) / W); if (!this.rang) { this.rang = true; this.world.audio?.sfx('bomb_beep', { volume: 0.9, pitch: 0.4 }); this.hooks.warn('⚠ <b>TIDE BELL!</b> Up on a pillar or the dais!', W + 0.4); } }
    else if (t < C + W + S) y = -0.2 + 1.5 * ((t - C - W) / S);
    else if (t < C + W + S + H) y = 1.3 + Math.sin(this.t * 2) * 0.05;
    else y = 1.3 - 1.9 * ((t - C - W - S - H) / E);
    this.tideY = y;
    this.water.visible = true;
    this.water.position.y = y;
    if (p.alive && p.pos.y < y - 0.12 && p.invuln <= 0) {
      const dps = 45 * (this.hooks.story?.effects?.armor ?? 1);
      p.hp -= dps * dt; p.lastDamage = p.time;
      p.vel.x *= Math.exp(-3 * dt); p.vel.z *= Math.exp(-3 * dt);
      this.tideHurtT -= dt;
      if (this.tideHurtT <= 0) { this.tideHurtT = 0.6; this.hooks.story?.onPlayerHurt?.(dps, null); }
      if (p.hp <= 0) p.splatted(null, 'goo');
    }
  }
  updateSweep(dt, p) {
    // a chest-high fog beam that sweeps round the roof from the dais
    this.sweepT -= dt;
    if (this.sweep) {
      const s = this.sweep;
      s.t += dt;
      const beamY = 1.1 + Math.max(0, this.tideY);
      this.beam.position.set(HOME.x, beamY, HOME.z - 1.2);
      if (s.t < 1.0) { // tell: a faint line and a rising whine
        this.beam.rotation.y = s.a0;
        this.beamMat.opacity = 0.12 + Math.sin(this.t * 30) * 0.06;
        this.beam.scale.y = 0.3; this.beam.scale.z = 0.3;
      } else {
        const k = Math.min(1, (s.t - 1.0) / 2.8);
        const a = s.a0 + s.dir * k * Math.PI * 1.5;
        this.beam.rotation.y = a;
        this.beamMat.opacity = 0.75;
        this.beam.scale.y = 1; this.beam.scale.z = 1;
        // the beam points along local +x rotated by a (world dir = (cos a, -sin a))
        const dx = p.pos.x - this.beam.position.x, dz = p.pos.z - this.beam.position.z;
        const pa = Math.atan2(-dz, dx);
        const ducked = p.form === 'goo' && p.submerged;
        if (!s.hit && p.alive && !ducked && Math.abs(angleTo(a, pa)) < 0.09 && Math.hypot(dx, dz) < 30 && p.pos.y < beamY + 0.3 && p.pos.y + 1.4 > beamY - 0.25) {
          s.hit = true;
          this.world.combat.damage(p, 42, this.body, 'beam');
          p.vel.x += Math.cos(a) * 6; p.vel.z -= Math.sin(a) * 6;
        }
        if (Math.random() < dt * 20) { const r = rand(3, 26); this.world.fx.spawn(_v.set(this.beam.position.x + Math.cos(a) * r, beamY, this.beam.position.z - Math.sin(a) * r), _w.set(0, rand(0.5, 1.5), 0), 0xf4fbff, 0.12, 0.6, { grav: 0 }); }
        if (k >= 1) { this.sweep = null; this.beam.visible = false; this.sweepT = rand(7, 9); }
      }
    } else if (this.sweepT <= 0) {
      const toP = Math.atan2(-(p.pos.z - HOME.z), p.pos.x - HOME.x);
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.sweep = { t: 0, a0: toP - dir * 1.4, dir, hit: false };
      this.beam.visible = true;
      this.world.audio?.sfx('charge_shot', { ...posOf(HOME), volume: 0.7, pitch: 0.5 });
      this.hooks.warn('⚠ <b>Fog beam!</b> Swim under it or get up high!', 1.4);
    }
  }
  updateShove(dt, p) {
    // anyone crowding the dais gets shoved off
    const near = p.alive && Math.hypot(p.pos.x - HOME.x, p.pos.z - HOME.z) < 5.5 && p.pos.y > 1.0;
    this.shoveT = (this.shoveT ?? 2) - dt;
    if (this.shove) {
      this.shove -= dt;
      this.tipMat.color.setRGB(0.87, 0.97, 1).multiplyScalar(3 + Math.sin(this.t * 30));
      if (this.shove <= 0) {
        this.shove = 0;
        this.world.fx.ring(HOME.clone().setY(1.7), 0xf4fbff, 0.5, 7, 0.4, { alpha: 0.9 });
        this.world.audio?.sfx('explode', { ...posOf(HOME), volume: 0.6, pitch: 1.4 });
        if (p.alive && Math.hypot(p.pos.x - HOME.x, p.pos.z - HOME.z) < 6.5) {
          const d = Math.hypot(p.pos.x - HOME.x, p.pos.z - HOME.z) || 1;
          p.vel.x += ((p.pos.x - HOME.x) / d) * 13; p.vel.z += ((p.pos.z - HOME.z) / d) * 13 - 4; p.vel.y = Math.max(p.vel.y, 6);
          this.world.combat.damage(p, 18, this.body, 'shove');
        }
        this.shoveT = 3;
      }
    } else if (near && this.shoveT <= 0) { this.shove = 0.8; this.world.audio?.sfx('charge_shot', { ...posOf(HOME), volume: 0.5, pitch: 1.2 }); }
  }
  updateLaser(dt, p) {
    this.laserT -= dt;
    const o = this.lensG.position;
    if (this.lstate === 'idle') {
      this.lensOpen = false;
      if (this.laserT <= 0 && p.alive) { this.lstate = 'aim'; this.laserT = 2.0; this.world.audio?.sfx('charge_shot', { ...posOf(o), volume: 0.6, pitch: 0.6 }); }
    } else if (this.lstate === 'aim' || this.lstate === 'lock') {
      const chest = _w.set(p.pos.x, p.pos.y + (p.form === 'goo' ? 0.35 : 1.0), p.pos.z);
      if (this.lstate === 'aim') { this.aimDir = this.aimDir || new THREE.Vector3(); this.aimDir.lerp(_a.subVectors(chest, o).normalize(), 1 - Math.exp(-5 * dt)).normalize(); }
      const hit = this.world.level.raycast(o, this.aimDir, 50);
      const len = hit ? hit.t : 50;
      this.laser.visible = true;
      this.laser.position.copy(o);
      this.laser.quaternion.setFromUnitVectors(Z, this.aimDir);
      const lock = this.lstate === 'lock';
      const th = lock ? 0.05 + Math.sin(this.t * 60) * 0.015 : 0.018;
      this.laser.scale.set(th, th, len);
      this.laserMat.color.setRGB(1, lock ? 0.15 : 0.55, lock ? 0.15 : 0.45).multiplyScalar(lock ? 3 : 1.6);
      if (this.laserT <= 0) {
        if (this.lstate === 'aim') { this.lstate = 'lock'; this.laserT = 0.5; this.world.audio?.sfx('bomb_beep', { ...posOf(o), volume: 0.8, pitch: 1.4 }); }
        else {
          this.world.combat.beam(this.lens, o.clone(), this.aimDir.clone(), SNIPE, 1.4);
          this.world.fx.splash(o.clone(), this.aimDir, BLEACH_HEX, 16, 6, 0.1);
          this.world.audio?.sfx('shoot_heavy', { ...posOf(o), volume: 0.9, pitch: 0.5 });
          this.laser.visible = false;
          this.lstate = 'open'; this.laserT = 3.2; this.lensOpen = true;
          this.hooks.toast?.('The Lens is <b>open</b>! Hit the core!', 1.6);
        }
      }
    } else if (this.lstate === 'open') {
      if (this.laserT <= 0) { this.lstate = 'idle'; this.laserT = rand(1.2, 2.0); this.lensOpen = false; }
    }
  }

  // ------------------------------------------------------------ frame
  update(dt, ctx) {
    this.t += dt; this.stateT += dt;
    const p = ctx.player, w = this.world;
    this.flash = Math.max(0, this.flash - dt * 6);
    if (this.state === 'dormant' || this.state === 'intro') { this.pos.copy(HOME); this.sync(dt, p); return; }
    this.updateRings(dt, p);
    if (this.state === 'p1') {
      if (this.dazed) {
        this.dazeT -= dt;
        this.pos.y += (0 - this.pos.y) * (1 - Math.exp(-6 * dt));
        if (this.dazeT <= 0) this.undaze();
      } else {
        this.ang += dt * 0.32;
        const tx = Math.cos(this.ang) * 12, tz = Math.sin(this.ang) * 9 + 1;
        this.pos.x += (tx - this.pos.x) * (1 - Math.exp(-2 * dt));
        this.pos.z += (tz - this.pos.z) * (1 - Math.exp(-2 * dt));
        this.pos.y += (3.0 + Math.sin(this.t * 1.4) * 0.4 - this.pos.y) * (1 - Math.exp(-3 * dt));
        if (this.braziersLit >= 3) this.daze();
        this.volleyT -= dt; this.ringT -= dt; this.summonT -= dt;
        if (this.volleyT <= 0 && p.alive) { this.volleyT = rand(2.4, 3.0); this.volley(p, 3); }
        if (this.ringT <= 0) { this.ringT = rand(6.5, 8); this.launchRing(this.pos, 8.5); }
        if (this.summonT <= 0 && this.hooks.minionCount() < 2) {
          this.summonT = 10;
          const a = rand(0, Math.PI * 2);
          this.hooks.spawn('mistral', new THREE.Vector3(Math.cos(a) * 16, 2.6, Math.sin(a) * 14), { radius: 3 });
        }
      }
      this.updateLobs(dt, p);
    } else if (this.state === 'p2t') {
      this.pos.lerp(HOME, 1 - Math.exp(-2.5 * dt));
      this.tideY = -0.6;
      if (this.stateT > 2.6) {
        this.state = 'p2'; this.stateT = 0;
        for (const c of this.clamps) c.alive = true;
        this.tideT = 0; this.sweepT = 3; this.volleyT = 3;
      }
    } else if (this.state === 'p2') {
      this.pos.lerp(HOME, 1 - Math.exp(-4 * dt));
      this.updateTide(dt, p);
      this.updateSweep(dt, p);
      this.updateShove(dt, p);
      this.volleyT -= dt;
      if (this.volleyT <= 0 && p.alive && !this.sweep) { this.volleyT = rand(3.5, 4.5); this.volley(p, 2); }
      this.updateLobs(dt, p);
    } else if (this.state === 'p3t') {
      this.tideY += (-0.6 - this.tideY) * (1 - Math.exp(-2 * dt));
      this.water.position.y = this.tideY;
      this.lensG.position.lerp(_v.set(0, 6.5, 11), 1 - Math.exp(-1.5 * dt));
      this.lensG.rotation.x = -0.4 * Math.min(1, this.stateT / 2);
      this.pos.lerp(_v.set(0, 5.4, 11.6), 1 - Math.exp(-2 * dt));
      this.desat = Math.min(0.35, this.stateT * 0.12);
      if (this.stateT > 3) {
        this.state = 'p3'; this.stateT = 0; this.water.visible = false;
        this.lens.alive = true; this.body.alive = false;
        this.lstate = 'idle'; this.laserT = 1.5; this.ringT = 6; this.summonT = 6;
        for (let i = 0; i < 3; i++) this.mech?.setLantern(i, false);
        const f = this.mech?.fogs?.[0]; if (f) f.off = false;
      }
    } else if (this.state === 'p3') {
      const bob = Math.sin(this.t * 1.1) * 0.5;
      this.lensG.position.set(Math.sin(this.t * 0.35) * 6, 6.5 + bob, 9 + Math.cos(this.t * 0.27) * 3);
      this.pos.copy(this.lensG.position).add(_v.set(0, -1.1, 0.6));
      this.updateLaser(dt, p);
      this.ringT -= dt; this.summonT -= dt;
      if (this.ringT <= 0) { this.ringT = rand(7, 9); this.launchRing(this.lensG.position, 9); }
      if (this.summonT <= 0 && this.hooks.minionCount() < 1) { this.summonT = 12; this.hooks.spawn('mistral', new THREE.Vector3(rand(-14, 14), 2.6, rand(-12, 6)), { radius: 3 }); }
    } else if (this.state === 'dying') this.updateDying(dt);
    this.sync(dt, p);
    void w;
  }
  updateDying(dt) {
    const w = this.world, k = this.stateT;
    this.lensG.position.y += (2.4 - this.lensG.position.y) * (1 - Math.exp(-1.5 * dt));
    this.lensG.rotation.z += dt * (2 + k);
    if (Math.random() < dt * 12) w.fx.splash(this.lensG.position.clone(), UP, new THREE.Color().setHSL(Math.random(), 0.9, 0.6), 10, 6, 0.1);
    this.pos.lerp(_v.set(0, 1.6, 15), 1 - Math.exp(-2 * dt));
    this.desat = Math.max(0, 0.35 - k * 0.1);
    // colour seeps into his coat
    const c = new THREE.Color(0xe8eef0).lerp(new THREE.Color(0xffb0d8), Math.min(1, k / 5));
    this.mats.coat.color.copy(c);
    if (k > 3.2 && !this.shattered) {
      this.shattered = true;
      w.fx.explosion(this.lensG.position.clone(), 0xffffff, 4);
      for (let i = 0; i < 6; i++) w.fx.splash(this.lensG.position.clone(), UP, new THREE.Color().setHSL(i / 6, 0.9, 0.6), 22, 9, 0.12, 1.4);
      w.audio?.sfx('core_get', { volume: 1 });
      this.hooks.flash?.(0xffffff, 0.8);
      this.lensG.visible = false; this.frame.visible = false;
      const f = this.mech?.fogs?.[0]; if (f) f.off = true;
    }
    if (k > 5.5 && this.state !== 'dead') {
      this.state = 'dead';
      this.hooks.cine?.(null);
      this.hooks.onDefeated(new THREE.Vector3(0, 0.8, 12.2));
    }
  }
  sync(dt, p) {
    const root = this.root;
    root.position.copy(this.pos);
    const face = p ? Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : Math.PI;
    this.yaw += angleTo(this.yaw, face) * (1 - Math.exp(-4 * dt));
    root.rotation.y = this.yaw;
    const fused = this.state === 'p3' || this.state === 'p3t';
    this.model.visible = true;
    this.model.scale.setScalar(fused ? SCALE * 0.7 : SCALE);
    this.cloud.visible = this.state === 'p1' && !this.dazed;
    this.cloud.rotation.y += dt * 0.6;
    const shield = this.state === 'p1' ? !this.dazed : this.state === 'p2' || this.state === 'p2t';
    this.shieldMesh.visible = shield;
    this.shieldMat.opacity = 0.26 + Math.sin(this.t * 3) * 0.06;
    this.shieldMesh.rotation.y += dt;
    // a dazzled admiral wobbles about on the roof
    this.model.rotation.z = this.dazed ? Math.sin(this.t * 8) * 0.2 : 0;
    this.arms[1].rotation.x = this.tipT > 0 ? -1.4 : -0.2 + Math.sin(this.t * 1.5) * 0.1;
    this.tipT = Math.max(0, (this.tipT || 0) - dt);
    if (!this.shove) this.tipMat.color.setRGB(0.87, 0.97, 1).multiplyScalar(this.tipT > 0 ? 3 : 1.2);
    this.eyeMat.color.setRGB(0.87, 0.97, 1).multiplyScalar(2.2 + this.flash * 3);
    for (const m of [this.mats.coat, this.mats.skin]) m.emissive.setRGB(this.flash * 0.6, this.flash * 0.6, this.flash * 0.6);
    // the parts follow
    this.body.pos.copy(this.pos);
    this.body.alive = this.state === 'p1' || this.state === 'p2' || this.state === 'p2t';
    if (this.state === 'p2') this.clampMeshes.forEach((c, i) => { if (this.clampHp[i] > 0) c.bolt.material.color.setRGB(1, 0.82, 0.44).multiplyScalar(2 + Math.sin(this.t * 4 + i)); });
    this.lens.pos.copy(this.lensG.position).setY(this.lensG.position.y - 1.2);
    const open = this.state === 'p3' && this.lensOpen;
    this.coreMat.color.setRGB(1, 1, 1).multiplyScalar(open ? 3.2 + Math.sin(this.t * 14) : 1.2);
    this.coreMesh.scale.set(0.8 * (open ? 1.4 : 1), 1.3 * (open ? 1.4 : 1), 0.8 * (open ? 1.4 : 1));
    this.coreMesh.rotation.y += dt * (open ? 4 : 1);
    this.lensMat.emissiveIntensity = 0.6 + this.flash;
  }

  dispose() {
    for (const r of this.rings) this.world.scene.remove(r.m);
    this.ringGeo.dispose(); this.ringMat.dispose();
    disposeTree(this.root); disposeTree(this.lensG); disposeTree(this.frame);
    for (const m of [this.water, this.beam, this.laser]) { this.world.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const p of this.parts) { const i = this.world.fighters.indexOf(p); if (i >= 0) this.world.fighters.splice(i, 1); }
  }
}
