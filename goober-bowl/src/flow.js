// The spine of the game: what leads where in Story, Free Roam and Practice.
import { App } from './core/app.js';
import { S, save } from './core/save.js';
import { Sound } from './core/audio.js';
import { UI } from './ui.js';
import { MatchScene, controls } from './game/match.js';
import { questScene, practiceScene } from './game/quest.js';
import { tutorial, garage, shipEnding, finale } from './game/story.js';
import { SpaceScene } from './scenes/space.js';
import { DistrictScene } from './scenes/district.js';
import { ShopScene } from './scenes/shop.js';
import { crewSheet, settingsSheet, practiceSheet, resultSheet } from './scenes/sheets.js';
import { myTeam, rewards, questRewards, giveXP } from './game/teams.js';
import { WORLDS, POWERS } from './data/worlds.js';
import { script } from './data/who.js';
import { SCRIPT } from './data/script.js';

const helm = w => w.i !== 0, story = m => m === 'story' && !S.done, pick = a => a[Math.random() * a.length | 0];
export function boot() { space(); }
export function space(o = {}) {
  return App.go(() => new SpaceScene({ ...o, land: (w, mode) => district(w, mode, { landed: 1 }), pick: (k, s) => { if (k === 'story') { S.started ? s.fly('story') : intro(); } else if (k === 'free') { s.fly('free'); if (!S.seen.free) { S.seen.free = 1; save(); UI.toast('Beat a planet\'s team to push your rocket\'s range one planet farther.', 4200); } } else if (k === 'practice') practiceSheet(w => practice(w)); else if (k === 'crew') crewSheet('story', { both: 1 }); else if (k === 'settings') settingsSheet(); else controls(); } }), '');
}
export function intro() { S.step = 'intro'; save(); return App.go(() => tutorial(() => launch(), () => space()), 'Maple Street, Earth'); }
export function launch() { return App.go(() => garage(async () => { S.started = true; S.at = 1; S.range = Math.max(S.range, 1); S.step = 'arrive'; S.story.wins.earth = 1; save(); await space({ mode: 'story', at: 0 }); await UI.talk(script(SCRIPT.blast)); }), 'Gus\'s Garage'); }
export function practice(w) { return App.go(() => practiceScene({ world: w, me: myTeam(S.started ? 'story' : 'free'), foe: w.team, helmets: helm(w), onQuit: () => space(), settings: () => settingsSheet() }), w.name); }

