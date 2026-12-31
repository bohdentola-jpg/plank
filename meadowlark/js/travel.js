// Getting about. Every place is a long way from every other, so going anywhere is a small journey:
// off down the lane and out of sight, some while on the road, and walking up at the other end.
import { dist, lerp, wait, R, fams, cap } from './util.js';
import * as st from './state.js';
import { S, member } from './state.js';
import { PLACES, PLACE, PLOTS, TOWN } from './world.js';
import * as U from './ui.js';
import { UI, say, snd } from './ui.js';
import * as sim from './sim.js';
import * as events from './events.js';
const { G, actor, active } = sim;

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two'];
export const numWord = (n) => NUM[n] || String(n);
const homePlot = () => PLACES[S.plot];
export const milesTo = (id) => (id === 'town' ? homePlot().miles : id === 'timber' ? 4 : Math.min(22, Math.round((homePlot().miles + (PLACES[id]?.miles || 9)) * 0.62)));
export const roadMins = (id) => Math.round((id === S.plot ? (S.at === 'timber' ? 40 : 65) : id === 'timber' ? 40 : id === 'town' ? 65 : 55) * (sim.horse() ? 0.5 : 1));
// Whoever is being guided, and anyone told to come along.
export const crew = () => [S.active, ...S.family.filter((m) => m.id !== S.active && m.chore === 'follow' && m.at === S.at && !m.trip).map((m) => m.id)];
const lane = (P, other) => (P.id === S.plot ? P.signs[other === 'town' ? 'store' : other === 'timber' ? 'timber' : 'folk'] : P.signs.home || P.signs.store);
const nameOf = (id) => (id === 'town' ? 'Pruitt’s General Store' : id === 'timber' ? 'The Timber' : id === S.plot ? PLACES[id].name : `The ${fams(S.neighbours.find((n) => n.plot === id)?.surname || '')}’ Place`.replace('s’ Place', 's’ Place'));

// Put everyone named on the new ground, and build it round them.
export function switchTo(id, who, at, spread = 1.1) {
  for (const a of [...G.actors.values()]) if (a.fish) sim.endFish(a);
  S.at = id; who.forEach((k, i) => { const m = member(k); m.at = id; m.trip = null; m.x = at[0] - (i ? ((i + 1) >> 1) * spread * (i % 2 ? 1 : -1) : 0); m.z = at[1] + (i ? 0.7 : 0); });
  G.fresh(); G.settle(); events.dressMuseum(); U.buildHud();
}

export async function travel(id, { who = crew(), mins = roadMins(id), leave = true } = {}) {
  if (UI.busy || G.cine || !PLACES[id] || id === S.at) return false;
  UI.busy = 1; const from = S.at, off = lane(PLACE, id), zoom = G.rig.zoom; U.closeAll(); G.cine = 1; U.showHud();
  try {
    if (leave && off) for (const k of who) { const a = actor(k); if (!a) continue; if (a.fish) sim.endFish(a); a.stop(); a.work = null; a.carry = null; a.load = 0; a.run = 1; if (dist(a.x, a.z, ...off.at) < 16) a.go(off.out[0], off.out[1], null, 2.4); }
    if (sim.horse()) snd('hoof'); await wait(650); await U.fade(true, 0.75);
    if (from === S.plot) S.left = S.min; S.min = Math.min(1400, S.min + mins); const P = PLACES[id], on = lane(P, from);
    const to = id === 'town' ? [TOWN.store[0], TOWN.store[1] + 7] : on.in, start = id === 'town' ? [to[0] - 14, 50.3] : [lerp(on.out[0], to[0], 0.22), lerp(on.out[1], to[1], 0.22)];
    switchTo(id, who, start); if (id === S.plot) sim.catchUp(Math.min(480, Math.max(0, S.min - (S.left ?? S.min))), who);
    await walkUp(id, who, start, to);
  } catch (e) { console.error(e); } finally { G.cine = 0; UI.busy = 0; G.skip = null; G.rig.zoom = zoom; U.bars(false); for (const k of who) { const a = actor(k); if (a) { a.stay = 0; a.run = 0; } } U.showHud(); st.save(); }
  return true;
}
async function walkUp(id, who, start, to) {
  const me = active(), n = who.length, fv = G.rig.follow(), sx = Math.sign(to[0] - start[0]) || 1, first = !S.flags['been' + id]; S.flags['been' + id] = 1;
  G.rig.wantYaw = G.rig.yaw = 0; G.rig.setFollow(me); const look = id === 'town' ? [TOWN.store[0] - 2, TOWN.store[1] + 4] : PLACE.kind === 'plot' ? [lerp(to[0], PLACE.house[0], 0.55), lerp(to[1], PLACE.house[1], 0.45)] : [lerp(start[0], to[0], 0.7), to[1] - 2];
  G.rig.cut({ x: look[0], y: 2.4, z: look[1], dist: 27, pitch: 0.2, yaw: -0.42 * sx, fov: 32 }); let skip = 0; G.skip = () => (skip = 1); U.bars(true);
  who.forEach((k, i) => { const a = actor(k); if (!a) return; a.run = 0; a.face(...to); a.go(to[0] + (i ? (i % 2 ? -1 : 1) * 1.2 * Math.ceil(i / 2) : 0), to[1] + (i ? 0.9 : 0), null, 0.6); });
  const gl = G.rig.glide({ x: to[0], y: G.world.groundY(...to) + 1.1, z: to[1], yaw: 0, ...fv }, 5.4); void gl; void n;
  U.fade(false, 0.8); if (id !== S.plot) { const mi = milesTo(id); if (first) U.card(nameOf(id), `${cap(numWord(mi))} miles from home`, 2.6); else U.caption(`${nameOf(id)}, ${numWord(mi)} miles from home`, 2.4); }
  const t0 = performance.now(); while (!skip && me.path && performance.now() - t0 < 8000 / (UI.fast ? 4 : 1)) await wait(60);
  if (me.path || dist(me.x, me.z, ...to) > 2) { who.forEach((k, i) => { const a = actor(k); if (!a) return; a.stop(); a.x = to[0] + (i ? (i % 2 ? -1.2 : 1.2) : 0); a.z = to[1] + (i ? 0.9 : 0); if (G.world.blockedAt(a.x, a.z)) sim.freeSpot(a); }); }
  me.h = Math.PI; G.rig.release(0.9); if (id !== 'town' && id !== S.plot && PLACE.kind === 'plot') { const nb = S.neighbours.find((q) => q.plot === id), host = nb && nb.members.map((m) => actor(m.id)).find(Boolean); if (host) { host.stop(); host.stay = 0; host.go(me.x + 1.6, me.z - 0.6, () => host.face(me.x, me.z), 1.6); sim.emote(host, 'bang', 1.4); } }
}

