// The floating arena: painted floor, quarter-pipe walls, ropes, goals, sky.
// Built from the same dimensions the physics collides with.
import * as THREE from 'three';
import { ARENA as A, rampAt, scoopAt } from './physics.js';
import { noise, fbm } from './skins.js';

const BLUE = '#4489e6', RED = '#e0424e';
const SIDE = {                       // +1 = your (blue) end, -1 = the CPU's (red) end
  1: { lane: '#4b8fe9', wall: '#3f83e2', wall2: '#6aa4f0', frame: '#1f63d6', dark: '#173f96', glass: '#5aa2ff' },
  '-1': { lane: '#dd4550', wall: '#dc3a46', wall2: '#ef6a72', frame: '#d90f22', dark: '#7c0a18', glass: '#ff4a5c' },
};
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

function seeded(s) { return () => { s = (s * 48271) % 2147483647; return s / 2147483647; }; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(c, { repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- floor paint
function paintFloor() {
  const PX = 80, W = A.W * 2 * PX, H = A.H * 2 * PX, [c, g] = canvas(W, H), rnd = seeded(41);
  const X = (x) => (x + A.W) * PX, Z = (z) => (z + A.H) * PX;
  const streaks = (x0, x1, z0, z1, n, col, a) => {
    g.save(); g.beginPath(); g.rect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); g.clip();
    for (let i = 0; i < n; i++) {
      const x = X(x0 + rnd() * (x1 - x0)), z = Z(z0 + rnd() * (z1 - z0)), l = (1 + rnd() * 5) * PX, w = 3 + rnd() * 16;
      const f = g.createLinearGradient(0, z, 0, z + l);
      f.addColorStop(0, `rgba(${col},0)`); f.addColorStop(0.5, `rgba(${col},${a * rnd()})`); f.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = f; g.fillRect(x, z, w, l);
    }
    g.restore();
  };

  // Bare dark wood either side.
  g.fillStyle = '#433226'; g.fillRect(0, 0, W, H);
  streaks(-A.W, A.W, -A.H, A.H, 700, '92,72,54', 0.22);
  streaks(-A.W, A.W, -A.H, A.H, 700, '30,20,14', 0.28);
  g.fillStyle = 'rgba(20,12,8,.5)';
  for (let x = -A.W; x < A.W; x += 1.45) g.fillRect(X(x), 0, 2.5, H);

  // Painted centre lane, blue half and red half.
  const G = A.GOAL;
  for (const s of [1, -1]) {
    const z0 = s > 0 ? 0 : -A.H, z1 = z0 + A.H;
    g.fillStyle = SIDE[s].lane; g.fillRect(X(-G), Z(z0), G * 2 * PX, A.H * PX);
    streaks(-G, G, z0, z1, 200, '255,255,255', 0.15);
    streaks(-G, G, z0, z1, 200, s > 0 ? '20,60,150' : '120,10,25', 0.2);
  }

  // Bullseye, brushed on with a slightly rough edge.
  const ring = (r, col, seed) => {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i <= 160; i++) {
      const t = i / 160 * Math.PI * 2, q = r + (noise(Math.cos(t) * 7 + seed, Math.sin(t) * 7, seed) - 0.5) * 0.09;
      g.lineTo(X(Math.cos(t) * q), Z(Math.sin(t) * q));
    }
    g.fill();
  };
  [[3.2, RED], [2.68, BLUE], [2.14, RED], [1.62, BLUE], [1.08, RED], [0.52, '#4b8fe9']].forEach(([r, col], i) => ring(r, col, i * 3.7));
  g.save(); g.beginPath(); g.arc(X(0), Z(0), 3.25 * PX, 0, 7); g.clip();
  streaks(-3.2, 3.2, -3.2, 3.2, 160, '255,255,255', 0.16); streaks(-3.2, 3.2, -3.2, 3.2, 160, '40,20,60', 0.16); g.restore();

  // Plank seams over the paint.
  g.fillStyle = 'rgba(25,20,45,.34)';
  for (let i = 0; i <= 8; i++) g.fillRect(X(-G + i * G / 4) - 1.5, 0, 3, H);

  // Chevrons pointing up the lane.
  for (const s of [1, -1]) {
    g.fillStyle = 'rgba(255,255,255,.52)';
    for (const [x, z, k] of [[0, 7.9, 1.25], [1.15, 8.7, 0.95], [-1.15, 8.7, 0.95], [2.2, 9.35, 0.8], [-2.2, 9.35, 0.8]]) {
      g.beginPath();
      for (const [u, v] of [[0, -0.62], [0.36, 0.5], [0, 0.22], [-0.36, 0.5]]) g.lineTo(X(x + u * k), Z(s * (z + v * k)));
      g.fill();
    }
  }

  // White court lines and the coloured tabs by the walls.
  g.fillStyle = '#fff';
  for (const z of [6, 12]) for (const s of [1, -1]) g.fillRect(0, Z(s * z) - 2.5, W, 5);
  for (let x = -A.W; x < A.W; x += 0.95) g.fillRect(X(x), Z(0) - 3, 0.6 * PX, 6);
  const tab = (x0, x1, z, cols) => {
    const r = 0.25 * PX, w = (x1 - x0) * PX, y = Z(z) - r;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(X(x0), y, w, r * 2, r); g.fill();
    g.save(); g.beginPath(); g.roundRect(X(x0) + 5, y + 5, w - 10, r * 2 - 10, r - 5); g.clip();
    cols.forEach((c2, i) => { g.fillStyle = c2; g.fillRect(X(x0), y + i * r * 2 / cols.length, w, r * 2 / cols.length); });
    g.restore();
  };
  for (const m of [1, -1]) {
    const t = (a, b, z, cols) => (m > 0 ? tab(a, b, z, cols) : tab(-b, -a, z, cols));
    for (const s of [1, -1]) for (const z of [6, 12]) t(5.7, 7.5, s * z, [s > 0 ? '#3d83e6' : '#e0252f']);
    t(4.4, 9.5, 0, ['#e0252f', '#3d83e6']);
  }

  // Goal line.
  g.fillStyle = '#fff';
  for (const s of [1, -1]) g.fillRect(X(-2.35), Z(s * (A.H - 0.07)) - 5, 4.7 * PX, 10);
  return texture(c);
}

// ------------------------------------------------------------ geometry helpers
class Mesher {
  constructor() { this.p = []; this.uv = []; this.ix = []; }
  // rows: array of arrays of [x, y, z, u, v]; neighbours share vertices.
  grid(rows) {
    const base = this.p.length / 3, n = rows[0].length;
    for (const r of rows) for (const [x, y, z, u = 0, v = 0] of r) { this.p.push(x, y, z); this.uv.push(u, v); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
      const a = base + i * n + j, b = a + n;
      this.ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return this;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }
}

// Wall outline for one end, from the halfway line on one side round to the
// goal post. Each vertex carries its mitre vector (outward).
function wallPath(mx, sz) {
  const pts = [[A.W, 0], [A.W, A.CUT_Z], [A.CUT_X, A.H], [A.GOAL, A.H]];
  const nor = pts.slice(1).map(([x, z], i) => {
    const dx = x - pts[i][0], dz = z - pts[i][1], l = Math.hypot(dx, dz);
    return [dz / l, -dx / l];
  });
  const mit = pts.map((_, i) => {
    const a = nor[Math.max(0, i - 1)], b = nor[Math.min(nor.length - 1, i)], k = 1 + a[0] * b[0] + a[1] * b[1];
    return [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
  });
  return pts.slice(1).map((q, i) => ({
    a: [pts[i][0] * mx, pts[i][1] * sz], b: [q[0] * mx, q[1] * sz],
    ma: [mit[i][0] * mx, mit[i][1] * sz], mb: [mit[i + 1][0] * mx, mit[i + 1][1] * sz],
    len: Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), end: i === 2,
  }));
}
const lerp = (a, b, t) => a + (b - a) * t;

function chevrons(col, col2) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  g.fillStyle = col2;
  for (const o of [0, 128]) {
    g.globalAlpha = 0.6;
    g.beginPath(); g.moveTo(o + 10, 0); g.lineTo(o + 62, 128); g.lineTo(o + 10, 256); g.lineTo(o + 58, 256); g.lineTo(o + 110, 128); g.lineTo(o + 58, 0); g.fill();
  }
  g.globalAlpha = 1;
  const f = g.createLinearGradient(0, 0, 0, 256);
  f.addColorStop(0, 'rgba(0,0,0,.28)'); f.addColorStop(0.3, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(255,255,255,.06)');
  g.fillStyle = f; g.fillRect(0, 0, 256, 256);
  return texture(c, { repeat: true });
}

const lambert = (o) => new THREE.MeshLambertMaterial(o);

function buildWalls(group) {
  const grey = lambert({ color: '#8b8b8d', side: THREE.DoubleSide }), dark = lambert({ color: '#2b2a2c', side: THREE.DoubleSide });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const mGrey = new Mesher(), mDark = new Mesher(), mWhite = new Mesher();
  const OUT = 0.95;
  for (const sz of [1, -1]) {
    const S = SIDE[sz];
    const wall = new Mesher(), trim = new Mesher();
    for (const mx of [1, -1]) {
      let run = 0;
      for (const s of wallPath(mx, sz)) {
        const n = s.end ? 10 : Math.max(1, Math.ceil(s.len / 3)), rows = [], strips = { rim: [], ledge: [], out1: [], stripe: [], out2: [] };
        for (let i = 0; i <= n; i++) {
          const t = i / n, x = lerp(s.a[0], s.b[0], t), z = lerp(s.a[1], s.b[1], t), ox = lerp(s.ma[0], s.mb[0], t), oz = lerp(s.ma[1], s.mb[1], t);
          const R = s.end ? Math.max(0.001, rampAt(x)) : A.RAMP, u = (run + s.len * t) / 3.2, row = [];
          for (let k = 0; k <= 9; k++) {
            const q = k / 9 * Math.PI / 2, inn = R * (1 - Math.sin(q)), y = R * (1 - Math.cos(q));
            row.push([x - ox * inn, y, z - oz * inn, u, 1 - y / A.TOP]);
          }
          row.push([x, A.TOP, z, u, 0]);
          if (mx * sz < 0) row.reverse();
          rows.push(row);
          const at = (o, y) => [x + ox * o, y, z + oz * o];
          strips.rim.push([at(-0.02, A.TOP), at(0.2, A.TOP + 0.02)]);
          strips.ledge.push([at(0.2, A.TOP), at(OUT, A.TOP - 0.05)]);
          strips.out1.push([at(OUT, A.TOP - 0.05), at(OUT, A.TOP - 0.85)]);
          strips.stripe.push([at(OUT, A.TOP - 0.85), at(OUT, A.TOP - 1.1)]);
          strips.out2.push([at(OUT, A.TOP - 1.1), at(OUT - 0.25, A.TOP - 3)]);
        }
        run += s.len;
        wall.grid(rows);
        mWhite.grid(strips.rim); mGrey.grid(strips.ledge); mGrey.grid(strips.out1); trim.grid(strips.stripe); mDark.grid(strips.out2);
      }
    }
    const tex = chevrons(S.wall, S.wall2);
    group.add(wall.mesh(lambert({ map: tex, side: THREE.DoubleSide })));
    group.add(trim.mesh(lambert({ color: S.dark, side: THREE.DoubleSide })));
  }
  for (const [m, mat] of [[mGrey, grey], [mDark, dark], [mWhite, white]]) group.add(m.mesh(mat));

  // Halfway stripe climbing each side wall.
  for (const mx of [1, -1]) for (const [z0, z1, col] of [[-0.25, 0.25, '#ffffff'], [-0.19, 0, '#e0252f'], [0, 0.19, '#3d83e6']]) {
    const lift = col === '#ffffff' ? 0.012 : 0.022, rows = [[], []];
    for (let k = 0; k <= 9; k++) {
      const q = k / 9 * Math.PI / 2, r = A.RAMP - lift, x = mx * (A.W - A.RAMP + r * Math.sin(q)), y = A.RAMP - r * Math.cos(q);
      rows[0].push([x, y, z0]); rows[1].push([x, y, z1]);
    }
    rows[0].push([mx * (A.W - lift), A.TOP, z0]); rows[1].push([mx * (A.W - lift), A.TOP, z1]);
    group.add(new Mesher().grid(rows).mesh(new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })));
  }
}

