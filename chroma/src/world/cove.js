// A hidden way out of Prism Plaza. Nothing in the game points here.
// Collision (added to the plaza level), the decor along the way, and the props
// that the island story shares: the keeper's old boat and Bix the hermit crab.
import * as THREE from 'three';
import { WATER_Y, rockPile } from './seaside.js';
import { rng } from '../util.js';

export const COVE = {
  // the corridor inside the south strip of the plaza's south-west block
  corridor: { x0: -48, x1: -28.35, z0: 48.12, z1: 49.28, h: 3.0 },
  wall: new THREE.Vector3(-28, 0, 48.7),       // the section of wall you can walk through
  door: new THREE.Vector3(-48.5, 0, 48.7),     // where the corridor leaves the plaza
  dock: new THREE.Vector3(-57, -2.4, 62.7),    // stand here to board
  boat: new THREE.Vector3(-57, WATER_Y, 67.6), // bow points out of the cave (+z)
  arrive: new THREE.Vector3(-57, -2.4, 61.6),  // where the boat drops you off
  area: { minX: -66, maxX: -27.9, minZ: 47.2, maxZ: 66 }, // everything past the wall
};
const STONE = { mat: 'concreteDark', color: 0x8c8378 };
const LINING = { mat: 'concreteDark', color: 0x9a92a0 };
const WOOD = { mat: 'wood', color: 0x9a7a5a };
const WALL = { render: false, paintable: false };