// Reading a sign: off you go, or choose which road.
UI.depart = async (s) => {
  if (UI.busy || G.cine) return; const a = active(); let to = s.to;
  if (Array.isArray(to)) { if (to.length > 1) { const i = await say(S.active, 'Two roads from here. Which is it?', { name: member(S.active).name, job: '', choices: [...to.map((id) => `The ${fams(S.neighbours.find((n) => n.plot === id).surname)}, ${numWord(milesTo(id))} miles`), 'Neither'] }); if (i >= to.length) return; to = to[i]; } else to = to[0]; }
  if (to !== S.plot && S.min > 1140) return sim.float('Too near dark to set out. It’ll keep till morning', a);
  if (to === 'town') { const ev = events.onArrival(roadMins('town')); if (ev) return ev(); } return travel(to);
};
// By horse, from the livery or your own gate: anywhere to anywhere.
UI.travel = async () => { const own = S.animals.some((a) => a.t === 'horse'); const L = [[`Home, ${PLACES[S.plot].name}`, S.plot], ['The General Store', 'town'], ['The timber', 'timber'], ...S.neighbours.filter((n) => n.plot).map((n) => [`The ${fams(n.surname)}`, n.plot])].filter((q) => q[1] !== S.at); const i = await say(own ? S.active : 'rose', own ? 'Harness on. Where to?' : 'Take the bay. He knows every gate in the valley and he’ll stop at all of them unless you’re firm.', { ...(own ? { name: member(S.active).name, job: '' } : {}), choices: [...L.map((q) => q[0]), 'Stay here'] }); if (i >= L.length) return; if (L[i][1] !== S.plot && S.min > 1140) return sim.float('Too near dark to set out', active()); await travel(L[i][1], { leave: false }); };

// Everyone home, at once: for bedtime, and after a gathering.
export function homeNow() {
  sim.endTrips(true); G.gather = 0; const p = homePlot(), away = S.at !== S.plot, all = S.family.map((m) => m.id); for (const m of S.family) { m.trip = null; if (m.at !== S.plot || away) { m.at = S.plot; m.x = p.house[0] + R.range(-4, 4); m.z = p.house[1] + R.range(7.5, 9.5); } }
  if (away) { S.at = S.plot; G.fresh(); G.settle(); events.dressMuseum(); U.buildHud(); } else sim.populate(); void all;
}
// Everyone in town, neighbours and all, for a gathering.
export function gather() { sim.endTrips(true); G.gather = 1; switchTo('town', S.family.map((m) => m.id), [TOWN.green[0], TOWN.green[1] + 3]); }

// Take over someone who isn’t here. The one you leave behind makes their own way back.
export async function swapTo(id) {
  if (UI.busy || G.cine) return; const m = member(id), a = active(); if (m.trip) return sim.float(`${m.name} is on the road till ${st.clock(m.trip.back)}`, a);
  UI.busy = 1; G.cine = 1; U.showHud(); try { await U.fade(true, 0.6); const back = S.min + roadMins(S.plot); for (const k of crew()) { const q = member(k); q.at = 'road'; q.chore = q.chore === 'follow' ? 'auto' : q.chore; q.trip = { k: 'walk', d: S.day, back }; } S.active = id; S.at = m.at; G.fresh(); G.settle(); events.dressMuseum(); if (S.at === S.plot) sim.catchUp(Math.min(480, Math.max(0, S.min - (S.left ?? S.min))), []); S.left = undefined; const q = active(); q.stop(); q.work = null; G.rig.setFollow(q); G.rig.cut({ ...G.rig.v, x: q.x, y: q.y + 1.1, z: q.z, yaw: 0, ...G.rig.follow() }); G.rig.wantYaw = G.rig.yaw = 0; G.rig.release(0.1); U.buildHud(); snd('swap'); bus.emit('control', id); } finally { G.cine = 0; UI.busy = 0; U.showHud(); } await U.fade(false, 0.6);
}
import { bus } from './util.js';
void PLOTS;
