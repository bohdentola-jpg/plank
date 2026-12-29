// In-match interface: score bug, receiver buttons, throw + stall ring, pull meter, radar, touch pad.
import { lum, mix } from './kit.js';
import { clockStr } from './stadium.js';
import { input } from './input.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GLY = { pad: ['A', 'B', 'X', 'Y', 'LB', 'RB'], kb: ['1', '2', '3', '4', '5', '6'], touch: ['1', '2', '3', '4', '5', '6'] };
export const SETN = { ho: 'Ho stack', vert: 'Vert stack', side: 'Side stack', hex: 'Hex', fh: 'Force forehand', bh: 'Force backhand', flat: 'Flat mark', cup: 'Zone cup', poach: 'Poach deep' };
const arc = (r, a, b) => { const p = (t) => { const w = (t - .25) * Math.PI * 2; return `${(50 + Math.cos(w) * r).toFixed(2)} ${(50 + Math.sin(w) * r).toFixed(2)}`; }; b = Math.min(b, a + .9999); return `M${p(a)}A${r} ${r} 0 ${b - a > .5 ? 1 : 0} 1 ${p(b)}`; };
export class HUD {
  constructor(root, stage, T, me) {
    this.stage = stage; this.T = T; this.me = me; const col = (t) => { const c = T[t].colors[0]; return lum(c) < .07 ? mix(c, '#ffffff', .12) : c; }; const ink = (c) => (lum(c) > .55 ? '#0c2340' : '#ffffff');
    this.el = document.createElement('div'); this.el.id = 'hud'; this.el.dataset.world = '1';
    this.el.innerHTML = `<div class="bug">${[0, 1].map((t) => `<div class="bt" style="--c:${col(t)};--i:${ink(col(t))}"><b>${esc(T[t].ab)}</b><i class="fl"><s></s></i><em>0</em></div>`).join('<div class="bc"><b class="ck">0:00</b><span class="pd">1st</span></div>')}</div>
<div class="call"></div><div class="tick"></div><div class="plate"></div>
<div class="ric">${[0, 1, 2, 3, 4, 5].map((i) => `<button class="rc" data-r="${i}"><b></b><span></span></button>`).join('')}</div>
<svg class="ring" viewBox="0 0 100 100"><path class="st0"/><path class="st1"/><path class="mt0"/><path class="gz"/><path class="mt1"/><text x="50" y="50"></text></svg>
<div class="pull"><div class="pb"><i class="sw"></i><i class="pf"></i><i class="pn"></i></div><p></p></div>
<div class="rad"><canvas width="140" height="280"></canvas><p></p></div><div class="hint"></div><div class="wind"></div>
<div class="tp"><div class="stk"><i></i></div><div class="tb"><button data-b="pause">Pause</button><button data-b="ham">Hammer</button><button data-b="fake">Fake</button><button data-b="switch">Switch</button><button data-b="lay">Lay out</button><button data-b="jump">Jump</button><button data-b="run">Sprint</button></div></div>`;
    root.append(this.el); const q = (s) => this.el.querySelector(s), qa = (s) => [...this.el.querySelectorAll(s)]; this.$ = { bug: qa('.bt'), em: qa('.bt em'), fl: qa('.bt s'), ck: q('.ck'), pd: q('.pd'), call: q('.call'), tick: q('.tick'), plate: q('.plate'), rc: qa('.rc'), ring: q('.ring'), st0: q('.st0'), st1: q('.st1'), mt0: q('.mt0'), mt1: q('.mt1'), gz: q('.gz'), rt: q('.ring text'), pull: q('.pull'), pf: q('.pf'), pn: q('.pn'), sw: q('.sw'), pp: q('.pull p'), rad: q('.rad canvas'), rp: q('.rad p'), hint: q('.hint'), wind: q('.wind'), stk: q('.stk') };
    this.$.st0.setAttribute('d', arc(33, 0, 1)); this.$.mt0.setAttribute('d', arc(45, 0, 1)); this.o = {}; this.touchInit(); this.memo = {}; this.rpos = [];
  }
  touchInit() {
    const S = this.$.stk, t = input.touch; const mv = (e) => { const r = S.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width * .42), y = -(e.clientY - r.top - r.height / 2) / (r.height * .42), m = Math.max(1, Math.hypot(x, y)); t.x = x / m; t.y = y / m; S.firstChild.style.transform = `translate(${t.x * 34}px,${-t.y * 34}px)`; };
    S.addEventListener('pointerdown', (e) => { S.setPointerCapture(e.pointerId); t.on = true; mv(e); }); S.addEventListener('pointermove', (e) => t.on && mv(e)); const end = () => { t.on = false; t.x = t.y = 0; S.firstChild.style.transform = ''; }; S.addEventListener('pointerup', end); S.addEventListener('pointercancel', end);
    for (const b of this.el.querySelectorAll('.tb button')) { const k = b.dataset.b; b.addEventListener('pointerdown', (e) => { e.preventDefault(); t.btn.add(k); (t.hit = t.hit || new Set()).add(k); b.setPointerCapture(e.pointerId); }); const up = () => t.btn.delete(k); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
    this.$.rc.forEach((b, i) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.press = i; }); const up = () => { if (this.press === i || this.held === i) this.rel = i; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); });
  }
  txt(k, el, v) { if (this.memo[k] !== v) { this.memo[k] = v; el.textContent = v; } }
  call(big, small = '', kind = '') { const c = this.$.call; c.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`; c.className = 'call on ' + kind; clearTimeout(this.ct); this.ct = setTimeout(() => (c.className = 'call'), 1900); }
  say(t) { const c = this.$.tick; c.textContent = t; c.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => c.classList.remove('on'), 4200); }
  ckTxt(f) { return clockStr(f); }
  pdTxt(f) { return f.clock === 9500 ? 'No clock' : f.q > 5 ? 'Sudden death' : f.q === 5 ? 'Overtime' : ['1st', '2nd', '3rd', '4th'][f.q - 1]; }
  glyph(dev, lb) { return GLY[dev][lb]; }
  hide(h) { this.el.classList.toggle('off', h); }
  /** x: {labels: slot->icon, charge, ham, pullM, info, hint, wind} */
  update(f, x) {
    const $ = this.$, st = this.stage, me = this.me; for (let t = 0; t < 2; t++) { this.txt('s' + t, $.em[t], String(f.score[t])); const w = Math.round(f.flow[t]); if (this.memo['f' + t] !== w) { this.memo['f' + t] = w; $.fl[t].style.width = w + '%'; $.bug[t].classList.toggle('hot', w > 85); } $.bug[t].classList.toggle('has', f.off === t && f.phase !== 'goal'); }
    this.txt('ck', $.ck, this.ckTxt(f)); this.txt('pd', $.pd, this.pdTxt(f)); $.ck.classList.toggle('low', f.running && f.clock < 10);
    const mine = me != null && f.off === me, h = f.holder >= 0 ? f.ps[f.holder] : null, holding = mine && h && f.phase === 'live' && f.ctrl[me] === f.holder; const P = this.pt || (this.pt = {});
    // receiver buttons
    const dev = input.device === 'pad' ? 'pad' : input.device === 'touch' ? 'touch' : 'kb'; const showR = x.labels && !x.quiet && ((holding) || (mine && ['dead', 'pulled'].includes(f.phase) && !x.lock)); const used = new Set(); const lo = [0, 0]; this.rpos.length = 0;
    if (showR) f.ps.forEach((p, i) => { if (p.team !== me || p.slot < 0 || i === f.holder || i === f.pick) return; const lb = x.labels[p.slot]; if (lb == null || lb < 0) return; const b = $.rc[lb]; if (!b) return; used.add(lb); st.project(p.x, 2.55 + p.y, p.z, P); let nd = 99; for (const q of f.ps) if (q.team !== me) nd = Math.min(nd, Math.hypot(q.x - p.x, q.z - p.z)); const rd = this.read?.(f, i); const op = rd != null ? (rd > .8 ? 'o2' : rd > .55 ? 'o1' : 'o0') : nd > 3.6 ? 'o2' : nd > 1.9 ? 'o1' : 'o0'; const off = !P.on || P.x < 26 || P.x > st.w - 26 || P.y < 74; let X = P.on ? P.x : st.w - P.x, Y = P.y; X = Math.min(st.w - 28, Math.max(28, X)); Y = Math.min(st.h - 40, Math.max(78, P.on ? Y : st.h)); if (!this.portrait && dev === 'touch' && Y > st.h - 185 && (X < 180 || X > st.w - 200)) { const L = X < 180, k = L ? lo[0]++ : lo[1]++; X = L ? 40 + k * 62 : st.w - 40 - k * 62; Y = st.h - 190; } if (this.portrait) { const e = this.edges(X, Y, off, st, i); X = e[0]; Y = e[1]; } b.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; const cl = `rc on ${op}${off ? ' edge' : ''}${x.charge?.to === p.slot ? ' ch' : ''}`; if (b.className !== cl) b.className = cl; const g = this.glyph(dev, lb, p); if (b.dataset.g !== g) { b.dataset.g = g; b.firstChild.textContent = g; } const nm = x.name(p); if (b.dataset.n !== nm) { b.dataset.n = nm; b.lastChild.textContent = nm; } this.rpos.push({ slot: p.slot, x: X, y: Y, bx: st.project(p.x, 1.1, p.z, {}).x, by: st.project(p.x, 1.1, p.z, {}).y }); }); $.rc.forEach((b, i) => { if (!used.has(i) && b.className !== 'rc') b.className = 'rc'; });
    // stall + throw ring around the thrower
    const c = x.charge; const showRing = f.phase === 'live' && h && !x.quiet; $.ring.style.display = showRing ? '' : 'none'; if (showRing) { st.project(h.x, 1.0, h.z, P); $.ring.style.transform = `translate(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px)`; const s = Math.min(7, f.stall); $.st1.setAttribute('d', s > .02 ? arc(33, 0, s / 7) : ''); $.ring.classList.toggle('hot', s > 4.6); this.txt('rt', $.rt, s >= 1 ? String(Math.floor(s)) : ''); $.ring.classList.toggle('chg', !!c); if (c) { const M = 1.1; $.gz.setAttribute('d', arc(45, (c.center - c.w) / M, (c.center + c.w) / M)); $.mt1.setAttribute('d', arc(45, 0, Math.max(.004, Math.min(1, c.t / M)))); $.ring.classList.toggle('ing', Math.abs(c.t - c.center) < c.w); } }
    // pull meter
    const pm = x.pull; $.pull.classList.toggle('on', !!pm); if (pm) { $.pf.style.width = pm.p * 100 + '%'; $.pn.style.left = 14 + pm.n * 86 + '%'; this.txt('pp', $.pp, pm.msg); }
    // player plate
    const info = x.info; if (info) { const k = JSON.stringify(info); if (k !== this.memo.info) { this.memo.info = k; $.plate.innerHTML = `<b>${esc(info.n)}</b><div><strong>${esc(info.name)}</strong><span>${esc(info.line)}</span><i class="en"><s style="width:${info.e}%"></s></i></div>`; } } $.plate.classList.toggle('on', !!info && !x.quiet);
    this.txt('hint', $.hint, x.hint || ''); $.hint.classList.toggle('on', !!x.hint); this.txt('rp', $.rp, me != null ? SETN[f.set[me][mine ? 'o' : 'd']] : ''); if ((this.rk = (this.rk || 0) + 1) % 3 === 0) this.radar(f);
    this.el.classList.toggle('hold', !!holding); this.el.classList.toggle('quiet', !!x.quiet); if (x.wind !== this.memo.wd) { this.memo.wd = x.wind; $.wind.innerHTML = x.wind ? `<svg viewBox="0 0 20 20"><path d="M10 2l6 14-6-3.4L4 16z"/></svg><span>${esc(x.wind)}</span>` : ''; } if (x.windA != null && $.wind.firstChild) $.wind.firstChild.style.transform = `rotate(${x.windA}rad)`;
  }
  radar(f) { const c = this.$.rad, g = c.getContext('2d'), W = 140, H = 280, s = 2.2; const v = f.dir[f.off] > 0 ? 1 : -1; const X = (x) => W / 2 - x * s * v, Y = (z) => H / 2 - z * s * v; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(12,35,64,.62)'; g.fillRect(X(v * 26.67), Y(v * 60), 53.3 * s, 120 * s); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(X(v * 26.67), Y(v * 60), 53.3 * s, 20 * s); g.fillRect(X(v * 26.67), Y(v * -40), 53.3 * s, 20 * s); for (const [i, p] of f.ps.entries()) { g.beginPath(); g.arc(X(p.x), Y(p.z), i === f.ctrl[this.me] ? 5.4 : 4, 0, 7); g.fillStyle = this.stage.cols[p.team]; g.fill(); if (i === f.ctrl[this.me]) { g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } } g.beginPath(); g.arc(X(f.disc.x), Y(f.disc.z), 3, 0, 7); g.fillStyle = '#ff4f38'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#fff'; g.stroke(); }
  dispose() { this.el.remove(); clearTimeout(this.ct); clearTimeout(this.tt); input.touch.on = false; }
}
