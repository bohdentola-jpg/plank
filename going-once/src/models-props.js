// Containers + big furniture you see inside a unit. Every builder returns a
// THREE.Group with its base on y=0, centred on x/z. Containers expose
// userData.open(t) (t: 0 → 1) used by the dig animation.
import * as THREE from 'three';
import { mat, B, Bc, C, Cc, S, T, Cap, G, at, pivot, rod, RB, extrude, lathe, own } from './kit.js';
import { cardboardTex, boxLabel, wood, fabric, artTex, signTex, keysTex, clockFace, screenTex, grilleTex, shadeHex } from './tex.js';
import { RNG } from './util.js';

const kraftSide = () => mat('#ffffff', { map: cardboardTex(0), rough: 0.95 });
const kraftDark = () => mat('#ffffff', { map: cardboardTex(-0.12), rough: 0.95 });
const inside = mat('#1a140e', { rough: 1 });
const metalDark = mat('#3b3d40', { rough: 0.45, metal: 0.6 });
const chrome = mat('#d9dde2', { rough: 0.22, metal: 0.95 });
const brass = mat('#c9a043', { rough: 0.35, metal: 0.9 });
const rubber = mat('#1d1d1f', { rough: 0.9 });
const blackPlastic = mat('#202124', { rough: 0.5 });

export const PROPS = {};

// ----------------------------------------------------------------- containers
PROPS.cardboard = (p, rng) => {
  const { w = 0.5, h = 0.4, d = 0.45 } = p;
  const side = rng.chance(0.5) ? kraftSide() : kraftDark();
  const front = p.label ? mat('#ffffff', { map: boxLabel(p.label, p.seed % 3), rough: 0.95 }) : side;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.008, d), [side, side, inside, side, front, side]);
  own(body.geometry);
  body.position.y = (h - 0.008) / 2;
  body.castShadow = body.receiveShadow = true;
  const g = G(body);
  // flaps hinge on the outer x edges
  const flapMat = side;
  const fl = pivot(B(w / 2, 0.008, d, flapMat, -w / 4, h - 0.008, 0), -w / 2, h - 0.004, 0);
  const fr = pivot(B(w / 2, 0.008, d, flapMat, w / 4, h - 0.008, 0), w / 2, h - 0.004, 0);
  g.add(fl, fr);
  const tapeMat = mat('#c9a978', { rough: 0.4 });
  const tape = B(0.06, 0.004, d + 0.004, tapeMat, 0, h, 0);
  const tapeF = B(0.06, 0.12, 0.004, tapeMat, 0, h - 0.12, d / 2 + 0.001);
  g.add(tape, tapeF);
  if (p.crushed) g.rotation.z = rng.range(-0.04, 0.04);
  g.userData.open = (t) => {
    fl.rotation.z = t * 2.3;
    fr.rotation.z = -t * 2.3;
    tape.visible = tapeF.visible = t < 0.05;
  };
  g.userData.sound = 'tape';
  return g;
};

PROPS.banker = (p) => {
  const { w = 0.42, h = 0.28, d = 0.32 } = p;
  const white = mat('#e9e6dc', { rough: 0.9 });
  const front = p.label ? mat('#ffffff', { map: boxLabel(p.label, 9), rough: 0.9 }) : white;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.04, d), [white, white, inside, white, front, white]);
  own(body.geometry);
  body.position.y = (h - 0.04) / 2;
  body.castShadow = body.receiveShadow = true;
  const lid = B(w + 0.012, 0.05, d + 0.012, mat('#dedbd0', { rough: 0.9 }), 0, h - 0.05, 0);
  const g = G(body, lid);
  g.userData.open = (t) => {
    lid.position.y = h - 0.05 + 0.025 + t * 0.35;
    lid.position.x = t * 0.3;
    lid.rotation.z = -t * 0.5;
  };
  g.userData.sound = 'rustle';
  return g;
};

PROPS.tote = (p, rng) => {
  const { w = 0.62, h = 0.36, d = 0.42 } = p;
  const body = C(0.5, 0.44, h - 0.04, mat(p.c || rng.pick(['#4a5562', '#2c2f33', '#c7ccd1', '#6b7d8f']), { rough: 0.55 }), 0, 0, 0, 4);
  body.rotation.y = Math.PI / 4;
  const scaler = G(body);
  scaler.scale.set(w / 0.707, 1, d / 0.707);
  const lidC = p.c2 || rng.pick(['#c0392b', '#2e86de', '#27ae60', '#f1c40f', '#1f2a44']);
  const lid = G(B(w + 0.03, 0.045, d + 0.03, mat(lidC, { rough: 0.45 }), 0, 0, 0), B(w * 0.7, 0.02, d * 0.7, mat(shadeHex(lidC, 0.12), { rough: 0.45 }), 0, 0.045, 0));
  lid.position.y = h - 0.04;
  const top = B(w * 0.97, 0.004, d * 0.97, inside, 0, h - 0.045, 0);
  const g = G(scaler, top, lid);
  g.userData.open = (t) => {
    lid.position.y = h - 0.04 + t * 0.45;
    lid.position.z = -t * 0.25;
    lid.rotation.x = -t * 1.1;
  };
  g.userData.sound = 'plastic';
  return g;
};

function lumpGeo(seed, w, h, d) {
  const g = new THREE.SphereGeometry(0.5, 14, 10);
  const r = new RNG(seed);
  const pos = g.attributes.position;
  const bumps = Array.from({ length: 6 }, () => [r.range(-1, 1), r.range(-0.3, 1), r.range(-1, 1), r.range(0.05, 0.14)]);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let k = 1;
    for (const [bx, by, bz, a] of bumps) {
      const dd = (x - bx * 0.5) ** 2 + (y - by * 0.5) ** 2 + (z - bz * 0.5) ** 2;
      k += a * Math.exp(-dd * 18);
    }
    k += Math.sin(x * 23 + seed) * Math.cos(z * 19) * 0.03;
    x *= k; y *= k; z *= k;
    if (y < -0.32) y = -0.32 + (y + 0.32) * 0.15;
    pos.setXYZ(i, x * w, (y + 0.36) * h, z * d);
  }
  g.computeVertexNormals();
  return own(g);
}

PROPS.bag = (p, rng) => {
  const { w = 0.55, h = 0.62, d = 0.5 } = p;
  const c = p.c || rng.pick(['#2a2c30', '#2a2c30', '#2e3a2c', '#3c434c', '#e6e6e0']);
  const m = new THREE.Mesh(lumpGeo(p.seed || 1, w, h, d), mat(c, { rough: 0.38 }));
  m.castShadow = m.receiveShadow = true;
  const knot = C(0.02, 0.06, 0.1, mat(c, { rough: 0.32 }), rng.range(-0.03, 0.03), h * 0.82, 0);
  const ears = G(Cc(0.035, 0.01, 0.1, mat(c, { rough: 0.35 }), -0.04, h * 0.88 + 0.06, 0), Cc(0.035, 0.01, 0.1, mat(c, { rough: 0.35 }), 0.04, h * 0.88 + 0.05, 0));
  ears.children[0].rotation.z = 0.7;
  ears.children[1].rotation.z = -0.7;
  const g = G(m, knot, ears);
  g.userData.open = (t) => {
    m.scale.set(1 + t * 0.25, 1 - t * 0.65, 1 + t * 0.25);
    knot.visible = ears.visible = t < 0.2;
  };
  g.userData.sound = 'rustle';
  return g;
};

PROPS.duffel = (p, rng) => {
  const c = p.c || rng.pick(['#3b4a3a', '#7a2f2a', '#23324a', '#5a5a5a']);
  const body = Cap(0.17, 0.42, mat(c, { rough: 0.85 }), 0, 0.17, 0);
  body.rotation.z = Math.PI / 2;
  body.scale.set(1, 1, 1.05);
  const strap = T(0.12, 0.012, mat('#111', { rough: 0.8 }), 0, 0.3, 0, Math.PI);
  const zip = B(0.5, 0.01, 0.02, metalDark, 0, 0.335, 0);
  const g = G(body, strap, zip);
  g.userData.open = (t) => {
    body.scale.set(1 - t * 0.5, 1, 1 + t * 0.1);
    strap.visible = t < 0.3;
  };
  g.userData.sound = 'rustle';
  return g;
};

