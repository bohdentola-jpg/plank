import * as THREE from 'three';
import { ARENA, swipe } from './physics.js';
import { Match } from './match.js';
import { LEVELS } from './ai.js';
import { PATTERNS, FINISHES, PRESETS, STAR_BALL } from './skins.js';
import { Ball } from './balls.js';
import { buildArena } from './arena.js';
import { sfx, unlock, setSound } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const rand = (a) => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------------ saved data
const KEY = 'goalball.v1';
const save = Object.assign({ name: '', ball: 'football', level: 'medium', sound: true, custom: [], won: 0, lost: 0, streak: 0, best: 0, taught: false },
  (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
const allBalls = () => [...save.custom, ...PRESETS];
const myBall = () => allBalls().find((b) => b.id === save.ball) || PRESETS[0];
const myName = () => save.name.trim() || 'YOU';

// ----------------------------------------------------------------------- stage
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, 1, 0.1, 400);

function studio(r) {               // soft-box reflections for glossy balls
  const s = new THREE.Scene(), box = (c, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m);
  };
  box(new THREE.Color(0.62, 0.62, 0.64), 40, 40, 40, 0, 10, 0);
  box(new THREE.Color(0.16, 0.12, 0.1), 38, 0.5, 38, 0, -6, 0);
  box(new THREE.Color(5, 5, 5), 9, 0.3, 9, -6, 15, 4); box(new THREE.Color(3, 3, 3.2), 0.3, 6, 12, 16, 9, 0); box(new THREE.Color(2.4, 2.4, 2.4), 14, 4, 0.3, 0, 9, 17);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}
const env = studio(renderer);
function lights(s, shadow) {
  s.add(new THREE.HemisphereLight('#ffffff', '#b9a9a0', 2.05));
  const sun = new THREE.DirectionalLight('#fffaf0', 1.75);
  sun.position.set(-7, 26, -7);
  if (shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 2, far: 60 });
  }
  s.add(sun); return sun;
}
const sun = lights(scene, true);
const arena = buildArena();
scene.add(arena.group);

const meBall = new Ball(env), cpuBall = new Ball(env), starBall = new Ball(env, true).wear(STAR_BALL);
scene.add(meBall.mesh, cpuBall.mesh, starBall.mesh);

// Impact flashes.
const flashTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
  const f = g.createRadialGradient(0, 0, 2, 0, 0, 62); f.addColorStop(0, '#fff'); f.addColorStop(0.35, '#fff'); f.addColorStop(1, 'rgba(255,190,190,0)');
  g.fillStyle = f; g.beginPath();
  for (let i = 0; i < 26; i++) { const r = i % 2 ? 15 : 36 + ((i * 37) % 26), a = i / 26 * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const flashes = Array.from({ length: 6 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthTest: false })); s.visible = false; s.renderOrder = 9; scene.add(s); return { s, t: 0, k: 1 }; });
const bitGeo = new THREE.BoxGeometry(0.05, 0.05, 0.34), bitMat = new THREE.MeshBasicMaterial({ color: '#fff3ea', transparent: true, opacity: 0.85 });
const bits = Array.from({ length: 36 }, () => { const m = new THREE.Mesh(bitGeo, bitMat); m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), t: 0 }; });
let fi = 0, bi = 0;
function flash(at, power) {
  const f = flashes[fi++ % flashes.length]; f.s.position.set(...at); f.s.material.rotation = Math.random() * 6; f.t = 0.2; f.k = 1.1 + power * 2.2; f.s.visible = true;
  for (let i = 0; i < 3 + power * 7; i++) {
    const b = bits[bi++ % bits.length], a = Math.random() * 6.28; b.m.position.set(...at); b.v.set(Math.cos(a), 0.5 + Math.random(), Math.sin(a)).multiplyScalar(4 + power * 7); b.t = 0.28; b.m.visible = true;
  }
}
function updateFx(dt) {
  for (const f of flashes) if (f.s.visible) { f.t -= dt; const q = clamp(f.t / 0.2, 0, 1); f.s.scale.setScalar(f.k * (1.15 - q * 0.6)); f.s.material.opacity = q ** 0.6; if (f.t <= 0) f.s.visible = false; }
  for (const b of bits) if (b.m.visible) { b.t -= dt; b.v.y -= 20 * dt; b.m.position.addScaledVector(b.v, dt); b.m.lookAt(b.m.position.x + b.v.x, b.m.position.y + b.v.y, b.m.position.z + b.v.z); b.m.scale.setScalar(clamp(b.t / 0.2, 0.05, 1)); if (b.t <= 0) b.m.visible = false; }
}

