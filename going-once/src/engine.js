// Renderer, loop, camera rig, tweens, pointer helpers.
import * as THREE from 'three';
import { clamp, damp, easeInOut, isTouch } from './util.js';
import { allMaterials } from './kit.js';

class Rig {
  constructor(cam) {
    this.cam = cam;
    this.pos = new THREE.Vector3(0, 1.7, 6);
    this.look = new THREE.Vector3(0, 1.2, 0);
    this.fov = 50;
    this.anim = null;
    this.shake = 0;
    this.offYaw = 0;
    this.offPitch = 0;
    this.shift = 0; // px the picture is nudged up (room for the bottom panel)
    this.shiftTarget = 0;
  }
  set(pos, look, fov) {
    this.anim = null;
    this.pos.copy(pos);
    this.look.copy(look);
    if (fov) this.fov = fov;
  }
  to(pos, look, dur = 1.2, fov = null, ease = easeInOut) {
    return new Promise((res) => {
      this.anim = { p0: this.pos.clone(), l0: this.look.clone(), f0: this.fov, p1: pos.clone(), l1: look.clone(), f1: fov ?? this.fov, t: 0, dur, ease, res };
    });
  }
  update(dt, aspect) {
    if (this.anim) {
      const a = this.anim;
      a.t += dt;
      const k = a.ease(clamp(a.t / a.dur, 0, 1));
      this.pos.lerpVectors(a.p0, a.p1, k);
      this.look.lerpVectors(a.l0, a.l1, k);
      this.fov = a.f0 + (a.f1 - a.f0) * k;
      if (a.t >= a.dur) {
        this.anim = null;
        a.res();
      }
    }
    const c = this.cam;
    c.position.copy(this.pos);
    if (this.shake > 0) {
      c.position.x += (Math.random() - 0.5) * this.shake;
      c.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 0.5);
    }
    c.lookAt(this.look);
    if (this.offYaw || this.offPitch) {
      c.rotateY(this.offYaw);
      c.rotateX(this.offPitch);
    }
    // keep horizontal framing on tall screens
    const hBase = 2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * 1.6);
    let v = this.fov;
    if (aspect < 1.6) v = (2 * Math.atan(Math.tan(hBase / 2) / aspect) * 180) / Math.PI;
    v = Math.min(v, aspect < 0.8 ? 92 : 80);
    if (Math.abs(c.fov - v) > 0.01) {
      c.fov = v;
      c.updateProjectionMatrix();
    }
    const sh = damp(this.shift, this.shiftTarget, 5, dt);
    this.shift = Math.abs(sh - this.shiftTarget) < 0.3 ? this.shiftTarget : sh;
    if (this.shift) c.setViewOffset(E.w, E.h, 0, this.shift, E.w, E.h);
    else if (c.view?.enabled) c.clearViewOffset();
  }
}

export const E = {
  renderer: null,
  camera: null,
  scene: null,
  rig: null,
  tweens: [],
  hooks: new Set(),
  t: 0,
  dt: 0,
  paused: false,
  quality: 1,
  envTex: null,
  slowFrames: 0,
  maxDt: 0.05,

  init(holder) {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.dprMax = isTouch() ? 1.75 : 2;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.dprMax));
    holder.appendChild(r.domElement);
    this.renderer = r;
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
    this.rig = new Rig(this.camera);
    this.scene = new THREE.Scene();
    this.holder = holder;
    this.makeEnv();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(holder);
    this.resize();
    this.clock = new THREE.Clock();
    const loop = () => {
      requestAnimationFrame(loop);
      this.frame();
    };
    loop();
  },

  // soft studio environment so metals and glossy plastic read correctly
  makeEnv() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const s = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: '#8a8580' }));
    s.add(sky);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    top.position.y = 6;
    top.rotation.x = Math.PI / 2;
    s.add(top);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ color: '#ffe2bd' }));
    side.position.set(7, 2, 0);
    side.rotation.y = -Math.PI / 2;
    s.add(side);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: '#3a3632' }));
    floor.position.y = -3;
    floor.rotation.x = -Math.PI / 2;
    s.add(floor);
    this.envTex = pm.fromScene(s, 0.04).texture;
    pm.dispose();
  },

  setEnvIntensity(k) {
    for (const m of allMaterials()) if (m.isMeshStandardMaterial) m.envMapIntensity = k;
    this.envK = k;
  },

  setScene(scene) {
    this.scene = scene;
    scene.environment = this.envTex;
  },

  resize() {
    const w = this.holder.clientWidth || innerWidth, h = this.holder.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.w = w;
    this.h = h;
  },

  frame() {
    // a race is running on top (Midnight Frequency gets the whole GPU)
    if (this.paused) {
      this.clock.getDelta();
      return;
    }
    let dt = Math.min(this.maxDt, this.clock.getDelta());
    this.dt = dt;
    this.t += dt;
    // adaptive resolution: drop pixel ratio if we're struggling
    if (dt > 0.045) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames > 40 && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() - 0.25));
      this.resize();
      this.slowFrames = 0;
    }
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const k = clamp(tw.t / tw.dur, 0, 1);
      tw.fn(tw.ease ? tw.ease(k) : k, k);
      if (k >= 1) {
        this.tweens.splice(i, 1);
        tw.res();
      }
    }
    for (const h of this.hooks) h(dt);
    this.rig.update(dt, this.camera.aspect);
    this.renderer.render(this.scene, this.camera);
  },

  tween(dur, fn, ease = null) {
    return new Promise((res) => {
      if (dur <= 0) {
        fn(1, 1);
        res();
        return;
      }
      this.tweens.push({ t: 0, dur, fn, ease, res });
    });
  },

  wait(sec) {
    return this.tween(sec, () => {});
  },

  hook(fn) {
    this.hooks.add(fn);
    return () => this.hooks.delete(fn);
  },

  ray(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(v, this.camera);
    return rc;
  },

  // world → screen (css px). Returns null when behind camera.
  project(v3) {
    const p = v3.clone().project(this.camera);
    if (p.z > 1) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height, z: p.z };
  },
};
