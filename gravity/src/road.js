// Road to Glory: everything that happens when you talk to someone or walk through a door.
import { STADIUMS } from './stadiums.js';
import { TEAMS, ABILITIES, ABILITY_IDS, SKINS, HAIRS, GEAR, gear, CLUB_ITEMS, STADIUM_LEVELS, pickupCrew, overall } from './teams.js';
import { CityScreen } from './city.js';
import { RoomScreen } from './room.js';
import { newCareer, saveCareer, careerTeam, settle, pickupDiff, RECRUITS, recruitAthlete, LEAGUE, checkStage } from './career.js';
import { sheet, btn, helmet, abil, statBars, money, nf, esc, icon } from './ui.js';
import { audio } from './audio.js';
import { releasePointer } from './input.js';

/* ------------------------------------------------------------- new game */
export function createCareer(app) {
  const pick = (a) => a[Math.random() * a.length | 0], h = { name: pick(['Juno Vale', 'Rook Adair', 'Wren Osei', 'Teo Marsh', 'Kit Alvarez']), num: 7, ability: 'burner', skin: SKINS[2], hair: 1, hairCol: HAIRS[1], team: 'Slab City', size: 0.4, id: 'hero' }, uni = { ...gear('u0').uni, crest: 0, boot: gear('c0').col };
  let scr; app.show(() => (scr = new RoomScreen(app, { hero: h, uni }))); scr.room = scr.room || 1; audio.music('city'); const up = () => { scr.setHero(h, uni); app.ui.draw(); };
  const sw = (key, list, cur) => `<div class="sws">${list.map((c, i) => `<button type="button" data-a="${key}:${i}" class="${c === cur ? 'on' : ''}" style="--c:${c}" aria-label="${key} ${i + 1}"></button>`).join('')}</div>`;
  app.ui.only({ cls: 'left', back: () => app.title(), html: () => sheet('Who are you?', `<p class="blurb">Sixteen, unknown, and faster than anyone on the block. The Slabs do not have a team. Yet.</p>
    <div class="two"><label class="f"><span>Your name</span><input id="cname" data-in="name" maxlength="18" value="${esc(h.name)}" autocomplete="off" spellcheck="false"></label><label class="f"><span>Your team</span><input id="cteam" data-in="team" maxlength="16" value="${esc(h.team)}" autocomplete="off" spellcheck="false"></label></div>
    <div class="opt"><span>Number</span><div class="step">${btn('num:-1', '−', '', 'aria-label="Lower number"')}<b>${h.num}</b>${btn('num:1', '+', '', 'aria-label="Higher number"')}</div></div>
    <div class="opt"><span>Ability</span><div class="abpick">${ABILITY_IDS.map((k) => `<button type="button" data-a="ab:${k}" class="${k === h.ability ? 'on' : ''}" style="--c:${ABILITIES[k].col}">${icon(k)}<b>${ABILITIES[k].name}</b></button>`).join('')}</div><small>${ABILITIES[h.ability].desc}</small></div>
    <div class="opt"><span>Skin</span>${sw('skin', SKINS, h.skin)}</div><div class="opt"><span>Hair</span><div class="seg">${['Shaved', 'Curls', 'Swept', 'Long'].map((n, i) => `<button type="button" data-a="hair:${i}" class="${i === h.hair ? 'on' : ''}">${n}</button>`).join('')}</div>${sw('hairc', HAIRS, h.hairCol)}</div>`, btn('go', 'Walk outside', 'pri big')),
  input: { name: (v) => { h.name = v; }, team: (v) => { h.team = v; } }, focus: '#cname',
  acts: { num: (d) => { h.num = (h.num + +d + 100) % 100; up(); }, ab: (k) => { h.ability = k; app.ui.draw(); }, skin: (i) => { h.skin = SKINS[i]; up(); }, hair: (i) => { h.hair = +i; up(); }, hairc: (i) => { h.hairCol = HAIRS[i]; up(); },
    go: () => { h.name = h.name.trim() || 'Juno Vale'; h.team = h.team.trim() || 'Slab City'; const c = newCareer(h); saveCareer(c); enterCity(app, c, 'club', [{ who: 'Dez Okafor', text: `There you are, ${h.name.split(' ')[0]}. The Alley Rats are on our lot again, telling everyone it is theirs. You, me and Mina. Three on three, first to three.` }, { who: 'Mina Reyes', text: 'It is right around the corner. And use the walls. They always forget about the walls.' }]); } } });
}

