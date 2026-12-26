// Renderer, post-processing, scene switching and the main loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { UI } from '../ui.js';
import { S } from './save.js';

const Grade = { uniforms: { tDiffuse: { value: null }, uV: { value: .28 }, uS: { value: 1.08 }, uT: { value: 0 }, uF: { value: new THREE.Vector4(1, 1, 1, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v;uniform sampler2D tDiffuse;uniform float uV,uS,uT;uniform vec4 uF;void main(){vec4 c=texture2D(tDiffuse,v);float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(vec3(l),c.rgb,uS);c.rgb=mix(c.rgb,c.rgb*c.rgb*(3.-2.*c.rgb),.16);vec2 q=v-.5;c.rgb*=1.-dot(q,q)*uV;c.rgb=mix(c.rgb,uF.rgb,uF.a);gl_FragColor=c;}' };
export const App = {
  scene: null, t: 0, dt: 0, slow: 1, shake: 0, paused: false, flash: new THREE.Vector4(1, 1, 1, 0),
  init() {
    const cv = document.getElementById('gl'); const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; this.pm = new THREE.PMREMGenerator(r); this.blank = new THREE.Scene(); this.cam0 = new THREE.PerspectiveCamera();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(r, this.rt); this.rp = new RenderPass(this.blank, this.cam0); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .35, .6, .92); this.grade = new ShaderPass(Grade); this.comp.addPass(this.rp); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.comp.addPass(this.grade);
    addEventListener('resize', () => this.size()); this.size(); Input.init(); const un = () => Sound.unlock(); for (const e of ['pointerdown', 'keydown', 'mousemove']) addEventListener(e, un); this._un = un;
    this.wipeEl = document.createElement('div'); this.wipeEl.id = 'wipe'; this.wipeEl.innerHTML = '<svg viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice"><defs><mask id="wm"><rect x="-400" y="-400" width="800" height="800" fill="#fff"/><g id="wh" transform="scale(20)"><path d="M-62 0Q0-46 62 0Q0 46-62 0Z" fill="#000" transform="rotate(-24)"/></g></mask></defs><rect x="-400" y="-400" width="800" height="800" fill="#160f38" mask="url(#wm)"/><g id="wt" opacity="0"><text y="8" text-anchor="middle"></text></g></svg>'; document.body.append(this.wipeEl);
    this.last = performance.now(); const loop = now => { requestAnimationFrame(loop); if (!this.manual) this.watch((now - this.last) / 1000), this.frame(Math.min(.05, (now - this.last) / 1000)); this.last = now; }; requestAnimationFrame(loop);
  },
  // test hook: advance n frames without drawing, then draw once
  step(n = 1, dt = 1 / 30) { this.manual = true; this.skip = true; for (let i = 0; i < n; i++) this.frame(dt); this.skip = false; this.render(); },
  get q() { return { low: 0, med: 1, high: 2 }[S.set.quality] ?? 2; },
  // quietly lowers the render resolution when a machine can't keep up
  res: 1, slowT: 0,
  watch(real) { if (this.busy2 || document.hidden || real > .4) { this.slowT = 0; return; } this.slowT = Math.max(0, this.slowT + (real > 1 / 42 ? real : -real * 1.5)); if (this.slowT > 2.5 && this.res > .5) { this.res = Math.max(.5, this.res - .17); this.slowT = 0; this.size(); } },
  size() { const w = innerWidth, h = innerHeight, q = this.q; this.r.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 1.75][q]) * this.res); this.r.setSize(w, h); this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); if (this.scene?.cam) { this.scene.cam.aspect = w / h; this.scene.cam.updateProjectionMatrix(); } this.scene?.resize?.(); document.documentElement.style.setProperty('--u', Math.min(w / 1600, h / 900) + 'px'); },
  frame(dt) {
    Input.poll(dt); if (Input.device === 'pad') { Sound.unlock(); } document.body.classList.toggle('pad', Input.device === 'pad'); this.t += dt; const d = dt * this.slow; this.dt = d; UI.update(dt);
    if (this.scene && !this.busy) { try { this.scene.update?.(this.paused ? 0 : d, dt); } catch (e) { console.error(e); this.err = e; } } Sound.tick(); if (!this.skip) this.render(); Input.endFrame();
  },
  render() {
    const s = this.scene; if (!s?.three || s.noRender) return; const cam = s.cam; if (this.shake > .001 && S.set.shake) { this.shake *= Math.exp(-7 * .016); this._sp = cam.position.clone(); cam.position.x += (Math.random() - .5) * this.shake; cam.position.y += (Math.random() - .5) * this.shake; }
    this.flash.w = Math.max(0, this.flash.w - .035); this.grade.uniforms.uF.value.copy(this.flash); this.grade.uniforms.uV.value = s.vignette ?? .3; const b = s.bloom ?? .35; this.r.toneMappingExposure = s.exposure ?? 1;
    if (this.q > 0) { this.rp.scene = s.three; this.rp.camera = cam; this.bloom.enabled = b > 0; this.bloom.strength = b; this.bloom.threshold = s.bloomT ?? .92; this.comp.render(); } else this.r.render(s.three, cam);
    if (this._sp) { cam.position.copy(this._sp); this._sp = null; }
  },
  doFlash(c = '#ffffff', a = .7) { const k = new THREE.Color(c); this.flash.set(k.r, k.g, k.b, a); },
  // football-shaped iris wipe between scenes
  async wipe(out, label = '') { const g = this.wipeEl.querySelector('#wh'), tx = this.wipeEl.querySelector('#wt'), T = out ? 340 : 420; tx.querySelector('text').textContent = label; this.wipeEl.style.display = 'block'; const t0 = performance.now(); if (out) Sound.sfx('whoosh'); await new Promise(res => { const f = () => { const u = Math.min(1, (performance.now() - t0) / T), e = out ? (1 - u) ** 2 : u * u; g.setAttribute('transform', `scale(${e * 5.2}) rotate(${e * 60})`); tx.setAttribute('opacity', label ? (out ? u : 1 - u * 2) : 0); u < 1 ? requestAnimationFrame(f) : res(); }; f(); }); if (!out) this.wipeEl.style.display = 'none'; },
  async go(make, label) { if (this.busy2) return; this.busy2 = true; await this.wipe(true, label); this.busy = true; this.paused = false; this.slow = 1; this.shake = 0; await new Promise(r => setTimeout(r, 30)); try { this.scene?.exit?.(); this.disposeScene(this.scene?.three); UI.clear(); const s = await make(); this.scene = s; if (s.cam) { s.cam.aspect = innerWidth / innerHeight; s.cam.updateProjectionMatrix(); } await s.enter?.(); s.update?.(.001, .001); this.render(); } catch (e) { console.error(e); this.err = e; } this.busy = false; await this.wipe(false, label); this.busy2 = false; this.scene.ready?.(); },
  disposeScene(sc) { sc?.traverse(o => { if (o.isSkinnedMesh) return; if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) { if (x.map && !x.map.userData?.keep) x.map.dispose(); x.dispose(); } }); if (sc?.environment && !this.scene?.keepEnv) sc.environment.dispose(); },
};
