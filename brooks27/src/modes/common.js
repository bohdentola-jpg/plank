import { esc } from '../hud.js';
import { badge } from '../menus.js';
import { standings, DIVS, leaders, mvpV, games, rname } from './season.js';
export const rec = (S, id) => `${S.rec[id].w}-${S.rec[id].l}`;
export function standTable(S, L, me) { return `<div class="cols">${DIVS.map((d) => `<table class="tbl"><tr><th colspan="2">${d}</th><th>W</th><th>L</th><th>+/-</th></tr>${standings(S, L, d).map((t) => `<tr class="${t.id === me ? 'me' : ''}"><td>${badge(t)}</td><td>${esc(t.name)}</td><td>${S.rec[t.id].w}</td><td>${S.rec[t.id].l}</td><td>${S.rec[t.id].pf - S.rec[t.id].pa}</td></tr>`).join('')}</table>`).join('')}</div>`; }
export function leadTable(S, L, nameOf, me) { const by = Object.fromEntries(L.teams.map((t) => [t.id, t])); return `<div class="cols">${[['mvp', 'MVP race'], ['G', 'Goals'], ['A', 'Assists'], ['B', 'Blocks']].map(([k, n]) => `<table class="tbl"><tr><th colspan="2">${n}</th><th></th></tr>${leaders(S, k, 6).map((s) => `<tr class="${s.i === me ? 'me' : ''}"><td>${by[s.t] ? badge(by[s.t]) : ''}</td><td>${esc(nameOf(s.i))}</td><td>${Math.round(k === 'mvp' ? mvpV(s) : s[k])}</td></tr>`).join('') || '<tr><td colspan="3">No games played yet</td></tr>'}</table>`).join('')}</div>`; }
export function scores(S, L, list) { const by = Object.fromEntries(L.teams.map((t) => [t.id, t])); return `<ul class="sc">${list.map((g) => `<li>${badge(by[g.a])}<b>${g.as ?? ''}</b><span>at</span><b>${g.hs ?? ''}</b>${badge(by[g.h])}</li>`).join('')}</ul>`; }
export function bracket(S, L) { return S.po ? [0, 1, 2].map((r) => { const g = S.po.g.filter((x) => x.r === r); return g.length ? `<h3>${rname(r)}</h3>${scores(S, L, g)}` : ''; }).join('') : ''; }
export const tabs = (list, cur) => `<nav class="tabs">${list.map(([k, n]) => `<button data-a="tab:${k}" class="${k === cur ? 'sel' : ''}">${n}</button>`).join('')}</nav>`;
export { games };