PROPS.suitcase = (p, rng) => {
  const c = p.c || rng.pick(['#6b4426', '#2f6f73', '#8c2e2e', '#2f3640', '#c8a96a']);
  const shell = mat(c, { rough: 0.6 });
  const w = 0.72, d = 0.46;
  const base = B(w, 0.11, d, shell, 0, 0, 0);
  const lid = pivot(G(B(w, 0.11, d, shell, 0, 0.11, 0), B(w + 0.004, 0.015, d + 0.004, mat(shadeHex(c, -0.3), { rough: 0.6 }), 0, 0.105, 0)), 0, 0.11, -d / 2);
  const handle = G(B(0.16, 0.025, 0.02, blackPlastic, 0, 0.16, d / 2 + 0.03), B(0.02, 0.03, 0.03, blackPlastic, -0.07, 0.14, d / 2 + 0.01), B(0.02, 0.03, 0.03, blackPlastic, 0.07, 0.14, d / 2 + 0.01));
  const latches = G(B(0.04, 0.03, 0.01, brass, -0.2, 0.1, d / 2 + 0.005), B(0.04, 0.03, 0.01, brass, 0.2, 0.1, d / 2 + 0.005));
  const lining = mat('#ffffff', { map: fabric(p.c2 || '#7a2840', { pattern: 'stripe' }), rough: 0.9 });
  const g = G(base, lid, handle, latches, B(w * 0.96, 0.004, d * 0.96, lining, 0, 0.108, 0));
  g.userData.open = (t) => {
    lid.rotation.x = -t * 1.6;
    handle.visible = t < 0.05;
  };
  g.userData.sound = 'drawer';
  return g;
};

PROPS.trunk = (p, rng) => {
  const c = p.c || rng.pick(['#5b3a22', '#2f4a3a', '#3a3f5a', '#6e2e22']);
  const body = mat(c, { rough: 0.7 });
  const slat = mat('#8a6438', { map: wood('#8a6438', { planks: 2, vertical: false }), rough: 0.8 });
  const w = 0.92, h = 0.48, d = 0.52;
  const g = G(B(w, h, d, body));
  for (const x of [-w / 2 + 0.06, -0.12, 0.12, w / 2 - 0.06]) g.add(B(0.05, h + 0.004, d + 0.012, slat, x, 0, 0));
  g.add(B(w + 0.01, 0.04, d + 0.01, slat, 0, 0.02, 0), B(w + 0.01, 0.04, d + 0.01, slat, 0, h - 0.06, 0));
  g.add(B(w * 0.98, 0.004, d * 0.98, inside, 0, h, 0));
  const lidGeo = own(new THREE.CylinderGeometry(d / 2, d / 2, w, 16, 1, false, 0, Math.PI));
  const lidMesh = new THREE.Mesh(lidGeo, body);
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.scale.set(0.5, 1, 1);
  lidMesh.castShadow = lidMesh.receiveShadow = true;
  const lidG = G(lidMesh);
  const bandGeo = own(new THREE.CylinderGeometry(d / 2 + 0.006, d / 2 + 0.006, 0.05, 16, 1, false, 0, Math.PI));
  for (const x of [-w / 2 + 0.06, -0.12, 0.12, w / 2 - 0.06]) {
    const band = new THREE.Mesh(bandGeo, slat);
    band.rotation.z = Math.PI / 2;
    band.scale.set(0.52, 1, 1);
    band.position.x = x;
    band.castShadow = true;
    lidG.add(band);
  }
  const lidP = new THREE.Group();
  lidP.add(lidG);
  lidG.position.set(0, 0, d / 2);
  lidP.position.set(0, h, -d / 2);
  g.add(lidP);
  g.add(B(0.07, 0.09, 0.02, brass, 0, h - 0.11, d / 2 + 0.008));
  for (const sx of [-1, 1]) g.add(B(0.03, 0.06, 0.1, brass, sx * (w / 2 + 0.005), h * 0.6, 0));
  g.userData.open = (t) => {
    lidP.rotation.x = -t * 1.75;
  };
  g.userData.sound = 'hinge';
  return g;
};

PROPS.footlocker = (p) => {
  const olive = mat(p.c || '#4b5530', { rough: 0.75 });
  const w = 0.8, h = 0.34, d = 0.44;
  const g = G(B(w, h - 0.08, d, olive), B(w * 0.97, 0.004, d * 0.97, inside, 0, h - 0.08, 0));
  const lid = pivot(G(B(w + 0.01, 0.08, d + 0.01, olive, 0, h - 0.08, 0), B(0.06, 0.06, 0.012, chrome, 0, h - 0.12, d / 2 + 0.008)), 0, h - 0.08, -d / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.05, h, 0.05, metalDark, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02)));
  g.add(lid);
  g.userData.open = (t) => (lid.rotation.x = -t * 1.7);
  g.userData.sound = 'hinge';
  return g;
};

PROPS.crate = (p) => {
  const wd = mat('#ffffff', { map: wood('#b08a5a', { planks: 3, vertical: false, key: 'crate' }), rough: 0.9 });
  const w = 0.7, h = 0.56, d = 0.56;
  const g = G();
  for (let i = 0; i < 4; i++) {
    const y = 0.02 + i * 0.13;
    g.add(B(w, 0.11, 0.02, wd, 0, y, d / 2 - 0.01), B(w, 0.11, 0.02, wd, 0, y, -d / 2 + 0.01), B(0.02, 0.11, d, wd, w / 2 - 0.01, y, 0), B(0.02, 0.11, d, wd, -w / 2 + 0.01, y, 0));
  }
  g.add(B(w - 0.02, 0.02, d - 0.02, wd, 0, 0, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.05, h, 0.05, wd, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025)));
  g.add(B(w * 0.95, 0.004, d * 0.95, inside, 0, h * 0.75, 0));
  const lid = G();
  for (let i = 0; i < 4; i++) lid.add(B(w, 0.02, d / 4 - 0.01, wd, 0, 0, -d / 2 + d / 8 + (i * d) / 4));
  lid.position.y = h;
  if (p.label) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), mat('#ffffff', { map: signTex(p.label, { bg: '#b08a5a', fg: '#2a1a0c', w: 256, h: 128, size: 60 }), transparent: false, rough: 0.9 }));
    st.position.set(0, 0.3, d / 2 + 0.002);
    g.add(st);
  }
  g.add(lid);
  g.userData.open = (t) => {
    lid.position.y = h + t * 0.4;
    lid.position.x = t * 0.5;
    lid.rotation.z = -t * 0.9;
  };
  g.userData.sound = 'hinge';
  return g;
};

function drawerUnit({ w, h, d, n, color, knob = brass, legs = 0.08, rough = 0.6, map = null, handle = 'knob' }) {
  const body = mat(color, { rough, map });
  const face = mat(shadeHex(color, 0.06), { rough, map });
  const g = G();
  const bodyH = h - legs;
  g.add(B(w, bodyH, d, body, 0, legs, 0));
  if (legs > 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.05, legs, 0.05, body, sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.04)));
  const drawers = [];
  const gap = 0.02;
  const dh = (bodyH - gap * (n + 1)) / n;
  for (let i = 0; i < n; i++) {
    const y = legs + gap + i * (dh + gap);
    const dr = G(B(w - 0.06, dh, 0.025, face, 0, 0, 0), B(w - 0.08, dh * 0.85, d * 0.8, mat('#6b5137'), 0, 0.02, -d * 0.4), B(w - 0.12, 0.004, d * 0.75, inside, 0, dh * 0.85 + 0.021, -d * 0.4));
    if (handle === 'knob') {
      if (w > 0.6) dr.add(S(0.022, knob, -w * 0.25, dh / 2, 0.03), S(0.022, knob, w * 0.25, dh / 2, 0.03));
      else dr.add(S(0.022, knob, 0, dh / 2, 0.03));
    } else {
      dr.add(B(Math.min(0.22, w * 0.4), 0.025, 0.03, knob, 0, dh * 0.7, 0.025));
    }
    dr.position.set(0, y, d / 2 - 0.0);
    drawers.push(dr);
    g.add(dr);
  }
  g.userData.open = (t) => {
    drawers.forEach((dr, i) => {
      const k = Math.min(1, Math.max(0, t * drawers.length - (drawers.length - 1 - i) * 0.6));
      dr.position.z = d / 2 + k * d * 0.55;
    });
  };
  g.userData.sound = 'drawer';
  return g;
}

PROPS.dresser = (p, rng) => {
  const c = p.c || rng.pick(['#7a5232', '#a5764a', '#e8e1d4', '#3c2a1e', '#5a6b55']);
  const g = drawerUnit({ w: 1.05, h: 0.92, d: 0.48, n: 3, color: c, map: c === '#e8e1d4' ? null : wood(c, { planks: 3, vertical: false, key: 'dr' }) });
  return g;
};

PROPS.nightstand = (p, rng) => {
  const c = p.c || rng.pick(['#7a5232', '#a5764a', '#3c2a1e']);
  return drawerUnit({ w: 0.5, h: 0.6, d: 0.4, n: 2, color: c, map: wood(c, { planks: 2, vertical: false, key: 'ns' }) });
};

