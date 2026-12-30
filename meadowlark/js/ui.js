// Paper, ink and gilt: the HUD, talk boxes, panels, and moving about them by
// touch, key or controller.
import { clamp, esc, money, wait, bus, R } from './util.js';
import * as st from './state.js';
import { S, member, seasonOf } from './state.js';
import { icon } from './atlas.js';
import { drawPortrait, drawPerson } from './sprites.js';
import { NPCS } from './people.js';
import { G, CHORES, active, actor } from './sim.js';

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, cls = '', kids = null, on = null) {
  const e = document.createElement(tag); if (cls) e.className = cls;
  if (kids != null) for (const k of Array.isArray(kids) ? kids : [kids]) if (k != null && k !== false) e.append(k.nodeType ? k : html(k));
  if (on) { e.addEventListener('click', (ev) => { ev.stopPropagation(); if (e.disabled) return; snd('tap'); on(ev); }); if (!e.classList.contains('f')) e.classList.add('f'); if (tag !== 'button') e.tabIndex = 0; }
  return e;
}
const html = (s) => { const t = document.createElement('span'); t.innerHTML = s; return t; };
export const ic = (name, cls = '') => { const i = new Image(); i.className = 'px ' + cls; i.alt = ''; i.draggable = false; try { i.src = icon(name); } catch { i.src = icon('ui:hand'); } return i; };
const faces = new Map(); export function face(look, mood = 'calm') { const k = mood + JSON.stringify(look); let u = faces.get(k); if (!u) { u = drawPortrait(look, mood).canvas().toDataURL(); faces.set(k, u); if (faces.size > 260) faces.delete(faces.keys().next().value); } return u; }
export const pic = (src, cls = '') => { const i = new Image(); i.src = src; i.className = 'px ' + cls; i.alt = ''; i.draggable = false; return i; };
const bodies = new Map(); export function body(look, dir = 'down', pose = {}) { const k = dir + JSON.stringify(pose) + JSON.stringify(look); let u = bodies.get(k); if (!u) { u = drawPerson(look, dir, pose).canvas().toDataURL(); if (bodies.size > 400) bodies.clear(); bodies.set(k, u); } return u; }
export const oval = (look, mood = 'calm', cls = '') => h('div', 'oval ' + cls, pic(face(look, mood)));
export const snd = (n) => G.sfx(n);
export const look = (id) => NPCS[id]?.look || S?.family.find((m) => m.id === id)?.look || S?.neighbours.flatMap((n) => n.members).find((m) => m.id === id)?.look;
export const stars = (n) => `<span class="stars">${'★'.repeat(n)}<span style="opacity:.28">${'★'.repeat(5 - n)}</span></span>`;
export const costChips = (cost) => h('div', 'chips', Object.entries(cost).map(([k, n]) => { const have = k === 'money' ? S.money : st.count(k); return h('span', 'chip' + (have < n ? ' lack' : ''), [ic(k === 'money' ? 'ui:coin' : 'item:' + k), k === 'money' ? money(n) : `${have}/${n} ${st.item(k)?.name || k}`]); }));

export const root = $('#ui'); export const veil = $('#veil');
export const UI = { layers: [], device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'key', pad: false };
G.ui = UI;

// ---------- key glyphs change with whatever you touched last ----------
const PAD = { act: ['✕', 'x'], back: ['◯', 'o'], pack: ['□', 's'], book: ['△', 't'], prev: ['L1'], next: ['R1'], run: ['L2'], swap: ['R2'], pause: ['≡'], up: ['▲'] }, KEYS = { act: 'E', back: 'Esc', pack: 'I', book: 'B', prev: '[', next: ']', run: 'Shift', swap: 'Tab', pause: 'P', works: 'V' };
export const glyph = (k) => (UI.device === 'pad' ? `<span class="key ${PAD[k]?.[0].length > 1 ? '' : 'pad ' + (PAD[k]?.[1] || '')}">${PAD[k]?.[0] || ''}</span>` : `<span class="key">${KEYS[k] || k}</span>`);
export function setDevice(d) { if (UI.device === d && root.dataset.d) return; UI.device = d; root.dataset.d = d; document.body.className = d === 'touch' ? 'touch' : 'nt keys'; if (d === 'touch') document.activeElement?.blur?.(); else if (top()) focusFirst(); for (const e of root.querySelectorAll('[data-g]')) e.innerHTML = glyph(e.dataset.g); }
const gl = (k) => { const s = html(''); s.dataset.g = k; s.innerHTML = glyph(k); return s; };

