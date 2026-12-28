// The crossing on the Wayfinder. Out: from the hidden cave under Lighthouse Point,
// past Prism City at dusk, into the fog bank, until Old Prism looms out of it.
// Home: away from the old pier, out of the fog, Prism City glowing ahead, back
// into the cave. Three shots, cut with quick fades; any key skips.
import * as THREE from 'three';
import { Environment, SKIES } from '../world/env.js';
import { Dripkin } from '../actors/character.js';
import { buildIslandSurround, rockPile, WATER_Y } from '../world/seaside.js';
import { buildOldBoat } from '../world/cove.js';
import { COVE } from '../world/cove.js';
import { StoryHUD } from '../story/hud.js';
import { ISKY } from '../island/info.js';
import * as D from '../island/dialogue.js';
import { disposeScene } from '../util.js';

const OLD = new THREE.Vector3(-300, 0, 520); // where Old Prism sits in the fog (crossing coordinates)
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class Voyage {
  constructor(app, opts = {}) {
    this.app = app;
    this.dir = opts.dir === 'home' ? 'home' : 'out';
    this.isIsland = true;
    this.isVoyage = true;
  }

  async init() {
    const app = this.app, prof = app.profile;
    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1600);
    const out = this.dir === 'out';
    this.skyA = out ? SKIES.golden : { ...SKIES.golden, ...ISKY.i8 };
    this.skyB = out ? { ...SKIES.golden, ...ISKY.ihub } : SKIES.golden;
    this.env = new Environment(scene, app.renderer, out ? 'golden' : this.skyA);
    // the sea, Prism Island (with its cove), the boat
    this.isle = buildIslandSurround(scene, { view: 'tower' });
    this.tower = this.buildTower(scene);
    this.old = this.buildOldPrism(scene);
    this.boat = buildOldBoat({ bix: true });
    scene.add(this.boat);
    this.kid = new Dripkin(prof.look, prof.ink || '#ff2e88', prof.weapon);
    this.kid.root.position.set(0, 0.6, 1.4);
    this.boat.add(this.kid.root);
    // the bow lantern lights up the cave walls and the fog around the boat
    this.lamp = new THREE.PointLight(0xffb050, 9, 16, 1.6);
    this.lamp.position.set(0, 2.2, 3.1);
    this.boat.add(this.lamp);
    // the route: legs in crossing coordinates
    const cove = COVE.boat.clone().setY(WATER_Y);
    const mouth = new THREE.Vector3(-56, WATER_Y, 100);
    const sea1 = new THREE.Vector3(-90, WATER_Y, 190);
    const fog1 = new THREE.Vector3(-200, WATER_Y, 380);
    const pier = OLD.clone().add(new THREE.Vector3(18, WATER_Y, -50));
    const legs = out
      ? [{ a: cove, b: mouth, T: 6.5 }, { a: mouth.clone().add(new THREE.Vector3(0, 0, 10)), b: sea1, T: 7 }, { a: fog1, b: pier, T: 8 }]
      : [{ a: pier, b: fog1, T: 6.5 }, { a: sea1, b: mouth.clone().add(new THREE.Vector3(0, 0, 10)), T: 7 }, { a: mouth, b: cove, T: 6.5 }];
    this.legs = legs;
    this.total = legs.reduce((s, l) => s + l.T, 0);
    this.t = 0; this.leg = -1;
    this.fadeEl = document.getElementById('fade');
    this.hud = new StoryHUD(app);
    this.hud.showPlay(false);
    this.hud.setInk(prof.ink || '#ff2e88');
    this.hud.objective('');
    this.hud.prompt(null);
    this.hud.toast('Press <b>E</b> to skip the crossing', 5);
    this.hud.el.sw.style.display = 'none';
    this.lines = out ? D.VOYAGE_OUT : D.VOYAGE_HOME;
    this.lineAt = out ? [1.2, 5.5, 10, 16.5] : [1.2, 8];
    this.said = 0;
    this.waves = app.audio?.loop('fountain');
    this.waves?.setVolume(0.35);
    app.audio?.music(out ? 'island_hub' : 'plaza');
    app.input.unlock();
    this.skip = (e) => { if (e.type === 'pointerdown' || ['KeyE', 'Space', 'Enter', 'Escape'].includes(e.code)) this.finish(); };
    addEventListener('keydown', this.skip);
    this.app.canvas.addEventListener('pointerdown', this.skip);
    app.renderer.compile(scene, this.camera);
  }

  // Prism City's Clash Tower, glowing at dusk (the island surround draws the rest)
  buildTower(scene) {
    const g = new THREE.Group(); g.position.set(0, 0, -38.5); scene.add(g);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9ab8e6, roughness: 0.12, metalness: 0.8, emissive: 0xffc8a0, emissiveIntensity: 0.35 });
    const box = (w, h, d, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); m.position.y = y; g.add(m); };
    box(16, 52, 13, 36); box(12.8, 22, 10.2, 73); box(9.2, 12, 7.4, 90);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.3, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2e88').multiplyScalar(2.4), toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 97; g.add(ring);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.9, 30, 8), new THREE.MeshStandardMaterial({ color: 0xd8dde8, metalness: 0.9, roughness: 0.25 }));
    spire.position.y = 111; g.add(spire);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 18), new THREE.MeshStandardMaterial({ color: 0xf0e4ff, roughness: 0.7 }));
    pod.position.set(0, 5, -0.5); g.add(pod);
    this.ring = ring;
    return g;
  }

  // Old Prism: drowned rooftops, the snapped Clash Tower, a dark lighthouse
  buildOldPrism(scene) {
    const g = new THREE.Group(); g.position.copy(OLD); scene.add(g);
    g.add(rockPile([[0, WATER_Y - 6, 0, 120, 10, 70], [60, WATER_Y - 5, 30, 50, 8, 40], [-70, WATER_Y - 6, -10, 60, 9, 50], [-90, WATER_Y - 4, 60, 22, 14, 22]], { seed: 88, moss: 0x5a6a48, color: 0x6a6660 }));
    const grays = [0x5e625c, 0x6a6660, 0x545a56].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    const moss = new THREE.MeshStandardMaterial({ color: 0x4e6040, roughness: 0.95 });
    const R = (a) => Math.sin(a * 12.9898) * 0.5 + 0.5;
    for (let i = 0; i < 26; i++) {
      const x = (R(i) - 0.5) * 150, z = (R(i + 50) - 0.5) * 70, h = 6 + R(i + 9) * 20;
      const w = 10 + R(i + 3) * 10, d = 10 + R(i + 4) * 8;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), grays[i % 3]);
      b.position.set(x, WATER_Y + h / 2 - 1, z); b.rotation.set((R(i + 7) - 0.5) * 0.12, R(i + 8) * 2, (R(i + 6) - 0.5) * 0.16); g.add(b);
      // caved-in roofs and overgrowth
      const r = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 1.2, d * 0.5), i % 2 ? moss : grays[(i + 1) % 3]);
      r.position.set(x, WATER_Y + h - 0.6, z); r.rotation.set(0.3, R(i + 8) * 2, 0.25); g.add(r);
    }
    const glass = new THREE.MeshStandardMaterial({ color: 0x4e5658, roughness: 0.5, metalness: 0.5 });
    const stub = new THREE.Mesh(new THREE.BoxGeometry(16, 50, 13), glass); stub.position.set(0, 25 + WATER_Y, -10); g.add(stub);
    const top = new THREE.Mesh(new THREE.BoxGeometry(12, 30, 10), glass); top.position.set(20, 16 + WATER_Y, -14); top.rotation.z = -1.2; g.add(top);
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(2, 3, 26, 12), new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.8 }));
    lh.position.set(-90, 13 + WATER_Y + 6, 60); g.add(lh);
    // the rotten pier the boat ties up at
    const pierM = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.9 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 30), pierM); pier.position.set(14, 0.6 + WATER_Y + 2.6, -42); g.add(pier);
    return g;
  }

  finish() {
    if (this.done) return;
    this.done = true;
    const app = this.app;
    app.audio?.sfx('ui_select', { volume: 0.5 });
    this.fadeEl?.classList.add('on');
    setTimeout(() => {
      if (this.dir === 'out') {
        const prof = app.profile;
        (prof.island ||= {}).flags ||= {};
        app.goIsland('ihub', { from: 'boat' });
      } else app.goPlaza();
    }, 320);
  }

  update(dt) {
    if (this.done) return;
    this.t += dt;
    let acc = 0, li = 0;
    while (li < this.legs.length - 1 && this.t > acc + this.legs[li].T) { acc += this.legs[li].T; li++; }
    const L = this.legs[li], k = Math.min(1, (this.t - acc) / L.T);
    if (li !== this.leg) {
      if (this.leg >= 0) { this.fadeEl?.classList.add('on'); setTimeout(() => this.fadeEl?.classList.remove('on'), 260); }
      this.leg = li;
    }
    // the boat along the current leg (ease out on the final approach / departure)
    const kk = (this.dir === 'out' && li === 2) || (this.dir === 'home' && li === 2) ? smooth(k) : this.dir === 'home' && li === 0 ? k * k : k;
    const P = _v.copy(L.a).lerp(L.b, kk);
    const heading = Math.atan2(L.b.x - L.a.x, L.b.z - L.a.z);
    this.boat.position.set(P.x, WATER_Y + Math.sin(this.t * 1.6) * 0.12, P.z);
    this.boat.rotation.set(Math.sin(this.t * 1.3) * 0.03, heading, Math.sin(this.t * 0.9) * 0.05);
    this.boat.userData.update?.(this.t);
    this.kid.update(dt, { speed: 0, grounded: true, vy: 0, pitch: 0, aiming: false, firing: false, weapon: this.kid.weaponId, chroma: 0.15 });
    this.kid.emote = this.t > this.total - 4 ? 'wave' : null;
    // wake foam
    // camera per shot: 'behind' looks past the boat at what's ahead, 'front' looks back at
    // the boat with what it's leaving behind it
    const fwd = _w.set(Math.sin(heading), 0, Math.cos(heading));
    const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const cam = this.camera;
    const front = this.dir === 'out' ? li === 1 : li === 0;
    if (front) {
      cam.position.copy(P).addScaledVector(fwd, 11 - k * 2).addScaledVector(side, 3.5 + k * 2).setY(WATER_Y + 2.6);
      cam.lookAt(P.x - fwd.x * 6, WATER_Y + 3.5, P.z - fwd.z * 6);
    } else {
      cam.position.copy(P).addScaledVector(fwd, -9.5 + k * 1.5).addScaledVector(side, 2.6).setY(WATER_Y + 3.6);
      cam.lookAt(P.x + fwd.x * 26, WATER_Y + (li === 2 ? 5 : 2.4), P.z + fwd.z * 26);
    }
    // the fog bank: thick in the middle of the crossing, Old Prism inside it
    const f = this.dir === 'out' ? smooth(Math.min(1, Math.max(0, (this.t - 6) / 10))) : 1 - smooth(Math.min(1, Math.max(0, (this.t - 3) / 8)));
    const A = this.skyA, B = this.skyB, U = this.env.skyMat.uniforms;
    const col = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), f);
    U.uZenith.value.copy(col(A.zenith, B.zenith)); U.uHorizon.value.copy(col(A.horizon, B.horizon)); U.uGround.value.copy(col(A.ground, B.ground));
    U.uClouds.value = lerp(A.clouds ?? 0.7, B.clouds ?? 0.5, f);
    const F = this.scene.fog;
    F.color.copy(col(A.fog, B.fog));
    F.density = lerp(A.fogD, Math.max(B.fogD, 0.009), f) + (li === 2 && this.dir === 'out' ? 0.004 * (1 - k) : 0);
    this.env.sun.intensity = lerp(A.sunI, B.sunI, f);
    this.env.hemi.intensity = lerp(A.hemiI, B.hemiI, f);
    this.app.post.uniforms.uDesat.value = lerp(0, 0.3, f);
    // radio chatter
    if (this.said < this.lineAt.length && this.t > this.lineAt[this.said]) { this.hud.dialog([this.lines[this.said]], { blocking: false }); this.said++; }
    this.env.update(dt);
    this.env.follow(P);
    this.isle.update(this.t, dt);
    this.hud.update(dt);
    if (this.t >= this.total) this.finish();
  }

  render(dt) { this.app.post.render(this.scene, this.camera, dt); }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  dispose() {
    removeEventListener('keydown', this.skip);
    this.app.canvas.removeEventListener('pointerdown', this.skip);
    this.waves?.stop();
    this.hud.dispose();
    this.fadeEl?.classList.remove('on');
    this.kid.dispose?.();
    this.isle.dispose();
    this.env.dispose();
    disposeScene(this.scene);
    this.scene.clear();
  }
}