PROPS.filecab = (p, rng) => {
  const c = p.c || rng.pick(['#8c8f8a', '#c7bfa8', '#3e4a52']);
  return drawerUnit({ w: 0.46, h: 1.32, d: 0.62, n: 4, color: c, legs: 0, rough: 0.45, knob: chrome, handle: 'bar' });
};

PROPS.toolchest = (p) => {
  const g = drawerUnit({ w: 0.72, h: 1.05, d: 0.46, n: 6, color: p.c || '#b3261e', legs: 0.09, rough: 0.35, knob: chrome, handle: 'bar' });
  g.add(B(0.76, 0.04, 0.5, mat('#1d1d1f', { rough: 0.6 }), 0, 1.05, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(S(0.04, rubber, sx * 0.3, 0.04, sz * 0.18));
  return g;
};

PROPS.wardrobe = (p, rng) => {
  const c = p.c || rng.pick(['#6a4529', '#8d6a48', '#2e2219']);
  const wm = mat('#ffffff', { map: wood(c, { planks: 4, key: 'wr' }), rough: 0.7 });
  const w = 1.0, h = 1.85, d = 0.56;
  const g = G(B(w, h - 0.1, d, wm, 0, 0.1, 0), B(w + 0.06, 0.08, d + 0.04, wm, 0, h - 0.02, 0), B(w * 0.96, h - 0.2, 0.004, inside, 0, 0.15, d / 2 + 0.002));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.06, 0.1, 0.06, wm, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)));
  const dl = pivot(G(B(w / 2 - 0.01, h - 0.24, 0.03, wm, -w / 4, 0.15, d / 2 + 0.015), S(0.02, brass, -0.05, 1.0, d / 2 + 0.04)), -w / 2, 0, d / 2);
  const dr = pivot(G(B(w / 2 - 0.01, h - 0.24, 0.03, wm, w / 4, 0.15, d / 2 + 0.015), S(0.02, brass, 0.05, 1.0, d / 2 + 0.04)), w / 2, 0, d / 2);
  g.add(dl, dr);
  g.userData.open = (t) => {
    dl.rotation.y = -t * 1.9;
    dr.rotation.y = t * 1.9;
  };
  g.userData.sound = 'hinge';
  return g;
};

PROPS.safe = (p, rng) => {
  const big = p.big;
  const w = big ? 0.78 : 0.56, h = big ? 1.55 : 0.72, d = big ? 0.62 : 0.55;
  const c = p.c || rng.pick(['#2a2d2b', '#1e3326', '#3b2420', '#262a33']);
  const steel = mat(c, { rough: 0.38, metal: 0.55 });
  const g = G(B(w, h, d, steel), B(w * 0.86, h * 0.88, 0.004, inside, 0, h * 0.06, d / 2 + 0.002));
  const door = G(B(w * 0.86, h * 0.88, 0.06, steel, 0, h * 0.06, 0.03));
  door.add(at(Cc(0.07, 0.07, 0.04, chrome, w * 0.1, h * 0.55, 0.08), w * 0.1, h * 0.55, 0.08, Math.PI / 2, 0, 0));
  door.add(at(Cc(0.04, 0.04, 0.05, blackPlastic, w * 0.1, h * 0.55, 0.1), w * 0.1, h * 0.55, 0.1, Math.PI / 2, 0, 0));
  const handle = G(rod([w * 0.28, h * 0.42, 0.07], [w * 0.28, h * 0.42, 0.13], 0.012, chrome), rod([w * 0.28, h * 0.42, 0.13], [w * 0.28 + 0.1, h * 0.42, 0.13], 0.012, chrome));
  door.add(handle);
  if (big) for (let i = 0; i < 4; i++) door.add(rod([w * 0.3, h * 0.6, 0.07], [w * 0.3 + Math.cos(i * 1.57) * 0.1, h * 0.6 + Math.sin(i * 1.57) * 0.1, 0.07], 0.012, chrome));
  door.add(B(0.16, 0.05, 0.01, brass, -w * 0.15, h * 0.85, 0.065));
  const dp = pivot(door, -w * 0.43, 0, d / 2);
  dp.position.set(-w * 0.43, 0, d / 2);
  g.add(dp);
  for (const sx of [-1, 1]) g.add(B(0.06, 0.05, d * 0.9, rubber, sx * (w / 2 - 0.06), -0.01, 0));
  g.userData.open = (t) => (dp.rotation.y = -t * 1.9);
  g.userData.sound = 'hinge';
  return g;
};

PROPS.cooler = (p, rng) => {
  const c = p.c || rng.pick(['#2063a6', '#b8322c', '#e6e3da', '#2f7d4f']);
  const w = 0.66, h = 0.4, d = 0.4;
  const body = RB(w, h - 0.08, d, 0.04, mat(c, { rough: 0.4 }));
  const white = mat('#f0eee8', { rough: 0.4 });
  const lid = pivot(G(at(RB(w + 0.01, 0.09, d + 0.01, 0.04, white), 0, h - 0.09, 0)), 0, h - 0.08, -d / 2);
  const g = G(body, B(w * 0.9, 0.004, d * 0.9, inside, 0, h - 0.09, 0), lid);
  g.add(rod([-w / 2 - 0.02, h - 0.12, 0], [-w / 2 - 0.02, h - 0.2, 0], 0.012, white), rod([w / 2 + 0.02, h - 0.12, 0], [w / 2 + 0.02, h - 0.2, 0], 0.012, white));
  g.userData.open = (t) => (lid.rotation.x = -t * 1.7);
  g.userData.sound = 'plastic';
  return g;
};

// ----------------------------------------------------------------- furniture & big loose items
PROPS.sofa = (p, rng) => {
  const c = p.c || rng.pick(['#6b4f3a', '#8a9a5b', '#7e2f2f', '#3f5a73', '#c2a27a', '#5a4e66']);
  const pat = p.pattern || rng.pick(['plain', 'plain', 'plaid', 'floral']);
  const fab = mat('#ffffff', { map: fabric(c, { pattern: pat }), rough: 0.95 });
  const w = p.w || 1.9, d = 0.85;
  const g = G(B(w, 0.25, d, fab, 0, 0.1, 0), B(w, 0.5, 0.2, fab, 0, 0.3, -d / 2 + 0.1), B(0.18, 0.3, d, fab, -w / 2 + 0.09, 0.3, 0), B(0.18, 0.3, d, fab, w / 2 - 0.09, 0.3, 0));
  const n = w > 1.5 ? 3 : 2;
  const cw = (w - 0.36) / n;
  for (let i = 0; i < n; i++) {
    const cu = RB(cw - 0.02, 0.13, d - 0.24, 0.04, fab);
    cu.position.set(-w / 2 + 0.18 + cw / 2 + i * cw, 0.35, 0.08);
    cu.rotation.z = rng.range(-0.02, 0.02);
    g.add(cu);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(C(0.025, 0.02, 0.1, mat('#2b1d12'), sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)));
  return g;
};

PROPS.armchair = (p, rng) => {
  const g = PROPS.sofa({ ...p, w: 0.95 }, rng);
  return g;
};

PROPS.mattress = (p, rng) => {
  const m = mat('#ffffff', { map: fabric('#eef0f2', { pattern: 'mattress', key: String(p.seed) }), rough: 0.95 });
  const w = p.w || 1.4, h = 1.95;
  const mt = RB(w, h, 0.22, 0.08, m);
  // leaning against the wall
  mt.rotation.x = -0.12;
  mt.position.z = 0.12;
  const g = G(mt);
  return g;
};

PROPS.bike = (p, rng) => {
  const c = p.c || rng.pick(['#c0392b', '#1f6fb2', '#2c3e50', '#16a085', '#e2b13c', '#8e44ad']);
  const frame = mat(c, { rough: 0.35, metal: 0.4 });
  const r = 0.33;
  const wheel = (x) => G(T(r, 0.022, rubber, x, r + 0.02, 0, Math.PI * 2, 8, 32), T(r - 0.03, 0.006, chrome, x, r + 0.02, 0, Math.PI * 2, 6, 32), Cc(0.03, 0.03, 0.08, chrome, x, r + 0.02, 0));
  const w1 = wheel(-0.52), w2 = wheel(0.52);
  w1.children[2].rotation.x = w2.children[2].rotation.x = Math.PI / 2;
  const y0 = r + 0.02;
  const bb = [-0.05, y0, 0], seat = [-0.18, y0 + 0.5, 0], head = [0.38, y0 + 0.52, 0];
  const g = G(w1, w2,
    rod(bb, seat, 0.02, frame), rod(bb, head, 0.024, frame), rod(seat, [0.4, y0 + 0.46, 0], 0.02, frame),
    rod(bb, [-0.52, y0, 0], 0.014, frame), rod(seat, [-0.52, y0, 0], 0.014, frame), rod(head, [0.52, y0, 0], 0.018, frame),
    rod([0.38, y0 + 0.52, 0], [0.36, y0 + 0.62, 0], 0.016, chrome),
    rod([0.36, y0 + 0.62, -0.22], [0.36, y0 + 0.62, 0.22], 0.014, chrome),
    at(RB(0.22, 0.05, 0.1, 0.03, blackPlastic), -0.2, y0 + 0.55, 0),
    rod([-0.18, y0 + 0.5, 0], [-0.2, y0 + 0.56, 0], 0.014, chrome),
    Cc(0.08, 0.08, 0.01, chrome, -0.05, y0, 0.03),
  );
  g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  g.rotation.y = p.ry ?? 0;
  return g;
};

