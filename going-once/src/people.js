// Chunky little people: bidders and the auctioneer. Procedurally animated.
import * as THREE from 'three';
import { mat, C, S, Cap, G, at, B, RB, rod } from './kit.js';
import { signTex, shadeHex } from './tex.js';
import { clamp, damp } from './util.js';

export class Person {
  constructor(look = {}) {
    this.look = look;
    const L = {
      skin: '#e0ac7e', shirt: '#4a6a8a', pants: '#3a3a3a', hat: 'none', hatC: '#c0392b', hair: '#3a2414', h: 1, w: 1,
      glasses: false, beard: false, vest: null, paddle: null, clipboard: false, ...look,
    };
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const skin = mat(L.skin, { rough: 0.7 });
    const shirt = mat(L.shirt, { rough: 0.85 });
    const pants = mat(L.pants, { rough: 0.85 });
    const shoe = mat('#2a2420', { rough: 0.7 });

    // legs (pivot at hip)
    const mkLeg = (sx) => {
      const p = new THREE.Group();
      p.position.set(sx * 0.1 * L.w, 0.78, 0);
      const leg = Cap(0.085, 0.5, pants, 0, -0.34, 0);
      const foot = B(0.13, 0.08, 0.22, shoe, 0, -0.78, 0.04);
      p.add(leg, foot);
      return p;
    };
    const legL = mkLeg(-1), legR = mkLeg(1);
    body.add(legL, legR);

    // torso
    const torso = new THREE.Group();
    torso.position.y = 0.78;
    const t = Cap(0.23, 0.42, shirt, 0, 0.36, 0);
    t.scale.set(L.w, 1, 0.82);
    torso.add(t);
    if (L.vest) {
      const v = Cap(0.235, 0.3, mat(L.vest, { rough: 0.8 }), 0, 0.4, 0);
      v.scale.set(L.w * 1.02, 1, 0.84);
      torso.add(v);
      torso.add(B(0.06, 0.4, 0.02, shirt, 0, 0.22, 0.2 * 0.84 + 0.01));
    }
    body.add(torso);

    // arms (pivot at shoulder)
    const mkArm = (sx) => {
      const p = new THREE.Group();
      p.position.set(sx * 0.27 * L.w, 0.6, 0);
      const arm = Cap(0.065, 0.42, shirt, 0, -0.26, 0);
      const hand = S(0.07, skin, 0, -0.52, 0);
      p.add(arm, hand);
      p.userData.hand = hand;
      return p;
    };
    const armL = mkArm(-1), armR = mkArm(1);
    torso.add(armL, armR);

    // head
    const head = new THREE.Group();
    head.position.y = 0.88;
    const skull = S(0.15, skin, 0, 0.12, 0, 20, 14);
    skull.scale.set(1, 1.08, 1);
    head.add(skull);
    const eyeM = mat('#141414', { rough: 0.3 });
    head.add(S(0.018, eyeM, -0.055, 0.15, 0.135, 8, 6), S(0.018, eyeM, 0.055, 0.15, 0.135, 8, 6));
    head.add(S(0.03, mat(shadeHex(L.skin, -0.12), { rough: 0.7 }), 0, 0.1, 0.15, 8, 6));
    head.add(S(0.035, skin, -0.15, 0.12, 0, 8, 6), S(0.035, skin, 0.15, 0.12, 0, 8, 6));
    const hairM = mat(L.hair, { rough: 0.9 });
    if (L.hat === 'cap') {
      const c = S(0.155, mat(L.hatC, { rough: 0.8 }), 0, 0.17, 0, 18, 10);
      c.scale.set(1.02, 0.7, 1.05);
      head.add(c, at(C(0.12, 0.12, 0.015, mat(L.hatC, { rough: 0.8 }), 0, 0, 0, 16), 0, 0.2, 0.13));
      head.children[head.children.length - 1].scale.set(0.9, 1, 0.75);
    } else if (L.hat === 'cowboy') {
      const hc = mat(L.hatC, { rough: 0.85 });
      head.add(C(0.3, 0.3, 0.02, hc, 0, 0.21, 0, 20), C(0.12, 0.15, 0.15, hc, 0, 0.22, 0, 16));
    } else if (L.hat === 'beanie') {
      const bc = S(0.158, mat(L.hatC, { rough: 1 }), 0, 0.18, 0, 16, 10);
      bc.scale.set(1, 0.85, 1);
      head.add(bc, S(0.04, mat(L.hatC, { rough: 1 }), 0, 0.33, 0, 8, 6));
    } else if (L.hat === 'bucket') {
      const bh = mat(L.hatC, { rough: 0.95 });
      head.add(C(0.13, 0.15, 0.12, bh, 0, 0.2, 0, 16), C(0.22, 0.22, 0.015, bh, 0, 0.2, 0, 18));
    } else if (L.hat === 'bun') {
      const hh = S(0.155, hairM, 0, 0.16, -0.02, 16, 10);
      hh.scale.set(1.02, 0.95, 1);
      head.add(hh, S(0.07, hairM, 0, 0.27, -0.12, 10, 8));
    } else if (L.hat === 'long') {
      const hh = S(0.16, hairM, 0, 0.15, -0.02, 16, 10);
      hh.scale.set(1.05, 1, 1.02);
      head.add(hh, B(0.3, 0.3, 0.1, hairM, 0, -0.12, -0.08));
    } else if (L.hat === 'fedora') {
      const fc = mat(L.hatC, { rough: 0.8 });
      head.add(C(0.24, 0.24, 0.012, fc, 0, 0.22, 0, 20), C(0.12, 0.14, 0.12, fc, 0, 0.22, 0, 16), C(0.141, 0.141, 0.025, mat('#1b1b1b'), 0, 0.23, 0, 16));
    } else if (L.hat !== 'bald') {
      const hh = S(0.153, hairM, 0, 0.16, -0.02, 16, 10);
      hh.scale.set(1.02, 0.85, 1);
      head.add(hh);
    }
    if (L.glasses) {
      const gm = mat('#1b1b1b', { rough: 0.4 });
      head.add(B(0.07, 0.04, 0.01, gm, -0.055, 0.13, 0.14), B(0.07, 0.04, 0.01, gm, 0.055, 0.13, 0.14));
      head.children[head.children.length - 1].material = gm;
    }
    if (L.beard) {
      const bd = S(0.12, hairM, 0, 0.04, 0.05, 14, 10);
      bd.scale.set(1.05, 0.75, 0.9);
      head.add(bd);
    }
    if (L.mustache) head.add(B(0.09, 0.02, 0.02, hairM, 0, 0.075, 0.15));
    torso.add(head);

    // props
    if (L.paddle != null) {
      const pt = signTex(String(L.paddle), { bg: '#f4f1ea', fg: '#1b1a17', w: 128, h: 128, size: 80, key: 'pad' });
      const paddle = G(rod([0, 0, 0], [0, -0.18, 0], 0.012, mat('#7a5a3a')), at(B(0.2, 0.2, 0.012, mat('#ffffff', { map: pt, rough: 0.8 })), 0, -0.36, 0));
      paddle.position.set(0, -0.52, 0.04);
      paddle.rotation.x = Math.PI;
      paddle.visible = false;
      armR.add(paddle);
      this.paddle = paddle;
    }
    if (L.clipboard) {
      const cb = G(B(0.24, 0.32, 0.015, mat('#9a6a3a', { rough: 0.6 })), B(0.2, 0.26, 0.005, mat('#f4f1ea'), 0, 0.02, 0.01), B(0.08, 0.03, 0.02, mat('#bbb', { metal: 0.8, rough: 0.3 }), 0, 0.29, 0.01));
      cb.position.set(0.05, -0.62, 0.12);
      cb.rotation.set(-0.9, 0.4, 0);
      armL.add(cb);
    }

    // a soft contact shadow is added by the scene that owns us
    this.root = root;
    this.body = body;
    this.torso = torso;
    this.head = head;
    this.armL = armL;
    this.armR = armR;
    this.legL = legL;
    this.legR = legR;
    root.scale.setScalar(L.h);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

    this.t = Math.random() * 10;
    this.pose = 'idle';
    this.poseT = 0;
    this.walk = 0;
    this.lookYaw = 0;
    this.lookTarget = null;
    this.speed = 0;
    this.phase = Math.random() * 6;
    this.blinkT = 2 + Math.random() * 3;
  }

