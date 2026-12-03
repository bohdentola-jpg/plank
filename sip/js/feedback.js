// Haptics and synthesized sounds. Tiny, but they make the app feel physical.
import { getState } from './store.js';

/* ---------------- haptics ---------------- */
// iOS Safari has no Vibration API, but toggling a native <input switch> produces a system haptic
// (iOS 17.4+). We keep one hidden switch around and click its label.
let iosSwitch = null;
function iosTick() {
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}
const PATTERNS = { light: 8, medium: 16, heavy: 28, success: [12, 60, 18], warning: [20, 50, 20, 50, 30], select: 5 };
export function haptic(kind = 'light') {
  if (getState().data?.settings?.haptics === false) return;
  try {
    if (navigator.vibrate) navigator.vibrate(PATTERNS[kind] || 10);
    else {
      iosTick();
      if (kind === 'success' || kind === 'warning') setTimeout(iosTick, 90);
      if (kind === 'warning') setTimeout(iosTick, 180);
    }
  } catch {}
}

/* ---------------- sound ---------------- */
let ctx = null, master = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    // a whisper of space
    const delay = ctx.createDelay(); delay.delayTime.value = 0.09;
    const fb = ctx.createGain(); fb.gain.value = 0.18;
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    master.connect(ctx.destination);
    master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Unlock audio on the first gesture (iOS requires it).
const unlock = () => { try { audio(); } catch {} removeEventListener('pointerdown', unlock, true); };
addEventListener('pointerdown', unlock, true);

function bloop(t0, f0 = 620, f1 = 180, dur = 0.16, vol = 0.55, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.08);
}
function rising(t0, f0, f1, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, freq = 1200, q = 0.8, vol = 0.3) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}
function chime(t0, freq, dur = 0.5, vol = 0.22) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o2.type = 'triangle';
  o.frequency.value = freq; o2.frequency.value = freq * 2;
  const g2 = ctx.createGain(); g2.gain.value = 0.25;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
  o.start(t0); o2.start(t0); o.stop(t0 + dur); o2.stop(t0 + dur);
}

export function sound(kind = 'tap') {
  if (getState().data?.settings?.sound === false) return;
  try {
    if (!audio()) return;
    const t = ctx.currentTime + 0.005;
    switch (kind) {
      case 'tap': bloop(t, 900, 500, 0.05, 0.18); break;
      case 'sip': bloop(t, 700, 260, 0.12, 0.5); break;
      case 'pour': // a little glug-glug
        bloop(t, 520, 200, 0.12, 0.45);
        bloop(t + 0.11, 640, 240, 0.12, 0.4);
        bloop(t + 0.22, 760, 300, 0.14, 0.38);
        noise(t, 0.35, 900, 0.6, 0.06);
        break;
      case 'big':
        for (let i = 0; i < 4; i++) bloop(t + i * 0.09, 480 + i * 110, 190 + i * 40, 0.12, 0.42);
        noise(t, 0.45, 800, 0.5, 0.08);
        break;
      case 'success':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(t + i * 0.085, f, 0.6, 0.18));
        rising(t + 0.34, 600, 1400, 0.22, 0.12);
        break;
      case 'splash':
        noise(t, 0.4, 1500, 0.5, 0.35);
        bloop(t + 0.02, 400, 900, 0.1, 0.25);
        break;
      case 'undo': bloop(t, 300, 600, 0.12, 0.3); break;
      case 'error': bloop(t, 220, 160, 0.14, 0.35, 'triangle'); bloop(t + 0.12, 200, 140, 0.16, 0.35, 'triangle'); break;
      case 'unlock':
        [659.25, 987.77, 1318.5].forEach((f, i) => chime(t + i * 0.07, f, 0.7, 0.16));
        break;
      case 'select': bloop(t, 1200, 900, 0.03, 0.12); break;
    }
  } catch {}
}