export function enterCity(app, c, at = 'club', talk = []) {
  app.ui.clear(); app.show(() => new CityScreen(app, c, at)); app.city = app.screen; talk.push(...checkStage(c)); saveCareer(c); if (talk.length) say(app, talk);
}
/** Speech cards, one after another. */
function say(app, list, then) {
  releasePointer(); const l = list.shift(); if (!l) { app.ui.clear(); return then?.(); }
  app.ui.only({ cls: 'talk', back: () => say(app, list, then), html: () => `<section class="card"><b>${esc(l.who)}</b><p>${esc(l.text)}</p><div class="row">${btn('back', list.length ? 'Next' : 'Got it', 'pri')}</div></section>` });
}
function ask(app, who, text, choices, extra = '') { // choices: [[label, fn, disabled]]
  app.ui.only({ cls: 'talk', back: () => app.ui.clear(), html: () => `<section class="card"><b>${esc(who)}</b><p>${esc(text)}</p>${extra}<div class="row">${choices.map(([l, , off], i) => btn('c:' + i, l, i ? '' : 'pri', off ? 'disabled' : '')).join('')}${btn('back', 'Not now')}</div></section>`, acts: { c: (i) => choices[i][1]() } });
}

/* ------------------------------------------------------------- matches */
function game(app, c, kind, cfg, info, at) {
  const o = { humans: [{ team: 0 }], career: true, quitLabel: 'Forfeit', quit: () => finish(null), ...cfg };
  const finish = (m) => {
    const won = !!m && (m.score[0] > m.score[1]); const fake = m || { stats: [{ air: 0, td: 0, ints: 0 }] }, r = settle(c, kind, won, fake, info); let extra = `<div class="gain">${r.cash ? `<b>+${money(r.cash)}</b>` : ''}${r.fans ? `<b>+${nf(r.fans)} fans</b>` : ''}${r.notes.map((n) => `<span>${esc(n)}</span>`).join('')}</div>`;
    const talk = [...(won ? info.win || [] : m ? info.lose || [] : []), ...r.talk]; if (won) info.onWin?.(talk); saveCareer(c); const out = () => enterCity(app, c, at, talk); if (!m) return out();
    if (kind === 'league' && info.idx === 8 && won && c.league === 9) return champion(app, c, extra, out); app.results(m, { extra, buttons: [['back', 'Back to the city']], back: out });
  };
  app.play(o, finish);
}
const street = (c, foe, stadium, d) => ({ stadium, mode: 'street', teams: [careerTeam(c, 3), foe], diff: [0.62, d ?? pickupDiff(c)], target: 3, clock: 150, level: stadium === 'lot' ? c.home : undefined, intro: 6 });
function champion(app, c, extra, out) {
  releasePointer(); app.ui.only({ cls: 'dim', back: out, html: () => `<section class="result w champ"><h2>Champions of everything</h2><p>${esc(c.hero.name)} and ${esc(c.team)}, from a cracked lot behind the Slab apartments to a hundred thousand people in open space. Nobody asked you. You came anyway.</p>${extra}<div class="lineup">${c.roster.slice(0, 5).map((a) => `<span>${abil(a.ability)}${esc(a.name)}</span>`).join('')}</div><div class="row">${btn('back', 'Go home', 'pri')}</div></section>` });
}

