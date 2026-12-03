// Shared UI primitives: buttons, fields, sheets, toasts, segmented controls, rolling numbers…
import { html, useState, useEffect, useRef, useLayoutEffect } from '../vendor/preact.js';
import { Icon } from './icons.js';
import { Dewey } from './dewey.js';
import { uid, cx } from './util.js';
import { haptic, sound } from './feedback.js';

/* ---------------- Button ---------------- */
export function Btn({ kind = 'primary', size = '', block, busy, done, disabled, onClick, icon, children, class: cls = '', type = 'button', style = '' }) {
  return html`<button type=${type} style=${style} class=${cx('btn', kind, size, block && 'block', busy && 'is-busy', done && 'is-done', cls)}
      disabled=${disabled || busy} onClick=${(e) => { if (busy || done) return; haptic('light'); onClick?.(e); }}>
    <span class="btn-label row gap-6">${icon ? html`<${Icon} name=${icon} size=${20} stroke=${2.4} />` : null}${children}</span>
    ${busy ? html`<span class="btn-state"><span class="spin" /></span>` : null}
    ${done ? html`<span class="btn-state"><span class="done-check"><${Icon} name="check" size=${24} stroke=${3} /></span></span>` : null}
  </button>`;
}

export function IconBtn({ icon, onClick, label, class: cls = '', size = 20 }) {
  return html`<button class=${cx('icon-btn', cls)} aria-label=${label || icon} onClick=${(e) => { haptic('light'); onClick?.(e); }}>
    <${Icon} name=${icon} size=${size} stroke=${2.2} /></button>`;
}

/* ---------------- Field ---------------- */
export function Field({ label, type = 'text', value, onInput, error, autoFocus, autocomplete, inputmode, aux, onEnter, name, shakeKey }) {
  const ref = useRef();
  const wrap = useRef();
  useEffect(() => { if (autoFocus) setTimeout(() => ref.current?.focus({ preventScroll: true }), 380); }, []);
  useEffect(() => {
    if (!shakeKey || !wrap.current) return;
    wrap.current.classList.remove('shake');
    void wrap.current.offsetWidth;
    wrap.current.classList.add('shake');
  }, [shakeKey]);
  const id = useRef('f' + uid()).current;
  return html`<div ref=${wrap}>
    <div class=${cx('field', value && 'filled', error && 'err')}>
      <input id=${id} ref=${ref} type=${type} name=${name} value=${value} autocomplete=${autocomplete} inputmode=${inputmode}
        autocapitalize=${type === 'email' ? 'off' : undefined} spellcheck=${type === 'email' || type === 'password' ? false : undefined}
        onInput=${(e) => onInput(e.currentTarget.value)}
        onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); } }} />
      <label for=${id}>${label}</label>
      ${aux ? html`<div class="field-aux">${aux}</div>` : null}
    </div>
    ${error ? html`<div class="field-error">${error}</div>` : null}
  </div>`;
}

/* ---------------- Segmented ---------------- */
export function Segmented({ options, value, onChange, class: cls = '' }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return html`<div class=${cx('seg', cls)} role="tablist">
    <span class="seg-thumb" style=${`width: calc((100% - 6px) / ${options.length}); transform: translateX(${i * 100}%);${options.some((o) => o.value === value) ? '' : 'opacity:0'}`} />
    ${options.map((o) => html`<button role="tab" aria-selected=${o.value === value} class=${o.value === value ? 'on' : ''}
      onClick=${() => { if (o.value !== value) { haptic('select'); sound('select'); onChange(o.value); } }}>${o.label}</button>`)}
  </div>`;
}

/* ---------------- Toggle ---------------- */
export function Toggle({ value, onChange, label }) {
  return html`<button role="switch" aria-checked=${!!value} aria-label=${label} class=${cx('toggle', value && 'on')}
    onClick=${(e) => { e.stopPropagation(); haptic('light'); onChange(!value); }} />`;
}