// ------------------------------------------------------------------ thumbnails
const THUMB = 132;
const booth = (() => {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(THUMB, THUMB, false);
  const s = new THREE.Scene(); lights(s, false); const ball = new Ball(studio(r)); s.add(ball.mesh);
  const c = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  return { r, s, ball, c };
})();
function drawThumb(cv, skin) {
  booth.ball.wear(skin, 256);
  const long = skin.shape === 'football';
  booth.ball.mesh.rotation.set(0.25, long ? 0.3 : -0.35, long ? 0.45 : 0.15);
  booth.c.position.set(0, 0, long ? 3.45 : 2.75); booth.r.render(booth.s, booth.c);
  cv.width = cv.height = THUMB; cv.getContext('2d').drawImage(booth.r.domElement, 0, 0);
}
function chip(skin, label, picked, click) {
  const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', picked); b.setAttribute('aria-label', label); b.title = label;
  const c = document.createElement('canvas'); drawThumb(c, skin); b.append(c); b.onclick = click; return b;
}

// --------------------------------------------------------------------- screens
let screen = 'loading', match = null, cpuName = 'CPU', lastCpu = '';
function show(s) { screen = s; document.body.dataset.screen = s; layout(); if (s !== 'game') sfx.roll(0); }

function segment(id, opts, get, set) {
  const el = $(id);
  el.replaceChildren(...opts.map(([v, label]) => {
    const b = document.createElement('button'); b.textContent = label; b.setAttribute('role', 'radio'); b.dataset.v = v;
    b.onclick = () => { set(v); sync(); sfx.click(); }; return b;
  }));
  const sync = () => { for (const b of el.children) b.setAttribute('aria-checked', b.dataset.v === get()); };
  sync(); return sync;
}

const spin = { x: 0, y: 0.6, vx: 0, vy: 0.5 };
function wearMine() { meBall.wear(myBall(), 1024); $('ball-name').textContent = myBall().name; }
function shelf() {
  $('shelf').replaceChildren(...allBalls().map((b) => { const c = chip(b, b.name, b.id === save.ball, () => { choose(b.id); sfx.click(); }); c.dataset.id = b.id; return c; }));
  reveal();
}
function reveal() {
  const el = $('shelf').querySelector('[aria-selected=true]');
  if (el) $('shelf').scrollLeft = el.offsetLeft - $('shelf').clientWidth / 2 + el.clientWidth / 2;
}
function choose(id) {
  save.ball = id; store(); wearMine(); spin.vy = 5;
  for (const c of $('shelf').children) c.setAttribute('aria-selected', c.dataset.id === id);
  reveal();
}
function cycle(d) { const a = allBalls(), i = a.findIndex((b) => b.id === myBall().id); choose(a[(i + d + a.length) % a.length].id); sfx.click(); }
function record() {
  $('record').textContent = save.won + save.lost === 0 ? 'First to 3 goals wins' : `Won ${save.won}  Lost ${save.lost}${save.streak > 1 ? `  Streak ${save.streak}` : ''}`;
}
function home() {
  match = null; starBall.mesh.visible = cpuBall.mesh.visible = false; wearMine(); record(); show('home'); reveal();
}

