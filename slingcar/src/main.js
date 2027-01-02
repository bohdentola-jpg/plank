import * as THREE from 'three';
import { Track, UNIT } from './track.js';
import { getMap, par } from './maps.js';
import { Car, REST } from './physics.js';
import { buildCar, carName, carLook, carShades } from './cars.js';
import { buildSling } from './sling.js';
import { buildWorld, trackMeshes, disposeTree, bestLine, endFlag } from './world.js';
import { FX } from './fx.js';
import { stats, cost, payout, incomeMul, tier, MAX } from './economy.js';
import { $, fmt, setState, buildCards, updateCard, updatePictures, drawGauge, toast, play, flyCoins, burstCoins, clearCoins, iris } from './ui.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- save ----------------------------------------------------------------------
const KEY = 'slingcar-save-2', fresh = { v: 3, level: 1, coins: 35, sling: 1, car: 1, income: 1, best: 35, runs: 0 }; // 35 coins and a 35 m line to beat, as in the ad
let save = { ...fresh };
try {
  const old = JSON.parse(localStorage.getItem(KEY) || 'null'); if (old) save = { ...fresh, ...old };
  if (old && !old.v && save.level > 1) { const l = par(save.level - 1); for (const k of ['sling', 'car', 'income']) save[k] = Math.max(save[k], l); save.best = 0; } // saved when every map still started from level 1: as strong as if it had carried over
} catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };

// ---- scene ----------------------------------------------------------------------
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1400), fx = new FX(scene);
const line = bestLine(), flag = endFlag(); scene.add(line.mesh, flag.group);
let ratio = Math.min(devicePixelRatio || 1, 2), map, track, car, world, deck, sling, model, levelGroup;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; }
addEventListener('resize', resize); resize();

const wear = () => carLook(tier(save.car)); // a new look every 5 levels: gold wheels, or the next car

function loadLevel() {
  if (levelGroup) { scene.remove(levelGroup); disposeTree(levelGroup); }
  map = getMap(save.level); track = new Track(map); save.best = Math.min(save.best, Math.floor(track.metres)); car = new Car(track); levelGroup = new THREE.Group(); scene.add(levelGroup);
  world = buildWorld(map.theme, track, save.level); deck = trackMeshes(track, map.theme); levelGroup.add(world.group, deck.group); scene.fog = world.fog;
  sling = null; dress(); toMenu(true); // the car itself stays, only the level around it is new
}
function dress() { // put the current upgrade looks on
  const { id, gold } = wear(), key = id + '-' + gold;
  if (model?.userData.key !== key) { if (model) scene.remove(model); model = buildCar(id, gold); model.userData.key = key; scene.add(model); }
  const t = tier(save.sling); if (!sling || sling.tier !== t) { if (sling) { levelGroup.remove(sling.group); disposeTree(sling.group); } sling = buildSling(t, track.samples[track.indexAt(0)]); sling.tier = t; sling.idle(); sling.fade(0); levelGroup.add(sling.group); }
  car.stat = stats(save.sling, save.car);
}

// ---- menu ------------------------------------------------------------------------
const REST_BACK = 1.0, FULL_BACK = 6.6;
let state = 'load', T = 0, tState = 0, back = REST_BACK, side = 0, pull = 0, shake = 0, spinMenu = 0, shownCoins = save.coins, busy = false, queued = 0, slingShow = 0, slingFlash = 0, drop = 0, dropV = 0, hop = 0;
const go = s => { state = s; tState = 0; queued = 0; setState(s); };

