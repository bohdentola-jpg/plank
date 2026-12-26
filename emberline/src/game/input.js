// Keyboard, mouse and gamepad, folded into one action state.
import { store } from '../util.js';
export const BINDS = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'KeyC', prone: 'KeyZ', leanL: 'KeyQ', leanR: 'KeyE', reload: 'KeyR', use: 'KeyF', melee: 'KeyV', frag: 'KeyG', smoke: 'KeyT', w1: 'Digit1', w2: 'Digit2', w3: 'Digit3', inspect: 'KeyI', light: 'KeyH', score: 'Tab', mode: 'KeyB', heal: 'KeyX' };
export const BIND_NAMES = { fwd: 'Forward', back: 'Back', left: 'Strafe left', right: 'Strafe right', jump: 'Jump, vault, climb', sprint: 'Sprint (double-tap for tactical), hold breath', crouch: 'Crouch, slide while sprinting', prone: 'Prone, dive while sprinting', leanL: 'Lean left', leanR: 'Lean right', reload: 'Reload', use: 'Interact, ziplines', melee: 'Melee', frag: 'Frag grenade (hold to cook)', smoke: 'Smoke grenade', w1: 'Primary', w2: 'Sidearm', w3: 'Second primary', inspect: 'Inspect weapon', light: 'Weapon light', score: 'Scoreboard, objectives', mode: 'Fire mode', heal: 'Stim (story)' };
export class Input {
  constructor(canvas) {
    this.c = canvas; this.keys = new Set(); this.pressed = new Set(); this.binds = { ...BINDS, ...store.get('binds', {}) }; this.dx = this.dy = 0; this.wheel = 0; this.mouse = [0, 0, 0]; this.mp = [0, 0, 0]; this.locked = false; this.enabled = false; this.gp = null; this.lx = this.ly = 0; this.gpPrev = [];
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (['Tab', 'Space', 'F1', 'F5'].includes(e.code) || e.code.startsWith('Arrow')) if (e.code !== 'F5') e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.pressed.add(e.code); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => { if (!this.active()) return; const x = e.movementX, y = e.movementY; if (Math.abs(x) > 600 || Math.abs(y) > 600) return; this.dx += x; this.dy += y; });
    addEventListener('mousedown', (e) => { if (!this.active()) return; this.mouse[e.button] = 1; this.mp[e.button] = 1; }); addEventListener('mouseup', (e) => { this.mouse[e.button] = 0; }); addEventListener('wheel', (e) => { if (this.active()) this.wheel += Math.sign(e.deltaY); }, { passive: true }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked) { this.clear(); this.onUnlock?.(); } });
  }
  active() { return this.enabled && (this.locked || this.free); }
  async lock() { this.free = false; try { const p = this.c.requestPointerLock?.({ unadjustedMovement: store.get('rawMouse', true) }); if (p) await p; } catch { try { const p = this.c.requestPointerLock?.(); if (p) await p; } catch { this.free = true; } } }
  unlock() { this.free = false; if (document.pointerLockElement) document.exitPointerLock(); }
  clear() { this.keys.clear(); this.mouse.fill(0); }
  key(a) { return this.keys.has(this.binds[a]); }
  hit(a) { return this.pressed.has(this.binds[a]); }
  poll(dt, sens) { // -> look deltas in radians
    const o = { x: this.dx * sens, y: this.dy * sens, mx: (this.key('right') ? 1 : 0) - (this.key('left') ? 1 : 0), my: (this.key('fwd') ? 1 : 0) - (this.key('back') ? 1 : 0), fire: !!this.mouse[0], ads: !!this.mouse[2], fireP: !!this.mp[0], adsP: !!this.mp[2] }; this.dx = this.dy = 0;
    const g = navigator.getGamepads?.()[0]; if (g?.connected && this.enabled) { const dz = (v) => (Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86), cu = (v) => v * Math.abs(v); const [a, b, c, d] = g.axes.map(dz); if (a || b) { o.mx = a; o.my = -b; } const s = o.ads || g.buttons[6]?.value > .3 ? 1.5 : 3.6; o.x += cu(c || 0) * s * dt; o.y += cu(d || 0) * s * .8 * dt; const B = g.buttons.map((q) => q.pressed || q.value > .3), P = B.map((q, i) => q && !this.gpPrev[i]); o.fire ||= B[7]; o.fireP ||= P[7]; o.ads ||= B[6]; const m = { 0: 'jump', 1: 'crouch', 2: 'reload', 3: 'w', 4: 'smoke', 5: 'frag', 8: 'score', 10: 'sprint', 11: 'melee', 12: 'light', 13: 'prone', 14: 'leanL', 15: 'leanR' }; for (const i in m) { const k = m[i]; if (k === 'w') { if (P[i]) this.wheel++; continue; } const code = this.binds[k]; if (P[i]) { this.pressed.add(code); this.keys.add(code); if (k === 'reload') this.pressed.add(this.binds.use); } else if (!B[i] && this.gpPrev[i]) this.keys.delete(code); } this.gpPrev = B; if (P[9]) this.onUnlock?.(); }
    return o;
  }
  end() { this.pressed.clear(); this.mp.fill(0); this.wheel = 0; }
}