function buildRopes(group) {
  const [c, g] = canvas(64, 8);
  g.fillStyle = '#f2ab17'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#2b2a2d'; g.fillRect(32, 0, 32, 8);
  const tex = texture(c, { repeat: true }), mat = lambert({ map: tex, emissive: '#3a2a08' });
  const up = new THREE.Vector3(0, 1, 0);
  for (const sz of [1, -1]) for (const mx of [1, -1]) for (const y of [2.15, 2.8, 3.45]) {
    let run = 0;
    for (const s of wallPath(mx, sz)) {
      const o = 0.32;
      const a = new THREE.Vector3(s.a[0] + s.ma[0] * o, y, s.a[1] + s.ma[1] * o), b = new THREE.Vector3(s.b[0] + s.mb[0] * o, y, s.b[1] + s.mb[1] * o);
      const d = b.clone().sub(a), l = d.length(), geo = new THREE.CylinderGeometry(0.075, 0.075, l, 7, 1, true), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (run + uv.getY(i) * l) / 1.5, uv.getX(i));
      run += l;
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
      group.add(m);
    }
  }
}

// D-shaped outline of a goal pocket, as [x, depth, outwardX, outwardDepth].
function pocketPath(n = 18) {
  const G = A.GOAL, b = A.POCKET - G, out = [[G, 0, 1, 0], [G, b * 0.35, 1, 0], [G, b * 0.7, 1, 0]];
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; out.push([G * Math.cos(t), b + G * Math.sin(t), Math.cos(t), Math.sin(t)]); }
  out.push([-G, b * 0.7, -1, 0], [-G, b * 0.35, -1, 0], [-G, 0, -1, 0]);
  return out;
}

