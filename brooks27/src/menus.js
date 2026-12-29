// Home, quick play, practice, rosters, settings, help. Career-style modes live in modes/.
import { step, head, esc } from './ui.js';
import { settings, store } from './store.js';
import { Game, controlsTable } from './game.js';
import { audio } from './audio.js';
import { league, inkOn, full, teamOvr, ovr, editPlayer, clone } from './league.js';
import { ATTR, ATTR_NAME, defaultLines } from './ratings.js';
import { lookOf, leftyOf, htFt, HAIRS, HAIRCOLS, SKINS, SHOES, EYES } from './look.js';
import { DIFF } from './sim.js';
import { teamKit, lum } from './kit.js';
import { Career } from './modes/career.js';
import { Franchise } from './modes/franchise.js';
import { Draft } from './modes/draft.js';
import { Online } from './modes/online.js';
import { practice, DRILLS } from './modes/practice.js';
const cyc = (a, v, d) => a[(a.indexOf(v) + +d + a.length) % a.length];
export const TIMES = { day: 'Afternoon', dusk: 'Golden hour', night: 'Under the lights' }, WX = { clear: 'Clear', windy: 'Windy', rain: 'Rain' }, QTR = [60, 120, 180, 240, 360, 720], qn = (s) => (s < 60 ? s + ' sec' : s / 60 + ' min');
export const badge = (t, big) => `<i class="bdg${big ? ' big' : ''}" style="--c:${t.colors[0]};--d:${t.colors[1]};--i:${inkOn(t.colors[0])}">${esc(t.ab)}</i>`;

export class Menus {
  constructor(app) { this.app = app; this.t = 0; this.cam = null; this.career = new Career(this); this.fran = new Franchise(this); this.draft = new Draft(this); this.online = new Online(this); this.qp = { h: 'flyers', a: 'empire', side: 0, time: 'day', wx: 'clear', ...(store.get('qp') || {}) }; }
  get ui() { return this.app.ui; } get st() { return this.app.stage; }

  // ------------------------------------------------------------ live backdrop
  tick(dt) {
    this.t += dt; const f = this.fr; if (!f) return; const S = this.st; f.t += dt; const h = f.ps[0]; if (h && f.holder === 0) { const c = this.t % 7; h.act = c < .34 ? 'fake' : c > 3 && c < 3.34 ? 'fake' : null; h.at = c < 1 ? c : c - 3; h.ad = .34; h.hand = c < 1 ? 'fh' : 'bh'; } if (this.jog) f.ps.forEach((p, i) => { const s = 3 + (i % 3) * 1.2; p.vz = s * p.jd; p.face = p.jd > 0 ? 0 : Math.PI; p.z += p.vz * dt; if (Math.abs(p.z) > 14) p.z = -Math.sign(p.jd) * 14; });
    S.draw(f, dt, { cine: this.cam, close: true, eyes: true, noDisc: f.holder < 0 });
  }
  scene(list, o = {}) { // list: [{team, player, x, z, face}]
    const S = this.st; const T = [list[0].team, list.find((l) => l.team !== list[0].team)?.team || list[0].team]; const key = (o.home || T[0]).id + (o.time || 'day') + (o.wx || 'clear'); if (this.vk !== key || !S.stad) { S.venue({ team: o.home || T[0], time: o.time || 'day', weather: o.wx || 'clear' }); this.vk = key; } S.hiMen = o.hi; const pk = JSON.stringify(list.map((l) => [l.team.id, l.player.i, l.player.look, l.player.n, l.player.l, l.player.left])); if (this.pk !== pk || o.hi !== this.hk) { S.teams(T, [teamKit(T[0], true), teamKit(T[1], T[1] !== T[0] ? false : true)]); this.pk = pk; this.hk = o.hi; } for (const l of list) S.roster[l.team === T[0] ? 0 : 1][l.player.i] = l.player;
    const BX = 13, BZ = -7; list = list.map((l) => ({ ...l, x: BX - l.z, z: BZ + l.x, face: Math.atan2(-Math.cos(l.face), Math.sin(l.face)) })); const uc = o.cam; o.cam = uc && ((P, L, S) => { uc(P, L, S); const f = (v) => v.set(BX - v.z, v.y, BZ + v.x); f(P); f(L); }); this.jog = o.jog; this.fr = { phase: 'live', t: 0, score: [0, 0], q: 1, clock: 0, stall: 0, flow: [0, 0], off: 0, dir: [1, -1], ps: list.map((l) => ({ team: l.team === T[0] ? 0 : 1, id: l.player.i, x: l.x, z: l.z, y: 0, vx: 0, vz: 0, face: l.face, act: null, at: 0, ad: 1, e: 1, slot: -1, jd: l.jd || 1 })), disc: { x: 0, y: 1, z: 0, az: 0, np: 0, bk: 0, spin: 1, mode: 'held' }, holder: o.hold === false ? -1 : 0, marker: -1, ctrl: [-1, -1], to: -1, pick: -1, thr: -1, scorer: -1 }; if (o.hold === false) this.fr.disc.mode = 'ground'; this.cam = o.cam; S.cut = true;
  }
  resetScene() { this.pk = this.vk = null; S_clear(this.st); }
  heroCam(k = 1) { return (P, L, S) => { const w = S.cam.aspect; const t = this.t; const sh = w > 1.2 ? (innerWidth < 900 ? 1.75 : .95) : 0; const a = Math.sin(t * .16) * .16; P.set(Math.sin(a) * 4.6 * k, 1.62 + Math.sin(t * .23) * .07, 4.6 * k * Math.cos(a)); L.set(-sh * k, w > 1.2 ? 1.18 : -.12, 0); S.cfov = w > 1.2 ? 33 : 44; }; }
  brooks() { const T = this.app.lg?.teams.find((t) => t.id === 'flyers'); const p = T.players.find((x) => x.l === 'Brooks') || T.players[0]; return [T, p]; }