export function district(w, mode, o = {}) {
  const st = story(mode) && w.i === S.at, step = S.step; const goal = !st ? null : step === 'match' ? { k: 'stadium', t: `Beat ${w.team.name}`, s: `Win at the stadium to earn the ${w.part.n}.` } : { k: 'quest', t: w.quest.title, s: 'Help out at the practice field, then the team will play you.' };
  return App.go(() => new DistrictScene({
    world: w, mode, goal, focus: o.focus, ready: async d => { if (o.after) await o.after(d); else if (st && step === 'arrive') { await chat(d, w, w.story.arrive); S.step = 'quest'; save(); await chat(d, w, w.story.quest); } },
    shop: k => shop(w, k, mode), crew: () => crewSheet(mode, { onClose: () => { const c = document.querySelector('.stat .coin'); if (c) c.textContent = S[mode].coins; } }), settings: () => settingsSheet(), leave: () => space({ mode, at: w.i }),
    host: d => chat(d, w, st ? (S.step === 'match' ? [`host: The ${w.team.name} are waiting at the stadium. They stretched and everything.`] : [`host: ${w.quest.txt} The practice field is that way.`]) : [`host: ${pick(SCRIPT.hostIdle)}`]),
    quest: () => quest(w, mode), stadiumText: st && S.step !== 'match' ? 'Quest first' : 'Kick off', stadium: async d => { if (st && S.step !== 'match') { await chat(d, w, ['host: Easy there, champ. Practice field first. Then the big game.']); return; } if (st) await chat(d, w, w.story.pre); match(w, mode); },
  }), w.name);
}
async function chat(d, w, lines) { if (!lines?.length) return; d.lock = 1; await UI.talk(script(lines, w), { onLine: l => { d.talking = l.key === 'host'; if (l.key === 'host') d.host.anim.play({ happy: 'cheer', shock: 'shock', sad: 'sad', angry: 'point' }[l.face] ?? 'talk', { fade: .2 }); } }); d.talking = false; d.lock = 0; }
export function shop(w, k, mode) { return App.go(() => new ShopScene({ world: w, kind: k, mode, back: () => { Sound.sfx('back'); district(w, mode, { focus: k }); } }), w.shopList.find(s => s.kind === k).name); }
export function quest(w, mode) {
  return App.go(() => questScene({ world: w, quest: w.quest, me: myTeam(mode), foe: w.team, helmets: helm(w), settings: () => settingsSheet(), onQuit: () => district(w, mode, { focus: 'quest' }), onDone: win => questDone(w, mode, win) }), w.quest.title);
}
export function questDone(w, mode, win) {
    const P = S[mode], first = !P.quests[w.id], r = questRewards(w), st = story(mode) && w.i === S.at && S.step === 'quest'; if (win) { const c = first ? r.coins : Math.round(r.coins * .4 / 10) * 10; P.coins += c; giveXP(mode, first ? r.xp : r.xp * .4); P.quests[w.id] = 1; S.fails = 0; if (st) S.step = 'match'; save(); district(w, mode, { focus: st ? 'stadium' : 'quest', after: async d => { Sound.sfx('coin'); UI.toast(`<b>Quest complete!</b> +${c} coins and crew XP`, 3600); if (st) await chat(d, w, w.story.questWin); } }); }
    else { S.fails = (S.fails ?? 0) + 1; const mercy = st && S.fails >= 3; if (mercy) { S.step = 'match'; S.fails = 0; } save(); district(w, mode, { focus: mercy ? 'stadium' : 'quest', after: mercy ? d => chat(d, w, ['host: You know what? I admire the effort. The team says that\'s good enough. Go on to the stadium.']) : null }); }
}
export function match(w, mode) {
  const me = myTeam(mode); return App.go(() => new MatchScene({ world: w, me, foe: w.team, helmets: helm(w), save: mode, settings: () => settingsSheet(), onQuit: () => district(w, mode, { focus: 'stadium' }), onDone: (r, sc) => finishMatch(w, mode, me, r, sc) }), w.field.name ?? `${w.name} Stadium`);
}
export function finishMatch(w, mode, me, r) {
  const P = S[mode], R = rewards(w, r.win, r.score[0] - r.score[1]), first = r.win && !P.wins[w.id], notes = []; P.coins += R.coins; P.food = null; P.rec[r.win ? 'w' : 'l']++; P.rec.pf += r.score[0]; P.rec.pa += r.score[1]; P.rec.lats += r.stats[0].lat; const report = giveXP(mode, R.xp, r.stars); const main = story(mode) && w.i === S.at && S.step === 'match';
  if (r.win) { P.wins[w.id] = (P.wins[w.id] ?? 0) + 1; if (!P.powers.includes(w.team.power)) { P.powers.push(w.team.power); notes.push(`New power move learned: ${POWERS[w.team.power][0]}! Equip it in the Crew Room.`); } if (S.range === w.i && w.i < 26 && (mode === 'free' || main)) { S.range = w.i + 1; notes.push(`Rocket upgraded! ${WORLDS[w.i + 1].name} is now in range.`); } } else notes.push(pick(['Losing builds character. You are now 100% character.', 'Hit the shops, spend those skill points, and run it back.', 'Coach says the scoreboard "is just one opinion."']));
  if (main && r.win) { S.step = 'arrive'; S.at = Math.min(26, w.i + 1); if (w.i === 26) S.step = 'ending'; } save();
  resultSheet({ ...r, me, foe: w.team, mode, coins: R.coins, report, notes, onDone: () => { if (main && r.win) { if (w.i === 26) return ending(); district(w, mode, { focus: 'rocket', after: async d => { await chat(d, w, w.story.win); await part(w); } }); } else district(w, mode, { focus: 'stadium' }); } });
}
const part = w => new Promise(res => { Sound.sfx('win'); const l = UI.layer(`<div class="modal"><div class="card pop" style="text-align:center"><p style="margin:0">You got a rocket part!</p><h2>${w.part.n}</h2><p>${w.part.t}</p><div class="row c"><button class="btn" data-f="ok">Bolt it on</button></div></div></div>`, { onPick: () => { UI.close(l); Sound.sfx('ok'); UI.toast(`Next stop: <b>${WORLDS[w.i + 1].name}</b>. Head back to the rocket!`, 4000); res(); } }); });
export function ending() { return App.go(() => shipEnding(() => App.go(() => finale(() => { S.done = true; S.at = 26; S.range = 26; S.step = 'done'; save(); space(); }, () => space()), 'Home')), 'Custody Hearing'); }
// test hooks
export const _t = { S, dist: (i, o = {}) => district(WORLDS[i], o.mode ?? 'free', o), shop: (i, k) => shop(WORLDS[i], k, 'free'), quest: (i, m = 'free') => quest(WORLDS[i], m), match: (i, m = 'free') => match(WORLDS[i], m), practice: i => practice(WORLDS[i]), garage: launch, ending, finale: () => App.go(() => finale(() => space(), () => space()), 'Home'), finish: finishMatch, questDone, sheetWin: w => finishMatch(w, 'story', myTeam('story'), { win: true, score: [21, 14], stars: [], stats: [0, 1].map(() => ({ pass: 88, comp: 7, att: 11, rush: 34, first: 5, lat: 2, sacks: 1, int: 1, fum: 0 })) }), sheet: k => k === 'settings' ? settingsSheet() : k === 'practice' ? practiceSheet(() => 0) : k === 'controls' ? controls() : k === 'result' ? finishMatch(WORLDS[2], 'free', myTeam('free'), { win: true, score: [21, 14], stars: [], stats: [0, 1].map(() => ({ pass: 88, comp: 7, att: 11, rush: 34, first: 5, lat: 2, sacks: 1, int: 1, fum: 0 })) }) : crewSheet('free', { tab: k, both: 1 }), W: WORLDS };
