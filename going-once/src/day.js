// Auction day: arrive, peek in with a flashlight, bid against the regulars,
// and dig through whatever you win.
import * as THREE from 'three';
import { E } from './engine.js';
import { RNG, clamp, lerp, money, moneyShort, esc, plural, easeOut, easeInOut, easeOutBack, easeIn, easeOutBounce, isTouch, $ } from './util.js';
import { generateUnit, labelHint, topOf, settle, setBulb, unitValue, streetEstimate } from './unit.js';
import { DEFS, eyeball, tierOf, tierFor } from './items.js';
import { Auction } from './auction.js';
import { CAST } from './people.js';
import { buildModel } from './models.js';
import { disposeTree } from './kit.js';
import { buildDayScene, disposeScene, makeFlashlight, setAmbient } from './world.js';
import { S, save, addFound, slotsUsed, capacity, CHARM_LUCK } from './state.js';
import { sfx, ambience, vibrate } from './audio.js';
import { toast, panel, hint, fade, topbar, anchors, bubble, floatText, haul, timer, modal, closeModal, confetti } from './ui.js';
import { revealItem, ripCards, cardSheet, receipt } from './reveal.js';
import { nuggetScene } from './nugget.js';
import { cardTitle } from './cards.js';
import { inspectCar, carReveal } from './garageday.js';
import { carName } from './carcore.js';

const CASTMAP = Object.fromEntries(CAST.map((c) => [c.id, c]));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ENV = { driveup: 0.75, barn: 0.75, container: 0.75, indoor: 0.6, cage: 0.45, vault: 0.5, night: 0.3, warehouse: 0.5, hangar: 0.8, estate: 0.7, freeport: 0.75 };
const OUTDOOR = new Set(['driveup', 'barn', 'container', 'night', 'hangar', 'estate']);

// nudge the 3D picture up so the bottom panel doesn't cover it (phones)
export function syncShift() {
  const p = $('#panel');
  const wide = matchMedia('(min-width: 900px) and (min-aspect-ratio: 4/3)').matches;
  E.rig.shiftTarget = p.hidden || wide ? 0 : Math.round(p.offsetHeight * 0.42);
}
export function setPanel(html) {
  const p = panel(html);
  syncShift();
  return p;
}

// pointer helper bound to the canvas; returns an unbind fn
function bindPointer({ move, tap, down, up }) {
  const c = E.renderer.domElement;
  let start = null;
  const pd = (e) => {
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
    down?.(e);
    move?.(e, true);
  };
  const pm = (e) => move?.(e, !!start);
  const pu = (e) => {
    up?.(e);
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12 && performance.now() - start.t < 600) tap?.(e);
    start = null;
  };
  const pc = () => { start = null; up?.(); };
  c.addEventListener('pointerdown', pd);
  c.addEventListener('pointermove', pm);
  c.addEventListener('pointerup', pu);
  c.addEventListener('pointercancel', pc);
  c.addEventListener('pointerleave', pc);
  return () => {
    c.removeEventListener('pointerdown', pd);
    c.removeEventListener('pointermove', pm);
    c.removeEventListener('pointerup', pu);
    c.removeEventListener('pointercancel', pc);
    c.removeEventListener('pointerleave', pc);
    c.style.cursor = '';
  };
}

function propMeshes(props) {
  return props.filter((p) => !p.removed).map((p) => p.mesh);
}

function hitProp(props, x, y) {
  const rc = E.ray(x, y);
  const hits = rc.intersectObjects(propMeshes(props), true);
  for (const h of hits) {
    const rec = h.object.userData.prop;
    if (rec && !rec.removed) return { rec, point: h.point };
  }
  return null;
}

// ================================================================== the day
export async function auctionDay({ fac: baseFac, seed, entry = {}, onEnd }) {
  const rng = new RNG(seed);
  const heatK = entry.crowd === 'busy' ? 1.12 : entry.crowd === 'quiet' ? 0.88 : 1;
  const fac = { ...baseFac, heat: (baseFac.heat || 1) * heatK };
  const rumorAt = entry.rumor ? rng.int(0, 2) : -1;
  // your lucky charm nudges what's actually in there (not what anyone can see)
  const genFac = { ...baseFac, luck: baseFac.luck * (CHARM_LUCK[S.upgrades.charm] || 1), charm: CHARM_LUCK[S.upgrades.charm] || 1 };
  const units = [0, 1, 2].map((i) => generateUnit(genFac, seed * 31 + i * 977 + 5, i === rumorAt ? { theme: entry.rumor } : {}));
  const day = { fac, entry, rng, won: 0, spent: 0, found: 0, results: [] };

  await fade(true);
  hint(null);
  setPanel(null);
  const w = buildDayScene(fac, units, seed, { crowdIds: fac.npcs });
  day.w = w;
  E.setScene(w.scene);
  E.setEnvIntensity(ENV[w.fx.style] ?? 0.6);
  const flash = makeFlashlight(w.scene, S.upgrades.light);
  day.flash = flash;
  ambience(OUTDOOR.has(w.fx.style) ? 'outdoor' : 'indoor');
  const camZ = w.fx.cam?.z ?? 6;
  const camY = w.fx.cam?.y ?? 1.7;
  day.camZ = camZ;
  day.camY = camY;
  const first = w.lots[0].slot;
  w.crowd.gather(first, fac.npcs, { immediate: true, maxZ: camZ - 1.3 });
  // establishing shot: wide and a little high
  const xs = w.fx.slots.map((s) => s.x);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  if (camZ < 5) E.rig.set(V(first.x + 5.5, 2.3, camZ - 0.5), V(first.x, 1.1, 0.6), 54);
  else E.rig.set(V(midX + 3, camY + 1.6, camZ + 3.5), V(first.x, 1.0, 0), 50);
  topbar({ show: true, cash: S.cash, sub: `Day ${S.day}`, ctx: `<b>${esc(fac.short)}</b>${plural(units.length, 'unit')} today` });
  await fade(false);
  sfx('crowd');
  const auctHead = (v) => w.crowd.head('auct', v);
  bubble(auctHead, fac.garage
    ? rng.pick(['Three garages today, folks. Cars sold as-is. No keys, no warranties.', 'Gather round. Three lockups, a car in every one. Cash only.', 'Whatever\'s parked in there, you own it. Title or no title.'])
    : rng.pick(['Morning, folks. Three units today. Cash only, everything goes.', 'Alright, gather round. Three units, cash only.', 'Let\'s get started. Whatever\'s in there, you own it.']), 'auct', 3);
  await E.rig.to(...crowdView(first, day), 3.2, 50);

  let li = 0;
  for (; li < w.lots.length; li++) {
    const res = await runLot(day, w.lots[li], li);
    if (res === 'home') break;
  }
  // wrap up
  setPanel(null);
  timer.hide();
  haul.hide();
  hint(null);
  anchors.clear();
  await fade(true);
  ambience(null);
  disposeScene(w);
  onEnd?.(day);
}