function refresh() {
  const lv = { sling: save.sling, car: save.car, income: save.income };
  for (const k in lv) { const price = cost(lv[k]); updateCard(k, { level: lv[k], price, poor: save.coins < price, max: lv[k] >= MAX, extra: k === 'income' ? gainText() : '' }); }
  const { gold, next: goal, step } = wear(); $('coins').textContent = fmt(shownCoins); $('carName').textContent = carName(goal); $('carName').style.fontSize = `calc(var(--u) * ${Math.min(4.1, 37 / carName(goal).length)})`; drawGauge(300 + step * 20); carShades(goal).forEach((c, i) => $('banner').style.setProperty('--c' + i, c));
  updatePictures({ goal, gold, slingTier: tier(save.sling), incomeTier: tier(save.income) });
}
const gainText = () => 'x' + incomeMul(save.income).toFixed(1).replace(/\.0$/, '');
function toMenu(cut) {
  back = REST_BACK; side = 0; pull = 0; stick.end(); for (const o of track.obstacles) o.cool = -1; clearEnding(); flag.hide(); line.put(track, save.best * UNIT);
  car.reset(back, 0); refresh(); go('menu'); if (cut) { sling.idle(); slingShow = 0; sling.fade(0); cam.snap = true; }
}
function buy(k) {
  if (state !== 'menu' || busy) return; const price = cost(save[k]), el = $('card-' + k);
  if (save[k] >= MAX || save.coins < price) { play(el, 'nope'); return; }
  const was = tier(save[k]), old = wear().id; save.coins -= price; shownCoins = save.coins; save[k]++; store(); dress(); play(el, 'pop');
  const P = model.position;
  if (k === 'sling') { slingFlash = 1; sling.idle(); for (const s of [-1, 1]) fx.plus(s * 2.75, .7, .2, 9, 1.1); fx.flash(1.6, 1.2, -2.2); } else { hop = 1; fx.plus(P.x, P.y + .5, P.z, 10, 1.5); fx.flash(P.x, P.y + 1, P.z, .6); }
  if (tier(save[k]) > was) { // every fifth level: new look
    fx.confetti(P.x, P.y + 1, P.z, 110, 9); if (k === 'car') spinMenu = 1;
    toast(k === 'car' ? (wear().id !== old ? carName(wear().id).toUpperCase() + '!' : 'GOLD WHEELS!') : k === 'sling' ? 'NEW SLINGSHOT!' : 'MORE MONEY!');
  }
  refresh();
}

