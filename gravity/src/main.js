// Gravity League: boot, the frame loop, and every mode that is not the career or online.
import { Gfx } from './gfx.js';
import { MatchScreen } from './matchscreen.js';
import { TEAMS, LEAGUE_IDS, GAUNTLET, ABILITIES } from './teams.js';
import { STADIUMS } from './stadiums.js';
import { OFF_PLAYS } from './ai.js';
import { initInput, initTouch, readPlayer, endFrame, releasePointer, onUnlock, padCount, lastDevice, press } from './input.js';
import { audio } from './audio.js';
import { UI, sheet, btn, seg, helmet, teamCard, abil, esc, icon } from './ui.js';
import { loadCareer, dropCareer, loadOpts, saveOpts, records, LEAGUE } from './career.js';
import { createCareer, enterCity, interact } from './road.js';
import { onlinePage, netLost } from './online.js';

const $ = (s) => document.querySelector(s);
export const FULL = ['neon', 'marble', 'overdrive', 'zero', 'frost', 'collapse', 'blackout', 'core', 'zenith'], STREET = ['lot', 'cistern', 'well', 'vault'];
export const TEAM_IDS = ['slabs', 'rats', ...LEAGUE_IDS];
export const thumb = (id) => `<span class="th" style="--c:${STADIUMS[id].col};background-image:url(thumbs/${id}.jpg)"></span>`;
const DIFFS = [[0.25, 'Rookie'], [0.5, 'Pro'], [0.75, 'All-star'], [1, 'Legend']];

class App {
  constructor() {
    this.opts = loadOpts(); this.gfx = new Gfx($('#stage')); this.hud = $('#hud'); this.ui = new UI($('#ui')); this.screen = null; this.paused = false; this.last = 0; this.applyOpts();
    initInput($('#stage')); initTouch($('#touch')); onUnlock(() => { if (this.playing && !this.busy()) press('Escape'); });
    const wake = () => audio.start(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true);
    const act = this.ui.act.bind(this.ui); this.ui.act = (a, el) => { act(a, el); endFrame(); };
    addEventListener('resize', () => { if (this.paused) this.screen?.render(0); });
    addEventListener('visibilitychange', () => { if (document.hidden && this.playing && !this.busy() && !this.screen.cfg?.net) this.pause(this.screen); });
    $('#pausebtn').addEventListener('click', () => { if (!this.busy()) press('Escape'); });
    requestAnimationFrame((t) => this.loop(t));
  }
  applyOpts() { audio.vol.sfx = this.opts.sfx; audio.vol.music = this.opts.music; audio.apply(); saveOpts(this.opts); }
  busy() { return this.ui.open; }
  get playing() { return !!this.screen && !this.screen.cfg?.attract && !this.screen.room && (this.screen instanceof MatchScreen || !!this.screen.startRace); }
  panelRect() { return this.ui.root.querySelector('.sheet')?.getBoundingClientRect(); }

  loop(t) {
    requestAnimationFrame((q) => this.loop(q)); const dt = Math.min(0.05, Math.max(0.001, (t - this.last) / 1000)); this.last = t; this.step(dt);
  }
  step(dt) {
    if (this.ui.open) { const c = readPlayer('all'); this.ui.input(c, dt); if (!this.screen?.cfg?.net) endFrame(); }
    if (this.screen && !this.paused) this.screen.frame(dt);
    endFrame(); this.idle?.(dt);
    const play = this.playing && !this.busy() ? (this.screen instanceof MatchScreen ? 'match' : 'city') : '', key = play + lastDevice.kind; if (key !== this.dk) { this.dk = key; document.body.dataset.play = play; document.body.dataset.dev = lastDevice.kind; $('#stage').dataset.lock = play && lastDevice.kind !== 'touch' ? '1' : '0'; }
  }
  /** Swap the 3D screen. `keep` leaves the old one alive so it can be returned to. */
  show(make, keep) { const old = this.screen; this.screen = null; this.paused = false; if (old && !keep) old.destroy?.(); if (keep) this.hud.innerHTML = ''; this.hud.className = ''; this.screen = make(); return old; }

  /* ---------------------------------------------------------- playing */
  play(cfg, done) {
    this.ui.clear(); const st = STADIUMS[cfg.stadium]; this.lastCfg = [cfg, done]; this.show(() => new MatchScreen(this, { ...cfg, onEnd: (m) => done(m) })); audio.music(st.secret || cfg.stadium === 'blackout' || cfg.stadium === 'collapse' ? 'dark' : 'match');
  }
  again() { const [c, d] = this.lastCfg; this.play({ ...c, seed: undefined }, d); }

