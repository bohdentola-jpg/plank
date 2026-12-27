import { Gfx } from './gfx.js'; import { MatchScreen } from './matchscreen.js'; import { TEAMS } from './teams.js'; import { STADIUMS } from './stadiums.js';
const gfx = new Gfx(document.getElementById('stage')); gfx.noAdapt = true; gfx.scale = 1; gfx.resize();
const app = { gfx, hud: document.getElementById('hud'), opts: { hints: true } };
const Q = new URLSearchParams(location.search), id = Q.get('s') || 'marble';
const S = STADIUMS[id]; const mode = id === 'crown' ? 'lts' : S.street ? 'street' : 'downs';
const ts = [TEAMS.slabs, TEAMS.kings, TEAMS.halogen, TEAMS.pell, TEAMS.lagrange, TEAMS.dust, TEAMS.vostok, TEAMS.mantle];
const sc = app.screen = new MatchScreen(app, { stadium: id, teams: mode === 'lts' ? ts : [TEAMS[Q.get('a') || 'slabs'], TEAMS[Q.get('b') || 'halogen']], mode, humans: Q.has('auto') ? [] : [{ team: 0 }], attract: Q.has('auto'), diff: 0.6, seed: 3 });
window.__gl = { app, sc, run(sec, draw = 1) { const m = sc.m; const n = Math.round(sec * 60) - draw; for (let i = 0; i < n; i++) { m.step(1 / 60); sc.record(); sc.events(m.drain()); sc.pup.update; sc.time += 1 / 60; } for (let i = 0; i < draw; i++) { gfx.fx.fade = 0; sc.frame(1 / 60); } } };
