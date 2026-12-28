// Keyboard + mouse (pointer lock), gamepad and touch, merged into game "actions".
// On touch screens there is no pointer to lock: `locked` simply means "in play",
// and the on-screen controls (ui/touch.js) feed the `touch` record.
const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

// Tips are written with keyboard names in <b>; show the button the player really has.
const NAMES = {
  touch: { SHIFT: 'SWIM', R: 'ZIP', Q: 'SPECIAL', E: 'USE', TAB: 'the map button', LMB: 'FIRE', RMB: 'SUB', SPACE: 'JUMP', WASD: 'Left thumb', Mouse: 'Right thumb', ESC: 'pause' },
  pad: { SHIFT: 'LT', R: 'LB', Q: 'Y', E: 'X', TAB: 'Back', LMB: 'RT', RMB: 'RB', SPACE: 'A', WASD: 'Left stick', Mouse: 'Right stick', ESC: 'Start', F: 'Y' },
};
let device = null; // null = keyboard and mouse
export const keyText = (html) => {
  const M = NAMES[device]; if (!M || typeof html !== 'string') return html;
  html = html.replace(/<b>(SHIFT|R|Q|E|TAB|LMB|RMB|SPACE|WASD|Mouse|ESC|F)<\/b>/g, (m, k) => (M[k] ? `<b>${M[k]}</b>` : m));
  return device === 'touch' ? html.replace(/\bClick to look around\b/, 'Drag to look around').replace(/\bRight-click\b/, 'SUB') : html;
};