/* -------------------------------------------------------------- places */
export function interact(app, city, p) {
  const c = city.c, D = pickupDiff(c), close = () => app.ui.clear();
  switch (p.type) {
    case 'lot': return lotPage(app, c);
    case 'club': return clubPage(app, c, 'team');
    case 'gate': return gatePage(app, c);
    case 'shop': return shopPage(app, c);
    case 'race': { const m = c.medals['race' + p.n], n = ['gold', 'silver', 'bronze']; return ask(app, p.label, m ? `Your best is ${m.t.toFixed(1)} seconds${m.k < 3 ? `, good for ${n[m.k]}` : ''}. Hit every gate on your board. They count you down from three.` : 'Hit every gate on your board, in order. Beat the time and get paid. People do watch these.', [['Race', () => { close(); city.startRace(p.n); }]]); }
    case 'pass': return ask(app, 'Arm Bar', `Forty-five seconds. Far rings are worth three, and a streak doubles everything. ${c.pass ? `Your best is ${c.pass}.` : 'Beat 20 and your arm gets stronger.'}`, [['Throw', () => { close(); city.startPass(); }]]);
    case 'secret': { const S = STADIUMS[p.stadium], first = !c.secrets.includes(p.stadium); if (first) { c.secrets.push(p.stadium); c.fans += 40; saveCareer(c); city.refresh(); audio.play('first'); } const foe = pickupCrew(p.stadium.length * 131 + c.seed, 48 + c.league * 5);
      return ask(app, S.name, `${first ? 'You found it. ' : ''}${S.blurb} ${foe.name} are down here tonight, and the stakes are triple.`, [['Play them', () => game(app, c, 'secret', { ...street(c, foe, p.stadium, D + 0.1), title: S.home }, {}, p.id)]]); }
    case 'stranger': { const foe = pickupCrew(c.seed * 17 + p.q, 36 + c.league * 5 + p.q), where = ['lot', 'neon', 'overdrive', 'marble', 'zero'][p.d]; const L = ['Three on three? Loser buys noodles.', 'We need a game. You look like you will do.', 'Heard about you. Did not believe it. Show us.', 'Break is over in ten minutes. Make it quick.'][c.seed % 4]; return ask(app, foe.name, `${L} ${where === 'lot' ? '' : `We know someone who can get us into ${STADIUMS[where].name}.`}`, [['Play', () => game(app, c, 'pickup', street(c, foe, where, D + p.q * 0.004), {}, p.id)]]); }
    case 'vex': return say(app, [{ who: 'Vex Marlow', text: c.league >= 9 ? 'Champion. That sounds strange pointed at someone else. Enjoy the off-season.' : ['You are standing in my landing spot.', 'Halogen was a warm-up act. For somebody else.', 'The train does not impress me. Falling off it would.', 'You survived the ice. Good. I was worried you would be boring.', 'I have your number written on a wall. It is a small wall.', 'Low gravity suits you. High stakes might not.', 'Lights out, and you still found the end zone. Noted.', 'Two more. Then it is you and me and everyone who has ever watched this game.', 'One game. Bring all five of them.'][c.league] }]);
    case 'recruit': return recruit(app, c, city, RECRUITS.find((r) => r.id === p.rid), p);
  }
}
function recruit(app, c, city, R, p) {
  const n = R.need, a = recruitAthlete(R), join = () => { c.roster.push(a); if (c.line.length < 5) c.line.push(a.id); audio.play('td'); };
  const extra = `<div class="who2">${abil(a.ability)}<div><b>${ABILITIES[a.ability].name}</b><span>Rated ${overall(a)}</span></div><div class="bars">${statBars(a)}</div></div>`, home = (t) => { saveCareer(c); enterCity(app, c, p.id, t); }, hi = [{ who: R.name, text: ['Fine. Where do I put my things?', 'I am in. Do not make me regret it.', 'Give me a locker near the door.'][R.num % 3] }];
  if (c.stage === 0) return say(app, [{ who: R.name, text: 'You have a team? No, you have a hobby. Win something first. The Rats are on your own lot.' }]);
  if (n.win) return ask(app, R.name, R.line, [['Play for it', () => { const foe = pickupCrew(R.num * 77 + 9, R.q - 4); foe.roster[0] = a; foe.name = R.name.split(' ')[0] + "'s crew"; game(app, c, 'recruit', { ...street(c, foe, { ines: 'marble', soren: 'zero' }[R.id] || 'lot', Math.max(pickupDiff(c), (R.q - 40) / 60)), title: `${R.name} is watching you` }, { win: [{ who: R.name, text: 'All right. You earned that. I am in.' }], lose: [{ who: R.name, text: 'No. But come back. You nearly had something.' }], onWin: () => join() }, p.id); }]], extra);
  const ok = n.cash ? c.cash >= n.cash : c.fans >= n.fans;
  return ask(app, R.name, R.line, [[n.cash ? `Pay ${money(n.cash)}` : ok ? 'Join us' : `${nf(c.fans)} of ${nf(n.fans)} fans`, () => { if (n.cash) c.cash -= n.cash; join(); home(hi); }, !ok]], extra + (ok || !n.cash ? '' : `<small>You have ${money(c.cash)}.</small>`));
}