// standing at the back of the crowd, looking over heads into the unit
function crowdView(slot, day) {
  const indoor = day.camZ < 5;
  return [V(slot.x + 0.2, indoor ? 2.35 : 2.6, day.camZ + (indoor ? 0 : 0.6)), V(slot.x, 0.95, -1.1)];
}

// ================================================================== one lot
async function runLot(day, lot, li) {
  const { w, rng, fac } = day;
  const { slot, unit, built } = lot;
  const total = w.lots.length;
  const pool = rng.shuffle(fac.npcs.slice());
  const nb = day.entry.crowd === 'busy' ? rng.int(4, 5) : day.entry.crowd === 'quiet' ? rng.int(2, 3) : rng.int(3, 4);
  const bidIds = pool.slice(0, Math.min(pool.length, nb));
  w.crowd.gather(slot, bidIds, { maxZ: day.camZ - 1.3 });
  topbar({ ctx: `<b>${esc(fac.short)}</b>Unit ${li + 1} of ${total} · ${unit.size.label}` });
  setPanel(null);
  if (li > 0) await E.rig.to(...crowdView(slot, day), 2.4, 50);
  await E.wait(0.4);

  // cut the lock, roll it up
  const auctHead = (v) => w.crowd.head('auct', v);
  w.crowd.pose('auct', 'point', 1);
  bubble(auctHead, rng.pick([`Unit ${unit.number}. Let's see what we got.`, `Number ${unit.number}. Cut it.`, `${unit.size.label}, unit ${unit.number}. Here we go.`]), 'auct', 2.2);
  await E.wait(0.9);
  const lock = slot.door.lock;
  sfx('snap');
  vibrate(12);
  const l0 = lock.position.clone();
  await E.tween(0.45, (k) => {
    lock.position.y = l0.y - k * (l0.y - 0.03);
    lock.rotation.z = k * 1.2;
  }, easeIn);
  sfx('thud');
  lock.userData.cut = true;
  lock.visible = false;
  await E.wait(0.2);
  sfx('door', slot.door.kind === 'roll' ? 1.4 : 0.9);
  if (slot.door.kind === 'swing' || slot.door.kind === 'vault') sfx('hinge');
  const peekPos = V(slot.x, (slot.floorY || 0) + 1.62, 1.55);
  const peekLook = V(slot.x, (slot.floorY || 0) + 0.75, -unit.size.d * 0.55 - 0.25);
  E.rig.to(peekPos, peekLook, 1.8, 52);
  await E.tween(1.4, (k) => slot.door.open(k), easeInOut);
  w.crowd.pose('auct', 'idle');

  // ---- preview
  const notes = unit.car ? await inspectCar(day, lot) : await preview(day, lot);

  // ---- bidding
  await E.rig.to(...crowdView(slot, day), 1.1, 50);
  const res = await bidding(day, lot, bidIds, notes);
  setPanel(null);
  if (res.winner === 'you') {
    await dig(day, lot, res.price);
  } else if (res.winner) {
    const after = await missed(day, lot, res, li === total - 1);
    if (after === 'home') return 'home';
    return 'next';
  } else {
    const after = await noSale(day, lot, li === total - 1);
    if (after === 'home') return 'home';
    return 'next';
  }
  if (li < total - 1) {
    const a = await between(day, li);
    if (a === 'home') return 'home';
  } else {
    await lastCall(day);
  }
  return 'next';
}

