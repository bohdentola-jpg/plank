// A tiny page stack over the canvas: HTML strings in, data-a actions out,
// with arrow-key and controller focus movement built in.
import { audio } from './audio.js';
import { lastDevice } from './input.js';
import { ABILITIES, overall } from './teams.js';
import { icon, esc } from './hud.js';

export class UI {
  constructor(root) {
    this.root = root; this.stack = []; this.root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.act(b.dataset.a, b); });
    root.addEventListener('input', (e) => { const n = e.target.dataset?.in; if (n) this.top?.input?.[n]?.(e.target.value, e.target); });
    root.addEventListener('keydown', (e) => { if (e.target.matches?.('input,textarea')) { if (e.key === 'Escape') { e.target.blur(); this.back(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); const f = this.top?.submit; f ? f() : e.target.blur(); } } });
  }
  get top() { return this.stack[this.stack.length - 1]; }
  get open() { return this.stack.length > 0; }
  /** page: { html(), acts, input, back, cls, live(dt), focus } */
  go(page, replace) { if (replace) this.stack.pop(); this.stack.push(page); this.draw(true); return page; }
  only(page) { this.stack = []; return this.go(page); }
  clear() { this.stack = []; this.root.innerHTML = ''; this.root.className = ''; document.activeElement?.blur?.(); }
  back() { const p = this.top; if (!p) return; if (p.back === false) return; audio.play('back'); if (typeof p.back === 'function') return p.back(); this.stack.pop(); this.stack.length ? this.draw(true) : this.clear(); }
  draw(fresh) {
    const p = this.top; if (!p) return this.clear(); const f = document.activeElement, key = !fresh && this.root.contains(f) ? f.dataset.a || f.id : null, sc = this.root.querySelector('.body')?.scrollTop || 0;
    this.root.className = 'on ' + (p.cls || ''); this.root.innerHTML = p.html(); if (!fresh) { const b = this.root.querySelector('.body'); if (b) b.scrollTop = sc; }
    const q = key && [...this.root.querySelectorAll('[data-a],[id]')].find((e) => (e.dataset.a || e.id) === key) || this.root.querySelector(p.focus || '.pri') || this.root.querySelector('button:not(:disabled)'); q?.focus({ preventScroll: !fresh }); if (fresh) { const b = this.root.querySelector('.body'); if (b) b.scrollTop = 0; } p.drawn?.(this.root);
  }
  act(a, el) { const i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1); if (k === 'back') return this.back(); const f = this.top?.acts?.[k]; if (f) { if (!el?.dataset.quiet) audio.play('ui'); f(v, el); } }
  /** One frame of menu input from keys or pad. */
  input(c, dt) {
    const p = this.top; if (!p) return; p.live?.(dt); if (c.back) return this.back();
    if (c.nav || c.navx) this.move(c.navx, c.nav); if (c.padOk) document.activeElement?.click?.();
  }
  move(dx, dy) {
    const els = [...this.root.querySelectorAll('button:not(:disabled),a[href],input')].filter((e) => e.offsetParent !== null), cur = document.activeElement; if (!els.length) return; if (!els.includes(cur)) { els[0].focus(); return; }
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
    for (const e of els) { if (e === cur) continue; const q = e.getBoundingClientRect(), x = clampTo(cx, q.left, q.right) - cx, y = clampTo(cy, q.top, q.bottom) - cy, ex = q.left + q.width / 2 - cx, ey = q.top + q.height / 2 - cy; const al = dx ? ex * dx : ey * dy, off = dx ? Math.abs(y) : Math.abs(x); if (al < 4 || (dx && Math.abs(y) > Math.max(r.height, 30)) || (dy && Math.sign(ey) !== dy)) continue; const s = al + off * 2.2; if (s < bs) { bs = s; best = e; } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); audio.play('tick'); }
  }
}
const clampTo = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ------------------------------------------------------------- fragments */
export const sheet = (title, body, foot = '', cls = '') => `<section class="sheet ${cls}"><header><button type="button" class="bk" data-a="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 4L7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.500"/></svg></button><h2>${title}</h2></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`;
export const btn = (a, label, cls = '', extra = '') => `<button type="button" data-a="${a}" class="${cls}" ${extra}>${label}</button>`;
/** A row of choices. opts: [[value, label]] */
export const seg = (label, key, cur, opts, note = '') => `<div class="opt"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([v, l, off]) => `<button type="button" data-a="${key}:${v}" class="${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>${note ? `<small>${note}</small>` : ''}</div>`;

const CREST = { 1: (b) => `<path d="M16 9L50-3l-7 11z" fill="${b}"/>`, 2: () => '<ellipse cx="33" cy="-1" rx="19" ry="5" fill="none" stroke="#ffd86a" stroke-width="3"/>', 3: (b) => `<path d="M30 20c-12-12-26-4-22 8 3 8 14 8 15 1 1-5-6-6-7-2" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>` };
/** Side-on helmet in a team's colours; the badge used everywhere in the menus. */
export const helmet = (u, flip) => `<svg class="hel" viewBox="0 -8 68 62" ${flip ? 'style="transform:scaleX(-1)"' : ''} aria-hidden="true"><path d="M7 33C4 14 20 3 35 4c17 1 26 13 25 27l-17 2-2 11c-9 7-25 7-31 0z" fill="${u.a}"/><path d="M12 15C22 3 44 1 55 14l-4 4C42 9 27 9 17 19z" fill="${u.b}"/><path d="M7 33c1 4 2 8 3 11 6 7 22 7 31 0l1-6C30 42 16 41 7 33z" fill="#000" opacity=".22"/>${CREST[u.crest]?.(u.b) || ''}<path d="M39 20l21-1c1 5 1 9 0 12l-18 2z" fill="${u.v || '#8fe0ff'}"/><path d="M44 22l13-1-10 6z" fill="#fff" opacity=".55"/><path d="M42 36h20M41 43h18M62 32l-3 13" stroke="${u.b}" stroke-width="3.200" fill="none" stroke-linecap="round"/><circle cx="26" cy="35" r="4.500" fill="${u.b}"/></svg>`;
export const teamQ = (t) => Math.round(t.roster.slice(0, 5).reduce((s, a) => s + overall(a), 0) / Math.min(5, t.roster.length));
export const abil = (id, cls = '') => `<i class="ab ${cls}" style="--c:${ABILITIES[id].col}" title="${ABILITIES[id].name}">${icon(id)}</i>`;
export const teamCard = (t, key, label, flip) => `<div class="tcard" style="--c:${t.uni.a};--d:${t.uni.b}"><small>${label}</small>${helmet(t.uni, flip)}<b>${esc(t.name)}</b><span>${esc(t.city)}, rated ${teamQ(t)}</span><div class="abs">${t.roster.slice(0, 5).map((a) => abil(a.ability)).join('')}</div>${key ? `<div class="cyc">${btn(key + ':-1', '<svg viewBox="0 0 24 24"><path d="M15 4L7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.500"/></svg>', '', `aria-label="Previous ${label}"`)}${btn(key + ':1', '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.500"/></svg>', '', `aria-label="Next ${label}"`)}</div>` : ''}</div>`;
export const statBars = (a) => [['Speed', a.spd], ['Power', a.pow], ['Hands', a.hnd], ['Arm', a.arm]].map(([n, v]) => `<div class="sb"><span>${n}</span><i><em style="width:${v}%"></em></i><b>${v}</b></div>`).join('');
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const nf = (n) => Math.round(n).toLocaleString('en-US');
export const isTouch = () => lastDevice.kind === 'touch';
export { esc, icon };
