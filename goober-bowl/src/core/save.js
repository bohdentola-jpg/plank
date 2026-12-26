// Save data lives in the browser. Story and Free Roam keep separate crews and coins; the rocket's
// range is shared, so anything you unlock in one mode opens up in the other.
import { CREW, FREE_AGENTS } from '../data/species.js';
const KEY = 'goober-bowl-v1';
const fresh = src => ({ coins: 250, crew: Object.fromEntries(src.map(c => [c.id, { lv: 1, xp: 0, pts: 0, add: {}, gear: {} }])), plays: [], items: [], food: null, equip: { kit: null, dance: null, ball: null, trail: null }, power: 'haste', powers: ['haste'], wins: {}, quests: {}, rec: { w: 0, l: 0, pf: 0, pa: 0, tds: 0, lats: 0 }, team: { name: 'Mudcats' }, book: null });
const blank = () => ({ v: 1, story: fresh(CREW), free: { ...fresh(FREE_AGENTS), team: { name: 'Free Agents' } }, at: 0, step: 'intro', started: false, done: false, range: 0, seen: {}, set: { quarter: 120, diff: 1, music: .6, sfx: .8, quality: 'high', kickoffs: true, shake: true, assist: true } });
export let S = blank();
export function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v === 1) { const b = blank(); S = { ...b, ...d, set: { ...b.set, ...d.set }, story: { ...b.story, ...d.story }, free: { ...b.free, ...d.free } }; } } catch { /* storage blocked: play without saving */ } return S; }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ } }
export function resetStory() { S.story = fresh(CREW); S.at = 0; S.step = 'intro'; S.started = false; S.done = false; save(); }
export function wipe() { const set = S.set; S = blank(); S.set = set; save(); }
export const roster = mode => mode === 'story' ? CREW : FREE_AGENTS;
export const xpFor = lv => 60 + lv * 28;