  set(pose, hold = 1) {
    this.pose = pose;
    this.poseT = 0;
    this.poseHold = hold;
    if (this.paddle) this.paddle.visible = pose === 'bid';
  }

  update(dt) {
    this.t += dt;
    this.poseT += dt;
    const t = this.t;
    const k = (v, target, lam = 12) => damp(v, target, lam, dt);
    // defaults
    let armRz = 0.08, armLz = -0.08, armRx = 0, armLx = 0, headTilt = 0, jump = 0, torsoX = 0;
    const breathe = Math.sin(t * 1.6 + this.phase) * 0.012;
    if (this.pose === 'bid') {
      const p = this.poseT;
      const up = p < this.poseHold ? 1 : 0;
      armRz = up ? 2.75 : 0.08;
      armRx = up ? -0.2 : 0;
      headTilt = up ? -0.08 : 0;
      if (p > this.poseHold + 0.4) this.set('idle');
    } else if (this.pose === 'out') {
      armRz = -0.1; armLz = 0.1;
      armRx = -1.2; armLx = -1.2;
      if (this.poseT > 2.5) this.set('idle');
    } else if (this.pose === 'cheer') {
      armRz = 2.6 + Math.sin(t * 14) * 0.2;
      armLz = -2.6 - Math.sin(t * 14) * 0.2;
      jump = Math.abs(Math.sin(this.poseT * 7)) * 0.12 * Math.max(0, 1 - this.poseT / 2);
      if (this.poseT > 2.2) this.set('idle');
    } else if (this.pose === 'shrug') {
      armRz = 0.9; armLz = -0.9; armRx = -0.6; armLx = -0.6;
      headTilt = 0.12;
      if (this.poseT > 1.4) this.set('idle');
    } else if (this.pose === 'point') {
      armRz = 1.25;
      armRx = -0.5;
      if (this.poseT > (this.poseHold || 0.8)) this.set('idle');
    } else if (this.pose === 'chant') {
      armRz = 0.5 + Math.sin(t * 9) * 0.25;
      armRx = -0.9;
    }
    // walking
    const w = this.speed;
    const sw = Math.sin(t * 9) * w;
    this.legL.rotation.x = k(this.legL.rotation.x, sw * 0.6);
    this.legR.rotation.x = k(this.legR.rotation.x, -sw * 0.6);
    if (w > 0.05 && this.pose === 'idle') {
      armRx = sw * 0.5;
      armLx = -sw * 0.5;
    }
    this.armR.rotation.z = k(this.armR.rotation.z, armRz);
    this.armL.rotation.z = k(this.armL.rotation.z, armLz);
    this.armR.rotation.x = k(this.armR.rotation.x, armRx);
    this.armL.rotation.x = k(this.armL.rotation.x, armLx);
    this.body.position.y = jump + Math.abs(Math.sin(t * 9)) * 0.04 * w;
    this.torso.scale.y = 1 + breathe;
    this.torso.rotation.z = Math.sin(t * 0.7 + this.phase) * 0.025;
    this.torso.rotation.x = k(this.torso.rotation.x, torsoX);
    // head: idle glances, shaking "no" when out
    let yaw = this.lookYaw + Math.sin(t * 0.4 + this.phase) * 0.25;
    if (this.pose === 'out' && this.poseT < 1.2) yaw += Math.sin(this.poseT * 18) * 0.35;
    this.head.rotation.y = k(this.head.rotation.y, clamp(yaw, -1.1, 1.1), 8);
    this.head.rotation.x = k(this.head.rotation.x, headTilt, 8);
  }
}