// B = (min, max, opts) => level.box(...); called by buildPlaza before level.build()
export function addSecretPassage(B, level) {
  const C = COVE.corridor;
  // the "wall": a canvas painted to look exactly like the block (no collision, ink flies through)
  B([C.x1, 0, 48], [-28, 3.2, 50], { mat: 'facade2', color: 0xfff1c4, collide: false, paintable: false });
  // corridor lining: floor, walls, ceiling
  B([C.x0 - 1, 0, C.z0], [C.x1, 0.04, C.z1], LINING);
  B([C.x0 + 0.4, 0, 48], [C.x1, C.h, C.z0], LINING);
  B([C.x0 + 0.4, 0, C.z1], [C.x1, C.h, 49.4], LINING);
  B([C.x0 - 1, C.h, 48], [C.x1, 3.2, 49.4], { ...LINING, bottom: true });
  // out through the old door: a doorstep, then rough steps down the crevice
  B([-51.5, -2, 47.6], [-49, 0.04, 49.8], STONE);
  level.ramp([-56.5, -1.2, 47.6], [-51.5, 0.04, 49.8], '+x', STONE);
  B([-56.5, -3.5, 47.6], [-51.5, -1.2, 49.8], { ...STONE, skip: ['top'] });
  B([-59, -3.5, 47.6], [-56.5, -1.2, 52.2], STONE);
  level.ramp([-59, -2.4, 52.2], [-56.5, -1.2, 58.4], '-z', STONE);
  B([-59, -3.5, 52.2], [-56.5, -2.4, 58.4], { ...STONE, skip: ['top'] });
  // the dock inside the cave
  B([-64, -2.75, 58.4], [-51, -2.4, 63.6], WOOD);
  // invisible walls: the crevice sides, the dock edges (rope + bollards), and a lid
  B([-59.4, -3.5, 47.2], [-49, 4.5, 47.6], WALL);
  B([-56.5, -3.5, 49.8], [-49, 4.5, 50.2], WALL);
  B([-59.4, -3.5, 47.2], [-59, 4.5, 58.4], WALL);
  B([-56.5, -3.5, 50.2], [-56.1, 4.5, 58.4], WALL);
  B([-64.4, -3.5, 58], [-64, 4.5, 64], WALL);
  B([-51, -3.5, 58], [-50.6, 4.5, 64], WALL);
  B([-64.4, -3.5, 58], [-59, 4.5, 58.4], WALL);
  B([-56.5, -3.5, 58], [-50.6, 4.5, 58.4], WALL);
  B([-64.4, -2.4, 63.6], [-50.6, -0.6, 64.0], WALL);
  B([-64.4, 4.5, 47.2], [-48, 5, 64], WALL);
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const std = (c, r = 0.8, m = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
const put = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };

// the dumpster that hides the corner (collision box + model), out on the waterfront strip
export function addDumpster(B) {
  B([-26.0, 0, 48.0], [-23.8, 1.45, 49.0], { render: false, paintable: false });
  B([-27.95, 1.1, 46.85], [-26.85, 1.8, 47.95], { render: false, paintable: false }); // the crate on the low wall
}

// decor along the way (plaza side). Returns { group, update(t), setBoat(present) }
export function buildCoveDecor(parent) {
  const g = new THREE.Group();
  g.name = 'cove';
  parent.add(g);
  const R = rng(91);
  const updaters = [];
  // ---- the dumpster (rusty green, lid propped on a brick)
  {
    const d = new THREE.Group(); d.position.set(-24.9, 0, 48.5); g.add(d);
    const green = std(0x3f6b4a, 0.7, 0.3), dark = std(0x23302a, 0.7, 0.3);
    put(d, new THREE.BoxGeometry(2.2, 1.3, 1.0), green, 0, 0.75, 0).castShadow = true;
    put(d, new THREE.BoxGeometry(2.3, 0.08, 1.1), dark, 0, 1.44, -0.05, -0.18);
    for (const x of [-0.85, 0.85]) put(d, new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), dark, x, 0.095, 0.35, Math.PI / 2);
    put(d, new THREE.BoxGeometry(2.24, 0.12, 1.04), dark, 0, 1.1, 0);
    put(d, new THREE.BoxGeometry(0.5, 0.4, 0.04), std(0xd8c070, 0.6), 0.4, 0.8, 0.52);
    // trash bags + a crate up on the low wall in the corner make it look like nobody comes here
    put(g, new THREE.SphereGeometry(0.45, 10, 8), std(0x22252e, 0.4), -22.9, 0.35, 48.6).scale.set(1, 0.75, 1);
    put(g, new THREE.SphereGeometry(0.38, 10, 8), std(0x2a2d38, 0.4), -22.5, 0.3, 49.2).scale.set(1, 0.8, 1);
    put(g, new THREE.BoxGeometry(0.8, 0.7, 0.8), std(0x9a7a5a, 0.85), -27.4, 1.45, 47.4, 0, 0.4);
  }
  // ---- the back of the canvas (seen from the passage): rope, frame, paint bleeding through
  {
    const tex = canvasTex(256, 512, (x, w, h) => {
      x.fillStyle = '#d8ccb0'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(150,130,100,${0.05 + R() * 0.12})`; x.fillRect(0, R() * h, w, 1 + R() * 3); }
      for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(230,200,120,${0.1 + R() * 0.2})`; x.beginPath(); x.ellipse(R() * w, R() * h, 10 + R() * 40, 6 + R() * 20, R() * 3, 0, 7); x.fill(); }
      x.strokeStyle = '#7a6448'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
    });
    put(g, new THREE.PlaneGeometry(1.16, 3.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide }), -28.42, 1.5, 48.7, 0, Math.PI / 2);
    const rope = std(0xb89a6a, 0.9);
    for (const z of [48.15, 49.25]) put(g, new THREE.CylinderGeometry(0.025, 0.025, 3.0, 5), rope, -28.45, 1.5, z);
    put(g, new THREE.CylinderGeometry(0.04, 0.04, 1.12, 6), std(0x5a4632, 0.8), -28.45, 2.94, 48.7, Math.PI / 2);
  }
  // ---- the passage: a pipe, a bare bulb, old crates, a chalk drawing
  {
    const pipe = std(0x5a5660, 0.5, 0.6);
    put(g, new THREE.CylinderGeometry(0.09, 0.09, 19, 8), pipe, -38.2, 2.75, 48.3, 0, 0, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 19, 6), std(0x8a6a40, 0.5, 0.6), -38.2, 2.6, 49.15, 0, 0, Math.PI / 2);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 3 });
    const bulb = put(g, new THREE.SphereGeometry(0.11, 10, 8), bulbMat, -38, 2.7, 48.7);
    put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), std(0x111111), -38, 2.86, 48.7);
    const halo = put(g, new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }), -38, 2.7, 48.7);
    updaters.push((t) => { const on = Math.sin(t * 17) > -0.7 || Math.sin(t * 2.3) > 0.3; bulbMat.emissiveIntensity = on ? 3 : 0.4; halo.visible = on; void bulb; });
    // a second, steadier bulb near the far door
    put(g, new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe0b0, emissiveIntensity: 2.4 }), -46, 2.7, 48.7);
    put(g, new THREE.SphereGeometry(0.27, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending }), -46, 2.7, 48.7);
    put(g, new THREE.BoxGeometry(0.7, 0.6, 0.55), std(0x8a6a4a, 0.85), -44.5, 0.34, 48.5, 0, 0.2);
    put(g, new THREE.BoxGeometry(0.5, 0.45, 0.45), std(0x7a5a3a, 0.85), -44.4, 0.86, 48.5, 0, -0.3);
    // somebody drew a lighthouse and a little boat in chalk
    const chalk = canvasTex(256, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = 'rgba(240,240,230,0.85)'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(40, 110); x.lineTo(52, 30); x.lineTo(68, 30); x.lineTo(80, 110); x.stroke();
      x.beginPath(); x.moveTo(50, 30); x.lineTo(60, 14); x.lineTo(70, 30); x.stroke();
      for (const a of [-0.3, 0.3]) { x.beginPath(); x.moveTo(60, 22); x.lineTo(60 + Math.cos(a) * 60 * (a > 0 ? 1 : -1), 22 + Math.sin(a) * 30); x.stroke(); }
      x.beginPath(); x.moveTo(130, 96); x.quadraticCurveTo(170, 120, 210, 96); x.lineTo(130, 96); x.stroke();
      x.beginPath(); x.moveTo(170, 96); x.lineTo(170, 60); x.lineTo(196, 90); x.stroke();
      x.beginPath(); for (let i = 0; i < 6; i++) { x.moveTo(110 + i * 22, 116); x.quadraticCurveTo(121 + i * 22, 108, 132 + i * 22, 116); } x.stroke();
    });
    put(g, new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: chalk, transparent: true, depthWrite: false }), -41, 1.5, 49.27, 0, Math.PI);
    // the iron door at the far end, hanging open
    const door = put(g, new THREE.BoxGeometry(0.08, 2.6, 1.1), std(0x4a3a32, 0.6, 0.6), -48.9, 1.35, 47.75, 0, 1.3);
    door.castShadow = true;
    put(g, new THREE.BoxGeometry(0.2, 3.0, 0.2), std(0x3a3036, 0.6, 0.5), -48.4, 1.5, 48.05);
    put(g, new THREE.BoxGeometry(0.2, 3.0, 0.2), std(0x3a3036, 0.6, 0.5), -48.4, 1.5, 49.35);
  }
  // ---- the cave: piles, bollards, ropes, crates, nets, lanterns, glowing moss, light shafts
  const lanterns = [];
  {
    const pile = std(0x5a4632, 0.9);
    for (let x = -63.5; x <= -51.5; x += 3) for (const z of [58.7, 63.3]) put(g, new THREE.CylinderGeometry(0.17, 0.2, 2.2, 7), pile, x, -3.4, z);
    for (const x of [-62.5, -59.5, -54.5, -51.8]) {
      put(g, new THREE.CylinderGeometry(0.14, 0.17, 0.75, 8), std(0x2b2833, 0.5, 0.6), x, -2.0, 63.35);
      put(g, new THREE.SphereGeometry(0.16, 8, 6), std(0x2b2833, 0.5, 0.6), x, -1.62, 63.35);
    }
    const rope = std(0xc8a878, 0.9);
    for (const [a, b] of [[-62.5, -59.5], [-54.5, -51.8]]) {
      const L = b - a;
      const r = put(g, new THREE.CylinderGeometry(0.035, 0.035, L, 5), rope, (a + b) / 2, -1.85, 63.35, 0, 0, Math.PI / 2);
      void r;
    }
    put(g, new THREE.TorusGeometry(0.4, 0.08, 6, 14), rope, -63.2, -2.35, 60, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.3, 0.07, 6, 12), rope, -63.2, -2.25, 60, Math.PI / 2);
    for (const [x, z, s] of [[-52.2, 59.4, 0.9], [-52.2, 60.5, 0.7], [-53.1, 59.3, 0.6]]) put(g, new THREE.BoxGeometry(s, s, s), std(0x8a6a4a, 0.85), x, -2.4 + s / 2, z, 0, R());
    // fishing net draped over the crates
    const net = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(60,70,60,0.9)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } });
    put(g, new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshStandardMaterial({ map: net, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 }), -52.5, -1.55, 60, -1.1, 0.3);
    // lantern posts (dim until the boat is back)
    for (const [x, z] of [[-63.4, 59], [-51.6, 63]]) {
      put(g, new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), std(0x2b2833, 0.5, 0.6), x, -1.4, z);
      const m = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffb050, emissiveIntensity: 0.15 });
      const l = put(g, new THREE.BoxGeometry(0.3, 0.4, 0.3), m, x, -0.2, z);
      lanterns.push(l);
    }
    // glowing moss on the cave walls + light shafts through cracks in the roof
    const moss = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dffc8).multiplyScalar(1.4) });
    for (let i = 0; i < 26; i++) {
      const side = R() < 0.5 ? -1 : 1;
      const x = side < 0 ? -66.6 + R() * 0.8 : -49.6 - R() * 0.8, z = 58 + R() * 22, y = -2.6 + R() * 4.5;
      put(g, new THREE.SphereGeometry(0.08 + R() * 0.12, 6, 4), moss, x, y, z);
    }
    const shaft = new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const [x, z] of [[-60, 66], [-55, 74]]) put(g, new THREE.CylinderGeometry(0.6, 2.2, 9, 12, 1, true), shaft, x, 1.0, z, 0.1, 0, 0.12);
    // the empty mooring: a post with a frayed rope trailing into the water
    put(g, new THREE.CylinderGeometry(0.2, 0.24, 1.4, 8), std(0x4a3a2a, 0.9), -57, -1.7, 63.3);
    put(g, new THREE.CylinderGeometry(0.035, 0.03, 1.6, 5), rope, -57, -2.6, 64.0, 0.9);
    // a few sea-stack rocks at the cave mouth
    g.add(rockPile([[-66, WATER_Y, 90, 2.5, 4, 2.5], [-49, WATER_Y, 94, 2, 3, 2], [-58, WATER_Y - 0.5, 104, 2.6, 3.4, 2.2]], { seed: 77, moss: null }));
  }
  let boat = null;
  return {
    group: g,
    update(t, dt) {
      for (const u of updaters) u(t, dt);
      if (boat) { boat.position.y = COVE.boat.y + Math.sin(t * 1.2) * 0.07; boat.rotation.z = Math.sin(t * 0.9) * 0.025; boat.userData.update?.(t, dt); }
    },
    setBoat(present) {
      for (const l of lanterns) l.material.emissiveIntensity = present ? 2.6 : 0.15;
      if (present && !boat) {
        boat = buildOldBoat({ bix: true });
        boat.position.copy(COVE.boat);
        g.add(boat);
      }
      if (!present && boat) { g.remove(boat); boat = null; }
      return boat;
    },
    get boat() { return boat; },
  };
}