export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouse = [false, false, false];
    this.mousePressed = [false, false, false];
    this.mdx = 0; this.mdy = 0; this.wheel = 0;
    this.locked = false;
    this.lockedAt = 0;
    this.sensitivity = 1;
    this.invertY = false;
    this.pad = null;
    this.padButtons = [];
    this.padPrev = [];
    this.usingPad = false;
    this.onLockChange = null;
    this.enabled = true;
    this.usingTouch = false; // the last thing the player used was a finger
    this.touch = { x: 0, y: 0, dx: 0, dy: 0, held: new Set(), pressed: new Set() };
    this.onTouchMode = null;
    this.zipOnE = false; // in battles nothing needs an interact key, so E zips too

    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') { if (!this.usingTouch) { this.usingTouch = true; this.usingPad = false; this.onTouchMode?.(true); } }
      else if (e.pointerType === 'mouse' && this.usingTouch) { this.usingTouch = false; this.locked = false; this.onTouchMode?.(false); }
    }, true);
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.capture(e)) e.preventDefault(); return; }
      this.keys.add(e.code);
      this.pressedKeys.add(e.code);
      this.usingPad = false;
      if (this.capture(e)) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse = [false, false, false]; });
    el.addEventListener('mousedown', (e) => {
      if (this.usingTouch) return; // phones replay taps as clicks
      if (e.button < 3) { this.mouse[e.button] = true; this.mousePressed[e.button] = true; }
      this.usingPad = false;
    });
    el.addEventListener('auxclick', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => { if (e.button < 3) this.mouse[e.button] = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // drop the spurious giant deltas some browsers emit right after locking
      if (performance.now() - this.lockedAt < 120 || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mdx += e.movementX; this.mdy += e.movementY;
    });
    el.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.el;
      if (this.locked) this.lockedAt = performance.now();
      if (!this.locked) this.mouse = [false, false, false];
      const self = this.selfUnlock;
      this.selfUnlock = false;
      this.onLockChange?.(this.locked, self);
    });
  }

  capture(e) {
    return ['Space', 'Tab', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'));
  }

  lock() {
    if (this.locked) return;
    if (this.usingTouch) { this.locked = true; this.lockedAt = performance.now(); this.onLockChange?.(true, false); return; }
    try { const p = this.el.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ }
  }
  unlock() {
    if (this.usingTouch) { if (this.locked) { this.locked = false; this.clearTouch(); this.onLockChange?.(false, true); } return; }
    if (document.pointerLockElement) { this.selfUnlock = true; document.exitPointerLock(); }
  }
  clearTouch() { const t = this.touch; t.x = t.y = t.dx = t.dy = 0; t.held.clear(); t.pressed.clear(); }

  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.pad = null;
    for (const p of pads) if (p && p.connected) { this.pad = p; break; }
    this.padPrev = this.padButtons;
    this.padButtons = this.pad ? this.pad.buttons.map((b) => b.pressed || b.value > 0.4) : [];
    if (this.pad) {
      const ax = this.pad.axes;
      if (this.padButtons.some((b) => b) || ax.some((a) => Math.abs(a) > 0.35)) this.usingPad = true;
    }
  }

  endFrame() {
    device = this.usingTouch ? 'touch' : this.usingPad ? 'pad' : null;
    this.pressedKeys.clear();
    this.mousePressed = [false, false, false];
    this.mdx = 0; this.mdy = 0; this.wheel = 0;
    this.touch.dx = this.touch.dy = 0; this.touch.pressed.clear();
  }
  tHeld(n) { return this.enabled && this.touch.held.has(n); }
  tPressed(n) { return this.enabled && this.touch.pressed.has(n); }

  down(code) { return this.enabled && this.keys.has(code); }
  pressed(code) { return this.enabled && this.pressedKeys.has(code); }
  padDown(i) { return this.enabled && !!this.padButtons[i]; }
  padPressed(i) { return this.enabled && !!this.padButtons[i] && !this.padPrev[i]; }
  axis(i) {
    if (!this.pad || !this.enabled) return 0;
    const v = this.pad.axes[i] || 0;
    const dz = 0.16;
    return Math.abs(v) < dz ? 0 : Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
  }

  // the label shown for a key in prompts, for whatever the player is holding
  keyName(key, pad) { return this.usingTouch ? '✋' : this.usingPad ? pad : key; }

  rumble(strong = 0.3, weak = 0.3, ms = 90) {
    if (this.usingPad) { try { this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); } catch { /* unsupported */ } }
    else if (this.usingTouch && strong > 0.35) { try { navigator.vibrate?.(Math.min(ms, 40)); } catch { /* unsupported */ } }
  }

  // Movement vector in local space: x = strafe right, y = forward
  move() {
    let x = 0, y = 0;
    if (this.down('KeyW') || this.down('ArrowUp')) y += 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    const px = this.axis(0), py = -this.axis(1);
    if (Math.abs(px) + Math.abs(py) > Math.abs(x) + Math.abs(y)) { x = px; y = py; }
    if (this.enabled && Math.abs(this.touch.x) + Math.abs(this.touch.y) > Math.abs(x) + Math.abs(y)) { x = this.touch.x; y = this.touch.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  // Look delta in radians for this frame
  look(dt) {
    let dx = this.mdx * 0.0024 * this.sensitivity;
    let dy = this.mdy * 0.0024 * this.sensitivity;
    const rx = this.axis(2), ry = this.axis(3);
    if (rx || ry) {
      const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.6);
      dx += curve(rx) * 3.4 * dt * this.sensitivity;
      dy += curve(ry) * 2.4 * dt * this.sensitivity;
    }
    if (this.enabled) { dx += this.touch.dx * 0.0052 * this.sensitivity; dy += this.touch.dy * 0.0046 * this.sensitivity; }
    if (this.invertY) dy = -dy;
    return { dx, dy };
  }

  action(name) {
    switch (name) {
      case 'fire': return this.mouse[0] && this.locked || this.padDown(PAD.RT) || this.tHeld('fire') || (this.locked && this.down('KeyF')); // F: keyboard fire / charge
      case 'sub': return (this.mousePressed[2] && this.locked) || this.padPressed(PAD.RB) || this.tPressed('sub');
      case 'goo': return this.down('ShiftLeft') || this.down('ShiftRight') || this.padDown(PAD.LT) || this.tHeld('goo');
      case 'jump': return this.pressed('Space') || this.padPressed(PAD.A) || this.tPressed('jump');
      case 'jumpHeld': return this.down('Space') || this.padDown(PAD.A) || this.tHeld('jump');
      case 'special': return this.pressed('KeyQ') || this.padPressed(PAD.Y) || this.padPressed(PAD.RS) || this.tPressed('special');
      case 'zip': return this.pressed('KeyR') || (this.zipOnE && this.pressed('KeyE')) || (this.mousePressed[1] && this.locked) || this.padPressed(PAD.LB) || this.tPressed('zip');
      case 'interact': return this.pressed('KeyE') || this.pressed('Enter') || this.padPressed(PAD.X) || this.tPressed('use');
      case 'map': return this.down('Tab') || this.padDown(PAD.BACK) || this.tHeld('map');
      case 'pause': return this.pressed('Escape') || this.padPressed(PAD.START) || this.tPressed('pause');
      case 'confirm': return this.pressed('Enter') || this.pressed('Space') || this.padPressed(PAD.A);
      case 'back': return this.pressed('Escape') || this.pressed('Backspace') || this.padPressed(PAD.B);
      case 'up': return this.pressed('ArrowUp') || this.pressed('KeyW') || this.padPressed(PAD.UP);
      case 'down': return this.pressed('ArrowDown') || this.pressed('KeyS') || this.padPressed(PAD.DOWN);
      case 'left': return this.pressed('ArrowLeft') || this.pressed('KeyA') || this.padPressed(PAD.LEFT);
      case 'right': return this.pressed('ArrowRight') || this.pressed('KeyD') || this.padPressed(PAD.RIGHT);
      default: return false;
    }
  }
}
export { PAD };
