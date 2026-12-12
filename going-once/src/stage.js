// A small second renderer: spins found items under nice light, and makes
// thumbnails for lists.
import * as THREE from 'three';
import { buildModel } from './models.js';
import { disposeTree, blob } from './kit.js';

let R = null, scene, cam, holder, pivot, current = null, spin = 0, drag = null, raf = 0, ring;
const thumbCache = new Map();

function init(envTex) {
  const canvas = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.1;
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(R);
  // rebuild a matching env here (textures can't cross contexts)
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: '#77726c' })));
  const top = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  top.position.y = 6;
  top.rotation.x = Math.PI / 2;
  s.add(top);
  const key = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#ffe0b8' }));
  key.position.set(6, 3, 4);
  key.lookAt(0, 0, 0);
  s.add(key);
  scene.environment = pm.fromScene(s, 0.04).texture;
  pm.dispose();
  cam = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  scene.add(new THREE.HemisphereLight('#fff5e6', '#3a3028', 0.8));
  const k = new THREE.DirectionalLight('#fff0dc', 2.6);
  k.position.set(2, 4, 3);
  k.castShadow = true;
  k.shadow.mapSize.set(1024, 1024);
  const sc = k.shadow.camera;
  sc.left = sc.bottom = -1.5;
  sc.right = sc.top = 1.5;
  scene.add(k);
  const rim = new THREE.DirectionalLight('#bcd4ff', 1.6);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  // floor disc
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.05, 48), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6 }));
  disc.position.y = -0.025;
  disc.receiveShadow = true;
  scene.add(disc);
  ring = disc;
  pivot = new THREE.Group();
  scene.add(pivot);
}

function fit(obj) {
  const bb = new THREE.Box3().setFromObject(obj);
  const size = bb.getSize(new THREE.Vector3());
  const c = bb.getCenter(new THREE.Vector3());
  const m = Math.max(size.x, size.y * 1.1, size.z);
  const s = 0.95 / m;
  obj.scale.setScalar(s);
  obj.position.set(-c.x * s, -bb.min.y * s, -c.z * s);
  return size.y * s;
}

function aim(h) {
  cam.position.set(0, 0.55 + h * 0.4, 2.35);
  cam.lookAt(0, h * 0.42, 0);
}

export const Stage = {
  // mount the live view into an element
  show(el, modelKey, mp) {
    if (!R) init();
    holder = el;
    el.appendChild(R.domElement);
    this.set(modelKey, mp);
    const resize = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 300;
      R.setSize(w, h, false);
      R.domElement.style.width = '100%';
      R.domElement.style.height = '100%';
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    resize();
    this.ro = new ResizeObserver(resize);
    this.ro.observe(el);
    const c = R.domElement;
    c.style.touchAction = 'none';
    c.onpointerdown = (e) => { drag = { x: e.clientX, v: 0 }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.x = e.clientX;
      drag.v = dx * 0.01;
      pivot.rotation.y += dx * 0.01;
    };
    c.onpointerup = () => { if (drag) spin = drag.v * 30; drag = null; };
    let last = performance.now();
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag) {
        spin += (0.6 - spin) * Math.min(1, dt * 2);
        pivot.rotation.y += spin * dt;
      }
      pivot.position.y = Math.sin(now / 900) * 0.01;
      R.render(scene, cam);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  },

  set(modelKey, mp) {
    if (current) {
      pivot.remove(current);
      disposeTree(current);
    }
    current = buildModel(modelKey, mp);
    const h = fit(current);
    pivot.add(current);
    pivot.rotation.y = -0.6;
    spin = 3;
    aim(h);
  },

  hide() {
    cancelAnimationFrame(raf);
    this.ro?.disconnect();
    if (R?.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
  },

  // a still image (data URL) of a model, cached by key
  thumb(modelKey, mp, size = 160) {
    const k = modelKey + JSON.stringify(mp || {});
    if (thumbCache.has(k)) return thumbCache.get(k);
    if (!R) init();
    const prevParent = R.domElement.parentNode;
    const live = !!prevParent;
    const old = current;
    if (old) pivot.remove(old);
    const m = buildModel(modelKey, mp);
    const h = fit(m);
    pivot.add(m);
    const ry = pivot.rotation.y;
    pivot.rotation.y = -0.65;
    aim(h);
    const ps = R.getPixelRatio();
    const prevSize = R.getSize(new THREE.Vector2());
    R.setPixelRatio(1);
    R.setSize(size, size, false);
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    ring.visible = false;
    R.render(scene, cam);
    const url = R.domElement.toDataURL('image/png');
    ring.visible = true;
    pivot.remove(m);
    disposeTree(m);
    pivot.rotation.y = ry;
    R.setPixelRatio(ps);
    if (live) {
      R.setSize(prevSize.x, prevSize.y, false);
      cam.aspect = prevSize.x / prevSize.y;
      cam.updateProjectionMatrix();
    }
    if (old) {
      pivot.add(old);
      aim(fit(old));
    }
    thumbCache.set(k, url);
    return url;
  },
};