PROPS.motorcycle = (p, rng) => {
  const c = p.c || rng.pick(['#8e1b1b', '#151515', '#1e4d8c', '#c47f17']);
  const paint = mat(c, { rough: 0.25, metal: 0.3 });
  const r = 0.32;
  const wheel = (x) => {
    const g = G(T(r, 0.07, rubber, x, r + 0.04, 0, Math.PI * 2, 10, 28), at(Cc(r - 0.06, r - 0.06, 0.05, chrome, 0, 0, 0, 20), x, r + 0.04, 0, Math.PI / 2, 0, 0));
    return g;
  };
  const y0 = r + 0.04;
  const g = G(wheel(-0.7), wheel(0.72));
  const tank = S(0.2, paint, 0.15, y0 + 0.45, 0);
  tank.scale.set(1.5, 0.8, 0.9);
  const seat = at(RB(0.5, 0.1, 0.26, 0.05, mat('#1a1a1a', { rough: 0.6 })), -0.3, y0 + 0.4, 0);
  const engine = B(0.35, 0.3, 0.28, mat('#8e9399', { rough: 0.4, metal: 0.8 }), 0, y0 - 0.12, 0);
  g.add(tank, seat, engine, rod([0.72, y0, 0], [0.48, y0 + 0.6, 0], 0.035, chrome), rod([0.48, y0 + 0.62, -0.32], [0.48, y0 + 0.62, 0.32], 0.016, chrome));
  g.add(rod([-0.7, y0, 0], [-0.2, y0 + 0.3, 0], 0.03, chrome), rod([-0.6, y0 + 0.08, 0.12], [0.2, y0 - 0.15, 0.12], 0.03, chrome));
  const lamp = at(Cc(0.08, 0.06, 0.1, chrome, 0, 0, 0), 0.56, y0 + 0.5, 0, 0, 0, Math.PI / 2);
  g.add(lamp, at(B(0.4, 0.04, 0.24, paint), -0.7, y0 + 0.28, 0));
  g.rotation.y = p.ry ?? 0;
  return g;
};

PROPS.tarpcar = (p, rng) => {
  const c = p.c || rng.pick(['#3b5f8a', '#7c7f73', '#5b6e4b', '#8a3c30']);
  const tarp = mat(c, { rough: 0.9, flat: true });
  const len = 3.9, wid = 1.7;
  const prof = [[-len / 2, 0.18], [len / 2, 0.18], [len / 2, 0.62], [len / 2 - 0.25, 0.78], [0.9, 0.82], [0.35, 1.24], [-0.85, 1.28], [-1.4, 0.9], [-len / 2, 0.82]];
  const body = extrude(prof, wid, tarp, 0.08);
  body.rotation.y = Math.PI / 2;
  const g = G(body);
  for (const x of [-1.25, 1.25]) for (const z of [-0.78, 0.78]) {
    const w = at(Cc(0.31, 0.31, 0.2, rubber, 0, 0, 0, 18), z, 0.31, x, 0, 0, Math.PI / 2);
    g.add(w);
    g.add(at(Cc(0.17, 0.17, 0.21, chrome, 0, 0, 0, 14), z * 1.001, 0.31, x, 0, 0, Math.PI / 2));
  }
  // tarp drape folds at the hem
  for (let i = 0; i < 9; i++) g.add(B(0.03, 0.14, 0.12, tarp, rng.sign() * (wid / 2 + 0.07), 0.14, -len / 2 + 0.2 + i * 0.42));
  g.rotation.y = p.ry ?? 0;
  return g;
};

PROPS.piano = (p) => {
  const wm = mat('#ffffff', { map: wood(p.c || '#3a2418', { planks: 5, vertical: false, key: 'pn' }), rough: 0.35 });
  const g = G(B(1.45, 1.2, 0.55, wm, 0, 0, -0.05), B(1.4, 0.06, 0.3, wm, 0, 0.7, 0.3), B(1.5, 0.08, 0.6, wm, 0, 1.2, -0.05));
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.16), mat('#ffffff', { map: keysTex(), rough: 0.3 }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.761, 0.34);
  g.add(keys);
  for (const sx of [-1, 1]) g.add(B(0.07, 0.7, 0.07, wm, sx * 0.65, 0, 0.4));
  return g;
};

PROPS.gclock = () => {
  const wm = mat('#ffffff', { map: wood('#5c3a1f', { planks: 2, key: 'gc' }), rough: 0.4 });
  const g = G(B(0.48, 0.3, 0.32, wm), B(0.38, 1.3, 0.26, wm, 0, 0.3, 0), B(0.5, 0.48, 0.32, wm, 0, 1.6, 0), B(0.54, 0.06, 0.36, wm, 0, 2.08, 0));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), mat('#ffffff', { map: clockFace(), rough: 0.5 }));
  face.position.set(0, 1.84, 0.161);
  const glass = B(0.2, 0.7, 0.01, mat('#2a3a3a', { rough: 0.1, metal: 0.3 }), 0, 0.6, 0.13);
  const pend = G(rod([0, 1.3, 0.12], [0, 0.75, 0.12], 0.006, brass), at(Cc(0.06, 0.06, 0.01, brass), 0, 0.72, 0.12, Math.PI / 2, 0, 0));
  g.add(face, glass, pend);
  return g;
};

PROPS.fridge = (p, rng) => {
  const c = p.c || rng.pick(['#e9e7e2', '#cfc3a0', '#7c9a6e', '#c9c9c9']);
  const m = mat(c, { rough: 0.35 });
  const g = G(RB(0.72, 1.7, 0.7, 0.05, m), B(0.74, 0.01, 0.02, mat('#999'), 0, 1.15, 0.35), rod([0.3, 1.22, 0.38], [0.3, 1.55, 0.38], 0.015, chrome), rod([0.3, 0.6, 0.38], [0.3, 1.05, 0.38], 0.015, chrome));
  return g;
};

PROPS.washer = () => {
  const m = mat('#efeee9', { rough: 0.35 });
  const g = G(B(0.66, 0.9, 0.62, m), B(0.66, 0.12, 0.08, m, 0, 0.9, -0.27));
  const door = at(T(0.18, 0.035, chrome, 0, 0, 0), 0, 0.45, 0.32);
  const glass = at(Cc(0.17, 0.17, 0.01, mat('#2b3640', { rough: 0.1, metal: 0.4 })), 0, 0.45, 0.315, Math.PI / 2, 0, 0);
  g.add(door, glass);
  return g;
};

PROPS.crt = (p, rng) => {
  const c = p.c || rng.pick(['#2a2a2a', '#d7cfbf', '#5a4632']);
  const m = mat(c, { rough: 0.5 });
  const g = G(B(0.62, 0.5, 0.48, m), B(0.4, 0.36, 0.2, m, 0, 0.07, -0.3));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), mat('#ffffff', { map: screenTex(), rough: 0.15, metal: 0.2 }));
  scr.position.set(-0.04, 0.26, 0.241);
  g.add(scr, S(0.02, chrome, 0.25, 0.35, 0.245), S(0.02, chrome, 0.25, 0.28, 0.245));
  return g;
};

PROPS.flattv = () => {
  const g = G(B(1.1, 0.64, 0.05, blackPlastic, 0, 0.12, 0), B(0.3, 0.02, 0.2, blackPlastic), B(0.05, 0.14, 0.04, blackPlastic));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.58), mat('#ffffff', { map: screenTex('#14181c'), rough: 0.12, metal: 0.2 }));
  scr.position.set(0, 0.44, 0.026);
  g.add(scr);
  return g;
};

PROPS.floorlamp = (p, rng) => {
  const shadeC = p.c || rng.pick(['#e9dfc5', '#c9a66b', '#d98e5f']);
  const g = G(Cc(0.16, 0.18, 0.03, brass, 0, 0.015, 0), rod([0, 0.03, 0], [0, 1.45, 0], 0.013, brass), C(0.14, 0.24, 0.28, mat(shadeC, { rough: 0.9, side: THREE.DoubleSide }), 0, 1.38, 0));
  return g;
};

