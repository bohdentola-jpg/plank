// On-screen controls for phones and tablets: a floating stick under the left
// thumb, drag-to-look anywhere on the right, and buttons that also steer the
// camera while they are held, so you can fire and aim with one thumb.
import { icon } from './icons.js';

const CSS = `
#touch { position: fixed; inset: 0; z-index: 25; display: none; touch-action: none; font-family: var(--lfont); font-weight: 900; --u: clamp(.82, calc(100vmin / 390px), 1.3); }
body.touch #touch.on { display: block; }
#touch .stick { position: absolute; width: 124px; height: 124px; margin: -62px; border-radius: 50%; background: rgba(23,19,42,.34); border: 3px solid rgba(255,255,255,.5); pointer-events: none; opacity: .55; transition: opacity .15s; }
#touch .stick.live { opacity: 1; }
#touch .stick i { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px; border-radius: 50%; background: #fff; border: 4px solid var(--ink); box-shadow: 0 4px 0 rgba(23,19,42,.6); }
#touch button { position: absolute; display: grid; place-items: center; align-content: center; gap: 1px; padding: 0; border-radius: 50%; border: 3px solid var(--ink); background: var(--paper); color: var(--ink); font: 900 11px var(--lfont); letter-spacing: .3px; box-shadow: 0 4px 0 rgba(23,19,42,.75); touch-action: none; opacity: .93; transform: scale(1); }
#touch button .ic { width: 25px; height: 25px; }
#touch button.down { transform: translateY(3px) scale(.94); box-shadow: 0 1px 0 rgba(23,19,42,.75); background: #ffd21a; }
#touch .b-fire { width: 96px; height: 96px; right: calc(26px + var(--sr)); bottom: calc(26px + var(--sb)); background: var(--tc, #ff2e7e); color: #fff; font-size: 14px; }
#touch .b-fire .ic { width: 38px; height: 38px; }
#touch .b-goo { width: 78px; height: 78px; right: calc(134px + var(--sr)); bottom: calc(18px + var(--sb)); font-size: 12px; } #touch .b-goo .ic { width: 31px; height: 31px; }
#touch .b-jump { width: 70px; height: 70px; right: calc(30px + var(--sr)); bottom: calc(136px + var(--sb)); }
#touch .b-zip { width: 62px; height: 62px; right: calc(112px + var(--sr)); bottom: calc(112px + var(--sb)); }
#touch .b-sub { width: 62px; height: 62px; right: calc(182px + var(--sr)); bottom: calc(104px + var(--sb)); }
#touch .b-special { width: 66px; height: 66px; right: calc(112px + var(--sr)); bottom: calc(184px + var(--sb)); display: none; background: #ffd21a; }
#touch.sp .b-special { display: grid; animation: tpulse .8s ease-in-out infinite alternate; }
@keyframes tpulse { to { transform: scale(1.1); } }
#touch .b-zip { opacity: .55; } #touch.zip .b-zip { opacity: 1; background: #16cfa6; }
#touch .b-use { width: auto; height: 48px; border-radius: 15px; padding: 0 20px; left: 50%; bottom: calc(15% + 50px); transform: translateX(-50%); display: none; background: #ffd21a; font-size: 16px; grid-auto-flow: column; gap: 8px; }
#touch.use .b-use { display: grid; } #touch .b-use.down { transform: translateX(-50%) translateY(3px); }
#touch .b-pause, #touch .b-map { width: 46px; height: 46px; border-radius: 14px; top: calc(12px + var(--st)); } #touch .b-pause { right: calc(14px + var(--sr)); } #touch .b-map { right: calc(70px + var(--sr)); display: none; }
#touch.map .b-map { display: grid; }
#touch button span { line-height: 1; }
#touch.talk button:not(.b-pause) { visibility: hidden; }
@media (max-height: 340px) { #touch .b-special { bottom: calc(166px + var(--sb)); } }
`;
const BTN = [['fire', 'target', 'FIRE'], ['goo', 'fish', 'SWIM'], ['jump', 'jump', 'JUMP'], ['zip', 'tongue', 'ZIP'], ['sub', 'bomb', 'SUB'], ['special', 'star', 'SPECIAL'], ['use', 'hand', 'USE'], ['pause', 'pause', ''], ['map', 'map', '']];
const R = 56; // stick travel in pixels