// ---------- veil, cards, captions ----------
export async function fade(out, secs = 0.8) { veil.classList.add('plain'); veil.style.transition = `opacity ${secs}s`; void veil.offsetWidth; veil.classList.toggle('off', !out); await wait(secs * 1000); }
export async function card(big, small = '', secs = 2.6) { const c = h('div', 'card', [h('b', '', esc(big)), h('span', '', esc(small))]); root.append(c); await wait(secs * 1000); c.classList.add('out'); setTimeout(() => c.remove(), 800); }
export async function caption(t, secs = 3.4) { const c = h('div', 'caption', esc(t)); root.append(c); await wait(secs * 1000); c.classList.add('out'); c.style.animation = 'cardOut .6s both'; setTimeout(() => c.remove(), 600); }
export const bars = (on) => root.classList.toggle('bars', on);
export function toast(t, i = null, ms = 3200) { const e = h('div', 'toast', [i && ic(i), h('span', '', t)]); toasts.append(e); while (toasts.children.length > 3) toasts.firstChild.remove(); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 400); }, ms); }
UI.toast = toast;

// ---------- layers: anything that takes over the buttons ----------
export const top = () => UI.layers[UI.layers.length - 1];
export const blocking = () => UI.layers.length > 0;
function sync() { G.frozen = UI.layers.some((l) => l.freeze); G.holdClock = UI.layers.length > 0 || G.hold; hud.classList.toggle('off', UI.layers.some((l) => l.hideHud) || !!G.cine || !!G.noHud); }
export function push(l) { UI.layers.push(l); UI.lastFocus = document.activeElement; sync(); if (UI.device !== 'touch') setTimeout(focusFirst, 30); return l; }
export function pop(l) { const i = UI.layers.indexOf(l); if (i < 0) return; UI.layers.splice(i, 1); l.el?.remove(); sync(); if (top() && UI.device !== 'touch') setTimeout(focusFirst, 30); else if (!top()) document.activeElement?.blur?.(); }
export const closeAll = () => { for (const l of [...UI.layers]) (l.close || (() => pop(l)))(); };
export const showHud = () => sync();
const vis = (e) => e.offsetParent !== null && !e.disabled;
const foci = () => { const l = top(); return l ? [...l.el.querySelectorAll('.f, button, input')].filter(vis) : []; };
export function focusFirst() { const l = top(); if (!l) return; if (l.el.contains(document.activeElement) && vis(document.activeElement)) return; const f = foci(); (l.el.querySelector('[data-first]') || f.find((e) => !e.classList.contains('x') && !e.closest('.tabs')) || l.el.querySelector('.tabs .on') || f[0])?.focus({ preventScroll: true }); }
export function nav(dx, dy) {
  const f = foci(); if (!f.length) return; const c = document.activeElement; if (!f.includes(c)) { focusFirst(); return; } if (c.tagName === 'INPUT' && dx) return; const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bd = 1e9;
  for (const e of f) { if (e === c) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, al = x * dx + y * dy; if (al < 4) continue; const gap = dx ? Math.max(0, dx > 0 ? b.left - a.right : a.left - b.right) : Math.max(0, dy > 0 ? b.top - a.bottom : a.top - b.bottom), off = dx ? Math.max(0, Math.max(a.top - b.bottom, b.top - a.bottom)) : Math.max(0, Math.max(a.left - b.right, b.left - a.right)), ctr = Math.abs(dx ? y : x); const d = gap + off * 3.2 + ctr * 0.35; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); snd('nav'); } else { const s = c.closest('.scroll') || top().el.querySelector('.scroll'); if (s && dy) s.scrollBy({ top: dy * 90, behavior: 'smooth' }); }
}
export function press() { const l = top(); if (!l) return; if (l.press?.()) return; const c = document.activeElement; if (c && l.el.contains(c)) c.click(); else focusFirst(); }
export function back() { const l = top(); if (!l) return false; if (l.close) { snd('close'); l.close(); } return true; }
export function tabStep(d) { const t = top()?.el.querySelector('.tabs'); if (!t) return false; const b = [...t.children], i = b.findIndex((e) => e.classList.contains('on')); b[(i + d + b.length) % b.length]?.click(); return true; }

