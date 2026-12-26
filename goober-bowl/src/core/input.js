// One input layer for keyboard, mouse and gamepads (built around the PS5 DualSense).
const KEYMAP = { Space: 'x', KeyL: 'o', KeyJ: 'sq', KeyI: 'tri', KeyO: 'r1', KeyQ: 'l1', KeyE: 'l2', ShiftLeft: 'r2', ShiftRight: 'r2', KeyX: 'r3', Escape: 'opt', KeyP: 'opt', Enter: 'x', Backspace: 'o', Tab: 'create', KeyF: 'l3', KeyR: 'r3' };
const PADMAP = ['x', 'o', 'sq', 'tri', 'l1', 'r1', 'l2', 'r2', 'create', 'opt', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touch'];
const RAWPS = ['sq', 'x', 'o', 'tri', 'l1', 'r1', 'l2', 'r2', 'create', 'opt', 'l3', 'r3', 'ps', 'touch'];
export const Input = {
  held: {}, pressed: {}, keys: new Set(), lx: 0, ly: 0, rx: 0, ry: 0, device: 'kb', mouse: { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, dx: 0, dy: 0, down: false, wheel: 0 }, pad: null, rep: {}, rumbleOn: true, _p: {}, listeners: [],
  init() {
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.device = 'kb'; } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', e => { const m = this.mouse; m.dx += e.movementX || 0; m.dy += e.movementY || 0; m.x = e.clientX; m.y = e.clientY; m.nx = e.clientX / innerWidth * 2 - 1; m.ny = -(e.clientY / innerHeight * 2 - 1); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.device = 'kb'; });
    addEventListener('mousedown', e => { if (e.button === 0) this.mouse.down = true; }); addEventListener('mouseup', () => { this.mouse.down = false; }); addEventListener('wheel', e => { this.mouse.wheel += e.deltaY; }, { passive: true });
    addEventListener('gamepadconnected', e => { this.listeners.forEach(f => f(e.gamepad.id)); });
  },
  poll(dt) {
    const h = {}, k = this.keys; for (const c of k) if (KEYMAP[c]) h[KEYMAP[c]] = 1;
    let lx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), ly = (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0), rx = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0), ry = (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0);
    const kbUI = { up: ly < 0 || ry < 0, down: ly > 0 || ry > 0, left: lx < 0 || rx < 0, right: lx > 0 || rx > 0 };
    if (lx && ly) { lx *= .7071; ly *= .7071; }
    let pads = []; try { pads = navigator.getGamepads?.() ?? []; } catch { /* blocked by an iframe policy */ } let gp = null; for (const p of pads) if (p && p.connected && (!gp || p.timestamp > gp.timestamp)) gp = p; this.pad = gp;
    if (gp) {
      const std = gp.mapping === 'standard', dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84; let any = false; const map = std ? PADMAP : RAWPS; gp.buttons.forEach((b, i) => { if ((b.pressed || b.value > .35) && map[i]) { h[map[i]] = 1; any = true; } });
      const A = gp.axes, X = dz(A[0] ?? 0), Y = dz(A[1] ?? 0), RX = dz(A[2] ?? 0), RY = dz(std ? A[3] ?? 0 : A[5] ?? 0); if (!std && A.length > 9) { const v = Math.round((A[9] + 1) * 3.5); if (A[9] <= 1.01) { if ([7, 0, 1].includes(v)) h.up = 1; if ([1, 2, 3].includes(v)) h.right = 1; if ([3, 4, 5].includes(v)) h.down = 1; if ([5, 6, 7].includes(v)) h.left = 1; } }
      if (X || Y) { lx = X; ly = Y; any = true; } if (RX || RY) { rx = RX; ry = RY; any = true; } if (any) this.device = 'pad';
      kbUI.up ||= h.up || Y < -.5; kbUI.down ||= h.down || Y > .5; kbUI.left ||= h.left || X < -.5; kbUI.right ||= h.right || X > .5;
    }
    this.lx = lx; this.ly = ly; this.rx = rx; this.ry = ry; this.pressed = {}; for (const b in h) if (!this._p[b]) this.pressed[b] = 1; this.held = h; this._p = h;
    this.nav = null; for (const d of ['up', 'down', 'left', 'right']) { if (kbUI[d]) { const r = this.rep[d] ??= { t: 0 }; if (r.t <= 0) { this.nav = d; r.t = r.first ? .1 : .36; r.first = true; } r.t -= dt; } else delete this.rep[d]; }
    const jx = Math.abs(rx) > .6 ? Math.sign(rx) : 0, jy = ry < -.6 ? 1 : ry > .6 ? -1 : 0; this.flickX = jx && !this._jx ? jx : 0; this.flickY = jy && !this._jy ? jy : 0; this._jx = jx; this._jy = jy;
  },
  // what the football simulation understands (camera always looks up-field, so +x on the stick is +x... mirrored)
  field() { const p = this.pressed, h = this.held; return { mx: -this.lx, mz: -this.ly, sprint: !!h.r2, jx: -this.flickX, down: { snap: p.x, switch: p.x, rX: p.sq, rZ: p.o, rH: p.tri, rC: p.r1, lateral: p.l1, power: p.l2, throwaway: p.r3, catch: p.tri, juke: this.flickX, truck: this.flickY > 0, spin: p.o, stiff: p.x, hurdle: p.tri, dive: p.sq, hit: p.o, swat: p.tri }, held: { rX: h.sq, rZ: h.o, rH: h.tri, rC: h.r1 } }; },
  endFrame() { this.mouse.dx = this.mouse.dy = 0; this.mouse.wheel = 0; },
  rumble(strong = .5, weak = .5, ms = 160) { if (!this.rumbleOn || this.device !== 'pad') return; try { this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); } catch { /* no haptics */ } },
};
const PG = { x: ['✕', '#7fb2ff'], o: ['○', '#ff7a8a'], sq: ['□', '#ff9ae0'], tri: ['△', '#6fe8b8'], l1: ['L1'], r1: ['R1'], l2: ['L2'], r2: ['R2'], l3: ['L3'], r3: ['R3'], opt: ['☰'], create: ['⧉'], ls: ['L🕹'], rs: ['R🕹'], dp: ['✥'] };
const KG = { x: 'Space', o: 'L', sq: 'J', tri: 'I', l1: 'Q', r1: 'O', l2: 'E', r2: 'Shift', l3: 'F', r3: 'X', opt: 'Esc', create: 'Tab', ls: 'WASD', rs: 'Arrows', dp: 'WASD' };
// both glyphs are in the markup; CSS shows the right one for whatever you touched last
export const glyph = b => { const p = PG[b]; return `<span class="gl"><b class="pg ${b}" ${p[1] ? `style="color:${p[1]}"` : ''}>${p[0].replace('🕹', '')}</b><b class="kg">${KG[b]}</b></span>`; };
