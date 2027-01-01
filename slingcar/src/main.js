import * as THREE from 'three';
import { Track } from './track.js';
import { getMap } from './maps.js';
import { Car, REST } from './physics.js';
import { buildCar, carName } from './cars.js';
import { buildSling } from './sling.js';
import { buildWorld, trackMeshes, disposeTree } from './world.js';
import { FX } from './fx.js';
import { sound } from './audio.js';
import { stats, cost, payout, incomeMul, tier, topSpeed, MAX } from './economy.js';
import { $, fmt, setState, setSound, buildCards, updateCard, updatePictures, drawGauge, toast, play, flyCoins } from './ui.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- save ----------------------------------------------------------------------
const KEY = 'slingcar-save-1', fresh = { level: 1, coins: 0, sling: 1, car: 1, income: 1, best: 0, mute: false, runs: 0 };
let save = { ...fresh }; try { save = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };

// ---- scene ----------------------------------------------------------------------
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1400), fx = new FX(scene);
let ratio = Math.min(devicePixelRatio || 1, 2), map, track, car, world, deck, sling, model, levelGroup;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; }
addEventListener('resize', resize); resize();

const carTier = () => tier(save.car), carId = () => map.cars[Math.min(map.cars.length - 1, carTier() >> 1)], isGold = () => carTier() % 2 === 1 || carTier() >= map.cars.length * 2;

function loadLevel() {
  if (levelGroup) { scene.remove(levelGroup); disposeTree(levelGroup); }
  map = getMap(save.level); track = new Track(map); car = new Car(track); levelGroup = new THREE.Group(); scene.add(levelGroup);
  world = buildWorld(map.theme, track, save.level); deck = trackMeshes(track, map.theme); levelGroup.add(world.group, deck.group); scene.fog = world.fog;
  sling = model = null; dress(); toMenu(true);
}
function dress() { // put the current upgrade looks on
  const id = carId(), gold = isGold(), key = id + '-' + gold;
  if (model?.userData.key !== key) { if (model) scene.remove(model); model = buildCar(id, gold); model.userData.key = key; scene.add(model); }
  const t = tier(save.sling); if (!sling || sling.tier !== t) { if (sling) { levelGroup.remove(sling.group); disposeTree(sling.group); } sling = buildSling(t, track.samples[track.indexAt(0)]); sling.tier = t; sling.idle(); levelGroup.add(sling.group); }
  car.stat = stats(map, save.sling, save.car);
}

// ---- menu ------------------------------------------------------------------------
const MENU_BACK = 11, REST_BACK = 1.4, FULL_BACK = 6.6;
let state = 'load', T = 0, tState = 0, back = MENU_BACK, side = 0, pull = 0, shake = 0, spinMenu = 0, overT = 0, shownCoins = save.coins, rebuilding = false, queued = 0;
const go = s => { state = s; tState = 0; queued = 0; setState(s); };