PROPS.rocker = () => {
  const wm = mat('#ffffff', { map: wood('#8a5a2e', { planks: 2, key: 'rk' }), rough: 0.6 });
  const g = G(B(0.5, 0.04, 0.48, wm, 0, 0.42, 0));
  for (let i = 0; i < 5; i++) g.add(B(0.05, 0.6, 0.02, wm, -0.2 + i * 0.1, 0.46, -0.22));
  g.add(B(0.56, 0.05, 0.04, wm, 0, 1.04, -0.22));
  for (const sx of [-1, 1]) {
    g.add(rod([sx * 0.22, 0.08, 0.18], [sx * 0.22, 0.42, 0.18], 0.018, wm), rod([sx * 0.22, 0.08, -0.2], [sx * 0.22, 0.42, -0.2], 0.018, wm));
    const rk = at(T(0.9, 0.018, wm, 0, 0, 0, 0.6, 6, 12), sx * 0.22, 0.95, 0, 0, Math.PI / 2, -Math.PI / 2 - 0.3);
    g.add(rk);
    g.add(B(0.04, 0.03, 0.4, wm, sx * 0.25, 0.62, 0));
  }
  return g;
};

PROPS.table = (p, rng) => {
  const c = p.c || rng.pick(['#8a5a34', '#b08a5a', '#4a3020']);
  const wm = mat('#ffffff', { map: wood(c, { planks: 4, key: 'tb' }), rough: 0.6 });
  const w = p.w || 1.4, d = p.d || 0.85;
  const g = G(B(w, 0.05, d, wm, 0, 0.72, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.06, 0.72, 0.06, wm, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)));
  return g;
};

PROPS.chair = (p, rng) => {
  const c = p.c || rng.pick(['#8a5a34', '#3a3a3a', '#b08a5a', '#a33']);
  const wm = mat(c, { rough: 0.6 });
  const g = G(B(0.44, 0.04, 0.42, wm, 0, 0.45, 0), B(0.44, 0.4, 0.04, wm, 0, 0.49, -0.19));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.035, 0.45, 0.035, wm, sx * 0.19, 0, sz * 0.18));
  return g;
};

PROPS.bookshelf = (p, rng) => {
  const wm = mat('#ffffff', { map: wood(p.c || '#7a5232', { planks: 3, key: 'bs' }), rough: 0.7 });
  const w = 0.9, h = 1.8, d = 0.32;
  const g = G(B(0.03, h, d, wm, -w / 2, 0, 0), B(0.03, h, d, wm, w / 2, 0, 0), B(w, h, 0.02, wm, 0, 0, -d / 2));
  for (let i = 0; i < 5; i++) {
    const y = i * 0.42;
    g.add(B(w, 0.03, d, wm, 0, y, 0));
    if (i < 4) {
      let x = -w / 2 + 0.03;
      while (x < w / 2 - 0.08 && rng.chance(0.9)) {
        const bw = rng.range(0.025, 0.06), bh = rng.range(0.22, 0.33);
        g.add(B(bw, bh, rng.range(0.18, 0.24), mat(rng.pick(['#7a2a2a', '#2a4a7a', '#2f5a3a', '#c9a24a', '#3a3a3a', '#d8d0c0'])), x + bw / 2, y + 0.03, 0.02));
        x += bw + 0.003;
      }
    }
  }
  return g;
};

PROPS.treadmill = () => {
  const g = G(B(0.7, 0.18, 1.6, blackPlastic), B(0.5, 0.01, 1.4, mat('#2a2a2a', { rough: 0.95 }), 0, 0.18, 0.05));
  g.add(rod([-0.3, 0.18, -0.65], [-0.3, 1.2, -0.75], 0.025, metalDark), rod([0.3, 0.18, -0.65], [0.3, 1.2, -0.75], 0.025, metalDark), B(0.7, 0.18, 0.12, mat('#444', { rough: 0.4 }), 0, 1.15, -0.76));
  return g;
};

PROPS.kayak = (p, rng) => {
  const c = p.c || rng.pick(['#e8a33a', '#d0452f', '#2b8fbd', '#3fa45a']);
  const k = S(0.5, mat(c, { rough: 0.35 }), 0, 0.2, 0, 20, 12);
  k.scale.set(0.6, 0.35, 6.0);
  const cockpit = at(T(0.2, 0.025, blackPlastic, 0, 0, 0), 0, 0.36, -0.2, Math.PI / 2, 0, 0);
  cockpit.scale.set(1, 1.5, 1);
  return G(k, cockpit);
};

PROPS.surfboard = (p, rng) => {
  const c = p.c || rng.pick(['#f2e8cf', '#f4a261', '#2a9d8f', '#e76f51']);
  const b = S(0.5, mat(c, { rough: 0.3 }), 0, 1.0, 0, 18, 10);
  b.scale.set(0.55, 2.1, 0.07);
  b.rotation.x = -0.12;
  const stripe = S(0.5, mat('#1d3557', { rough: 0.3 }), 0, 1.0, 0.004, 18, 10);
  stripe.scale.set(0.06, 2.05, 0.071);
  stripe.rotation.x = -0.12;
  return G(b, stripe);
};

PROPS.ladder = () => {
  const al = mat('#b9bec4', { rough: 0.35, metal: 0.8 });
  const g = G();
  for (const sx of [-1, 1]) g.add(B(0.04, 2.2, 0.08, al, sx * 0.22, 0, 0));
  for (let i = 0; i < 7; i++) g.add(B(0.44, 0.03, 0.06, al, 0, 0.25 + i * 0.3, 0));
  g.rotation.x = -0.18;
  g.position.z = 0.2;
  return G(g);
};

PROPS.mower = (p) => {
  const c = p.c || '#c0392b';
  const g = G(B(0.5, 0.2, 0.55, mat(c, { rough: 0.4 }), 0, 0.06, 0), C(0.12, 0.14, 0.16, mat('#333', { rough: 0.5 }), 0, 0.26, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(Cc(0.09, 0.09, 0.05, rubber), sx * 0.27, 0.09, sz * 0.22, 0, 0, Math.PI / 2));
  g.add(rod([-0.2, 0.25, -0.25], [-0.22, 1.0, -0.75], 0.016, metalDark), rod([0.2, 0.25, -0.25], [0.22, 1.0, -0.75], 0.016, metalDark), rod([-0.22, 1.0, -0.75], [0.22, 1.0, -0.75], 0.018, blackPlastic));
  g.add(B(0.3, 0.32, 0.25, mat('#444', { rough: 0.95 }), 0, 0.05, -0.38));
  return g;
};

PROPS.mannequin = () => {
  const skin = mat('#e9e2d6', { rough: 0.35 });
  const t = lathe([[0, 0], [0.13, 0], [0.16, 0.1], [0.13, 0.3], [0.17, 0.48], [0.15, 0.58], [0.06, 0.64], [0.05, 0.7], [0, 0.7]], skin, 20);
  t.position.y = 0.9;
  t.scale.set(1, 1, 0.7);
  return G(t, rod([0, 0.04, 0], [0, 0.92, 0], 0.015, chrome), Cc(0.2, 0.22, 0.04, mat('#222', { rough: 0.4 }), 0, 0.02, 0));
};

PROPS.arcade = (p, rng) => {
  const c = p.c || rng.pick(['#1f2a44', '#7a1f1f', '#151515', '#2d5a2d']);
  const m = mat(c, { rough: 0.5 });
  const side = [[-0.33, 0], [0.33, 0], [0.33, 1.75], [0.05, 1.82], [-0.2, 1.55], [-0.2, 1.3], [0.05, 1.0], [-0.33, 0.95]];
  const g = G();
  for (const sx of [-1, 1]) {
    const s = extrude(side, 0.03, m, 0.002);
    s.rotation.y = -Math.PI / 2;
    s.position.x = sx * 0.33;
    g.add(s);
  }
  g.add(B(0.64, 0.95, 0.6, m, 0, 0, -0.03), B(0.64, 0.05, 0.4, mat('#222'), 0, 0.98, 0.1));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), mat('#ffffff', { map: screenTex('#0a2a1a'), emissive: '#113322', rough: 0.2 }));
  scr.position.set(0, 1.28, -0.05);
  scr.rotation.x = -0.45;
  const marq = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.18), mat('#ffffff', { map: signTex(p.title || rng.pick(['GALAXY RAID', 'KRAKEN', 'TURBO PUP', 'NEON 9']), { bg: '#111', fg: rng.pick(['#ffcc33', '#ff4d6d', '#5ad1ff']), font: 'Impact, "Arial Black", sans-serif', w: 256, h: 80, size: 48 }), emissive: '#332200', rough: 0.4 }));
  marq.position.set(0, 1.7, 0.08);
  marq.rotation.x = 0.25;
  g.add(scr, marq, S(0.025, mat('#d33'), -0.1, 1.04, 0.15), S(0.02, mat('#33d'), 0.08, 1.02, 0.12), S(0.02, mat('#dd3'), 0.14, 1.02, 0.12));
  return g;
};

