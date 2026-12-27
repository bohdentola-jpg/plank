// Keyboard + mouse, gamepads and touch, all reduced to the same small command.
export const KEYS = {};
const edge = new Set();
const mouse = { dx: 0, dy: 0, l: false, r: false, drag: false };
let touchUI = null;
export const lastDevice = { kind: 'keys' };

const TYPING = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
export function initInput(el) {
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) lastDevice.kind = 'touch';
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') lastDevice.kind = 'touch'; }, true);
  addEventListener('keydown', (e) => { if (TYPING()) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) edge.add(e.code); KEYS[e.code] = true; lastDevice.kind = 'keys'; });
  addEventListener('keyup', (e) => { KEYS[e.code] = false; });
  addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; lastDevice.kind = 'keys'; if (e.button === 0) { mouse.l = true; edge.add('M0'); } if (e.button === 2) { edge.add('M2'); } mouse.drag = true; if (el.dataset.lock === '1' && !document.pointerLockElement) { try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* embedded frames may refuse */ } } });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { mouse.l = false; mouse.drag = false; } });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (document.pointerLockElement || mouse.drag)) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; } });
}
let released = -1e9;
export function releasePointer() { released = performance.now(); if (document.pointerLockElement) document.exitPointerLock(); }
/** Escape leaves pointer lock without a keydown, so treat an unexpected unlock as a pause. */
export function onUnlock(fn) { document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && performance.now() - released > 400) fn(); }); }

