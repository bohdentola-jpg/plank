import * as THREE from 'three';
import { Pipeline } from '../src/gfx/pipeline.js';
import { Sky } from '../src/gfx/sky.js';
import { initMaterials } from '../src/gfx/materials.js';
import { initGuns, makeGun } from '../src/models/guns.js';
import { PEOPLE, humanGeometry, humanMat, BONES, PARENT, BIND } from '../src/models/human.js';
const q = new URLSearchParams(location.search), pipe = new Pipeline(document.getElementById('c')); pipe.setQuality('high'); initMaterials(pipe.r, 512); initGuns(pipe.r);
const scene = new THREE.Scene(), sky = new Sky(pipe.r, scene); sky.set(q.get('sky') || 'golden', { az: +(q.get('az') || 200), el: 28 }); sky.shadows(2048, 4); scene.fog.near = 0; sky.dome.visible = false; scene.background = new THREE.Color(.10, .11, .12);
const cam = new THREE.PerspectiveCamera(+(q.get('fov') || 30), innerWidth / innerHeight, .02, 60);
const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: .8 })); floor.receiveShadow = true; scene.add(floor);
const ids = (q.get('p') || 'hero').split(','), Q = +(q.get('q') ?? 1), t0 = performance.now(), info = {};
const Rig = q.has('pose') ? (await import('../src/anim/rig.js')).Rig : null;
ids.forEach((id, i) => {
  const o = PEOPLE[id], x = (i - (ids.length - 1) / 2) * (+q.get('s') || 1.0);
  if (Rig) { const r = new Rig(o, { q: Q, renderer: pipe.r }); r.group.position.set(x, 0, 0); r.yaw = +(q.get('yaw') || 0); scene.add(r.group); r.demo(q.get('pose').split(',')[i % q.get('pose').split(',').length], makeGun, (q.get('g') || 'warden,volk').split(',')[i % 2]); info[id] = r.mesh.geometry.index.count / 3; return; }
  const g = humanGeometry(o, Q), m = new THREE.Mesh(g, humanMat(o, { value: new THREE.Vector4(0, 0, 0, 1) }, pipe.r)); m.position.x = x; m.rotation.y = +(q.get('yaw') || 0); m.castShadow = m.receiveShadow = true; scene.add(m); info[id] = g.index.count / 3; });
info.ms = performance.now() - t0 | 0; const c = (q.get('cam') || '0,1.1,-4').split(',').map(Number), a = (q.get('at') || '0,.95,0').split(',').map(Number); cam.position.set(...c); cam.lookAt(...a); cam.updateMatrixWorld(); const f = new THREE.Vector3(); cam.getWorldDirection(f); sky.follow(new THREE.Vector3(0, 1, 0), f); pipe.fx.vig = 0; for (let i = 0; i < 3; i++) pipe.render(scene, cam, null, null, sky, .016); window.info = info; window.ready = 1;
