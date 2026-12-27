// Match HUD: plain DOM over the canvas.
import { ABILITIES } from './teams.js';
import { OFF_PLAYS, DEF_PLAYS } from './ai.js';
import { clamp, V } from './util.js';
import { Vector3 } from './three.js';
import { press, lastDevice } from './input.js';

const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ICONS = {
  burner: '<path d="M13 2c1 5-5 6-5 12a5 5 0 0 0 10 1c0-3-2-4-2-7 3 2 6 5 6 9a9 9 0 1 1-18 0C4 9 11 8 13 2z"/>',
  ghost: '<path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.500 3L12 19l2.500 3L17 19l3 3V10a8 8 0 0 0-8-8zM9 9a1.700 1.700 0 1 1 0 3.400A1.700 1.700 0 0 1 9 9zm6 0a1.700 1.700 0 1 1 0 3.400A1.700 1.700 0 0 1 15 9z"/>',
  titan: '<path d="M4 7h4V4h3v3h2V4h3v3h4v7a8 8 0 0 1-5 7H9a8 8 0 0 1-5-7V7zm4 5v3h8v-3H8z"/>',
  sling: '<path d="M4 3l3 8 4 3-1 8h4l-1-8 4-3 3-8-3 1-2 5-3 2-3-2-2-5-3-1z"/>',
  magnet: '<path d="M4 3h5v10a3 3 0 0 0 6 0V3h5v10a8 8 0 0 1-16 0V3zm0 4h5V5H4v2zm11 0h5V5h-5v2z"/>',
  rewind: '<path d="M12 4a8 8 0 1 1-7.700 10h3a5 5 0 1 0 1.200-5L11 12H2V3l4.300 4A8 8 0 0 1 12 4z"/>',
};
export const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;
const GL = [['1', 'X'], ['2', 'Y'], ['3', 'B'], ['4', 'A']];

