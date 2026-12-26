// dev-only: character sheet
import * as THREE from 'three';
import { SPECIES, CREW, PEOPLE } from './data/species.js';
import { Character } from './gfx/character.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const cv = document.getElementById('gl'), W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.1;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#8fd0f5');
const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
const sun = new THREE.DirectionalLight('#fff2d8', 2.1); sun.position.set(-6, 10, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10 }); sc.add(sun, new THREE.HemisphereLight('#cfe8ff', '#7ba05a', .5));
const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#6fb646', roughness: 1 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; sc.add(g);
const cam = new THREE.PerspectiveCamera(28, W / H, .1, 200);
const U = { jersey: '#d8343f', pants: '#f4f4f4', sock: '#d8343f', shoe: '#22304a', glove: '#22304a', helmet: '#d8343f', mask: '#dfe6ee', trim: '#ffffff', accent: '#22304a', number: '#ffffff' };
let list = []; window.__err = null;
window.show = (mode, a = 0, b = 99, opt = {}) => {
  list.forEach(c => c.dispose()); list = []; const t0 = performance.now();
  const src = mode === 'crew' ? CREW.map(c => [c.dna, { number: c.num, name: c.name, build: c.build }]) : mode === 'people' ? Object.values(PEOPLE).map(p => [p.dna, { civ: 1 }]) : Object.values(SPECIES).map((s, i) => [s, { number: i + 1, name: s.id }]);
  const sel = src.slice(a, b), cols = opt.cols ?? sel.length;
  sel.forEach(([d, o], i) => { const c = new Character(d, U, { helmet: opt.helmet, team: opt.helmet ? { id: 't', icon: 'bolt', uni: U } : null, ...o, ...opt.o }); c.root.position.set((i % cols - (cols - 1) / 2) * 1.55, 0, -Math.floor(i / cols) * 2.4); c.root.rotation.y = opt.yaw ?? 0; if (opt.clip) { c.anim.play(opt.clip, { hold: true }); } if (opt.speed) { c.anim.speed = opt.speed; c.anim.phase = i * .11; c.anim.carry = opt.carry; } if (opt.stance) c.anim.stance = opt.stance; sc.add(c.root); list.push(c); });
  cam.position.set(opt.cx ?? 0, opt.cy ?? 2.2, opt.cz ?? 12); cam.lookAt(opt.cx ?? 0, opt.ly ?? 1, 0); const t = opt.t ?? .5; for (let k = 0; k < 20; k++) list.forEach(c => c.update(t / 20, k * t / 20)); r.render(sc, cam); return performance.now() - t0;
};
Promise.all([document.fonts.load('20px Chango'),document.fonts.load('700 20px Fredoka')]).then(() => window.ready = true);
