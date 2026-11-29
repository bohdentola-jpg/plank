// Old Prism props: level gates (a ruined doorway with a hanging sign), Lost
// Postcards, Keeper Wick, Bix's Salvage Shack, the Postcard Album and the
// Wayfinder moored at the old pier.
import * as THREE from 'three';
import { Dripkin } from '../actors/character.js';
import { part, rod, std, glowMat, canvasTexture, textSprite, HFONT, BFONT, OUTLINE_S, disposeTree } from '../story/kit.js';
import { buildOldBoat, buildBix } from '../world/cove.js';
import { WATER_Y } from '../world/seaside.js';

const damp = (r, dt) => 1 - Math.exp(-r * dt);
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

function gateSign(inf, status, cards) {
  return canvasTexture(512, 288, (ctx, w, h) => {
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)'; ctx.fillRect(0, i * 48, w, 48); }
    ctx.strokeStyle = status === 'locked' ? '#3a3430' : inf.color; ctx.lineWidth = 12; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = status === 'locked' ? '#8a8078' : inf.color;
    ctx.font = `800 34px ${BFONT}`; ctx.fillText(`ACT ${inf.act} · ${inf.num}`, w / 2, 58);
    ctx.font = `60px ${HFONT}`; ctx.fillStyle = status === 'locked' ? '#9a9088' : '#f4ecdc';
    ctx.fillText(status === 'locked' ? '? ? ?' : inf.name.toUpperCase(), w / 2, 132, w - 50);
    ctx.font = `800 28px ${BFONT}`;
    ctx.fillStyle = status === 'cleared' ? '#9dff8a' : status === 'open' ? '#ffd36b' : '#8a8078';
    ctx.fillText(status === 'cleared' ? '◆ PRISM RECOVERED' : status === 'open' ? 'OPEN · PRESS E' : 'FOGGED IN', w / 2, 192);
    if (status !== 'locked') { ctx.fillStyle = '#d8ccb8'; ctx.font = `800 24px ${BFONT}`; ctx.fillText(`✉ Postcards ${cards.n}/${cards.total}`, w / 2, 240); }
  });
}

// ---------------------------------------------------------------- level gate
export class IslandGate {
  constructor(parent, def, inf, status, cards) {
    this.id = def.id; this.pos = def.pos.clone(); this.status = status;
    const color = new THREE.Color(inf.color);
    const g = this.root = new THREE.Group();
    g.position.copy(def.pos); g.rotation.y = def.yaw;
    parent.add(g);
    const stone = std(0x8a867c, 0.9), wood = std(0x6a5440, 0.85), iron = std(0x3a3a3e, 0.6, 0.5);
    for (const s of [-1, 1]) part(g, new THREE.BoxGeometry(0.55, 3.6, 0.55), stone, { pos: [s * 1.7, 1.8, 0], outline: OUTLINE_S });
    part(g, new THREE.BoxGeometry(4.0, 0.5, 0.65), stone, { pos: [0, 3.75, 0], rot: [0, 0, status === 'locked' ? 0.04 : 0], outline: OUTLINE_S });
    // doorway: glowing when open, boarded up and fogged when locked
    if (status === 'locked') {
      for (let i = 0; i < 3; i++) part(g, new THREE.BoxGeometry(3.3, 0.28, 0.08), wood, { pos: [0, 0.9 + i * 0.95, 0.05], rot: [0, 0, (i % 2 ? 0.12 : -0.1)], shadow: false });
      this.fogMat = new THREE.MeshBasicMaterial({ color: 0xe8f0f0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
      part(g, new THREE.PlaneGeometry(2.9, 3.4), this.fogMat, { pos: [0, 1.75, -0.05], shadow: false });
    } else {
      this.portalMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(status === 'cleared' ? 0.8 : 1.5), transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      part(g, new THREE.PlaneGeometry(2.9, 3.4), this.portalMat, { pos: [0, 1.75, 0], shadow: false });
      this.lampMat = glowMat(inf.color, status === 'cleared' ? 1.2 : 2.6);
      for (const s of [-1, 1]) part(g, new THREE.SphereGeometry(0.16, 10, 8), this.lampMat, { pos: [s * 1.7, 3.85, 0.35], shadow: false });
    }
    // hanging sign
    rod(g, [-1.1, 3.5, 0.3], [-1.1, 3.0, 0.3], 0.02, iron, { shadow: false });
    rod(g, [1.1, 3.5, 0.3], [1.1, 3.0, 0.3], 0.02, iron, { shadow: false });
    this.signTex = gateSign(inf, status, cards);
    this.sign = part(g, new THREE.PlaneGeometry(2.6, 1.46), new THREE.MeshStandardMaterial({ map: this.signTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: this.signTex, emissiveIntensity: 0.4, side: THREE.DoubleSide }), { pos: [0, 2.3, 0.32], shadow: false });
    if (status === 'cleared') {
      const cg = new THREE.OctahedronGeometry(0.34, 0); cg.scale(0.75, 1.35, 0.75);
      this.mini = part(g, cg, new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.1, clearcoat: 1, flatShading: true }), { pos: [0, 4.5, 0], outline: OUTLINE_S });
    }
    this.color = color; this.t = Math.random() * 5;
  }
  update(dt, fx) {
    this.t += dt;
    this.sign.rotation.x = Math.sin(this.t * 1.3) * 0.05;
    if (this.mini) { this.mini.rotation.y += dt * 1.4; this.mini.position.y = 4.5 + Math.sin(this.t * 2) * 0.1; }
    if (this.portalMat) this.portalMat.opacity = (this.status === 'cleared' ? 0.16 : 0.3) + Math.sin(this.t * 2.2) * 0.08;
    if (this.fogMat) this.fogMat.opacity = 0.45 + Math.sin(this.t * 0.9) * 0.1;
    if (this.status === 'open' && fx && Math.random() < dt * 6) {
      const a = this.root.rotation.y, x = (Math.random() - 0.5) * 2.6;
      fx.spawn(new THREE.Vector3(this.pos.x + Math.cos(a) * x, this.pos.y + 0.2, this.pos.z - Math.sin(a) * x), new THREE.Vector3(0, 1.6, 0), this.color, 0.05, 1.3, { grav: -0.05, drag: 1 });
    }
  }
  dispose() { disposeTree(this.root); }
}

