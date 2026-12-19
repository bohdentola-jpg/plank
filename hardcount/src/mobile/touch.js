// HARD COUNT on a phone: touch controls over the picture, the way the mobile
// football games do it. A stick that appears under the left thumb (all the
// way out is a sprint), one big ACTION button whose job changes with the
// moment (SNAP, SCRAMBLE, JUKE, TACKLE, SWITCH, KICK…) with a few moves
// beside it, the receivers' numbers over their heads to throw to (tap for a
// touch pass, hold for a bullet), tap-to-call play cards, and a pad for the
// menus. Everything feeds input.touch, a virtual pad on player one; the match
// screen says what each moment needs (MatchScreen.touchHud()).
import { game } from '../main.js';
import { input } from '../core/input.js';
import { PlayCall, CALL_CSS } from './playcall.js';

const CSS = `
html, body { touch-action: none; overscroll-behavior: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
/* the picture fills the phone edge to edge: no tube, no glass (held upright it keeps
   the tube, under the card that says to turn the phone sideways) */
@media (orientation: landscape) {
  #tv-screen { width: 100vw; height: 100vh; height: 100dvh; border-radius: 0; box-shadow: none; }
  #tv-glass { display: none; }
}
#hc-touch { position: fixed; inset: 0; z-index: 20; pointer-events: none; touch-action: none;
  font-family: "Franklin Gothic Medium", "Arial Narrow", "Helvetica Neue", Arial, sans-serif;
  --pad-l: max(10px, env(safe-area-inset-left)); --pad-r: max(12px, env(safe-area-inset-right));
  --pad-b: max(10px, env(safe-area-inset-bottom)); --pad-t: max(8px, env(safe-area-inset-top));
  --act: clamp(74px, 27vh, 112px); --chip: clamp(48px, 15.5vh, 64px); }
/* (a reset with no weight of its own: every control's style below wins over it) */
:where(#hc-touch) :where(button) { font: inherit; color: #fff; border: 0; margin: 0; padding: 0; background: none; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
#hc-touch .hc-group { display: none; }
#hc-touch[data-mode="play"] .hc-play, #hc-touch[data-mode="menu"] .hc-menu { display: block; }

/* the stick: anywhere in the lower left, the base where the thumb lands. While the
   receivers' numbers are up the whole picture listens, and each touch goes where it's
   meant: on (or just off) a number it throws to him, anywhere else low on the left it's
   the stick (see badgeAt) */
.hc-stickzone { position: absolute; left: 0; bottom: 0; width: 46vw; height: 78vh; pointer-events: none; }
.hc-stickzone.on { pointer-events: auto; }
.hc-stickzone.wide { top: 0; right: 0; width: auto; height: auto; }
.hc-stickbase { position: fixed; width: calc(var(--act) * 1.25); height: calc(var(--act) * 1.25); margin: calc(var(--act) * -0.625) 0 0 calc(var(--act) * -0.625);
  border-radius: 50%; background: radial-gradient(circle, rgba(10,12,18,0.18) 0%, rgba(10,12,18,0.42) 70%); border: 2px solid rgba(255,255,255,0.22);
  box-shadow: 0 0 0 1px rgba(0,0,0,0.4) inset; opacity: 0.5; transition: opacity 0.15s; }
.hc-stickzone.held .hc-stickbase { opacity: 1; transition: none; }
.hc-stickzone:not(.on) .hc-stickbase { opacity: 0; }
.hc-knob { position: absolute; left: 50%; top: 50%; width: 46%; height: 46%; margin: -23% 0 0 -23%; border-radius: 50%;
  background: radial-gradient(circle at 38% 34%, #f2f2f2, #9aa1ad 62%, #5c6370); box-shadow: 0 3px 8px rgba(0,0,0,0.55); }
.hc-stickzone.sprint .hc-knob { background: radial-gradient(circle at 38% 34%, #fff6c8, #ffd23a 60%, #b8860b); }

/* the action button and the moves beside it */
.hc-right { position: absolute; right: var(--pad-r); bottom: var(--pad-b); width: var(--act); height: var(--act); }
.hc-action { position: absolute; inset: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; text-align: center;
  background: radial-gradient(circle at 40% 32%, #e8323f, #b10d1b 55%, #6d0610); border: 3px solid #ffd23a;
  box-shadow: 0 5px 14px rgba(0,0,0,0.55), 0 0 0 2px rgba(0,0,0,0.5); font-weight: 900; letter-spacing: 0.04em;
  font-size: clamp(12px, 4.6vh, 18px); line-height: 1.05; text-shadow: 0 2px 2px rgba(0,0,0,0.5); padding: 0 6px; pointer-events: auto; }
.hc-action.down, .hc-chip.down, .hc-face.down, .hc-dir.down, .hc-choice button.down, .hc-badge.down { transform: scale(0.92); filter: brightness(1.25); }
.hc-action.off { display: none; }
.hc-action.long { font-size: clamp(10px, 3.6vh, 15px); letter-spacing: 0.02em; }
.hc-chip { position: absolute; width: var(--chip); height: var(--chip); border-radius: 50%; display: flex; align-items: center; justify-content: center; text-align: center;
  background: radial-gradient(circle at 40% 32%, #3a4254, #1a1f2b 60%, #0c0e14); border: 2px solid rgba(255,255,255,0.75);
  box-shadow: 0 4px 10px rgba(0,0,0,0.5); font-weight: 900; font-size: clamp(9px, 3vh, 12px); line-height: 1.05; letter-spacing: 0.03em; padding: 0 4px; pointer-events: auto; }
.hc-chip.off { display: none; }
.hc-chip.c0 { right: calc(var(--act) * 1.02); bottom: calc(var(--act) * 0.08); }
.hc-chip.c1 { right: calc(var(--act) * 0.86); bottom: calc(var(--act) * 0.86); }
.hc-chip.c2 { right: calc(var(--act) * 0.12); bottom: calc(var(--act) * 1.06); }
/* a small one, for what you don't want to hit by accident (THROW AWAY beside SCRAMBLE) */
.hc-chip.mini { width: calc(var(--chip) * 0.8); height: calc(var(--chip) * 0.8); font-size: clamp(8px, 2.5vh, 10px); border-width: 1.5px; padding: 0 3px; }
.hc-chip.c0.mini { right: calc(var(--act) * 1.1); bottom: calc(var(--act) * 0.04); }

.hc-pause { position: absolute; left: var(--pad-l); top: var(--pad-t); width: 42px; height: 42px; border-radius: 10px; pointer-events: auto;
  background: rgba(12,14,20,0.6); border: 2px solid rgba(255,255,255,0.35) !important; font-size: 15px; font-weight: 900; letter-spacing: -0.12em; }

/* the receivers' numbers: a small disc over each man's helmet, its pointer touching
   the helmet (the point it's placed at), so the man himself stays in view. They only
   show: the stick zone underneath takes the touches and hands them out (badgeAt), so
   the place to tap is bigger than the disc */
.hc-badges { position: absolute; inset: 0; --bd: clamp(21px, 6.6vh, 27px); --tip: 5px; }
.hc-badge { --ring: #ffd23a; position: absolute; left: 0; top: 0; width: var(--bd); height: var(--bd);
  margin: calc(-1 * (var(--bd) + var(--tip) + 1px)) 0 0 calc(var(--bd) * -0.5);
  border-radius: 50%; display: none; align-items: center; justify-content: center; font-weight: 900; font-size: clamp(12px, 4vh, 16px); line-height: 1;
  background: radial-gradient(circle at 40% 32%, #2c3550, #101624 65%); border: 2px solid var(--ring); box-shadow: 0 2px 5px rgba(0,0,0,0.55);
  text-shadow: 0 1px 2px rgba(0,0,0,0.6); pointer-events: none; opacity: 0.75; }
.hc-badge::after { content: ''; position: absolute; left: 50%; top: 100%; margin-left: calc(var(--tip) * -1);
  border-left: var(--tip) solid transparent; border-right: var(--tip) solid transparent; border-top: var(--tip) solid var(--ring); }
.hc-badge.show { display: flex; }
.hc-badge.live { opacity: 1; }
.hc-badge.open { --ring: #4dff8c; } .hc-badge.close { --ring: #ffd23a; } .hc-badge.covered { --ring: #ff5a5a; }
/* held long enough for a bullet: it lights up */
.hc-badge.bullet { --ring: #ffffff; background: radial-gradient(circle at 40% 32%, #ff9a3c, #d2410c 70%); box-shadow: 0 0 0 3px rgba(255,140,40,0.55), 0 0 12px rgba(255,140,40,0.8); }

/* a two-way question: the toss, a penalty */
.hc-choice { position: absolute; left: 0; right: 0; bottom: calc(var(--pad-b) + 14vh); display: none; justify-content: center; gap: 4vw; pointer-events: none; }
.hc-choice.show { display: flex; }
.hc-choice button { min-width: 30vw; height: clamp(52px, 17vh, 70px); border-radius: 999px; font-weight: 900; font-size: clamp(15px, 5.6vh, 22px); letter-spacing: 0.08em;
  pointer-events: auto; border: 3px solid #ffd23a !important; box-shadow: 0 6px 16px rgba(0,0,0,0.6); }
.hc-choice button:first-child { background: linear-gradient(#e8323f, #8d0a16); }
.hc-choice button:last-child { background: linear-gradient(#3a4254, #141822); }

/* the menu pad: a d-pad and the face buttons */
.hc-dpad { position: absolute; left: var(--pad-l); bottom: var(--pad-b); width: calc(var(--chip) * 2.7); height: calc(var(--chip) * 2.7); }
.hc-dir { position: absolute; width: calc(var(--chip) * 0.95); height: calc(var(--chip) * 0.95); border-radius: 12px; pointer-events: auto;
  background: rgba(20,24,34,0.72); border: 2px solid rgba(255,255,255,0.4) !important; font-size: clamp(14px, 4.6vh, 20px); }
.hc-dir.u { left: 50%; top: 0; transform: translateX(-50%); } .hc-dir.d { left: 50%; bottom: 0; transform: translateX(-50%); }
.hc-dir.l { left: 0; top: 50%; transform: translateY(-50%); } .hc-dir.r { right: 0; top: 50%; transform: translateY(-50%); }
.hc-dir.u.down, .hc-dir.d.down { transform: translateX(-50%) scale(0.92); } .hc-dir.l.down, .hc-dir.r.down { transform: translateY(-50%) scale(0.92); }
.hc-faces { position: absolute; right: var(--pad-r); bottom: var(--pad-b); width: calc(var(--chip) * 2.7); height: calc(var(--chip) * 2.7); }
.hc-face { position: absolute; width: var(--chip); height: var(--chip); border-radius: 50%; pointer-events: auto; font-size: clamp(18px, 6vh, 26px); font-weight: 900;
  background: radial-gradient(circle at 40% 32%, #3a4254, #151a25 65%); border: 2px solid rgba(255,255,255,0.45) !important; box-shadow: 0 3px 8px rgba(0,0,0,0.5); }
.hc-face.x { left: 50%; bottom: 0; transform: translateX(-50%); color: #8fb8ff; } .hc-face.t { left: 50%; top: 0; transform: translateX(-50%); color: #6fe0b0; }
.hc-face.s { left: 0; top: 50%; transform: translateY(-50%); color: #f59ad3; } .hc-face.o { right: 0; top: 50%; transform: translateY(-50%); color: #ff7a7a; }
.hc-face.x.down, .hc-face.t.down { transform: translateX(-50%) scale(0.92); } .hc-face.s.down, .hc-face.o.down { transform: translateY(-50%) scale(0.92); }
.hc-shoulder { position: absolute; top: var(--pad-t); width: 64px; height: 36px; border-radius: 8px; pointer-events: auto; font-size: 13px; font-weight: 900;
  background: rgba(20,24,34,0.72); border: 2px solid rgba(255,255,255,0.4) !important; }
.hc-shoulder.l1 { left: calc(var(--pad-l) + 52px); } .hc-shoulder.r1 { right: calc(var(--pad-r) + 72px); }
.hc-shoulder.opt { right: var(--pad-r); width: 64px; }

/* hold the phone sideways */
.hc-rotate { position: fixed; inset: 0; z-index: 40; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  background: #050506; color: #fff; font-weight: 900; letter-spacing: 0.14em; font-size: 16px; text-align: center; pointer-events: auto; }
.hc-rotate .ph { width: 44px; height: 76px; border: 4px solid #ffd23a; border-radius: 9px; animation: hc-turn 1.8s ease-in-out infinite; }
@keyframes hc-turn { 0%, 30% { transform: rotate(0deg); } 60%, 100% { transform: rotate(-90deg); } }
@media (orientation: portrait) { .hc-rotate { display: flex; } }
`;

