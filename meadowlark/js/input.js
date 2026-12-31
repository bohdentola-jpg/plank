// Touch, mouse, keyboard and controller, all boiled down to the same few verbs.
import { clamp, dist } from './util.js';
import * as U from './ui.js';
import * as sim from './sim.js';
import { S } from './state.js';
const { UI } = U, { G } = sim;

export const I = { x: 0, z: 0, run: false, held: false, cap: null }; // cap: something else (placing, dancing) has the controls
const keys = new Set(); const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const playing = () => S && !U.blocking() && !G.cine && !G.noHud;
let dest = null, pointerHeld = null;

export function verb(v) {
  if (I.cap) { if (I.cap(v) !== false) return; }
  if (U.blocking()) { if (v === 'act') U.press(); else if (v === 'back') U.back(); else if (v === 'prev' || v === 'next') U.tabStep(v === 'next' ? 1 : -1); else if ({ up: 1, down: 1, left: 1, right: 1 }[v]) U.nav(v === 'left' ? -1 : v === 'right' ? 1 : 0, v === 'up' ? -1 : v === 'down' ? 1 : 0); else if (v === 'book' || v === 'pack' || v === 'pause') U.back(); return; }
  if (G.cine) { if (v === 'act' || v === 'back' || v === 'pause') G.skip?.(); return; } if (!playing()) return;
  const f = { act, pack: () => UI.stores(), book: () => UI.almanac(), works: () => UI.works(), pause: () => UI.pause(), back: () => UI.pause(), swap: () => UI.cycle(1), swapb: () => UI.cycle(-1), prev: () => U.slotStep(-1), next: () => U.slotStep(1), left: () => U.slotStep(-1), right: () => U.slotStep(1), up: () => UI.cycle(1), down: () => UI.chores(sim.active().m), fast: () => U.speed(), rotl: () => (G.rig.wantYaw += Math.PI / 4), rotr: () => (G.rig.wantYaw -= Math.PI / 4), zin: () => zoom(-0.12), zout: () => zoom(0.12) }[v]; f?.();
}
export const zoom = (d) => { G.rig.zoom = clamp(G.rig.zoom + d, 0, 1); };
function act() { const a = sim.active(); if (!a) return; if (a.work && !a.fish) { if (a.work.pose === 'sit' || a.work.pose === 'dance') { a.work = null; return; } I.held = true; return; } a.path = null; const o = sim.options(); if (o) { if (!a.fish) a.face(o.x, o.z); a.stopWork = 0; o.run(); } }
UI.onAct = (d) => { I.held = d; if (d) verb('act'); };

addEventListener('pointerdown', (e) => { G.wake?.(); if (e.pointerType) U.setDevice(e.pointerType === 'mouse' ? 'key' : 'touch'); }, true);
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape' || e.key === 'Enter') e.target.blur(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code; U.setDevice('key'); G.wake?.();
  if (MOVE[c]) { e.preventDefault(); if (U.blocking() || I.cap) { const [x, z] = MOVE[c]; if (I.cap && !U.blocking()) keys.add(c); verb(x < 0 ? 'left' : x > 0 ? 'right' : z < 0 ? 'up' : 'down'); } else keys.add(c); return; }
  const m = { KeyE: 'act', Space: 'act', Enter: 'act', Escape: 'back', KeyI: 'pack', KeyB: 'book', KeyJ: 'book', KeyV: 'works', KeyP: 'pause', Tab: e.shiftKey ? 'swapb' : 'swap', BracketLeft: 'prev', BracketRight: 'next', KeyQ: 'rotl', KeyR: 'rotr', Equal: 'zin', Minus: 'zout', KeyF: 'fast', NumpadAdd: 'zin', NumpadSubtract: 'zout' }[c]; if (m) { e.preventDefault(); if (e.repeat && m !== 'zin' && m !== 'zout') return; if (m === 'act') I.held = true; verb(m); } if (/^Digit[1-9]$/.test(c) && playing()) U.pickSlot(+c[5] - 1); if (c.startsWith('Shift')) keys.add('run');
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code.startsWith('Shift')) keys.delete('run'); if (['KeyE', 'Space', 'Enter'].includes(e.code)) I.held = false; }); addEventListener('blur', () => { keys.clear(); I.held = false; stick = null; });