// cast for the auction. Each bidder: look + personality.
export const CAST = [
  { id: 'marv', name: 'Marv', line: 'Retired trucker. Cheap, patient.', look: { skin: '#e8b48f', shirt: '#6a7a5a', pants: '#3a3a4a', hat: 'cap', hatC: '#2a4a2a', h: 1.02, w: 1.18, beard: true, hair: '#8a8a8a' }, greed: 0.62, nerve: 0.35, speed: 0.6, likes: ['tools', 'garage'], skill: 0.6 },
  { id: 'deb', name: 'Deb', line: 'Antique dealer. Knows her china.', look: { skin: '#f1c9a5', shirt: '#8a3a5a', pants: '#2a2a3a', hat: 'bun', hair: '#b8862e', h: 0.95, w: 0.95, glasses: true, vest: '#3a2a4a' }, greed: 0.7, nerve: 0.6, speed: 0.8, likes: ['antique', 'luxury', 'art', 'kitchen'], skill: 0.85 },
  { id: 'hector', name: 'Hector', line: 'Card shop owner. Smells cardboard.', look: { skin: '#c68a5a', shirt: '#1f3a7a', pants: '#2a2a2a', hat: 'cap', hatC: '#c0392b', h: 1.0, w: 1.05, mustache: true, hair: '#1b1b1b' }, greed: 0.72, nerve: 0.65, speed: 1.1, likes: ['cards', 'sports', 'collector', 'toys'], skill: 0.8 },
  { id: 'pruitts', name: 'The Pruitts', line: 'Brothers. Bid on everything.', look: { skin: '#f4d6bd', shirt: '#c0392b', pants: '#4a5a7a', hat: 'beanie', hatC: '#1b1b1b', h: 1.05, w: 1.1 }, greed: 0.85, nerve: 0.85, speed: 1.4, likes: ['garage', 'tools', 'retro'], skill: 0.35 },
  { id: 'lorna', name: 'Lorna', line: 'Flips furniture. Doesn\'t blink.', look: { skin: '#8d5a3b', shirt: '#e8c040', pants: '#2a2a2a', hat: 'long', hair: '#1b1b1b', h: 0.98, w: 0.92 }, greed: 0.7, nerve: 0.5, speed: 0.9, likes: ['household', 'fashion', 'art'], skill: 0.9 },
  { id: 'gus', name: 'Gus', line: 'New. Overexcited. Has savings.', look: { skin: '#f1c9a5', shirt: '#2a9d8f', pants: '#6a5a4a', hat: 'bucket', hatC: '#e8d8b0', h: 1.06, w: 0.9, glasses: true }, greed: 0.95, nerve: 0.3, speed: 1.3, likes: ['retro', 'tech', 'toys'], skill: 0.2 },
  { id: 'yuki', name: 'Yuki', line: 'Retro tech reseller. Fast hands.', look: { skin: '#f4d6bd', shirt: '#3a3a3a', pants: '#1f2a44', hat: 'none', hair: '#1b1b1b', h: 0.94, w: 0.9, glasses: true }, greed: 0.74, nerve: 0.55, speed: 1.2, likes: ['retro', 'tech', 'music'], skill: 0.75 },
  { id: 'wendell', name: 'Wendell', line: 'Old money. Buys "for fun".', look: { skin: '#f1c9a5', shirt: '#e8e2d6', pants: '#3a3a3a', hat: 'fedora', hatC: '#3a2a1f', h: 1.04, w: 1.0, vest: '#2a3a5a', mustache: true, hair: '#c8c8c8' }, greed: 0.9, nerve: 0.75, speed: 0.7, likes: ['luxury', 'art', 'antique', 'collector'], skill: 0.7, rich: true },
  { id: 'celeste', name: 'Celeste', line: 'Art advisor. Bids with one finger.', look: { skin: '#8d5a3b', shirt: '#1b1b1b', pants: '#1b1b1b', hat: 'bun', hair: '#1b1b1b', h: 0.97, w: 0.9, glasses: true }, greed: 0.86, nerve: 0.8, speed: 0.75, likes: ['art', 'luxury', 'wine', 'fashion', 'film'], skill: 0.95, rich: true },
  { id: 'okafor', name: 'Mr. Okafor', line: 'Collects anything with wings or wheels.', look: { skin: '#6a4028', shirt: '#e8e2d6', pants: '#2a3a5a', hat: 'fedora', hatC: '#d8cdb0', h: 1.03, w: 1.06, vest: '#7a5a2a', mustache: true, hair: '#1b1b1b' }, greed: 0.88, nerve: 0.7, speed: 0.9, likes: ['aviation', 'garage', 'vehicles', 'military', 'nautical'], skill: 0.82, rich: true },
  { id: 'bianca', name: 'Bianca', line: 'Estate liquidator. Brings a truck and a lawyer.', look: { skin: '#f1c9a5', shirt: '#7a1f3a', pants: '#2a2a2a', hat: 'long', hair: '#c8a060', h: 0.96, w: 0.95 }, greed: 0.8, nerve: 0.62, speed: 1.0, likes: ['antique', 'household', 'luxury', 'books', 'science'], skill: 0.85 },
  { id: 'rosa', name: 'Rosa', line: 'Runs a thrift store. Volume buyer.', look: { skin: '#c68a5a', shirt: '#5a8a5a', pants: '#3a3a4a', hat: 'cowboy', hatC: '#8a6a4a', h: 0.97, w: 1.08 }, greed: 0.66, nerve: 0.45, speed: 0.9, likes: ['household', 'kitchen', 'fashion', 'kids'], skill: 0.65 },
  // guests from Port Halcyon (Going Once × Midnight Frequency). They only show up at the garages.
  { id: 'mf_tina', name: 'Tina', line: 'Street racer. Set the Uptown record in the rain.', look: { skin: '#f1c9a5', shirt: '#ffd400', pants: '#141416', hat: 'long', hair: '#1b1b1b', h: 0.96, w: 0.9 }, greed: 0.82, nerve: 0.75, speed: 1.35, likes: ['vehicles', 'garage'], skill: 0.62 },
  { id: 'mf_kaito', name: 'Kaito', line: 'The Ghost of the pass. Only buys what he can drive.', look: { skin: '#f4d6bd', shirt: '#f2f1ec', pants: '#141416', hat: 'none', hair: '#1b1b1b', h: 1.0, w: 0.9 }, greed: 0.76, nerve: 0.55, speed: 0.9, likes: ['vehicles'], skill: 0.88 },
  { id: 'mf_nico', name: 'Nico', line: 'Quiet, polite, quick. Says good luck and means it.', look: { skin: '#c68a5a', shirt: '#0e0f12', pants: '#2a2a2a', hat: 'cap', hatC: '#0e0f12', h: 1.02, w: 0.95, glasses: true }, greed: 0.8, nerve: 0.6, speed: 1.0, likes: ['vehicles', 'garage'], skill: 0.8, rich: true },
  { id: 'mf_sal', name: 'Sal Santos', line: 'Body man. Knows a car by the sound of the door.', look: { skin: '#c68a5a', shirt: '#2a5a8a', pants: '#3a3a4a', hat: 'cap', hatC: '#e3b52a', h: 1.0, w: 1.2, mustache: true, hair: '#5a5a5a' }, greed: 0.7, nerve: 0.5, speed: 0.7, likes: ['garage', 'tools', 'vehicles'], skill: 0.92 },
];

export const AUCTIONEER = { skin: '#e8b48f', shirt: '#f4f1ea', pants: '#2a2a3a', hat: 'cowboy', hatC: '#f4f1ea', h: 1.03, w: 1.12, vest: '#7a1f1f', mustache: true, hair: '#6a6a6a', clipboard: true };