/* ---------------- Ring ---------------- */
export function Ring({ value = 0, size = 44, stroke = 5, color = 'var(--accent)', track = 'var(--surface-3)', children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return html`<div style=${`position:relative;width:${size}px;height:${size}px;flex:none`}>
    <svg class="ring" width=${size} height=${size}>
      <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${track} stroke-width=${stroke} />
      <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${stroke} stroke-linecap="round"
        stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} />
    </svg>
    ${children ? html`<div style="position:absolute;inset:0;display:grid;place-items:center">${children}</div>` : null}
  </div>`;
}

/* ---------------- Rolling number (odometer) ---------------- */
const DIGITS = '0123456789';
export function Rolling({ value, class: cls = '' }) {
  const chars = String(value).split('');
  return html`<span class=${cx('rolling', cls)} aria-label=${String(value)}>
    ${chars.map((ch, i) => {
      const key = chars.length - i; // key from the right so place values stay put
      if (!DIGITS.includes(ch)) return html`<span key=${'s' + key} class="roll-sep">${ch}</span>`;
      return html`<span key=${'d' + key} class="roll-digit"><span class="roll-strip" style=${`transform: translateY(${-Number(ch) * 10}%)`}>
        ${DIGITS.split('').map((d) => html`<span>${d}</span>`)}</span><span class="roll-ghost">0</span></span>`;
    })}
  </span>`;
}

/* ---------------- Avatar ---------------- */
export function Avatar({ color = '#3FA9FF', acc = 'none', size = 44, mood = 'happy', ring }) {
  return html`<div class="avatar" style=${`width:${size}px;height:${size}px;--av:${color};${ring ? `box-shadow:0 0 0 2.5px var(--bg),0 0 0 4.5px ${ring}` : ''}`}>
    <${Dewey} mood=${mood} size=${size * 1.08} color=${color} acc=${acc} bob=${false} style=${`margin-top:${-size * 0.36}px`} />
  </div>`;
}

/* ---------------- Sheets ---------------- */
let sheets = [];
const sheetSubs = new Set();
const emitSheets = () => sheetSubs.forEach((f) => f([...sheets]));
export function openSheet(render, opts = {}) {
  const id = uid();
  sheets = [...sheets, { id, render, opts, out: false }];
  emitSheets();
  haptic('light');
  return () => closeSheet(id);
}
export function closeSheet(id) {
  const s = sheets.find((x) => x.id === id);
  if (!s || s.out) return;
  s.out = true;
  emitSheets();
  s.opts.onClose?.();
  setTimeout(() => { sheets = sheets.filter((x) => x.id !== id); emitSheets(); }, 300);
}
export const closeAllSheets = () => sheets.forEach((s) => closeSheet(s.id));

function SheetView({ s, tick }) {
  const ref = useRef();
  const drag = useRef(null);
  const close = () => closeSheet(s.id);
  const onDown = (e) => {
    if (e.target.closest('input,button,select,textarea,.sheet-body')) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    ref.current.style.transition = 'none';
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const dy = Math.max(-10, e.clientY - drag.current.y);
    drag.current.dy = dy;
    ref.current.style.transform = `${matchMedia('(min-width:700px)').matches ? 'translate(-50%,50%) ' : ''}translateY(${dy > 0 ? dy : dy * 0.3}px)`;
  };
  const onUp = () => {
    if (!drag.current) return;
    const { dy, t } = drag.current;
    const v = dy / Math.max(1, performance.now() - t);
    drag.current = null;
    ref.current.style.transition = 'transform .4s var(--spring-soft)';
    ref.current.style.transform = '';
    if (dy > 140 || v > 0.7) { ref.current.style.transition = ''; close(); }
  };
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && sheets[sheets.length - 1]?.id === s.id) close(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const { title, wide } = s.opts;
  return html`<div>
    <div class=${cx('scrim', s.out && 'out')} onClick=${close} />
    <div ref=${ref} role="dialog" aria-modal="true" class=${cx('sheet', s.out && 'out', wide && 'wide')}
      onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp}>
      <div class="grabber" />
      ${title !== undefined ? html`<div class="sheet-head"><h2 class="t-h2">${title}</h2><${IconBtn} icon="x" label="Close" class="plain" onClick=${close} /></div>` : null}
      <div class="sheet-body">${s.render({ close, tick })}</div>
    </div>
  </div>`;
}
export function SheetHost({ tick }) {
  const [list, set] = useState(sheets);
  useEffect(() => { sheetSubs.add(set); return () => sheetSubs.delete(set); }, []);
  return html`${list.map((s) => html`<${SheetView} key=${s.id} s=${s} tick=${tick} />`)}`;
}

/* ---------------- Toasts ---------------- */
let toasts = [];
const toastSubs = new Set();
const emitToasts = () => toastSubs.forEach((f) => f([...toasts]));
export function toast(msg, { icon, action, duration = 3200, tone, group } = {}) {
  const id = uid();
  // same-group toasts replace each other; keep it to two on screen
  if (group) toasts.filter((t) => t.group === group && !t.out).forEach((t) => dismissToast(t.id));
  toasts = [...toasts.filter((t) => !t.out).slice(-1), { id, msg, icon, action, tone, group, out: false }];
  emitToasts();
  const t = setTimeout(() => dismissToast(id), duration);
  return () => { clearTimeout(t); dismissToast(id); };
}
export function dismissToast(id) {
  const t = toasts.find((x) => x.id === id);
  if (!t || t.out) return;
  t.out = true; emitToasts();
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== id); emitToasts(); }, 300);
}
export function ToastHost() {
  const [list, set] = useState(toasts);
  useEffect(() => { toastSubs.add(set); return () => toastSubs.delete(set); }, []);
  return html`<div class="toasts" aria-live="polite">${list.map((t) => html`<div key=${t.id} class=${cx('toast', t.out && 'out')}>
    ${t.icon ? html`<span class="toast-ico" style=${t.tone ? `color:${t.tone}` : ''}><${Icon} name=${t.icon} size=${20} stroke=${2.4} /></span>` : null}
    <span class="grow">${t.msg}</span>
    ${t.action ? html`<button class="toast-act" onClick=${() => { t.action.fn(); dismissToast(t.id); }}>${t.action.label}</button>` : null}
  </div>`)}</div>`;
}

