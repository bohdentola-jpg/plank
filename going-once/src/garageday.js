// Going Once × Midnight Frequency: the garage half of an auction day.
// Before the bidding you walk round the car and check what you can: every
// part you look at goes on your appraisal. Win it, and it fires up.
import * as THREE from 'three';
import { E } from './engine.js';
import { clamp, lerp, money, moneyShort, esc, easeInOut, el, $, isTouch } from './util.js';
import { S } from './state.js';
import { sfx, vibrate } from './audio.js';
import { hint, timer, anchors, modal, confetti } from './ui.js';
import { CAR_PARTS, PART_BY_ID, CAR_BY_ID, carName, legendOf } from './carcore.js';
import { setPanel, ENV, syncShift } from './day.js';
import { setAmbient } from './world.js';
import { setBulb } from './unit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHORT = { body: 'Paint', engine: 'Engine', drive: 'Gearbox', interior: 'Interior', wheels: 'Tires', miles: 'Miles', mods: 'Trunk', papers: 'Glovebox' };
const TIER_WORD = ['Lemon', 'Fair car', 'Good car', 'Great car', 'Jackpot!'];

function gspots() {
  let g = $('#gspots');
  if (!g) {
    g = el('div', '');
    g.id = 'gspots';
    $('#tags').after(g);
  }
  return g;
}

// height of the body's top line a distance u back from the front bumper
function topAt(b, u) {
  const t = b.top;
  for (let i = 1; i < t.length; i++) {
    if (u <= t[i][0]) return lerp(t[i - 1][1], t[i][1], (u - t[i - 1][0]) / Math.max(1e-6, t[i][0] - t[i - 1][0]));
  }
  return t[t.length - 1][1];
}

// where each part is, and where you'd stand to look at it (unit coordinates)
function partSpots(car, ceil) {
  const b = CAR_BY_ID[car.data.id].body;
  const { L, W } = car;
  const dm = car.handle.dims;
  const cx = car.x, front = car.z + L / 2;
  const zu = (u) => front - u;
  const cowl = b.cowl, deck = b.deck;
  const belt = topAt(b, cowl);
  const hood = topAt(b, cowl * 0.45);
  const side = cx + W / 2;
  const tx = dm.track / 2;
  const trunkU = (deck + L) / 2;
  return {
    body: { at: V(side + 0.02, topAt(b, L * 0.55) * 0.78, zu(L * 0.55)), cam: V(side + 0.62, 1.45, front + 1.55), look: V(cx + 0.2, 0.62, car.z) },
    engine: { at: V(cx - 0.1, hood + 0.05, zu(cowl * 0.42)), cam: V(cx + 0.3, hood + 1.0, front + 0.7), look: V(cx, hood - 0.12, zu(cowl * 0.55)) },
    drive: { at: V(cx - 0.35, 0.16, zu(-0.05)), cam: V(cx + 0.5, 0.34, front + 1.0), look: V(cx, 0.08, zu(dm.uF + 0.7)) },
    interior: { at: V(side + 0.02, belt + 0.18, zu(cowl + 0.85)), cam: V(side + 0.42, belt + 0.72, zu(cowl + 0.2)), look: V(cx - 0.15, belt - 0.15, zu(cowl + 0.95)) },
    wheels: { at: V(cx + tx + 0.06, dm.wheelR * 2 + 0.06, zu(dm.uF)), cam: V(side + 0.5, 0.6, zu(dm.uF) + 1.05), look: V(cx + tx, dm.wheelR, zu(dm.uF)) },
    miles: { at: V(cx - 0.32, belt + 0.22, zu(cowl + 0.15)), cam: V(cx - 0.05, belt + 0.5, zu(cowl) + 0.5), look: V(cx - 0.28, belt - 0.02, zu(cowl + 0.45)) },
    papers: { at: V(cx + 0.36, belt + 0.12, zu(cowl + 0.1)), cam: V(cx + 0.55, belt + 0.48, zu(cowl) + 0.45), look: V(cx + 0.32, belt - 0.06, zu(cowl + 0.35)) },
    mods: { at: V(cx, topAt(b, trunkU) + 0.04, zu(trunkU)), cam: V(cx + 0.3, Math.min(ceil - 0.22, 2.3), zu(deck) + 0.2), look: V(cx, topAt(b, trunkU) - 0.15, zu(L - 0.15)) },
  };
}

// props you'd be standing inside of while looking: hide them for a moment
function hideNear(props, p) {
  const hid = [];
  for (const r of props) {
    if (r.removed || !r.mesh.visible) continue;
    if (Math.abs(p.x - r.x) < r.fw / 2 + 0.3 && Math.abs(p.z - r.z) < r.fd / 2 + 0.3 && p.y < r.top + 0.4) {
      r.mesh.visible = false;
      hid.push(r);
    }
  }
  return () => { for (const r of hid) r.mesh.visible = true; };
}

