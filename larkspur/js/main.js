// Boot: canvas, loop, input, saving (on this device and, when signed in, to your account).
import { Renderer } from './render.js';
import { Renderer3D, canUse3D } from './render3d.js';
import { UI } from './ui.js';
import { Game, readLocalSave, clearLocalSave, newState } from './game.js';
import * as audio from './audio.js';
import { clamp } from './util.js';

let cv = document.getElementById('world');
const ui = new UI(document.getElementById('ui'));
// The island is drawn in 3D where the browser allows it, and flat otherwise.
const r = (() => {
  if (canUse3D()) {
    try { return new Renderer3D(cv); } catch (e) { console.warn('3D view unavailable', e); }
    const fresh = document.createElement('canvas');
    fresh.id = 'world';
    cv.replaceWith(fresh);
    cv = fresh;
  }
  return new Renderer(cv);
})();
const game = new Game(r, ui);
ui.bind(game);
window.__game = game;
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// ---------------------------------------------------------------- cloud save
const cloud = { ref: null, state: 'pending', base: 0, writing: false, pending: null, timer: 0, last: 0, remote: null, unknown: false };
const cloudReady = (async () => {
  try {
    const c = self.claude;
    if (!c || typeof c.use !== 'function') throw 0;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (!db || !user) throw 0;
    const id = await user.id();
    if (!id) throw 0;
    cloud.ref = db.doc(`data/users/${id}/main`);
    const snap = await cloud.ref.get();
    if (snap.exists) {
      const d = snap.data();
      try { cloud.remote = JSON.parse(d.data); } catch { cloud.remote = null; }
    } else if (snap.metadata && snap.metadata.fromCache) cloud.unknown = true;
    cloud.state = 'ready';
    game.cloud = true;
  } catch { cloud.state = 'none'; }
  return cloud;
})();

async function flushCloud() {
  clearTimeout(cloud.timer);
  if (cloud.state !== 'ready' || cloud.writing || !cloud.pending) return;
  cloud.writing = true;
  try {
    if (cloud.unknown) {
      const snap = await cloud.ref.get();
      if (snap.metadata && snap.metadata.fromCache) { cloud.writing = false; cloud.timer = setTimeout(flushCloud, 8000); return; }
      cloud.unknown = false;
      if (snap.exists && (snap.data().savedAt || 0) > cloud.base) { cloud.state = 'blocked'; ui.notice('This island has newer progress saved from another device. Reload to pick it up.', 6000); cloud.writing = false; return; }
    }
    const p = cloud.pending;
    cloud.pending = null;
    await cloud.ref.set({ savedAt: p.savedAt, data: p.data });
    cloud.base = p.savedAt;
    cloud.last = Date.now();
  } catch { /* try again on the next save */ }
  cloud.writing = false;
  if (cloud.pending) cloud.timer = setTimeout(flushCloud, 6000);
}
game.onSave = (s) => {
  if (cloud.state !== 'ready') return;
  cloud.pending = { savedAt: s.savedAt, data: JSON.stringify(s) };
  const since = Date.now() - cloud.last;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(flushCloud, since > 6000 ? 300 : 6000 - since);
};
// a save that arrives after we started playing must not be overwritten by accident
function checkLateCloud() {
  if (cloud.state !== 'ready') return;
  const rs = cloud.remote && cloud.remote.savedAt || 0;
  if (rs > cloud.base) { cloud.state = 'blocked'; ui.notice('There is newer progress saved on your account. Reload to pick it up.', 6000); }
}