// ================================================================== preview
async function preview(day, lot) {
  const { w, flash } = day;
  const { unit, built, slot } = lot;
  const T = [20, 28, 36, 45][S.upgrades.time] || 20;
  const eye = S.upgrades.eye;
  const spotted = new Map();
  // The appraiser's eye is a nudge, not x-ray vision. Guesses are noisy,
  // stars get missed (and sometimes imagined), and the gut only knows what
  // anyone at the door could see.
  const eyeRng = new RNG(unit.seed + 77);
  let gut = null;
  if (eye >= 3) {
    const est = streetEstimate(unit, day.fac, { skill: 0.5 }, eyeRng);
    const bias = Math.exp(eyeRng.range(-0.6, 0.6));
    gut = [est * bias * eyeRng.range(0.45, 0.7), est * bias * eyeRng.range(1.45, 2.0)];
  }
  let left = T;
  let done = false;
  let aim = { x: E.w / 2, y: E.h * 0.45 };
  let dwell = { rec: null, t: 0 };
  setAmbient(w, 0.28);
  E.setEnvIntensity((ENV[w.fx.style] ?? 0.6) * 0.3);
  if (w.fx.lights.sun) w.fx.lights.sun.intensity = w.fx.lights.sunBase * 0.7;
  sfx('ui');
  flash.intensity = 0;
  E.tween(0.25, (k) => { flash.intensity = flash.userData.full * k; });
  timer.show(T);
  const totalProps = built.props.length;

  setPanel(`
      <div class="row spread" style="margin-bottom:10px"><div><span class="marker" style="font-size:24px">Unit ${esc(unit.number)}</span> <span class="muted">· ${unit.size.label}</span></div>
      <button class="btn primary" data-a="done">Ready to bid</button></div>
      <div class="notes"><h4></h4><ul></ul></div>`);
  $('#panel [data-a=done]').onclick = () => { sfx('ui'); done = true; };
  const render = () => {
    const list = [...spotted.values()];
    const lines = [];
    if (gut) lines.push(spotted.size >= Math.ceil(totalProps * 0.4) ? `<li class="gut">Gut says ${moneyShort(gut[0])}–${moneyShort(gut[1])}. Maybe.</li>` : '<li class="gut">Gut\'s still making up its mind…</li>');
    for (const r of list.slice(-5).reverse()) lines.push(`<li class="${r.cls === 'hot' ? 'hot' : ''}">${r.note}</li>`);
    if (!list.length) lines.push('<li>Point your light at stuff…</li>');
    $('#panel .notes h4').textContent = `Your notes · spotted ${spotted.size} of ${totalProps}`;
    $('#panel .notes ul').innerHTML = lines.join('');
    syncShift();
  };
  render();
  hint(isTouch() ? 'Drag your finger to shine the light around.' : 'Move the mouse to shine your light. Point at things to size them up.', 4200);

  const tagOf = (rec) => {
    const p = rec.data;
    let html, note, cls = '';
    if (p.kind === 'loose') {
      const def = DEFS[p.item.def];
      const guess = eyeball(def, day.fac.wealth) * Math.exp(eyeRng.range(-0.6, 0.55));
      const est = eye >= 1 ? ` <small>~${moneyShort(guess)}?</small>` : '';
      // spot a real variant about half the time; now and then get fooled
      const special = eye >= 2 && (p.item.variant ? eyeRng.chance(0.45) : def.v2 && eyeRng.chance(0.1));
      html = `${special ? '★ ' : ''}${esc(def.name)}${est}`;
      note = `${special ? '★ ' : ''}${esc(def.name)}${eye >= 1 ? ' ~' + moneyShort(guess) + '?' : ''}${special ? ' — might be special' : ''}`;
      if (special) cls = 'hot';
    } else {
      const lbl = p.label ? ` <span class="lbl">“${esc(p.label.replace('\n', ' '))}”</span>` : '';
      html = `${esc(p.name)}${lbl}${p.locked ? ' <small>locked</small>' : ''}`;
      note = `${esc(p.name)}${p.label ? ' “' + esc(p.label.replace('\n', ' ')) + '”' : ''}${p.locked ? ' — locked!' : ''}`;
      if (eye >= 2 && p.label) cls = eyeRng.chance(0.72) ? labelHint(p.label) : eyeRng.pick(['hot', 'cold', 'meh']);
      if (p.locked) cls = 'hot';
    }
    return { html, note, cls };
  };
  const spot = (rec) => {
    if (spotted.has(rec)) return;
    const t = tagOf(rec);
    spotted.set(rec, t);
    const wp = built.group.localToWorld(V(rec.x, rec.top + 0.06, rec.z));
    const elx = document.createElement('div');
    elx.className = 'tag fresh ' + t.cls;
    elx.innerHTML = t.html;
    anchors.add(elx, (v) => v.copy(wp), { parent: '#tags' });
    sfx('tick', t.cls === 'hot');
    render();
  };

  const unbind = bindPointer({
    move: (e) => {
      aim = { x: e.clientX, y: e.clientY - (e.pointerType === 'touch' ? 46 : 0) };
    },
    tap: (e) => {
      const h = hitProp(built.props, e.clientX, e.clientY - (e.pointerType === 'touch' ? 46 : 0));
      if (h) spot(h.rec);
    },
  });

  const cam = E.camera;
  const right = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
  await new Promise((resolve) => {
    const unhook = E.hook((dt) => {
      left -= dt;
      timer.set(Math.max(0, left));
      if (left <= 5 && Math.ceil(left) !== Math.ceil(left + dt)) sfx('tick', true);
      // look around a little toward the light
      const nx = clamp((aim.x / E.w - 0.5) * 2, -1, 1), ny = clamp((aim.y / E.h - 0.5) * 2, -1, 1);
      E.rig.offYaw += (-nx * 0.3 - E.rig.offYaw) * Math.min(1, dt * 2.5);
      E.rig.offPitch += (-ny * 0.14 - E.rig.offPitch) * Math.min(1, dt * 2.5);
      // aim the light
      const h = hitProp(built.props, aim.x, aim.y);
      if (h) {
        tgt.copy(h.point);
      } else {
        const rc = E.ray(aim.x, aim.y);
        tgt.copy(rc.ray.origin).addScaledVector(rc.ray.direction, 4);
      }
      flash.target.position.lerp(tgt, Math.min(1, dt * 14));
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      up.setFromMatrixColumn(cam.matrixWorld, 1);
      flash.position.copy(cam.position).addScaledVector(right, 0.22).addScaledVector(up, -0.18);
      // linger = spot it
      if (h && h.rec === dwell.rec) {
        dwell.t += dt;
        if (dwell.t > 0.32) spot(h.rec);
      } else dwell = { rec: h?.rec || null, t: 0 };
      if (left <= 0 || done) {
        unhook();
        resolve();
      }
    });
  });
  unbind();
  timer.hide();
  hint(null);
  if (left <= 0) sfx('knock');
  E.tween(0.5, (k) => {
    flash.intensity = flash.userData.full * (1 - k);
    E.rig.offYaw *= 1 - k;
    E.rig.offPitch *= 1 - k;
  });
  setAmbient(w, 1);
  E.setEnvIntensity(ENV[w.fx.style] ?? 0.6);
  if (w.fx.lights.sun) w.fx.lights.sun.intensity = w.fx.lights.sunBase;
  anchors.clear('#tags');
  return [...spotted.values()];
}