// ---------- books ----------
export function book({ title, sub = '', cls = '', tabs = null, tab = 0, render, onClose, purse = false, freeze = true, closable = true }) {
  const bd = h('div', 'main'); bd.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column'; const subE = h('span', 'sub', sub), mny = purse && h('span', 'mny g', money(S.money)); const l = { freeze, hideHud: true };
  const close = () => { if (off) off(); pop(l); onClose?.(); }; const tb = tabs && h('div', 'tabs', tabs.map((t, i) => h('button', i === tab ? 'on' : '', t, () => { l.tab = i; [...tb.children].forEach((c, j) => c.classList.toggle('on', i === j)); draw(); })));
  const b = h('div', 'book ' + cls, [h('header', '', [h('h1', '', title), subE, mny, closable && h('button', 'x', '✕', close)]), tb, bd]); l.el = h('div', 'scrim', b); if (closable) l.el.addEventListener('pointerdown', (e) => { if (e.target === l.el) { l.dn = 1; } }); if (closable) l.el.addEventListener('click', (e) => { if (e.target === l.el && l.dn) close(); l.dn = 0; }); if (closable) l.close = close;
  const draw = () => { const sc = bd.querySelector('.scroll')?.scrollTop || 0, same = l.lt === l.tab; l.lt = l.tab; const fk = document.activeElement?.dataset?.k; bd.replaceChildren(); render(bd, l); if (same) { const s = bd.querySelector('.scroll'); if (s) s.scrollTop = sc; } if (fk) bd.querySelector(`[data-k="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true }); if (UI.device !== 'touch') focusFirst(); };
  const off = purse && bus.on('money', () => (mny.textContent = money(S.money))); l.tab = tab; l.draw = draw; l.setSub = (t) => (subE.innerHTML = t); l.box = b; root.append(l.el); push(l); render(bd, l); l.lt = tab; snd('page'); return l;
}
export function sheet(kids, { buttons = [['Close', null, '']], cls = '', freeze = true, closable = true } = {}) { return new Promise((res) => { const l = { freeze, hideHud: true }, done = (v) => { pop(l); res(v); }; const p = h('div', 'paper ' + cls, [...kids, h('div', 'foot', buttons.map(([t, v, c], i) => { const b = h('button', 'btn ' + (c || ''), t, () => done(v)); if (i === 0) b.dataset.first = 1; return b; }))]); l.el = h('div', 'scrim', p); if (closable) l.close = () => done(null); root.append(l.el); push(l); snd('page'); }); }
export const confirm = (q, yes = 'Yes', no = 'No', d = '') => sheet([h('h3', 'ctr', q), d && h('p', 'ctr dim', d)], { buttons: [[yes, true, 'red'], [no, false, 'pap']] });

// ---------- talk ----------
let tk = null;
export function say(who, text, { mood = 'calm', choices = null, name = null, job = null, keep = false, look: lk = null, hearts = null } = {}) {
  return new Promise((res) => {
    const l = lk || look(who), nm = name ?? st.personName(who) ?? ''; tk?.el.remove(); if (tk) UI.layers.splice(UI.layers.indexOf(tk), 1); const tx = h('div', 'tx'), nx = h('div', 'nx hide', '▼'), bx = h('div', 'bx', [tx]); const N = NPCS[who], jb = job ?? N?.job;
    const el = h('div', 'talk' + (l ? '' : ' nop'), [bx, l && h('div', 'pt', pic(face(l, mood))), nm && h('div', 'nm g', esc(nm) + (jb ? `<small>${esc(jb)}</small>` : '')), hearts != null && h('div', 'hrt', [0, 1, 2, 3, 4].map((i) => ic('ui:heart', i < hearts ? '' : 'o'))), nx]);
    const T = { el, hideHud: true }; tk = T; let i = 0, done = false, tm; const plain = String(text); const finish = () => { clearInterval(tm); tx.innerHTML = fmt(plain); done = true; if (choices) { bx.append(h('div', 'chs', choices.map((c, j) => h('button', '', esc(c), () => end(j))))); if (UI.device !== 'touch') setTimeout(focusFirst, 20); } else nx.classList.remove('hide'); };
    const end = (v) => { clearInterval(tm); if (tk === T) tk = null; if (keep) { UI.layers.splice(UI.layers.indexOf(T), 1); setTimeout(() => { el.remove(); sync(); }, 40); } else pop(T); res(v); }; T.press = () => { if (!done) { finish(); return true; } if (!choices) { snd('tap'); end(0); return true; } return false; }; T.close = () => { if (!done) finish(); else if (!choices) end(0); else end(choices.length - 1); }; el.addEventListener('click', (e) => { if (e.target.closest('.chs')) return; T.press(); });
    root.append(el); push(T); const a = actor(who), ch = l ? voice(who, l) : null; if (a) a.talking = 1; const step = UI.fast ? 6 : 1.4; tm = setInterval(() => { i += step; tx.innerHTML = fmt(plain.slice(0, i | 0)) + `<span style="opacity:0">${fmt(plain.slice(i | 0))}</span>`; if (ch && (i | 0) % 4 < step && /[a-z]/i.test(plain[i | 0] || '')) G.voice?.(ch, plain.charCodeAt(i | 0)); if (i >= plain.length) finish(); }, 26);
  });
}
const fmt = (s) => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\*/g, '').replace(/_(.+?)_/g, '<i>$1</i>');
const voice = (id, l) => ({ p: { child: 1.75, youth: 1.35, adult: 1, elder: 0.86 }[l.age] * (['dress', 'apron', 'skirt'].includes(l.outfit) || ['bun', 'braid', 'braids', 'long'].includes(l.style) ? 1.32 : 0.92), k: [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4 });
export async function lines(L) { for (const [who, t, mood] of L) await say(who, t, { mood, keep: true }); }

// ---------- the HUD ----------
const fam = h('div', 'fam'), wxI = h('div', 'wx'), dB = h('b', 'g'), dS = h('span'), mn = h('div', 'mny g'), leaf = h('div', 'leaf', [wxI, h('div', 'dt', [dB, dS]), mn]);
const tool = (i, g, tip, fn, cls = '') => { const b = h('button', 'tool ' + cls, [i && ic(i), g && gl(g)], fn); b.title = tip; b.tabIndex = -1; b.classList.remove('f'); return b; };
const spB = h('button', 'tool sp', '▶', () => speed()); spB.tabIndex = -1; spB.classList.remove('f'); spB.title = 'Speed';
const bBook = tool('ui:book', 'book', 'Almanac', () => UI.almanac()), bPack = tool('ui:bag', 'pack', 'Stores', () => UI.stores()), bWork = tool('ui:hammer', 'works', 'Works', () => UI.works()), bGear = tool('ui:gear', 'pause', 'Pause', () => UI.pause());
const plaque = h('div', 'plaque', [leaf, h('div', 'row', [spB, bWork, bPack, bBook, bGear])]); const slots = h('div', 'row'), lbl = h('div', 'lbl'), bar = h('div', 'bar', [slots, lbl]);
const aI = h('span'), aL = h('span', 'lb'), act = h('button', 'act no', [aI, aL]); act.tabIndex = -1; act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); act.classList.add('dn'); UI.onAct?.(true); }); for (const q of ['pointerup', 'pointerleave', 'pointercancel']) act.addEventListener(q, () => { act.classList.remove('dn'); UI.onAct?.(false); });
const prG = gl('act'), prL = h('span'), prompt = h('div', 'prompt hide', [prG, prL]); const goalBox = h('div', 'goal hide'); const floatsE = h('div'); const toasts = h('div', 'toasts'); export const hud = h('div', 'hud off', [floatsE, prompt, fam, plaque, bar, act, goalBox]); root.append(hud, toasts);
export const stickE = h('div', 'stick hide', h('i')); root.prepend(stickE); if (stickE.firstChild.tagName !== 'I') stickE.innerHTML = '<i></i>';
export function speed(n) { const L = [1, 3, 0]; S.speed = n ?? L[(L.indexOf(S.speed) + 1) % 3]; spB.textContent = { 0: '❚❚', 1: '▶', 3: '▶▶▶' }[S.speed]; spB.classList.toggle('on', S.speed !== 1); }
const cams = new Map();
export function buildHud() {
  cams.clear(); fam.replaceChildren(); if (!S) return; const order = [member(S.active), ...S.family.filter((m) => m.id !== S.active)];
  for (const m of order) { const on = m.id === S.active, f = pic(face(m.look), 'face'), ch = h('span', 'ch', ic(CHORES[m.chore]?.[1] || 'ui:hand')); const c = h('button', 'cameo' + (on ? ' on' : ''), [h('span', 'in', f), ch, h('span', 'nm g', esc(m.name))]); c.tabIndex = -1; c.querySelector('.in').style.display = 'block'; let t0 = 0, lt; c.addEventListener('pointerdown', () => { t0 = 1; lt = setTimeout(() => { if (t0) { t0 = 0; UI.chores(m); } }, 420); }); c.addEventListener('pointerup', () => { clearTimeout(lt); if (!t0) return; t0 = 0; snd('tap'); if (on) UI.chores(m); else UI.control(m.id); }); c.addEventListener('pointerleave', () => { t0 = 0; clearTimeout(lt); }); fam.append(c); cams.set(m.id, { c, ch, chore: m.chore, f }); }
  hot(); speed(S.speed); last = {};
}
export function hotItems() { const s = seasonOf(S.day); return ['hand', 'hoe', ...Object.keys(S.stores).filter((k) => k.startsWith('seed_') && st.crop(k.slice(5))).sort((a, b) => (st.crop(b.slice(5)).seasons.includes(s) - st.crop(a.slice(5)).seasons.includes(s)) || a.localeCompare(b)).slice(0, 7)]; }
let hs = '';
export function hot(force) {
  const L = hotItems(); if (!L.includes(S.sel)) S.sel = 'hand'; const sig = L.map((k) => k + st.count(k)).join() + S.sel; if (sig === hs && !force) return; hs = sig;
  slots.replaceChildren(...L.map((k, i) => { const b = h('button', 'slot' + (k === S.sel ? ' on' : ''), [h('span', 'k', String(i + 1)), ic(k === 'hand' ? 'ui:hand' : k === 'hoe' ? 'ui:hoe' : 'seed:' + k.slice(5)), k.startsWith('seed_') && h('span', 'n', String(st.count(k)))], () => pickSlot(i)); b.tabIndex = -1; b.classList.remove('f'); return b; }));
}
let lt; export function pickSlot(i) { const L = hotItems(); if (i >= L.length || i < 0) return; S.sel = L[i]; hot(true); const k = S.sel, c = k.startsWith('seed_') && st.crop(k.slice(5)); lbl.innerHTML = k === 'hand' ? 'Bare hands' : k === 'hoe' ? 'Hoe: till fresh ground' : `${esc(c.name)} · ${c.days} days · ${c.seasons.map((q) => ['spring', 'summer', 'autumn', 'winter'][q]).join(', ')}`; lbl.classList.add('on'); clearTimeout(lt); lt = setTimeout(() => lbl.classList.remove('on'), 1800); snd('nav'); bus.emit('sel', k); }
export const slotStep = (d) => { const L = hotItems(); pickSlot((L.indexOf(S.sel) + d + L.length) % L.length); };
export function goal(g) { if (!g) { goalBox.classList.add('hide'); goalBox.dataset.k = ''; return; } goalBox.classList.remove('hide'); const k = g.title + g.text + (g.n ?? ''); if (goalBox.dataset.k === k) return; goalBox.dataset.k = k; goalBox.replaceChildren(ic(g.icon || 'ui:book'), h('div', '', [h('b', 'g', esc(g.title)), h('span', '', fmt(g.text)), g.of > 1 && h('span', 'ct g', `${Math.min(g.n, g.of)} of ${g.of}`)]), ...(g.skip ? [h('button', 'skip', 'Skip', g.skip)] : [])); goalBox.querySelector('.skip')?.setAttribute('tabindex', -1); }
export const goalTick = () => { goalBox.classList.remove('done'); void goalBox.offsetWidth; goalBox.classList.add('done'); snd('tick'); };
let last = {}; const WX = { sun: 'ui:sun', cloud: 'ui:cloud', rain: 'ui:rain', storm: 'ui:storm', snow: 'ui:snow', fog: 'ui:fog', wind: 'ui:cloud' };
const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
let opt = null, floatEls = [];
export function frame(o, rig, stage) {
  if (!S || hud.classList.contains('off')) { floatEls.forEach((f) => f.e.remove()); floatEls = []; if (!S) return; } else {
    set('wx', S.weather + (S.min > 1200 || S.min < 330), () => wxI.replaceChildren(ic(WX[S.weather]))); set('d', S.day, () => (dB.textContent = st.dateLine(S.day))); set('t', `${st.weekday(S.day).slice(0, 3)}. ${st.clock(S.min)}`, (v) => (dS.textContent = v)); set('m', S.money, (v) => { mn.replaceChildren(money(v)); mn.classList.remove('pop'); void mn.offsetWidth; mn.classList.add('pop'); }); set('ord', !!S.town.ready || S.orders.some((q) => st.count(q.id) >= q.n), (v) => { bBook.querySelector('.dot')?.remove(); if (v) bBook.append(h('i', 'dot')); });
    for (const [id, c] of cams) { const m = member(id); if (!m) continue; set('e' + id, Math.round(m.energy / 4), () => { c.c.style.setProperty('--p', m.energy / 100); c.c.style.setProperty('--e', m.energy < 25 ? '#d2553c' : m.energy < 50 ? '#e0a83a' : '#8fbd52'); }); set('c' + id, m.chore, () => c.ch.replaceChildren(ic(CHORES[m.chore][1]))); set('f' + id, m.energy < 20 ? 'sad' : m.mood > 82 ? 'happy' : 'calm', (v) => (c.f.src = face(m.look, v))); }
    const lab = o ? o.label : ''; set('o', lab, () => { act.classList.toggle('no', !o); aL.textContent = lab || ''; aL.classList.toggle('hide', !o); aI.replaceChildren(ic(o?.icon || 'ui:hand')); prL.textContent = lab; }); prompt.classList.toggle('hide', !o); if (o) { const p = rig.project(o.x, G.world.groundY(o.x, o.z) + o.y, o.z, stage), w = prompt.offsetWidth; prompt.style.transform = `translate(${Math.round(clamp(p.x - w / 2, 8, innerWidth - w - 8))}px, ${Math.round(clamp(p.y - prompt.offsetHeight - 12, 60, innerHeight - 140))}px)`; }
    for (const f of G.floats.splice(0)) { const e = h('div', 'float', [f.icon && ic(f.icon), h('span', '', esc(f.text))]); floatsE.append(e); floatEls.push({ e, f }); if (floatEls.length > 14) floatEls.shift().e.remove(); }
  } opt = o;
}
export function floatTick(dt, rig, stage) { for (const q of floatEls) { q.f.t += dt; const p = rig.project(q.f.x, q.f.y + q.f.t * 0.9, q.f.z, stage); q.e.style.transform = `translate(${Math.round(p.x - q.e.offsetWidth / 2)}px, ${Math.round(p.y)}px)`; q.e.style.opacity = clamp((1.7 - q.f.t) * 2); } floatEls = floatEls.filter((q) => { if (q.f.t < 1.7) return true; q.e.remove(); return false; }); }
UI.control = (id) => { const a = actor(id); if (!a || id === S.active) return; const o = active(); if (o?.fish) import('./sim.js').then((m) => m.endFish(o)); S.active = id; if (o && o.m.chore === 'rest') o.m.chore = 'auto'; a.stop(); a.work = null; a.fish = null; a.tired = 0; a.wait = 0; G.rig.setFollow(a); G.rig.release(0.7); buildHud(); bus.emit('control', id); snd('swap'); };
UI.cycle = (d) => { const L = S.family.map((m) => m.id); UI.control(L[(L.indexOf(S.active) + d + L.length) % L.length]); };
void opt; void R;