  // ------------------------------------------------------------ home
  home() {
    this.app.lg = league(); const [T, p] = this.brooks(); this.scene([{ team: T, player: p, x: 0, z: 0, face: .1 }], { hi: true, time: 'day', cam: this.heroCam() }); this.app.music(true); const cs = store.get('career'), fr = store.get('fran'), dr = store.get('draft');
    const it = [['quick', 'Quick play', 'Any two UFA teams, right now'], ['career', 'Road to Glory', cs ? `${cs.me.f} ${cs.me.l}, ${ovr(cs.me)} overall` : 'High school to the UFA'], ['fran', 'Franchise', fr ? `${fr.season} ${this.app.lg.teams.find((t) => t.id === fr.me)?.name || ''}` : 'Run a club for years'], ['online', 'Online', 'Play a friend or find a match'], ['draft', 'Dream line', dr?.run ? `Run alive, ${dr.run.w} wins` : 'Draft seven, survive the gauntlet'], ['prac', 'Practice', 'Free throws and challenges'], ['ros', 'Rosters', '22 teams, every player editable'], ['set', 'Settings', 'Controls, camera, sound']];
    this.ui.show(`<div class="home"><h1><span>Brooks</span><b>27</b></h1><nav>${it.map(([a, n, d], i) => `<button data-a="${a}" ${i ? '' : 'data-focus'}><b>${n}</b><span>${esc(d)}</span></button>`).join('')}</nav></div><p class="cover">Tobias Brooks, Carolina Flyers</p>`, { cls: 'hm', acts: { quick: () => this.quick(), career: () => this.career.open(), fran: () => this.fran.open(), online: () => this.online.open(), draft: () => this.draft.open(), prac: () => this.prac(), ros: () => this.rosters(), set: () => this.settings() } });
  }