// ================================================================== bidding
async function bidding(day, lot, bidIds, notes) {
  const { w, rng, fac } = day;
  const { unit } = lot;
  const bidders = bidIds.map((id) => CASTMAP[id]).filter(Boolean);
  const auctHead = (v) => w.crowd.head('auct', v);
  const head = (id) => (v) => w.crowd.head(id, v);
  let out = false;
  let state = { price: 0, leader: null, calls: 0 };
  let auct = null;
  let chantT = 0;
  let resolveFn;
  const done = new Promise((r) => (resolveFn = r));
  let auctBubble = null;
  const say = (html, life = 2.2) => {
    auctBubble?.remove();
    auctBubble = bubble(auctHead, html, 'auct', life);
  };
  const nameOf = (id) => (id === 'you' ? 'You' : CASTMAP[id]?.name || id);

  const notesLine = notes.length ? notes.slice(0, 4).map((n) => n.note.replace(/<[^>]+>/g, '')).join(' · ') + (notes.length > 4 ? ` · +${notes.length - 4} more` : '') : 'You didn\'t spot much.';

  setPanel(`
      <div class="bid-top">
        <div><div class="bid-who"></div><div class="bid-amt"></div></div>
        <div class="your-cash">You have<br><b>${money(S.cash)}</b></div>
      </div>
      <div class="calls" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="bid-btns">
        <button class="btn" data-a="out">I'm out</button>
        <button class="btn primary big" data-a="bid"></button>
        <button class="btn" data-a="jump"></button>
      </div>
      <p class="muted small" style="margin:8px 0 0">${esc(notesLine)}</p>`);
  const P = $('#panel');
  const ui = { who: $('.bid-who', P), amt: $('.bid-amt', P), bid: $('[data-a=bid]', P), jump: $('[data-a=jump]', P), out: $('[data-a=out]', P) };
  ui.bid.onclick = () => place(auct.nextBid());
  ui.jump.onclick = () => place(auct.nextBid() + auct.inc * 2);
  ui.out.onclick = () => {
    sfx('ui');
    out = true;
    bubble(() => E.camera.position.clone().add(new THREE.Vector3(0, -0.4, -1.6).applyQuaternion(E.camera.quaternion)), 'I\'m out.', 'you', 1.4);
    render();
  };
  const render = () => {
    if (!auct) return;
    const next = auct.nextBid();
    const jump = next + auct.inc * 2;
    const lead = state.leader;
    const open = auct.state === 'open';
    const canBid = !out && open && lead !== 'you' && next <= S.cash;
    const canJump = !out && open && lead !== 'you' && jump <= S.cash;
    ui.who.innerHTML = state.price ? `High bid · <b>${esc(nameOf(lead))}</b>` : 'Asking';
    ui.amt.textContent = money(state.price || auct.openAsk);
    ui.amt.classList.toggle('you', lead === 'you');
    ui.bid.innerHTML = out ? 'You\'re out' : lead === 'you' ? 'You\'re high' : next > S.cash ? 'Can\'t afford' : `Bid <span class="amt">${money(next)}</span>`;
    ui.bid.disabled = !canBid;
    ui.jump.textContent = '+' + moneyShort(auct.inc * 3);
    ui.jump.setAttribute('aria-label', `Jump bid to ${money(jump)}`);
    ui.jump.disabled = !canJump;
    ui.out.disabled = out || !open;
    ui.out.textContent = out ? 'Watching' : 'I\'m out';
  };
  const place = (amt) => {
    if (!auct || out) return;
    unlockKeys();
    if (auct.playerBid(amt)) {
      sfx('bid', 1.25);
      vibrate(15);
    }
  };
  const unlockKeys = () => {};
  const key = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault();
      if (auct && state.leader !== 'you') place(auct.nextBid());
    }
  };
  addEventListener('keydown', key);

  auct = new Auction({
    unit, fac, bidders, seed: unit.seed + 13, playerCash: S.cash,
    onEvent: (ev) => {
      if (ev.type === 'ask') {
        say(esc(ev.line), 2.6);
        render();
      } else if (ev.type === 'bid') {
        state.price = ev.amount;
        state.leader = ev.who;
        if (ev.who === 'you') {
          floatText(E.camera.position.clone().add(new THREE.Vector3(0, -0.35, -1.6).applyQuaternion(E.camera.quaternion)), `You · ${money(ev.amount)}`);
          w.crowd.lookAt('auct', null);
          w.crowd.pose('auct', 'point', 0.6);
        } else {
          w.crowd.pose(ev.who, 'bid', 0.9);
          const bd = S.upgrades.read ? auct?.bidders.find((x) => x.id === ev.who) : null;
          const sweat = bd && ev.amount >= bd.max * 0.85;
          bubble(head(ev.who), `<span class="marker">${money(ev.amount)}</span>${sweat ? '<small class="sweat">sweating</small>' : ''}`, '', sweat ? 2.2 : 1.5);
          sfx('bid', 0.8 + rng.range(-0.08, 0.08));
          w.crowd.lookAt('auct', ev.who);
        }
        chantT = 0.7;
        render();
      } else if (ev.type === 'out') {
        w.crowd.pose(ev.who, 'out');
        bubble(head(ev.who), esc(ev.line), 'out', 1.6);
      } else if (ev.type === 'call') {
        say(`<span class="marker">${esc(ev.line)}</span>`, 1.5);
        sfx('knock');
      } else if (ev.type === 'sold') {
        say(`<span class="marker">SOLD!</span> ${ev.who === 'you' ? 'To the new face.' : 'To ' + esc(nameOf(ev.who)) + '.'}`, 2.6);
        sfx('gavel');
        vibrate(30);
        state.leader = ev.who;
        render();
        setTimeout(() => resolveFn({ winner: ev.who, price: ev.amount }), 1300);
      } else if (ev.type === 'pass') {
        say(esc(ev.line), 2.4);
        setTimeout(() => resolveFn({ winner: null, price: 0 }), 1400);
      }
    },
  });
  render();
  w.crowd.pose('auct', 'chant');
  await E.wait(0.5);
  auct.start();
  const unhook = E.hook((dt) => {
    auct.update(dt * (out ? 2.6 : 1));
    chantT -= dt;
    if (chantT <= 0 && auct.state === 'open' && state.price > 0 && auct.calls === 0 && auct.quiet > 0.6) {
      chantT = 99;
      say(esc(auct.chant()), 1.6);
    }
    // the going-once meter
    const segs = document.querySelectorAll('#panel .calls i');
    if (segs.length === 3 && auct.state === 'open' && state.price) {
      const q = auct.quiet, T = auct.timers;
      const a = clamp(q / T.once, 0, 1), b = clamp((q - T.once) / (T.twice - T.once), 0, 1), c = clamp((q - T.twice) / (T.sold - T.twice), 0, 1);
      segs[0].style.setProperty('--p', a);
      segs[1].style.setProperty('--p', b);
      segs[2].style.setProperty('--p', c);
    }
  });
  const res = await done;
  unhook();
  removeEventListener('keydown', key);
  w.crowd.pose('auct', 'idle');
  w.crowd.lookAt('auct', null);
  if (res.winner && res.winner !== 'you') {
    w.crowd.pose(res.winner, 'cheer');
    bubble(head(res.winner), esc(auct.winLine()), '', 1.8);
    for (const id of bidIds) if (id !== res.winner) w.crowd.pose(id, 'shrug');
  } else if (res.winner === 'you') {
    for (const id of bidIds) w.crowd.pose(id, 'shrug');
  }
  return res;
}

