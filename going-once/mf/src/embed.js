// Going Once × Midnight Frequency. When a race runs inside Going Once
// (?embed=1 in the address), this file:
//  · tells the page that opened it when the race is ready and how it ended,
//  · puts touch controls round the TV on phones and tablets,
//  · asks you to turn a phone sideways.
import { input } from './core/input.js';
import { audio } from './audio/audio.js';

export const embed = { on: false, touch: false };

const send = (msg) => {
  try { window.parent?.postMessage({ source: 'mf', ...msg }, '*'); } catch { /* not framed */ }
};

export function setupEmbed(query) {
  if (!query.has('embed')) return;
  embed.on = true;
  document.body.classList.add('embed');
  embed.touch = query.get('touch') === '1' || matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  if (embed.touch) {
    document.body.classList.add('touch');
    buildTouch();
  }
  const turn = document.createElement('div');
  turn.id = 'turn';
  turn.innerHTML = '<div><b>Turn your phone sideways</b><span>The race needs the whole screen.</span></div>';
  document.body.appendChild(turn);
  // the page underneath can ask us to stop (its own back button)
  window.addEventListener('message', (e) => {
    if (e.data?.source === 'going-once' && e.data.type === 'focus') window.focus();
  });
}

export function embedReady() { if (embed.on) send({ type: 'ready' }); }

export function embedDone(res, where) {
  const r = res && {
    place: res.out ? null : res.place, out: !!res.out, racers: res.racers,
    time: res.time || null, bestLap: res.bestLap || null,
  };
  send({ type: 'done', where: where || 'continue', result: r });
}

// ----------------------------------------------------------------- touch
function buildTouch() {
  const T = input.touch;
  T.on = true;
  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = `
    <div class="tz steer" aria-label="Steer: put your thumb down and slide left or right">
      <div class="track"><i class="l">◀</i><div class="knob"></div><i class="r">▶</i></div>
    </div>
    <div class="tz pedals">
      <button class="tb nos" data-k="nitro" aria-label="Nitrous">NOS</button>
      <button class="tb brk" data-k="brake" aria-label="Brake, and drift while turning">BRAKE<small>hold + turn to drift</small></button>
      <button class="tb gas" data-k="gas" aria-label="Gas">GAS</button>
    </div>
    <button class="tt pause" data-e="pause" aria-label="Pause">❚❚</button>
    <button class="tt cam" data-e="camera" aria-label="Camera">CAM</button>`;
  document.body.appendChild(root);

  const unlock = () => { try { audio.unlock(); } catch { /* */ } };

  // steering: thumb down anywhere in the zone, slide to steer, the further the harder
  const zone = root.querySelector('.steer');
  const knob = root.querySelector('.knob');
  let sid = null, x0 = 0;
  const span = () => Math.max(46, zone.clientWidth * 0.32);
  const setSteer = (v) => {
    T.steer = Math.max(-1, Math.min(1, v));
    knob.style.transform = `translateX(${T.steer * span()}px)`;
    zone.classList.toggle('on', sid !== null);
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlock();
    sid = e.pointerId;
    x0 = e.clientX;
    zone.setPointerCapture?.(e.pointerId);
    setSteer(0);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== sid) return;
    const d = (e.clientX - x0) / span();
    // a small dead zone, then a curve that's gentle near the middle
    const a = Math.max(0, Math.abs(d) - 0.06) / 0.94;
    setSteer(Math.sign(d) * Math.pow(Math.min(1, a), 1.25));
  });
  const endSteer = (e) => {
    if (e.pointerId !== sid) return;
    sid = null;
    setSteer(0);
  };
  zone.addEventListener('pointerup', endSteer);
  zone.addEventListener('pointercancel', endSteer);

  // pedals: hold. Fingers can slide from one to another.
  const held = new Map(); // pointerId → key
  const apply = () => {
    const keys = new Set(held.values());
    T.gas = keys.has('gas') ? 1 : 0;
    T.brake = keys.has('brake') ? 1 : 0;
    T.nitro = keys.has('nitro');
    for (const b of root.querySelectorAll('.tb')) b.classList.toggle('down', keys.has(b.dataset.k));
  };
  const keyAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('.tb')?.dataset.k || null;
  const pedals = root.querySelector('.pedals');
  pedals.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlock();
    const k = keyAt(e.clientX, e.clientY);
    if (k) held.set(e.pointerId, k);
    pedals.setPointerCapture?.(e.pointerId);
    apply();
  });
  pedals.addEventListener('pointermove', (e) => {
    if (!held.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY);
    if (k && k !== held.get(e.pointerId)) { held.set(e.pointerId, k); apply(); }
  });
  const up = (e) => { if (held.delete(e.pointerId)) apply(); };
  pedals.addEventListener('pointerup', up);
  pedals.addEventListener('pointercancel', up);

  for (const b of root.querySelectorAll('.tt')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); input.tap(b.dataset.e); });
  }
  // no long-press menus, no double-tap zoom, no rubber-banding
  for (const ev of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
}