  // ------------------------------------------------------------ quick play
  star(t) { return [...t.players].sort((a, b) => ovr(b) - ovr(a))[0]; }
  quick(keep) {
    const L = this.app.lg.teams, q = this.qp, H = L.find((t) => t.id === q.h) || L[0], A = L.find((t) => t.id === q.a) || L[1]; const ids = L.map((t) => t.id); store.set('qp', q);
    if (!keep || keep === 'scene') this.scene([{ team: H, player: this.star(H), x: -1.0, z: 0, face: .35 }, { team: A, player: A === H ? this.star2(A) : this.star(A), x: 1.0, z: 0, face: -.35 }], { time: q.time, wx: q.wx, hold: false, cam: (P, l, S) => { const t = this.t; P.set(Math.sin(t * .2) * .5, 1.5, S.cam.aspect > 1.2 ? 7.2 : 8.6); l.set(0, S.cam.aspect > 1.2 ? .82 : .1, 0); S.cfov = 34; } });
    const side = (t, k, n) => { const o = teamOvr(t); return `<section class="ts" style="--c:${t.colors[0]};--i:${inkOn(t.colors[0])};--d:${t.colors[1]}"><p>${n}</p><div class="pick" data-step="1"><button data-a="tm:${k}:-1" data-d="-1" aria-label="Previous team">&#8249;</button><h2><small>${esc(t.city)}</small>${esc(t.name)}</h2><button data-a="tm:${k}:1" data-d="1" aria-label="Next team">&#8250;</button></div><dl><div><dt>Overall</dt><dd>${o.all}</dd></div><div><dt>Offense</dt><dd>${o.o}</dd></div><div><dt>Defense</dt><dd>${o.d}</dd></div><div><dt>2026</dt><dd>${t.w}-${t.l}</dd></div></dl></section>`; };
    this.ui.show(`${head('Quick play')}<div class="vs">${side(H, 'h', q.side === 0 ? 'Home, you' : 'Home')}${side(A, 'a', q.side === 1 ? 'Away, you' : 'Away')}</div><div class="qopt">${step('You control', ['Home', 'Away', 'Watch CPU vs CPU'][q.side], 'side')}${step('Difficulty', DIFF[settings.diff].name, 'diff')}${step('Quarters', qn(settings.quarter), 'qt')}${step('Time', TIMES[q.time], 'time')}${step('Weather', WX[q.wx], 'wx')}<button class="go" data-a="go" data-focus>Play</button></div>`, { cls: 'qp', keep: !!keep, back: () => this.home(), acts: {
      tm: (k, d) => { let n = cyc(ids, q[k], d); if (n === q[k === 'h' ? 'a' : 'h']) n = cyc(ids, n, d); q[k] = n; this.quick('scene'); }, side: (d) => { q.side = (q.side + +d + 3) % 3; this.quick(1); }, diff: (d) => { settings.diff = (settings.diff + +d + 4) % 4; settings.save(); this.quick(1); }, qt: (d) => { settings.quarter = cyc(QTR, settings.quarter, d); settings.save(); this.quick(1); }, time: (d) => { q.time = cyc(Object.keys(TIMES), q.time, d); this.quick('scene'); }, wx: (d) => { q.wx = cyc(Object.keys(WX), q.wx, d); this.quick('scene'); }, go: () => this.match({ teams: [H, A], me: q.side === 2 ? null : q.side, time: q.time, weather: q.wx, title: 'Exhibition', onEnd: () => this.quick(), onQuit: () => this.quick() }) } });
  }
  star2(t) { return [...t.players].sort((a, b) => ovr(b) - ovr(a))[1]; }
  match(o) { S_clear(this.st); this.pk = this.vk = null; this.fr = null; const wrap = (f) => (r) => { this.pk = this.vk = null; (f || (() => this.home()))(r); }; const G = new (this.Game || Game)(this.st, this.ui, { quarter: settings.quarter, diff: settings.diff, ...o, onEnd: wrap(o.onEnd), onQuit: wrap(o.onQuit) }); this.app.play(G); return G; }