function lotPage(app, c) {
  const L = STADIUM_LEVELS[c.home], full = c.roster.length >= 5, foes = [...new Set([...LEAGUE.slice(0, Math.max(1, c.league)).map((l) => l.team).reverse(), 'rats'])].slice(0, 5), rats = c.stage === 0;
  const crew = rats ? { ...TEAMS.rats, roster: TEAMS.rats.roster } : pickupCrew(c.seed * 7 + 3, 36 + c.league * 5);
  app.ui.only({ cls: 'left', back: () => app.ui.clear(), html: () => sheet(L.name, `<p class="blurb">${L.desc} Room for ${nf(L.cap)}.</p><div class="pick"><div class="line">${helmet(crew.uni)}<div><b>${rats ? 'The Alley Rats' : esc(crew.name)}</b><span>Pickup, 3 on 3, first to three</span></div>${btn('pick', 'Play', 'pri')}</div>${full ? `<h3>Home games, 5 on 5</h3>${foes.map((t) => { const T = TEAMS[t], h = c.heat[t] || 0, l = LEAGUE.find((q) => q.team === t); return `<div class="line">${helmet(T.uni)}<div><b>${T.name}</b><span>${h >= 2 ? `Rivals. ${['', '', 'It is getting personal', 'They have posters of you, with darts', 'Do not shake hands', 'Security has been doubled'][h]}` : l ? 'League side' : 'From the next block'}</span></div>${btn('home:' + t, 'Host')}</div>`; }).join('')}` : `<p class="blurb">Home games need five players. You have ${c.roster.length}.</p>`}</div>`), focus: '.pri',
    acts: { pick: () => game(app, c, 'pickup', { ...street(c, crew, 'lot', rats ? 0.16 : undefined), title: rats ? 'Behind the Slab apartments' : 'The Slabs' }, { win: rats ? [{ who: 'Pike Doolan', text: 'Lucky. Lucky! Keep the lot. It is mostly weeds anyway.' }] : [], lose: rats ? [{ who: 'Dez Okafor', text: 'They will be here tomorrow. So will we. Use the walls, and use your ability.' }] : [] }, 'lot'), home: (t) => { const i = LEAGUE.findIndex((l) => l.team === t), d = t === 'rats' ? 0.2 + c.league * 0.05 : LEAGUE[i].diff - 0.05; game(app, c, 'home', { stadium: 'lot', level: c.home, teams: [careerTeam(c, 5), TEAMS[t]], diff: [0.66, Math.min(0.95, d)], quarters: 2, qLen: 45, title: `${nf(Math.min(L.cap, Math.max(20, c.fans)))} watching` }, { team: t }, 'lot'); } } });
}

function gatePage(app, c) {
  const five = c.roster.length >= 5; if (c.stage === 2) { c.stage = 3; saveCareer(c); app.city?.refresh?.(); } app.ui.only({ cls: 'left', back: () => app.ui.clear(), focus: '.pri', html: () => sheet('League Gate', `<p class="blurb">${!five ? `The league takes full teams of five. You have ${c.roster.length}.` : c.league >= 9 ? 'You have beaten everyone. They would all like a word.' : LEAGUE[c.league].pre}</p><ol class="ladder">${LEAGUE.map((l, i) => { const T = TEAMS[l.team], done = i < c.league, now = i === c.league, ok = five && (done || now) && c.fans >= l.fans; return `<li class="${done ? 'done' : now ? 'now' : ''}">${helmet(T.uni)}<div><b>${T.name}</b><span>${STADIUMS[l.stadium].name}${now && c.fans < l.fans ? `. Needs ${nf(l.fans)} fans, you have ${nf(c.fans)}` : ''}${(c.heat[l.team] || 0) >= 2 ? '. Rivals' : ''}</span></div>${done || now ? btn('g:' + i, done ? 'Rematch' : i === 8 ? 'Play the final' : 'Play', now ? 'pri' : '', ok ? '' : 'disabled') : '<em></em>'}</li>`; }).join('')}</ol>`), acts: { g: (i) => { i = +i; const l = LEAGUE[i], T = TEAMS[l.team]; game(app, c, 'league', { stadium: l.stadium, teams: [careerTeam(c, 5), T], diff: [0.68, l.diff], qLen: 45, title: i === 8 ? 'The interplanetary final' : `League game ${i + 1}` }, { idx: i, win: i < 8 ? [] : [], lose: [{ who: T.roster[0].name, text: T.line }] }, 'gate'); } } });
}

