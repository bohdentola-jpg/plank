// Side quests at the practice field: thirteen kinds of challenge, all played with the real football rules.
import * as THREE from 'three';
import { UI } from '../ui.js';
import { Sound } from '../core/audio.js';
import { glyph, Input } from '../core/input.js';
import { MatchScene } from './match.js';
import { BASE, DEFENSE } from '../data/plays.js';
import { glowMat, mat, sph, tor, grp, bx, cyl } from '../gfx/kit.js';
import { $, clamp, Rng } from '../core/util.js';

const FG = BASE.at(-1);
const HOW = {
  catch: 'Pick any pass play. Complete it. Repeat.', deep: 'Pick a deep play and let it fly. The ball has to travel or be carried that far, in the air to a receiver.', rings: 'Each receiver has a ring. Throw when they reach the glowing spot and the ball will sail through.', broke: 'Juke, spin, truck, stiff-arm or hurdle. Every tackler you beat counts.', gauntlet: 'Weave through and reach the end zone. Sprint in the gaps.', coins: 'Run over everything shiny. If you get tackled, you pop back up, but the clock keeps ticking.', stops: 'You\'re on defense. Pick a defense, then hunt down the ball.', picks: 'You\'re on defense. They will throw every time. Swat it or steal it.', sack: 'You\'re on defense. They will pass every time. Get to the quarterback before the throw.', lats: 'Keep the ball alive. Pitch it to a teammate before you get tackled.', survive: 'Nobody has to score. Just don\'t get caught.', drive: 'Real football rules: four downs to move the sticks. Get in the end zone.', kicks: 'Start the meter, stop it for power, stop it again for accuracy.', return: 'Catch the kickoff and take it all the way back.',
};
const spread = (rng, F, n, z0, z1, roles = ['DL', 'LB', 'CB1', 'CB2', 'S']) => roles.slice(0, n).map((r, i) => [r, rng.range(-.7, .7) * F.W / 2 * (i % 2 ? 1 : .8) * (i % 2 ? 1 : -1), z0 + (z1 - z0) * (i + .5) / n]);
export function questScene(o) { // { world, quest, me, foe, onDone(win), onQuit, settings }
  const w = o.world, q = o.quest, F = { ...w.field, L: Math.min(w.field.L, 70), W: Math.min(w.field.W, 36) }, h = F.L / 2, rng = new Rng(Date.now()); let got = 0, left = q.tries ?? 1, time = q.time ?? 0, live = false, over = false, S, hudEl, rings = null, coins = [], drv = null, held = 0, lat = 0;
  const DEF = ['stops', 'picks', 'sack'].includes(q.type), OPEN = ['coins', 'broke', 'gauntlet', 'survive', 'lats'].includes(q.type), need = { drive: 1, return: 1, survive: 1 }[q.type] ?? q.n; const need1 = q.type === 'lats' ? 1 : need;
  const paint = () => { if (!hudEl) return; const v = q.type === 'coins' ? `${got} / ${need}` : q.type === 'survive' ? `${Math.max(0, q.time - held).toFixed(1)}s` : q.type === 'lats' ? `${lat} / ${q.n}` : q.type === 'drive' ? `${drv ? Math.max(0, Math.round(h - drv.z)) : q.yards} yd to go` : `${got} / ${need}`; const t = q.type === 'coins' ? `${Math.ceil(time)}s left` : `${Math.max(0, left)} ${left === 1 ? 'try' : 'tries'} left`; hudEl.querySelector('.n').textContent = v; hudEl.querySelector('.t').textContent = t; };
  const finish = win => { if (over) return; over = true; S.lock = true; Sound.sfx(win ? 'win' : 'lose'); if (win) { S.shout('QUEST COMPLETE!', q.title, '#5ff0c8', 2600); S.roar = 4; for (let i = 0; i < 6; i++) setTimeout(() => !S.exited && S.puffs.confetti(S.cl.x, S.cl.z, ['#ffcf3d', '#5ff0c8', '#ff5d8f', '#fff'], 50), i * 260); setTimeout(() => o.onDone(true), 2900); } else { S.shout('SO CLOSE!', '', '#ff8a7a', 1500); setTimeout(() => { UI.confirm('Try again?', `${q.txt} The practice field isn't going anywhere.`, 'Again!', 'Take a break').then(y => { if (y) { got = 0; held = 0; lat = 0; left = q.tries ?? 1; time = q.time ?? 0; drv = null; over = false; S.lock = false; S.done = false; next(); } else o.onDone(false); }); }, 1500); } };
  const lose = () => { left--; paint(); if (left <= 0) finish(false); else next(); };
  const next = () => {
    if (over) return; const m = S.m; live = true; S.star = null; m.phase = 'wait'; m.clearFlags(); clearProps(); paint(); S.cut = true;
    if (q.type === 'coins') { const ex = coins.filter(c => !c.r.got).length; for (let i = ex; i < Math.min(7, need - got); i++) addCoin(); }
    if (OPEN) {
      const z0 = q.type === 'coins' ? m.R?.H?.z ?? -h * .3 : q.type === 'survive' || q.type === 'lats' ? -h * .45 : -h + 10; const lv = clamp(w.i / 26); let D, M;
      if (q.type === 'coins') { D = [['LB', -F.W * .3, clamp(z0 + 16, -h, h - 2)], ['S', F.W * .3, clamp(z0 + 20, -h, h - 1)], ...(w.i > 8 ? [['CB1', 0, clamp(z0 + 24, -h, h)]] : [])]; M = []; }
      else if (q.type === 'broke') { D = spread(rng, F, 5, z0 + 7, h - 4); M = []; } else if (q.type === 'gauntlet') { D = spread(rng, F, 5, z0 + 9, h - 3, ['LB', 'CB1', 'CB2', 'S', 'DL']); M = [['C', 1.5, z0 + 3]]; }
      else if (q.type === 'survive') { D = [['LB', -5, z0 + 14], ['CB1', 7, z0 + 16], ...(lv > .4 ? [['S', 0, z0 + 22]] : [])]; M = []; } else { D = spread(rng, F, 5, z0 + 8, h - 6); M = [['X', -8, z0 - 1], ['Z', 8, z0 - 1], ['Q', -3.5, z0 - 3], ['C', 3, z0 + 1.5]]; }
      held = 0; lat = 0; m.free('H', 0, clamp(z0, -h + 3, h - 14), D, M); S.shout('GO!', '', '#ffcf3d', 700); Sound.sfx('whistle2'); return;
    }
    if (q.type === 'kicks') { const d = 6 + ((got + (q.tries - left)) * 3.4) % 20; m.setBall(h - d, 0); return; } if (q.type === 'return') { m.kickoff(1); return; }
    if (q.type === 'drive') { drv ??= { z: h - Math.min(q.yards, F.L - 4), down: 1, first: null }; m.setBall(drv.z, 0, drv.down); if (drv.first === null) drv.first = m.first; else m.first = drv.first; return; } if (DEF) { m.setBall(rng.range(0, 6), 1); return; } m.setBall(q.type === 'deep' ? -h + 14 : -8, 0);
  };
  const clearProps = () => { if (rings) { rings.forEach(r => S.three.remove(r.g)); rings = null; } S.m.pickups = coins.filter(c => !c.r.got).map(c => c.r); };
  const addCoin = () => { const c = q.item === 'coin' ? grp(cyl(.55, .55, .14, mat('#ffcf3d', { metalness: .6, roughness: .25, emissive: '#c98a14', emissiveIntensity: .4 }), 0, 0, 0, 28, { rx: Math.PI / 2 })) : q.item === 'sprinkle' ? grp(bx(.34, 1.3, .34, glowMat(rng.pick(['#ff5fa2', '#5ff0c8', '#ffe45f', '#8a5cff']), .5), 0, -.65, 0, { r: .16, rz: .5 })) : grp(new THREE.Mesh(new THREE.DodecahedronGeometry(.52, 0), mat('#ffb52e', { emissive: '#e07a10', emissiveIntensity: .35, flatShading: true }))); const r = { x: rng.range(-F.W / 2 + 2, F.W / 2 - 2), z: rng.range(-h + 3, h - 3) }; c.position.set(r.x, .95, r.z); S.three.add(c); coins.push({ r, g: c }); };
  const hooks = {
    start(s) {
      S = s; S.drawBoard(); hudEl = $(`<div class="goal"><h3>${q.title}</h3><p>${q.txt}</p><div style="display:flex;justify-content:space-between;align-items:baseline;gap:calc(20*var(--u))"><span class="n"></span><span class="t"></span></div></div>`); S.hud.el.append(hudEl); paint(); S.camOver = t => ({ p: new THREE.Vector3(Math.sin(t * .3) * 14, 8, -24), l: new THREE.Vector3(0, 1, 2) });
      const l = UI.layer(`<div class="modal" style="background:rgba(18,8,48,.35)"><div class="card pop"><h2>${q.title}</h2><p><b>${q.txt}</b><br>${HOW[q.type]}</p><div class="row c"><button class="btn" data-f="go">Let's go</button></div></div></div>`, { onPick: () => { UI.close(l); Sound.sfx('ok'); S.camOver = null; S.mode = 'play'; next(); } });
    },
    filter: b => q.type === 'kicks' ? [FG] : b.filter(p => !p.kick && (q.type === 'drive' || (q.type === 'deep' ? p.cat === 'deep' || p.cat === 'special' : !p.run && p.cat !== 'run'))),
    call(s) { if (q.type === 'kicks') { s.m.defPlay = DEFENSE[0]; s.m.choosePlay(FG, false); return true; } if (['picks', 'sack'].includes(q.type)) { const P = BASE.filter(p => ['mid', 'short', 'deep'].includes(p.cat) && (q.type === 'picks' || p.cat !== 'short')); s.m.aiOffCall = () => [rng.pick(P), rng.chance(.5)]; } return false; },
    event(e, s) {
      const m = s.m; if (over && !['td', 'fg'].includes(e.type)) return e.type === 'playover';
      if (e.type === 'lineup' && q.type === 'rings') { rings = []; m.pickups = []; for (const r of m.elig) { const p = m.R[r], pts = m.routes[r].filter(a => a.x !== undefined && !a.block); let a = p.set, tgt = null, sum = 0; for (const b of pts) { const L = Math.hypot(b.x - a.x, b.z - a.z); if (sum + L > 10) { const u = (10 - sum) / L; tgt = { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }; break; } sum += L; a = b; } tgt ??= { x: a.x, z: a.z }; const Q = { x: m.R.Q.set.x, z: m.R.Q.set.z - 3 }, k = .56, D = Math.hypot(tgt.x - Q.x, tgt.z - Q.z); if (D < 7) continue; const o2 = { ring: 1, x: Q.x + (tgt.x - Q.x) * k, z: Q.z + (tgt.z - Q.z) * k, y: 2.3 + D * .055, r: 2.1 }; const col = { X: '#ff6f9c', Z: '#4fd0ff', H: '#ffd84a', C: '#8dffb8' }[r]; const g = grp(tor(1.75, .15, glowMat(col, 1.3), 0, 0, 0, { seg: 44 })); g.position.set(o2.x, o2.y, o2.z); g.rotation.y = Math.atan2(tgt.x - Q.x, tgt.z - Q.z); const sp = tor(.8, .1, glowMat(col, 1.6), 0, 0, 0, { rx: Math.PI / 2 }); const gg = grp(g, sp); sp.position.set(tgt.x, .1, tgt.z); s.three.add(gg); rings.push({ g: gg, r: o2, ring: g }); m.pickups.push(o2); } return false; }
      if (e.type === 'ring' && q.type === 'rings') { got++; paint(); s.shout('THROUGH THE RING!', '', '#ffe14d', 900); }
      if (e.type === 'pickup') { got++; paint(); const c = coins.find(c => c.r === e.r); if (c) s.three.remove(c.g); coins = coins.filter(c => !c.r.got); if (got >= need) { finish(true); return false; } if (coins.length < Math.min(6, need - got)) { addCoin(); m.pickups = coins.map(c => c.r); } }
      if (e.type === 'broke' && e.p.team === 0 && q.type === 'broke') { got++; paint(); if (got >= need) setTimeout(() => finish(true), 500); }
      if (e.type === 'latcatch' && q.type === 'lats' && e.p.team === 0) { lat++; paint(); if (lat >= q.n) { got = 1; setTimeout(() => finish(true), 500); } }
      if (q.type === 'picks' && ['swat', 'int'].includes(e.type) && e.p.team === 0 && !e.p._cnt) { e.p._cnt = 1; got++; paint(); if (got >= need) setTimeout(() => finish(true), 900); }
      if (e.type === 'dead' && q.type === 'sack' && e.sack && e.p.team === 1) { got++; paint(); }
      if (e.type === 'dead' && OPEN && q.type !== 'broke') { return q.type === 'coins'; }
      if (e.type === 'catch' && e.p.team === 0) { if (q.type === 'catch') { got++; paint(); } if (q.type === 'deep') s._cz = m.los; }
      if (e.type === 'playover') { for (const p of m.squads.flat()) p._cnt = 0; if (over) return true; settle(e); return true; } return false;
    },
    update(dt, s) { const m = s.m, t = s.t; for (const c of coins) { c.g.rotation.y = t * 3; c.g.position.y = .95 + Math.sin(t * 4 + c.r.x) * .14; } if (rings) for (const r of rings) { r.ring.scale.setScalar(r.r.got ? 1.5 : 1 + Math.sin(t * 5) * .03); r.ring.visible = !r.r.got || Math.sin(t * 30) > 0; } if (over || s.mode !== 'play') return; if (q.type === 'coins' && live) { time -= dt; if (time <= 0) { live = false; finish(false); } paint(); } if (q.type === 'survive' && m.phase === 'live') { held += dt; paint(); if (held >= q.time) { m.phase = 'wait'; finish(true); } } },
    input(I) { if (q.type === 'coins' || q.type === 'survive' || q.type === 'gauntlet' || q.type === 'broke') { if (I.down.lateral) delete I.down.lateral; } },
    freeRun(m, hh) { if (q.type === 'survive' || q.type === 'coins' || q.type === 'lats') { hh.x = clamp(hh.x, -m.hw + .4, m.hw - .4); hh.z = clamp(hh.z, -m.L / 2 - m.EZ + 1, m.L / 2 + m.EZ - 1); return true; } return false; },
  };
  const settle = e => {
    if (q.type === 'catch' || q.type === 'rings') { left--; paint(); if (got >= need) return finish(true); if (left <= 0) return finish(false); return next(); }
    if (q.type === 'deep') { left--; if (S.m.fpass && (e.gain ?? 99) >= q.yards || e.td && S.m.fpass) got++; paint(); if (got >= need) return finish(true); return left <= 0 ? finish(false) : next(); }
    if (q.type === 'stops') { left--; if (!e.td && (e.turned || e.gain < q.max)) { got++; S.shout('STOPPED!', '', '#5ff0c8', 900); } paint(); if (got >= need) return finish(true); return left <= 0 ? finish(false) : next(); }
    if (q.type === 'picks' || q.type === 'sack') { left--; paint(); if (got >= need) return finish(true); return left <= 0 ? finish(false) : next(); }
    if (q.type === 'kicks') { left--; if (e.fg) got++; paint(); if (got >= need) return finish(true); return left <= 0 || got + left < need ? finish(false) : next(); }
    if (q.type === 'gauntlet' || q.type === 'return') { if (e.td && e.team === 0) got++; left--; paint(); if (got >= need) return finish(true); return left <= 0 ? finish(false) : next(); }
    if (q.type === 'broke') { left--; paint(); if (got >= need) return finish(true); return left <= 0 ? finish(false) : next(); } if (q.type === 'coins') return next(); if (q.type === 'survive' || q.type === 'lats') return lose();
    if (q.type === 'drive') { if (e.td) return e.team === 0 ? (got = 1, finish(true)) : (drv = null, lose()); if (e.turned) { drv = null; S.shout('TURNOVER!', '', '#ff8a7a'); return lose(); } const z = clamp(drv.z + (e.how === 'inc' ? 0 : e.gain), -h + 1, h - 1); if (z >= drv.first - .05) { drv = { z, down: 1, first: null }; S.shout('FIRST DOWN!', '', '#5ff0c8', 900); Sound.sfx('ding'); } else if (drv.down >= 4) { drv = null; S.shout('OUT OF DOWNS', '', '#ff8a7a'); return lose(); } else drv = { z, down: drv.down + 1, first: drv.first }; next(); }
  };
  return new MatchScene({ world: w, field: F, me: o.me, foe: o.foe, mode: 'drill', helmets: o.helmets, hooks, boardText: q.title.toUpperCase(), quitText: 'Leave the field', onQuit: o.onQuit, settings: o.settings, sim: { maxLive: q.type === 'coins' ? 90 : q.type === 'survive' ? q.time + 5 : 32 } });
}
// Free practice: any play, any spot, either side of the ball.
export function practiceScene(o) {
  const w = o.world, h = w.field.L / 2; let side = 0, z = -h * .4, S, el, n = 0; const next = () => { S.star = null; S.m.clearFlags(); S.cut = true; S.m.setBall(side === 0 ? z : -z, side); }; const paint = () => { el.innerHTML = `<h3>Practice</h3><p>${side ? 'Defense' : 'Offense'} &middot; Play ${n}</p><p style="display:grid;gap:calc(6*var(--u));margin:0"><span>${glyph('create')} Switch sides</span><span>${glyph('l2')} ${glyph('r2')} Move the ball</span></p>`; };
  const extra = b => { if (b === 'create') { side = 1 - side; } else if (b === 'l2' || b === 'r2') z = clamp(z + (b === 'r2' ? 10 : -10), -h + 2, h - 3); else return false; Sound.sfx('juke'); UI.close(S.pcl); paint(); next(); return true; };
  const wrap = (s, l) => { const f = l.onButton; l.onButton = b => extra(b) || f(b); };
  return new MatchScene({ world: w, me: o.me, foe: o.foe, mode: 'drill', helmets: o.helmets, boardText: 'PRACTICE', quitText: 'Leave practice', onQuit: o.onQuit, settings: o.settings, hooks: { start(s) { S = s; S.m.meter = [1, .3]; el = $('<div class="goal"></div>'); S.hud.el.append(el); paint(); S.mode = 'play'; S.drawBoard(); next(); }, shown: wrap, shownDef: wrap, event(e, s) { if (e.type === 'playover') { n++; paint(); s.m.meter[0] = Math.min(1, s.m.meter[0] + .4); next(); return true; } return false; } } });
}
