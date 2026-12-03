// Tactile pickers for onboarding: a draggable ruler (with momentum + snapping),
// a bathroom scale, and a height "stage" where Dewey grows with you.
import { html, useRef, useEffect, useState } from '../vendor/preact.js';
import { Dewey } from './dewey.js';
import { haptic, sound } from './feedback.js';
import { clamp } from './util.js';

/**
 * Ruler({ min, max, step, value, onChange, vertical, major, minor, px, fmt })
 * value is in "ruler units" (cm, in, kg, lb). Drag, flick, scroll-wheel or arrow keys.
 */
export function Ruler({ min, max, step = 1, value, onChange, vertical = false, major = 10, mid = 5, px = 12, fmt = (v) => v, size = 300 }) {
  const ref = useRef();
  const st = useRef({ v: value, drag: null, raf: 0, lastTick: value });
  const [live, setLive] = useState(value);
  const cb = useRef(onChange);
  cb.current = onChange; // always call the latest handler (wheel/momentum loops outlive renders)
  useEffect(() => { if (!st.current.drag && !st.current.raf) { st.current.v = value; setLive(value); } }, [value]);

  const emit = (v, snap = false) => {
    const c = clamp(v, min, max);
    st.current.v = c;
    setLive(c);
    const rounded = Math.round(c / step) * step;
    if (rounded !== st.current.lastTick) {
      st.current.lastTick = rounded;
      haptic('select');
      if (Math.abs(rounded % (step * major)) < 1e-6) sound('select');
      cb.current(+rounded.toFixed(3));
    }
    if (snap) cb.current(+rounded.toFixed(3));
  };
  const snapTo = (target) => {
    cancelAnimationFrame(st.current.raf);
    const from = st.current.v, t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 240);
      const e = 1 - Math.pow(1 - k, 3);
      emit(from + (target - from) * e);
      if (k < 1) st.current.raf = requestAnimationFrame(tick); else { st.current.raf = 0; emit(target, true); }
    };
    st.current.raf = requestAnimationFrame(tick);
  };
  const momentum = (vel) => {
    cancelAnimationFrame(st.current.raf);
    let v = vel; // units per ms
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(32, now - last); last = now;
      v *= Math.pow(0.994, dt);
      emit(st.current.v + v * dt);
      if (Math.abs(v) > 0.002 && st.current.v > min && st.current.v < max) st.current.raf = requestAnimationFrame(tick);
      else { st.current.raf = 0; snapTo(Math.round(st.current.v / step) * step); }
    };
    st.current.raf = requestAnimationFrame(tick);
  };

  const pos = (e) => (vertical ? e.clientY : e.clientX);
  const onDown = (e) => {
    cancelAnimationFrame(st.current.raf); st.current.raf = 0;
    st.current.drag = { p: pos(e), v: st.current.v, hist: [[performance.now(), pos(e)]] };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    const d = st.current.drag;
    if (!d) return;
    const p = pos(e);
    d.hist.push([performance.now(), p]);
    if (d.hist.length > 6) d.hist.shift();
    // vertical ruler: dragging up increases value
    const delta = (vertical ? p - d.p : d.p - p) / px * step;
    emit(d.v + delta);
  };
  const onUp = () => {
    const d = st.current.drag;
    if (!d) return;
    st.current.drag = null;
    const [t0, p0] = d.hist[0], [t1, p1] = d.hist[d.hist.length - 1];
    const vel = t1 - t0 > 0 ? ((vertical ? p1 - p0 : p0 - p1) / px * step) / (t1 - t0) : 0;
    if (Math.abs(vel) > 0.01) momentum(vel); else snapTo(Math.round(st.current.v / step) * step);
  };
  const onWheel = (e) => {
    e.preventDefault();
    const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX);
    emit(st.current.v + (vertical ? -d : d) / px * step * 0.5);
    clearTimeout(st.current.wt);
    st.current.wt = setTimeout(() => snapTo(Math.round(st.current.v / step) * step), 120);
  };
  useEffect(() => {
    const el = ref.current;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); cancelAnimationFrame(st.current.raf); };
  }, []);
  const onKey = (e) => {
    const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!k) return;
    e.preventDefault();
    snapTo(clamp(Math.round(st.current.v / step) * step + k * step, min, max));
  };

  // Only draw ticks near the viewport.
  const half = Math.ceil(size / 2 / px) + 2;
  const center = live;
  const first = Math.max(min, Math.floor((center - half * step) / step) * step);
  const last = Math.min(max, Math.ceil((center + half * step) / step) * step);
  const ticks = [];
  for (let v = first; v <= last + 1e-9; v += step) {
    const n = Math.round(v / step);
    const isMajor = n % major === 0, isMid = !isMajor && mid && n % mid === 0;
    const off = (v - center) / step * px;
    ticks.push(html`<div class=${'tick' + (isMajor ? ' major' : isMid ? ' mid' : '')} style=${vertical ? `transform:translateY(${-off}px)` : `transform:translateX(${off}px)`}>
      ${isMajor ? html`<span>${fmt(+v.toFixed(3))}</span>` : null}</div>`);
  }
  return html`<div ref=${ref} class=${'ruler ' + (vertical ? 'v' : 'h')} tabindex="0" role="slider" aria-valuemin=${min} aria-valuemax=${max} aria-valuenow=${Math.round(live / step) * step}
      onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp} onKeyDown=${onKey}>
    <div class="ruler-ticks">${ticks}</div>
    <div class="ruler-needle" />
    <div class="ruler-fade" />
  </div>`;
}

/** Dewey standing next to a measuring tape; grows with height (cm). */
export function HeightStage({ cm, color }) {
  const t = clamp((cm - 120) / (220 - 120), 0, 1);
  const h = 120 + t * 220; // px (svg height)
  const w = h * 120 / 146;
  const tip = h * 0.06;     // the droplet's tip sits a little below the svg top
  return html`<div class="height-stage">
    <div class="hs-floor" />
    <div class="hs-marker" style=${`bottom:${10 + h - tip}px`}><i /></div>
    <div class="hs-dewey" style=${`width:${w}px;height:${h}px`}>
      <${Dewey} mood="happy" size=${w} color=${color} bob=${false} look=${[0.7, -0.4]} />
    </div>
  </div>`;
}

/** A bathroom scale with an analog dial. Dewey hops when the value changes. */
export function Scale({ kg, label, color }) {
  const [squish, setSquish] = useState(0);
  const prev = useRef(kg);
  useEffect(() => {
    if (Math.abs(prev.current - kg) >= 1) { prev.current = kg; setSquish((x) => x + 1); }
  }, [Math.round(kg)]);
  return html`<div class="scale-stage">
    <div key=${squish} class="scale-dewey"><${Dewey} mood="happy" size=${112} color=${color} bob=${false} look=${[0, 0.9]} /></div>
    <div class="scale">
      <div class="scale-top" />
      <div class="scale-front"><div class="scale-lcd t-num">${label}</div></div>
    </div>
  </div>`;
}