// ================================================================== inspection
export async function inspectCar(day, lot) {
  const { w, flash } = day;
  const { unit, built, slot } = lot;
  const car = built.car;
  const C = unit.car;
  const spec = CAR_BY_ID[C.id];
  const lines = Object.fromEntries(C.lines.map((l) => [l.id, l]));
  const T = [20, 28, 36, 45][S.upgrades.time] || 20;
  const cost = [4, 3.6, 3.2, 2.8][S.upgrades.eye] || 4;
  const spots = partSpots(car, unit.size.h);
  const toW = (v) => built.group.localToWorld(v.clone());
  const fy = slot.floorY || 0;
  const home = [V(slot.x + 0.35, fy + 1.7, 1.75), toW(V(car.x, 0.7, car.z + 0.4))];
  const checked = new Map();
  let left = T, done = false, busy = false, shown = 0;
  lot.inspected = checked;

  // the manager flips the lights on for the car people
  setAmbient(w, 0.45);
  E.setEnvIntensity((ENV[w.fx.style] ?? 0.6) * 0.5);
  setBulb(built.shell, true, 0.55);
  flash.intensity = 0;
  E.tween(0.25, (k) => { flash.intensity = flash.userData.full * 0.8 * k; });
  E.rig.to(...home, 0.9, 50);
  sfx('ui');
  timer.show(T);

  setPanel(`
    <div class="row spread" style="margin-bottom:6px;align-items:flex-start">
      <div><div class="gc-make">${spec.year} ${esc(spec.make)} · Class ${spec.cls}</div><div class="marker gc-model">${esc(spec.model)}</div></div>
      <button class="btn primary" data-a="done">Ready to bid</button>
    </div>
    <div class="gc-look"><span>Your appraisal</span><b data-r="look">$0</b><small data-r="n"></small></div>
    <div class="gparts"></div>
    <p class="muted small" style="margin:6px 0 0">Clean ones go for about ${money(C.market)}. Each look costs ${cost} seconds.</p>`);
  const P = $('#panel');
  $('[data-a=done]', P).onclick = () => { sfx('ui'); done = true; };
  const grid = $('.gparts', P);
  const chips = {};
  for (const p of CAR_PARTS) {
    const c = el('button', 'gp', `<b>${SHORT[p.id]}</b><span>?</span><em></em>`);
    c.onclick = () => inspect(p.id);
    grid.appendChild(c);
    chips[p.id] = c;
  }
  const lookEl = $('[data-r=look]', P), nEl = $('[data-r=n]', P);
  const total = () => [...checked.values()].reduce((s, l) => s + l.value, 0);
  const render = () => {
    nEl.textContent = `${checked.size} of ${CAR_PARTS.length} checked`;
    for (const [id, l] of checked) {
      const c = chips[id];
      if (c.classList.contains('on')) continue;
      c.classList.add('on');
      c.disabled = true;
      $('span', c).textContent = l.grade.length > 16 ? l.grade.split(',')[0] + (l.grade.includes(',') ? ' +' : '') : l.grade;
      $('em', c).textContent = '+' + moneyShort(l.value);
      c.title = l.note;
    }
    for (const c of Object.values(chips)) if (!c.classList.contains('on')) c.disabled = left <= 0.05 || busy;
    syncShift();
  };
  // count the appraisal up to the new total
  const tick = () => {
    const from = shown, to = total();
    shown = to;
    E.tween(0.6, (k) => { lookEl.textContent = money(Math.round(lerp(from, to, k))); });
  };
  render();
  hint(isTouch() ? 'Tap a part of the car to check it.' : 'Click a part of the car to check it.', 4200);

  // hotspots on the car itself
  const layer = gspots();
  const dots = {};
  for (const p of CAR_PARTS) {
    const b = el('button', 'gspot', `<i></i><span>${SHORT[p.id]}</span>`);
    b.setAttribute('aria-label', p.verb);
    b.onclick = () => inspect(p.id);
    const wp = toW(spots[p.id].at);
    dots[p.id] = anchors.add(b, (v) => v.copy(wp), { parent: '#gspots' });
  }
  const showDots = (on) => { layer.classList.toggle('off', !on); };

  const inspect = async (id) => {
    if (busy || done || checked.has(id) || left <= 0.05) return;
    busy = true;
    render();
    showDots(false);
    hint(null);
    const sp = spots[id];
    const restore = hideNear(built.props, sp.cam);
    sfx('whoosh');
    flash.target.position.copy(toW(sp.at));
    await E.rig.to(toW(sp.cam), toW(sp.look), 0.75, 50);
    flash.position.copy(E.camera.position);
    if (['engine', 'mods', 'interior', 'papers'].includes(id)) sfx('clunk');
    const pill = el('div', 'gcheck', `${esc(PART_BY_ID[id].verb)}…<i></i>`);
    const anc = anchors.add(pill, (v) => v.copy(toW(sp.at)), { parent: '#bubbles' });
    const bar = $('i', pill);
    const l0 = left, spend = Math.min(cost, left);
    await E.tween(1.15, (k) => {
      bar.style.width = k * 100 + '%';
      left = l0 - spend * k;
      timer.set(Math.max(0, left));
    });
    anc.remove();
    const line = lines[id];
    checked.set(id, line);
    const good = line.value >= C.market * PART_BY_ID[id].share * 0.8 || (id === 'mods' && C.mods.length) || C.papers === 'legend' && id === 'papers';
    sfx('tick', good);
    if (C.papers === 'legend' && id === 'papers') { sfx('reveal', 3); vibrate(30); }
    const card = el('div', 'gfind' + (good ? ' good' : line.value < C.market * PART_BY_ID[id].share * 0.25 && id !== 'mods' ? ' bad' : ''),
      `<b>${esc(PART_BY_ID[id].name)} · ${esc(line.grade)}</b><small>${esc(line.note)}</small><em>+${money(line.value)}</em>`);
    // anchored to the part, but never tucked up under the timer on short screens
    const wrap = el('div', 'gfind-at');
    wrap.appendChild(card);
    const ac = anchors.add(wrap, (v) => v.copy(toW(sp.at)), { parent: '#bubbles' });
    const tm = $('#timer');
    const unclamp = E.hook(() => {
      const minY = (tm && !tm.hidden ? tm.getBoundingClientRect().bottom : 0) + 10;
      const over = minY - ((parseFloat(wrap.style.top) || 0) - card.offsetHeight * 1.15);
      card.style.top = over > 0 ? over + 'px' : '0px';
    });
    tick();
    render();
    await E.wait(1.5);
    unclamp();
    ac.remove();
    restore();
    if (!done && left > 0.05) {
      await E.rig.to(...home, 0.6, 50);
      showDots(true);
    }
    // dots already checked go quiet
    dots[id].el.classList.add('done');
    busy = false;
    render();
  };

  await new Promise((resolve) => {
    const aimAt = toW(V(car.x, 0.7, car.z + 0.6));
    const unhook = E.hook((dt) => {
      flash.position.copy(E.camera.position);
      if (!busy) {
        flash.target.position.lerp(aimAt, Math.min(1, dt * 4));
        left -= dt;
        timer.set(Math.max(0, left));
        if (left <= 5 && Math.ceil(left) !== Math.ceil(left + dt)) sfx('tick', true);
      }
      if (!busy && (left <= 0 || done)) {
        unhook();
        resolve();
      }
    });
  });
  timer.hide();
  hint(null);
  if (left <= 0) sfx('knock');
  anchors.clear('#gspots');
  layer.classList.remove('off');
  E.tween(0.5, (k) => { flash.intensity = flash.userData.full * 0.8 * (1 - k); });
  setAmbient(w, 1);
  E.setEnvIntensity(ENV[w.fx.style] ?? 0.6);
  setBulb(built.shell, false);
  const look = total();
  const notes = [{ note: checked.size ? `Your look: ${money(look)} from ${checked.size} of ${CAR_PARTS.length} parts` : `${carName(C)}, unchecked`, cls: '' }];
  for (const l of [...checked.values()].sort((a, b) => b.value - a.value).slice(0, 3)) notes.push({ note: `${SHORT[l.id]}: ${l.grade}`, cls: '' });
  return notes;
}