let T = null;
let root, zone, base, knob, actionBtn, pauseBtn, choiceBox, badgeLayer;
const chips = [];
const badges = [];
const choiceBtns = [];
let call = null;                     // the open play-call screen
let cur = { action: null, chips: [], choice: null };
const stick = { id: null, cx: 0, cy: 0, lx: 0, ly: 0, on: false };
let jukeLeft = false;
const fingers = new Map();           // a finger on a receiver's number: pointerId → { b, btn, t0, bullet }
const BULLET_MS = 150;               // (the sim makes it a bullet a touch later: BULLET_HOLD in sim/user.js)

function el(tag, cls, parent, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  if (parent) parent.appendChild(e);
  return e;
}

/** A pad button pressed on player one: down until release() (a tap is at least a frame). */
export function press(b) {
  if (!T || !b) return;
  input.device = 'touch';
  input.p1.device = 'touch';
  if (b === 'juke') {
    // toward the side the stick leans; straight ahead, alternate
    T.flick = stick.lx < -0.2 ? 'left' : stick.lx > 0.2 ? 'right' : (jukeLeft = !jukeLeft) ? 'left' : 'right';
  } else if (b.startsWith('flick:')) T.flick = b.slice(6);
  else { T.held.add(b); T.taps.push(b); }
  try { navigator.vibrate?.(8); } catch { /* no haptics */ }
}
export function release(b) { if (T && b && b !== 'juke' && !b.startsWith('flick:')) T.held.delete(b); }

