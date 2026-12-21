// The 3D view: a real island under a tilted camera, lit by the sun and the lanterns,
// with the drawn characters standing in it as cut-outs. Same interface as the flat renderer.
import * as THREE from './vendor/three.js';
import { G } from './world.js';
import { SEASON, drawCharacter, drawGroundItem, drawFishShadow, drawBugSprite, drawFurniture, drawProp, fillEll } from './art.js';
import { ITEMS } from './data.js';
import { ambient, skyColor, drawBubble, drawHeart, drawNote } from './render.js';
import { clamp, lerp, mix, shade, hash2, TAU } from './util.js';
import * as MD from './models3d.js';

const { PITCH, PH, WATER_Y } = MD;
const MAXPL = 6;
const FOV = 30;
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _c = new THREE.Color(), _c2 = new THREE.Color();
const lin = (hex) => new THREE.Color(hex);

function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function canvasTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; }
function drawn(w, h, ax, ay, px, fn) {
  const cv = canvas(w * px, h * px);
  const c = cv.getContext('2d');
  c.scale(px, px);
  c.translate(ax, ay);
  fn(c);
  return cv;
}
// An upright cut-out: anchor at the origin, stretched to undo the camera tilt, lit as if facing up.
function cutoutGeo(w, h, ax, ay, stretch = PH) {
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(w / 2 - ax, ay - h / 2, 0);
  g.scale(1, stretch, 1);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6);
  return g;
}
function flatGeo(w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateX(-Math.PI / 2);
  return g;
}
function radialTex(inner, outer, size = 64) {
  const cv = canvas(size, size);
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return canvasTex(cv);
}