// ================================================================== you won it
// It fires up, you see everything you didn't check, and then it rolls out
// onto the lot so you can get at the rest of the garage.
/** The card you get when the car's yours: every part, what it's worth, what you missed. */
export function carCardHTML(C, { legend = null, tier = 2, inspected = new Map(), price = 0 } = {}) {
  const spec = CAR_BY_ID[C.id];
  return `
        <span class="tier">${legend ? 'Legend!' : TIER_WORD[tier]}</span>
        <div class="cc-make">${spec.year} ${esc(spec.make)} · Class ${spec.cls}</div>
        <div class="name">${esc(spec.model)}</div>
        ${legend ? `<p class="cc-legend">This is <b>${esc(legend.name)}</b>'s car. ${esc(legend.title)}. The pink slip's in the glovebox, signed.</p>` : ''}
        <div class="cc-lines">${C.lines.map((l) => `
          <div class="cc-line${inspected.has(l.id) ? '' : ' new'}"><span class="cc-n">${esc(PART_BY_ID[l.id].name)}</span><span class="cc-g">${esc(l.grade)}<small>${esc(l.note)}</small></span><span class="cc-v">${money(l.value)}</span></div>`).join('')}
        </div>
        <div><span class="pricetag">${money(C.value)}</span></div>
        <p class="muted small" style="margin:6px 0 0">${inspected.size < CAR_PARTS.length ? 'Highlighted: what you didn\'t get to check. ' : ''}You paid ${money(price)} for the lot.</p>
        <div class="foot"><button class="btn primary big">Pull it out</button></div>`;
}