/** Make elm hold a pad button while a finger is on it; getBtn decides which at touch-down. */
function holdButton(elm, getBtn) {
  const fingers = new Map();
  elm.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const b = getBtn();
    if (!b) return;
    try { elm.setPointerCapture(e.pointerId); } catch { /* */ }
    fingers.set(e.pointerId, b);
    press(b);
    elm.classList.add('down');
  });
  const up = (e) => {
    const b = fingers.get(e.pointerId);
    if (b === undefined) return;
    fingers.delete(e.pointerId);
    release(b);
    if (!fingers.size) elm.classList.remove('down');
  };
  elm.addEventListener('pointerup', up);
  elm.addEventListener('pointercancel', up);
  elm.addEventListener('lostpointercapture', up);
}

// ---------------------------------------------------------------- the stick
function stickRadius() { return Math.max(34, Math.min(60, innerHeight * 0.15)); }
// (the base is position: fixed, so these are the window's coordinates, the same as the thumb's)
function placeBase() { base.style.left = `${stick.cx}px`; base.style.top = `${stick.cy}px`; }
/** Where the stick waits for a thumb: low on the left (from the window: the zone may be hidden). */
function restBase() {
  stick.cx = Math.max(innerWidth * 0.11, stickRadius() * 1.7 + 8);
  stick.cy = innerHeight - Math.max(innerHeight * 0.24, stickRadius() * 1.7);
  placeBase();
  knob.style.transform = '';
}
function moveStick(e) {
  const R = stickRadius();
  let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
  const d = Math.hypot(dx, dy);
  // a thumb that runs past the rim drags the base along: the stick never runs out
  if (d > R * 1.3) {
    const k = (d - R * 1.3) / d;
    stick.cx += dx * k; stick.cy += dy * k; dx = e.clientX - stick.cx; dy = e.clientY - stick.cy;
    placeBase();
  }
  const mag = Math.min(1, Math.hypot(dx, dy) / R);
  const a = Math.atan2(dy, dx);
  const m = mag < 0.12 ? 0 : (mag - 0.12) / 0.88;
  stick.lx = Math.cos(a) * m; stick.ly = Math.sin(a) * m;
  T.lx = stick.lx; T.ly = stick.ly;
  // all the way out is a sprint
  T.r2 = m > 0.9 ? 1 : 0;
  zone.classList.toggle('sprint', m > 0.9);
  knob.style.transform = `translate(${Math.cos(a) * mag * R}px, ${Math.sin(a) * mag * R}px)`;
  input.device = 'touch';
  input.p1.device = 'touch';
}
function endStick() {
  stick.id = null;
  stick.lx = stick.ly = 0;
  if (T) { T.lx = 0; T.ly = 0; T.r2 = 0; }
  zone.classList.remove('held', 'sprint');
  restBase();
}