// -------------------------------------------------------------------- workshop
const PALETTE = ['#ffffff', '#17171c', '#8b8f9a', '#e0252f', '#ff6a1a', '#ffb81f', '#ffe81a', '#a6e22a', '#1fae3f', '#0f5f3a', '#19c3c0', '#3db4ff', '#2456c8', '#1a1f5e', '#7a2bd6', '#ff4fa0', '#f7c6d9', '#8a3320', '#c99a5b'];
let edit = null, slot = 0, syncShape = () => {}, syncFinish = () => {}, redraw = 0;
function openWorkshop() {
  const b = myBall(), mine = save.custom.includes(b);
  if (mine) edit = b;
  else {
    if (save.custom.length >= 12) save.custom.pop();
    const used = new Set(save.custom.map((c) => c.name)); let n = 1; while (used.has(`My ball ${n}`)) n++;
    edit = { ...b, c: [...b.c], id: `my-${Date.now().toString(36)}`, name: `My ball ${n}` };
    edit.fresh = true;
  }
  slot = 0; $('num').value = edit.num; $('delete').hidden = !mine;
  syncShape(); syncFinish(); paintEditor(true); show('workshop');
  const el = $('patterns').querySelector('[aria-selected=true]'); if (el) $('patterns').scrollLeft = el.offsetLeft - 120;
}
function paintEditor(now) {
  meBall.wear(edit, 768);
  $('slots').replaceChildren(...edit.c.map((c, i) => {
    const b = document.createElement('button'); b.className = 'slot'; b.style.background = c; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === slot); b.setAttribute('aria-label', `Colour ${i + 1}`);
    b.onclick = () => { slot = i; paintEditor(); }; return b;
  }));
  clearTimeout(redraw);
  const draw = () => $('patterns').replaceChildren(...Object.entries(PATTERNS).map(([k, p]) => chip({ ...edit, pattern: k }, p.label, k === edit.pattern, () => { edit.pattern = k; for (const c of $('patterns').children) c.setAttribute('aria-selected', c.title === p.label); paintEditor(); sfx.click(); })));
  if (now) draw();
  else redraw = setTimeout(() => { if (screen !== 'workshop') return; const x = $('patterns').scrollLeft; draw(); $('patterns').style.scrollBehavior = 'auto'; $('patterns').scrollLeft = x; $('patterns').style.scrollBehavior = ''; }, 350);
}
function setColour(c) { edit.c[slot] = c; paintEditor(); }
$('palette').replaceChildren(...PALETTE.map((c) => { const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', `Use ${c}`); b.onclick = () => { setColour(c); sfx.click(); }; return b; }), (() => {
  const l = document.createElement('label'), i = document.createElement('input'); i.type = 'color'; i.id = 'any-colour'; i.setAttribute('aria-label', 'Any colour'); i.oninput = () => setColour(i.value); l.append(i); return l;
})());
function setNum(v) { edit.num = v; $('num').value = v; paintEditor(); }
$('num').oninput = () => setNum($('num').value.replace(/\D/g, '').slice(0, 2));
$('num-up').onclick = () => setNum(String(edit.num === '' ? 0 : (+edit.num + 1) % 100));
$('num-down').onclick = () => setNum(edit.num === '' ? '99' : +edit.num === 0 ? '' : String(edit.num - 1));
$('shuffle').onclick = () => {
  const p = [...PALETTE].sort(() => Math.random() - 0.5);
  Object.assign(edit, { pattern: rand(Object.keys(PATTERNS)), shape: Math.random() < 0.3 ? 'football' : 'round', finish: rand(Object.keys(FINISHES)), c: p.slice(0, 3) });
  spin.vy = 7; syncShape(); syncFinish(); paintEditor(true); sfx.click();
  $('patterns').querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
};
$('done').onclick = () => { if (edit.fresh) { delete edit.fresh; save.custom.unshift(edit); } save.ball = edit.id; edit = null; store(); shelf(); home(); sfx.click(); };
$('delete').onclick = () => { save.custom = save.custom.filter((b) => b !== edit); edit = null; save.ball = (save.custom[0] || PRESETS[0]).id; store(); shelf(); home(); };
syncShape = segment('shape', [['round', 'Round'], ['football', 'Football']], () => edit?.shape, (v) => { edit.shape = v; paintEditor(); });
syncFinish = segment('finish', Object.entries(FINISHES).map(([k, f]) => [k, f.label]), () => edit?.finish, (v) => { edit.finish = v; paintEditor(); });