// ---------- fingers & mouse ----------
const cv = U.$('#view'), pts = new Map(); let stick = null, pinch = 0;
const groundAt = (e) => G.rig.pick(e.clientX, e.clientY, G.stage, (x, z) => Math.max(-0.6, G.world.groundY(x, z)));
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') U.setDevice('touch'); else U.setDevice('key'); G.wake?.(); try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ } const p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), b: e.button, touch: e.pointerType !== 'mouse' }; pts.set(e.pointerId, p); if (I.ptr) { I.ptr('down', e, groundAt(e)); return; } if (G.cine) { G.skip?.(); return; } if (!playing()) return;
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = dist(a.x, a.y, b.x, b.y); if (!stick) { dest = null; a.zone = b.zone = 0; } return; } if (p.touch && e.clientX < innerWidth * 0.46 && !stick) { p.zone = 1; return; } if (!p.touch && e.button === 0) { pointerHeld = p; tap(e); }
});
cv.addEventListener('pointermove', (e) => {
  const p = pts.get(e.pointerId); if (I.ptr) { if (p || e.pointerType === 'mouse') I.ptr('move', e, groundAt(e)); return; } if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (!playing()) return; const far = dist(p.x, p.y, p.x0, p.y0);
  if (p.zone && !stick && far > 9) { stick = p; U.stickE.classList.remove('hide'); U.stickE.style.left = p.x0 + 'px'; U.stickE.style.top = p.y0 + 'px'; } if (stick === p) { const R_ = U.stickE.offsetWidth * 0.42, k = Math.min(1, far / R_), a = Math.atan2(p.y - p.y0, p.x - p.x0); p.sx = Math.cos(a) * k; p.sy = Math.sin(a) * k; U.stickE.firstChild.style.transform = `translate(${p.sx * R_}px, ${p.sy * R_}px)`; if (far > R_ * 1.5) { p.x0 = p.x - Math.cos(a) * R_ * 1.5; p.y0 = p.y - Math.sin(a) * R_ * 1.5; U.stickE.style.left = p.x0 + 'px'; U.stickE.style.top = p.y0 + 'px'; } return; }
  if (pts.size === 2 && !stick) { const [a, b] = [...pts.values()], d = dist(a.x, a.y, b.x, b.y); zoom((pinch - d) / 420); pinch = d; p.moved = 1; return; } if (p.touch ? !p.zone && far > 12 : p.b === 2) { p.moved = 1; G.rig.wantYaw -= dx * 0.006; G.rig.yaw = G.rig.wantYaw; zoom(dy * 0.0022); }
});
const up = (e) => {
  const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (I.ptr) { I.ptr('up', e, groundAt(e)); return; } if (!p) return; if (stick === p) { stick = null; U.stickE.classList.add('hide'); return; } if (pointerHeld === p) { pointerHeld = null; if (performance.now() - p.t > 350) { const a = S && sim.active(); if (a && !dest?.act) a.path = null; } return; } if (!playing() || p.moved) return; if (p.touch && performance.now() - p.t < 420) tap(e);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (stick === p) { stick = null; U.stickE.classList.add('hide'); } });
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (playing()) zoom(clamp(e.deltaY, -90, 90) * 0.0009); }, { passive: false }); addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Tap anywhere: walk there, and if there is something to do, do it.
function tap(e) {
  const g = groundAt(e), a = sim.active(); if (!g || !a) return; if (a.fish) { sim.reel(a); return; } if (a.work) { if (a.work.pose === 'sit') a.work = null; else { a.stopWork = 1; } } let best = null, bd = 1.3;
  const see = (x, y, z, r, o) => { const p = G.rig.project(x, G.world.groundY(x, z) + y, z, G.stage), d = dist(p.x, p.y, e.clientX, e.clientY) / (G.stage.cssH / G.rig.v.dist / 0.58) / r; if (d < bd) { bd = d; best = o; } };
  for (const b of G.actors.values()) if (b !== a && !b.hidden) see(b.x, 1, b.z, 1, { x: b.x, z: b.z, mv: b, r: 1.5 }); for (const b of G.beasts || []) see(b.x, 0.5, b.z, 0.9, { x: b.x, z: b.z, mv: b, r: 1.2 }); for (const k of S.things) if (Math.abs(k.x - g.x) < 3 && Math.abs(k.z - g.z) < 3) see(k.x, 0.35, k.z, 0.7, { x: k.x, z: k.z, r: 1.1 }); for (const b of G.flies || []) see(b.x, b.y, b.z, 0.8, { x: b.x, z: b.z, mv: b, r: 1.2 });
  if (!best) for (const t of G.world.trees) if (!t.down && Math.abs(t.x - g.x) < 6 && Math.abs(t.z - g.z) < 7) { see(t.x, 0.8, t.z, 0.9, { x: t.x, z: t.z, r: 1.35 }); }
  for (const [x, z, y] of G.spots?.() || []) see(x, y || 1, z, 1.5, { x, z, r: 1.7 });
  const [tx, tz] = [Math.floor(g.x), Math.floor(g.z)], tile = S.tiles[sim.tkey(tx, tz)]; if (!best && (tile || (S.sel !== 'hand' && sim.canTill(tx, tz)))) best = { x: tx + 0.5, z: tz + 0.5, r: 0.95, tile: 1 }; const t = best || { x: g.x, z: g.z, r: 0 }; dest = { ...t, act: !!best, t: 0 }; go(a); sim.puff('fx:spark', g.x, G.world.groundY(g.x, g.z) + 0.05, g.z, { life: 0.35 });
}
function go(a) { const d = dest; a.run = dist(a.x, a.z, d.x, d.z) > 5; const fin = () => { if (dest !== d) return; if (d.act) { const x = d.mv ? d.mv.x : d.x, z = d.mv ? d.mv.z : d.z; if (d.mv && dist(a.x, a.z, x, z) > 2 && d.t < 3) { d.t++; d.x = x; d.z = z; go(a); return; } a.face(x, z); if (d.tile && dist(a.x, a.z, x, z) < 0.55) { a.x = x + 0.02; a.z = z + 0.85; a.h = Math.PI; } const o = sim.options(); if (o && dist(o.x, o.z, x, z) < 1.9) o.run(); } dest = null; }; if (!a.go(d.x, d.z, fin, d.r)) { a.go(d.x, d.z, fin, 3); } }