  // ------------------------------------------------------------ practice
  prac() {
    const L = this.app.lg.teams, q = this.qp, T = L.find((t) => t.id === q.h) || L[0], A = L.find((t) => t.id === q.a) || L[1]; const best = store.get('drills') || {}; const run = (k) => this.match({ teams: [T, A], me: 0, quarter: 9500, diff: settings.diff, time: 'dusk', weather: 'clear', title: DRILLS[k].n, practice: practice(k, (v) => { const b = store.get('drills') || {}; if (v > (b[k] || 0)) { b[k] = v; store.set('drills', b); } }), quitT: 'Leave practice', onQuit: () => this.prac(), onEnd: () => this.prac() });
    this.scene([{ team: T, player: this.star(T), x: 0, z: 0, face: .2 }], { time: 'dusk', cam: this.heroCam(1.15) });
    this.ui.show(`${head('Practice', `With the ${esc(full(T))}`)}<div class="side"><div class="list">${Object.entries(DRILLS).map(([k, d]) => `<button data-a="run:${k}"><b>${d.n}</b><span>${d.d}</span>${best[k] ? `<em>Best ${best[k]}</em>` : ''}</button>`).join('')}</div></div>`, { cls: 'sd', back: () => this.home(), acts: { run } });
  }

  // ------------------------------------------------------------ rosters + editor
  rosters(id = 'flyers', keep) {
    const L = this.app.lg.teams, t = L.find((x) => x.id === id), ids = L.map((x) => x.id), o = teamOvr(t); const ps = [...t.players].sort((a, b) => ovr(b) - ovr(a));
    this.scene([{ team: t, player: ps[0], x: 0, z: 0, face: .2 }], { cam: this.heroCam(1.2) });
    this.ui.show(`${head('Rosters')}<div class="side wide"><div class="pick tp" data-step="1" style="--c:${t.colors[0]};--i:${inkOn(t.colors[0])}"><button data-a="tm:-1" data-d="-1" aria-label="Previous team">&#8249;</button><h2><small>${esc(t.city)}, ${t.div}</small>${esc(t.name)} <em>${o.all}</em></h2><button data-a="tm:1" data-d="1" aria-label="Next team">&#8250;</button></div><div class="body">${rosterTable(ps, 'p', ['spd', 'bh', 'fh', 'cat', 'dfn'])}</div></div>`, { cls: 'sd', keep, back: () => this.home(), acts: { tm: (d) => this.rosters(cyc(ids, id, d), 1), p: (pid) => this.player(t, pid) } });
  }
  player(t, pid, keep) {
    const p = [...t.players, ...t.reserves].find((x) => x.i === pid); const k = lookOf(p), l = { ...k }; const save = (patch) => { editPlayer(pid, patch); Object.assign(p, patch); this.player(t, pid, 1); }; const lk = (key, arr) => (d) => { l[key] = cyc(arr, l[key], d); save({ look: l }); };
    this.scene([{ team: t, player: p, x: 0, z: 0, face: .12 }], { hi: true, cam: this.heroCam(.92) }); const st = p.st;
    this.ui.show(`${head(`${esc(p.f)} ${esc(p.l)}`, `${esc(full(t))}, #${esc(p.n)}, ${p.r === 'H' ? 'handler' : 'cutter'}, ${ovr(p)} overall`)}<div class="side wide"><div class="body">${st ? `<p class="stl">2026: ${st[0]} goals, ${st[1]} assists, ${st[3]} blocks, ${st[5]}/${st[6]} throwing, ${(st[7] + st[8]).toLocaleString()} total yards</p>` : ''}<h3>Look</h3><p class="nt">Faces and builds are generated, not real likenesses. Change anything you like.</p><div class="ed">${step('Skin', SKINS.indexOf(k.skin) + 1, 'skin')}${step('Hair', HAIRS.indexOf(k.hair) + 1, 'hair')}${step('Hair color', k.hcol, 'hcol')}${step('Build', k.v + 1, 'v')}${step('Height', htFt(k.ht), 'ht')}${step('Shoes', `<i class="sw" style="background:${k.shoe}"></i>`, 'shoe')}${step('Throws', leftyOf(p) ? 'Left' : 'Right', 'hand')}${step('Role', p.r === 'H' ? 'Handler' : 'Cutter', 'role')}</div><h3>Ratings</h3><div class="ed">${ATTR.map((a, i) => step(ATTR_NAME[a], p.a[i], 'at:' + i)).join('')}</div><button class="lnk" data-a="reset">Reset to default</button></div></div>`, { cls: 'sd', keep, back: () => this.rosters(t.id), acts: { skin: lk('skin', SKINS), hair: lk('hair', HAIRS), hcol: lk('hcol', HAIRCOLS), v: lk('v', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), shoe: lk('shoe', SHOES), ht: (d) => { l.ht = Math.min(2.1, Math.max(1.6, +(l.ht + d * .0254).toFixed(3))); save({ look: l }); }, hand: () => save({ left: !leftyOf(p) }), role: () => save({ r: p.r === 'H' ? 'C' : 'H' }), at: (i, d) => { const a = [...p.a]; a[i] = Math.min(99, Math.max(30, a[i] + +d)); save({ a }); }, reset: () => { editPlayer(pid, null); this.app.lg = league(); this.player(this.app.lg.teams.find((x) => x.id === t.id), pid, 1); } } });
  }

  // ------------------------------------------------------------ settings
  settings(keep) {
    const s = settings, on = (v) => (v ? 'On' : 'Off'); const vol = (k, n) => `<label class="rng"><span>${n}</span><input id="v-${k}" type="range" min="0" max="1" step=".05" value="${s[k]}" data-a="vol:${k}"></label>`; const tg = (k, n) => step(n, on(s[k]), 'tg:' + k); if (!keep) { const [T, p] = this.brooks(); this.scene([{ team: T, player: p, x: 0, z: 0, face: .1 }], { hi: true, cam: this.heroCam() }); }
    this.ui.show(`${head('Settings')}<div class="side wide"><div class="body"><div class="ed">${step('Difficulty', DIFF[s.diff].name, 'diff')}${step('Quarter length', qn(s.quarter), 'qt')}${step('Camera', { field: 'Behind the disc', sky: 'High', broadcast: 'Sideline' }[s.cam], 'cam')}${step('Graphics', ['Low', 'Medium', 'High'][s.gfx], 'gfx')}${tg('hints', 'Control hints')}${tg('replays', 'Goal replays')}${tg('slowmo', 'Slow motion on big plays')}${tg('autosprint', 'Always sprint')}${tg('voice', 'Spoken commentary')}</div><div class="ed">${vol('sfx', 'Effects')}${vol('crowd', 'Crowd')}${vol('music', 'Menu music')}</div><h3>Controls</h3>${controlsTable()}<h3>Credits</h3><p class="nt">Rosters, schedule and stats: 2026 UFA season, from the league's public stats service. Ratings are estimates made from those stats. Bodies: MakeHuman. Movement: Quaternius Universal Animation Library. Both public domain (CC0). 3D engine: three.js (MIT). A fan-made game, not affiliated with the UFA, its teams or its players.</p></div></div>`, { cls: 'sd', keep, back: () => this.home(), acts: { diff: (d) => { s.diff = (s.diff + +d + 4) % 4; s.save(); this.settings(1); }, qt: (d) => { s.quarter = cyc(QTR, s.quarter, d); s.save(); this.settings(1); }, cam: (d) => { s.cam = cyc(['field', 'sky', 'broadcast'], s.cam, d); s.save(); this.settings(1); }, gfx: (d) => { s.gfx = (s.gfx + +d + 3) % 3; s.save(); this.st.rs = 1; this.st.quality(s.gfx); this.settings(1); }, tg: (k) => { s[k] = !s[k]; s.save(); audio.set.voice = s.voice; this.settings(1); }, vol: (k, b) => { s[k] = +b.value; audio.set[k] = s[k]; s.save(); audio.vol(); } } });
  }
}
function S_clear(S) { S.clear(); }
export function rosterTable(ps, act, cols, extra) {
  return `<table class="ros"><thead><tr><th>#</th><th>Player</th><th></th><th>Ovr</th>${cols.map((c) => `<th class="c">${ATTR_NAME[c].split(' ')[0]}</th>`).join('')}${extra ? `<th>${extra[0]}</th>` : ''}</tr></thead><tbody>${ps.map((p) => `<tr><td>${esc(p.n)}</td><td><button data-a="${act}:${esc(p.i)}">${esc(p.f)} ${esc(p.l)}</button></td><td>${p.r}</td><td><b>${ovr(p)}</b></td>${cols.map((c) => `<td class="c">${p.a[ATTR.indexOf(c)]}</td>`).join('')}${extra ? `<td>${extra[1](p)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}
