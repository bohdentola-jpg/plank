// Keyboard + mouse, gamepad and touch, folded into one per-frame state.
const K = new Set(), P = new Set(); let device = 'kb', mouse = { x: 0, y: 0, moved: 0 }; const pads = {}; let last = [], cur = []; const nav = []; let rep = 0;
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
export const input = {
  get device() { return device; }, mouse, axes: [0, 0, 0, 0], onAny: null,
  key: (c) => K.has(c), hit: (c) => P.has(c), btn: (b) => !!cur[b], bhit: (b) => !!cur[b] && !last[b], bup: (b) => !cur[b] && !!last[b], up: new Set(), touch: { on: false, x: 0, y: 0, id: null, btn: new Set() },
  mhit: false, mup: false, mdown: false, rhit: false,
  poll() { last = cur; let gp = null; try { for (const g of navigator.getGamepads?.() || []) if (g && g.connected && (!gp || g.timestamp > gp.timestamp)) gp = g; } catch { gp = null; } if (gp) { cur = gp.buttons.map((b) => b.value > .35); const dz = (v) => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84); this.axes = [dz(gp.axes[0] || 0), dz(gp.axes[1] || 0), dz(gp.axes[2] || 0), dz(gp.axes[3] || 0)]; if (cur.some((b, i) => b && !last[i]) || this.axes.some((a) => Math.abs(a) > .5)) this.setDev('pad'); this.pad = gp; } else { cur = []; this.axes = [0, 0, 0, 0]; this.pad = null; } },
  end() { P.clear(); this.up.clear(); this.mhit = this.mup = this.rhit = false; },
  setDev(d) { if (d !== device) { device = d; document.documentElement.dataset.dev = d; } },
  move() { let x = 0, y = 0; if (K.has('KeyA') || K.has('ArrowLeft')) x--; if (K.has('KeyD') || K.has('ArrowRight')) x++; if (K.has('KeyW') || K.has('ArrowUp')) y++; if (K.has('KeyS') || K.has('ArrowDown')) y--; if (this.touch.on) { x = this.touch.x; y = this.touch.y; } if (Math.hypot(this.axes[0], this.axes[1]) > .05) { x = this.axes[0]; y = -this.axes[1]; } const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y }; },
  rumble(a, d) { try { this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: d, strongMagnitude: a, weakMagnitude: a * .7 }); } catch { /* unsupported */ } },
  /** menu navigation events since last call: up/down/left/right/ok/back/lb/rb/x/y/start */
  nav(dt) { const r = []; const h = (b, n) => { if (this.bhit(b)) r.push(n); }; h(12, 'up'); h(13, 'down'); h(14, 'left'); h(15, 'right'); h(0, 'ok'); h(1, 'back'); h(4, 'lb'); h(5, 'rb'); h(2, 'x'); h(3, 'y'); h(9, 'start'); rep -= dt; const [x, y] = this.axes; if (Math.max(Math.abs(x), Math.abs(y)) > .6) { if (rep <= 0) { rep = .22; r.push(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'); } } else rep = 0; const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'lb', KeyE: 'rb', KeyF: 'x' }; for (const c of P) if (m[c]) r.push(m[c]); return r; },
};
addEventListener('keydown', (e) => { if (typing(e)) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', 'Backspace'].includes(e.code)) e.preventDefault(); if (!e.repeat) { P.add(e.code); K.add(e.code); } input.setDev('kb'); input.onAny?.(); });
addEventListener('keyup', (e) => { K.delete(e.code); input.up.add(e.code); }); addEventListener('blur', () => { K.clear(); input.mdown = false; input.touch.on = false; });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) { mouse.moved = performance.now(); if (device === 'touch') input.setDev('kb'); } } });
addEventListener('pointerdown', (e) => { input.onAny?.(); if (e.pointerType === 'touch') input.setDev('touch'); else { if (device === 'touch') input.setDev('kb'); mouse.x = e.clientX; mouse.y = e.clientY; if (e.target?.closest?.('[data-world]')) { if (e.button === 0) { input.mhit = true; input.mdown = true; } if (e.button === 2) input.rhit = true; } } });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' && e.button === 0 && input.mdown) { input.mup = true; input.mdown = false; } });
addEventListener('contextmenu', (e) => { if (e.target?.closest?.('[data-world]')) e.preventDefault(); });