// ---------------------------------------------------------------- Lost Postcard
function postcardTexture(card) {
  return canvasTexture(256, 168, (ctx, w, h) => {
    ctx.fillStyle = '#f4ecdc'; ctx.fillRect(0, 0, w, h);
    const [a, b, c] = card.colors;
    const g = ctx.createLinearGradient(0, 10, 0, h - 40); g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(10, 10, w - 20, h - 52);
    // a little skyline + sea
    ctx.fillStyle = c; for (let i = 0; i < 7; i++) { const bw = 18 + (i * 7) % 14, bh = 20 + (i * 13) % 40; ctx.fillRect(20 + i * 31, h - 42 - bh - 14, bw, bh); }
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(10, h - 56, w - 20, 14);
    ctx.fillStyle = '#5a4a3a'; ctx.font = `20px ${HFONT}`; ctx.textAlign = 'center'; ctx.fillText('GREETINGS FROM OLD PRISM', w / 2, h - 16, w - 20);
  });
}
export class Postcard {
  constructor(parent, pos, card, got) {
    this.pos = pos.clone(); this.colors = card.colors.map((c) => new THREE.Color(c)); this.taken = false;
    const g = this.root = new THREE.Group(); g.position.copy(pos); parent.add(g);
    this.tex = postcardTexture(card);
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: got ? 0.15 : 0.55, side: THREE.DoubleSide, transparent: got, opacity: got ? 0.4 : 1 });
    this.card = part(g, new THREE.PlaneGeometry(0.9, 0.6), mat, { shadow: false });
    this.glow = part(g, new THREE.RingGeometry(0.55, 0.62, 24), glowMat(card.colors[1], 2), { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.7, 0], shadow: false });
    this.t = Math.random() * 6;
  }
  take() { this.taken = true; this.root.visible = false; }
  update(dt, fx) {
    if (this.taken) return;
    this.t += dt;
    this.card.rotation.y = this.t * 1.4;
    this.card.position.y = Math.sin(this.t * 2) * 0.12;
    this.glow.scale.setScalar(1 + Math.sin(this.t * 3) * 0.08);
    if (fx && Math.random() < dt * 3) fx.spawn(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, -0.3, (Math.random() - 0.5) * 0.8)), new THREE.Vector3(0, 0.8, 0), this.colors[Math.floor(Math.random() * 3)], 0.04, 1.0, { grav: -0.05, drag: 1 });
  }
  dispose() { disposeTree(this.root); }
}