// ---------- controller ----------
let prev = [], rep = {}; const B = { 0: 'act', 1: 'back', 2: 'pack', 3: 'book', 4: 'prev', 5: 'next', 7: 'swap', 8: 'works', 9: 'pause', 10: 'fast', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
G.rumble = (s, ms) => { if (UI.device !== 'pad') return; const p = navigator.getGamepads?.()[I.pi]; p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.6 }).catch(() => {}); };
function pad(dt) {
  let p = null; const L = navigator.getGamepads?.() || []; for (let i = 0; i < L.length; i++) if (L[i]?.connected) { p = L[i]; I.pi = i; break; } if (!p) return null; const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82), ax = p.axes.map(dz), dn = p.buttons.map((b) => b.pressed || b.value > 0.5); const any = dn.some((d, i) => d && !prev[i]) || ax.some((v) => Math.abs(v) > 0.3); if (any) { U.setDevice('pad'); G.wake?.(); }
  dn.forEach((d, i) => { const v = B[i]; if (d && !prev[i]) { rep[i] = 0.38; if (v === 'act') I.held = true; if (v) verb(v); } else if (d && i > 11 && (U.blocking() || I.cap)) { rep[i] -= dt; if (rep[i] <= 0) { rep[i] = 0.11; verb(v); } } if (!d && prev[i] && v === 'act') I.held = false; }); prev = dn; if (!playing() && !I.cap && U.blocking()) { const d = Math.abs(ax[0]) > Math.abs(ax[1]) ? (ax[0] > 0.45 ? 'right' : ax[0] < -0.45 ? 'left' : null) : ax[1] > 0.45 ? 'down' : ax[1] < -0.45 ? 'up' : null; if (d !== rep.s) { rep.s = d; rep.st = 0.36; if (d) verb(d); } else if (d) { rep.st -= dt; if (rep.st < 0) { rep.st = 0.12; verb(d); } } if (Math.abs(ax[3]) > 0.2) U.top()?.el.querySelector('.scroll')?.scrollBy(0, ax[3] * 900 * dt); } else rep.s = null;
  if (playing()) { if (ax[2]) G.rig.wantYaw -= ax[2] * dt * 2.4, (G.rig.yaw = G.rig.wantYaw); if (ax[3]) zoom(ax[3] * dt * 0.8); } return { x: ax[0], z: ax[1], run: dn[6] };
}
// Hold the button and walk: each square in the row is seen to as you come to it.
const ROW = new Set(['till', 'plant', 'water', 'harvest', 'weed', 'dung']);
export function update(dt) {
  let x = 0, z = 0, run = keys.has('run'); for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } const p = pad(dt); if (p) { if (Math.hypot(p.x, p.z) > Math.hypot(x, z)) { x = p.x; z = p.z; } run ||= p.run; } if (stick) { x = stick.sx || 0; z = stick.sy || 0; run = Math.hypot(x, z) > 0.96; } I.x = x; I.z = z; I.run = run;
  if (!playing()) { return; } const a = sim.active(); if (!a) return; if (Math.hypot(x, z) > 0.12) { dest = null; if (a.fish) { sim.endFish(a); return; } if (a.work) { if (['sit', 'dance'].includes(a.work.pose)) a.work = null; else { a.stopWork = 1; return; } } a.path = null; a.then = null; if (I.held && !a.fish) { const o = sim.options(); if (o && ROW.has(o.k)) { a.stopWork = 0; o.run(); return; } } const y = G.rig.v.yaw, c = Math.cos(y), s = Math.sin(y); sim.drive(a, c * x + s * z, -s * x + c * z, dt, run); return; }
  if (pointerHeld && performance.now() - pointerHeld.t > 350 && !dest?.act) { pointerHeld.rt = (pointerHeld.rt || 0) - dt; if (pointerHeld.rt <= 0) { pointerHeld.rt = 0.2; const g = G.rig.pick(pointerHeld.x, pointerHeld.y, G.stage, (q, w) => G.world.groundY(q, w)); if (g) { a.run = 1; a.go(g.x, g.z); } } } if (I.held && !a.work && !a.path && !a.fish) { I.hr = (I.hr || 0) - dt; if (I.hr <= 0) { I.hr = 0.12; const o = sim.options(); if (o && ['harvest', 'water', 'plant', 'till', 'job', 'tree', 'thing', 'weed', 'dung', 'split'].includes(o.k)) o.run(); } }
}