function refresh() {
  const lv = { sling: save.sling, car: save.car, income: save.income };
  for (const k in lv) { const price = cost(k, lv[k], save.level); updateCard(k, { level: lv[k], price, poor: save.coins < price, max: lv[k] >= MAX, extra: k === 'income' ? 'x' + incomeMul(lv[k]).toFixed(1).replace(/\.0$/, '') : '' }); }
  $('coins').textContent = fmt(shownCoins); $('carName').textContent = carName(carId()); drawGauge(topSpeed(map, save.level, save.car));
  $('levelTag').textContent = `LEVEL ${save.level}` + (save.best ? `  ·  BEST ${Math.floor(save.best)}m` : '');
  updatePictures({ carId: carId(), gold: isGold(), slingTier: tier(save.sling), incomeTier: tier(save.income) });
}
function toMenu(cut) {
  back = MENU_BACK; side = 0; pull = 0; stick.end(); for (const o of track.obstacles) o.cool = -1;
  car.reset(back, 0); sling.idle(); sound.quiet(); refresh(); go('menu'); if (cut) Object.assign(cam, VIEW.menu(), { snap: true }); else cam.snap = true, Object.assign(cam, VIEW.menu());
}
function buy(k) {
  if (state !== 'menu') return; sound.start(); const price = cost(k, save[k], save.level), el = $('card-' + k);
  if (save[k] >= MAX || save.coins < price) { sound.nope(); play(el, 'nope'); return; }
  const was = tier(save[k]); save.coins -= price; shownCoins = save.coins; save[k]++; store(); dress(); play(el, 'pop');
  const P = model.position;
  if (tier(save[k]) > was) { // every fifth level: new look
    sound.evolve(); fx.confetti(P.x, P.y + 1, P.z, 110, 9); shake = .5; if (k === 'car') spinMenu = 1;
    toast(k === 'car' ? (isGold() ? 'GOLD WHEELS!' : carName(carId()).toUpperCase() + '!') : k === 'sling' ? 'NEW SLINGSHOT!' : 'MORE MONEY!');
  } else { sound.upgrade(); hop = 1; fx.puff(P.x, P.y, P.z, 5, .5); }
  refresh();
}
let hop = 0;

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
  sound.start(); canvas.setPointerCapture?.(e.pointerId);
  if (state === 'menu') { sound.tap(); go('aim'); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0 }; $('hint').classList.toggle('off', save.runs > 3); }
  else if (state === 'aim' && !drag && !queued) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0 };
  else if (state === 'run' && stick.id === null) stick.begin(e);
  else if (state === 'over' && tState > .45) leaveResult();
});
canvas.addEventListener('pointermove', e => {
  if (drag?.id === e.pointerId) { const h = Math.min(innerHeight * .24, 230); drag.k = clamp((e.clientY - drag.y - 6) / h, 0, 1); side = clamp((e.clientX - drag.x) / h * 1.4, -1.3, 1.3); if (drag.k > .1) $('hint').classList.add('off'); }
  else if (stick.id === e.pointerId) stick.move(e);
});
const lift = e => { if (drag?.id === e.pointerId) { const k = drag.k; drag = null; if (k > .14) queued = k; else { pull = 0; if (save.runs < 4) $('hint').classList.remove('off'); } } else if (stick.id === e.pointerId) stick.end(); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true; const act = e.code === 'Space' || e.code === 'Enter';
  if (act && document.activeElement?.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible') && state === 'menu') return;
  if (act) { e.preventDefault(); sound.start(); if (state === 'menu') { go('aim'); $('hint').classList.toggle('off', save.runs > 3); } else if (state === 'over' && tState > .45) leaveResult(); }
  if (e.code === 'Escape' && state === 'run') quitRun();
});
addEventListener('keyup', e => { keys[e.code] = false; if (state === 'aim' && charge > .14 && /Space|Enter|ArrowDown|KeyS/.test(e.code)) { pull = charge; charge = 0; fire(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
$('corner').addEventListener('click', () => { sound.start(); if (state === 'run') quitRun(); else if (state === 'aim') { drag = null; toMenu(); } else { save.mute = !save.mute; sound.set(!save.mute); setSound(!save.mute); store(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.quiet(); });

// ---- a run ---------------------------------------------------------------------------
function fire() {
  const p = clamp(pull, .15, 1); car.launch(back + 1.6, .45 + .55 * p, Math.atan2(-side, 16)); save.runs++; sound.launch(p); shake = .35 + p * .4; released = false; stick.end(); $('barBest').style.bottom = save.best / track.length * 100 + '%'; $('barBest').style.display = save.best > 5 ? '' : 'none'; hud(true); go('run');
}
let released = false, earned = 0;
const quitRun = () => { if (!car.over) car.over = 'quit'; endRun(); };
function endRun() {
  if (state !== 'run') return; stick.end(); sound.quiet(); const d = Math.floor(car.dist), win = car.over === 'win', rec = d > save.best && save.runs > 1; save.best = Math.max(save.best, d);
  earned = win ? 0 : payout(d, save.income, false); save.coins += earned; store();
  $('resTitle').textContent = win ? 'LEVEL COMPLETE!' : rec ? 'NEW BEST!' : ''; $('resBig').textContent = d + 'm'; $('resCoins').style.visibility = win ? 'hidden' : ''; $('resCoins').lastElementChild.textContent = '+' + fmt(earned); $('resTap').textContent = win ? 'NEXT LEVEL' : 'TAP TO CONTINUE';
  go('over'); if (rec && !win) { const P = model.position; sound.coin(0); if (car.over === 'stopped') fx.confetti(P.x, P.y + 1, P.z, 60, 8); }
}
function leaveResult() {
  sound.tap();
  if (car.over === 'win') { Object.assign(save, { level: save.level + 1, coins: 0, sling: 1, car: 1, income: 1, best: 0 }); store(); shownCoins = 0; splash(); return; }
  const from = shownCoins, to = save.coins, n = clamp(Math.ceil(earned / 25), 3, 12), src = $('resCoins').firstElementChild; flyCoins(src, n, (left, i) => { shownCoins = left ? Math.round(mix(to, from, left / n)) : save.coins; $('coins').textContent = fmt(shownCoins); play($('purse'), 'bump'); if (i % 2 === 0) sound.coin(0); });
  toMenu(); $('coins').textContent = fmt(from);
}
function splash() { // cover the rebuild with the name of the next map
  const w = $('wipe'), m = getMap(save.level); w.children[0].textContent = 'LEVEL ' + save.level; w.children[1].textContent = m.name; w.style.background = { coast: '#45aefb', desert: '#f0913f', snow: '#6fa8ee', city: '#8a3fd0', space: '#27317f' }[m.theme]; w.classList.add('on'); rebuilding = true;
  setTimeout(() => { loadLevel(); rebuilding = false; setTimeout(() => w.classList.remove('on'), 500); }, 350);
}

// ---- camera -----------------------------------------------------------------------------
// orbit around the car: az 0 = straight behind, PI = in front
const tall = () => clamp((1.05 - camera.aspect) / .55, 0, 1);
const VIEW = {
  menu: () => ({ az: 2.5, el: .14, d: mix(14.5, 12.6, tall()), lf: 0, lu: mix(.55, 1.0, tall()), fov: mix(34, 47, tall()) }),
  aim: () => ({ az: 0, el: .48, d: mix(13.5, 15, tall()), lf: 8, lu: .9, fov: mix(52, 67, tall()) }),
  run: () => ({ az: 0, el: .46, d: mix(13.5, 15, tall()), lf: 8, lu: 1, fov: mix(54, 68, tall()) }),
};
const cam = { ...VIEW.menu(), yaw: 0, pitch: 0, f: new THREE.Vector3(), snap: true }, look = new THREE.Vector3();
function moveCamera(dt) {
  const t = VIEW[state === 'menu' || state === 'aim' ? state : 'run'](), k = cam.snap ? 1 : 1 - Math.exp(-dt * (state === 'aim' ? 5.5 : 4));
  for (const q in t) cam[q] = mix(cam[q], t[q], k);
  const F = car.F || track.samples[car.idx], P = model.position;
  // follow a blend of where the track goes and where the car is actually flying
  const S = track.samples, A = S[Math.min(S.length - 1, car.idx + 10)]; let dx = A.f[0], dz = A.f[2]; const hv = Math.hypot(car.v[0], car.v[2]); if (state !== 'menu' && hv > 4) { dx += car.v[0] / hv * 1.1; dz += car.v[2] / hv * 1.1; }
  const yaw = Math.atan2(-dx, -dz); let e = yaw - cam.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); const falling = state === 'over' || car.below > 6;
  if (!falling || cam.snap) { cam.yaw += e * (cam.snap ? 1 : 1 - Math.exp(-dt * 3.6)); cam.pitch = mix(cam.pitch, state === 'run' ? clamp(A.pitch * .55, -.16, .1) : 0, cam.snap ? 1 : 1 - Math.exp(-dt * 2.5)); }
  if (cam.snap) cam.f.copy(P); else if (falling && car.over !== 'win') cam.f.lerp(P, 1 - Math.exp(-dt * .9)); else { const kx = 1 - Math.exp(-dt * 22), ky = 1 - Math.exp(-dt * 10); const ox = P.x - cam.f.x, oy = P.y - cam.f.y, oz = P.z - cam.f.z; cam.f.x += ox * kx; cam.f.z += oz * kx; cam.f.y += oy * ky; }
  const a = cam.yaw + cam.az + (state === 'menu' ? Math.sin(T * .35) * .07 : 0), el = cam.el - cam.pitch, s = Math.sin(a), c = Math.cos(a), y = -REST + .1;
  camera.position.set(cam.f.x + s * Math.cos(el) * cam.d, cam.f.y + y + Math.sin(el) * cam.d, cam.f.z + c * Math.cos(el) * cam.d);
  look.set(cam.f.x - Math.sin(cam.yaw) * cam.lf, cam.f.y + y + cam.lu + Math.sin(cam.pitch) * cam.lf, cam.f.z - Math.cos(cam.yaw) * cam.lf);
  if (shake > .01 && !calm) { const q = shake * .22; camera.position.x += (Math.random() - .5) * q; camera.position.y += (Math.random() - .5) * q; } shake *= Math.exp(-dt * 6);
  const sp = state === 'run' ? clamp((car.speed - 12) / 30, 0, 1) : 0; cam.boost = mix(cam.boost || 0, calm ? 0 : sp * 9, 1 - Math.exp(-dt * 3));
  camera.fov = cam.fov + cam.boost; camera.updateProjectionMatrix(); camera.lookAt(look); cam.snap = false;
}

// ---- drawing the car and the band ---------------------------------------------------------
const qv = new THREE.Quaternion(), spinQ = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), L = new THREE.Vector3(), Rr = new THREE.Vector3(); let roll = 0;
function poseCar(dt) {
  const ex = state === 'run' || state === 'over' ? car.acc : 0, { p, v, Y } = car; hop = Math.max(0, hop - dt * 3.2); spinMenu = Math.max(0, spinMenu - dt * 1.1);
  qv.set(...car.q); if (spinMenu > 0) qv.multiply(spinQ.setFromAxisAngle(yAxis, ease(spinMenu) * Math.PI * 4)); model.quaternion.copy(qv);
  const up = Math.sin(hop * Math.PI) * .45; model.position.set(p[0] + v[0] * ex - Y[0] * REST, p[1] + v[1] * ex - Y[1] * REST + up, p[2] + v[2] * ex - Y[2] * REST);
  const W = model.userData.wheels; roll += (state === 'run' || state === 'over' ? car.spin : 0) * dt;
  W.forEach((w, i) => { w.position.y = mix(w.position.y, .36 + clamp(car.comp[i], -.14, .16), .5); w.rotation.y = i < 2 ? -car.steer * .42 : 0; w.userData.spin.rotation.x = -roll; });
}
function holdBand() {
  const { X, Z } = car, b = model.position, hw = .74, hl = model.userData.L / 2 + .06; L.set(b.x - X[0] * hw + Z[0] * hl, b.y + .55, b.z - X[2] * hw + Z[2] * hl); Rr.set(b.x + X[0] * hw + Z[0] * hl, b.y + .55, b.z + X[2] * hw + Z[2] * hl); sling.hold(L, Rr);
}

let hudD = -1, hudK = -1;
function hud(force) {
  const d = Math.floor(car.dist), k = Math.round(car.speed * 3.6); if (force) hudD = hudK = -1;
  if (d !== hudD) { hudD = d; $('dist').textContent = d + 'm'; const f = d / track.length * 100; $('barFill').style.height = f + '%'; $('barPct').style.bottom = f + '%'; $('barPct').textContent = Math.floor(f) + '%'; }
  if (k !== hudK) { hudK = k; $('kmh').textContent = k; $('arc').style.strokeDasharray = clamp(k / Math.max(90, topSpeed(map, save.level, save.car)) * 100, 0, 100) + ' 200'; }
}

// ---- main loop ------------------------------------------------------------------------------
let last = 0, slow = 0, scrapeT = 0, lastGround = 4, endT = 0, moved = 0, smokeT = 0;
function tick(ms) {
  requestAnimationFrame(tick); const raw = (ms - last) / 1000, dt = clamp(raw, .001, .05); last = ms; if (rebuilding || !track) return; T += dt; tState += dt;
  if (raw < .2 && document.visibilityState === 'visible') { slow = mix(slow, raw, .02); if (slow > .026 && ratio > 1 && T > 4) { ratio = Math.max(1, ratio - .25); slow = .017; resize(); } } // keep weak phones smooth

  if (state === 'menu') { car.reset(back, 0); }
  else if (state === 'aim') {
    const hold = keys.Space || keys.Enter || keys.ArrowDown || keys.KeyS; if (hold && tState > .25) { charge = Math.min(1, charge + dt * 1.15); side = mix(side, ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * 1.1, .1); } else charge = 0;
    const want = queued || (drag ? drag.k : charge), was = pull; pull = mix(pull, want, 1 - Math.exp(-dt * 16)); if (!drag && !hold) side = mix(side, 0, .15);
    const b = mix(REST_BACK, FULL_BACK, Math.pow(pull, .85)), arrive = ease(clamp(tState / .55, 0, 1)); back = arrive < 1 ? mix(MENU_BACK, b, arrive) : b; car.reset(back, side * arrive); roll += 0; moved = mix(moved, Math.abs(pull - was) / dt, .2); sound.stretch(pull, pull > .05 && moved > .12);
    if (pull > .93) shake = Math.max(shake, .12);
    if (queued && arrive >= 1 && (tState > .7 || pull > queued * .96)) { pull = queued; queued = 0; fire(); }
  } else {
    input.x = stick.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.y = stick.y + (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (state === 'over') input.x = input.y = 0;
    if (car.below < 60) car.step(dt, input); // stop simulating once it's long gone
    if (state === 'run') {
      const e = car.ev, P = car.p, sp = car.speed; sound.drive(sp, car.grounded > 0); if (!released && car.launched) { released = true; sling.release(); }
      if (e.hit) { sound.clang(); shake = 1; fx.spark(e.sx, e.sy, e.sz, car.v, 46, 10); }
      const bump = Math.max((e.land || 0) * .8, e.impact); if (bump > 4.5) { sound.thud(bump / 16); shake = Math.max(shake, Math.min(.9, bump / 16)); const y = P[1] - .45; fx.spark(P[0] + car.Z[0] * 1.6, y, P[2] + car.Z[2] * 1.6, car.v, Math.min(60, bump * 4.5), 4 + bump * .4); fx.puff(P[0], y, P[2], 5, .5); }
      scrapeT -= dt; if (e.scrape > 5 && scrapeT < 0) { scrapeT = .05; fx.spark(e.sx, e.sy, e.sz, car.v, 5, 4); sound.scrape(Math.min(1, e.scrape / 25)); }
      if (model.userData.rust && (smokeT += dt) > .09 && car.launched) { smokeT = 0; const b = model.position; fx.puff(b.x + car.Z[0] * 2.3, b.y + .2, b.z + car.Z[2] * 2.3, 1, .32, GREY); }
      if (model.userData.rocket && car.launched && sp > 8) { const b = model.position; fx.spark(b.x + car.Z[0] * 2.6, b.y + .9, b.z + car.Z[2] * 2.6, [-car.Z[0] * -6, 0, -car.Z[2] * -6], 1, 1); }
      fx.wind(camera, car.v, sp, dt); hud();
      if (car.over) { if (endT === 0) { if (car.over === 'fell') sound.fall(); if (car.over === 'win') { sound.win(); celebrate(); } } endT += dt; if (endT > (car.over === 'win' ? 1.5 : car.over === 'fell' ? .35 : .25)) endRun(); } else endT = 0;
    } else if (car.over === 'win' && tState < 6 && Math.random() < dt * 2.2) celebrate();
  }
  poseCar(dt); if (state === 'aim' || (state === 'run' && !car.launched)) { if (tState > .4 || state === 'run') holdBand(); else sling.idle(); } else sling.update(dt);
  deck.update(car.active ? car.t : T); moveCamera(dt); world.update(dt, camera, car, model.position); fx.update(dt);
  renderer.render(scene, camera);
}
const GREY = new THREE.Color(0x8a8a8a);
function celebrate() { const F = track.samples[Math.min(track.samples.length - 1, car.idx + 12)]; for (const s of [-1, 1]) fx.confetti(F.x + F.r[0] * 7 * s, F.y + 1, F.z + F.r[2] * 7 * s, 70, 14); }

// ---- go -----------------------------------------------------------------------------------------
buildCards(buy); sound.set(!save.mute); setSound(!save.mute);
document.fonts?.load('20px Sling').catch(() => {}); loadLevel(); requestAnimationFrame(t => { last = t; tick(t); });
// handy from the console and for the automated checks
window.slingcar = { get state() { return state; }, get car() { return car; }, get track() { return track; }, get save() { return save; }, THREE, renderer, cheat(o) { Object.assign(save, o); store(); shownCoins = save.coins; loadLevel(); }, fire: k => { pull = k; go('aim'); back = 6.6; car.reset(back, 0); fire(); }, input, stick,
  skip(d, drive) { for (let i = 0; i < 20000 && !car.over && car.dist < d; i++) { car.step(1 / 60, drive?.(car) || { x: 0, y: 0 }); if (car.launched && !released) { released = true; sling.release(); } } poseCar(.016); cam.snap = true; } };