// ---------------------------------------------------------------------------
// The keeper's boat: a weathered wooden launch with a wheelhouse, a furled
// sail, a brass bow lantern and a compass rose painted on the deck.
export function buildOldBoat(o = {}) {
  const g = new THREE.Group();
  g.name = 'wayfinder';
  const L = 7.4, W = 2.7;
  const hullMat = std(0x6f8a8a, 0.8, 0.05), trim = std(0xe8dcc0, 0.7), wood = std(0x9a7656, 0.85), dark = std(0x2b2833, 0.6, 0.4);
  // hull: the deck outline (square stern, rounded pointed bow) extruded down to a tapered keel
  const outline = new THREE.Shape();
  outline.moveTo(-W / 2, -L / 2); outline.lineTo(W / 2, -L / 2); outline.lineTo(W / 2, L * 0.14);
  outline.quadraticCurveTo(W / 2, L * 0.4, 0, L / 2); outline.quadraticCurveTo(-W / 2, L * 0.4, -W / 2, L * 0.14); outline.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(outline, { depth: 1.15, bevelEnabled: false, curveSegments: 8 });
  hullGeo.rotateX(Math.PI / 2); // outline y -> forward (+z), extrusion -> down
  const HP = hullGeo.attributes.position;
  for (let i = 0; i < HP.count; i++) { const k = 1 + (HP.getY(i) / 1.15) * 0.5; HP.setX(i, HP.getX(i) * k); }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.set(0, 0.58, -0.3); hull.castShadow = true; g.add(hull);
  put(g, new THREE.BoxGeometry(W * 0.86, 0.05, L * 0.62), wood, 0, 0.6, -0.9);
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.1, 0.22, L * 0.66), trim, sx * (W / 2 - 0.05), 0.69, -0.95);
  // painted compass rose on the deck
  const rose = canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.translate(w / 2, h / 2);
    x.strokeStyle = '#e8dcc0'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 100, 0, 7); x.stroke();
    for (let i = 0; i < 8; i++) {
      x.save(); x.rotate((i * Math.PI) / 4);
      x.fillStyle = i % 2 ? '#c9a640' : '#e8dcc0';
      x.beginPath(); x.moveTo(0, -(i % 2 ? 70 : 110)); x.lineTo(14, 0); x.lineTo(-14, 0); x.fill();
      x.restore();
    }
  });
  put(g, new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshStandardMaterial({ map: rose, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.64, 0.6, -Math.PI / 2);
  // wheelhouse
  put(g, new THREE.BoxGeometry(1.9, 1.5, 1.8), std(0xe0d4bc, 0.75), 0, 1.33, -1.7).castShadow = true;
  put(g, new THREE.BoxGeometry(2.1, 0.12, 2.1), std(0x8a3a32, 0.6), 0, 2.13, -1.7);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc8d8, emissive: 0xffc070, emissiveIntensity: 0.6, roughness: 0.1 });
  for (const s of [-1, 1]) put(g, new THREE.CircleGeometry(0.22, 14), glass, s * 0.96, 1.45, -1.7, 0, s * Math.PI / 2);
  put(g, new THREE.PlaneGeometry(1.4, 0.6), glass, 0, 1.6, -0.79);
  put(g, new THREE.TorusGeometry(0.28, 0.04, 6, 12), wood, 0, 1.25, -0.72);
  // stern bench, life ring, nets
  put(g, new THREE.BoxGeometry(2.0, 0.4, 0.5), wood, 0, 0.8, -3.6);
  const ring = put(g, new THREE.TorusGeometry(0.34, 0.09, 8, 16), std(0xff5a3c, 0.6), 1.0, 1.4, -2.6, 0, Math.PI / 2);
  void ring;
  // mast + furled sail
  put(g, new THREE.CylinderGeometry(0.07, 0.09, 4.6, 8), wood, 0, 2.8, 0.6);
  put(g, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), wood, 0, 1.6, 1.6, Math.PI / 2 - 0.15);
  put(g, new THREE.CylinderGeometry(0.16, 0.16, 2.2, 8), std(0xd8ccb0, 0.9), 0, 1.75, 1.5, Math.PI / 2 - 0.15);
  // the brass bow lantern
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffb050, emissiveIntensity: 2.8 });
  put(g, new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5), std(0xc9a640, 0.3, 0.8), 0, 1.1, 3.1);
  const lamp = put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.32, 8), lampMat, 0, 1.75, 3.1);
  put(g, new THREE.ConeGeometry(0.22, 0.16, 8), std(0xc9a640, 0.3, 0.8), 0, 2.0, 3.1);
  const halo = put(g, new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.75, 3.1);
  // the name on the stern
  const name = canvasTex(512, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.font = '64px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e8dcc0'; x.fillText('WAYFINDER', w / 2, h / 2 + 4); });
  put(g, new THREE.PlaneGeometry(1.8, 0.34), new THREE.MeshBasicMaterial({ map: name, transparent: true }), 0, 0.25, -4.33, 0, Math.PI);
  let bix = null;
  if (o.bix) { bix = buildBix(); bix.position.set(0.55, 0.62, -0.4); bix.rotation.y = 0.5; g.add(bix); }
  g.userData.lamp = lamp; g.userData.bix = bix;
  g.userData.update = (t) => { lampMat.emissiveIntensity = 2.6 + Math.sin(t * 5.3) * 0.25 + Math.sin(t * 13) * 0.1; halo.scale.setScalar(1 + Math.sin(t * 3) * 0.05); if (bix) bix.userData.update?.(t); };
  return g;
}