  pause(scr) {
    if (this.ui.open) return; const net = scr.cfg?.net, match = scr instanceof MatchScreen; releasePointer(); this.paused = !net; audio.play('back'); const quit = () => { this.paused = false; (scr.cfg?.quit || (() => this.title()))(); };
    this.ui.go({ cls: 'dim', back: () => { this.ui.clear(); this.paused = false; }, html: () => `<section class="pausebox"><h2>${net ? 'Still live' : 'Paused'}</h2>${btn('back', 'Resume', 'pri')}${match && !net && !scr.cfg.career ? btn('again', 'Restart') : ''}${btn('how', 'How to play')}${btn('opts', 'Options')}${btn('quit', scr.cfg?.quitLabel || (match ? 'Quit match' : 'Save and quit'))}</section>`, acts: { again: () => { this.paused = false; this.again(); }, how: () => this.ui.go(howPage()), opts: () => this.ui.go(optsPage(this)), quit } });
  }
  interact(city, poi) { interact(this, city, poi); }
  netLost(why) { netLost(this, why); }

  /* ------------------------------------------------------------ title */
  attract() { const r = (a) => a[Math.random() * a.length | 0], id = r(['marble', 'zenith', 'neon', 'zero']), T1 = r(TEAM_IDS), T2 = r(TEAM_IDS.filter((q) => q !== T1)); this.show(() => new MatchScreen(this, { stadium: id, teams: [TEAMS[T1], TEAMS[T2]], mode: 'downs', attract: true, diff: 0.7, qLen: 300, camR: innerWidth < 700 ? 15 : 10, camShift: innerWidth < 700 ? 0 : 3.4 })); }
  title() {
    releasePointer(); this.session?.close(); this.session = null; if (!this.screen?.cfg?.attract) this.attract(); audio.music('menu'); const c = loadCareer(), g = records.get();
    const items = [
      ['road', 'Road to Glory', c ? `${c.team}, ${c.league >= 9 ? 'champions' : `league game ${c.league + 1} of 9`}` : 'Start with nothing. Finish in outer space'], ['moment', 'The last three seconds', 'Down 24 to 20, one throw left'], ['quick', 'Quick play', '5 on 5, any stadium, one or two players'], ['street', 'Streetball', '3 on 3, no downs, first to five'],
      ['lts', 'Last Team Standing', 'Eight teams, shrinking field'], ['gauntlet', 'The Gauntlet', g.gBest ? `Best run: ${g.gBest} of 10` : 'Ten teams, each better than the last'], ['online', 'Online League', 'Play your friends'],
    ];
    this.ui.only({ cls: 'titlep', back: false, focus: '.pri', html: () => `<section class="title"><svg class="mark" viewBox="0 0 640 300" role="img" aria-label="Gravity League"><defs><path id="arcA" d="M56 194A520 520 0 0 1 584 194"/><path id="arcB" d="M130 294A395 395 0 0 1 510 294"/><clipPath id="hz"><path d="M0 0h640v300H0z"/></clipPath></defs><g clip-path="url(#hz)"><circle cx="320" cy="640" r="500" fill="#ff5d3a"/><path d="M20 240C120 160 210 142 320 140c40 0 90 4 130 18-50 26-120 8-170 22-90 26-170 24-260 60z" fill="#ff8a4a"/></g><text class="mk a"><textPath href="#arcA" startOffset="50%" text-anchor="middle" textLength="520">Gravity</textPath></text><text class="mk b"><textPath href="#arcB" startOffset="50%" text-anchor="middle" textLength="360">League</textPath></text></svg><p>Football, but the stadium is trying to kill you.</p><nav>${items.map(([k, n, s], i) => btn(k, `<b>${n}</b><span>${esc(s)}</span>`, i === 0 ? 'pri' : '')).join('')}</nav><div class="low">${btn('how', 'How to play')}${btn('opts', 'Options')}</div></section>`,
      acts: { road: () => (c ? this.ui.go(roadPage(this, c)) : createCareer(this)), moment: () => this.moment(), quick: () => this.ui.go(setupPage(this, 'downs')), street: () => this.ui.go(setupPage(this, 'street')), lts: () => this.ui.go(ltsPage(this)), gauntlet: () => this.ui.go(gauntletPage(this)), online: () => this.ui.go(onlinePage(this)), how: () => this.ui.go(howPage()), opts: () => this.ui.go(optsPage(this)) } });
  }

