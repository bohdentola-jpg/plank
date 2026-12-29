// Phone menus: Play, Squad, Packs, Versus, More. Built on the big game's menu shell and live 3D backdrop.
import { Menus, badge, TIMES } from '../menus.js';
import { head, step, esc } from '../ui.js';
import { settings, store } from '../store.js';
import { league, teamOvr, full, inkOn, ovr, ATTR } from '../league.js';
import { ATTR_NAME } from '../ratings.js';
import { DIFF } from '../sim.js';
import { audio } from '../audio.js';
import { MobileGame, howTo } from './game.js';
import { buzz } from './hud.js';
import { coach } from './coach.js';
import { daily, today } from './daily.js';
import * as Q from './squad.js';
const { S } = Q; const cyc = (a, v, d) => a[(a.indexOf(v) + +d + a.length) % a.length];
const ICON = { play: 'M8 5l11 7-11 7z', squad: 'M8 4l4 2 4-2 5 4-3 3-1-1v10H7V10l-1 1-3-3z', packs: 'M5 3h9l5 18H8zM3 7l3 13', versus: 'M3 7h13M12 3l4 4-4 4M21 17H8M12 13l-4 4 4 4', more: 'M4 7h16M4 12h16M4 17h16' };
const TABS = [['play', 'Play'], ['squad', 'Squad'], ['packs', 'Packs'], ['versus', 'Versus'], ['more', 'More']];
const LEN = { first2: ['First to 2', { target: 2, quarter: 9499 }], first3: ['First to 3', { target: 3, quarter: 9499 }], first5: ['First to 5', { target: 5, quarter: 9499 }], timed: ['Four 1-minute quarters', { quarter: 60 }] };
const stars = (n) => `<span class="sts" aria-label="${n} of 3 stars">${[1, 2, 3].map((k) => `<svg viewBox="0 0 24 24" class="${k <= n ? 'on' : ''}"><path d="M12 2l3 7 7 .6-5.400 4.700 1.700 7.200L12 17.600 5.700 21.500l1.700-7.200L2 9.600 9 9z"/></svg>`).join('')}</span>`;
const coin = (n) => `<span class="coin"><i></i>${(+n).toLocaleString()}</span>`;

/** Jersey drawn from the team's own colors. */
export const jersey = (t, n) => `<svg class="jr" viewBox="0 0 100 100"><path d="M30 8c6 8 34 8 40 0l24 14-9 26-13-5v51H28V43l-13 5L6 22z" fill="${t.colors[0]}"/><path d="M72 43v51H54c8-14 12-40 10-80l6-6 24 14-9 26z" fill="#0c2340" opacity=".13"/><path d="M6 22l9 26 5-2-9-26zM94 22l-9 26-5-2 9-26zM28 86h44v8H28z" fill="${t.colors[1]}"/><path d="M30 8c6 8 34 8 40 0l3 2c-8 11-38 11-46 0z" fill="${t.colors[1]}"/><text x="50" y="68" text-anchor="middle" fill="${inkOn(t.colors[0])}">${esc(n)}</text></svg>`;
/** A collectible card. c = {p, t, o, tier, lv} */
export const cardEl = (c, act, x = '') => { const T = Q.TIERS[c.tier]; return `<button class="pc" ${act ? `data-a="${act}"` : 'tabindex="-1"'} style="--t:${T[2]};--ti:${T[3]}"><span class="ph"><em>${c.o}</em><small>${c.p.r === 'H' ? 'Handler' : 'Cutter'}</small></span>${jersey(c.t, c.p.n)}<b>${esc(c.p.l)}</b><small class="pt">${T[0]}, ${esc(c.t.ab)}</small>${c.lv ? `<i class="lv">+${c.lv}</i>` : ''}${x}</button>`; };

export class MobileMenus extends Menus {
  constructor(app) { super(app); this.Game = MobileGame; this.len = store.get('len') || 'first3'; if (!LEN[this.len]) this.len = 'first3'; this.qm = { h: 'mysquad', a: 'empire', time: 'day', wx: 'clear', ...(store.get('qm') || {}) }; }
  get opp() { return [...this.app.lg.teams].sort((a, b) => teamOvr(a).all - teamOvr(b).all); }

