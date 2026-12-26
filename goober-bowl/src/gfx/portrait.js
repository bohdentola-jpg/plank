// Renders a head-and-shoulders picture of any character, cached.
import * as THREE from 'three';
import { App } from '../core/app.js';
import { Character } from './character.js';
import { FACES } from './anim.js';
import { studioEnv } from './env.js';

const cache = new Map(); let sc, cam, rt, env; const SZ = 300;
export const CIV = (a = '#ff6b4a', b = '#3f5fb8', o = {}) => ({ jersey: a, pants: b, sock: '#fff', shoe: '#3a3350', glove: '#fff', helmet: a, mask: '#ddd', trim: '#ffffff', accent: b, number: '#fff', style: 'plain', sleeve: 'plain', ...o });
export function portrait(who, face = 'normal') {
  if (!who?.dna || !App.r) return null; const key = who.dna.id + (who.uni?.jersey ?? '') + (who.uni?.style ?? '') + (who.opt?.helmet ? 'h' : '') + (who.opt?.extras ?? []).join() + (who.opt?.build ?? '') + face; if (cache.has(key)) return cache.get(key);
  if (!sc) { sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, .1, 20); rt = new THREE.WebGLRenderTarget(SZ, SZ, { samples: 4, type: THREE.HalfFloatType }); sc.add(new THREE.HemisphereLight('#e6f0ff', '#8a78a8', 1.1)); const k = new THREE.DirectionalLight('#fff0d8', 2.4); k.position.set(2, 3, 4); sc.add(k); const f = new THREE.DirectionalLight('#8fb0ff', 1.1); f.position.set(-4, 1, -2); sc.add(f); env = studioEnv(); sc.environment = env; }
  const c = new Character(who.dna, who.uni ?? CIV(), { civ: true, ...who.opt }); c.anim.face = FACES[face] ?? FACES.normal; for (let i = 0; i < 12; i++) { c.anim.blink = 2; c.update(.05, 1); } c.root.rotation.y = .32; sc.add(c.root);
  const y = c.D.HC[1] * c.scale, r = c.D.hr * c.scale; cam.position.set(0, y + r * .15, r * 9.2); cam.lookAt(0, y - r * .12, 0); const R = App.r, old = R.getRenderTarget(), cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), tm = R.toneMapping; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); const sh = R.shadowMap.enabled; R.shadowMap.enabled = false; R.render(sc, cam); R.shadowMap.enabled = sh; const buf = new Uint16Array(SZ * SZ * 4); R.readRenderTargetPixels(rt, 0, 0, SZ, SZ, buf); R.setRenderTarget(old); R.setClearColor(cc, ca); R.toneMapping = tm; sc.remove(c.root); c.dispose();
  const cv = document.createElement('canvas'); cv.width = cv.height = SZ; const ctx = cv.getContext('2d'), im = ctx.createImageData(SZ, SZ), H = THREE.DataUtils.fromHalfFloat; const g = v => { v = Math.min(1, Math.max(0, v)); return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); };
  for (let yy = 0; yy < SZ; yy++) for (let x = 0; x < SZ; x++) { const a = ((SZ - 1 - yy) * SZ + x) * 4, b = (yy * SZ + x) * 4, al = H(buf[a + 3]); if (al > 0) { im.data[b] = g(H(buf[a]) / al); im.data[b + 1] = g(H(buf[a + 1]) / al); im.data[b + 2] = g(H(buf[a + 2]) / al); } im.data[b + 3] = Math.min(255, al * 255); } ctx.putImageData(im, 0, 0); if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, cv); return cv;
}
export const portraitURL = (who, face) => portrait(who, face)?.toDataURL() ?? '';