PROPS.pinball = (p, rng) => {
  const c = p.c || rng.pick(['#8a2be2', '#c0392b', '#1e5aa8']);
  const m = mat(c, { rough: 0.45 });
  const g = G();
  const table = B(0.65, 0.2, 1.3, m, 0, 0.8, 0);
  table.rotation.x = -0.07;
  g.add(table, B(0.66, 0.7, 0.12, m, 0, 1.0, -0.62));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(0.05, 0.85, 0.05, chrome, sx * 0.28, 0, sz * 0.58));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.45), mat('#ffffff', { map: artTex(rng.int(1, 999), 'abstract'), emissive: '#221100', rough: 0.3 }));
  glass.position.set(0, 1.4, -0.555);
  g.add(glass);
  return g;
};

PROPS.jukebox = () => {
  const wm = mat('#ffffff', { map: wood('#6b3a1e', { planks: 2, key: 'jb' }), rough: 0.35 });
  const g = G(B(0.85, 1.1, 0.6, wm));
  const arch = at(Cc(0.425, 0.425, 0.6, wm, 0, 0, 0, 24), 0, 1.1, 0, Math.PI / 2, 0, 0);
  const glow = at(T(0.36, 0.035, mat('#ffb347', { emissive: '#ff8c1a', ei: 1.5, rough: 0.3 }), 0, 0, 0, Math.PI, 8, 24), 0, 1.1, 0.31);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), mat('#ffffff', { map: grilleTex(), rough: 0.6 }));
  grille.position.set(0, 0.35, 0.301);
  g.add(arch, glow, grille, B(0.6, 0.2, 0.02, chrome, 0, 0.8, 0.3));
  return g;
};

PROPS.drumkit = (p, rng) => {
  const c = p.c || rng.pick(['#b3261e', '#1f2a44', '#e7e2d3', '#2b2b2b']);
  const shell = mat(c, { rough: 0.25, metal: 0.2 });
  const head = mat('#f1ede3', { rough: 0.7 });
  const bass = at(G(Cc(0.28, 0.28, 0.4, shell, 0, 0, 0, 20), Cc(0.281, 0.281, 0.002, head, 0, 0.2, 0, 20)), 0, 0.28, 0, Math.PI / 2, 0, 0);
  const g = G(bass);
  const drum = (x, y, z, r, h) => G(C(r, r, h, shell, x, y, z, 18), C(r + 0.001, r + 0.001, 0.003, head, x, y + h, z, 18), rod([x, 0, z], [x, y, z], 0.01, chrome));
  g.add(drum(-0.45, 0.5, 0.15, 0.17, 0.15), drum(0.45, 0.45, 0.15, 0.2, 0.2), drum(-0.15, 0.68, 0, 0.12, 0.12), drum(0.15, 0.68, 0, 0.13, 0.13));
  const cym = (x, z, y) => G(rod([x, 0, z], [x, y, z], 0.008, chrome), at(Cc(0.22, 0.005, 0.02, brass, 0, 0, 0, 20), x, y, z));
  g.add(cym(-0.7, -0.15, 1.05), cym(0.7, -0.1, 1.15));
  return g;
};

PROPS.xmastree = (p, rng) => {
  const green = mat('#2e5b3a', { rough: 0.9, flat: true });
  const g = G(Cc(0.2, 0.25, 0.06, mat('#8a1f1f'), 0, 0.03, 0), rod([0, 0, 0], [0, 0.4, 0], 0.03, mat('#4a3020')));
  for (let i = 0; i < 4; i++) g.add(C(0.06, 0.55 - i * 0.12, 0.5, green, 0, 0.3 + i * 0.33, 0, 9));
  for (let i = 0; i < 18; i++) {
    const a = rng.range(0, 6.28), y = rng.range(0.4, 1.4), r = (0.5 - (y - 0.3) * 0.32);
    g.add(S(0.03, mat(rng.pick(['#d33', '#ec3', '#36c', '#eee']), { rough: 0.2, metal: 0.5 }), Math.cos(a) * r, y, Math.sin(a) * r, 8, 6));
  }
  g.add(S(0.05, mat('#f5d142', { emissive: '#aa8800' }), 0, 1.62, 0, 6, 4));
  return g;
};

PROPS.rug = (p, rng) => {
  const c = p.c || rng.pick(['#8a2f2a', '#2f4a7a', '#b08a4a', '#5a3a5a']);
  const r = at(Cc(0.14, 0.14, 1.8, mat('#ffffff', { map: fabric(c, { pattern: rng.pick(['stripe', 'plaid', 'floral']) }), rough: 0.95 }), 0, 0, 0, 14), 0, 0.14, 0, 0, 0, Math.PI / 2);
  return G(r);
};

PROPS.painting = (p, rng) => {
  const w = p.w || 0.8, h = p.h || 0.6;
  const gold = p.fancy;
  const fr = mat(gold ? '#c9a043' : rng.pick(['#3a2418', '#d8d0c0', '#1d1d1d', '#8a5a34']), { rough: gold ? 0.35 : 0.6, metal: gold ? 0.8 : 0 });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), mat('#ffffff', { map: artTex(p.seed || rng.int(1, 9999), p.art || 'landscape'), rough: 0.8 }));
  art.position.set(0, h / 2, 0.021);
  const g = G(art, B(w, 0.05, 0.04, fr, 0, 0, 0), B(w, 0.05, 0.04, fr, 0, h - 0.05, 0), B(0.05, h, 0.04, fr, -w / 2 + 0.025, 0, 0), B(0.05, h, 0.04, fr, w / 2 - 0.025, 0, 0), B(w - 0.05, h - 0.05, 0.01, mat('#3a2a1a'), 0, 0.025, -0.012));
  const lean = G(g);
  g.rotation.x = p.flat ? 0 : -0.18;
  g.position.z = p.flat ? 0 : 0.1;
  return lean;
};

PROPS.neon = (p, rng) => {
  const word = p.word || rng.pick(['OPEN', 'BAR', 'MOTEL', 'EAT', 'DINER', 'TAVERN']);
  const col = p.c || rng.pick(['#ff3b6b', '#3bd1ff', '#ffdc3b', '#7dff6b']);
  const tex = signTex(word, { bg: '#0d0d0f', fg: col, font: '"Permanent Marker", cursive', w: 512, h: 192, size: 120, key: 'neon' });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), mat('#ffffff', { map: tex, emissive: '#ffffff', emap: tex, ei: 1.3, rough: 0.5 }));
  face.position.set(0, 0.28, 0.026);
  const g = G(B(1.16, 0.48, 0.05, mat('#111', { rough: 0.5 }), 0, 0.04, 0), face);
  g.rotation.x = -0.15;
  return G(g);
};

PROPS.guitarcase = (p, rng) => {
  const sh = new THREE.Shape();
  sh.absarc(0, 0.25, 0.21, Math.PI * 0.6, Math.PI * 2.4, false);
  sh.absarc(0, 0.58, 0.16, Math.PI * 1.7, Math.PI * 1.3 + Math.PI * 2, false);
  sh.lineTo(0.06, 1.05);
  sh.lineTo(-0.06, 1.05);
  const c = rng.pick(['#1a1a1a', '#3a2a1a', '#5a1f1f']);
  const m = new THREE.Mesh(own(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 14 })), mat(c, { rough: 0.7 }));
  m.castShadow = m.receiveShadow = true;
  m.position.set(0, 0.04, -0.06);
  const g = G(m);
  g.rotation.x = -0.2;
  g.position.z = 0.1;
  return G(g);
};

PROPS.amp = (p, rng) => {
  const g = G(B(0.55, 0.5, 0.28, mat(rng.pick(['#1a1a1a', '#e6dcc4', '#2d2d2d']), { rough: 0.7 })));
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.32), mat('#ffffff', { map: grilleTex(), rough: 0.9 }));
  grille.position.set(0, 0.2, 0.141);
  g.add(grille, B(0.5, 0.08, 0.01, mat('#c9c2b0', { rough: 0.4 }), 0, 0.4, 0.14));
  for (let i = 0; i < 5; i++) g.add(at(Cc(0.012, 0.012, 0.02, chrome), -0.16 + i * 0.08, 0.44, 0.15, Math.PI / 2, 0, 0));
  g.add(B(0.18, 0.025, 0.03, blackPlastic, 0, 0.5, 0));
  return g;
};