// ---- input -------------------------------------------------------------------------
const keys = {}, input = { x: 0, y: 0 }, pad = $('stick'), knob = pad.firstElementChild;
const stick = {
  id: null, x0: 0, y0: 0, x: 0, y: 0, r: 46,
  begin(e) { const b = $('ui').getBoundingClientRect(); this.id = e.pointerId; this.x0 = e.clientX; this.y0 = e.clientY; this.x = this.y = 0; this.r = b.width * .12; pad.style.left = e.clientX - b.left + 'px'; pad.style.top = e.clientY + 'px'; knob.style.transform = ''; pad.classList.add('on'); },
  move(e) { let dx = e.clientX - this.x0, dy = e.clientY - this.y0, l = Math.hypot(dx, dy); if (l > this.r) { dx *= this.r / l; dy *= this.r / l; } this.x = dx / this.r; this.y = dy / this.r; knob.style.transform = `translate(${dx}px,${dy}px)`; },
  end() { this.id = null; this.x = this.y = 0; pad.classList.remove('on'); },
};
let drag = null, charge = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture?.(e.pointerId);
  if (busy) return;
  if (state === 'menu') { go('aim'); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0 }; $('hint').classList.toggle('off', save.runs > 0); }
  else if (state === 'aim' && !drag && !queued) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0 };
  else if (state === 'run' && stick.id === null) stick.begin(e);
  else if (state === 'over' && tState > .5) skipEnding();
});
canvas.addEventListener('pointermove', e => {
  if (drag?.id === e.pointerId) { const h = Math.min(innerHeight * .24, 230); drag.k = clamp((e.clientY - drag.y - 6) / h, 0, 1); side = clamp((e.clientX - drag.x) / h * 1.4, -1.3, 1.3); if (drag.k > .1) $('hint').classList.add('off'); }
  else if (stick.id === e.pointerId) stick.move(e);
});
const lift = e => { if (drag?.id === e.pointerId) { const k = drag.k; drag = null; if (k > .14) queued = k; else { pull = 0; if (!save.runs) $('hint').classList.remove('off'); } } else if (stick.id === e.pointerId) stick.end(); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true; const act = e.code === 'Space' || e.code === 'Enter';
  if (act && document.activeElement?.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible') && state === 'menu') return;
  if (act) { e.preventDefault(); if (state === 'menu') { if (!busy) { go('aim'); $('hint').classList.toggle('off', save.runs > 0); } } else if (state === 'over' && tState > .5) { if (panelOpen) next(); else skipEnding(); } }
  if (e.code === 'Escape' && state === 'run') quitRun();
});
addEventListener('keyup', e => { keys[e.code] = false; if (state === 'aim' && charge > .14 && /Space|Enter|ArrowDown|KeyS/.test(e.code)) { pull = charge; charge = 0; fire(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
$('back').addEventListener('click', () => { if (state === 'aim' && !drag && !queued) toMenu(); });
$('next').addEventListener('click', () => next());

// ---- a run ---------------------------------------------------------------------------
let released = false, earned = 0, tLaunch = 9, arcMax = 135, endAt = null;
function fire() {
  const p = clamp(pull, .15, 1), b = model.position; car.launch(back + .3, .45 + .55 * p, Math.atan2(-side, 30)); save.runs++; released = false; tLaunch = 0; endAt = null; stick.end();
  for (let i = 0; i < 7; i++) fx.puff(b.x + (i % 2 ? .8 : -.8), b.y - .1, b.z + 1 - i * .9, 1, .38);
  arcMax = Math.max(135, car.out / UNIT * 3.6 * 1.6); hud(true); go('run'); setState('band'); // the gauges only come up once the car is off the band
}
const quitRun = () => { if (!car.over) car.over = 'quit'; endRun(); };

// ---- the end of a run: flag, record, multiplier, coins, panel, black circle -------------
let steps = [], record = false, panelOpen = false;
function endRun() {
  if (state !== 'run') return; stick.end(); const d = Math.floor(car.dist), win = car.over === 'win'; record = d > save.best; save.best = Math.max(save.best, d);
  earned = payout(d, save.income); save.coins += earned; if (win) Object.assign(save, { level: save.level + 1, best: 0 }); store(); go('over'); panelOpen = false; $('dist').lastElementChild.textContent = d + 'm'; // upgrades and coins stay with you
  if (win) { steps = [[1, showGain], [1.85, showCoins], [2.7, () => openPanel(true)]]; return; }
  if (!endAt) endAt = groundSpot(); flag.plant(endAt.base, endAt.yaw); party();
  const r = record ? 2.6 : 0; steps = [[.2, party], [.45, party], ...(record ? [[.85, () => play($('record'), 'go')]] : []), [1.1 + r, showGain], [1.95 + r, showCoins], [3.1 + r, () => openPanel(false)]];
}
function party() { const c = camera.position, f = new THREE.Vector3(), r = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion); camera.getWorldDirection(f); const w = Math.min(4.5, 8 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect); for (const s of [-1, 1]) fx.confetti(c.x + f.x * 8 + r.x * w * s, c.y + f.y * 8 + 1.6, c.z + f.z * 8 + r.z * w * s, 75, 4.2, .5); }
function showGain() { const c = $('gain').firstElementChild; c.getContext('2d').drawImage($('pic-income'), 0, 0); $('gain').lastElementChild.textContent = gainText(); play($('gain'), 'go'); }
function showCoins() { $('dist').classList.add('coin'); $('dist').lastElementChild.textContent = fmt(earned); $('ui').classList.add('paid'); $('coins').textContent = fmt(shownCoins); const at = car.over === 'win' ? model.position : flag.group.position, q = onScreen(at.clone().setY(at.y + .9)); burstCoins(q.x, q.y); }
function openPanel(win) { panelOpen = true; $('panel').classList.toggle('won', win); $('panelTop').textContent = win ? 'LEVEL COMPLETE!' : ''; $('panelSum').textContent = fmt(earned); $('dist').classList.add('off'); $('panel').classList.add('on'); }
function skipEnding() { if (!steps.length || car.over === 'win') return; steps = []; $('record').classList.remove('go'); $('gain').classList.remove('go'); if (!$('ui').classList.contains('paid')) showCoins(); openPanel(false); }
function clearEnding() { steps = []; panelOpen = false; endAt = null; for (const k of ['record', 'gain']) $(k).classList.remove('go'); $('panel').classList.remove('on'); $('ui').classList.remove('paid'); const d = $('dist'); d.classList.remove('coin', 'off'); d.style.left = d.style.top = d.style.right = d.style.width = ''; clearCoins(); }
function next() {
  if (!panelOpen || busy) return; busy = true; panelOpen = false; $('panel').classList.remove('on');
  const from = shownCoins, to = save.coins, drop1 = () => { drop = 2.6; dropV = 0; }; flyCoins(left => { shownCoins = left ? Math.round(mix(to, from, left / 12)) : to; $('coins').textContent = fmt(shownCoins); play($('purse'), 'bump'); });
  const again = () => { shownCoins = save.coins; toMenu(true); drop1(); };
  const onward = async () => { const w = $('place'); w.children[0].textContent = 'LEVEL ' + save.level; w.children[1].textContent = getMap(save.level).name; w.classList.add('on'); await wait(350); shownCoins = save.coins; loadLevel(); await wait(650); w.classList.remove('on'); await wait(200); drop1(); };
  setTimeout(() => iris(car.over === 'win' ? onward : again).then(() => { busy = false; }), 1150);
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function onScreen(v) { v.project(camera); return { x: (v.x * .5 + .5) * innerWidth - $('ui').getBoundingClientRect().left, y: (-v.y * .5 + .5) * innerHeight }; }
// where the flag goes: beside the car if it stopped on the road, hanging in the air where it dropped out of sight if it fell
function groundSpot() { const F = car.F, P = car.p, s = car.lat > 0 ? -1 : 1; return { base: new THREE.Vector3(P[0] + F.r[0] * 1.7 * s, car.off ? P[1] - REST : F.y, P[2] + F.r[2] * 1.7 * s), yaw: cam.yaw, fell: false }; }
function airSpot() { const F = car.F, h = Math.hypot(car.v[0], car.v[2]) || 1, a = Math.min(h * .7, 6) / h; return { base: new THREE.Vector3(car.p[0] + car.v[0] * a, Math.min(F.y, car.p[1]) - (track.land ? 2.5 : 5), car.p[2] + car.v[2] * a), yaw: cam.yaw, fell: true, t: 0, h: track.land ? 6.2 : 1.85, pi: track.land ? .62 : .235 }; } // over a river the camera stays above the banks

// ---- camera -----------------------------------------------------------------------------
// az, el, d: where it hangs around its target; pi: how far it looks down. Portrait numbers are read off the recording.
const tall = () => clamp((1.05 - camera.aspect) / .55, 0, 1), FOV = () => mix(52, 70.5, tall());
const VIEW = {
  menu: () => ({ az: 2.5, el: .14, d: mix(16.5, 14.3, tall()), pi: mix(.15, .125, tall()), fov: mix(34, 47, tall()) }),
  aim: () => ({ az: 0, el: mix(.56, .64, tall()), d: 14, pi: mix(.4, .471, tall()), fov: FOV() }),
  run: () => ({ az: 0, el: .43, d: 8.2 + Math.min(8, car.speed * .16), pi: mix(.34, .471, tall()), fov: FOV() }),
};
const cam = { ...VIEW.menu(), yaw: 0, f: new THREE.Vector3(), snap: true }, held = { p: new THREE.Vector3(), yaw: 0, pi: 0 }, eye = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
function moveCamera(dt) {
  const running = state === 'run' || state === 'over', t = VIEW[running ? 'run' : state](), P = model.position, F = car.F, S = track.samples;
  const k = cam.snap || (running && tLaunch < .3) ? 1 : 1 - Math.exp(-dt * (state === 'aim' ? 7 : 5)); if (state === 'aim' && tState < .62 && !cam.snap) { const m = VIEW.menu(), q = ease(tState / .62); for (const i in t) cam[i] = mix(m[i], t[i], q); } else for (const q in t) cam[q] = mix(cam[q], t[q], k);
  // turn with the road and with where the car is really going
  const A = S[Math.min(S.length - 1, car.idx + 16)], hv = Math.hypot(car.v[0], car.v[2]); let dx = A.f[0], dz = A.f[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (running && hv > 4) { dx += car.v[0] / hv * (car.lob ? .15 : 1.1); dz += car.v[2] / hv * (car.lob ? .15 : 1.1); }
  let e = Math.atan2(-dx, -dz) - cam.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); if (cam.snap) cam.yaw += e; else if (!endAt) cam.yaw += e * (1 - Math.exp(-dt * 3.6));
  // what it follows: the resting place while you pull (so the car comes towards you), then the car itself
  if (!running) { const R = S[track.indexAt(0)], x = R.x - R.f[0] * REST_BACK, z = R.z - R.f[2] * REST_BACK; cam.f.set(x, R.y, z); }
  else if (tLaunch < .3) cam.f.copy(P); else { cam.f.x = mix(cam.f.x, P.x, 1 - Math.exp(-dt * 24)); cam.f.z = mix(cam.f.z, P.z, 1 - Math.exp(-dt * 24)); cam.f.y = mix(cam.f.y, P.y, 1 - Math.exp(-dt * 13)); }
  const a = cam.yaw + cam.az + (state === 'menu' ? Math.sin(T * .35) * .05 : 0), c = Math.cos(cam.el); eye.set(cam.f.x + Math.sin(a) * c * cam.d, cam.f.y + .55 + Math.sin(cam.el) * cam.d, cam.f.z + Math.cos(a) * c * cam.d); let yaw = a, pi = cam.pi;
  // dropping off an edge: move up to it so the road doesn't hide the car
  let push = 0; if (running && !car.F.solid && car.below > -.3) { let i = car.idx; while (i > 0 && !S[i].solid) i--; const E = S[i], ux = -Math.sin(yaw), uz = -Math.cos(yaw), e = (E.x - eye.x) * ux + (E.z - eye.z) * uz, q = (P.x - eye.x) * ux + (P.z - eye.z) * uz; eye.y = Math.max(eye.y, E.y + 1.4); const h = eye.y - E.y, d = eye.y - P.y + .6; for (let n = 0; n < 4; n++) push = clamp(e - h * (q - push) / d * .72, 0, q - 4.5); }
  cam.push = cam.snap ? 0 : mix(cam.push || 0, push, 1 - Math.exp(-dt * 11)); eye.x -= Math.sin(yaw) * cam.push; eye.z -= Math.cos(yaw) * cam.push;
  if (!running) { held.p.copy(eye); held.yaw = yaw; held.pi = pi; }
  else if (tLaunch < .62) { const q = ease(clamp((tLaunch - .3) / .32, 0, 1)); eye.lerpVectors(held.p, eye, q); pi = mix(held.pi, pi, q); } // stands still for a moment, so you see the car shoot away
  if (endAt?.fell) { endAt.t += dt; const q = ease(clamp(endAt.t / 1.1, 0, 1)), b = endAt.base, y = endAt.yaw; eye.lerp(look.set(b.x + Math.sin(y) * 7.5, b.y + endAt.h, b.z + Math.cos(y) * 7.5), q); pi = mix(pi, endAt.pi, q); yaw = mix(yaw, y, q); }
  camera.position.copy(eye); if (shake > .01 && !calm) { const q = shake * .16; camera.position.x += (Math.random() - .5) * q; camera.position.y += (Math.random() - .5) * q; } shake *= Math.exp(-dt * 6);
  camera.fov = cam.fov; camera.updateProjectionMatrix(); camera.quaternion.setFromEuler(eul.set(-pi, yaw, 0)); cam.snap = false;
}
const look = new THREE.Vector3();

// ---- drawing the car and the band ---------------------------------------------------------
const qv = new THREE.Quaternion(), spinQ = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), L = new THREE.Vector3(), Rr = new THREE.Vector3(); let roll = 0;
function poseCar(dt) {
  const ex = state === 'run' || state === 'over' ? car.acc : 0, { p, v, Y } = car; hop = Math.max(0, hop - dt * 3.2); spinMenu = Math.max(0, spinMenu - dt * 1.1);
  qv.set(...car.q); if (spinMenu > 0) qv.multiply(spinQ.setFromAxisAngle(yAxis, ease(spinMenu) * Math.PI * 4)); model.quaternion.copy(qv);
  if (drop > 0 || dropV) { dropV -= 22 * dt; drop += dropV * dt; if (drop <= 0) { drop = 0; if (dropV < -3) { fx.puff(p[0], p[1] - .4, p[2], 6, .4); dropV *= -.24; } else dropV = 0; } }
  const up = Math.sin(hop * Math.PI) * .45 + (state === 'menu' || state === 'aim' ? drop : 0); model.position.set(p[0] + v[0] * ex - Y[0] * REST, p[1] + v[1] * ex - Y[1] * REST + up, p[2] + v[2] * ex - Y[2] * REST);
  const W = model.userData.wheels; roll += (state === 'run' || state === 'over' ? car.spin : 0) * dt;
  W.forEach((w, i) => { w.position.y = mix(w.position.y, .36 + clamp(car.comp[i], -.14, .16), .5); w.rotation.y = i < 2 ? -car.steer * .42 : 0; w.userData.spin.rotation.x = -roll; });
}
function holdBand() {
  const { X, Z } = car, b = model.position, hw = .74, hl = model.userData.L / 2 + .06; L.set(b.x - X[0] * hw + Z[0] * hl, b.y + .55, b.z - X[2] * hw + Z[2] * hl); Rr.set(b.x + X[0] * hw + Z[0] * hl, b.y + .55, b.z + X[2] * hw + Z[2] * hl); sling.hold(L, Rr);
}

let hudD = -1, hudK = -1;
function hud(force) {
  const d = Math.floor(car.dist), k = Math.round(car.kmh); if (force) hudD = hudK = -1;
  if (d !== hudD) { hudD = d; $('dist').lastElementChild.textContent = d + 'm'; const f = d / track.metres * 100; $('barFill').style.height = f + '%'; $('barPct').style.bottom = f + '%'; $('barPct').textContent = Math.floor(f) + '%'; }
  if (k !== hudK) { hudK = k; $('kmh').textContent = k; $('arc').style.strokeDasharray = clamp(k / arcMax * 100, 0, 100) + ' 200'; }
}
// the distance slides from the top of the screen down onto the flag, the record line sits above it
function labelFlag() {
  const q = onScreen(flag.top.clone()), e = $('dist'), h = innerHeight, k = ease(clamp(tState / .35, 0, 1)), u = $('ui').clientWidth / 100, x = clamp(q.x, 14 * u, 86 * u), y = clamp(q.y - 8.6 * u, h * .2, h * .6);
  e.style.left = mix(50 * u, x, k) - 50 * u + 'px'; e.style.right = 'auto'; e.style.width = 100 * u + 'px'; e.style.top = mix(h * .195, y, k) + 'px'; $('record').style.top = y - 9.5 * u + 'px';
}

// ---- main loop ------------------------------------------------------------------------------
let last = 0, slow = 0, scrapeT = 0, endT = 0, smokeT = 0;
function tick(ms) {
  requestAnimationFrame(tick); const raw = (ms - last) / 1000, dt = clamp(raw, .001, .05); last = ms; if (!track) return; T += dt; tState += dt; tLaunch += dt;
  if (raw < .2 && document.visibilityState === 'visible') { slow = mix(slow, raw, .02); if (slow > .026 && ratio > 1 && T > 4) { ratio = Math.max(1, ratio - .25); slow = .017; resize(); } } // keep weak phones smooth

  if (state === 'menu') car.reset(back, 0);
  else if (state === 'aim') {
    const hold = keys.Space || keys.Enter || keys.ArrowDown || keys.KeyS; if (hold && tState > .25) { charge = Math.min(1, charge + dt * 1.15); side = mix(side, ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * 1.1, .1); } else charge = 0;
    const want = queued || (drag ? drag.k : charge), ready = tState > .5; pull = mix(pull, ready ? want : 0, 1 - Math.exp(-dt * 16)); if (!drag && !hold) side = mix(side, 0, .15);
    back = mix(REST_BACK, FULL_BACK, Math.pow(pull, .85)); car.reset(back, side * clamp(pull * 3, 0, 1)); $('ui').classList.toggle('pulling', want > .06);
    if (queued && ready && pull > queued * .96) { pull = queued; queued = 0; fire(); }
  } else {
    input.x = stick.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.y = stick.y + (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (state === 'over') input.x = input.y = 0;
    const river = track.land && !track.land.o.dry && !car.F.solid && track.land.gaps.find(g => car.s > g.s0 && car.s < g.s1), dry = river && car.p[1] > river.y;
    if (car.below < 60) car.step(dt, input); // stop simulating once it's long gone
    if (dry && car.p[1] <= river.y) { const [x, , z] = car.p; for (let i = 0; i < 9; i++) fx.puff(x + Math.cos(i * .7) * 1.3, river.y + .3, z + Math.sin(i * .7) * 1.3, 2, .6); } // splash
    if (state === 'run') {
      const e = car.ev, P = car.p, sp = car.speed; if (!released && car.launched) { released = true; sling.release(); setState('run'); }
      if (car.tumble && !endAt) endAt = airSpot();
      if (e.hit) { shake = 1; fx.spark(e.sx, e.sy, e.sz, car.v, 46, 10); }
      const land = e.land || 0, y = P[1] - .45, X = car.X, Z = car.Z; if (land > 4.5) { shake = Math.max(shake, Math.min(.5, land / 30)); for (const q of [-1, 1]) fx.puff(P[0] + Z[0] * 1.4 + X[0] * .9 * q, y, P[2] + Z[2] * 1.4 + X[2] * .9 * q, 3, .42); } // white dust off the back wheels
      if (e.impact > 4.5) { shake = Math.max(shake, Math.min(.9, e.impact / 16)); fx.spark(P[0] + Z[0] * 1.6, y, P[2] + Z[2] * 1.6, car.v, Math.min(60, e.impact * 4.5), 4 + e.impact * .4); }
      scrapeT -= dt; if (e.scrape > 5 && scrapeT < 0) { scrapeT = .05; fx.spark(e.sx, e.sy, e.sz, car.v, 5, 4); }
      if (model.userData.rust && (smokeT += dt) > .09 && car.launched) { smokeT = 0; const b = model.position; fx.puff(b.x + Z[0] * 2.3, b.y + .2, b.z + Z[2] * 2.3, 1, .32, GREY); }
      if (model.userData.rocket && car.launched && sp > 8) { const b = model.position; fx.spark(b.x + Z[0] * 2.6, b.y + .9, b.z + Z[2] * 2.6, [-Z[0] * -6, 0, -Z[2] * -6], 1, 1); }
      hud();
      if (car.over) { if (endT === 0 && car.over === 'win') celebrate(); endT += dt; if (endT > (car.over === 'win' ? 1.5 : car.over === 'fell' ? 0 : .25)) endRun(); } else endT = 0;
    } else { while (steps.length && tState > steps[0][0]) steps.shift()[1](); if (car.over === 'win' && tState < 6 && Math.random() < dt * 2.2) celebrate(); }
  }
  poseCar(dt);
  // the slingshot only shows while you aim, and for a blink when you buy a better one
  slingFlash = Math.max(0, slingFlash - dt * 2); slingShow = clamp(slingShow + (state === 'menu' ? -dt * 6 : dt * 5), 0, 1); const show = Math.max(slingShow, Math.min(1, slingFlash * 1.6)); sling.fade(show);
  if (state === 'aim' || (state === 'run' && !car.launched)) holdBand(); else if (state === 'menu') { if (show > .01) holdBand(); } else sling.update(dt);
  deck.update(car.active ? car.t : T); moveCamera(dt); flag.update(dt); if (state === 'over' && car.over !== 'win') labelFlag();
  fx.face = camera.quaternion; world.update(dt, camera, car, state === 'over' && endAt ? endAt.base : model.position); fx.update(dt);
  renderer.render(scene, camera);
}
const GREY = new THREE.Color(0x8a8a8a);
function celebrate() { const F = track.samples[Math.min(track.samples.length - 1, car.idx + 12)]; for (const s of [-1, 1]) fx.confetti(F.x + F.r[0] * 7 * s, F.y + 1, F.z + F.r[2] * 7 * s, 70, 14); }

// ---- go -----------------------------------------------------------------------------------------
buildCards(buy);
document.fonts?.load('20px Sling').catch(() => {}); loadLevel(); requestAnimationFrame(t => { last = t; tick(t); });
// handy from the console and for the automated checks
window.slingcar = { get state() { return state; }, get car() { return car; }, get track() { return track; }, get save() { return save; }, THREE, renderer, cam, flag, cheat(o) { Object.assign(save, o); store(); shownCoins = save.coins; loadLevel(); }, fire: k => { pull = k; go('aim'); slingShow = 1; back = FULL_BACK; car.reset(back, 0); poseCar(.016); moveCamera(1); fire(); }, input, stick,
  skip(d, drive) { for (let i = 0; i < 20000 && !car.over && car.dist < d; i++) { car.step(1 / 60, drive?.(car) || { x: 0, y: 0 }); if (car.launched && !released) { released = true; sling.release(); } } poseCar(.016); cam.snap = true; } };