/* ---------------- Droplet burst (celebrations) ---------------- */
export function burst(x, y, { count = 26, colors = ['#3FC5FF', '#1E6BFF', '#9BE7FF', '#FFFFFF'], spread = 1, gravity = 1 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1200;overflow:hidden';
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    const s = 6 + Math.random() * 10;
    const c = colors[i % colors.length];
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s * 1.25}px;background:${c};border-radius:50% 50% 50% 50% / 60% 60% 40% 40%;box-shadow:0 1px 3px rgba(0,30,90,.2)`;
    layer.appendChild(p);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4 * spread;
    const v = 160 + Math.random() * 260;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
    p.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% + ${dy * 0.6}px)) scale(1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 260 * gravity}px)) scale(.7)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => layer.remove(), 1600);
}

/* ---------------- misc ---------------- */
export function useNow(ms = 1000) {
  const [now, set] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function ListItem({ icon, tint = 'var(--accent)', title, sub, value, onClick, right, chevron = !!onClick, class: cls = '' }) {
  const Tag = onClick ? 'button' : 'div';
  return html`<${Tag} class=${cx('li', cls)} onClick=${onClick ? () => { haptic('light'); onClick(); } : undefined}>
    ${icon ? html`<span class="li-icon" style=${`background:${tint}`}><${Icon} name=${icon} size=${18} stroke=${2.3} /></span>` : null}
    <span class="li-main"><div class="li-title">${title}</div>${sub ? html`<div class="li-sub">${sub}</div>` : null}</span>
    ${value !== undefined ? html`<span class="li-val">${value}</span>` : null}
    ${right || null}
    ${chevron ? html`<span class="chev"><${Icon} name="chevR" size=${16} stroke=${2.6} /></span>` : null}
  </${Tag}>`;
}

/** Animates children in with a stagger when they mount. */
export function Stagger({ children, step = 45, base = 0, class: cls = '' }) {
  const arr = Array.isArray(children) ? children.flat() : [children];
  return html`<div class=${cls}>${arr.filter(Boolean).map((c, i) => html`<div class="stagger-item" style=${`animation-delay:${base + i * step}ms`}>${c}</div>`)}</div>`;
}

export function useMounted(delay = 0) {
  const [m, set] = useState(false);
  useLayoutEffect(() => { const t = setTimeout(() => set(true), delay); return () => clearTimeout(t); }, []);
  return m;
}