  match(o) {
    const x = o.net ? { target: 3, quarter: 9499, reward: (r) => this.pay(r, { win: 150, lose: 60 }) } : o.lock || o.practice ? {} : { target: 3, quarter: 9499 };
    return super.match({ hints: settings.hints, ...x, ...o, ...(o.net ? x : {}) });
  }
  /** Coins for a finished match, itemised. */
  pay(r, { win = 100, lose = 40, extra = [] } = {}, g) {
    const L = [], add = (n, v) => { if (v > 0) { L.push([n, `+${v}`]); sum += v; } }; let sum = 0; add(r.won ? 'Win' : 'Played it out', r.won ? win : lose); if (g) { const me = g.me ?? 0; add('Goals', 10 * (r.score?.[me] || 0)); add('Blocks', 10 * Math.min(8, g.track.blocks)); add('Perfect throws', 5 * Math.min(12, g.track.perfect)); }
    for (const [n, v] of extra) add(n, v); S.coins += sum; Q.save(); L.push(['Coins', S.coins.toLocaleString()]); return { lines: L };
  }

  // ------------------------------------------------------------ shell
  frame(tab, body, o = {}) {
    this.tab = tab; const n = S.free.length + (S.day !== today() ? 1 : 0);
    this.ui.show(`${o.top ?? `<header class="mt0"><h1>${TABS.find((t) => t[0] === tab)[1]}</h1>${coin(S.coins)}</header>`}${body}<nav class="tabs">${TABS.map(([k, t]) => `<button data-a="tab:${k}" class="${k === tab ? 'on' : ''}"${k === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg>${t}${k === 'packs' && n ? `<i>${n}</i>` : ''}</button>`).join('')}</nav>`, { cls: `mm t-${tab}`, keep: o.keep, back: tab === 'play' ? null : () => this.home(), acts: { tab: (k) => this.go(k), ...(o.acts || {}) } });
  }
  go(k) { ({ play: () => this.home(), squad: () => this.squad(), packs: () => this.packs(), versus: () => this.online.open(), more: () => this.more() })[k](); }

  start() { this.app.lg = Q.reload(); this.app.music(true); if (!S.tut) return this.welcome(); if (Object.keys(S.cards).length < 7) { Q.starter(); } this.home(); }
  welcome() {
    this.app.lg = Q.reload(); const [T, p] = this.brooks(); this.scene([{ team: T, player: p, x: 0, z: 0, face: .1 }], { hi: true, time: 'day', cam: this.hero(.42) });
    this.ui.show(`<div class="wm"><h1>Brooks<br>Mobile <b>27</b></h1></div><div class="bs"><p class="lead">Ultimate for one thumb. Learn to throw in about a minute, then meet your squad.</p><button class="go" data-a="go" data-focus>Learn to throw</button><button class="lnk" data-a="skip">Skip, I know how to play</button></div>`, { cls: 'mm t-wel', acts: { go: () => this.tutorial(), skip: () => this.meet() } });
  }
  tutorial() { const T = this.app.lg.teams.find((t) => t.id === 'flyers'), A = this.app.lg.teams.find((t) => t.id === 'empire'); this.match({ teams: [T, A], me: 0, quarter: 9500, diff: 0, time: 'day', weather: 'clear', title: 'First throws', practice: coach(() => this.meet()), quitT: 'Leave', hints: true, onQuit: () => (S.tut ? this.home() : this.meet()), onEnd: () => this.meet() }); }
  meet() { this.vk = this.pk = null; if (S.tut) return this.home(); S.tut = true; if (Object.keys(S.cards).length < 7) Q.starter(); S.coins += 300; Q.save(); this.reveal(S.line.map((i) => ({ i, isNew: true })), 'Your first squad', () => this.home()); }

  /** Hero camera for the area above a bottom sheet. up: how far to lift the player on screen (0..1). */
  hero(up = .4, k = 1) { return (P, L, S3) => { const t = this.t, a = Math.sin(t * .18) * .2, d = 4.9 * k; P.set(Math.sin(a) * d, 1.35 + Math.sin(t * .23) * .05, d * Math.cos(a)); L.set(0, 1.0 - up * 2.15 * k, 0); S3.cfov = 44; }; }
  // Screens from the big game (career) call these for their backdrop.
  heroCam(k = 1) { return this.hero(.62, k * 1.12); }

  // ------------------------------------------------------------ Play
  tour() { const L = this.opp, st = S.tour.st || {}, k = L.findIndex((t) => !st[t.id]); return { L, st, k: k < 0 ? L.length : k, n: S.tour.n || 0, sum: Object.values(st).reduce((a, b) => a + b, 0) }; }
  home(keep) {
    this.app.lg = Q.reload(); this.app.music(true); if (S.line.length !== 7) Q.autoLine(); const T = this.tour(), o = T.L[Math.min(T.k, T.L.length - 1)], me = Q.team(), cap = Q.captain(), D = this.dailies(), cs = store.get('career');
    if (!keep) this.scene([{ team: me, player: me.players.find((p) => p.i === cap.p.i), x: 0, z: 0, face: .1 }], { hi: true, home: this.app.lg.teams.find((t) => t.id === 'flyers'), time: ['day', 'dusk', 'night'][T.n % 3], cam: this.hero(.74, 1.42) });
    this.frame('play', `<div class="bs"><button class="tour" data-a="next" data-focus style="--c:${o.colors[0]};--i:${inkOn(o.colors[0])};--d:${o.colors[1]}"><span>Tour${T.n ? ' ' + (T.n + 1) : ''}, stop ${Math.min(T.k + 1, 22)} of 22</span><b>${esc(full(o))}</b><span>${teamOvr(o).all} overall. You are ${teamOvr(me).all}.</span><strong>Play</strong></button>
<div class="rowb"><button data-a="map"><b>Tour map</b><span>${T.sum} of 66 stars</span></button><button data-a="quick"><b>Quick match</b><span>Any two teams</span></button></div>
<h2>Today</h2><div class="day">${D.map((d, i) => `<button data-a="ch:${i}" class="${S.done.includes(i) ? 'done' : ''}"><b>${d.n}</b><span>${d.d}</span><em>${S.done.includes(i) ? 'Done' : '+150'}</em></button>`).join('')}</div>${S.done.length === 3 ? '<p class="nt">All three done. New ones tomorrow.</p>' : '<p class="nt">Finish all three for a free Pro pack.</p>'}
<button class="wide" data-a="career"><b>Road to Glory</b><span>${cs ? `${esc(cs.me.f)} ${esc(cs.me.l)}, ${ovr(cs.me)} overall` : 'One player, high school to the UFA'}</span></button></div>`, { keep, top: `<header class="wmk"><h1>Brooks Mobile <b>27</b></h1>${coin(S.coins)}</header>`, acts: { next: () => (T.k >= T.L.length ? this.map() : this.stop(T.L[T.k].id)), map: () => this.map(), quick: () => this.quick(), ch: (i) => this.challenge(+i), career: () => this.career.open() } });
  }
  map(sel) {
    const T = this.tour(); const bySum = T.L; this.ui.show(`${head('Tour map', `${T.sum} of 66 stars`)}<div class="body map">${T.k >= 22 ? '<div class="won"><b>You beat all 22 teams</b><p>Start again against tougher play. Your cards and coins stay.</p><button class="go" data-a="again">Start the next tour</button></div>' : ''}<ol>${bySum.map((t, i) => { const st = T.st[t.id] || 0, lock = i > T.k; return `<li class="${i === T.k ? 'now' : ''}${lock ? ' lock' : ''}"><button data-a="stop:${t.id}" ${lock ? 'disabled' : ''} ${i === T.k ? 'data-focus' : ''}>${badge(t)}<span><b>${esc(t.name)}</b><small>${teamOvr(t).all} overall${i % 5 === 4 ? ', pack on first win' : ''}</small></span>${lock ? '<small>Locked</small>' : stars(st)}</button></li>`; }).join('')}</ol></div>`, { cls: 'mm map0', back: () => this.home(), acts: { stop: (id) => this.stop(id), again: () => { S.tour = { n: T.n + 1, st: {} }; S.free.push('star'); Q.save(); this.home(); } } });
    if (T.k > 5) this.ui.el.querySelector('.now')?.scrollIntoView({ block: 'center' });
  }
  stop(id) {
    const T = this.tour(), i = T.L.findIndex((t) => t.id === id), o = T.L[i], had = T.st[id] || 0, me = Q.team(), diff = Math.min(3, (i < 6 ? 0 : i < 16 ? 1 : 2) + T.n), to = i < 8 ? 2 : 3;
    this.scene([{ team: me, player: me.players[0], x: -.62, z: 0, face: .3 }, { team: o, player: this.star(o), x: .62, z: 0, face: -.3 }], { home: o, time: ['day', 'dusk', 'night'][i % 3], hold: false, cam: this.hero(.5, 1.15) });
    this.ui.show(`${head(`Stop ${i + 1}`, esc(full(o)))}<div class="bs"><div class="vs2">${badge(me, 1)}<b>${teamOvr(me).all}</b><span>vs</span><b>${teamOvr(o).all}</b>${badge(o, 1)}</div><ul class="goals"><li class="${had > 0 ? 'on' : ''}">Win, first to ${to}</li><li class="${had > 1 ? 'on' : ''}">Win by two or more</li><li class="${had > 2 ? 'on' : ''}">Throw 5 perfect releases</li></ul><p class="nt">${DIFF[diff].name} difficulty. Each goal you meet in a win is a star. Your best result counts.</p><button class="go" data-a="go" data-focus>Play</button></div>`, { cls: 'mm pre', back: () => this.home(), acts: { go: () => this.match({ teams: [me, o], me: 0, home: o, diff, target: to, recv: true, time: ['day', 'dusk', 'night'][i % 3], weather: i % 7 === 4 ? 'windy' : i % 7 === 6 ? 'rain' : 'clear', title: `Tour stop ${i + 1}`, onEnd: () => (S.free.length && i % 5 === 4 ? this.packs() : this.home()), onQuit: () => this.home(), reward: (r, g) => {
      const st = r.won ? 1 + (r.score[0] - r.score[1] >= 2) + (g.track.perfect >= 5) : 0, up = Math.max(0, st - had), ex = []; if (r.won && !had) ex.push(['First win here', 100]); if (up) ex.push([`${up} new star${up > 1 ? 's' : ''}`, up * 50]); if (st > had) { S.tour = { n: T.n, st: { ...T.st, [id]: st } }; } S[r.won ? 'w' : 'l']++; if (r.won && !had && i % 5 === 4) S.free.push('pro'); const R = this.pay(r, { extra: ex }, g); if (r.won && !had && i % 5 === 4) R.lines.splice(-1, 0, ['Free Pro pack', 'In Packs']); return { ...R, sub: r.won ? `${st} of 3 stars` : 'Try again any time' };
    } }) } });
  }
  dailies() { const d = today(); if (S.dday !== d) { S.dday = d; S.done = []; Q.save(); } return daily(this.app.lg.teams, d); }
  challenge(i) {
    const c = this.dailies()[i], f = (id) => this.app.lg.teams.find((t) => t.id === id), us = f(c.us), th = f(c.them), done = S.done.includes(i);
    this.scene([{ team: us, player: this.star(us), x: 0, z: 0, face: .15 }], { time: c.time, wx: c.wx, cam: this.hero(.5) });
    this.ui.show(`${head(c.n, 'Daily challenge')}<div class="bs"><p class="lead">${c.d}</p><p class="nt">You play as the ${esc(full(us))} against the ${esc(full(th))}. Retry as often as you like.</p><button class="go" data-a="go" data-focus>${done ? 'Play again' : 'Play for 150 coins'}</button></div>`, { cls: 'mm pre', back: () => this.home(), acts: { go: () => this.match({ teams: [us, th], me: 0, diff: 1, target: 0, quarter: 60, time: c.time, weather: c.wx, title: c.n, introT: 4.2, chal: c.clock ? c : { ...c, clock: 9499 }, onEnd: (r) => (r.won ? this.home() : this.challenge(i)), onQuit: () => this.home(), reward: (r) => {
      const first = r.won && !S.done.includes(i); if (first) S.done.push(i); const all = first && S.done.length === 3; if (all) S.free.push('pro'); const R = this.pay(r, { win: 0, lose: 10, extra: first ? [['Challenge done', 150]] : [] }); if (all) R.lines.splice(-1, 0, ['Free Pro pack', 'In Packs']); return { ...R, title: r.won ? 'Challenge complete' : 'Not this time' };
    } }) } });
  }
  quick(keep) {
    const L = this.app.lg.teams, q = this.qm, me = Q.team(), all = [me, ...L], H = all.find((t) => t.id === q.h) || me, A = L.find((t) => t.id === q.a && t !== H) || L.find((t) => t !== H), ids = all.map((t) => t.id); store.set('qm', q); store.set('len', this.len);
    if (keep !== 1) this.scene([{ team: H, player: this.star(H), x: -.62, z: 0, face: .3 }, { team: A, player: this.star(A), x: .62, z: 0, face: -.3 }], { home: H === me ? A : H, time: q.time, wx: q.wx, hold: false, cam: this.hero(.56, 1.2) });
    const row = (t, k, n) => `<div class="tk" style="--c:${t.colors[0]};--i:${inkOn(t.colors[0])};--d:${t.colors[1]}"><button data-a="tm:${k}:-1" aria-label="Previous team">&#8249;</button><div><span>${n}</span><b>${esc(t.name)}</b></div><em>${teamOvr(t).all}</em><button data-a="tm:${k}:1" aria-label="Next team">&#8250;</button></div>`;
    this.ui.show(`${head('Quick match')}<div class="bs">${row(H, 'h', 'You')}${row(A, 'a', 'Them')}<div class="sts0">${step('Length', LEN[this.len][0], 'len')}${step('Difficulty', DIFF[settings.diff].name, 'diff')}${step('Time', TIMES[q.time], 'time')}${step('Weather', { clear: 'Clear', windy: 'Windy', rain: 'Rain' }[q.wx], 'wx')}</div><button class="go" data-a="go" data-focus>Play</button></div>`, { cls: 'mm pre', keep: !!keep, back: () => this.home(), acts: {
      tm: (k, d) => { const P = k === 'h' ? ids : ids.slice(1); let v = cyc(P, k === 'h' ? H.id : A.id, d); if (v === (k === 'h' ? A.id : H.id)) v = cyc(P, v, d); q.h = H.id; q.a = A.id; q[k] = v; this.quick('scene'); }, len: (d) => { this.len = cyc(Object.keys(LEN), this.len, d); this.quick(1); }, diff: (d) => { settings.diff = (settings.diff + +d + 4) % 4; settings.save(); this.quick(1); }, time: (d) => { q.time = cyc(Object.keys(TIMES), q.time, d); this.quick('scene'); }, wx: (d) => { q.wx = cyc(['clear', 'windy', 'rain'], q.wx, d); this.quick('scene'); },
      go: () => this.match({ teams: [H, A], me: 0, diff: settings.diff, time: q.time, weather: q.wx, title: 'Quick match', target: 0, ...LEN[this.len][1], onEnd: () => this.quick(), onQuit: () => this.quick(), reward: (r, g) => this.pay(r, { win: [60, 80, 110, 140][settings.diff], lose: 30 }, g) }) } });
  }

  // ------------------------------------------------------------ Squad
  squad(keep) {
    const T = Q.team(), L = S.line.map(Q.card), all = Q.owned(), P = [[18, 74], [50, 82], [82, 74], [14, 42], [38, 27], [64, 27], [86, 42]];
    this.frame('squad', `<div class="body"><div class="field">${P.map(([x, y], k) => `<button data-a="slot:${k}" style="left:${x}%;top:${y}%;--t:${Q.TIERS[L[k].tier][2]};--ti:${Q.TIERS[L[k].tier][3]}">${jersey(L[k].t, L[k].p.n)}<em>${L[k].o}</em><b>${esc(L[k].p.l)}</b></button>`).join('')}</div><div class="sqh"><label><span>Squad name</span><input id="sqn" type="text" maxlength="16" value="${esc(S.name)}" data-a="nm" autocomplete="off"></label><strong><span>Overall</span>${teamOvr(T).all}</strong></div><div class="rowb"><button data-a="best"><b>Best line</b><span>Top rated at each spot</span></button><button data-a="kit"><i class="kit" style="--c:${T.colors[0]};--d:${T.colors[1]}"></i><b>Kit</b><span>Tap to change</span></button></div><h2>Collection</h2><p class="nt">${all.length} of 660 players. Repeat cards add a point to every rating, up to +${Q.MAXLV}.</p><div class="pcs">${all.map((c) => cardEl(c, 'see:' + c.p.i, S.line.includes(c.p.i) ? '<u>Starting</u>' : '')).join('')}</div></div>`, { keep, acts: {
      slot: (k) => this.swap(+k), best: () => { Q.autoLine(); this.squad(1); }, kit: () => { S.kit = (S.kit + 1) % Q.KITS.length; Q.save(); this.squad(1); }, nm: (b) => { S.name = b.value.replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 16) || 'My Squad'; Q.save(); this.squad(1); }, see: (i) => this.see(i) } });
  }
  swap(k) {
    const cur = S.line[k], c0 = Q.card(cur), opts = Q.owned(Q.SLOTS[k]).filter((c) => !S.line.includes(c.p.i)); this.ui.show(`${head(k < 3 ? 'Handler' : 'Cutter', `Replace ${esc(c0.p.f)} ${esc(c0.p.l)}, ${c0.o}`)}<div class="body">${opts.length ? `<div class="pcs">${opts.map((c) => cardEl(c, 'p:' + c.p.i, `<u class="${c.o >= c0.o ? 'up' : 'dn'}">${c.o >= c0.o ? '+' : ''}${c.o - c0.o}</u>`)).join('')}</div>` : `<p class="lead">You have no other ${k < 3 ? 'handlers' : 'cutters'} yet. Open packs to find some.</p><button class="go" data-a="pk">Go to packs</button>`}</div>`, { cls: 'mm', back: () => this.squad(), acts: { p: (i) => { S.line[k] = i; Q.save(); this.squad(); }, pk: () => this.packs() } });
  }
  see(i, back = () => this.squad()) {
    const c = Q.card(i); this.scene([{ team: c.t, player: c.p, x: 0, z: 0, face: .12 }], { hi: true, time: 'day', cam: this.hero(.6, 1.05) });
    this.ui.show(`${head(`${esc(c.p.f)} ${esc(c.p.l)}`, `${esc(full(c.t))}, #${esc(c.p.n)}`)}<div class="bs"><div class="see" style="--t:${Q.TIERS[c.tier][2]};--ti:${Q.TIERS[c.tier][3]}"><em>${c.o}</em><div><b>${Q.TIERS[c.tier][0]} ${c.p.r === 'H' ? 'handler' : 'cutter'}</b><span>${c.lv ? `Level +${c.lv}` : 'Base card'}</span></div></div><ul class="bars">${ATTR.map((k, j) => `<li><span>${ATTR_NAME[k]}</span><i><s style="width:${Math.max(4, (c.p.a[j] - 40) / 59 * 100)}%"></s></i><b>${c.p.a[j]}</b></li>`).join('')}</ul><p class="nt">Ratings are estimates from 2026 stats. Faces and builds are generated.</p></div>`, { cls: 'mm pre', back });
  }

  // ------------------------------------------------------------ Packs
  packs(keep) {
    const gift = S.day !== today(), cnt = (k) => S.free.filter((x) => x === k).length;
    this.frame('packs', `<div class="body">${gift ? '<button class="gift" data-a="gift" data-focus><b>Free daily pack</b><span>One Rookie pack, every day you stop by</span><strong>Open</strong></button>' : '<p class="nt gone">Daily pack opened. The next one is ready tomorrow.</p>'}<div class="pks">${Object.entries(Q.PACKS).map(([k, p]) => `<button class="pk ${k}" data-a="buy:${k}" ${!cnt(k) && S.coins < p.cost ? 'disabled' : ''}><i class="art"><s></s><b>27</b></i><span><b>${p.n}</b><small>${p.count} cards, one ${Q.TIERS[p.floor][0]} or better</small>${cnt(k) ? `<em>${cnt(k)} free to open</em>` : coin(p.cost)}</span></button>`).join('')}</div><details class="odds"><summary>Chances per card</summary><table><tr><th></th>${Q.TIERS.map((t) => `<th>${t[0]}</th>`).join('')}</tr>${Object.values(Q.PACKS).map((p) => `<tr><td>${p.n.split(' ')[0]}</td>${p.odds.map((v) => `<td>${v}%</td>`).join('')}</tr>`).join('')}</table></details><p class="nt">Coins come only from playing. Nothing here costs money.</p></div>`, { keep, acts: {
      gift: () => { S.day = today(); this.open('rookie', 0); }, buy: (k) => { if (cnt(k)) { S.free.splice(S.free.indexOf(k), 1); this.open(k, 0); } else if (S.coins >= Q.PACKS[k].cost) this.open(k, Q.PACKS[k].cost); } } });
  }
  open(k, cost) { S.coins -= cost; const got = Q.openPack(k); this.reveal(got, Q.PACKS[k].n, () => this.packs()); }
  reveal(got, title, done) {
    const best = got[got.length - 1], c0 = Q.card(best.i), left = new Set(got.map((_, i) => i)); this.scene([{ team: c0.t, player: c0.p, x: 0, z: 0, face: .12 }], { hi: true, time: 'night', cam: this.hero(.1, 1.2) });
    const flip = (i) => { const b = this.ui.el.querySelector(`[data-n="${i}"]`); if (!left.delete(+i) || !b) return; b.classList.add('up'); const t = Q.card(got[i].i).tier; buzz(t >= 3 ? [30, 40, 90] : 14); audio.play(t >= 3 ? 'up' : 'ok'); if (!left.size) { const g = this.ui.el.querySelector('.go'); g.textContent = 'Continue'; g.dataset.a = 'done'; } };
    this.ui.show(`<div class="rv"><h1>${esc(title)}</h1><p>Tap a card to turn it over</p><div class="rvs n${got.length}">${got.map((g, i) => { const c = Q.card(g.i); return `<div class="fc" data-n="${i}" data-a="flip:${i}"><div class="fb"><b>27</b></div><div class="ff">${cardEl(c, '', g.coins ? `<u>+${g.coins} coins</u>` : g.isNew ? '<u class="up">New</u>' : `<u class="up">Level +${g.lv}</u>`)}</div></div>`; }).join('')}</div><button class="go" data-a="all" data-focus>Turn all over</button></div>`, { cls: 'mm t-rev', acts: { flip, all: () => [...left].forEach((i, k) => setTimeout(() => flip(i), k * 140)), done } });
  }

  // ------------------------------------------------------------ More
  more(keep) {
    const s = settings, tog = (k, n, d) => `<button class="tog" role="switch" aria-checked="${!!s[k]}" data-a="tg:${k}"><span><b>${n}</b><small>${d}</small></span><i></i></button>`, vol = (k, n) => `<label class="rng"><span>${n}</span><input id="v-${k}" type="range" min="0" max="1" step=".05" value="${s[k]}" data-a="vol:${k}"></label>`;
    this.frame('more', `<div class="body"><details class="htp" ${keep ? '' : 'open'}><summary>How to play</summary>${howTo()}<button class="alt" data-a="tut">Replay the tutorial</button></details><h2>Feel</h2>${tog('haptic', 'Vibration', 'On phones that support it')}${tog('left', 'Left-handed layout', 'Moves the action button to the left')}${tog('aimslow', 'Slow time while aiming', 'Solo matches only. Off is harder.')}${tog('hints', 'Tips during matches', 'Short reminders at the bottom')}${tog('replays', 'Goal replays', 'Tap to skip one')}${step('Graphics', ['Battery saver', 'Balanced', 'Sharp'][s.gfx], 'gfx')}${step('Career quarters', `${s.quarter / 60} min`, 'qt')}<h2>Sound</h2>${vol('sfx', 'Effects')}${vol('crowd', 'Crowd')}${vol('music', 'Music')}<h2>League</h2><button class="wide" data-a="ros"><b>Rosters</b><span>22 teams, every player can be edited</span></button>${document.fullscreenEnabled ? '<button class="wide" data-a="fs"><b>Full screen</b><span>Hide the browser bars</span></button>' : ''}<button class="lnk dngr" data-a="wipe">${this.sure ? 'Tap again to erase your squad, coins and tour' : 'Reset my progress'}</button><p class="nt">Named for Tobias Brooks. Not affiliated with the UFA. Ratings are estimates and player looks are generated.</p></div>`, { keep, acts: {
      tut: () => this.tutorial(), tg: (k) => { s[k] = !s[k]; s.save(); this.app.prefs(); if (k === 'haptic') buzz(30); this.more(1); }, gfx: (d) => { s.gfx = (s.gfx + +d + 3) % 3; s.save(); this.st.rs = 1; this.st.quality(s.gfx); this.more(1); }, qt: (d) => { s.quarter = cyc([60, 120, 180], s.quarter, d); s.save(); this.more(1); }, vol: (k, b) => { s[k] = +b.value; s.save(); this.app.prefs(); }, ros: () => this.rosters(), fs: () => { const D = document; if (D.fullscreenElement) D.exitFullscreen(); else D.documentElement.requestFullscreen?.().catch(() => 0); }, wipe: () => { if (!this.sure) { this.sure = true; setTimeout(() => { this.sure = false; }, 5000); return this.more(1); } this.sure = false; Q.wipe(); store.del('career'); this.start(); } } });
  }
}