// ---------------------------------------------------------------- NPC base (story npcs.js shape)
class IslandNPC {
  constructor(parent, d) {
    this.kind = d.kind; this.pos = d.pos.clone(); this.yaw = d.yaw; this.baseYaw = d.yaw;
    this.root = new THREE.Group(); this.root.position.copy(d.pos); parent.add(this.root);
    this.t = Math.random() * 5; this.radius = 2.6;
  }
  faceToward(p, dt, rate = 4) {
    const near = p && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 7;
    const want = near ? Math.atan2(p.x - this.pos.x, p.z - this.pos.z) : this.baseYaw;
    this.yaw += angleTo(this.yaw, want) * damp(rate, dt);
  }
  dispose() { disposeTree(this.root); }
}

export const WICK_LOOK = { skin: '#b9bdb2', pattern: 'bands', patternColor: '#8f948a', crest: 'round', eyes: '#ffb347', bottom: '#3a4048', hat: 'beanie_dark', clothes: 'raincoat', shoes: 'boots_black' };
export class Wick extends IslandNPC {
  constructor(parent, d) {
    super(parent, d);
    this.name = 'Keeper Wick';
    this.label = 'Talk to <b>Keeper Wick</b>';
    const m = this.model = new Dripkin(WICK_LOOK, '#ffb347', null);
    m.root.scale.setScalar(1.06);
    this.root.add(m.root);
    m.emote = 'think';
    const tag = textSprite('KEEPER WICK', { color: '#ffe0b8', scale: 0.26 }); tag.position.y = 2.25; this.root.add(tag);
    this.bang = textSprite('!', { color: '#1b1530', bg: '#ffd21a', scale: 0.34, size: 70 }); this.bang.position.y = 2.65; this.root.add(this.bang);
    this.bang.visible = false;
    // his storm lantern on an upturned crate
    const crate = part(this.root, new THREE.BoxGeometry(0.7, 0.6, 0.7), std(0x7a5a3a, 0.85), { pos: [1.0, 0.3, 0.3], outline: OUTLINE_S });
    void crate;
    part(this.root, new THREE.CylinderGeometry(0.13, 0.15, 0.34, 10), std(0x3a3a3e, 0.4, 0.7), { pos: [1.0, 0.78, 0.3], shadow: false });
    this.flame = part(this.root, new THREE.SphereGeometry(0.1, 10, 8), glowMat(0xffb347, 3.2), { pos: [1.0, 0.8, 0.3], shadow: false });
    this.wave = 0;
  }
  update(dt, p) {
    this.t += dt;
    this.faceToward(p, dt);
    this.model.root.rotation.y = this.yaw;
    if (this.wave > 0) { this.wave -= dt; this.model.emote = 'wave'; } else this.model.emote = this.cheer ? 'cheer' : 'think';
    this.model.update(dt, { speed: 0, grounded: true, vy: 0, pitch: 0, weapon: null });
    this.flame.scale.setScalar(1 + Math.sin(this.t * 13) * 0.12);
    this.bang.position.y = 2.65 + Math.sin(this.t * 4) * 0.08;
  }
  greet() { this.wave = 1.4; }
  dispose() { this.model.dispose?.(); super.dispose(); }
}