export async function carReveal(day, lot, price) {
  const { w } = day;
  const { unit, built, slot } = lot;
  const car = built.car;
  const C = unit.car;
  const spec = CAR_BY_ID[C.id];
  const toW = (v) => built.group.localToWorld(v.clone());
  const front = car.z + car.L / 2;
  const legend = legendOf(C);
  await E.rig.to(toW(V(car.x + car.W / 2 + 0.35, 0.72, front + 2.0)), toW(V(car.x - 0.1, 0.55, car.z + 0.2)), 1.0, 46);
  sfx('rev', { D: 0.3, C: 0.5, B: 0.7, A: 0.85, S: 1 }[spec.cls] ?? 0.5);
  await E.wait(0.5);
  car.handle.setLights(1, 1, 0);
  // idle shake
  let t = 0;
  const unshake = E.hook((dt) => {
    t += dt;
    const k = t < 0.35 ? 2.2 : 1;
    car.handle.body.position.y = -car.handle.dims.rideLower + Math.sin(t * 61) * 0.0016 * k;
    car.handle.body.rotation.z = Math.sin(t * 23) * 0.0025 * k;
  });
  E.rig.shake = 0.006;
  await E.wait(1.4);

  // a car's verdict is about what you paid, not what it'd be as a storage find
  const r = C.value / Math.max(1, price);
  const tier = legend || r >= 2 ? 4 : r >= 1.35 ? 3 : r >= 0.95 ? 2 : r >= 0.6 ? 1 : 0;
  const inspected = lot.inspected || new Map();
  sfx('reveal', tier);
  if (tier >= 3) { vibrate(tier >= 4 ? [30, 40, 60] : 30); confetti(tier >= 4 ? 160 : 70); }
  await new Promise((res) => {
    const st = modal((s) => {
      s.innerHTML = carCardHTML(C, { legend, tier, inspected, price });
      $('.foot .btn', s).onclick = () => { sfx('ui'); st.close('ok'); };
    }, { cls: 'reveal carcard t' + tier, dismiss: false });
    st.closed.then(res);
  });
  E.rig.shake = 0;

  // roll it out of the garage and park it on the lot, out of the way
  const fy = slot.floorY || 0;
  const g = car.mesh;
  const gz = built.group.position.z;
  const P0 = new THREE.Vector2(car.x, car.z);
  const P3 = new THREE.Vector2(-3.4, 2.35 - gz);
  const P1 = new THREE.Vector2(car.x, car.z + 3.8);
  const P2 = new THREE.Vector2(-1.0, 2.35 - gz);
  const bez = (u) => {
    const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
    return new THREE.Vector2(a * P0.x + b * P1.x + c * P2.x + d * P3.x, a * P0.y + b * P1.y + c * P2.y + d * P3.y);
  };
  void fy;
  E.rig.to(V(slot.x + 1.6, 1.6, 5.2), V(slot.x - 1.6, 0.5, 1.0), 1.6, 52);
  let prev = bez(0);
  await E.tween(3.2, (k) => {
    const p = bez(k), q = bez(Math.min(1, k + 0.01));
    const yaw = Math.atan2(q.x - p.x, q.y - p.y);
    const speed = p.distanceTo(prev) / Math.max(1e-3, E.dt);
    const steer = clamp(wrap(yaw - g.rotation.y) * 8, -0.5, 0.5);
    g.position.set(p.x, 0, p.y);
    g.rotation.y = yaw;
    car.handle.animate(E.dt, speed, steer);
    prev = p;
  }, easeInOut);
  car.handle.animate(0.016, 0, 0);
  unshake();
  car.handle.setLights(0, 0.12, 0);
  car.handle.body.rotation.z = 0;
  car.handle.body.position.y = -car.handle.dims.rideLower;
  return legend;
}

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