export class Hud {
  constructor(root, match, humans, teams) {
    this.m = match; this.teams = teams; this.root = root; root.innerHTML = ''; root.className = 'hud m-' + match.mode + (humans.length > 1 ? ' split' : '');
    if (match.mode !== 'lts') {
      this.board = el('board', `<div class="t t0" style="--c:${teams[0].uni.a};--d:${teams[0].uni.b}"><b>${esc(teams[0].name)}</b><i>0</i></div><div class="mid"><span class="q"></span><span class="clk"></span></div><div class="t t1" style="--c:${teams[1].uni.a};--d:${teams[1].uni.b}"><i>0</i><b>${esc(teams[1].name)}</b></div><div class="dd"></div>`);
      root.append(this.board); this.b = { s0: this.board.querySelector('.t0 i'), s1: this.board.querySelector('.t1 i'), q: this.board.querySelector('.q'), clk: this.board.querySelector('.clk'), dd: this.board.querySelector('.dd'), t0: this.board.querySelector('.t0'), t1: this.board.querySelector('.t1') };
    } else { this.lt = el('ltboard'); root.append(this.lt); }
    this.ban = el('banner'); root.append(this.ban); this.cap = el('caption'); root.append(this.cap);
    this.panes = humans.map((h, i) => {
      const p = el('pane p' + i); root.append(p);
      p.innerHTML = `<div class="icons"></div><div class="me"><div class="who"></div><div class="boost"><i></i></div></div><div class="abil"><div class="ring"></div><div class="ic"></div><span></span></div><div class="cards"></div><div class="hint"></div><div class="arrow"></div>`;
      const q = (s) => p.querySelector(s), o = { h, p, icons: q('.icons'), who: q('.who'), boost: q('.boost i'), abil: q('.abil'), ring: q('.ring'), ic: q('.ic'), an: q('.abil span'), cards: q('.cards'), hint: q('.hint'), arrow: q('.arrow'), tags: [], last: {} };
      for (let k = 0; k < match.size - 1; k++) { const t = el('tag', '', 'button'); t.type = 'button'; t.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (i === 0) press('Digit' + (k + 1)); }); o.icons.append(t); o.tags.push(t); }
      return o;
    });
  }
  banner(main, sub = '', cls = '', t = 1.9) { this.ban.className = 'banner on ' + cls; this.ban.innerHTML = `<b>${esc(main)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; clearTimeout(this.bt); this.bt = setTimeout(() => { this.ban.className = 'banner'; }, t * 1000); }
  caption(name, sub, uni) { if (!name) { this.cap.className = 'caption'; return; } this.cap.className = 'caption on'; this.cap.style.setProperty('--c', uni.a); this.cap.style.setProperty('--d', uni.b); this.cap.innerHTML = `<b>${esc(name)}</b><span>${sub}</span>`; }
  set(o, k, v, f) { if (o.last[k] !== v) { o.last[k] = v; f(v); } }

  update(cams, W, H, dt) {
    const m = this.m;
    if (this.b) {
      const s = this.sl ||= { last: {} }; this.set(s, 's0', m.score[0], (v) => { this.b.s0.textContent = v; }); this.set(s, 's1', m.score[1], (v) => { this.b.s1.textContent = v; });
      const c = Math.ceil(m.clock); this.set(s, 'clk', c, (v) => { this.b.clk.textContent = `${v / 60 | 0}:${String(v % 60).padStart(2, '0')}`; this.b.clk.classList.toggle('low', v <= 10 && m.quarter >= m.quarters); });
      this.set(s, 'q', m.mode === 'street' ? 'First to ' + m.target : m.quarter > m.quarters ? 'OT' : ['1st', '2nd', '3rd', '4th'][m.quarter - 1] || m.quarter, (v) => { this.b.q.textContent = v; });
      const dd = m.mode === 'downs' && !m.turned && !m.crossed && ['presnap', 'live', 'dead'].includes(m.phase) ? `${['1st', '2nd', '3rd', '4th'][m.down - 1] || '1st'} & ${m.first <= 0 || m.first >= 100 ? 'goal' : m.toGo()}` : '';
      this.set(s, 'dd', dd, (v) => { this.b.dd.textContent = v; this.b.dd.classList.toggle('on', !!v); }); const p = m.holder ? m.holder.team : m.mode === 'downs' ? m.off : -1; this.set(s, 'p', p, (v) => { this.b.t0.classList.toggle('has', v === 0); this.b.t1.classList.toggle('has', v === 1); });
    } else if ((this.ltT = (this.ltT || 0) - dt) <= 0) {
      this.ltT = 0.2; const hs = this.panes.map((o) => o.h.team), ord = m.teams.map((t, i) => i).sort((a, b) => (m.alive[b] - m.alive[a]) || m.score[b] - m.score[a]);
      this.lt.innerHTML = `<div class="cut">Next cut <b>${Math.ceil(m.elimT)}</b></div>` + ord.map((i) => `<div class="${m.alive[i] ? '' : 'out'} ${hs.includes(i) ? 'you' : ''} ${m.holder?.team === i ? 'has' : ''}" style="--c:${m.teams[i].uni.a}"><b>${esc(m.teams[i].name)}</b><i>${Math.floor(m.score[i])}</i></div>`).join('');
    }
    const n = this.panes.length;
    this.panes.forEach((o, pi) => {
      const h = o.h, a = m.athletes[h.idx], cam = cams[pi], w = W / n, x0 = w * pi, hold = m.holder === a, live = m.phase === 'live';
      this.set(o, 'who', a.i, () => { o.who.innerHTML = `<em style="--c:${m.teams[a.team].uni.a};--d:${m.teams[a.team].uni.b}">${a.data.num}</em>${esc(a.data.name)}`; o.ic.innerHTML = icon(a.ability); o.an.textContent = ABILITIES[a.ability].name; o.abil.style.setProperty('--c', ABILITIES[a.ability].col); });
      this.set(o, 'b', Math.round(a.boost * 50), (v) => { o.boost.style.width = v * 2 + '%'; });
      const cd = a.cd <= 0 ? 1 : 1 - a.cd / ABILITIES[a.ability].cd; this.set(o, 'cd', Math.round(cd * 60), (v) => { o.ring.style.setProperty('--k', v / 60); o.abil.classList.toggle('ready', v >= 60); });
      // receiver tags follow teammates while you hold the ball
      const mates = m.athletes.filter((b) => b.team === a.team && b !== a), can = m.canThrow(a), show = (live && hold && a.free) || (m.phase === 'presnap' && m.mode === 'downs' && m.off === a.team);
      mates.forEach((b, k) => {
        const t = o.tags[k]; if (!t) return; if (!show || b.out) { if (o.last['v' + k] !== 0) { t.style.display = 'none'; o.last['v' + k] = 0; } return; }
        _v.copy(b.pos).addScaledVector(b.up, 1.9).project(cam); const vis = _v.z < 1; let x = (_v.x * 0.5 + 0.5) * w, y = (-_v.y * 0.5 + 0.5) * H; const mx = 34, off = !vis || x < mx || x > w - mx || y < 70 || y > H - 60;
        if (!vis) { x = w - x; y = H - 80; } x = clamp(x, mx, w - mx); y = clamp(y, 108, H - 120);
        if (o.last['v' + k] !== 1) { t.style.display = ''; o.last['v' + k] = 1; }
        t.style.transform = `translate(${x0 + x - 17}px,${y - 17}px)`; const near = m.foes(b).reduce((q, f) => Math.min(q, f.state === 'down' ? 99 : f.pos.distanceTo(b.pos)), 99), ok = can === 'any' || m.isBackward(a, b);
        const cls = 'tag ' + (!ok ? 'no' : near > 5 ? 'open' : near > 2.6 ? 'mid' : 'shut') + (off ? ' off' : ''); this.set(o, 'c' + k, cls, (v) => { t.className = v; }); this.set(o, 'g' + k, lastDevice.kind, (v) => { t.textContent = GL[k][v === 'pad' ? 1 : 0]; });
      });
      // cards
      const pre = m.phase === 'presnap' && m.mode === 'downs', offn = m.off === h.team, sel = offn ? m.play.id : m.dplay.id;
      this.set(o, 'cards', pre ? (offn ? 'o' : 'd') + sel : '', (v) => {
        if (!v) { o.cards.className = 'cards'; return; } o.cards.className = 'cards on';
        o.cards.innerHTML = (offn ? OFF_PLAYS : DEF_PLAYS).map((p, i) => `<button type="button" data-i="${i}" class="${p.id === sel ? 'sel' : ''}">${offn ? art(p) : ''}<b>${p.name}</b><span>${p.desc}</span><kbd>${i + 1}</kbd></button>`).join('') + (offn ? `<button type="button" class="go">Snap<kbd>Space</kbd></button>` : '');
        o.cards.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.stopPropagation(); press(b.dataset.i !== undefined ? 'Digit' + (+b.dataset.i + 1) : 'Space'); }));
      });
      // hints, matched to the device in hand
      const dv = lastDevice.kind, K = (k, p, t) => (dv === 'pad' ? p : dv === 'touch' ? t : k);
      let hint = ''; if (live) { if (hold) hint = can === 'any' ? K('1-4 throw, hold R for a sky ball', 'Hold LT + button to throw, add RB for a sky ball', 'Tap a teammate to throw') + (m.mode === 'downs' ? '' : '') : K('Q lateral  ·  Shift boost  ·  Space hurdle', 'B lateral  ·  RT boost  ·  A hurdle', 'Lateral back, or hurdle them'); else if (m.ball.state === 'pass' && m.ball.to === a.i) hint = K('Run to the ring. Space to jump, Shift to boost in the air', 'Run to the ring. A to jump, RT to boost in the air', 'Run to the ring, then jump'); else if (m.holder && m.holder.team !== a.team) hint = K('Click or C to dive-tackle  ·  Q switch', 'X dive-tackle  ·  B switch', 'Tackle, or switch players'); }
      this.set(o, 'hint', this.hints === false ? '' : hint, (v) => { o.hint.textContent = v; o.hint.classList.toggle('on', !!v); });
      // off-screen ball arrow
      let ar = ''; if (live && !hold) { _v.copy(m.ball.pos).project(cam); const b = _v.z > 1; if (b || Math.abs(_v.x) > 0.96 || Math.abs(_v.y) > 0.92) { let ax = b ? -_v.x : _v.x, ay = b ? -_v.y : _v.y; const l = Math.max(Math.abs(ax), Math.abs(ay)) || 1; ax /= l; ay /= l; ar = `translate(${x0 + (ax * 0.42 + 0.5) * w}px,${(-ay * 0.38 + 0.5) * H}px) rotate(${Math.atan2(-ay * H, ax * w)}rad)`; } }
      this.set(o, 'ar', ar, (v) => { o.arrow.style.display = v ? '' : 'none'; if (v) o.arrow.style.transform = v; });
    });
  }
  destroy() { clearTimeout(this.bt); this.root.innerHTML = ''; }
}
const _v = V();
function art(p) {
  const P = { 2: [14, 62], 3: [86, 62], 4: [68, 64] }; let s = ''; const col = { 2: '#1fd0c4', 3: '#ffd84a', 4: '#ff6fb0' };
  for (const k of [2, 3, 4]) { const [x, y] = P[k], r = p.routes[k]; if (r) { const pts = r.map(([d, o]) => [x + o * 1.7, Math.max(5, y - d * 1.35)]); const e = pts[pts.length - 1]; s += `<path d="M${x} ${y} ${pts.map((q) => 'L' + q.join(' ')).join(' ')}" fill="none" stroke="${col[k]}" stroke-width="3" stroke-linejoin="round"/><circle cx="${e[0]}" cy="${e[1]}" r="3.500" fill="${col[k]}"/>`; } else s += `<path d="M${x} ${y}v-8m-6 0h12" stroke="${col[k]}" stroke-width="3" fill="none"/>`; s += `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`; }
  return `<svg viewBox="0 0 100 80">${s}<circle cx="50" cy="74" r="4.500" fill="#ff7a2f"/><rect x="46" y="58" width="8" height="8" fill="#fff"/>${p.run ? '<path d="M50 70C40 50 44 30 50 8m-5 7l5-7 5 7" fill="none" stroke="#ff7a2f" stroke-width="3"/>' : ''}<path d="M4 54h92" stroke="#fff" stroke-opacity=".3" stroke-dasharray="3 4"/></svg>`;
}