export class TouchControls {
  constructor(app) {
    this.app = app; this.inp = app.input;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'touch';
    el.innerHTML = `<div class="stick"><i></i></div>${BTN.map(([n, ic, l]) => `<button class="b-${n}" data-n="${n}" aria-label="${l || n}">${icon(ic)}${l ? `<span>${l}</span>` : ''}</button>`).join('')}`;
    document.body.appendChild(el);
    this.stick = el.querySelector('.stick'); this.nub = this.stick.firstElementChild;
    this.ptr = new Map(); // pointerId -> { kind: 'move' | 'look', x, y, btn }
    this.rest();
    el.addEventListener('pointerdown', (e) => this.start(e));
    el.addEventListener('pointermove', (e) => this.moveTo(e));
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => this.end(e));
    for (const t of ['contextmenu', 'touchstart', 'touchmove']) el.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    addEventListener('resize', () => { if (!this.live) this.rest(); });
    this.inp.onTouchMode = (on) => { document.body.classList.toggle('touch', on); if (!on) this.reset(); };
  }

  rest() { this.live = false; this.stick.classList.remove('live'); this.stick.style.left = `calc(${Math.min(118, innerWidth * 0.16)}px + var(--sl))`; this.stick.style.top = `${innerHeight - 104}px`; this.nub.style.transform = ''; }
  reset() { this.ptr.clear(); this.inp.clearTouch(); this.el.querySelectorAll('.down').forEach((b) => b.classList.remove('down')); this.rest(); }

  start(e) {
    e.preventDefault(); this.inp.usingTouch = true;
    const t = this.inp.touch, btn = e.target.closest('button');
    try { this.el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (btn) { const n = btn.dataset.n; btn.classList.add('down'); t.held.add(n); t.pressed.add(n); this.ptr.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY, btn }); return; }
    t.pressed.add('tap');
    if (e.clientX < innerWidth * 0.42 && !this.live) {
      this.live = true; this.stick.classList.add('live'); this.stick.style.left = `${e.clientX}px`; this.stick.style.top = `${e.clientY}px`;
      this.ptr.set(e.pointerId, { kind: 'move', x: e.clientX, y: e.clientY });
    } else this.ptr.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
  }

  moveTo(e) {
    const p = this.ptr.get(e.pointerId), t = this.inp.touch; if (!p) return;
    if (p.kind === 'look') { t.dx += e.clientX - p.x; t.dy += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; return; }
    let dx = e.clientX - p.x, dy = e.clientY - p.y; const d = Math.hypot(dx, dy);
    if (d > R) { const k = (d - R) / d; p.x += dx * k; p.y += dy * k; dx -= dx * k; dy -= dy * k; this.stick.style.left = `${p.x}px`; this.stick.style.top = `${p.y}px`; } // the stick follows a long drag
    this.nub.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.min(1, d / R), k = m < 0.14 ? 0 : (m - 0.14) / 0.86 / (d || 1); t.x = dx * k * (d > R ? d / R : 1); t.y = -dy * k * (d > R ? d / R : 1);
    const l = Math.hypot(t.x, t.y); if (l > 1) { t.x /= l; t.y /= l; }
  }

  end(e) {
    const p = this.ptr.get(e.pointerId), t = this.inp.touch; if (!p) return;
    this.ptr.delete(e.pointerId);
    if (p.kind === 'move') { t.x = t.y = 0; this.rest(); }
    if (p.btn) { p.btn.classList.remove('down'); t.held.delete(p.btn.dataset.n); }
  }

  // called every frame: show the pad only while a character is being controlled
  update() {
    const inp = this.inp, app = this.app, m = app.mode, on = inp.usingTouch && inp.locked && !!m?.player && !app.loadingNow, c = this.el.classList;
    if (on !== this.on) { this.on = on; c.toggle('on', on); if (!on) this.reset(); }
    if (!on) return;
    const p = m.player;
    c.toggle('sp', !!p.specialReady && p.alive); c.toggle('zip', !!m.control?.canZip); c.toggle('map', !!m.hasMap); c.toggle('talk', !!m.hud?.dialogBlocking);
    c.toggle('use', !!document.querySelector('#prompt.on, .sh-prompt.on'));
    const col = p.color ? `#${p.color.getHexString()}` : ''; if (col !== this.col) { this.col = col; this.el.style.setProperty('--tc', col); }
  }
}