// ----------------------------------------------------------------------- match
const RIVALS = ['RollinRex', 'BounceKing', 'TurboTina', 'MarbleMax', 'SpinDoctor', 'GutterGus', 'DizzyDee', 'Reboundo', 'Wobbles', 'LaneShark', 'TopSpinTy', 'Boulderina', 'Ricochet', 'PinballPia', 'OffTheWall', 'KneeSlider'];
function startMatch() {
  const mine = myBall(), skin = rand(PRESETS.filter((b) => b.id !== mine.id && b.id !== lastCpu));
  lastCpu = skin.id; cpuName = rand(RIVALS.filter((n) => n !== cpuName));
  cpuBall.wear(skin); if (!meBall.mat.map) meBall.wear(mine);
  match = new Match({ level: save.level, shapes: [mine.shape, skin.shape] });
  meBall.mesh.visible = starBall.mesh.visible = cpuBall.mesh.visible = true;
  for (const [id, n] of [['name-you', myName()], ['name-cpu', cpuName]]) { $(id).textContent = n; $(id).classList.toggle('long', n.length > 8); }
  $('score-you').textContent = $('score-cpu').textContent = '0'; $('verdict').textContent = '';
  call(''); strokes = 0; acc = 0; snapshot(); snapshot();
  $('hint-text').textContent = matchMedia('(pointer: fine)').matches ? 'Drag, or hold W A S D, to roll' : 'Swipe again and again to roll';
  show('game');
}
function call(text, cls = '') { const el = $('call'); el.className = ''; el.textContent = text; void el.offsetWidth; el.className = cls; }

function onEvent(e) {
  switch (e.type) {
    case 'kickoff': cam.mode = 'play'; cam.yaw = 0; cam.pitch = 0.13; cam.dist = 8.5; cam.focus.set(0, 0.6, 7.5); cam.snap = true; push.x = push.y = 0; call(''); break;
    case 'count': call(e.n, 'count'); sfx.count(); break;
    case 'go': call('GO!', 'go'); sfx.go(); if (!save.taught) $('hint').classList.add('on'); break;
    case 'goal': {
      const mine = e.who === 0, el = $(mine ? 'score-you' : 'score-cpu');
      el.textContent = match.score[e.who]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      call(`${mine ? myName() : cpuName} SCORED!`, 'goal'); sfx.goal(mine); cam.mode = 'goal'; cam.side = mine ? -1 : 1; $('hint').classList.remove('on');
      if (e.last) { const v = $('verdict'); v.className = mine ? 'you' : 'cpu'; const s = document.createElement('span'); s.textContent = 'WIN!'; v.replaceChildren(s); }
      break;
    }
    case 'over': {
      save[e.won ? 'won' : 'lost']++; save.streak = e.won ? save.streak + 1 : 0; save.best = Math.max(save.best, save.streak); store();
      $('result-title').textContent = e.won ? 'YOU WIN !' : 'YOU LOSE !'; $('result-title').className = `banner ${e.won ? 'blue' : 'red'}`;
      $('result-note').textContent = `${myName()} ${match.score[0]} – ${match.score[1]} ${cpuName}\n${e.won ? (save.streak > 1 ? `${save.streak} wins in a row${save.streak === save.best && save.best > 2 ? ', your best yet' : ''}` : `${save.won} ${save.won === 1 ? 'win' : 'wins'} so far`) : 'Get them back'}`;
      call(''); sfx.over(e.won); show('result'); break;
    }
    case 'hit': { const p = clamp((e.speed - 2) / 14, 0, 1); if (clock - (e.a.fx || 0) > 0.07) { e.a.fx = clock; sfx.hit(e.speed); if (e.speed > 3.5) flash(e.at, p); } break; }
    case 'wall': if (clock - (e.body.fxw || 0) > 0.12) { e.body.fxw = clock; if (e.speed > 4) sfx.wall(e.speed); } break;
  }
}

// ----------------------------------------------------------------------- input
const push = { x: 0, y: 0 }, keys = new Set(), fingers = new Map();
let strokes = 0;
const view = $('view');
view.addEventListener('pointerdown', (e) => { unlock(); fingers.set(e.pointerId, [e.clientX, e.clientY, 0]); try { view.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
view.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId); if (!f) return;
  const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; f[2] += Math.hypot(dx, dy);
  if (screen === 'game') { const k = 27 / Math.min(innerWidth, innerHeight * 0.62); push.x += dx * k; push.y -= dy * k; }
  else { spin.vy = dx * 0.5; spin.vx = dy * 0.5; spin.y += dx * 0.01; spin.x += dy * 0.01; }
});
const lift = (e) => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); unlock(); if (f && f[2] > 30 && screen === 'game' && match?.live) taught(); };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
function taught() { if (!save.taught && ++strokes >= 5) { save.taught = true; store(); $('hint').classList.remove('on'); } }
for (const t of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (e.target === view || t !== 'touchmove') e.preventDefault(); }, { passive: false });
view.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('click', unlock);
const DIR = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Enter') e.target.blur(); return; }
  if (screen === 'game' && DIR[e.code]) { if (!e.repeat) { unlock(); if (match?.live) taught(); } keys.add(e.code); e.preventDefault(); }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'game') pause(); else if (screen === 'paused') resume(); }
  else if (screen === 'home' && e.code === 'ArrowLeft') cycle(-1); else if (screen === 'home' && e.code === 'ArrowRight') cycle(1);
  else if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') { if (screen === 'home' || screen === 'result') startMatch(); else if (screen === 'paused') resume(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); fingers.clear(); });