  /* ------------------------------------------------------- the moment */
  moment() {
    this.play({ stadium: 'zenith', teams: [TEAMS.slabs, TEAMS.kings], mode: 'downs', humans: [{ team: 0 }], diff: [0.72, 1], intro: 7.6, noOT: true, title: 'Fourth quarter. Three seconds. Down four', moment: true, quitLabel: 'Quit',
      scenario: (m) => { m.quarter = 4; m.score = [20, 24]; m.forcePlay = OFF_PLAYS[0]; m.newDrive(0, 62, 0, true); m.play = OFF_PLAYS[0]; m.clock = 3; m.phase = 'intro'; m.phaseT = 0; } },
    (m) => {
      const won = m.score[0] > m.score[1], r = records.get(); r.mTry = (r.mTry || 0) + 1; if (won) r.mWin = (r.mWin || 0) + 1; records.set(r); const air = m.stats[0].air;
      this.ui.only({ cls: 'dim', back: () => this.title(), html: () => `<section class="result ${won ? 'w' : 'l'}"><h2>${won ? '26 to 24' : 'So close'}</h2><p>${won ? `${esc(m.scorer?.data.name || 'Slab City')} scores with no time left${air ? ', off a catch nobody on the ground could have made' : ''}. Nobody who was there will shut up about it.` : `The clock ran out on this one. The Kings have won ten straight for a reason. ${r.mTry > 2 ? 'Try the receiver on the ring overhead: he is almost always loose.' : 'You get the ball back right now if you want it.'}`}</p><div class="row">${btn('again', won ? 'Do it again' : 'Run it back', 'pri')}${btn('back', 'Main menu')}</div><small>${r.mWin || 0} made of ${r.mTry} tries</small></section>`, acts: { again: () => this.again() } });
    });
  }

  results(m, o = {}) {
    releasePointer(); const lts = m.mode === 'lts', t = m.teams, s = m.stats, w = lts ? m.place[0] : m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1, me = o.me ?? 0, won = w === me, row = (n, a, b) => { const k = a + b ? a / (a + b) * 100 : 50; return `<div class="cmp"><b>${Math.round(a)}</b><span>${n}</span><b>${Math.round(b)}</b><i><em style="width:${k}%;background:${t[0].uni.a}"></em><em style="width:${100 - k}%;background:${t[1].uni.a}"></em></i></div>`; };
    const mid = lts ? `<ol class="places">${m.place.map((i, k) => `<li class="${i === me ? 'you' : ''}"><b>${k + 1}</b>${helmet(t[i].uni)}<span>${esc(t[i].name)}</span></li>`).join('')}</ol>` : `<div class="final">${helmet(t[0].uni)}<b>${m.score[0]}</b><b>${m.score[1]}</b>${helmet(t[1].uni, 1)}</div>` + (m.mode === 'downs' ? row('Yards', Math.max(0, s[0].yds), Math.max(0, s[1].yds)) : '') + (m.mode === 'downs' ? row('Passes caught', s[0].comp, s[1].comp) : '') + row('Caught in the air', s[0].air, s[1].air) + row('Tackles', s[0].tackles, s[1].tackles) + row('Interceptions', s[0].ints, s[1].ints);
    this.ui.only({ cls: 'dim', back: o.back || (() => this.title()), html: () => `<section class="result ${o.neutral ? '' : won ? 'w' : 'l'}"><h2>${o.head || (w < 0 ? 'Tied' : o.neutral ? `${esc(t[w].name)} win` : lts ? (won ? 'Last one standing' : `${ord(m.place.indexOf(me) + 1)} of 8`) : won ? 'You win' : 'You lose')}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}${mid}${o.extra || ''}<div class="row">${(o.buttons || [['again', 'Rematch'], ['back', 'Main menu']]).map(([a, l], i) => btn(a, l, i ? '' : 'pri')).join('')}</div></section>`, acts: { again: () => this.again(), ...(o.acts || {}) } });
  }
}
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