function newest(a, b) { if (!a) return b; if (!b) return a; return (a.savedAt || 0) >= (b.savedAt || 0) ? a : b; }

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const t = now / 1000;
  try {
    game.update(dt, t);
    ui.tick(dt, t);
    r.draw(game, t);
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
const onResize = () => { r.resize(); r.follow(game.mode === 'play' ? game.player.x : r.cam.x, game.mode === 'play' ? game.player.y : r.cam.y, 1, true, game.map); };
addEventListener('resize', onResize);
if (window.visualViewport) visualViewport.addEventListener('resize', onResize);

// ---------------------------------------------------------------- touch: drag anywhere for a joystick, tap to walk
let ptr = null;
const RAD = 50;
cv.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (game.mode !== 'play' || ptr) return;
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), active: false };
  try { cv.setPointerCapture(e.pointerId); } catch {}
  e.preventDefault();
});
cv.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  let dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  const d = Math.hypot(dx, dy);
  if (!ptr.active && d > 11) ptr.active = true;
  if (!ptr.active) return;
  if (d > RAD * 1.6) { const k = (d - RAD * 1.6) / d; ptr.x += dx * k; ptr.y += dy * k; dx = e.clientX - ptr.x; dy = e.clientY - ptr.y; }
  const dd = Math.hypot(dx, dy) || 1;
  const mag = clamp((dd - 6) / (RAD - 6), 0, 1);
  game.setStick(dx / dd, dy / dd, mag);
  const kr = Math.min(dd, RAD);
  ui.showStick(true, ptr.x, ptr.y, dx / dd * kr, dy / dd * kr);
});
const endPtr = (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  if (!ptr.active && e.type === 'pointerup' && performance.now() - ptr.t < 450) game.tap(e.clientX, e.clientY);
  ptr = null;
  game.setStick(0, 0, 0);
  ui.showStick(false);
};
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------------------------------------------------------------- keyboard
const DIRS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  audio.unlock();
  const k = e.code;
  if (game.mode !== 'play') return;
  if (DIRS[k]) {
    if (ui.chooser && (DIRS[k] === 'up' || DIRS[k] === 'down')) { ui.key(DIRS[k]); e.preventDefault(); return; }
    game.input.keys.add(DIRS[k]); e.preventDefault(); return;
  }
  if (k === 'ShiftLeft' || k === 'ShiftRight') { game.input.keys.add('slow'); return; }
  if (k === 'Space' || k === 'Enter' || k === 'KeyE') { e.preventDefault(); if (e.repeat) return; if (!ui.key('act')) game.action(); return; }
  if (k === 'Escape') { ui.key('esc'); return; }
  if (/^Digit[1-9]$/.test(k)) { ui.key(k.slice(5)); return; }
  if (k === 'KeyB') { if (!ui.key('bag') && !ui.busy) ui.openBag(game); return; }
  if (k === 'KeyJ' || k === 'KeyN') { if (!ui.key('book') && !ui.busy) ui.openJournal(game); }
});
addEventListener('keyup', (e) => {
  if (DIRS[e.code]) game.input.keys.delete(DIRS[e.code]);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') game.input.keys.delete('slow');
});
addEventListener('blur', () => game.input.keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && game.mode === 'play') { game.save(); flushCloud(); }
  if (document.visibilityState === 'visible') { last = performance.now(); }
});

// ---------------------------------------------------------------- title flow
function begin(save, isNew) {
  ui.hideTitle();
  game.load(save);
  game.startPlay(isNew);
  game.save();
  cloudReady.then(() => { if (cloud.state === 'ready' && !isNew) checkLateCloud(); if (cloud.state === 'ready') game.save(); });
}
async function title() {
  game.mode = 'title';
  ui.hud(false);
  game.state = newState();
  game.setMap(game.island);
  for (const n of game.npcs) game.placeNpc(n, true);
  ui.showTitle(false, '', null, () => {});
  ui.titleEl.querySelector('.tbtns').classList.add('wait');
  await Promise.race([cloudReady, wait(2600)]);
  const local = readLocalSave();
  const save = newest(local, cloud.remote);
  const known = cloud.state !== 'pending';
  const startNew = () => ui.showCreate(newState().look, (name, look) => {
    const s = newState();
    s.name = name;
    s.look = look;
    cloud.base = known ? Number.MAX_SAFE_INTEGER : 0;
    if (!known) cloudReady.then(() => { if (cloud.state === 'ready' && cloud.remote) checkLateCloud(); });
    clearLocalSave();
    begin(s, true);
  });
  ui.showTitle(!!save, save && save.name, () => { cloud.base = save.savedAt || 0; begin(save, false); }, startNew);
}
game.onRestart = () => {
  clearLocalSave();
  game.mode = 'title';
  ui.hud(false);
  game.setMap(game.island);
  ui.showCreate(newState().look, (name, look) => {
    const s = newState();
    s.name = name; s.look = look;
    cloud.base = Number.MAX_SAFE_INTEGER;
    begin(s, true);
  });
};

function boot(data) {
  requestAnimationFrame(frame);
  const hotState = data && data.mode === 'play' && data.state;
  if (hotState) { cloud.base = hotState.savedAt || 0; begin(hotState, false); }
  else title();
}
const hot = self.claude && self.claude.hot;
if (hot) hot.snapshot(() => ({ mode: game.mode, state: game.mode === 'play' ? game.snapshot() : null }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data || {});
