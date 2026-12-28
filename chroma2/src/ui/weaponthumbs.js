// Weapon thumbnails for the shop, pickers and collection: the real in-hand
// model rendered once into an offscreen target with the game's renderer, then
// kept as a data URL for the session. <img data-thumb="id"> elements anywhere
// in the page are filled in as their thumbnails finish.
import * as THREE from 'three';
import { buildWeaponModel } from '../actors/character.js';
import { WEAPONS } from '../actors/weapons.js';

const CACHE = new Map();
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
let inst = null;

class WeaponThumbs {
  constructor(renderer) {
    this.r = renderer;
    const S = this.size = 144;
    this.queue = []; this.waiting = new Set();
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xfff4e8, 0x6a5f80, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(2, 4, 3); this.scene.add(d);
    const d2 = new THREE.DirectionalLight(0xffd9f0, 0.9); d2.position.set(-3, 1, -2); this.scene.add(d2);
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.02, 50);
    this.rt = new THREE.WebGLRenderTarget(S * 2, S * 2, { type: THREE.FloatType });
    this.buf = new Float32Array(S * S * 16);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = S;
    this.ink = new THREE.Color('#ff2e88');
  }
  get(id) {
    const v = CACHE.get(id);
    if (v) return v;
    if (!this.waiting.has(id) && WEAPONS[id]) { this.waiting.add(id); this.queue.push(id); }
    return null;
  }
  pump(n = 2) {
    const done = [];
    while (n-- > 0 && this.queue.length) {
      const id = this.queue.shift();
      this.waiting.delete(id);
      try { CACHE.set(id, this.render(id)); } catch (e) { console.warn('weapon thumb', id, e); CACHE.set(id, BLANK); }
      done.push(id);
    }
    return done;
  }
  render(id) {
    const def = WEAPONS[id];
    const m = buildWeaponModel(id, this.ink, def.type);
    const can = m.getObjectByName('canopy'); if (can) can.scale.set(0.6, 0.6, 1);
    const ar = m.getObjectByName('arrow'); if (ar) ar.visible = true;
    // lay it on its side, barrel pointing right, slightly toward the camera
    m.rotation.set(0.25, -Math.PI / 2 + 0.35, 0);
    if (def.type === 'slosher') m.rotation.set(0.2, -0.6, 0);
    if (def.type === 'ringer') m.rotation.set(0.1, -0.9, 0);
    this.scene.add(m);
    m.updateMatrixWorld(true);
    const sph = new THREE.Box3().setFromObject(m).getBoundingSphere(new THREE.Sphere());
    const dist = Math.max(0.08, sph.radius) / Math.sin(THREE.MathUtils.degToRad(this.cam.fov / 2)) * 1.02;
    this.cam.position.copy(sph.center).add(new THREE.Vector3(0, 0.12, 1).normalize().multiplyScalar(dist));
    this.cam.lookAt(sph.center);
    const r = this.r;
    const prevRT = r.getRenderTarget(), prevC = r.getClearColor(new THREE.Color()), prevA = r.getClearAlpha();
    const prevShadow = r.shadowMap.enabled;
    r.shadowMap.enabled = false;
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear();
    r.render(this.scene, this.cam);
    const S = this.size, out = this.canvas.getContext('2d'), img = out.createImageData(S, S);
    let ok = true;
    try { r.readRenderTargetPixels(this.rt, 0, 0, S * 2, S * 2, this.buf); } catch { ok = false; }
    r.setRenderTarget(prevRT); r.setClearColor(prevC, prevA); r.shadowMap.enabled = prevShadow;
    this.scene.remove(m);
    m.traverse((o) => { for (const mt of o.userData?.inkMats || []) mt.dispose(); });
    if (!ok) return BLANK;
    const tm = (v) => { v *= 1.05; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
    const B = this.buf, W2 = S * 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let r0 = 0, g0 = 0, b0 = 0, a0 = 0;
      for (let k = 0; k < 4; k++) {
        const i = (((S - 1 - y) * 2 + (k >> 1)) * W2 + x * 2 + (k & 1)) * 4;
        const a = Math.min(1, Math.max(0, B[i + 3]));
        r0 += B[i] * a; g0 += B[i + 1] * a; b0 += B[i + 2] * a; a0 += a;
      }
      const o = (y * S + x) * 4, inv = a0 > 0 ? 1 / a0 : 0;
      img.data[o] = tm(r0 * inv) * 255; img.data[o + 1] = tm(g0 * inv) * 255; img.data[o + 2] = tm(b0 * inv) * 255;
      img.data[o + 3] = (a0 / 4) * 255;
    }
    out.putImageData(img, 0, 0);
    return this.canvas.toDataURL('image/png');
  }
}

// <img> markup for a weapon (filled in now if cached, later otherwise)
export function thumbImg(app, id, cls = 'wthumb') {
  if (!inst && app?.renderer) inst = new WeaponThumbs(app.renderer);
  const src = inst?.get(id);
  return `<img class="${cls}${src ? ' ready' : ''}" data-thumb="${id}" src="${src || BLANK}" alt="">`;
}

// keep rendering queued thumbnails while `node` is in the page
export function pumpThumbs(node) {
  if (!inst) return;
  const iv = setInterval(() => {
    if (!node.isConnected) { clearInterval(iv); return; }
    const done = inst.pump(2);
    for (const id of done) {
      const src = CACHE.get(id);
      document.querySelectorAll(`img[data-thumb="${id}"]`).forEach((im) => { im.src = src; im.classList.add('ready'); });
    }
    if (!inst.queue.length) clearInterval(iv);
  }, 60);
}