/* -------------------------------------------------------------- setups */
function roadPage(app, c) {
  let sure = false; return { cls: 'left', html: () => sheet('Road to Glory', `<div class="lead">${helmet({ a: '#ff7a2f', b: '#1fd0c4', v: '#6ff0ff', crest: 0 })}<div><b>${esc(c.team)}</b><span>${esc(c.hero.name)}, number ${c.hero.num}</span></div></div><div class="facts"><div><b>${c.wins}-${c.losses}</b><span>record</span></div><div><b>${c.fans.toLocaleString('en-US')}</b><span>fans</span></div><div><b>$${c.cash.toLocaleString('en-US')}</b><span>cash</span></div><div><b>${c.league}/${LEAGUE.length}</b><span>league wins</span></div></div>`, sure ? `<p>This erases ${esc(c.team)} for good.</p>${btn('wipe', 'Erase and start over', 'bad')}${btn('keep', 'Keep it', 'pri')}` : `${btn('go', 'Continue', 'pri')}${btn('fresh', 'New story')}`), acts: { go: () => enterCity(app, loadCareer()), fresh: () => { sure = true; app.ui.draw(true); }, keep: () => { sure = false; app.ui.draw(true); }, wipe: () => { dropCareer(); createCareer(app); } } };
}
export const cyc = (list, cur, d, not) => { let i = list.indexOf(cur); do i = (i + d + list.length) % list.length; while (list[i] === not); return list[i]; };
export const stadiumGrid = (list, cur, locked = () => false) => `<div class="stads">${list.map((id) => { const S = STADIUMS[id], l = locked(id); return `<button type="button" data-a="st:${id}" class="${id === cur ? 'on' : ''}" ${l ? 'disabled' : ''}>${thumb(id)}<b>${l ? 'Hidden' : S.name}</b><span>${l ? 'Find it in the city' : S.tag}</span></button>`; }).join('')}</div>`;
export const found = () => loadCareer()?.secrets || [];

