import { App } from './core/app.js';
import { S } from './core/save.js';
import { MatchScene } from './game/match.js';
import { SpaceScene } from './scenes/space.js';
import { myTeam } from './game/teams.js';
import { WORLDS } from './data/worlds.js';
export const matchTest = (i = 1, mode = 'story', o = {}) => App.go(() => new MatchScene({ world: WORLDS[i], me: myTeam(mode), foe: WORLDS[i].team, onDone: r => console.log(r), onQuit() {}, ...o }), WORLDS[i].name);
export const space = (o = {}) => App.go(() => new SpaceScene({ pick: (k, s) => { if (k === 'free' || k === 'story') s.fly(k); }, land() {}, ...o }), '');
export function boot() { space(); }

import { DistrictScene } from './scenes/district.js';
export const dist = (i, o = {}) => App.go(() => new DistrictScene({ world: WORLDS[i], mode: 'free', shop() {}, quest() {}, stadium() {}, leave() { space(); }, ...o }), WORLDS[i].name);