// ================================================================== lost it
async function missed(day, lot, res, last) {
  const { unit } = lot;
  const who = CASTMAP[res.winner];
  const items = [];
  for (const p of unit.props) {
    if (p.kind === 'loose') items.push(p.item);
    else items.push(...p.items);
  }
  items.sort((a, b) => b.value - a.value);
  const best = items[0];
  const worth = unitValue(unit);
  if (unit.car) {
    const c = unit.car;
    const v2 = c.value > res.price * 1.2 ? 'Ouch. That was a good one.' : c.value < res.price * 0.8 ? 'Dodged one there.' : 'About fair.';
    await E.wait(0.6);
    return new Promise((r) => {
      setPanel(`
      <div class="muted small">Sold to</div>
      <div class="marker" style="font-size:30px;line-height:1.05">${esc(who?.name || 'someone')} · ${money(res.price)}</div>
      <p style="margin:8px 0 12px">The ${esc(carName(c))} turned out to be worth about <b>${money(c.value)}</b>${c.legend ? ` — and it was a legend` : ''}. ${v2}</p>
      <div class="row">${last ? '<button class="btn primary grow" data-a="home">Head home</button>' : '<button class="btn primary grow" data-a="next">Next garage</button><button class="btn" data-a="home">Head home</button>'}</div>`);
      for (const b of document.querySelectorAll('#panel [data-a]')) b.onclick = () => { sfx('ui'); r(b.dataset.a); };
    });
  }
  const verdict = worth > res.price * 1.25 ? 'Ouch. That was a good one.' : worth < res.price * 0.8 ? 'Dodged one there.' : 'About fair.';
  await E.wait(0.6);
  return new Promise((r) => {
    setPanel(`
      <div class="muted small">Sold to</div>
      <div class="marker" style="font-size:30px;line-height:1.05">${esc(who?.name || 'someone')} · ${money(res.price)}</div>
      <p style="margin:8px 0 12px">Word is they found about <b>${money(worth)}</b> in there${best ? `, including ${/^[aeiou]/i.test(best.name) ? 'an' : 'a'} <b>${esc(best.name.toLowerCase())}</b>` : ''}. ${verdict}</p>
      <div class="row">${last ? '<button class="btn primary grow" data-a="home">Head home</button>' : '<button class="btn primary grow" data-a="next">Next unit</button><button class="btn" data-a="home">Head home</button>'}</div>`);
    for (const b of document.querySelectorAll('#panel [data-a]')) b.onclick = () => { sfx('ui'); r(b.dataset.a); };
  });
}

async function noSale(day, lot, last) {
  return new Promise((r) => {
    setPanel(`<div class="marker" style="font-size:26px">No sale.</div><p style="margin:6px 0 12px">Nobody bit. The owner gets one more month.</p>
      <div class="row">${last ? '<button class="btn primary grow" data-a="home">Head home</button>' : '<button class="btn primary grow" data-a="next">Next unit</button><button class="btn" data-a="home">Head home</button>'}</div>`);
    for (const b of document.querySelectorAll('#panel [data-a]')) b.onclick = () => { sfx('ui'); r(b.dataset.a); };
  });
}