function setupPage(app, mode) {
  const st = mode === 'street', k = st ? 'sb' : 'qp', o = app.opts[k] ||= st ? { s: 'lot', a: 'slabs', b: 'rats', d: 0.5, p: '1', n: 5 } : { s: 'marble', a: 'slabs', b: 'kings', d: 0.5, p: '1', q: 45 }, lock = (id) => STADIUMS[id].secret && !found().includes(id); if (lock(o.s)) o.s = 'lot';
  const go = () => {
    saveOpts(app.opts); const two = padCount() > 1 ? ['pad0', 'pad1'] : ['keys', 'pad0'], humans = { 1: [{ team: 0 }], vs: [{ team: 0, src: two[0] }, { team: 1, src: two[1] }], co: [{ team: 0, src: two[0] }, { team: 0, src: two[1] }], cpu: [] }[o.p];
    app.play({ stadium: o.s, teams: [TEAMS[o.a], TEAMS[o.b]], mode, humans, diff: o.p === 'cpu' ? [o.d, o.d] : [0.7, o.d], qLen: o.q, target: o.n, clock: st ? 180 : 0, level: o.s === 'lot' ? 1 : undefined, camR: 13, firstOff: Math.random() < 0.5 ? 0 : 1 }, (m) => app.results(m, { neutral: o.p === 'vs' || o.p === 'cpu' }));
  };
  return { html: () => {
    const S = STADIUMS[o.s], np = padCount(), need = (o.p === 'vs' || o.p === 'co') && !np;
    return sheet(st ? 'Streetball' : 'Quick play', `${stadiumGrid(st ? [...STREET, ...FULL] : FULL, o.s, lock)}<p class="blurb"><b>${S.name}.</b> ${S.blurb}</p><div class="versus">${teamCard(TEAMS[o.a], 'ta', o.p === '1' || o.p === 'co' ? 'You' : 'Left side')}${teamCard(TEAMS[o.b], 'tb', o.p === 'vs' ? 'Player two' : 'Them', 1)}</div>${seg('Players', 'p', o.p, [['1', 'Just me'], ['vs', 'Versus'], ['co', 'Together'], ['cpu', 'Watch']], need ? 'Two players share a split screen. Connect a controller for player two; player one can use the keyboard.' : np ? (o.p === 'vs' || o.p === 'co' ? (np > 1 ? 'Each player uses a controller.' : 'Player one on the keyboard, player two on the controller.') : '') : '')}${seg('Difficulty', 'd', o.d, DIFFS)}${st ? seg('First to', 'n', o.n, [[3, '3'], [5, '5'], [7, '7']]) : seg('Quarters', 'q', o.q, [[30, '30 seconds'], [45, '45 seconds'], [75, '75 seconds']])}`, btn('go', 'Kick off', 'pri big', need ? 'disabled' : '')); },
    focus: '.stads .on', live: () => { const n = padCount(); if (n !== app.pn) { app.pn = n; app.ui.draw(); } }, acts: { st: (v) => { o.s = v; app.ui.draw(); }, ta: (d) => { o.a = cyc(TEAM_IDS, o.a, +d, o.b); app.ui.draw(); }, tb: (d) => { o.b = cyc(TEAM_IDS, o.b, +d, o.a); app.ui.draw(); }, p: (v) => { o.p = v; app.ui.draw(); }, d: (v) => { o.d = +v; app.ui.draw(); }, q: (v) => { o.q = +v; app.ui.draw(); }, n: (v) => { o.n = +v; app.ui.draw(); }, go } };
}
export const eight = (first) => [first, ...TEAM_IDS.filter((t) => t !== first).sort(() => Math.random() - 0.5).slice(0, 7)];
function ltsPage(app) {
  const o = app.opts.lt ||= { a: 'slabs', d: 0.5 }; return { html: () => sheet('Last Team Standing', `<div class="wide">${thumb('crown')}</div><p class="blurb">Eight pairs drop onto The Crown. Holding the ball earns a point a second. Every 22 seconds the lowest score is beamed out and the edge falls away. Get tackled and the ball is anyone's.</p><div class="versus one">${teamCard(TEAMS[o.a], 'ta', 'You')}</div>${seg('Difficulty', 'd', o.d, DIFFS)}`, btn('go', 'Drop in', 'pri big')), focus: '.big', acts: { ta: (d) => { o.a = cyc(TEAM_IDS, o.a, +d); app.ui.draw(); }, d: (v) => { o.d = +v; app.ui.draw(); }, go: () => { saveOpts(app.opts); app.play({ stadium: 'crown', teams: eight(o.a).map((i) => TEAMS[i]), mode: 'lts', humans: [{ team: 0 }], diff: [0.8, ...Array(7).fill(o.d)], intro: 5.5 }, (m) => { const r = records.get(); if (m.place[0] === 0) { r.lts = (r.lts || 0) + 1; records.set(r); } app.results(m, { sub: r.lts ? `Crowns won: ${r.lts}` : '' }); }); } } };
}
function gauntletPage(app) {
  const r = records.get(), run = r.run || { i: 0, lives: 3, team: 'slabs' };
  const start = (i) => { const [t, s] = GAUNTLET[i]; const mine = TEAMS[run.team] === TEAMS[t] ? TEAMS.slabs : TEAMS[run.team];
    app.play({ stadium: s, teams: [mine, TEAMS[t]], mode: 'downs', humans: [{ team: 0 }], diff: [0.72, 0.2 + i * 0.088], quarters: 2, qLen: 50, title: `Gauntlet, ${i + 1} of 10`, level: 1, career: true, quitLabel: 'Forfeit this game', quit: () => done(null) }, (m) => done(m)); };
  const done = (m) => { const won = m && m.score[0] > m.score[1], i = run.i, q = records.get(); if (won) { run.i++; q.gBest = Math.max(q.gBest || 0, run.i); } else run.lives--; const over = run.lives <= 0, all = run.i >= 10; q.run = over || all ? null : { ...run }; records.set(q); if (!m) return app.title(), app.ui.go(gauntletPage(app));
    app.results(m, { head: all ? 'You beat the Gauntlet' : won ? 'Through' : over ? 'The run is over' : 'Down a life', sub: all ? 'All ten. The Kings are asking who coaches you.' : won ? `Next: ${TEAMS[GAUNTLET[run.i][0]].name} at ${STADIUMS[GAUNTLET[run.i][1]].name}.` : over ? `You got past ${i} of 10.` : `${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left. Same opponent.`, buttons: all || over ? [['menu', 'Main menu']] : [['next', won ? 'Next opponent' : 'Try again'], ['menu', 'Save and quit']], back: () => app.title(), acts: { next: () => start(run.i), menu: () => app.title() } }); };
  return { html: () => sheet('The Gauntlet', `<p class="blurb">Ten teams in order, two short quarters each. Three losses end the run. ${run.i ? '' : `Best so far: ${r.gBest || 0} of 10.`}</p><ol class="ladder">${GAUNTLET.map(([t, s], i) => `<li class="${i < run.i ? 'done' : i === run.i ? 'now' : ''}">${helmet(TEAMS[t].uni)}<div><b>${TEAMS[t].name}</b><span>${STADIUMS[s].name}</span></div><em>${i < run.i ? 'Beaten' : i === run.i ? 'Next' : ''}</em></li>`).join('')}</ol>${run.i || run.lives < 3 ? '' : `<div class="versus one">${teamCard(TEAMS[run.team], 'ta', 'You')}</div>`}`, `${btn('go', run.i || run.lives < 3 ? `Continue, ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left` : 'Start the run', 'pri big')}${run.i || run.lives < 3 ? btn('reset', 'Start over') : ''}`), focus: '.big', acts: { ta: (d) => { run.team = cyc(TEAM_IDS, run.team, +d); app.ui.draw(); }, go: () => start(run.i), reset: () => { const q = records.get(); q.run = null; records.set(q); app.ui.go(gauntletPage(app), true); } } };
}