export class BixShack extends IslandNPC {
  constructor(parent, d) {
    super(parent, d);
    this.name = 'Bix';
    this.label = 'Shop at <b>Bix\'s Salvage Shack</b>';
    this.radius = 2.8;
    const wood = std(0x7a6048, 0.85), plank = std(0x9a7a58, 0.85), dark = std(0x2b2833, 0.6, 0.4);
    part(this.root, new THREE.BoxGeometry(2.8, 0.95, 0.9), wood, { pos: [0, 0.475, 0.9], outline: OUTLINE_S });
    part(this.root, new THREE.BoxGeometry(2.9, 0.08, 1.0), plank, { pos: [0, 0.99, 0.9], shadow: false });
    for (const x of [-1.35, 1.35]) part(this.root, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), dark, { pos: [x, 1.3, 1.3], shadow: false });
    // a sail-cloth awning patched together
    const aw = canvasTexture(256, 64, (ctx, w, h) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = ['#d8ccb0', '#c8a878', '#b8c8c0', '#d8b0a0'][i % 4]; ctx.fillRect(i * w / 8, 0, w / 8, h); } });
    part(this.root, new THREE.PlaneGeometry(3.0, 1.3), new THREE.MeshStandardMaterial({ map: aw, side: THREE.DoubleSide, roughness: 0.9 }), { pos: [0, 2.55, 0.85], rot: [-1.0, 0, 0], shadow: false });
    // sign
    const sg = canvasTexture(512, 128, (ctx, w, h) => { ctx.fillStyle = '#3a3028'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ffb347'; ctx.font = `56px ${HFONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('BIX\'S SALVAGE', w / 2, h / 2 + 4); });
    part(this.root, new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: sg }), { pos: [0, 3.25, 1.3], shadow: false });
    // junk on the counter: paint cans, a ship's wheel, bottles of sea glass
    for (let i = 0; i < 4; i++) part(this.root, new THREE.CylinderGeometry(0.13, 0.13, 0.26, 10), std([0xff7f6b, 0x5ec8ff, 0xffd36b, 0x9dff8a][i], 0.5, 0.3), { pos: [-1.1 + i * 0.3, 1.16, 0.95], shadow: false });
    const wheel = new THREE.Group(); wheel.position.set(0.9, 1.4, 1.1); this.root.add(wheel);
    part(wheel, new THREE.TorusGeometry(0.32, 0.04, 6, 16), plank, { shadow: false });
    for (let i = 0; i < 4; i++) part(wheel, new THREE.BoxGeometry(0.85, 0.04, 0.04), plank, { rot: [0, 0, (i * Math.PI) / 4], shadow: false });
    this.bix = buildBix();
    this.bix.position.set(0, 1.03, 0.85);
    this.bix.scale.setScalar(1.5);
    this.root.add(this.bix);
    this.root.rotation.y = d.yaw;
    const tag = textSprite('BIX', { color: '#ffd0b8', scale: 0.26 }); tag.position.set(0, 2.05, 0.85); this.root.add(tag);
    this.hop = 0;
  }
  update(dt) {
    this.t += dt;
    this.bix.userData.update?.(this.t);
    this.hop = Math.max(0, this.hop - dt * 3);
    this.bix.position.y = 1.03 + Math.abs(Math.sin(this.hop * 9)) * 0.25 * this.hop;
  }
  greet() { this.hop = 1; }
}

export class AlbumStand extends IslandNPC {
  constructor(parent, d) {
    super(parent, d);
    this.name = 'Postcard Album';
    this.label = 'Browse the <b>Postcard Album</b> (collection)';
    this.radius = 2.0;
    const wood = std(0x6b4a32, 0.8);
    part(this.root, new THREE.CylinderGeometry(0.1, 0.18, 1.1, 10), wood, { pos: [0, 0.55, 0], outline: OUTLINE_S });
    // a spinning postcard rack
    this.rack = new THREE.Group(); this.rack.position.y = 1.15; this.root.add(this.rack);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tex = canvasTexture(128, 84, (ctx, w, h) => { ctx.fillStyle = '#f4ecdc'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = ['#ff7f6b', '#5ec8ff', '#ffd36b', '#b06bff'][i]; ctx.fillRect(6, 6, w - 12, h - 26); ctx.fillStyle = '#5a4a3a'; ctx.fillRect(10, h - 14, w - 20, 4); });
      part(this.rack, new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, side: THREE.DoubleSide }), { pos: [Math.sin(a) * 0.22, 0.2, Math.cos(a) * 0.22], rot: [0, a, 0], shadow: false });
    }
    part(this.rack, new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), std(0x3a3a3e, 0.4, 0.6), { pos: [0, 0.2, 0], shadow: false });
    this.root.rotation.y = d.yaw;
  }
  update(dt) { this.t += dt; this.rack.rotation.y += dt * 0.6; }
}

// the Wayfinder moored at the island's pier (interact to sail home)
export class PierBoat {
  constructor(parent, pos, yaw) {
    this.pos = pos.clone();
    this.boat = buildOldBoat({ bix: false });
    this.boat.position.set(pos.x, WATER_Y, pos.z);
    this.boat.rotation.y = yaw;
    parent.add(this.boat);
    this.t = 0;
  }
  update(dt) { this.t += dt; this.boat.position.y = WATER_Y + Math.sin(this.t * 1.2) * 0.07; this.boat.rotation.z = Math.sin(this.t * 0.9) * 0.025; this.boat.userData.update?.(this.t); }
  dispose() { disposeTree(this.boat); }
}