function buildGoal(parent, sz) {
  const group = new THREE.Group();
  parent.add(group);
  const S = SIDE[sz], G = A.GOAL, H = A.H, path = pocketPath();
  const Zz = (d) => sz * (H + d);
  const brown = lambert({ color: '#6f4438', side: THREE.DoubleSide });
  const grey = lambert({ color: '#858587', side: THREE.DoubleSide }), dark = lambert({ color: '#2b2a2c', side: THREE.DoubleSide });
  const rimY = 1.6;

  // Scoop: floor, curved base, lip, outer skirt.
  const bowl = new Mesher(), lip = new Mesher(), skirt = new Mesher(), rows = [], lips = [], sk = [], floor = [];
  for (const [x, d, ox, od] of path) {
    const R = Math.max(0.001, scoopAt(d)), row = [];
    for (let k = 0; k <= 8; k++) { const q = k / 8 * Math.PI / 2, i = R * (1 - Math.sin(q)); row.push([x - ox * i, R * (1 - Math.cos(q)) + 0.004, Zz(d - od * i)]); }
    row.push([x, rimY, Zz(d)]);
    rows.push(row);
    lips.push([[x, rimY, Zz(d)], [x + ox * 0.7, rimY - 0.04, Zz(d + od * 0.7)], [x + ox * 0.7, rimY - 0.7, Zz(d + od * 0.7)]]);
    sk.push([[x + ox * 0.7, rimY - 0.7, Zz(d + od * 0.7)], [x + ox * 0.5, rimY - 2.8, Zz(d + od * 0.5)]]);
    floor.push([[0, 0.002, Zz(Math.min(d, A.POCKET - G))], [x - ox * R, 0.003, Zz(d - od * R)]]);
  }
  parent.add(bowl.grid(rows).grid(floor).mesh(brown), lip.grid(lips).mesh(grey), skirt.grid(sk).mesh(dark));

  // Tinted glass housing with a rounded top, plus a thin film over the mouth.
  const glass = new THREE.MeshBasicMaterial({ color: S.glass, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  const gm = new Mesher(), top = A.BAR + 0.45, q0 = 0.9, gr = [];
  for (const [x, d, ox, od] of path) {
    const row = [[x, rimY, Zz(d)]];
    for (let k = 0; k <= 5; k++) { const q = k / 5 * Math.PI / 2, i = q0 * (1 - Math.cos(q)); row.push([x - ox * i, top - q0 + q0 * Math.sin(q), Zz(Math.max(0, d - od * i))]); }
    row.push([0, top, Zz(Math.min(d, A.POCKET - G))]);
    gr.push(row);
  }
  const housing = gm.grid(gr).mesh(glass); housing.receiveShadow = false; housing.renderOrder = 3; group.add(housing);
  const film = new THREE.Mesh(new THREE.PlaneGeometry(G * 2, A.BAR), glass.clone());
  film.material.opacity = 0.16; film.position.set(0, A.BAR / 2, Zz(0.35)); film.renderOrder = 4; group.add(film);

  // Frame.
  const frame = lambert({ color: S.frame, emissive: S.dark, emissiveIntensity: 0.35 });
  const box = (w, h, d, x, y, z, m = frame) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z);
    b.castShadow = m === frame; group.add(b); return b;
  };
  const pw = 0.62, pd = 1;
  for (const mx of [1, -1]) box(pw, A.BAR + 0.55, pd, mx * (G + pw / 2), (A.BAR + 0.55) / 2, Zz(pd / 2 - 0.03));
  box(G * 2 + pw * 2, 0.55, pd, 0, A.BAR + 0.275, Zz(pd / 2 - 0.04));

  // One white line: down the bar and posts, then out across the floor.
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const t = 0.2, zf = Zz(-0.05);
  box(G * 2 + t, t, 0.04, 0, A.BAR - 0.02, zf, white);
  const arc = new Mesher(), ar = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI, cs = Math.cos(a), sn = Math.sin(a);
    const ex = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    const pt = (o) => [ex(cs, 0.8) * (G + 0.28 + o), 0.02, Zz(-(4.7 + o) * ex(sn, 0.9))];
    ar.push([pt(-0.14), pt(0.14)]);
  }
  arc.grid(ar); parent.add(arc.mesh(white));
  // Post edge lines lean out to meet the arc.
  for (const mx of [1, -1]) {
    const m = new Mesher(), r = [];
    for (let k = 0; k <= 8; k++) {
      const y = k / 8 * A.BAR, f = Math.max(0, 1 - y / 1.5) ** 2;
      const x = G + 0.3 * f;
      r.push([[mx * (x - t / 2), Math.max(0.02, y), Zz(-0.05 - 0.1 * f)], [mx * (x + t / 2), Math.max(0.02, y), Zz(-0.05 - 0.1 * f)]]);
    }
    group.add(m.grid(r).mesh(white));
  }
  return group;
}

