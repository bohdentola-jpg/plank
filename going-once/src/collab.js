// Going Once × Midnight Frequency: the title lockup. The MF half is drawn
// with Midnight Frequency's own stroke font, the way its radio screen draws it.
import { vText } from '../mf/src/core/font.js';
import { $ } from './util.js';
import { sfx } from './audio.js';

const CHROME = [[0, '#ffffff'], [0.5, '#c9d4e8'], [0.52, '#7d8aa6'], [1, '#e8eef8']];

/** The Midnight Frequency logo, centred on (x, y) at scale s. phase moves the waveform. */
export function drawMFLogo(ctx, x, y, s = 1, phase = 0, flicker = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha *= flicker;
  vText(ctx, 'MIDNIGHT', 0, -6, 64, { align: 'center', gradient: CHROME, outline: 4, outlineColor: 'rgba(0,0,0,0.85)', shadow: [4, 5, 'rgba(0,0,0,0.6)'], skew: -0.22, spacing: 4 });
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const px = -240 + i * (480 / 140);
    const env = Math.sin((i / 140) * Math.PI);
    const py = 20 + Math.sin(i * 0.9 + phase * 5) * Math.sin(i * 0.23 - phase * 1.3) * 10 * env;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.strokeStyle = '#46e8ff';
  ctx.lineWidth = 2.6;
  ctx.shadowColor = '#46e8ff';
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
  vText(ctx, 'FREQUENCY', 0, 66, 30, { align: 'center', color: '#ffb21e', outline: 3, outlineColor: 'rgba(0,0,0,0.85)', spacing: 14, skew: -0.22 });
  ctx.restore();
}

let raf = 0;

/** Plays the lockup on the title screen: GO logo is already there, × stamps, MF flickers on. */
export function playLockup({ instant = false } = {}) {
  const lock = $('#title .lockup');
  if (!lock) return;
  const cv = $('.mfplate canvas', lock);
  const ctx = cv.getContext('2d');
  cancelAnimationFrame(raf);
  lock.classList.remove('x-in', 'mf-in');
  let t0 = performance.now();
  let on = instant ? 1 : 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    if (lock.closest('[hidden]')) return;
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, cv.width, cv.height);
    // a CRT's first second: it doesn't hold steady straight away
    const fl = on ? (t < 0.6 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 40)) : 1) : 0;
    drawMFLogo(ctx, cv.width / 2, cv.height / 2 - 4, cv.width / 560, t, fl);
  };
  raf = requestAnimationFrame(draw);
  if (instant) {
    lock.classList.add('x-in', 'mf-in');
    return;
  }
  setTimeout(() => { lock.classList.add('x-in'); sfx('stamp'); }, 450);
  setTimeout(() => {
    lock.classList.add('mf-in');
    sfx('static', 0.5);
    on = 1;
    t0 = performance.now();
  }, 900);
}

export function stopLockup() {
  cancelAnimationFrame(raf);
  raf = 0;
}