async function between(day, li) {
  const { w } = day;
  const next = w.lots[li + 1];
  return new Promise((r) => {
    setPanel(`<div class="marker" style="font-size:24px">Truck's loaded.</div><p style="margin:6px 0 12px">The crowd's moved on to unit ${esc(next.unit.number)}.</p>
      <div class="row"><button class="btn primary grow" data-a="next">Catch up</button><button class="btn" data-a="home">Head home</button></div>`);
    for (const b of document.querySelectorAll('#panel [data-a]')) b.onclick = () => { sfx('ui'); r(b.dataset.a); };
  });
}

async function lastCall() {
  return new Promise((r) => {
    setPanel(`<div class="marker" style="font-size:24px">That's all for today.</div><p style="margin:6px 0 12px">Time to haul it home.</p>
      <div class="row"><button class="btn primary grow" data-a="home">Head home</button></div>`);
    $('#panel [data-a=home]').onclick = () => { sfx('ui'); r('home'); };
  });
}

// inside a unit the sky shouldn't light everything; the bulb does the work
function insideLight(w, on) {
  setAmbient(w, on ? 0.42 : 1);
  E.setEnvIntensity((ENV[w.fx.style] ?? 0.6) * (on ? 0.45 : 1));
}

// ================================================================== dig
async function dig(day, lot, price) {
  const { w, rng } = day;
  const { unit, built, slot } = lot;
  const props = built.props;
  S.cash -= price;
  S.stats.units++;
  S.stats.spent += price;
  day.won++;
  day.spent += price;
  save();
  topbar({ cash: S.cash });
  sfx('cash');
  // everyone else walks off to the next one
  const nextLot = w.lots[lot.idx + 1];
  if (nextLot) w.crowd.gather(nextLot.slot, day.w.crowd ? [...w.crowd.people.keys()].filter((k) => k !== 'auct') : [], { maxZ: day.camZ - 1.3 });

  const fy = slot.floorY || 0;
  const d = unit.size.d;
  const gz = built.group.position.z;
  const camFor = () => {
    const live = props.filter((p) => !p.removed);
    const zF = live.length ? Math.max(...live.map((p) => p.z + p.fd / 2)) : -d / 2;
    const zB = live.length ? Math.min(...live.map((p) => p.z - p.fd / 2)) : -d;
    const zc = Math.min(0.35, zF + 1.35);
    const lookZ = Math.min(zc - 1.0, (zF + zB) / 2);
    return [V(slot.x, fy + 1.78, zc + gz), V(slot.x, fy + 0.3, lookZ + gz)];
  };
  await E.wait(0.6);
  // up and over everyone's heads, then down into the unit
  await E.rig.to(V(slot.x, 2.8, 2.4), V(slot.x, 0.7, -d * 0.5), 1.0, 54);
  await E.rig.to(...camFor(), 1.1, 58);
  sfx('bulb');
  // flicker on
  for (const k of [0.4, 0, 0.8, 0.2, 1]) {
    setBulb(built.shell, k > 0, k * 0.8);
    await E.wait(0.07);
  }
  setBulb(built.shell, true, 0.95);
  insideLight(w, true);
  await E.wait(0.5);
  if (unit.car) {
    await carReveal(day, lot, price);
    await E.rig.to(...camFor(), 1.0, 58);
  }

  haul.show(price);
  let found = 0;
  const kept = [];
  const curb = { n: 0, value: 0 };
  let cardsTotal = 0;
  let fast = false;
  let busy = false;
  const leftCount = () => props.filter((p) => !p.removed).length;
  const addFoundValue = (v) => {
    found += v;
    day.found += v;
    if (haul.update(found, leftCount())) {
      sfx('cash');
      toast('<b>In the green!</b> You\'ve made your money back.', 'good', 2600);
      confetti(50);
    }
  };
  let digPanel = null;
  const renderPanel = () => {
    const n = leftCount();
    if (!digPanel || !document.contains(digPanel.sub)) {
      setPanel(`<div class="row spread"><div><span class="marker" style="font-size:22px">It's all yours.</span><div class="muted small" data-r="sub"></div></div>
        <button class="btn" data-a="fast">Open the rest</button></div>`);
      digPanel = { sub: $('#panel [data-r=sub]'), fast: $('#panel [data-a=fast]') };
      digPanel.fast.onclick = () => {
        sfx('ui');
        fast = true;
        renderPanel();
        runFast();
      };
    }
    digPanel.sub.textContent = n ? `Tap anything to open it · ${plural(n, 'thing')} left` : 'Empty.';
    digPanel.fast.hidden = n <= 2 && !fast;
    digPanel.fast.disabled = fast;
  };
  renderPanel();
  hint(isTouch() ? 'Tap a box to open it.' : 'Click a box to open it.', 3500);
  haul.update(0, leftCount());
  if (unit.car) {
    kept.push({ name: carName(unit.car), value: unit.car.value, isCarLine: true });
    addFoundValue(unit.car.value);
  }

  let resolveDone;
  const allDone = new Promise((r) => (resolveDone = r));

  const keep = (it) => {
    if (it.value < 10 && !it.special) {
      curb.n++;
      curb.value += it.value * (S.upgrades.yard ? 3 : 1);
    } else kept.push(it);
    addFound(it);
  };

  const presentPos = () => E.camera.position.clone().add(new THREE.Vector3(0, -0.1, -0.8).applyQuaternion(E.camera.quaternion));
  const popModel = async (it, from) => {
    const m = buildModel(it.model, it.mp);
    const bb = new THREE.Box3().setFromObject(m);
    const sz = bb.getSize(new THREE.Vector3());
    const s = Math.min(1.2, 0.26 / Math.max(sz.x, sz.y, sz.z));
    const cy = (bb.min.y + bb.max.y) / 2;
    m.children[0].position.y -= cy;
    m.scale.setScalar(s * 0.6);
    m.position.copy(from);
    w.scene.add(m);
    const ry = rng.range(-0.5, 0.5);
    const to = presentPos();
    await E.tween(fast ? 0.32 : 0.55, (k, raw) => {
      m.position.lerpVectors(from, to, k);
      m.position.y += Math.sin(raw * Math.PI) * 0.22;
      m.rotation.y = ry + raw * 2.6;
      m.scale.setScalar(s * (0.6 + 0.4 * k));
    }, easeOut);
    // keep it turning while it's in front of you
    m.userData.spin = E.hook((dt) => { m.rotation.y += dt * 0.9; });
    return m;
  };
  const flyAway = (m) => {
    m.userData.spin?.();
    const p0 = m.position.clone();
    const s0 = m.scale.x;
    const dest = E.camera.position.clone().add(new THREE.Vector3(0.55, -0.7, -0.6).applyQuaternion(E.camera.quaternion));
    return E.tween(0.3, (k) => {
      m.position.lerpVectors(p0, dest, k);
      m.scale.setScalar(s0 * (1 - k * 0.85));
    }, easeIn).then(() => {
      w.scene.remove(m);
      disposeTree(m);
    });
  };

  // one item comes out
  const handleItem = async (it, from, existingMesh = null) => {
    const m = existingMesh || (await popModel(it, from));
    if (existingMesh) {
      const y0 = m.position.y;
      await E.tween(0.35, (k) => { m.position.y = y0 + Math.sin(k * Math.PI) * 0.15; }, easeOut);
    }
    const anchorPos = existingMesh ? from.clone().setY(from.y + 0.3) : m.position.clone().setY(m.position.y + 0.12);
    if (it.special === 'sleeper') {
      const envK = (ENV[w.fx.style] ?? 0.6) * 0.45;
      await nuggetScene({
        w, m, it, anchorPos,
        mood: (k) => {
          setAmbient(w, 0.42 * k);
          E.setEnvIntensity(envK * Math.max(0.15, k));
          setBulb(built.shell, true, 0.95 * Math.max(0.1, k));
        },
      });
      S.stats.nuggets = (S.stats.nuggets || 0) + 1;
      keep(it);
      addFoundValue(it.value);
    } else if (it.special === 'cards') {
      const choice = await revealItem(it, { headline: 'Cards!', buttons: [{ label: 'Flip through them', cls: 'primary', value: 'rip' }] });
      void choice;
      const res = await ripCards(it.cardList, { title: it.name, sub: plural(it.cardList.length, 'card') });
      takeCards(it.cardList);
      cardsTotal += res.total;
      kept.push({ name: `${it.name} (${it.cardList.length} cards)`, value: res.total, isCardLine: true });
      addFound(it);
      addFoundValue(res.total);
    } else if (it.special === 'wax' || it.special === 'pack') {
      const choice = await revealItem(it, {
        value: it.sealed,
        headline: 'Sealed!',
        buttons: [{ label: `Keep it sealed · ${money(it.sealed)}`, cls: '', value: 'keep' }, { label: 'Rip it open', cls: 'primary', value: 'rip' }],
      });
      if (choice === 'rip') {
        const res = await ripCards(it.cardList, { title: it.name, sub: `${plural(it.cardList.length, 'card')} · sealed value was ${money(it.sealed)}`, sealed: true });
        takeCards(it.cardList);
        cardsTotal += res.total;
        kept.push({ name: `${it.name}, ripped`, value: res.total, isCardLine: true });
        addFound(it);
        addFoundValue(res.total);
        S.stats.cardsPulled += it.cardList.length;
      } else {
        it.value = it.sealed;
        keep(it);
        addFoundValue(it.value);
      }
    } else if (it.special === 'slab') {
      const card = it.cardList[0];
      await revealItem(it, { value: card.value, headline: 'Graded card', buttons: [{ label: 'Look closer', cls: 'primary', value: 'look' }] });
      card.slab = true;
      await cardSheet(card);
      takeCards([card]);
      cardsTotal += card.value;
      kept.push({ name: cardTitle(card) + ' (graded)', value: card.value, isCardLine: true });
      addFound(it);
      addFoundValue(card.value);
    } else {
      const tier = tierOf(it.value);
      // what deserves a close look depends on what you paid: a $60 lamp is a find in a
      // $300 unit, not in a $30,000 one. Anything $2,000+ always gets the full treatment.
      const bar = Math.max(50, price * 0.06);
      if (tier >= 4 || (it.value >= bar && (tier >= 3 || !fast))) {
        await revealItem(it, { tier: tierFor(it.value, price) });
      } else {
        floatText(anchorPos, `+${money(it.value)}<small>${esc(it.name)}</small>`);
        sfx(it.value >= 10 ? 'coin' : 'thud');
        await E.wait(fast ? 0.18 : 0.5);
      }
      keep(it);
      addFoundValue(it.value);
    }
    if (!existingMesh) await flyAway(m);
  };

  const takeCards = (cards) => {
    for (const c of cards) {
      if (c.value >= 1 || c.slab) S.cards.push(c);
      else {
        S.bulk.n++;
        S.bulk.value = Math.round((S.bulk.value + c.value) * 100) / 100;
      }
    }
    save();
  };

  const removeProp = async (rec) => {
    rec.removed = true;
    const m = rec.mesh;
    const s0 = m.scale.x;
    await E.tween(0.3, (k) => {
      m.scale.setScalar(s0 * (1 - k));
      if (rec.blob) rec.blob.material.opacity = 0.55 * (1 - k);
    }, easeIn);
    m.parent?.remove(m);
    if (rec.blob) rec.blob.parent?.remove(rec.blob);
    disposeTree(m);
    const moves = settle(props);
    if (moves.length) {
      await E.tween(0.32, (k) => { for (const mv of moves) mv.p.mesh.position.y = lerp(mv.from, mv.to, k); }, easeOutBounce);
      sfx('thud');
      for (const mv of moves) {
        if (mv.to < 0.01 && !mv.p.blob) {
          // add a shadow now that it sits on the floor
        }
      }
    }
    E.rig.to(...camFor(), 0.9, 58);
  };

  const openProp = async (rec) => {
    if (busy || rec.removed) return;
    busy = true;
    hint(null);
    const p = rec.data;
    const wp = built.group.localToWorld(V(rec.x, rec.top, rec.z));
    if (p.kind === 'loose') {
      await handleItem(p.item, wp, rec.mesh);
      for (const it of rec.extra || []) await handleItem(it, wp.clone());
      await removeProp(rec);
    } else {
      if (p.locked) await crackSafe(rec);
      sfx(rec.mesh.userData.sound || 'rustle');
      const open = rec.mesh.userData.open;
      if (open) await E.tween(fast ? 0.3 : 0.55, (k) => open(k), easeOut);
      await E.wait(fast ? 0.05 : 0.15);
      const items = [...p.items, ...(rec.extra || [])];
      for (const it of items) {
        await handleItem(it, wp.clone().setY(wp.y - 0.05));
      }
      if (!items.length) {
        floatText(wp, 'Empty');
        await E.wait(0.4);
      }
      await removeProp(rec);
    }
    renderPanel();
    haul.update(found, leftCount());
    busy = false;
    if (!leftCount()) resolveDone();
  };

  const crackSafe = async (rec) => {
    if (S.upgrades.lock) {
      sfx('drill', 0.5);
      hint('Locksmith kit. Click… click… open.', 1500);
      await E.wait(0.9);
      return;
    }
    await new Promise((res) => {
      let prog = 0, holding = false;
      setPanel(`<div class="marker" style="font-size:24px">It's a safe.</div><p class="small muted" style="margin:4px 0 10px">Hold the button to drill the lock.</p>
        <button class="btn primary big" data-a="drill" style="width:100%;position:relative;overflow:hidden"><span style="position:relative;z-index:1">Hold to drill</span><i style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(0,0,0,.18)"></i></button>`);
      const b = $('#panel [data-a=drill]');
      const bar = b.querySelector('i');
      const on = (e) => { e.preventDefault(); holding = true; b.setPointerCapture?.(e.pointerId); };
      const off = () => { holding = false; };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); holding = true; } });
      b.addEventListener('keyup', off);
      let sndT = 0;
      const unhook = E.hook((dt) => {
        if (holding) {
          prog += dt / 2.6;
          sndT -= dt;
          if (sndT <= 0) { sfx('drill', 0.22); sndT = 0.2; }
          E.rig.shake = 0.012;
          rec.mesh.position.x = rec.x + (Math.random() - 0.5) * 0.01;
        }
        bar.style.width = clamp(prog, 0, 1) * 100 + '%';
        if (prog >= 1) {
          unhook();
          rec.mesh.position.x = rec.x;
          sfx('snap');
          vibrate(40);
          res();
        }
      });
    });
    renderPanel();
  };

  const runFast = async () => {
    while (leftCount()) {
      if (busy) { await E.wait(0.1); continue; }
      const live = props.filter((p) => !p.removed).sort((a, b) => b.y - a.y || b.z - a.z);
      await openProp(topOf(live[0]));
    }
  };

  const unbind = bindPointer({
    move: (e) => {
      if (e.pointerType !== 'mouse') return;
      const h = hitProp(props, e.clientX, e.clientY);
      E.renderer.domElement.style.cursor = h ? 'pointer' : '';
    },
    tap: (e) => {
      if (busy || fast) return;
      const h = hitProp(props, e.clientX, e.clientY);
      if (!h) return;
      const top = topOf(h.rec);
      if (top !== h.rec) toast('Something\'s stacked on top. Starting there.', '', 1600);
      openProp(top);
    },
  });

  if (!props.length) resolveDone();
  await allDone;
  unbind();
  await E.wait(0.6);
  haul.hide();
  setPanel(null);
  // the receipt
  const r = await receipt({ facName: day.fac.name, unitNo: unit.number, sizeLabel: unit.size.label, paid: price, kept, curb, cardsTotal });
  // load the truck
  S.cash += curb.value;
  for (const it of kept) {
    if (it.isCardLine || it.isCarLine) continue;
    S.items.push({ ...it, from: day.fac.short, day: S.day });
  }
  if (unit.car) {
    S.cars.push({ ...unit.car, from: day.fac.short, day: S.day, paid: price });
    S.stats.cars = (S.stats.cars || 0) + 1;
  }
  S.stats.earned += curb.value;
  const profit = r.profit;
  if (S.stats.bestProfit == null || profit > S.stats.bestProfit) S.stats.bestProfit = Math.round(profit);
  day.results.push({ unit: unit.number, paid: price, found: r.found });
  save();
  topbar({ cash: S.cash });
  if (slotsUsed() > capacity()) toast('Your unit\'s over capacity. Sell some stuff before the next auction.', 'bad', 4000);
  else if (S.cars.length > S.bays) toast('No room in your garage. Sell a car before the next auction.', 'bad', 4000);
  // back out to the aisle
  insideLight(w, false);
  setBulb(built.shell, true, 0.6);
}