// ---------------------------------------------------------------- the picture
/** A UI-canvas point (1024 × 768, centred on a wide screen) → where the picture shows it on the page. */
function uiToClient(x, y) {
  const r = game.renderer;
  const cv = r.canvas.getBoundingClientRect();
  const k = r.curveK();
  const sx = (x + r.uiX0) / r.uiW - 0.5, sy = (1 - y / 768) - 0.5;
  // the shader samples source s = c (1 + k|c|²) at screen point c: find c
  let cx = sx, cy = sy;
  for (let i = 0; i < 4; i++) { const f = 1 + k * (cx * cx + cy * cy); cx = sx / f; cy = sy / f; }
  return { x: cv.left + (cx + 0.5) * cv.width, y: cv.top + (0.5 - cy) * cv.height };
}

// ---------------------------------------------------------------- the receivers' numbers
function discSize() { return Math.min(27, Math.max(21, innerHeight * 0.066)); }
/** Low on the left, where a thumb comes down to run (the stick zone when the numbers are down). */
function inStickCorner(x, y) { return x < innerWidth * 0.46 && y > innerHeight * 0.22; }
/**
 * Which receiver a touch at (x, y) is for: the nearest live number whose disc, or the
 * helmet under it, is within a fingertip. Where the stick can't be (or it's a second
 * finger) the man himself counts too, down to his waist. null: it's not for anybody.
 */