PROPS.golfbag = (p, rng) => {
  const c = p.c || rng.pick(['#1f3a5a', '#7a1f1f', '#e6e3da', '#2b2b2b']);
  const bag = C(0.13, 0.12, 0.9, mat(c, { rough: 0.6 }), 0, 0, 0, 14);
  const g = G(bag, C(0.135, 0.135, 0.08, mat('#111'), 0, 0.85, 0, 14));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07;
    g.add(rod([x, 0.85, z], [x * 1.2, 1.18, z * 1.2], 0.006, chrome), B(0.06, 0.04, 0.025, i % 2 ? chrome : mat('#2b2b2b', { rough: 0.3 }), x * 1.2, 1.18, z * 1.2));
  }
  g.rotation.z = 0.15;
  return G(g);
};

PROPS.skis = (p, rng) => {
  const c = p.c || rng.pick(['#e63946', '#2a9d8f', '#f4a261', '#264653']);
  const m = mat(c, { rough: 0.35 });
  const g = G(B(0.08, 1.7, 0.02, m, -0.05, 0, 0), B(0.08, 1.7, 0.02, m, 0.05, 0, 0.025), rod([0.2, 0, 0.05], [0.22, 1.2, 0.0], 0.01, chrome), rod([0.26, 0, 0.05], [0.25, 1.2, 0.0], 0.01, chrome));
  g.rotation.x = -0.1;
  return G(g);
};

PROPS.weights = () => {
  const iron = mat('#2a2a2a', { rough: 0.6, metal: 0.4 });
  const g = G(B(1.2, 0.08, 0.35, mat('#3a3a3a', { rough: 0.6 }), 0, 0, 0));
  const bar = rod([-0.8, 0.35, 0], [0.8, 0.35, 0], 0.014, chrome);
  g.add(bar);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) g.add(at(Cc(0.22 - i * 0.05, 0.22 - i * 0.05, 0.04, iron, 0, 0, 0, 20), sx * (0.55 + i * 0.05), 0.35, 0, 0, 0, Math.PI / 2));
  g.add(rod([-0.4, 0.08, 0], [-0.4, 0.35, 0], 0.02, metalDark), rod([0.4, 0.08, 0], [0.4, 0.35, 0], 0.02, metalDark));
  return g;
};

PROPS.generator = () => {
  const y = mat('#e3b419', { rough: 0.4 });
  const g = G(B(0.6, 0.4, 0.42, y, 0, 0.06, 0), C(0.13, 0.13, 0.2, mat('#3a3a3a', { rough: 0.5 }), 0.12, 0.46, 0));
  for (const sx of [-1, 1]) {
    g.add(rod([sx * 0.32, 0.02, -0.22], [sx * 0.32, 0.6, -0.22], 0.015, metalDark), rod([sx * 0.32, 0.02, 0.22], [sx * 0.32, 0.6, 0.22], 0.015, metalDark), rod([sx * 0.32, 0.6, -0.22], [sx * 0.32, 0.6, 0.22], 0.015, metalDark));
  }
  return g;
};

PROPS.slot = () => {
  const red = mat('#a1121d', { rough: 0.3, metal: 0.3 });
  const g = G(B(0.5, 0.9, 0.45, red), B(0.52, 0.45, 0.4, chrome, 0, 0.9, -0.02), B(0.4, 0.2, 0.01, mat('#111'), 0, 1.02, 0.18));
  for (let i = 0; i < 3; i++) g.add(B(0.1, 0.16, 0.01, mat('#f5f0e1'), -0.13 + i * 0.13, 1.04, 0.19));
  g.add(rod([0.27, 0.95, 0], [0.32, 1.35, 0], 0.012, chrome), S(0.04, mat('#d01'), 0.32, 1.37, 0));
  return g;
};

PROPS.barberchair = () => {
  const red = mat('#8e1b1b', { rough: 0.35 });
  const g = G(Cc(0.25, 0.28, 0.05, chrome, 0, 0.025, 0), C(0.06, 0.06, 0.35, chrome, 0, 0, 0), RB(0.55, 0.15, 0.5, 0.05, red));
  g.children[2].position.y = 0.38;
  const back = at(RB(0.55, 0.65, 0.12, 0.08, red), 0, 0.5, -0.22, -0.15, 0, 0);
  g.add(back, B(0.08, 0.05, 0.45, chrome, -0.32, 0.62, 0), B(0.08, 0.05, 0.45, chrome, 0.32, 0.62, 0), B(0.4, 0.04, 0.12, chrome, 0, 0.18, 0.35));
  return g;
};

PROPS.armor = () => {
  const steel = mat('#c4c8cc', { rough: 0.25, metal: 0.95 });
  const g = G(Cc(0.25, 0.27, 0.05, mat('#3a2418'), 0, 0.025, 0));
  g.add(C(0.06, 0.07, 0.8, steel, -0.09, 0.05, 0), C(0.06, 0.07, 0.8, steel, 0.09, 0.05, 0));
  const torso = lathe([[0, 0], [0.18, 0], [0.2, 0.15], [0.22, 0.45], [0.17, 0.55], [0, 0.56]], steel, 18);
  torso.position.y = 0.85;
  torso.scale.z = 0.75;
  const helm = S(0.13, steel, 0, 1.53, 0);
  helm.scale.set(1, 1.2, 1);
  g.add(torso, helm, B(0.14, 0.015, 0.02, mat('#111'), 0, 1.53, 0.115), Cap(0.05, 0.4, steel, -0.27, 1.12, 0), Cap(0.05, 0.4, steel, 0.27, 1.12, 0), S(0.08, steel, -0.25, 1.38, 0), S(0.08, steel, 0.25, 1.38, 0));
  g.add(rod([0.33, 0.05, 0.12], [0.33, 2.0, 0.12], 0.012, mat('#5a3a20')), at(Cc(0.001, 0.04, 0.22, steel, 0, 0, 0, 4), 0.33, 2.08, 0.12));
  return g;
};

PROPS.gumball = () => {
  const g = G(Cc(0.14, 0.16, 0.04, mat('#b3261e', { rough: 0.3 }), 0, 0.02, 0), rod([0, 0.04, 0], [0, 0.75, 0], 0.03, mat('#b3261e', { rough: 0.3 })), B(0.22, 0.2, 0.2, mat('#b3261e', { rough: 0.3 }), 0, 0.75, 0));
  const globe = S(0.17, mat('#dfe8ee', { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.35 }), 0, 1.12, 0, 20, 16);
  globe.castShadow = false;
  g.add(globe);
  const r = new RNG(3);
  for (let i = 0; i < 30; i++) {
    const a = r.range(0, 6.28), rr = r.range(0, 0.13), y = r.range(0.97, 1.2);
    g.add(S(0.025, mat(r.pick(['#e63946', '#f1c40f', '#2ecc71', '#3498db', '#fff', '#9b59b6']), { rough: 0.3 }), Math.cos(a) * rr, y, Math.sin(a) * rr, 8, 6));
  }
  g.add(S(0.06, mat('#b3261e', { rough: 0.3 }), 0, 1.3, 0));
  return g;
};

PROPS.vending = () => {
  const c = mat('#c2272d', { rough: 0.35 });
  const g = G(B(0.85, 1.8, 0.75, c));
  const glass = B(0.55, 1.2, 0.01, mat('#25303a', { rough: 0.1, metal: 0.3 }), -0.1, 0.45, 0.38);
  g.add(glass);
  const r = new RNG(5);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.add(B(0.09, 0.14, 0.02, mat(r.pick(['#e63946', '#ffb703', '#219ebc', '#fb8500', '#8ecae6'])), -0.3 + j * 0.13, 0.55 + i * 0.22, 0.37));
  g.add(B(0.16, 0.5, 0.01, mat('#ddd', { rough: 0.3 }), 0.3, 0.9, 0.38));
  return g;
};

PROPS.dollhouse = () => {
  const wall = mat('#f2d7c9', { rough: 0.8 });
  const roof = mat('#7a3b2e', { rough: 0.8 });
  const g = G(B(0.8, 0.7, 0.4, wall), B(0.82, 0.03, 0.42, mat('#fff'), 0, 0.35, 0));
  const r = extrude([[-0.45, 0], [0.45, 0], [0, 0.35]], 0.44, roof, 0.005);
  r.position.y = 0.7;
  g.add(r);
  for (let i = 0; i < 4; i++) g.add(B(0.12, 0.14, 0.01, mat('#a8d0e6', { rough: 0.2 }), -0.25 + (i % 2) * 0.5, 0.12 + Math.floor(i / 2) * 0.35, 0.2));
  return g;
};