export class Renderer3D {
  constructor(canvasEl) {
    this.cv = canvasEl;
    const r = this.gl = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 260);
    this.cam = { x: 30, y: 40 };
    this.camH = 0;
    this.target = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    // light rig
    this.hemi = new THREE.HemisphereLight('#eef4ff', '#a49a84', 1.3);
    this.sun = new THREE.DirectionalLight('#fff4e2', 2.3);
    const s = this.sun.shadow;
    s.mapSize.set(2048, 2048);
    s.camera.left = -17; s.camera.right = 17; s.camera.top = 17; s.camera.bottom = -17;
    s.camera.near = 1; s.camera.far = 90;
    s.bias = -0.0006;
    s.normalBias = 0.03;
    s.radius = 2.5;
    this.sun.castShadow = true;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.pls = [];
    for (let i = 0; i < MAXPL; i++) {
      const p = new THREE.PointLight('#ffb35e', 0, 6, 1.4);
      this.scene.add(p);
      this.pls.push(p);
    }
    this.scene.fog = new THREE.Fog('#5f8fa6', 30, 90);
    this.mats = MD.makeMaterials();
    this.lampGlass = new THREE.MeshLambertMaterial({ color: '#c9d6da', emissive: '#ffc560', emissiveIntensity: 0 });
    // shared bits
    this.shadowTex = radialTex('rgba(20,30,30,0.42)', 'rgba(20,30,30,0)');
    this.shadowMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.shadowGeo = flatGeo(1, 1);
    this.glowTex = radialTex('rgba(255,200,120,0.85)', 'rgba(255,170,80,0)');
    this.CH = { w: 2.2, h: 2.7, ax: 1.1, ay: 2.42, px: 84 };
    this.charGeo = cutoutGeo(this.CH.w, this.CH.h, this.CH.ax, this.CH.ay);
    this.texCache = new Map();
    this.textTex = {
      shop: MD.textTexture('Provisions', 1.5, 0.32, { bg: '#2f4a3e', inner: '#36574a' }),
      leaflet: MD.textTexture('The Leaflet', 0.6, 0.34, { bg: '#f4efe0', color: '#4a3a2a', font: 'italic 600 26px Newsreader, Georgia, serif' }),
      sign: MD.textTexture('Larkspur', 1.26, 0.38, { bg: '#a77a4e', color: '#f6efe0', font: 'italic 600 34px Newsreader, Georgia, serif' }),
      ferry: MD.textTexture('MARIGOLD', 1.0, 0.16, { bg: '#f2efe8', color: '#2f5a7a', font: '700 18px Figtree, system-ui, sans-serif' }),
    };
    // dynamic layers
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);
    this.chars = new Map();
    this.items = new Map();
    this.bugMeshes = new Map();
    this.fishMeshes = new Map();
    this.parts = [];
    this.glows = [];
    this.roots = {};
    this.built = {};
    this.season = null;
    this.frame = 0;
    this.buildFx();
    this.resize();
  }

  // ---------------------------------------------------------------- viewport
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth || window.innerWidth, h = this.cv.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit();
  }
  fit() {
    const tanH = Math.tan(FOV / 2 * Math.PI / 180);
    let ppt = clamp(Math.min(this.w, this.h) / 8.3, 38, 74);
    if (this.mapKind === 'home') ppt = Math.min(this.w / 10.3, this.h / 7.6);
    this.dist = (this.h / ppt) / (2 * tanH);
  }
  invalidate() { this.season = null; }

  heightAt(x, y) { return this.hAt ? this.hAt(x, y) : 0; }

  toWorld(sx, sy) {
    const ndc = new THREE.Vector2(sx / this.w * 2 - 1, -(sy / this.h) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    let h = this.mapKind === 'home' ? 0 : this.camH;
    let x = 0, z = 0;
    for (let k = 0; k < 4; k++) {
      const t = (h - o.y) / d.y;
      x = o.x + d.x * t;
      z = o.z + d.z * t;
      if (this.mapKind === 'home') break;
      h = this.heightAt(x, z);
    }
    return { x, y: z };
  }
  project(x, y, z) {
    _v.set(x, y, z).project(this.camera);
    return { x: (_v.x + 1) / 2 * this.w, y: (1 - _v.y) / 2 * this.h, z: _v.z };
  }
  toScreen(wx, wy) { return this.project(wx, this.heightAt(wx, wy), wy); }
  // distance on screen, in tiles at that depth, from a tap to a point h (2D units) above (ox, oy)
  screenDist(sx, sy, ox, oy, h) {
    const base = this.mapKind === 'home' ? 0 : this.heightAt(ox, oy);
    const a = this.project(ox, base + h * PH, oy);
    const b = this.project(ox + 0.5, base + h * PH, oy);
    const unit = Math.max(4, Math.hypot(b.x - a.x, b.y - a.y) * 2);
    return Math.hypot(a.x - sx, a.y - sy) / unit;
  }

  follow(x, y, dt, snap, map) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    if (map.kind !== this.mapKind) { this.mapKind = map.kind; this.fit(); }
    if (map.kind === 'home') {
      this.cam.x = map.w / 2;
      this.cam.y = 5.1;
      this.camH = 0;
      return;
    }
    this.cam.x = lerp(this.cam.x, x, k);
    this.cam.y = lerp(this.cam.y, y, k);
    this.cam.x = clamp(this.cam.x, 7, map.w - 7);
    this.cam.y = clamp(this.cam.y, 6, map.h - 3);
    const h = this.hAt ? Math.max(0, this.heightAt(x, y)) : 0;
    this.camH = snap ? h : lerp(this.camH, h, 1 - Math.exp(-dt * 4));
  }

  // ---------------------------------------------------------------- building the island
  ensure(g) {
    const map = g.map;
    if (this.season !== g.season) {
      for (const k of Object.keys(this.roots)) this.dispose(k);
      this.season = g.season;
      this.texCache.clear();
      for (const m of [this.items, this.bugMeshes]) { for (const e of m.values()) this.dropEntry(e); m.clear(); }
    }
    if (!this.roots[map.kind]) {
      if (map.kind === 'home') this.buildHome(map, g);
      else this.buildIsland(map, g);
    }
    if (map.kind === 'island') {
      const B = this.built.island;
      if (B.version !== map.version) this.rebuildPlanks(map, g);
      const nl = g.flags.lanterns && map.lanterns ? map.lanterns.length : 0;
      if (B.lanterns !== nl) this.rebuildLanterns(map, g);
    }
    for (const [k, r] of Object.entries(this.roots)) r.visible = k === map.kind;
    if (map.kind !== this.mapKind) { this.mapKind = map.kind; this.fit(); }
    const H = this.built[map.kind];
    this.hAt = H.hAt;
  }
  dispose(kind) {
    const r = this.roots[kind];
    if (!r) return;
    r.traverse((o) => {
      if (o.geometry && !o.userData.shared) o.geometry.dispose();
      if (o.material && o.userData.ownMat) o.material.dispose();
    });
    if (this.built[kind] && this.built[kind].tex) this.built[kind].tex.dispose();
    this.scene.remove(r);
    delete this.roots[kind];
    delete this.built[kind];
  }

  buildIsland(map, g) {
    const season = g.season;
    const root = new THREE.Group();
    const B = { version: map.version, lanterns: -1, buildings: [], trees: [], fruit: null, glassLit: new Map() };
    this.roots.island = root;
    this.built.island = B;
    this.scene.add(root);
    const H = MD.buildHeights(map);
    B.H = H;
    B.hAt = MD.makeHeightFn(map, H);
    this.hAt = B.hAt;
    // ground
    const tcv = MD.paintTerrain(map, season, 32);
    const tex = canvasTex(tcv);
    tex.anisotropy = 4;
    B.tex = tex;
    this.mats.terrain = MD.terrainMaterial(tex);
    const terrain = MD.terrainMesh(map, H, tex, this.mats);
    terrain.userData.ownMat = true;
    root.add(terrain);
    // water
    const depth = MD.depthTexture(map, H);
    B.depth = depth;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), MD.waterMaterial(depth, H.gw, H.gh));
    water.rotation.x = -Math.PI / 2;
    water.position.set(map.w / 2, WATER_Y, map.h / 2);
    water.renderOrder = 1;
    water.userData.ownMat = true;
    root.add(water);
    B.water = water;
    // buildings
    for (const o of map.objects) {
      if (o.type !== 'building') continue;
      const b = o.b;
      const base = Math.max(0.02, B.hAt(b.x + b.w / 2, b.y + b.h + 0.3));
      const md = MD.buildingModel(b, season, this.mats, this.textTex);
      const grp = new THREE.Group();
      grp.position.set(b.x, base, b.y);
      const solid = new THREE.Mesh(md.solid, this.mats.solid);
      solid.castShadow = solid.receiveShadow = true;
      grp.add(solid);
      let glass = null;
      if (md.glass) {
        glass = new THREE.Mesh(md.glass, md.lighthouse ? this.mats.lighthouseOff : this.mats.glass);
        glass.receiveShadow = true;
        grp.add(glass);
      }
      for (const e of md.extra) { e.userData.ownMat = true; e.receiveShadow = true; grp.add(e); }
      root.add(grp);
      B.buildings.push({ o, b, glass, lighthouse: !!md.lighthouse, lamp: md.lamp ? md.lamp.clone().add(grp.position) : null, base });
      if (md.lighthouse) B.lighthouse = B.buildings[B.buildings.length - 1];
    }
    // trees: instanced per kind and variant
    const groups = new Map();
    for (const o of map.objects) {
      if (o.type !== 'tree') continue;
      const v = Math.floor(o.seed * 4);
      const key = o.kind + ':' + v;
      if (!groups.has(key)) groups.set(key, { kind: o.kind, v, list: [] });
      groups.get(key).list.push(o);
    }
    for (const grp of groups.values()) {
      const geo = MD.treeGeometry(grp.kind, grp.v, season);
      const im = new THREE.InstancedMesh(geo, this.mats.solid, grp.list.length);
      im.castShadow = im.receiveShadow = true;
      grp.list.forEach((o, i) => {
        const base = B.hAt(o.x, o.y) - 0.04;
        const s = 0.92 + o.seed * 0.18;
        o._3d = { im, i, base, s, ry: (o.seed - 0.5) * 0.9 };
        im.setMatrixAt(i, MD.M(o.x, base, o.y, 0, o._3d.ry, 0, s, s, s));
        B.trees.push(o);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    }
    // fruit
    for (const kind of ['pear', 'apple']) {
      const n = B.trees.filter((t) => t.kind === kind).length * 3;
      if (!n || season === 'winter') continue;
      const im = new THREE.InstancedMesh(MD.fruitGeometry(kind), this.mats.solid, n);
      im.castShadow = true;
      im.count = 0;
      im.frustumCulled = false;
      root.add(im);
      (B.fruitIm || (B.fruitIm = {}))[kind] = im;
    }
    // rocks
    const rocks = map.objects.filter((o) => o.type === 'rock');
    for (let v = 0; v < 3; v++) {
      const list = rocks.filter((o, i) => i % 3 === v);
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(MD.rockGeometry(v, season), this.mats.solid, list.length);
      im.castShadow = im.receiveShadow = true;
      list.forEach((o, i) => {
        const s = o.big ? 1.05 : 0.78;
        im.setMatrixAt(i, MD.M(o.x, B.hAt(o.x, o.y) - 0.07, o.y - 0.1, 0, o.seed * 6, 0, s, s, s));
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    }
    // props
    B.lamps = [];
    for (const o of map.objects) this.addProp(o, map, g, root, B);
    // boats
    const hb = MD.houseboatGeometry(season);
    const boat = new THREE.Group();
    boat.add(Object.assign(new THREE.Mesh(hb.solid, this.mats.solid), { castShadow: true, receiveShadow: true }));
    B.boatGlass = new THREE.Mesh(hb.glass, this.mats.glass);
    boat.add(B.boatGlass);
    boat.position.set(27.9, WATER_Y, 52.0);
    root.add(boat);
    B.houseboat = boat;
    const fg = MD.ferryGeometry(season);
    const ferry = new THREE.Group();
    ferry.add(Object.assign(new THREE.Mesh(fg.solid, this.mats.solid), { castShadow: true, receiveShadow: true }));
    ferry.add(new THREE.Mesh(fg.glass, this.mats.glass));
    const name = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.16), new THREE.MeshLambertMaterial({ map: this.textTex.ferry }));
    name.position.set(0.55, 0.0, 0.62);
    name.userData.ownMat = true;
    ferry.add(name);
    ferry.position.set(33.6, WATER_Y, 54.75);
    root.add(ferry);
    B.ferry = ferry;
    this.rebuildPlanks(map, g);
    // the lighthouse beam
    const beamGeo = new THREE.ConeGeometry(2.3, 30, 20, 1, true);
    beamGeo.translate(0, -15, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const cols = [];
    const pa = beamGeo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const a = clamp(1 - pa.getX(i) / 30, 0, 1); cols.push(1, 0.93, 0.7, a * a); }
    beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 4));
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.visible = false;
    beam.userData.ownMat = true;
    beam.renderOrder = 5;
    root.add(beam);
    B.beam = beam;
  }

  addProp(o, map, g, root, B) {
    const hAt = B.hAt;
    const season = g.season;
    const at = (x, z, y) => { const grp = new THREE.Group(); grp.position.set(x, y ?? hAt(x, z), z); return grp; };
    let pos = null;
    switch (o.type) {
      case 'fence': pos = [o.x, o.y - 0.35]; break;
      case 'bench': pos = [o.x, o.y - 0.22]; break;
      case 'lamp': case 'lantern_post': pos = [o.x, o.y - 0.12]; break;
      case 'sign': case 'board': pos = [o.x, o.y - 0.15]; break;
      case 'well': pos = [o.x, o.y - 0.32]; break;
      case 'crates': pos = [o.x, o.y - 0.3]; break;
      case 'bollard': pos = [o.x, o.y - 0.1]; break;
      case 'bed': pos = [o.x, o.y - 0.25]; break;
    }
    if (pos) {
      const geo = MD.propGeometry(o, season);
      if (!geo) return;
      const grp = at(pos[0], pos[1]);
      const m = new THREE.Mesh(geo, this.mats.solid);
      m.castShadow = m.receiveShadow = true;
      grp.add(m);
      if (o.type === 'lamp' || o.type === 'lantern_post') {
        const gl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), this.lampGlass);
        gl.position.set(0.24, 1.78, 0);
        grp.add(gl);
        B.lamps.push(grp);
      }
      if (o.type === 'sign') {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.36), new THREE.MeshLambertMaterial({ map: this.textTex.sign }));
        t.position.set(0, 1.32, 0.058);
        t.userData.ownMat = true;
        grp.add(t);
      }
      root.add(grp);
      return grp;
    }
    if (['easel', 'nets', 'mothtrap'].includes(o.type)) {
      const night = o.type === 'mothtrap';
      const mk = (n) => {
        const cv = drawn(1.4, 1.6, 0.7, 1.45, 96, (c) => drawProp(c, o, season, 0, { night: n }));
        const m = new THREE.Mesh(cutoutGeo(1.4, 1.6, 0.7, 1.45, PH * 0.95), new THREE.MeshLambertMaterial({ map: canvasTex(cv), alphaTest: 0.4, alphaToCoverage: true }));
        m.userData.ownMat = true;
        return m;
      };
      const grp = at(o.x, o.y - 0.05);
      const m = mk(false);
      m.receiveShadow = true;
      grp.add(m);
      this.addBlob(grp, 0.9, 0.36);
      if (night) { const mn = mk(true); mn.visible = false; grp.add(mn); B.mothtrap = { day: m, night: mn }; }
      root.add(grp);
    }
  }
  addBlob(parent, w, d, y = 0.02) {
    const s = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    s.userData.shared = true;
    s.scale.set(w, 1, d);
    s.position.y = y;
    parent.add(s);
    return s;
  }

  rebuildPlanks(map, g) {
    const B = this.built.island;
    if (B.planks) { B.planks.geometry.dispose(); this.roots.island.remove(B.planks); B.planks = null; }
    const geo = MD.plankGeometry(map, g.season, B.hAt);
    if (geo) {
      B.planks = new THREE.Mesh(geo, this.mats.solid);
      B.planks.castShadow = B.planks.receiveShadow = true;
      this.roots.island.add(B.planks);
    }
    B.version = map.version;
  }
  rebuildLanterns(map, g) {
    const B = this.built.island;
    if (B.lanternGrp) {
      this.roots.island.remove(B.lanternGrp);
      B.lanternGrp.traverse((o) => { if (o.geometry && o.geometry !== this.shadowGeo) o.geometry.dispose(); });
      B.lamps = B.lamps.filter((l) => !l.userData.lantern);
    }
    const grp = new THREE.Group();
    const n = g.flags.lanterns && map.lanterns ? map.lanterns.length : 0;
    for (let i = 0; i < n; i++) {
      const o = map.lanterns[i];
      const p = this.addProp({ ...o, type: 'lantern_post' }, map, g, grp, B);
      if (p) p.userData.lantern = true;
    }
    this.roots.island.add(grp);
    B.lanternGrp = grp;
    B.lanterns = n;
  }

  // ---------------------------------------------------------------- home interior
  buildHome(map, g) {
    const root = new THREE.Group();
    this.roots.home = root;
    const B = { hAt: () => 0, version: map.version };
    this.built.home = B;
    this.scene.add(root);
    const W = map.w, H = map.h;
    // floor
    const fcv = canvas(W * 48, H * 48);
    const fc = fcv.getContext('2d');
    fc.scale(48, 48);
    for (let y = 2; y < H; y++) for (let x = 1; x < W - 1; x++) for (let k = 0; k < 3; k++) {
      fc.fillStyle = ['#b98d5e', '#b08455', '#c29766'][(x * 3 + k + y * 2) % 3];
      fc.fillRect(x, y + k / 3, 1, 1 / 3);
      fc.fillStyle = 'rgba(90,60,30,0.35)';
      fc.fillRect(x, y + (k + 1) / 3 - 0.015, 1, 0.015);
      if ((x + y + k) % 3 === 0) fc.fillRect(x + 0.6, y + k / 3, 0.015, 1 / 3);
    }
    fc.fillStyle = '#8a6a4a';
    fc.fillRect(4.2, H - 1.45, 1.6, 0.75);
    fc.strokeStyle = '#6a4a2a';
    fc.lineWidth = 0.04;
    fc.strokeRect(4.3, H - 1.38, 1.4, 0.6);
    const ftex = canvasTex(fcv);
    B.tex = ftex;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: ftex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, H / 2);
    floor.receiveShadow = true;
    floor.userData.ownMat = true;
    root.add(floor);
    // walls
    const S = new MD.Build();
    const wallH = 2.7;
    S.box(W / 2, wallH / 2, 1.9, W - 2, wallH, 0.2, '#e6dac2', { grad: [0, wallH, 0.92] });
    S.box(W / 2, 0.45, 2.02, W - 2, 0.9, 0.04, '#9a7a56');
    S.box(W / 2, 0.92, 2.04, W - 2, 0.06, 0.06, '#7a5a3a');
    for (let x = 1.25; x < W - 1; x += 0.5) S.box(x, 1.8, 2.005, 0.03, 1.7, 0.01, '#d6c9ae');
    for (const x of [0.9, W - 0.9]) S.box(x, wallH / 2, H / 2 + 0.95, 0.2, wallH, H - 1.9, '#cdbd9f', { grad: [0, wallH, 0.8] });
    S.box(2.5, 0.25, H - 0.55, 3.2, 0.5, 0.2, '#6e563e');
    S.box(W - 2.5, 0.25, H - 0.55, 3.2, 0.5, 0.2, '#6e563e');
    S.box(W / 2, -0.06, H / 2, W, 0.1, H, '#3a2c22');
    // window frame and sill
    S.box(7.0, 1.55, 2.02, 1.6, 1.3, 0.06, '#7a5434');
    S.box(7.0, 0.95, 2.12, 1.8, 0.08, 0.22, '#e9d9b8');
    // a shelf with a few things
    S.box(4.6, 1.75, 2.1, 1.6, 0.06, 0.22, '#7a5a3a');
    S.box(4.1, 1.93, 2.08, 0.22, 0.3, 0.14, '#e9e1d0');
    S.box(4.5, 1.88, 2.08, 0.18, 0.22, 0.14, '#4a6a8a');
    S.box(4.85, 1.9, 2.08, 0.12, 0.26, 0.14, '#a8443a');
    const walls = new THREE.Mesh(S.geometry(), this.mats.solid);
    walls.receiveShadow = true;
    root.add(walls);
    // the window shows the sky outside
    const scv = canvas(96, 80);
    B.skyCv = scv;
    B.skyTex = canvasTex(scv);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), new THREE.MeshBasicMaterial({ map: B.skyTex }));
    sky.position.set(7.0, 1.55, 2.06);
    sky.userData.ownMat = true;
    root.add(sky);
    const bars = new MD.Build();
    bars.box(7.0, 1.55, 2.075, 0.06, 1.1, 0.02, '#f2ead6');
    bars.box(7.0, 1.55, 2.075, 1.4, 0.06, 0.02, '#f2ead6');
    root.add(new THREE.Mesh(bars.geometry(), this.mats.solid));
    // the hearth
    const stove = map.objects.find((o) => o.type === 'stove');
    if (stove) {
      const cv = drawn(2.2, 2.0, 1.1, 1.85, 90, (c) => drawProp(c, stove, g.season, 0));
      const tex = canvasTex(cv);
      const m = new THREE.Mesh(cutoutGeo(2.2, 2.0, 1.1, 1.85, 1.0), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.4, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.0 }));
      m.position.set(stove.x, 0, 2.08);
      m.userData.ownMat = true;
      root.add(m);
      B.stove = { mesh: m, cv, tex, o: stove };
    }
    B.furn = new THREE.Group();
    root.add(B.furn);
    B.furnSig = '';
  }
  syncFurniture(map, g, t) {
    const B = this.built.home;
    const list = map.objects.filter((o) => o.type === 'furniture');
    const sig = list.map((o) => o.uid + o.id).join('|');
    if (sig !== B.furnSig) {
      B.furnSig = sig;
      for (const c of [...B.furn.children]) { B.furn.remove(c); c.traverse((o) => { if (o.material && o.userData.ownMat) { o.material.map?.dispose(); o.material.dispose(); } if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
      for (const o of list) {
        const flat = ITEMS[o.id] && ITEMS[o.id].flat;
        const grp = new THREE.Group();
        if (flat) {
          const cv = drawn(1.6, 1.2, 0.8, 0.85, 96, (c) => drawFurniture(c, o.kind, 0));
          const m = new THREE.Mesh(flatGeo(1.6, 1.2), new THREE.MeshLambertMaterial({ map: canvasTex(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
          m.position.set(0, 0.01, -0.25);
          m.userData.ownMat = true;
          grp.add(m);
        } else {
          const cv = drawn(1.6, 2.0, 0.8, 1.85, 96, (c) => drawFurniture(c, o.kind, 0));
          const m = new THREE.Mesh(cutoutGeo(1.6, 2.0, 0.8, 1.85, PH * 0.92), new THREE.MeshLambertMaterial({ map: canvasTex(cv), alphaTest: 0.4, alphaToCoverage: true }));
          m.userData.ownMat = true;
          m.receiveShadow = true;
          grp.add(m);
          this.addBlob(grp, 0.9, 0.4);
        }
        grp.position.set(o.x, 0, o.y - 0.3);
        B.furn.add(grp);
      }
    }
  }

  // ---------------------------------------------------------------- effects pools
  buildFx() {
    // particles share a few textures; each sprite owns a material so it can fade on its own
    const dot = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32);
    const puff = radialTex('rgba(235,235,240,0.9)', 'rgba(235,235,240,0)', 64);
    const leaf = canvasTex(drawn(0.3, 0.2, 0.15, 0.1, 64, (c) => fillEll(c, 0, 0, 0.12, 0.06, '#ffffff')));
    const heart = canvasTex(drawn(0.4, 0.4, 0.2, 0.2, 64, (c) => drawHeart(c, 0, 0.0, 0.12, '#d0504a')));
    const note = canvasTex(drawn(0.4, 0.4, 0.18, 0.22, 64, (c) => drawNote(c, 0, 0, '#3c4650')));
    this.ptex = { dot, puff, leaf, heart, note };
    const ringCv = canvas(64, 64);
    const rc = ringCv.getContext('2d');
    rc.strokeStyle = 'rgba(255,255,255,0.9)';
    rc.lineWidth = 4;
    rc.beginPath();
    rc.arc(32, 32, 28, 0, TAU);
    rc.stroke();
    this.ringTex = canvasTex(ringCv);
    // bobber and line
    const bob = new MD.Build();
    bob.ball(0, 0.05, 0, 0.07, '#d9502f', 1);
    bob.ball(0, -0.01, 0, 0.072, '#f2efe8', 1, { sy: 0.5 });
    this.bobber = new THREE.Mesh(bob.geometry(), this.mats.solid);
    this.bobber.visible = false;
    this.scene.add(this.bobber);
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3));
    this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: '#f5f5f0', transparent: true, opacity: 0.7 }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    this.scene.add(this.line);
    // target marker
    const mk = new THREE.ConeGeometry(0.13, 0.22, 3);
    mk.rotateX(Math.PI);
    this.marker = new THREE.Mesh(mk, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, fog: false }));
    this.marker.renderOrder = 20;
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.tapRing = new THREE.Mesh(flatGeo(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, transparent: true, depthWrite: false, fog: false }));
    this.tapRing.visible = false;
    this.tapRing.renderOrder = 3;
    this.scene.add(this.tapRing);
    // weather
    const RN = 700;
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RN * 6), 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#d4e2ee', transparent: true, opacity: 0.45, fog: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.rainP = Array.from({ length: RN }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), s: 0.7 + Math.random() * 0.6 }));
    this.scene.add(this.rain);
    const SN = 900;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SN * 3), 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, size: 0.2, transparent: true, depthWrite: false, color: '#ffffff', fog: false }));
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    this.snowP = Array.from({ length: SN }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), s: 0.6 + Math.random() * 0.8, k: Math.random() * 10 }));
    this.scene.add(this.snow);
  }

  // ---------------------------------------------------------------- frame
  draw(g, t) {
    this.frame++;
    this.ensure(g);
    const map = g.map;
    const island = map.kind === 'island';
    const B = this.built[map.kind];
    const dt = g.dt || 0.016;
    // camera
    const T = this.target.set(this.cam.x, this.camH + (island ? 0.9 : 0.7), this.cam.y);
    const D = this.dist;
    this.camera.position.set(T.x, T.y + D * Math.sin(PITCH), T.z + D * Math.cos(PITCH));
    this.camera.lookAt(T);
    this.camera.updateMatrixWorld();
    this.lighting(g, t, B, island);
    if (island) this.animateIsland(g, t, B);
    else this.animateHome(g, t, B);
    this.syncChars(g, t);
    this.syncItems(g, t);
    this.syncBugs(g, t);
    this.syncFish(g, t, island);
    this.syncParticles(g, t);
    this.syncFishing(g, t);
    this.syncMarkers(g, t);
    this.weather(g, t, dt, island);
    this.gl.render(this.scene, this.camera);
  }

  lighting(g, t, B, island) {
    const hour = g.hour;
    const amb = ambient(hour, g.weather);
    const a = amb[3];
    const tint = _c.setRGB(amb[0] / 255, amb[1] / 255, amb[2] / 255, THREE.SRGBColorSpace);
    const day = 1 - clamp(a / 0.56, 0, 1);
    const wx = g.weather;
    const overcast = wx === 'rain' ? 0.42 : wx === 'cloudy' ? 0.62 : wx === 'snow' ? 0.72 : 1;
    this.dark = clamp((a - 0.12) / 0.4, 0, 1);
    // sun path: east in the morning, west in the evening, always from the south
    const ph = clamp((hour - 6) / 13, 0, 1) * Math.PI;
    let dir;
    const sx0 = Math.cos(ph) * 0.95;
    if (day > 0.05) dir = _v2.set(Math.sign(sx0 || 1) * Math.max(0.45, Math.abs(sx0)), 0.55 + Math.sin(ph) * 0.6, 0.42);
    else dir = _v2.set(-0.35, 0.95, 0.5);
    dir.normalize();
    const sunCol = lin('#fff2dc').lerp(tint, clamp(a * 1.4, 0, 0.85));
    if (day <= 0.05) sunCol.set('#9fb2e6');
    if (island) {
      this.sun.intensity = (day > 0.05 ? 2.4 * (0.12 + 0.88 * day) : 0.55) * overcast;
      this.hemi.intensity = 1.15 * (0.3 + 0.7 * day) * (0.85 + 0.15 * overcast);
      this.hemi.color.set('#eef4ff').lerp(tint, a * 0.9);
      this.hemi.groundColor.set('#a49a84').lerp(tint, a);
      this.sun.castShadow = true;
    } else {
      // indoors: soft window light by day, the hearth and lamps at night
      this.sun.intensity = 0.9 * day + 0.12;
      this.hemi.intensity = 0.75 + 0.55 * day;
      this.hemi.color.set('#fff2de').lerp(tint, a * 0.5);
      this.hemi.groundColor.set('#8a6a4a');
      this.sun.castShadow = false;
      dir.set(0.4, 0.9, 0.6).normalize();
    }
    this.sun.color.copy(sunCol);
    // keep the shadow box over what the camera sees, snapped to texels to stop shimmer
    const cx = this.target.x, cz = this.target.z - 4;
    const step = 34 / 2048;
    const sx = Math.round(cx / step) * step, sz = Math.round(cz / step) * step;
    this.sun.target.position.set(sx, this.camH, sz);
    this.sun.position.set(sx + dir.x * 40, this.camH + dir.y * 40, sz + dir.z * 40);
    this.sun.target.updateMatrixWorld();
    // fog and background
    const pal = SEASON[g.season];
    const sky = skyColor(hour, g.weather);
    const lightLvl = clamp((this.sun.intensity * 0.6 + this.hemi.intensity) / (2.4 * 0.6 + 1.15), 0.12, 1.1);
    const fogC = _c2.set(mix(pal.deep, sky[1], 0.35));
    fogC.multiplyScalar(0.25 + 0.75 * lightLvl).lerp(tint, a * 0.5);
    if (island) {
      this.scene.background = fogC.clone();
      this.scene.fog.color.copy(fogC);
      this.scene.fog.near = this.dist * 1.15;
      this.scene.fog.far = this.dist * 3.2;
    } else {
      this.scene.background = lin('#1e1813');
      this.scene.fog.near = 200;
      this.scene.fog.far = 400;
    }
    // point lights: the nearest lamps and windows
    const lights = g.lights || [];
    const cand = [];
    const dk = island ? this.dark : Math.max(0.45, this.dark);
    if (dk > 0.02) {
      for (const L of lights) {
        if (L.lh) continue;
        if (!(L.warm || L.bugs || L.s)) continue;
        const h = L.h ?? 1;
        const gy = L.y + h;
        const d = Math.hypot(L.x - this.target.x, gy - this.target.z);
        if (d > 22) continue;
        cand.push({ L, d, gy, h });
      }
      cand.sort((p, q) => p.d - q.d);
    }
    for (let i = 0; i < MAXPL; i++) {
      const p = this.pls[i];
      const c = cand[i];
      if (!c) { p.intensity = 0; continue; }
      const L = c.L;
      const base = island ? Math.max(0, this.heightAt(L.x, c.gy)) : 0;
      p.position.set(L.x, base + c.h * PH, c.gy);
      // the glow that follows you hangs above and in front, so it lights the ground, not your shirt
      if (L.s && !L.warm && !L.bugs) p.position.set(L.x, base + 2.4, c.gy + 1.4);
      const fl = L.flicker ? 0.9 + Math.sin(t * 11 + L.x) * 0.06 + Math.sin(t * 17 + L.y) * 0.04 : 1;
      p.color.set(L.warm ? '#ffb35e' : '#dfe8ff');
      p.intensity = (L.warm ? 5.5 * L.warm : 2.6 * (L.s ?? 1)) * dk * fl;
      p.distance = (L.r || 3) * 1.7;
    }
    // halos around lit lamps
    let gi = 0;
    if (dk > 0.15) for (const c of cand) {
      if (!c.L.warm || gi >= 14) continue;
      const s = this.glow(gi++);
      const base = island ? Math.max(0, this.heightAt(c.L.x, c.gy)) : 0;
      s.position.set(c.L.x, base + c.h * PH, c.gy + 0.05);
      const sz = (c.L.r || 3) * 0.55;
      s.scale.set(sz, sz, 1);
      s.material.opacity = 0.55 * dk * (c.L.warm || 1);
    }
    for (let i = gi; i < this.glows.length; i++) this.glows[i].visible = false;
    // lamp glass
    this.lampGlass.emissiveIntensity = dk > 0.05 || g.weather === 'rain' && hour > 16 ? 1.6 * Math.max(dk, 0.4) : 0;
    this.lampGlass.color.set(this.lampGlass.emissiveIntensity > 0 ? '#ffe7a8' : '#c9d6da');
    // water
    if (island) {
      const u = B.water.material.uniforms;
      u.uTime.value = t;
      u.uShallow.value.set(mix(pal.water, '#bfe8e0', 0.18));
      u.uDeep.value.set(pal.deep);
      u.uRiver.value.set(mix(pal.water, '#5aa890', 0.45));
      u.uLight.value.copy(this.hemi.color).multiplyScalar(lightLvl * 0.95).lerp(lin('#ffffff').multiplyScalar(lightLvl), 0.5);
      u.uSpark.value = day;
      u.uFogColor.value.copy(this.scene.fog.color);
      u.uFogNear.value = this.scene.fog.near;
      u.uFogFar.value = this.scene.fog.far;
    }
  }
  glow(i) {
    let s = this.glows[i];
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.renderOrder = 6;
      this.scene.add(s);
      this.glows[i] = s;
    }
    s.visible = true;
    return s;
  }

  animateIsland(g, t, B) {
    const night = g.hour >= 18.5 || g.hour < 6;
    // trees that are being shaken
    const ims = new Set();
    for (const o of B.trees) {
      const sh = g.shakes.get(o.id) || 0;
      const d = o._3d;
      if (sh > 0 || d.shaking) {
        const k = sh > 0 ? Math.sin(sh * 40) * 0.09 * sh : 0;
        _m4.copy(MD.M(o.x, d.base, o.y, k * 0.6, d.ry, k, d.s, d.s, d.s));
        d.im.setMatrixAt(d.i, _m4);
        ims.add(d.im);
        d.shaking = sh > 0;
      }
    }
    for (const im of ims) im.instanceMatrix.needsUpdate = true;
    // fruit
    if (B.fruitIm && this.frame % 3 === 0) {
      const n = { pear: 0, apple: 0 };
      for (const o of B.trees) {
        const im = B.fruitIm[o.kind];
        if (!im) continue;
        const f = Math.min(3, g.fruitOn(o));
        const d = o._3d;
        const sh = g.shakes.get(o.id) || 0;
        const k = sh > 0 ? Math.sin(sh * 40) * 0.09 * sh : 0;
        for (let j = 0; j < f; j++) {
          const sp = MD.FRUIT_SPOTS[j];
          const cs = Math.cos(d.ry), sn = Math.sin(d.ry);
          const lx = sp[0] * d.s, lz = sp[2] * d.s - 0.15;
          im.setMatrixAt(n[o.kind]++, MD.M(o.x + lx * cs + lz * sn + k * sp[1], d.base + sp[1] * d.s - 0.1, o.y - lx * sn + lz * cs));
        }
      }
      for (const kd of ['pear', 'apple']) if (B.fruitIm[kd]) { B.fruitIm[kd].count = n[kd]; B.fruitIm[kd].instanceMatrix.needsUpdate = true; }
    }
    // windows lit when someone is home
    for (const e of B.buildings) {
      if (!e.glass) continue;
      if (e.lighthouse) {
        e.glass.material = g.flags.lighthouse && (g.hour >= 17 || g.hour < 7.5) ? this.mats.lighthouseOn : this.mats.lighthouseOff;
        continue;
      }
      const b = e.b;
      const lit = night && (g.isHome(b.owner) || b.owner === 'player') && !(b.owner === 'marge' && !(g.flags.margeLight || g.hour < 23));
      e.glass.material = lit ? this.mats.glassLit : this.mats.glass;
    }
    if (B.boatGlass) B.boatGlass.material = night ? this.mats.glassLit : this.mats.glass;
    if (B.mothtrap) { const on = g.hour >= 19 || g.hour < 1; B.mothtrap.day.visible = !on; B.mothtrap.night.visible = on; }
    // boats bob
    B.houseboat.position.y = WATER_Y + Math.sin(t * 1.3) * 0.03;
    B.houseboat.rotation.z = Math.sin(t * 1.1) * 0.012;
    B.ferry.position.y = WATER_Y + Math.sin(t * 1.1 + 1) * 0.04;
    B.ferry.rotation.x = Math.sin(t * 0.9) * 0.015;
    // lighthouse beam
    const lh = B.lighthouse;
    if (g.beam && lh && lh.lamp) {
      B.beam.visible = true;
      B.beam.position.copy(lh.lamp);
      B.beam.rotation.set(0, -g.beam.ang, -0.06);
      // dimmer when it swings towards you, so it never washes the scene out
      const toCam = Math.max(0, Math.sin(g.beam.ang));
      B.beam.material.opacity = (0.26 - 0.16 * toCam) * Math.max(0.3, this.dark);
      if (!B.lhGlow) {
        B.lhGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        B.lhGlow.renderOrder = 6;
        B.lhGlow.userData.ownMat = true;
        this.roots.island.add(B.lhGlow);
      }
      const s = B.lhGlow;
      s.visible = true;
      s.position.copy(lh.lamp);
      s.scale.set(3.2, 3.2, 1);
      s.material.opacity = 0.9;
      const p = this.pls[MAXPL - 1];
      p.position.copy(lh.lamp);
      p.color.set('#ffe7a8');
      p.intensity = 14 * Math.max(0.4, this.dark);
      p.distance = 12;
    } else { B.beam.visible = false; if (B.lhGlow) B.lhGlow.visible = false; }
  }

  animateHome(g, t, B) {
    this.syncFurniture(g.map, g, t);
    if (this.frame % 30 === 1) {
      const c = B.skyCv.getContext('2d');
      const sky = skyColor(g.hour, g.weather);
      const gr = c.createLinearGradient(0, 0, 0, B.skyCv.height);
      gr.addColorStop(0, sky[0]);
      gr.addColorStop(1, sky[1]);
      c.fillStyle = gr;
      c.fillRect(0, 0, B.skyCv.width, B.skyCv.height);
      B.skyTex.needsUpdate = true;
    }
    if (B.stove && this.frame % 4 === 0) {
      const c = B.stove.cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, B.stove.cv.width, B.stove.cv.height);
      c.setTransform(90, 0, 0, 90, 1.1 * 90, 1.85 * 90);
      drawProp(c, B.stove.o, g.season, t);
      B.stove.tex.needsUpdate = true;
      B.stove.mesh.material.emissiveIntensity = 0.12 + this.dark * 0.15;
    }
  }

  // ---------------------------------------------------------------- characters
  syncChars(g, t) {
    const list = [];
    for (const n of g.npcs) if (n.visible && n.map === g.map.kind) list.push(n);
    if (g.mode !== 'title') list.push(g.player);
    const seen = new Set();
    const C = this.CH;
    const camX = this.camera.position.x, camZ = this.camera.position.z;
    for (const o of list) {
      let e = this.chars.get(o);
      if (!e) {
        const cv = canvas(C.w * C.px, C.h * C.px);
        const tex = canvasTex(cv);
        const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.4, alphaToCoverage: true });
        const mesh = new THREE.Mesh(this.charGeo, mat);
        mesh.receiveShadow = true;
        const sh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        this.dyn.add(mesh, sh);
        e = { cv, ctx: cv.getContext('2d'), tex, mat, mesh, sh };
        this.chars.set(o, e);
      }
      seen.add(o);
      e.mesh.visible = e.sh.visible = true;
      // redraw the drawing
      const c = e.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, e.cv.width, e.cv.height);
      c.setTransform(C.px, 0, 0, C.px, C.ax * C.px, C.ay * C.px);
      drawCharacter(c, o.spec, { ...o.pose(t), noShadow: true });
      if (o.bubble && o.bubble.life > 0) drawBubble(c, o.bubble, t);
      e.tex.needsUpdate = true;
      // place it
      const sit = !!o.sit;
      const z = sit ? o.y - 1.1 : o.y;
      const base = (this.mapKind === 'home' ? 0 : this.heightAt(o.x, z)) + (sit ? 0.36 : 0);
      e.mesh.position.set(o.x, base, z);
      e.mesh.rotation.y = Math.atan2(camX - o.x, camZ - z) * 0.85;
      const big = o.spec.species === 'bear' ? 1.15 : o.spec.species === 'mouse' ? 0.85 : 1;
      e.sh.position.set(o.x, base + 0.025, z);
      e.sh.scale.set(0.85 * big, 1, 0.5 * big);
      e.sh.visible = !sit;
    }
    for (const [o, e] of this.chars) if (!seen.has(o)) { e.mesh.visible = e.sh.visible = false; if (o.type === 'npc' && !g.npcs.includes(o)) { this.dropEntry(e); this.chars.delete(o); } }
  }
  dropEntry(e) {
    for (const k of ['mesh', 'sh', 'shadow']) if (e[k]) { this.dyn.remove(e[k]); if (e[k].geometry && e.ownGeo) e[k].geometry.dispose(); }
    if (e.mat && e.ownMat) e.mat.dispose();
    if (e.tex && e.ownTex) e.tex.dispose();
    if (e.mat && e.cv) { e.mat.dispose(); e.tex.dispose(); }
  }

  // ---------------------------------------------------------------- ground things
  spriteMat(key, make, opts = {}) {
    let m = this.texCache.get(key);
    if (!m) {
      const cv = make();
      const tex = canvasTex(cv);
      m = opts.flat
        ? new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
        : new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.4, alphaToCoverage: true });
      this.texCache.set(key, m);
    }
    return m;
  }
  syncItems(g, t) {
    const seen = new Set();
    const island = this.mapKind === 'island';
    if (island) for (const o of g.ground) {
      let e = this.items.get(o);
      if (!e) {
        e = this.makeItem(o, g);
        if (!e) continue;
        this.items.set(o, e);
      }
      seen.add(o);
      e.mesh.visible = true;
    }
    for (const [o, e] of this.items) if (!seen.has(o)) {
      if (!g.ground.includes(o)) { this.dyn.remove(e.mesh); this.items.delete(o); }
      else e.mesh.visible = false;
    }
  }
  makeItem(o, g) {
    const season = g.season;
    const grp = new THREE.Group();
    const base = this.heightAt(o.x, o.y);
    grp.position.set(o.x, base, o.y);
    if (o.type === 'flower' || o.type === 'weed') {
      const key = o.type === 'flower' ? `flower:${o.color}:${o.drop ? 1 : 0}` : 'weed';
      const mat = this.spriteMat(key, () => drawn(0.6, 0.55, 0.3, 0.45, 96, (c) => drawGroundItem(c, o, 0, season)));
      const m = new THREE.Mesh(this.geoCache('flower', () => cutoutGeo(0.6, 0.55, 0.3, 0.45)), mat);
      m.userData.shared = true;
      m.rotation.y = (hash2(Math.round(o.x * 7), Math.round(o.y * 7), 3) - 0.5) * 0.5;
      grp.add(m);
    } else if (o.type === 'dig') {
      const mat = this.spriteMat('dig:' + season, () => drawn(0.6, 0.45, 0.3, 0.22, 96, (c) => drawGroundItem(c, o, 0, season)), { flat: true });
      const m = new THREE.Mesh(this.geoCache('flat:0.6x0.45', () => flatGeo(0.6, 0.45)), mat);
      m.position.y = 0.02;
      grp.add(m);
    } else if (o.type === 'shell' || o.type === 'fruit') {
      const mat = this.spriteMat('item:' + o.item, () => drawn(0.6, 0.6, 0.3, 0.3, 110, (c) => drawGroundItem(c, o, 0, season)));
      const geo = this.geoCache('item', () => { const gg = new THREE.PlaneGeometry(0.6, 0.6); gg.rotateX(-0.9); gg.translate(0, 0.12, 0); return gg; });
      const m = new THREE.Mesh(geo, mat);
      grp.add(m);
      this.addBlob(grp, 0.42, 0.2);
    } else return null;
    this.dyn.add(grp);
    return { mesh: grp };
  }
  geoCache(key, make) {
    this._geo = this._geo || new Map();
    let g = this._geo.get(key);
    if (!g) { g = make(); this._geo.set(key, g); }
    return g;
  }

  syncBugs(g, t) {
    const seen = new Set();
    for (const b of g.bugs) {
      let e = this.bugMeshes.get(b);
      const it = ITEMS[b.id];
      if (!e) {
        const mat = this.spriteMat('bug:' + b.id, () => drawn(0.9, 0.9, 0.45, 0.45, 96, (c) => drawBugSprite(c, { id: b.id, mode: 'crawl', ang: 0, phase: 0, alt: 0 }, 0)), { flat: false });
        const flatMat = this.spriteMat('bugf:' + b.id, () => drawn(0.9, 0.9, 0.45, 0.45, 96, (c) => drawBugSprite(c, { id: b.id, mode: 'crawl', ang: 0, phase: 0, alt: 0 }, 0)), { flat: true });
        const up = new THREE.Mesh(this.geoCache('bugUp', () => { const gg = new THREE.PlaneGeometry(0.9, 0.9); const n = gg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6); return gg; }), mat);
        const flat = new THREE.Mesh(this.geoCache('flat:0.9', () => flatGeo(0.9, 0.9)), flatMat);
        const sh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        this.dyn.add(up, flat, sh);
        e = { up, flat, sh };
        this.bugMeshes.set(b, e);
      }
      seen.add(b);
      const base = this.mapKind === 'home' ? 0 : this.heightAt(b.x, b.y);
      const fly = b.mode === 'fly';
      e.up.visible = fly;
      e.flat.visible = !fly;
      e.sh.visible = fly;
      if (fly) {
        const L = it && it.look;
        const flap = L && (L.kind === 'butterfly' || L.kind === 'moth') ? 0.35 + Math.abs(Math.sin(t * 22 + b.phase)) * 0.65 : 1;
        e.up.position.set(b.x, base + b.alt * PH + 0.1, b.y + 0.18);
        e.up.scale.set(flap, 1, 1);
        e.up.rotation.set(-0.35, 0, -(b.ang || 0) * 0.3);
        e.sh.position.set(b.x, base + 0.03, b.y + 0.18);
        e.sh.scale.set(0.3, 1, 0.14);
      } else {
        e.flat.position.set(b.x, base + 0.03, b.y);
        e.flat.rotation.set(0, -(b.ang || 0), 0);
      }
    }
    for (const [b, e] of this.bugMeshes) if (!seen.has(b)) { this.dyn.remove(e.up, e.flat, e.sh); this.bugMeshes.delete(b); }
  }

  syncFish(g, t, island) {
    const seen = new Set();
    if (island) for (const f of g.fish) {
      let e = this.fishMeshes.get(f);
      if (!e) {
        const key = 'fish:' + f.size;
        let base = this.texCache.get(key);
        if (!base) {
          base = canvasTex(drawn(1.2, 0.6, 0.6, 0.3, 96, (c) => drawFishShadow(c, f.size, 0, 0)));
          this.texCache.set(key, base);
        }
        const mat = new THREE.MeshBasicMaterial({ map: base, transparent: true, depthWrite: false, fog: false });
        const m = new THREE.Mesh(this.geoCache('flat:1.2x0.6', () => flatGeo(1.2, 0.6)), mat);
        m.renderOrder = 2;
        this.dyn.add(m);
        e = { m, mat };
        this.fishMeshes.set(f, e);
      }
      seen.add(f);
      const wig = Math.sin(t * 8 + f.phase) * 0.12;
      e.m.position.set(f.x, WATER_Y + 0.012, f.y);
      e.m.rotation.set(0, -f.ang + wig, 0);
      e.mat.opacity = f.alpha * (0.4 + 0.6 * (1 - this.dark));
    }
    for (const [f, e] of this.fishMeshes) if (!seen.has(f)) { this.dyn.remove(e.m); e.mat.dispose(); this.fishMeshes.delete(f); }
  }

  syncParticles(g, t) {
    const ps = g.particles;
    let n = 0;
    for (const p of ps) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.gy === undefined) p.gy = p.y;
      const gy = p.gy;
      const base = this.mapKind === 'home' ? 0 : this.heightAt(p.x, gy);
      const h = Math.max(0, gy - p.y) * PH;
      if (p.type === 'ripple') {
        const s = this.part(n++, 'ring');
        s.position.set(p.x, WATER_Y + 0.02, gy);
        const r = ((1 - a) * p.size + 0.05) * 2;
        s.scale.set(r, 1, r * 0.8);
        s.material.opacity = a * 0.6;
        continue;
      }
      let tex = 'dot', size = p.size || 0.05, color = '#ffffff', op = a, y = base + h;
      switch (p.type) {
        case 'snowpuff': color = '#fafcff'; size *= 2.2; break;
        case 'leaf': tex = 'leaf'; color = p.color || '#7a9a4a'; size = 0.22; break;
        case 'splash': color = '#e6f5fa'; size *= 2.4; y = WATER_Y + h; break;
        case 'dust': color = p.c ? `rgb(${p.c})` : '#96785a'; size *= 3 * (1.5 - a); op = a * 0.45; break;
        case 'smoke': tex = 'puff'; color = '#dcdce1'; size *= 4 * (2 - a); op = a * 0.5; break;
        case 'heart': tex = 'heart'; size = 0.38; break;
        case 'note': tex = 'note'; size = 0.38; break;
        case 'spark': color = '#fff0b4'; size = 0.1; break;
        case 'dirt': color = p.color && p.color[0] === '#' ? p.color : '#785a3c'; size *= 2.2; break;
      }
      const s = this.part(n++, tex);
      s.position.set(p.x, y, gy + 0.05);
      s.scale.set(size, size, 1);
      s.material.color.set(color);
      s.material.opacity = op;
    }
    for (let i = n; i < this.parts.length; i++) this.parts[i].visible = false;
  }
  part(i, tex) {
    let s = this.parts[i];
    if (!s || (tex === 'ring') !== !!s.userData.ring) {
      if (s) { this.scene.remove(s); s.material.dispose(); }
      if (tex === 'ring') {
        s = new THREE.Mesh(this.geoCache('flat:1', () => flatGeo(1, 1)), new THREE.MeshBasicMaterial({ map: this.ringTex, transparent: true, depthWrite: false }));
        s.userData.ring = true;
        s.renderOrder = 2;
      } else {
        s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ptex[tex], transparent: true, depthWrite: false }));
        s.renderOrder = 4;
      }
      this.scene.add(s);
      this.parts[i] = s;
    }
    if (tex !== 'ring' && s.material.map !== this.ptex[tex]) s.material.map = this.ptex[tex];
    s.visible = true;
    return s;
  }

  syncFishing(g, t) {
    const bob = g.bobber;
    if (!bob || g.map.kind !== 'island') { this.bobber.visible = this.line.visible = false; return; }
    const p = g.player;
    const base = this.heightAt(p.x, p.y);
    const hx = p.x + (p.face === 'left' ? -0.62 : p.face === 'right' ? 0.62 : 0.22);
    const hy = base + (p.face === 'up' ? 1.55 : 1.3) * PH;
    const dip = bob.dip || 0;
    const by = bob.state === 'fly' ? WATER_Y + 0.05 + bob.z * PH : WATER_Y + 0.02 - dip * 0.05;
    this.bobber.visible = true;
    this.bobber.position.set(bob.x, by, bob.y);
    const pos = this.lineGeo.attributes.position;
    const N = pos.count;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1);
      const x = lerp(hx, bob.x, k), z = lerp(p.y, bob.y, k);
      const sag = Math.sin(k * Math.PI) * (bob.state === 'fly' ? 0.1 : 0.35);
      pos.setXYZ(i, x, lerp(hy, by + 0.06, k) - sag, z);
    }
    pos.needsUpdate = true;
    this.line.visible = true;
  }

  syncMarkers(g, t) {
    const m = g.target && g.target.mark && !g.ui.busy ? g.target.mark : null;
    if (m) {
      const base = this.mapKind === 'home' ? 0 : this.heightAt(m.x, m.y);
      this.marker.visible = true;
      this.marker.position.set(m.x, base + m.h * PH + 0.32 + Math.sin(t * 5) * 0.06, m.y);
      this.marker.rotation.y = t * 1.5;
    } else this.marker.visible = false;
    const tm = g.tapMark;
    if (tm && tm.life > 0) {
      const base = this.mapKind === 'home' ? 0 : this.heightAt(tm.x, tm.y);
      const s = 0.7 * (1.2 - tm.life * 0.4);
      this.tapRing.visible = true;
      this.tapRing.position.set(tm.x, base + 0.04, tm.y);
      this.tapRing.scale.set(s, 1, s);
      this.tapRing.material.opacity = tm.life * 0.8;
    } else this.tapRing.visible = false;
  }

  weather(g, t, dt, island) {
    const w = island ? g.weather : null;
    const cx = this.target.x, cz = this.target.z - 3, cy = this.camH;
    const SX = 26, SY = 14, SZ = 30;
    if (w === 'rain') {
      this.rain.visible = true;
      const a = this.rain.geometry.attributes.position;
      this.rainP.forEach((p, i) => {
        p.y -= dt * 1.4 * p.s;
        p.x -= dt * 0.05;
        if (p.y < 0) { p.y += 1; p.x = Math.random(); p.z = Math.random(); }
        if (p.x < 0) p.x += 1;
        const x = cx + (p.x - 0.5) * SX, y = cy + p.y * SY - 1, z = cz + (p.z - 0.5) * SZ;
        a.setXYZ(i * 2, x, y, z);
        a.setXYZ(i * 2 + 1, x + 0.04, y + 0.42 * p.s, z);
      });
      a.needsUpdate = true;
    } else this.rain.visible = false;
    if (w === 'snow') {
      this.snow.visible = true;
      const a = this.snow.geometry.attributes.position;
      this.snowP.forEach((p, i) => {
        p.y -= dt * 0.085 * p.s;
        p.x += Math.sin(t * 0.8 + p.k) * dt * 0.01;
        if (p.y < 0) { p.y += 1; p.x = Math.random(); p.z = Math.random(); }
        p.x = (p.x + 1) % 1;
        a.setXYZ(i, cx + (p.x - 0.5) * SX, cy + p.y * SY - 1, cz + (p.z - 0.5) * SZ);
      });
      a.needsUpdate = true;
      this.snow.material.opacity = 0.55 + 0.4 * (1 - this.dark * 0.6);
    } else this.snow.visible = false;
  }
}

// WebGL is required for the 3D view; the flat renderer remains as a fallback.
export function canUse3D() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch (e) {
    return false;
  }
}