// ----------------------------------------------------------------- overcast sky
function buildSky() {
  const W = 1024, H = 512, [c, g] = canvas(W, H), img = g.createImageData(W, H), d = img.data;
  for (let j = 0, k = 0; j < H; j++) {
    const th = (j + 0.5) / H * Math.PI, y = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < W; i++, k += 4) {
      const ph = i / W * Math.PI * 2, x = Math.cos(ph) * s, z = Math.sin(ph) * s;
      let v;
      if (y > 0) {
        const n = fbm(x * 3.4 + 4, y * 4, z * 3.4, 2);
        v = lerp(246, 156, clamp(y * 2.6, 0, 1) ** 0.75) + clamp((n - 0.6) * 3, 0, 1) * 46 * clamp(y * 5, 0, 1);
      } else {
        // Cloud deck below: lumpy tops lit from above.
        const q = 1 / (0.32 - y * 1.3), a = fbm(x * q * 3.4, 2, z * q * 3.4, 2), b = fbm(x * q * 3.4 + 0.2, 2, z * q * 3.4 + 0.12, 2);
        v = lerp(246, 205, clamp(-y * 3.4, 0, 1)) + (a - b) * 150 * clamp(-y * 4, 0, 1) + (a - 0.5) * 40;
      }
      v = clamp(v, 120, 252);
      d[k] = v; d[k + 1] = v; d[k + 2] = v + 1; d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const m = new THREE.Mesh(new THREE.SphereGeometry(140, 40, 24), new THREE.MeshBasicMaterial({ map: texture(c), side: THREE.BackSide, depthWrite: false }));
  m.renderOrder = -10;
  return m;
}

export function buildArena() {
  const group = new THREE.Group();
  const sh = new THREE.Shape();
  const P = [[A.W, A.CUT_Z], [A.CUT_X, A.H], [-A.CUT_X, A.H], [-A.W, A.CUT_Z], [-A.W, -A.CUT_Z], [-A.CUT_X, -A.H], [A.CUT_X, -A.H], [A.W, -A.CUT_Z]];
  P.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
  const fg = new THREE.ShapeGeometry(sh), p = fg.attributes.position, uv = fg.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (A.W * 2) + 0.5, p.getY(i) / (A.H * 2) + 0.5);
  fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, lambert({ map: paintFloor() }));
  floor.receiveShadow = true;
  const sky = buildSky();
  group.add(sky, floor);
  buildWalls(group); buildRopes(group);
  return { group, sky, goals: { 1: buildGoal(group, 1), '-1': buildGoal(group, -1) } };
}