PROPS.rockinghorse = () => {
  const wm = mat('#e8dcc4', { rough: 0.5 });
  const g = G();
  const body = S(0.2, wm, 0, 0.55, 0);
  body.scale.set(1.8, 0.9, 0.8);
  const head = at(B(0.12, 0.28, 0.12, wm), 0.3, 0.6, 0, 0, 0, -0.5);
  const snout = B(0.18, 0.1, 0.1, wm, 0.43, 0.78, 0);
  g.add(body, head, snout, B(0.04, 0.2, 0.08, mat('#6b3a1e'), 0.26, 0.75, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rod([sx * 0.2, 0.15, sz * 0.1], [sx * 0.15, 0.5, sz * 0.06], 0.025, wm));
  for (const sz of [-1, 1]) g.add(at(T(0.9, 0.02, mat('#b3261e'), 0, 0, 0, 0.75, 6, 16), 0, 1.04, sz * 0.12, 0, 0, -Math.PI / 2 - 0.375));
  return g;
};

PROPS.boxfan = () => {
  const g = G(B(0.5, 0.5, 0.12, mat('#dcd6c8', { rough: 0.5 })));
  const gr = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24), mat('#ffffff', { map: grilleTex(), rough: 0.6 }));
  gr.position.set(0, 0.25, 0.061);
  g.add(gr, B(0.16, 0.03, 0.03, blackPlastic, 0, 0.5, 0));
  return g;
};

PROPS.grill = () => {
  const black = mat('#1d1d1d', { rough: 0.45, metal: 0.4 });
  const bowl = S(0.28, black, 0, 0.72, 0, 18, 10);
  bowl.scale.y = 0.9;
  const g = G(bowl, B(0.12, 0.03, 0.03, chrome, 0, 0.97, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(rod([Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.012, chrome));
  }
  return g;
};

PROPS.tires = () => {
  const g = G();
  for (let i = 0; i < 4; i++) g.add(at(T(0.26, 0.1, rubber, 0, 0, 0, Math.PI * 2, 10, 24), (i % 2) * 0.03, 0.1 + i * 0.2, 0, Math.PI / 2, 0, 0));
  return g;
};

PROPS.wheelbarrow = () => {
  const green = mat('#2f6b3a', { rough: 0.45, metal: 0.3 });
  const tray = C(0.42, 0.25, 0.3, green, 0, 0.35, 0, 4);
  tray.rotation.y = Math.PI / 4;
  tray.scale.set(1.3, 1, 0.9);
  const g = G(tray, at(T(0.17, 0.05, rubber), 0.55, 0.18, 0, 0, Math.PI / 2, 0));
  for (const sz of [-1, 1]) g.add(rod([0.55, 0.18, 0], [-0.8, 0.55, sz * 0.25], 0.018, metalDark), rod([-0.3, 0.38, sz * 0.2], [-0.35, 0, sz * 0.22], 0.016, metalDark));
  return g;
};

PROPS.exbike = () => {
  const g = G(B(0.5, 0.06, 0.12, blackPlastic), B(0.5, 0.06, 0.12, blackPlastic, 0, 0, 0));
  g.children[0].position.x = -0.35;
  g.children[1].position.x = 0.35;
  g.children[0].rotation.y = g.children[1].rotation.y = Math.PI / 2;
  const frame = mat('#d0d3d6', { rough: 0.4, metal: 0.5 });
  g.add(rod([-0.35, 0.05, 0], [-0.1, 0.8, 0], 0.03, frame), rod([0.35, 0.05, 0], [0.25, 1.0, 0], 0.03, frame), rod([-0.1, 0.8, 0], [0.25, 0.4, 0], 0.03, frame));
  g.add(at(Cc(0.2, 0.2, 0.06, mat('#2a2a2a', { rough: 0.4 }), 0, 0, 0, 20), 0.2, 0.42, 0, Math.PI / 2, 0, 0), at(RB(0.2, 0.06, 0.12, 0.03, blackPlastic), -0.1, 0.82, 0), rod([0.25, 1.0, -0.2], [0.25, 1.0, 0.2], 0.015, blackPlastic));
  return g;
};

PROPS.punchbag = () => {
  const g = G(Cc(0.25, 0.3, 0.06, blackPlastic, 0, 0.03, 0), C(0.16, 0.16, 1.0, mat('#7a1f1f', { rough: 0.6 }), 0, 0.06, 0, 16), Cc(0.16, 0.16, 0.01, mat('#111'), 0, 1.06, 0));
  return g;
};

PROPS.shelfunit = (p) => {
  const fin = p.finish || 'steel';
  const post = fin === 'oak' ? mat('#ffffff', { map: wood('#8a5a30', { planks: 2, key: 'oakpost' }), rough: 0.6 }) : fin === 'brass' ? mat('#c9a043', { rough: 0.28, metal: 1 }) : mat('#8b9096', { rough: 0.45, metal: 0.6 });
  const board = fin === 'oak' ? mat('#ffffff', { map: wood('#a87444', { planks: 3, vertical: false, key: 'oakboard' }), rough: 0.55 }) : fin === 'brass' ? mat('#d6ecf2', { rough: 0.04, metal: 0.1, transparent: true, opacity: 0.38 }) : mat('#b8bcc0', { rough: 0.5, metal: 0.4 });
  const w = p.w || 1.2, h = p.h || 1.8, d = p.d || 0.45;
  const g = G();
  const pw = fin === 'oak' ? 0.05 : 0.035;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(B(pw, h, pw, post, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02)));
  const levels = p.levels || 4;
  for (let i = 0; i < levels; i++) {
    const y = 0.1 + (i * (h - 0.15)) / (levels - 1);
    g.add(B(w, fin === 'oak' ? 0.03 : 0.025, d, board, 0, y, 0));
    if (fin === 'brass') g.add(B(w, 0.012, 0.014, post, 0, y + 0.025, d / 2 - 0.01));
  }
  return g;
};

// ---- mascots for your unit
PROPS.fern = () => {
  const pot = lathe([[0, 0], [0.14, 0], [0.17, 0.26], [0.19, 0.28], [0.19, 0.31], [0, 0.31]], mat('#b0603a', { rough: 0.85 }));
  const g = G(pot, C(0.17, 0.17, 0.02, mat('#3a2a1a', { rough: 1 }), 0, 0.29, 0, 14));
  const leaf = mat('#4f7a32', { rough: 0.8, side: THREE.DoubleSide, flat: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const fr = extrude([[0, 0], [0.05, 0.25], [0, 0.55], [-0.05, 0.25]], 0.004, leaf, 0);
    fr.position.set(0, 0.3, 0);
    fr.rotation.set(0.5 + (i % 3) * 0.25, a, 0, 'YXZ');
    g.add(fr);
  }
  return g;
};
PROPS.flamingo = () => {
  const pink = mat('#f26fa0', { rough: 0.35 });
  const body = S(0.12, pink, 0, 0.62, 0, 14, 10);
  body.scale.set(1.5, 0.85, 0.8);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.14, 0.66, 0), new THREE.Vector3(0.22, 0.8, 0), new THREE.Vector3(0.12, 0.92, 0), new THREE.Vector3(0.2, 1.02, 0)]), 16, 0.025, 6), pink);
  own(neck.geometry);
  const head = S(0.045, pink, 0.21, 1.03, 0, 10, 8);
  const beak = at(C(0.0, 0.025, 0.08, mat('#1b1b1b'), 0, 0, 0, 8), 0.27, 1.01, 0, 0, 0, -2.0);
  const legM = mat('#1b1b1b', { rough: 0.5, metal: 0.4 });
  return G(body, neck, head, beak, rod([0.0, 0.0, 0.03], [0.0, 0.56, 0.03], 0.006, legM), rod([0.02, 0.0, -0.03], [0.0, 0.56, -0.03], 0.006, legM));
};
PROPS.gnome = () => {
  const red = mat('#c0392b', { rough: 0.5 }), blue = mat('#2350a0', { rough: 0.5 }), skin = mat('#f1c9a5', { rough: 0.6 }), white = mat('#f4f1ea', { rough: 0.7 });
  const g = G(C(0.11, 0.13, 0.2, blue, 0, 0, 0, 14), C(0.09, 0.11, 0.06, mat('#3a2a1a'), 0, 0.2, 0, 14), S(0.075, skin, 0, 0.32, 0.01, 12, 10));
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12), white);
  own(beard.geometry);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.26, 0.04);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 14), red);
  own(hat.geometry);
  hat.position.set(0, 0.47, 0);
  hat.rotation.z = 0.15;
  g.add(beard, hat, S(0.02, mat('#e8a080'), 0, 0.32, 0.08, 8, 6));
  return g;
};

PROPS.pennant = (p, rng) => {
  const c = p.c || rng.pick(['#1f3a7a', '#8a1f1f', '#1f5a2f', '#d4a017']);
  const sh = extrude([[0, 0], [0.7, 0.12], [0, 0.24]], 0.006, mat(c, { rough: 0.8 }), 0);
  sh.position.y = 1.3;
  return G(sh);
};