/* ---------------------------------------------------------------- touch */
export function initTouch(root) {
  touchUI = { root, mx: 0, my: 0, lx: 0, ly: 0, down: {}, edges: new Set(), id: null, lid: null };
  const stick = root.querySelector('.stick'), nub = stick.querySelector('i'), T = touchUI;
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return; lastDevice.kind = 'touch'; const b = e.target.closest('[data-b]');
    if (b) { T.down[b.dataset.b] = e.pointerId; T.edges.add(b.dataset.b); b.classList.add('on'); b.setPointerCapture?.(e.pointerId); return; }
    if (e.clientX < innerWidth * 0.45 && T.id === null) { T.id = e.pointerId; T.ox = e.clientX; T.oy = e.clientY; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); }
    else if (T.lid === null) { T.lid = e.pointerId; T.px = e.clientX; T.py = e.clientY; }
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId === T.id) { let x = e.clientX - T.ox, y = e.clientY - T.oy; const l = Math.hypot(x, y), R = 56; if (l > R) { x *= R / l; y *= R / l; } T.mx = x / R; T.my = y / R; nub.style.transform = `translate(${x}px,${y}px)`; }
    else if (e.pointerId === T.lid) { T.lx += e.clientX - T.px; T.ly += e.clientY - T.py; T.px = e.clientX; T.py = e.clientY; }
  });
  const up = (e) => { if (e.pointerId === T.id) { T.id = null; T.mx = T.my = 0; nub.style.transform = ''; stick.classList.remove('on'); } if (e.pointerId === T.lid) T.lid = null; for (const k in T.down) if (T.down[k] === e.pointerId) { delete T.down[k]; root.querySelector(`[data-b="${k}"]`)?.classList.remove('on'); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

/* -------------------------------------------------------------- gamepad */
const pads = {};
function readPad(i) {
  let gp = null; try { gp = [...(navigator.getGamepads?.() || [])].filter(Boolean)[i]; } catch { /* no gamepad API */ }
  const st = pads[i] ||= { prev: [], e: new Set() }; st.e.clear(); if (!gp) return null;
  const dz = (v) => (Math.abs(v || 0) > 0.17 ? v : 0);
  gp.buttons.forEach((b, k) => { const on = b.pressed || b.value > 0.5; if (on && !st.prev[k]) { st.e.add(k); lastDevice.kind = 'pad'; } st.prev[k] = on; });
  const o = { mx: dz(gp.axes[0]), my: dz(gp.axes[1]), lx: dz(gp.axes[2]), ly: dz(gp.axes[3]), on: st.prev, e: st.e }; if (Math.hypot(o.mx, o.my) > 0.3) lastDevice.kind = 'pad'; return o;
}
export const padCount = () => { try { return [...(navigator.getGamepads?.() || [])].filter(Boolean).length; } catch { return 0; } };

/** One player's frame of input. src: 'all' | 'keys' | 'pad0' | 'pad1' */
export function readPlayer(src = 'all') {
  const c = { mx: 0, my: 0, yaw: 0, pit: 0, boost: false, jump: false, jumpHeld: false, dive: false, ability: false, sw: false, throwTo: -1, lob: false, snap: false, play: -1, pause: false, use: false, board: false, ok: false, back: false, nav: 0, navx: 0, any: false, padOk: false, aim: false };
  const K = (k) => !!KEYS[k], E = (k) => edge.has(k);
  if (src === 'all' || src === 'keys') {
    c.mx += (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0); c.my += (K('KeyS') ? 1 : 0) - (K('KeyW') ? 1 : 0);
    if (src === 'all' || src === 'keys') { c.mx += (K('ArrowRight') ? 1 : 0) - (K('ArrowLeft') ? 1 : 0); c.my += (K('ArrowDown') ? 1 : 0) - (K('ArrowUp') ? 1 : 0); }
    c.yaw += mouse.dx * 0.0032; c.pit += mouse.dy * 0.0026; mouse.dx = mouse.dy = 0;
    c.boost = K('ShiftLeft') || K('ShiftRight'); c.jump = E('Space'); c.jumpHeld = K('Space'); c.dive = E('M0') || E('KeyC') || E('KeyJ'); c.ability = E('KeyF') || E('KeyE'); c.sw = E('KeyQ') || E('M2');
    for (let i = 0; i < 4; i++) if (E('Digit' + (i + 1))) { c.throwTo = i; c.play = i; } c.lob = K('KeyR') || K('ControlLeft') || K('AltLeft');
    c.snap = E('Space') || E('Enter'); c.pause = E('Escape') || E('KeyP'); c.use = E('KeyE') || E('Enter'); c.board = E('KeyB') || E('Tab');
    c.ok = E('Enter') || E('Space'); c.back = E('Escape'); c.nav = (E('ArrowDown') || E('KeyS') ? 1 : 0) - (E('ArrowUp') || E('KeyW') ? 1 : 0); c.navx = (E('ArrowRight') || E('KeyD') ? 1 : 0) - (E('ArrowLeft') || E('KeyA') ? 1 : 0);
    if (edge.size) c.any = true;
  }
  if (src !== 'keys') {
    const p = readPad(src === 'pad1' ? 1 : 0);
    if (p) {
      const e = (k) => p.e.has(k), aim = p.on[6];
      c.mx += p.mx; c.my += p.my; c.yaw += p.lx * 0.045; c.pit += p.ly * 0.03; c.boost ||= p.on[7]; c.aim = aim;
      if (aim) { for (const [b, i] of [[2, 0], [3, 1], [1, 2], [0, 3]]) if (e(b)) c.throwTo = i; c.lob ||= p.on[5]; }
      else { c.jump ||= e(0); c.jumpHeld ||= p.on[0]; c.dive ||= e(2); c.ability ||= e(3); c.sw ||= e(1); }
      c.sw ||= e(4); c.snap ||= e(0); for (const [b, i] of [[12, 0], [15, 1], [13, 2], [14, 3]]) if (e(b)) c.play = i; c.pause ||= e(9); c.use ||= e(2); c.board ||= e(3); c.ok ||= e(0); c.padOk = e(0); c.back ||= e(1);
      c.nav += (e(13) ? 1 : 0) - (e(12) ? 1 : 0); c.navx += (e(15) ? 1 : 0) - (e(14) ? 1 : 0); if (p.e.size) c.any = true;
    }
  }
  if (touchUI && src === 'all') {
    const T = touchUI, E2 = (k) => T.edges.has(k), l = Math.hypot(T.mx, T.my);
    if (l > 0.12) { c.mx += T.mx; c.my += T.my; } c.boost ||= 'boost' in T.down || l > 0.97; c.yaw += T.lx * 0.007; c.pit += T.ly * 0.005; T.lx = T.ly = 0;
    c.jump ||= E2('jump'); c.jumpHeld ||= 'jump' in T.down; c.dive ||= E2('dive'); c.ability ||= E2('ability'); c.sw ||= E2('switch'); c.snap ||= E2('jump'); c.use ||= E2('use'); c.board ||= E2('board'); if (T.edges.size) c.any = true;
    for (let i = 0; i < 4; i++) if (E2('t' + i)) c.throwTo = i; T.edges.clear();
  }
  const m = Math.hypot(c.mx, c.my); if (m > 1) { c.mx /= m; c.my /= m; }
  return c;
}
/** HTML buttons (receiver tags) can inject a press. */
export function press(code) { edge.add(code); }
export function endFrame() { edge.clear(); }