/* --------------------------------------------------------- help, options */
export function howPage() {
  const K = (...k) => k.map((q) => `<kbd>${q}</kbd>`).join(' '); const rows = [['Run', K('W A S D'), 'Left stick', 'Left thumb'], ['Boost', K('Shift'), 'RT', 'Push the stick all the way'], ['Jump, hold to float', K('Space'), 'A', 'Jump'], ['Dive, or dive-tackle', `${K('C')} or click`, 'X', 'Dive'], ['Ability', K('F'), 'Y', 'Ability'], ['Throw to a teammate', K('1', '2', '3', '4'), 'Hold LT, then X Y B A', 'Tap their tag'], ['Sky ball', 'Hold ' + K('R') + ' and throw', 'Add RB', ''], ['Lateral, or switch player', K('Q'), 'B', 'Switch'], ['Look around', 'Mouse', 'Right stick', 'Right thumb'], ['Hoverboard, in the city', K('B'), 'Y', 'Board'], ['Pause', K('Esc'), 'Start', 'Top corner']];
  return { cls: 'left', html: () => sheet('How to play', `<div class="rules"><p><b>Whatever you stand on is down.</b> Run at a wall and you run up it. Keep going and you are on the ceiling.</p><p><b>Carry the ball into their end zone.</b> You get four downs to gain 25 yards, and one forward pass each play.</p><p><b>Laterals are free.</b> Past the line you can still throw to anyone level with you or behind you, as often as you dare.</p><p><b>Tags show who is open.</b> Mint is clear, yellow is tight, coral is covered. Passes bend around planets on their own.</p><p><b>Boost works in the air.</b> Jump, then boost, to reach a ball the defence cannot.</p></div><div class="keys"><div class="kh"><span></span><b>Keyboard</b><b>Controller</b><b>Touch</b></div>${rows.map(([n, a, b, c]) => `<div><span>${n}</span><i>${a}</i><i>${b}</i><i>${c}</i></div>`).join('')}</div><div class="ablist">${Object.entries(ABILITIES).map(([k, a]) => `<div>${abil(k)}<p><b>${a.name}</b> ${a.desc}</p></div>`).join('')}</div>`), acts: {} };
}
function optsPage(app) {
  const o = app.opts, V5 = [[0, 'Off'], [0.25, 'Low'], [0.45, 'Mid'], [0.8, 'High'], [1, 'Max']], set = (k, f = Number) => (v) => { o[k] = f(v); app.applyOpts(); app.ui.draw(); }, B = (v) => v === 'true';
  return { cls: 'left', html: () => sheet('Options', seg('Sound', 'sfx', o.sfx, V5) + seg('Music', 'music', o.music, V5) + seg('Look speed', 'sens', o.sens, [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']]) + seg('Look up and down', 'inv', o.invert, [[false, 'Normal'], [true, 'Flipped']]) + seg('Hints', 'hints', o.hints, [[true, 'On'], [false, 'Off']]) + seg('Touchdown replays', 'rep', o.replays, [[true, 'On'], [false, 'Off']])), acts: { sfx: set('sfx'), music: set('music'), sens: set('sens'), inv: set('invert', B), hints: set('hints', B), rep: set('replays', B) } };
}

/* ---------------------------------------------------------------- boot */
try {
  const app = window.__app = new App(); app.title(); $('#splash')?.remove(); void icon;
} catch (e) {
  console.error(e); const s = $('#splash p'); if (s) s.textContent = 'This game needs WebGL 2, and this browser would not start it. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration on.';
}