/* --------------------------------------------------- clubhouse and shop */
function inRoom(app, c, make) { // the city is rebuilt on the way out, at the door you used
  const city = app.screen, scr = make(); app.hud.innerHTML = ''; app.hud.className = ''; app.screen = scr; scr.back = () => { app.screen = null; scr.destroy(); saveCareer(c); enterCity(app, c, scr.poi); }; city.destroy(); return scr;
}
const TABS = [['team', 'Lineup'], ['gear', 'Locker'], ['decor', 'Decor'], ['field', 'Home field']];
const WALLS = ['#5a4a8a', '#c8553d', '#2f7f7a', '#d9a441', '#3a4a7a', '#8a3f5f'];
const kinds = [['helmet', 'Helmets'], ['cleats', 'Cleats'], ['uniform', 'Uniforms'], ['celebration', 'Celebrations']];
const look = (c, eq = c.eq) => ({ ...gear(eq.uniform).uni, crest: gear(eq.helmet).crest, boot: gear(eq.cleats).col });
const gearArt = (g, c) => (g.type === 'helmet' ? helmet({ ...gear(c.eq.uniform).uni, crest: g.crest }) : g.type === 'uniform' ? helmet({ ...g.uni, crest: 0 }) : g.type === 'cleats' ? `<svg class="hel" viewBox="0 0 68 50"><path d="M8 12h20l6 12 22 6c5 2 6 6 5 10H8z" fill="${g.col}"/><path d="M8 40h53v5H8z" fill="#1f1a35"/><path d="M28 20l8-3m-4 9l8-3" stroke="#1f1a35" stroke-width="2.500"/></svg>` : `<svg class="hel" viewBox="0 0 68 50"><path d="${['M34 6v26m-10-9l10 11 10-11M20 44h28', 'M50 30A17 17 0 1 1 46 14m1-9v11H36', 'M22 14h24v14H22zM16 34v-9m36 9v-9M28 36v8m12-8v8', 'M34 34V8M24 17L34 7l10 10M16 42h36'][g.anim]}" fill="none" stroke="#ffd84a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

function clubPage(app, c, tab) {
  const scr = inRoom(app, c, () => new RoomScreen(app, { career: c })); scr.poi = 'club'; let sel = null;
  const redo = (build) => { saveCareer(c); if (build) scr.build(); scr.refresh(); app.ui.draw(); }, view = () => { scr.mode = tab === 'team' && sel !== null || tab === 'gear' ? 'one' : 'team'; const ids = careerTeam(c, c.roster.length).roster.map((a) => a.id); scr.sel = tab === 'gear' ? Math.max(0, ids.indexOf('hero')) : sel ?? 0; if (tab !== 'gear') scr.cel = -1; };
  const body = {
    team: () => { const ids = [...c.line.filter((i) => c.roster.some((a) => a.id === i)), ...c.roster.map((a) => a.id).filter((i) => !c.line.includes(i))]; return `<p class="blurb">The top three play pickup. The top five play everything else. The first name throws.</p><ol class="roster">${ids.map((id, i) => { const a = c.roster.find((q) => q.id === id); return `<li class="${sel === i ? 'on' : ''} ${i === 3 || i === 5 ? 'cut' : ''}"><button type="button" class="nm" data-a="sel:${i}">${abil(a.ability)}<b>${esc(a.name)}</b><span>No. ${a.num}, rated ${overall(a)}</span></button>${btn('up:' + i, '<svg viewBox="0 0 24 24"><path d="M4 15l8-8 8 8" fill="none" stroke="currentColor" stroke-width="3.500"/></svg>', 'ico', `${i ? '' : 'disabled'} aria-label="Move ${esc(a.name)} up"`)}${sel === i ? `<div class="bars">${statBars(a)}</div>` : ''}</li>`; }).join('')}</ol>`; },
    gear: () => kinds.map(([k, n]) => `<h3>${n}</h3><div class="goods">${GEAR.filter((g) => g.type === k && c.own.includes(g.id)).map((g) => `<button type="button" data-a="wear:${g.id}" class="${c.eq[k] === g.id ? 'on' : ''}">${gearArt(g, c)}<b>${g.name}</b><span>${c.eq[k] === g.id ? 'Wearing' : 'Wear'}</span></button>`).join('')}</div>`).join('') + '<p class="blurb">More at Second Skin, over on Neon Row.</p>',
    decor: () => `<div class="opt"><span>Walls</span><div class="sws">${WALLS.map((w) => `<button type="button" data-a="wall:${w}" class="${w === c.wall ? 'on' : ''}" style="--c:${w}" aria-label="Wall colour"></button>`).join('')}</div></div><div class="pick">${CLUB_ITEMS.map((i) => { const own = c.club.includes(i.id); return `<div class="line"><div><b>${i.name}</b></div>${own ? '<em>Yours</em>' : btn('buy:' + i.id, money(i.cost), '', c.cash >= i.cost ? '' : 'disabled')}</div>`; }).join('')}</div>`,
    field: () => `<p class="blurb">Bigger crowds pay more at home games.</p><ol class="ladder">${STADIUM_LEVELS.map((l, i) => { const next = i === c.home + 1, ok = next && c.cash >= l.cost && c.fans >= l.fans; return `<li class="${i < c.home ? 'done' : i === c.home ? 'now' : ''}"><i class="cap" style="--h:${22 + i * 26}%"></i><div><b>${l.name}</b><span>${nf(l.cap)} seats. ${i > c.home ? `Needs ${nf(l.fans)} fans` : l.desc}</span></div>${i === c.home ? '<em>Now</em>' : next ? btn('build', money(l.cost), 'pri', ok ? '' : 'disabled') : '<em></em>'}</li>`; }).join('')}</ol>`,
  };
  app.ui.only({ cls: 'left', back: () => scr.back(), html: () => sheet('Clubhouse', `<div class="tabs">${TABS.map(([k, n]) => btn('tab:' + k, n, k === tab ? 'on' : '')).join('')}</div><p class="purse">${money(c.cash)} and ${nf(c.fans)} fans</p>${body[tab]()}`), focus: '.tabs .on',
    acts: { tab: (t) => { tab = t; sel = null; view(); app.ui.draw(); }, sel: (i) => { sel = sel === +i ? null : +i; view(); app.ui.draw(); }, up: (i) => { i = +i; const ids = careerTeam(c, c.roster.length).roster.map((a) => a.id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; c.line = ids; if (sel !== null) sel = i - 1; view(); redo(); }, wear: (id) => { const g = gear(id); c.eq[g.type] = id; scr.cel = g.type === 'celebration' ? g.anim : -1; audio.play('ok'); redo(g.type === 'uniform'); scr.ath.forEach((a) => { a.helmet = g.type === 'helmet' || g.type === 'uniform'; }); view(); }, wall: (w) => { c.wall = w; redo(true); }, buy: (id) => { const i = CLUB_ITEMS.find((q) => q.id === id); c.cash -= i.cost; c.club.push(id); audio.play('buy'); redo(true); }, build: () => { const l = STADIUM_LEVELS[c.home + 1]; c.cash -= l.cost; c.home++; audio.play('td'); redo(); } } });
  view();
}
function shopPage(app, c) {
  let eq = { ...c.eq }, tab = 'helmet', cur = c.eq.helmet; const scr = inRoom(app, c, () => new RoomScreen(app, { hero: c.hero, uni: look(c), helmet: true })); scr.poi = 'shop';
  const show = () => { scr.cel = tab === 'celebration' ? gear(cur).anim : -1; scr.setHero(c.hero, look(c, eq), tab !== 'celebration'); app.ui.draw(); };
  app.ui.only({ cls: 'left', back: () => scr.back(), focus: '.tabs .on', html: () => { const g = gear(cur), own = c.own.includes(cur), on = c.eq[tab] === cur; return sheet('Second Skin', `<div class="tabs">${kinds.map(([k, n]) => btn('tab:' + k, n, k === tab ? 'on' : '')).join('')}</div><p class="purse">You have ${money(c.cash)}</p><div class="goods">${GEAR.filter((q) => q.type === tab).map((q) => `<button type="button" data-a="try:${q.id}" class="${q.id === cur ? 'on' : ''}">${gearArt(q, c)}<b>${q.name}</b><span>${c.eq[tab] === q.id ? 'Wearing' : c.own.includes(q.id) ? 'Owned' : money(q.cost)}</span></button>`).join('')}</div>${g.spd ? `<p class="blurb">${g.name} add ${g.spd} to everyone's speed.</p>` : ''}`, on ? btn('none', 'Wearing it', 'big', 'disabled') : btn('buy', own ? 'Wear it' : `Buy for ${money(g.cost)}`, 'pri big', own || c.cash >= g.cost ? '' : 'disabled')); },
    acts: { tab: (t) => { tab = t; eq = { ...c.eq }; cur = c.eq[t]; show(); }, try: (id) => { cur = id; eq = { ...c.eq, [tab]: id }; show(); }, buy: () => { const g = gear(cur); if (!c.own.includes(cur)) { c.cash -= g.cost; c.own.push(cur); audio.play('buy'); } c.eq[tab] = cur; saveCareer(c); show(); } } });
  show();
}