// Bix: a hermit crab who wears an old paint can as a shell.
export function buildBix() {
  const g = new THREE.Group();
  g.name = 'bix';
  const shell = std(0xd8dde6, 0.35, 0.7), label = std(0x2a9d8f, 0.6), body = std(0xff7a4a, 0.55), white = std(0xffffff, 0.3), black = std(0x1b1530, 0.4);
  const can = put(g, new THREE.CylinderGeometry(0.32, 0.32, 0.55, 16), shell, -0.12, 0.36, -0.08, 0, 0, 1.2);
  put(can, new THREE.CylinderGeometry(0.325, 0.325, 0.26, 16), label, 0, 0, 0);
  put(can, new THREE.TorusGeometry(0.3, 0.025, 6, 16), shell, 0, 0.28, 0, Math.PI / 2);
  // paint dripping out of the can
  for (const [a, l] of [[0.3, 0.16], [1.4, 0.24], [2.5, 0.12]]) put(can, new THREE.CapsuleGeometry(0.035, l, 3, 6), std([0xff3d7f, 0xffc83d, 0x22d3ee][Math.round(a) % 3], 0.3), Math.cos(a) * 0.31, 0.2 - l / 2, Math.sin(a) * 0.31);
  put(g, new THREE.SphereGeometry(0.2, 12, 10), body, 0.14, 0.2, 0.06).scale.set(1.1, 0.8, 1);
  const eyes = [];
  for (const s of [-1, 1]) {
    const stalk = put(g, new THREE.CylinderGeometry(0.025, 0.025, 0.22, 5), body, 0.22, 0.38, 0.06 + s * 0.08);
    const e = put(stalk, new THREE.SphereGeometry(0.055, 10, 8), white, 0, 0.13, 0);
    put(e, new THREE.SphereGeometry(0.028, 6, 4), black, 0.035, 0.01, 0);
    eyes.push(stalk);
  }
  const claws = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.28, 0.16, s * 0.16); g.add(arm);
    put(arm, new THREE.SphereGeometry(s > 0 ? 0.11 : 0.08, 10, 8), body, 0.08, 0, 0).scale.set(1.3, 0.8, 0.8);
    claws.push(arm);
  }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.02, 0.015, 0.22, 4), body, 0.05 - i * 0.08, 0.07, s * 0.2, s * 0.9, 0, 0);
  g.userData.update = (t) => {
    claws[1].rotation.z = Math.sin(t * 3) * 0.3; claws[0].rotation.z = Math.sin(t * 2.2 + 1) * 0.15;
    eyes.forEach((e, i) => { e.rotation.x = Math.sin(t * 1.7 + i * 2) * 0.25; });
    g.position.y += 0;
  };
  return g;
}