function pause() { if (screen === 'game') { show('paused'); keys.clear(); fingers.clear(); } }
function resume() { show('game'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('pause').onclick = () => { pause(); sfx.click(); }; $('resume').onclick = () => { resume(); sfx.click(); };
$('restart').onclick = $('again').onclick = $('play').onclick = () => { unlock(); sfx.click(); startMatch(); };
$('quit').onclick = $('change').onclick = () => { sfx.click(); home(); };
$('customize').onclick = () => { sfx.click(); openWorkshop(); };
$('prev').onclick = () => cycle(-1); $('next').onclick = () => cycle(1);
const soundLabel = () => { $('sound').textContent = `Sound: ${save.sound ? 'on' : 'off'}`; setSound(save.sound); };
$('sound').onclick = () => { save.sound = !save.sound; store(); soundLabel(); sfx.click(); };
$('name').value = save.name; $('name').oninput = () => { save.name = $('name').value; store(); };
segment('level', Object.entries(LEVELS).map(([k, l]) => [k, l.label]), () => save.level, (v) => { save.level = v; store(); });

// Push from fingers and keys, turned to face the way the camera faces.
function drive(dt) {
  if (!match.live) { push.x = push.y = 0; return; }
  let kx = 0, ky = 0; for (const k of keys) { kx += DIR[k][0]; ky += DIR[k][1]; }
  const l = Math.hypot(kx, ky); if (l) { push.x += kx / l * 27 * dt; push.y += ky / l * 27 * dt; }
  // Spend the swipe over a few ticks so a fast flick still feels like a roll.
  const f = 1 - Math.exp(-dt * 38), dx = push.x * f, dy = push.y * f; push.x -= dx; push.y -= dy;
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  swipe(match.you, c * dx + s * dy, s * dx - c * dy);
}

// ---------------------------------------------------------------------- camera
const cam = { mode: 'play', yaw: 0, pitch: 0.52, dist: 13, focus: new THREE.Vector3(), side: -1, snap: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let wide = false;
function moveCamera(dt) {
  if (!match) {
    v1.set(0, 1.4, 4.9); if (wide) v1.z = 4.2;
    camera.position.copy(v1); camera.lookAt(0, 0.62, 0); arena.goals[1].visible = arena.goals[-1].visible = true; return;
  }
  if (cam.mode === 'goal') {
    // Cut to a view straight into the goal.
    const s = cam.side, back = wide ? 11.5 : 11.2;
    v1.set(0, wide ? 5.4 : 6.4, s * (ARENA.H - back)); v2.set(0, wide ? 1.9 : 2.05, s * ARENA.H);
    const k = ease(6.5, dt); cam.pos.lerp(v1, k); cam.look.lerp(v2, k);
  } else {
    const me = meBall.mesh.position, st = starBall.mesh.position;
    const dx = st.x - me.x, dz = st.z - me.z, d = Math.hypot(dx, dz), ready = match.state === 'countdown';
    if (!ready) {
      // Swing round to keep the star ball ahead; ease off when it is underfoot.
      const turn = wrap(Math.atan2(dx, -dz) - cam.yaw) * ease(4.4 * clamp((d - 0.5) / 3.2, 0.06, 1), dt);
      cam.yaw += clamp(turn, -4.2 * dt, 4.2 * dt);
    }
    const k = ease(ready ? 2.6 : 2.2, dt);
    cam.pitch += ((ready ? 0.15 : 0.53) - cam.pitch) * k;
    cam.dist += ((wide ? 11.5 : 13) - cam.dist) * ease(3, dt);
    v1.set(me.x, 0.6 + (me.y - 0.6) * 0.45, me.z);
    if (cam.snap) { cam.focus.copy(v1); cam.snap = false; } else cam.focus.lerp(v1, ease(16, dt));
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), fx = Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    cam.pos.set(cam.focus.x - fx * cp * cam.dist, cam.focus.y + sp * cam.dist, cam.focus.z - fz * cp * cam.dist);
    const tilt = cam.pitch - 0.055;   // keeps your ball just below centre
    cam.look.set(cam.pos.x + fx * Math.cos(tilt) * 10, cam.pos.y - Math.sin(tilt) * 10, cam.pos.z + fz * Math.cos(tilt) * 10);
  }
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  // At kickoff the camera stands inside a goal; don't draw the frame around it.
  for (const s of [1, -1]) arena.goals[s].visible = !(cam.pos.z * s > ARENA.H - 0.6 && Math.abs(cam.pos.x) < 5 && cam.pos.y < 5.4);
}

function layout() {
  const w = innerWidth, h = innerHeight; wide = w > h;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = wide ? 50 : 66;
  const menu = screen === 'home' || screen === 'workshop' || screen === 'loading';
  if (!menu) camera.clearViewOffset();
  else if (wide) camera.setViewOffset(w, h, Math.min(400, w * 0.48) / 2, 0, w, h);
  else {
    camera.fov = screen === 'workshop' ? 50 : 43;
    camera.setViewOffset(w, h, 0, h * (screen === 'workshop' ? 0.27 : 0.125), w, h);
  }
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);

// ------------------------------------------------------------------- main loop
const STEP = 1 / 120;
let acc = 0, last = 0, clock = 0;
const pairs = [];
function snapshot() { [[match.you, meBall], [match.cpu, cpuBall], [match.star, starBall]].forEach(([b, m], i) => { const s = pairs[i] || (pairs[i] = {}); s.m = m.mesh; s.b = b; s.p = [...b.p]; s.q = [...b.q]; }); }
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function pose(t) {
  for (const s of pairs) {
    s.m.position.set(s.p[0] + (s.b.p[0] - s.p[0]) * t, s.p[1] + (s.b.p[1] - s.p[1]) * t, s.p[2] + (s.b.p[2] - s.p[2]) * t);
    if (Math.abs(s.b.p[2] - s.p[2]) > 2) s.m.position.set(...s.b.p);
    s.m.quaternion.copy(qa.fromArray(s.q).slerp(qb.fromArray(s.b.q), t));
  }
}
let slow = 0, seen = 0;
function adapt(ms) {              // drop resolution, then shadows, if frames run long
  seen++; slow += ms; if (seen < 90) return;
  const avg = slow / seen; seen = slow = 0;
  if (avg < 25 || screen !== 'game') return;
  if (dpr > 1) { dpr = Math.max(1, dpr - 0.35); layout(); } else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
function advance(dt) {
  clock += dt;
  if (match && (screen === 'game' || screen === 'result')) {
    acc += dt;
    while (acc >= STEP) { snapshot(); if (screen === 'game') drive(STEP); match.tick(STEP); for (const e of match.events.splice(0)) onEvent(e); if (!match) return; acc -= STEP; }
    pose(acc / STEP);
    if (screen === 'game') sfx.roll(match.you.p[1] < 1.2 ? Math.hypot(match.you.v[0], match.you.v[2]) : 0);
  } else if (!match) {
    const f = Math.exp(-dt * 2.2); spin.vx *= f; spin.vy = 0.5 + (spin.vy - 0.5) * f;
    if (!fingers.size) { spin.x += spin.vx * dt; spin.y += spin.vy * dt; spin.x *= Math.exp(-dt * 0.8); }
    meBall.mesh.position.set(0, 0.62, 0); meBall.mesh.rotation.set(0.12 + spin.x, spin.y, 0.16);
  }
  if (screen !== 'paused') { updateFx(dt); moveCamera(dt); arena.sky.rotation.y += dt * 0.004; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = Math.min(now - last, 100); last = now; if (document.hidden) return;
  advance(Math.min(ms, 50) / 1000); adapt(ms);
  renderer.render(scene, camera);
}

(async () => {
  try { await Promise.race([document.fonts.load('40px "Fredoka One"'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* falls back */ }
  soundLabel(); shelf(); home();
  requestAnimationFrame((t) => { last = t; frame(t); });
})();

// Handle for tools/goalball-shot.mjs and the console.
window.goalball = { get match() { return match; }, get screen() { return screen; }, save, cam, advance, startMatch, home, openWorkshop, push, keys, render: () => renderer.render(scene, camera) };