function badgeAt(x, y, tight) {
  const bd = discSize();
  const reach = bd * 0.5 + (tight ? 11 : 16);
  let best = null, bestD = reach;
  for (const b of badges) {
    if (!b._live) continue;
    const top = b._y - bd * 0.5 - 6;                       // the middle of the disc
    const waist = Math.max(b._by ?? b._y + bd, b._y + 4);
    const low = tight ? b._y + (waist - b._y) * 0.4 : waist; // the helmet, or the man
    const d = Math.hypot(x - b._x, y - Math.min(low, Math.max(top, y)));
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}
function holdBadge(id, b) {
  const btn = b.dataset.btn;
  if (!btn) return;
  fingers.set(id, { b, btn, t0: performance.now(), bullet: false });
  b._down = true;
  press(btn);
}
function letGoBadge(id) {
  const f = fingers.get(id);
  if (!f) return;
  fingers.delete(id);
  f.b._down = false;
  f.b._bullet = false;
  release(f.btn);
}

// ---------------------------------------------------------------- build
function build() {
  const style = el('style', null, document.head);
  style.textContent = CSS + CALL_CSS;
  root = el('div', null, document.body);
  root.id = 'hc-touch';
  root.dataset.mode = 'none';

  // play: the stick, the action button and the moves, the receivers' numbers, pause
  const play = el('div', 'hc-group hc-play', root);
  zone = el('div', 'hc-stickzone', play);
  base = el('div', 'hc-stickbase', zone);
  knob = el('div', 'hc-knob', base);
  // (the numbers draw over the stick but don't take touches: the zone hands them out)
  badgeLayer = el('div', 'hc-badges', play);
  zone.addEventListener('pointerdown', (e) => {
    if (!stick.on) return;
    const x = e.clientX, y = e.clientY;
    // a touch meant for a receiver throws to him, never moves the stick
    const corner = stick.id === null && inStickCorner(x, y);
    const b = badgeAt(x, y, corner);
    if (!b && !corner) return;
    e.preventDefault();
    try { zone.setPointerCapture(e.pointerId); } catch { /* */ }
    if (b) { holdBadge(e.pointerId, b); return; }
    stick.id = e.pointerId;
    stick.cx = x; stick.cy = y;
    placeBase();
    zone.classList.add('held');
    moveStick(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) moveStick(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(ev, (e) => { if (e.pointerId === stick.id) endStick(); else letGoBadge(e.pointerId); });
  }

  const right = el('div', 'hc-right', play);
  for (let i = 0; i < 3; i++) {
    const c = el('button', `hc-chip off c${i}`, right);
    holdButton(c, () => cur.chips[i]?.btn);
    chips.push(c);
  }
  actionBtn = el('button', 'hc-action off', right, '');
  holdButton(actionBtn, () => cur.action?.btn);
  pauseBtn = el('button', 'hc-pause', play, '❚❚');
  holdButton(pauseBtn, () => 'options');

  choiceBox = el('div', 'hc-choice', root);
  for (let i = 0; i < 2; i++) {
    const b = el('button', null, choiceBox, '');
    holdButton(b, () => cur.choice?.[i]?.btn);
    choiceBtns.push(b);
  }

  // menu: a d-pad, the face buttons, L1 / R1 and OPTIONS
  const menu = el('div', 'hc-group hc-menu', root);
  const dpad = el('div', 'hc-dpad', menu);
  for (const [cls, btn, glyph] of [['u', 'dup', '▲'], ['d', 'ddown', '▼'], ['l', 'dleft', '◀'], ['r', 'dright', '▶']]) holdButton(el('button', `hc-dir ${cls}`, dpad, glyph), () => btn);
  const faces = el('div', 'hc-faces', menu);
  for (const [cls, btn, glyph] of [['x', 'cross', '✕'], ['o', 'circle', '◯'], ['s', 'square', '□'], ['t', 'triangle', '△']]) holdButton(el('button', `hc-face ${cls}`, faces, glyph), () => btn);
  holdButton(el('button', 'hc-shoulder l1', menu, 'L1'), () => 'l1');
  holdButton(el('button', 'hc-shoulder r1', menu, 'R1'), () => 'r1');
  holdButton(el('button', 'hc-shoulder opt', menu, 'MENU'), () => 'options');

  const rot = el('div', 'hc-rotate', document.body);
  el('div', 'ph', rot);
  el('div', null, rot, 'TURN YOUR PHONE SIDEWAYS');

  restBase();
  addEventListener('resize', () => { if (stick.id === null) restBase(); });
}

// ---------------------------------------------------------------- every frame
function setLabel(b, txt) { if (b.textContent !== txt) b.textContent = txt; }

function showBadges(list) {
  while (badges.length < list.length) badges.push(el('div', 'hc-badge', badgeLayer));
  for (let i = 0; i < badges.length; i++) {
    const b = badges[i], it = list[i];
    if (!it) { b.className = 'hc-badge'; b._live = false; continue; }
    const p = uiToClient(it.x, it.y);
    b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    // (where the touches find him: the helmet, and his waist below it)
    b._x = p.x; b._y = p.y; b._live = !!it.live;
    b._by = it.by !== undefined ? uiToClient(it.bx, it.by).y : undefined;
    setLabel(b, String(it.n));
    b.dataset.btn = it.btn;
    const look = it.open === undefined ? '' : it.open > 0.25 ? ' open' : it.open > -0.1 ? ' close' : ' covered';
    const cls = `hc-badge show${it.live ? ' live' : ''}${look}${b._down ? ' down' : ''}${b._bullet ? ' bullet' : ''}`;
    if (b.className !== cls) b.className = cls;
  }
}

function hudFor(scr) {
  if (!scr || game._transition) return { mode: 'none' };
  if (scr.touchHud) return scr.touchHud();
  // the dark TV, and the developer's views, take taps on the picture itself
  if (['boot', 'gallery', 'venueview', 'logosheet', 'soundboard', 'sim2d'].includes(scr.name)) return { mode: 'none' };
  return { mode: 'menu' };
}

function frame() {
  requestAnimationFrame(frame);
  let hud;
  try { hud = hudFor(game.screen); } catch (e) { console.error(e); hud = { mode: 'none' }; }
  const mode = hud.call ? 'call' : hud.mode;
  if (root.dataset.mode !== mode) root.dataset.mode = mode;
  // the play call
  if (hud.call) {
    if (!call || call.wb !== hud.call) { call?.destroy(); call = new PlayCall(hud.call, root, { press, release }); }
    call.update();
  } else if (call) { call.destroy(); call = null; }
  if (mode !== 'play') {
    if (stick.id !== null) endStick();
    for (const id of [...fingers.keys()]) letGoBadge(id);
    stick.on = false; zone.classList.remove('on', 'wide'); showBadges([]);
  } else {
    if (!!hud.stick !== stick.on && stick.id === null) restBase();
    stick.on = !!hud.stick;
    zone.classList.toggle('on', stick.on);
    if (!stick.on) { if (stick.id !== null) endStick(); for (const id of [...fingers.keys()]) letGoBadge(id); }
    const list = hud.badges || [];
    zone.classList.toggle('wide', list.some((it) => it.live));
    // a number held long enough: a bullet (it lights up, and a buzz to say so)
    const now = performance.now();
    for (const f of fingers.values()) {
      if (!f.bullet && now - f.t0 >= BULLET_MS) { f.bullet = true; f.b._bullet = true; try { navigator.vibrate?.(14); } catch { /* no haptics */ } }
    }
    showBadges(list);
  }
  cur = { action: hud.action || null, chips: hud.chips || [], choice: hud.choice || null };
  if (cur.action) { setLabel(actionBtn, cur.action.label); actionBtn.classList.toggle('long', cur.action.label.length > 6); actionBtn.classList.remove('off'); } else actionBtn.classList.add('off');
  chips.forEach((c, i) => {
    const it = cur.chips[i];
    if (it) { setLabel(c, it.label); c.classList.remove('off'); c.classList.toggle('mini', !!it.small); } else c.classList.add('off');
  });
  choiceBox.classList.toggle('show', !!cur.choice && mode !== 'call');
  if (cur.choice) cur.choice.forEach((c, i) => setLabel(choiceBtns[i], c.label));
}

/** Put the touch controls on the page (main.js calls this on a phone). */
export function startTouch() {
  T = input.enableTouch();
  build();
  // no scrolling, no pinching, no double-tap zoom: it's a game pad
  // (the play cards and their tabs still scroll sideways)
  document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.hc-call .tabs, .hc-call .grid')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let asked = false;
  addEventListener('pointerdown', (e) => {
    // the dark TV turns on with a tap anywhere, not just on the picture
    if (game.screen?.name === 'boot') { press('cross'); setTimeout(() => release('cross'), 60); }
    // the first tap: the whole screen, held sideways (where the browser allows it)
    if (!asked) {
      asked = true;
      const d = document.documentElement;
      try {
        if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
      } catch { /* not here */ }
    }
    void e;
  }, { capture: true });
  requestAnimationFrame(frame);
}
