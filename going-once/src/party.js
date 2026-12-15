// Party mode. Separate from your save: everyone starts with the same cash,
// fights over real units, and plays "Price It" with real items from the game.
// Works on one device (pass it around) or online with a 4-letter room code.
import * as THREE from 'three';
import { E } from './engine.js';
import { $, $$, el, esc, money, moneyShort, plural, clamp, RNG, niceRound, easeInOut, isTouch } from './util.js';
import { FAC, FACILITIES } from './facilities.js';
import { generateUnit, unitValue, streetEstimate, setBulb } from './unit.js';
import { DEFS, rollItem, tierOf } from './items.js';
import { buildDayScene, disposeScene } from './world.js';
import { increment } from './auction.js';
import { Stage } from './stage.js';
import { MODELS } from './models.js';
import { sfx, ambience, vibrate, unlockAudio } from './audio.js';
import { toast, modal, closeModal, modalOpen, panel, fade, topbar, anchors, bubble, confetti, ICONS } from './ui.js';
import { syncShift } from './day.js';
import { hostRoom, joinRoom, webrtcOK } from './net.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COLORS = ['#e8641c', '#2c6fb0', '#2f9d5a', '#c8372d', '#8a4fa0', '#c99a10'];
const AVATARS = [
  { skin: '#f1c9a5', hat: 'cap', hair: '#3a2414', w: 1.05 },
  { skin: '#8d5a3b', hat: 'none', hair: '#1b1b1b', glasses: true, w: 0.95 },
  { skin: '#e0ac7e', hat: 'beanie', hair: '#b8862e', w: 1.1 },
  { skin: '#c68a5a', hat: 'bucket', hair: '#1b1b1b', beard: true },
  { skin: '#f4d6bd', hat: 'long', hair: '#8a3a1a', w: 0.92, h: 0.96 },
  { skin: '#6a4028', hat: 'fedora', hair: '#1b1b1b', mustache: true },
];
const CASH_OPTS = [1000, 5000, 25000, 100000, 1000000];
const ROUND_OPTS = [4, 6, 10];
const MODE_OPTS = [['mix', 'Both'], ['unit', 'Units only'], ['price', 'Price It only']];
const LOOK_S = 12;
const GUESS_S = 45;
const CALLS = [3.0, 5.0, 6.8]; // going once, twice, sold (seconds of quiet)

// places that make sense for a bankroll
function placesFor(cash) {
  if (cash <= 2000) return ['sunny', 'fenwick', 'westside'];
  if (cash <= 10000) return ['westside', 'hillcrest', 'harbor', 'moonlite'];
  if (cash <= 50000) return ['harbor', 'moonlite', 'vault', 'ironworks'];
  if (cash <= 300000) return ['vault', 'ironworks', 'skyline', 'bellmere'];
  return ['skyline', 'bellmere', 'halcyon'];
}

// ================================================================== host
// Runs the game. Everyone (including the host's own screen) gets state from here.
function createHost({ settings, players, net, onState }) {
  const rng = new RNG((Date.now() % 1e9) + 7);
  const st = {
    phase: 'intro', round: 0, settings, players, plan: [], ev: { n: 0 },
    unit: null, bid: null, item: null, guessed: {}, res: null, left: 0,
  };
  const secret = { value: 0, items: [], guesses: {}, est: 0 };
  let quiet = 0;
  let sendT = 0;
  const n = settings.rounds;
  for (let i = 0; i < n; i++) st.plan.push(settings.mode === 'mix' ? (i % 2 ? 'price' : 'unit') : settings.mode);

  const push = () => {
    onState(st);
    net?.broadcast({ t: 'state', s: st });
  };
  const event = (e) => {
    st.ev = { ...e, n: st.ev.n + 1 };
  };
  const P = (id) => st.players.find((p) => p.id === id);

  function startRound() {
    const kind = st.plan[st.round];
    st.res = null;
    st.guessed = {};
    secret.guesses = {};
    if (kind === 'unit') {
      const pool = settings.place === 'random' ? placesFor(settings.cash) : [settings.place];
      const facId = rng.pick(pool);
      const seed = rng.int(1, 1e9);
      const u = generateUnit(FAC[facId], seed);
      secret.value = unitValue(u);
      secret.items = [];
      for (const p of u.props) for (const it of p.kind === 'loose' ? [p.item] : p.items) secret.items.push({ name: it.name, value: it.sealed ? Math.max(it.sealed, it.value) : it.value });
      secret.items.sort((a, b) => b.value - a.value);
      const est = streetEstimate(u, FAC[facId], { skill: 0.6 }, new RNG(seed + 1));
      secret.est = est;
      st.unit = { facId, seed, size: u.size.label, number: u.number };
      st.bid = { price: 0, leader: null, calls: 0, open: niceRound(clamp(est * rng.range(0.15, 0.25), 10, 1e7)) };
      st.phase = 'look';
      st.left = LOOK_S;
    } else {
      st.item = pickItem();
      st.phase = 'guess';
      st.left = net ? GUESS_S : 0;
    }
    push();
  }

  function pickItem() {
    const lo = settings.cash * 0.01, hi = settings.cash * 0.6;
    const defs = Object.values(DEFS).filter((d) => !d.special && d.w > 0 && d.id !== 'doorstop');
    let best = null;
    for (let i = 0; i < 400; i++) {
      const def = rng.pick(defs);
      const wealth = clamp(settings.cash / 5000, 0.6, 12);
      const it = rollItem(def, rng, { luck: 2.5, wealth });
      const d = it.value < lo ? lo / it.value : it.value > hi ? it.value / hi : 1;
      if (!best || d < best.d) best = { it, d };
      if (d === 1 && it.value >= 5 && (it.variant || rng.chance(0.35))) break;
    }
    const it = best.it;
    secret.value = it.value;
    return { name: it.name, model: it.model, mp: it.mp, cond: it.cond, note: it.note, def: it.def };
  }

  function bid(pid, jump = false) {
    if (st.phase !== 'bid') return;
    const p = P(pid);
    if (!p || st.bid.leader === pid) return;
    const next = st.bid.price ? st.bid.price + increment(st.bid.price) : st.bid.open;
    const amt = jump ? next + increment(next) * 2 : next;
    if (amt > p.cash) return;
    st.bid.price = amt;
    st.bid.leader = pid;
    st.bid.calls = 0;
    quiet = 0;
    event({ t: 'bid', who: pid, amount: amt });
    push();
  }

  function sold() {
    const who = st.bid.leader;
    const price = st.bid.price;
    const p = P(who);
    if (p) p.cash += secret.value - price;
    st.res = { kind: 'unit', who, price, value: secret.value, items: secret.items.slice(0, 7), more: Math.max(0, secret.items.length - 7), moreV: secret.items.slice(7).reduce((s, x) => s + x.value, 0) };
    st.phase = 'sold';
    event({ t: who ? 'sold' : 'nosale', who, amount: price });
    push();
  }

  function guess(pid, v) {
    if (st.phase !== 'guess') return;
    const p = P(pid);
    if (!p || st.guessed[pid]) return;
    const g = Math.max(0, Math.round(Number(v) || 0));
    secret.guesses[pid] = g;
    st.guessed[pid] = true;
    event({ t: 'guessed', who: pid });
    if (st.players.filter((q) => q.on).every((q) => st.guessed[q.id])) revealPrice();
    else push();
  }

  function revealPrice() {
    const value = secret.value;
    const rows = st.players.map((p) => ({ id: p.id, g: secret.guesses[p.id] ?? null }));
    const ok = rows.filter((r) => r.g != null && r.g <= value).sort((a, b) => b.g - a.g);
    const win = ok[0] || null;
    let prize = 0, exact = false;
    if (win) {
      exact = value - win.g <= Math.max(1, value * 0.02);
      prize = exact ? value * 2 : value;
      P(win.id).cash += prize;
    }
    st.res = { kind: 'price', value, rows, winner: win?.id || null, prize, exact, item: st.item };
    st.phase = 'reveal';
    event({ t: 'reveal' });
    push();
  }

  function next() {
    if (st.phase !== 'sold' && st.phase !== 'reveal' && st.phase !== 'intro') return;
    if (st.phase !== 'intro') st.round++;
    if (st.round >= st.plan.length) {
      st.phase = 'final';
      event({ t: 'final' });
      push();
      return;
    }
    startRound();
  }

  const unhook = E.hook((dt) => {
    if (st.phase === 'look') {
      st.left -= dt;
      if (st.left <= 0) {
        st.phase = 'bid';
        st.left = 0;
        quiet = 0;
        event({ t: 'open', amount: st.bid.open });
        push();
      }
    } else if (st.phase === 'bid') {
      quiet += dt;
      const c = st.bid.price ? CALLS.findLastIndex((t) => quiet >= t) + 1 : 0;
      if (st.bid.price && c !== st.bid.calls) {
        st.bid.calls = c;
        if (c >= 3) return sold();
        event({ t: 'call', calls: c });
        push();
      }
      if (!st.bid.price && quiet > 10) return sold();
      st.bid.quiet = quiet;
    } else if (st.phase === 'guess' && st.left > 0) {
      st.left -= dt;
      if (st.left <= 0) {
        // out of time: whoever didn't guess sits this one out
        revealPrice();
        return;
      }
    }
    sendT -= dt;
    if (sendT <= 0 && (st.phase === 'look' || st.phase === 'bid' || st.phase === 'guess')) {
      sendT = 0.5;
      push();
    }
  });

  return {
    st,
    input(pid, a) {
      if (a.a === 'bid') bid(pid, false);
      else if (a.a === 'jump') bid(pid, true);
      else if (a.a === 'guess') guess(pid, a.v);
      else if (a.a === 'next' && pid === st.players[0].id) next();
    },
    leave(pid) {
      const p = P(pid);
      if (!p) return;
      p.on = false;
      if (st.phase === 'guess' && st.players.filter((q) => q.on).every((q) => st.guessed[q.id])) revealPrice();
      else push();
    },
    start() { next(); },
    stop() { unhook(); },
  };
}

// ================================================================== view
// Draws whatever state arrives. me: your player id (online) or null (same device).
function createView({ me, local, input, onExit }) {
  let W = null; // 3D world
  let lastPhase = '', lastRound = -1, lastEv = 0;
  let st = null;
  let recvT = performance.now();
  let tok = 0;
  // the sheet that waits on a button: if the menu covers it, it comes back afterwards
  let resheet = null, sheetSt = null;
  let dead = false;
  const since = () => (performance.now() - recvT) / 1000;
  let camZ = 6;
  const scores = el('div', 'pscores');
  $('#app').appendChild(scores);
  document.body.classList.add('party');
  window.__mode = 'party';
  let localGuess = null; // same-device pass-around state
  let keyH = null;
  const unhookTick = E.hook(() => tick());

  function setWorld(facId, seed, unitLike) {
    if (W) disposeScene(W);
    const fac = FAC[facId];
    const u = unitLike || generateUnit(fac, seed);
    W = buildDayScene(fac, [u], seed, { crowdIds: [] });
    E.setScene(W.scene);
    E.setEnvIntensity({ driveup: 0.75, barn: 0.75, container: 0.75, indoor: 0.6, cage: 0.45, vault: 0.5, night: 0.35, warehouse: 0.5, hangar: 0.8, estate: 0.7, freeport: 0.75 }[W.fx.style] ?? 0.7);
    ambience(['driveup', 'barn', 'container', 'night', 'hangar', 'estate'].includes(W.fx.style) ? 'outdoor' : 'indoor');
    camZ = W.fx.cam?.z ?? 6;
    st.players.forEach((p, i) => W.crowd.add(p.id, { ...AVATARS[i % AVATARS.length], shirt: p.color, hatC: p.color, pants: '#2a2a3a' }, { paddle: i + 1 }));
    const lot = W.lots[0];
    W.crowd.gather(lot.slot, st.players.map((p) => p.id), { immediate: true, maxZ: camZ - 1.3 });
    return lot;
  }
  const lot = () => W?.lots[0];
  const crowdCam = () => {
    const s = lot().slot;
    const indoor = camZ < 5;
    return [V(s.x + 0.2, indoor ? 2.35 : 2.6, camZ + (indoor ? 0 : 0.6)), V(s.x, 0.95, -1.1)];
  };
  const head = (id) => (v) => W?.crowd.head(id, v);
  const name = (id) => st.players.find((p) => p.id === id)?.name || 'Nobody';
  const color = (id) => st.players.find((p) => p.id === id)?.color || '#999';
  const auctSay = (html, life = 2) => W && bubble((v) => W.crowd.head('auct', v), html, 'auct', life);

  function renderScores() {
    const lead = Math.max(...st.players.map((p) => p.cash));
    scores.innerHTML = st.players.map((p) => `<div class="ps${p.id === me ? ' me' : ''}${p.on ? '' : ' off'}"><i style="background:${p.color}"></i><span>${esc(p.name)}</span><b>${moneyShort(p.cash)}</b>${p.cash === lead && st.round > 0 ? '<em>★</em>' : ''}</div>`).join('');
  }

  async function enterPhase() {
    const my = ++tok;
    resheet = null;
    const kind = st.plan[st.round];
    const label = st.phase === 'final' ? 'Final standings' : `Round ${st.round + 1} of ${st.plan.length} · ${kind === 'unit' ? 'Bid war' : 'Price It'}`;
    topbar({ show: true, ctx: `<b>Party</b>${esc(label)}` });
    // close our own sheet, but leave the menu alone if someone has it open
    if (sheetSt) sheetSt.close();
    sheetSt = null;
    Stage.hide();
    $('.showcase')?.remove();
    localGuess = null;
    if (st.phase === 'look') {
      await fade(true);
      if (my !== tok) return;
      setWorld(st.unit.facId, st.unit.seed);
      const L = lot();
      const s = L.slot;
      E.rig.set(...crowdCam(), 50);
      await fade(false);
      if (my !== tok) return;
      sfx('snap');
      L.slot.door.lock.visible = false;
      sfx('door', L.slot.door.kind === 'roll' ? 1.4 : 0.9);
      setBulb(L.built.shell, true, 0.9);
      E.rig.to(V(s.x, (s.floorY || 0) + 1.62, 1.55), V(s.x, (s.floorY || 0) + 0.75, -L.unit.size.d * 0.55 - 0.25), 1.8, 52);
      E.tween(1.4, (k) => L.slot.door.open(k), easeInOut);
      auctSay(`${esc(FAC[st.unit.facId].short)}, unit ${esc(st.unit.number)}. Take a look.`, 2.6);
      panel(`<div class="row spread"><div><span class="marker" style="font-size:24px">Take a look.</span><div class="muted small">${esc(FAC[st.unit.facId].short)} · ${esc(st.unit.size)}. Bidding opens in <b data-r="left">${Math.ceil(st.left)}</b>.</div></div></div>`);
      syncShift();
    } else if (st.phase === 'bid') {
      E.rig.to(...crowdCam(), 1.1, 50);
      W.crowd.pose('auct', 'chant');
      auctSay(`Who'll start me at <span class="marker">${money(st.bid.open)}</span>?`, 2.4);
      renderBidPanel();
    } else if (st.phase === 'sold') {
      const r = st.res;
      W?.crowd.pose('auct', 'point', 1);
      if (r.who) {
        sfx('gavel');
        auctSay(`<span class="marker">SOLD!</span> To ${esc(name(r.who))}.`, 2.4);
        E.rig.to(V(lot().slot.x, (lot().slot.floorY || 0) + 1.7, 0.9), V(lot().slot.x, 0.4, -lot().unit.size.d * 0.6), 1.4, 56);
      } else {
        auctSay('No takers? Alright. Let\'s see what you missed.', 2.6);
      }
      panel(null);
      await E.wait(1.6);
      if (my !== tok) return;
      soldSheet(r);
      resheet = () => soldSheet(r, true);
    } else if (st.phase === 'guess') {
      if (!W) {
        await fade(true);
        if (my !== tok) return;
        const facId = settingsPlace();
        setWorld(facId, 77);
        E.rig.set(...crowdCam(), 50);
        await fade(false);
        if (my !== tok) return;
      } else E.rig.to(...crowdCam(), 1.0, 50);
      showcase(st.item);
      sfx('reveal', 2);
      renderGuessPanel();
    } else if (st.phase === 'reveal') {
      panel(null);
      revealSheet(st.res);
      const r = st.res;
      resheet = () => revealSheet(r, true);
    } else if (st.phase === 'final') {
      panel(null);
      finalSheet();
      resheet = () => finalSheet(true);
    }
  }

  function settingsPlace() {
    return st.settings.place === 'random' ? placesFor(st.settings.cash)[0] : st.settings.place;
  }

  // --- bidding
  let bidUI = null;
  function renderBidPanel() {
    const P = panel(`
      <div class="bid-top"><div><div class="bid-who"></div><div class="bid-amt"></div></div><div class="your-cash" data-r="mine"></div></div>
      <div class="calls" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="pbids"></div>`);
    bidUI = { who: $('.bid-who', P), amt: $('.bid-amt', P), mine: $('[data-r=mine]', P), calls: $$('.calls i', P), box: $('.pbids', P), btns: [] };
    if (local) {
      bidUI.box.className = 'pbids grid';
      st.players.forEach((p, i) => {
        const b = el('button', 'btn pbid', '');
        b.style.setProperty('--pc', p.color);
        b.onclick = () => { unlockAudio(); input(p.id, { a: 'bid' }); };
        bidUI.box.appendChild(b);
        bidUI.btns.push({ b, p, i });
      });
      bidUI.box.insertAdjacentHTML('afterend', `<p class="muted small" style="margin:8px 0 0">${isTouch() ? 'Tap your name to bid.' : 'Tap your name, or press 1–' + st.players.length + '.'}</p>`);
    } else {
      bidUI.box.className = 'bid-btns';
      bidUI.box.style.gridTemplateColumns = '2fr 1fr';
      const b = el('button', 'btn primary big', '');
      const j = el('button', 'btn', '');
      b.onclick = () => { unlockAudio(); input(me, { a: 'bid' }); };
      j.onclick = () => { unlockAudio(); input(me, { a: 'jump' }); };
      bidUI.box.append(b, j);
      bidUI.btns.push({ b, j, p: st.players.find((p) => p.id === me) });
    }
    syncShift();
    updateBid();
  }
  function updateBid() {
    if (!bidUI || st.phase !== 'bid' || !document.contains(bidUI.amt)) return;
    const B = st.bid;
    const next = B.price ? B.price + increment(B.price) : B.open;
    bidUI.who.innerHTML = B.price ? `High bid · <b style="color:${color(B.leader)}">${esc(name(B.leader))}</b>` : 'Opening at';
    bidUI.amt.textContent = money(B.price || B.open);
    bidUI.amt.style.color = B.price ? color(B.leader) : '';
    bidUI.calls.forEach((c, i) => {
      c.classList.toggle('on', i < B.calls);
      const span = i === 0 ? CALLS[0] : CALLS[i] - CALLS[i - 1];
      const from = i === 0 ? 0 : CALLS[i - 1];
      c.style.setProperty('--p', B.price ? clamp(((B.quiet || 0) + since() - from) / span, 0, 1) : 0);
    });
    if (local) {
      bidUI.mine.innerHTML = '';
      for (const { b, p, i } of bidUI.btns) {
        const lead = B.leader === p.id;
        b.disabled = lead || next > p.cash;
        b.innerHTML = `<span>${esc(p.name)}</span><b>${lead ? 'High bid' : next > p.cash ? 'Tapped out' : money(next)}</b><small>${i + 1}</small>`;
      }
    } else {
      const p = st.players.find((q) => q.id === me);
      const { b, j } = bidUI.btns[0];
      const lead = B.leader === me;
      const jump = next + increment(next) * 2;
      bidUI.mine.innerHTML = `You have<br><b>${money(p.cash)}</b>`;
      b.disabled = lead || next > p.cash;
      b.innerHTML = lead ? 'You\'re high' : next > p.cash ? 'Can\'t afford' : `Bid <span class="amt">${money(next)}</span>`;
      j.disabled = lead || jump > p.cash;
      j.textContent = '+' + moneyShort(increment(next) * 3);
    }
  }

  // --- price it
  function showcase(item) {
    $('.showcase')?.remove();
    const box = el('div', 'showcase');
    box.innerHTML = `<div class="stage"></div><div class="sc-tag"><span class="tier">Price It</span><div class="name">${esc(item.name)}</div><div class="cond">${esc(item.cond ? item.cond + ' condition' : '')}</div>${item.note ? `<p class="note">“${esc(item.note)}”</p>` : ''}</div>`;
    $('#app').appendChild(box);
    requestAnimationFrame(() => Stage.show($('.stage', box), item.model, item.mp));
  }
  function renderGuessPanel() {
    if (local) {
      // pass it around: one guess at a time, hidden from the others
      const queue = st.players.filter((p) => p.on && !st.guessed[p.id]);
      if (!queue.length) return;
      const p = queue[0];
      if (localGuess !== p.id) {
        localGuess = p.id;
        const P = panel(`<div class="marker" style="font-size:24px"><span style="color:${p.color}">${esc(p.name)}</span>, you're up.</div>
          <p class="small muted" style="margin:4px 0 10px">Everyone else, look away. Closest without going over wins it.</p>
          <button class="btn primary big" data-a="ready" style="width:100%">I'm ${esc(p.name)}</button>`);
        $('[data-a=ready]', P).onclick = () => guessInput(p);
        syncShift();
      }
    } else {
      if (st.guessed[me]) {
        const waiting = st.players.filter((p) => p.on && !st.guessed[p.id]).map((p) => p.name);
        panel(`<div class="marker" style="font-size:22px">Locked in.</div><p class="small muted" style="margin:4px 0 0">Waiting on ${esc(waiting.join(', ') || 'nobody')}… <b data-r="left"></b></p>`);
        syncShift();
        return;
      }
      if (!$('#panel .guessin')) guessInput(st.players.find((q) => q.id === me));
    }
  }
  function guessInput(p) {
    const P = panel(`<div class="marker" style="font-size:22px">What's it worth?</div>
      <p class="small muted" style="margin:2px 0 8px">Closest without going over takes it home. <b data-r="left"></b></p>
      <form class="guessrow"><span class="dollar">$</span><input class="guessin" inputmode="numeric" autocomplete="off" aria-label="Your guess in dollars" placeholder="0"><button class="btn primary" type="submit">Lock it in</button></form>`);
    const inp = $('.guessin', P);
    inp.oninput = () => {
      const d = inp.value.replace(/[^\d]/g, '').slice(0, 10);
      inp.value = d ? Number(d).toLocaleString('en-US') : '';
    };
    $('form', P).onsubmit = (e) => {
      e.preventDefault();
      const v = Number(inp.value.replace(/[^\d]/g, ''));
      if (!inp.value) {
        inp.focus();
        return;
      }
      sfx('stamp');
      if (local) {
        localGuess = null;
        panel(`<div class="marker" style="font-size:22px">Locked in.</div><p class="small muted">Hand it over.</p>`);
      }
      input(p.id, { a: 'guess', v });
    };
    syncShift();
    if (!isTouch()) setTimeout(() => inp.focus(), 60);
  }

  // --- sheets
  const nextBtn = () => (local || st.players[0].id === me ? '<button class="btn primary big" data-a="next">Next round</button>' : '<p class="muted small" style="text-align:center">Waiting for the host…</p>');
  const wireNext = (s) => {
    const b = $('[data-a=next]', s);
    if (b) b.onclick = () => { sfx('ui'); input(me || st.players[0].id, { a: 'next' }); };
  };
  function soldSheet(r, quiet = false) {
    const profit = r.value - r.price;
    if (!quiet) sfx('stamp');
    if (!quiet && r.who && profit > 0 && (local || r.who === me)) confetti(profit > r.price ? 120 : 50);
    sheetSt = modal((s) => {
      s.innerHTML = `<div class="rhead"><b>${esc(FAC[st.unit.facId].short)}</b>Unit ${esc(st.unit.number)} · ${esc(st.unit.size)}</div>
        ${r.items.map((it, i) => `<div class="line pop" style="animation-delay:${0.15 + i * 0.22}s"><span>${esc(it.name)}</span><span${tierOf(it.value) >= 3 ? ' class="hi"' : ''}>${money(it.value)}</span></div>`).join('')}
        ${r.more ? `<div class="line dim pop" style="animation-delay:${0.15 + r.items.length * 0.22}s"><span>+ ${plural(r.more, 'more thing')}</span><span>${money(r.moreV)}</span></div>` : ''}
        <div class="line big"><span>Worth</span><span>${money(r.value)}</span></div>
        ${r.who ? `<div class="line"><span style="color:${color(r.who)};font-weight:700">${esc(name(r.who))} paid</span><span>−${money(r.price)}</span></div>
        <span class="stamp ${profit >= 0 ? 'profit' : 'loss'}">${profit >= 0 ? 'PROFIT ' + money(profit) : 'LOSS ' + money(profit)}</span>` : '<span class="stamp loss">NO SALE</span>'}
        <div class="foot">${nextBtn()}</div>`;
      wireNext(s);
    }, { cls: 'receipt', dismiss: false });
  }
  function revealSheet(r, quiet = false) {
    const rows = r.rows.slice().sort((a, b) => (b.g ?? -1) - (a.g ?? -1));
    sheetSt = modal((s) => {
      s.innerHTML = `<div class="stage"></div>
        <div class="name">${esc(r.item.name)}</div>
        <div class="guesses">${rows.map((x) => `<div class="gl ${x.g == null ? 'none' : x.g > r.value ? 'over' : ''} ${x.id === r.winner ? 'win' : ''}"><i style="background:${color(x.id)}"></i><span>${esc(name(x.id))}</span><b>${x.g == null ? '—' : money(x.g)}</b>${x.g != null && x.g > r.value ? '<em>over</em>' : ''}</div>`).join('')}</div>
        <div class="pt-wrap"><span class="pricetag late">${money(r.value)}</span></div>
        <p class="pt-res late">${r.winner ? `<b style="color:${color(r.winner)}">${esc(name(r.winner))}</b> ${r.exact ? 'nailed it! Double money:' : 'takes it home:'} <b>+${money(r.prize)}</b>` : 'Everybody went over. Nobody wins it.'}</p>
        <div class="foot late">${nextBtn()}</div>`;
      wireNext(s);
      requestAnimationFrame(() => Stage.show($('.stage', s), r.item.model, r.item.mp));
    }, { cls: 'reveal pricereveal t' + tierOf(r.value), dismiss: false });
    if (!quiet) setTimeout(() => {
      sfx('reveal', tierOf(r.value));
      if (r.winner && (local || r.winner === me)) confetti(r.exact ? 160 : 70);
      if (!r.winner) sfx('fail');
    }, 1300);
  }
  function finalSheet(quiet = false) {
    const ranked = st.players.slice().sort((a, b) => b.cash - a.cash);
    const start = st.settings.cash;
    if (!quiet) {
      sfx('reveal', 4);
      confetti(160);
    }
    sheetSt = modal((s) => {
      s.innerHTML = `<h2 class="marker" style="text-align:center;font-size:34px">${esc(ranked[0].name)} wins!</h2>
        <div class="standings">${ranked.map((p, i) => `<div class="st-row"><span class="pl">${i + 1}</span><i style="background:${p.color}"></i><span class="nm">${esc(p.name)}</span><b>${money(p.cash)}</b><small class="${p.cash >= start ? 'up' : 'down'}">${p.cash >= start ? '+' : '−'}${money(Math.abs(p.cash - start))}</small></div>`).join('')}</div>
        <div class="foot"><button class="btn primary big" data-a="exit">Back to the title</button></div>`;
      $('[data-a=exit]', s).onclick = () => { sfx('ui'); onExit(); };
    }, { cls: 'wide', dismiss: false });
  }

  function onEvent(ev) {
    if (!W) return;
    if (ev.t === 'bid') {
      W.crowd.pose(ev.who, 'bid', 0.9);
      bubble(head(ev.who), `<span class="marker">${money(ev.amount)}</span>`, '', 1.5);
      sfx('bid', 0.9 + Math.random() * 0.2);
      W.crowd.lookAt('auct', ev.who);
      if (ev.who === me) vibrate(15);
    } else if (ev.t === 'call') {
      auctSay(`<span class="marker">${ev.calls === 1 ? 'Going once…' : 'Going twice…'}</span>`, 1.5);
      sfx('knock');
    } else if (ev.t === 'guessed') {
      sfx('ui');
      if (W.crowd.get(ev.who)) bubble(head(ev.who), '<span class="marker">Locked in</span>', '', 1.4);
    }
  }

  function tick() {
    if (!st) return;
    if (resheet && !modalOpen()) resheet();
    const lf = $('#panel [data-r=left]');
    const left = Math.max(0, st.left - since());
    if (lf && st.left > 0) lf.textContent = st.phase === 'guess' ? `${Math.ceil(left)}s left` : Math.ceil(left);
    if (st.phase === 'bid') updateBid();
  }

  // state may come from someone else's browser: keep it to plain, safe values
  const HEX = /^#[0-9a-f]{6}$/i;
  function clean(s) {
    const c = JSON.parse(JSON.stringify(s));
    c.players = (Array.isArray(c.players) ? c.players : []).slice(0, 6).map((p) => ({ id: String(p.id), name: String(p.name || 'Player').slice(0, 12), color: HEX.test(p.color) ? p.color : '#999999', cash: Number(p.cash) || 0, on: !!p.on }));
    if (c.unit && !FAC[c.unit.facId]) c.unit.facId = 'sunny';
    if (c.item && !MODELS[c.item.model]) c.item.model = 'cardboard';
    c.round = Number(c.round) || 0;
    c.plan = Array.isArray(c.plan) ? c.plan.map((k) => (k === 'price' ? 'price' : 'unit')) : [];
    c.ev = c.ev || { n: 0 };
    return c;
  }

  function apply(s) {
    if (dead) return;
    st = clean(s);
    recvT = performance.now();
    renderScores();
    const fresh = st.phase !== lastPhase || st.round !== lastRound;
    const evNew = st.ev.n !== lastEv;
    lastEv = st.ev.n;
    if (fresh) {
      lastPhase = st.phase;
      lastRound = st.round;
      enterPhase();
    } else {
      if (st.phase === 'guess') renderGuessPanel();
    }
    if (evNew && !fresh) onEvent(st.ev);
  }

  keyH = (e) => {
    if (!st || st.phase !== 'bid') return;
    if (local) {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < st.players.length) input(st.players[i].id, { a: 'bid' });
    } else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      input(me, { a: 'bid' });
    }
  };
  addEventListener('keydown', keyH);

  return {
    apply,
    dispose() {
      dead = true;
      tok++; // strands any phase change that is still waiting on a timer
      resheet = sheetSt = null;
      unhookTick();
      removeEventListener('keydown', keyH);
      scores.remove();
      $('.showcase')?.remove();
      Stage.hide();
      closeModal(true);
      panel(null);
      anchors.clear();
      document.body.classList.remove('party');
      if (W) disposeScene(W);
      W = null;
    },
  };
}

// ================================================================== lobby
export function openParty({ leaveTitle, showTitle }) {
  const settings = { cash: 5000, rounds: 6, mode: 'mix', place: 'random' };
  const names = ['', ''];
  let view = null, host = null, net = null, conn = null;

  const exit = async (msg) => {
    await fade(true);
    view?.dispose();
    host?.stop();
    net?.close();
    conn?.close();
    view = host = net = conn = null;
    window.__partyLeave = null;
    topbar({ show: false });
    await showTitle();
    if (msg) toast(msg, '', 3600);
  };
  window.__partyLeave = () => exit();

  const settingsHTML = () => `
    <div class="pset"><span class="dlab">Starting cash</span><div class="chips">${CASH_OPTS.map((c) => `<button class="chip2 ${settings.cash === c ? 'on' : ''}" data-cash="${c}">${moneyShort(c)}</button>`).join('')}</div></div>
    <div class="pset"><span class="dlab">Rounds</span><div class="chips">${ROUND_OPTS.map((r) => `<button class="chip2 ${settings.rounds === r ? 'on' : ''}" data-rounds="${r}">${r}</button>`).join('')}</div></div>
    <div class="pset"><span class="dlab">Game</span><div class="chips">${MODE_OPTS.map(([k, l]) => `<button class="chip2 ${settings.mode === k ? 'on' : ''}" data-mode="${k}">${l}</button>`).join('')}</div></div>
    <div class="pset"><span class="dlab">Place</span><div class="chips"><button class="chip2 ${settings.place === 'random' ? 'on' : ''}" data-place="random">Fits the cash</button>${FACILITIES.map((f) => `<button class="chip2 ${settings.place === f.id ? 'on' : ''}" data-place="${f.id}">${esc(f.short)}</button>`).join('')}</div></div>`;
  const wireSettings = (s, rerender) => {
    for (const b of $$('[data-cash]', s)) b.onclick = () => { settings.cash = Number(b.dataset.cash); sfx('ui'); rerender(); };
    for (const b of $$('[data-rounds]', s)) b.onclick = () => { settings.rounds = Number(b.dataset.rounds); sfx('ui'); rerender(); };
    for (const b of $$('[data-mode]', s)) b.onclick = () => { settings.mode = b.dataset.mode; sfx('ui'); rerender(); };
    for (const b of $$('[data-place]', s)) b.onclick = () => { settings.place = b.dataset.place; sfx('ui'); rerender(); };
  };

  // --- start screen
  function home() {
    const st = modal((s) => {
      s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button>
        <h2>Party mode</h2>
        <p class="muted">Everybody starts with the same cash. Fight over real units, then guess what real finds are worth — closest without going over takes it home. Doesn't touch your saved game.</p>
        <div class="pmodes">
          <button class="pmode" data-a="local"><b>Same device</b><span>Pass the phone. 2–6 players.</span></button>
          <button class="pmode" data-a="host"><b>Host online</b><span>Get a room code. Friends join on their phones.</span></button>
          <button class="pmode" data-a="join"><b>Join a party</b><span>Got a code? Hop in.</span></button>
        </div>`;
      $('.x', s).onclick = () => st.close();
      $('[data-a=local]', s).onclick = () => { sfx('ui'); localSetup(); };
      $('[data-a=host]', s).onclick = () => { sfx('ui'); onlineName('host'); };
      $('[data-a=join]', s).onclick = () => { sfx('ui'); onlineName('join'); };
    }, { cls: 'wide' });
  }

  function localSetup() {
    const st = modal((s) => {
      const render = () => {
        s.innerHTML = `<button class="icon x" aria-label="Back">${ICONS.close}</button><h2>Same device</h2>
          <div class="pnames">${names.map((n, i) => `<div class="pn"><i style="background:${COLORS[i]}"></i><input maxlength="12" value="${esc(n)}" placeholder="Player ${i + 1}" aria-label="Player ${i + 1} name" data-i="${i}">${names.length > 2 ? `<button class="icon sm" data-rm="${i}" aria-label="Remove player">${ICONS.close}</button>` : ''}</div>`).join('')}
          ${names.length < 6 ? '<button class="btn ghost" data-a="add">+ Add a player</button>' : ''}</div>
          ${settingsHTML()}
          <div class="foot"><button class="btn primary big" data-a="go">Start the party</button></div>`;
        $('.x', s).onclick = () => { st.close(); home(); };
        for (const inp of $$('.pn input', s)) inp.oninput = () => { names[Number(inp.dataset.i)] = inp.value; };
        for (const b of $$('[data-rm]', s)) b.onclick = () => { names.splice(Number(b.dataset.rm), 1); render(); };
        const add = $('[data-a=add]', s);
        if (add) add.onclick = () => { names.push(''); render(); setTimeout(() => $$('.pn input', s).at(-1)?.focus(), 30); };
        wireSettings(s, render);
        $('[data-a=go]', s).onclick = () => {
          sfx('ui');
          const players = names.map((n, i) => ({ id: 'p' + (i + 1), name: (n.trim() || `Player ${i + 1}`).slice(0, 12), color: COLORS[i], cash: settings.cash, on: true }));
          st.close();
          begin({ players, local: true });
        };
      };
      render();
    }, { cls: 'wide' });
  }

  function onlineName(kind) {
    if (!webrtcOK()) {
      toast('This browser can\'t do online play. Try same-device mode.', 'bad', 3600);
      return;
    }
    const st = modal((s) => {
      s.innerHTML = `<button class="icon x" aria-label="Back">${ICONS.close}</button><h2>${kind === 'host' ? 'Host a party' : 'Join a party'}</h2>
        <form class="pform">
          <label>Your name<input name="nm" maxlength="12" autocomplete="nickname" placeholder="Name" required></label>
          ${kind === 'join' ? '<label>Room code<input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD" required class="codein"></label>' : ''}
          <p class="perr" hidden></p>
          <div class="foot"><button class="btn primary big" type="submit">${kind === 'host' ? 'Make a room' : 'Join'}</button></div>
        </form>`;
      $('.x', s).onclick = () => { st.close(); home(); };
      const f = $('form', s);
      try { f.nm.value = localStorage.getItem('going-once-party-name') || ''; } catch { /* storage blocked */ }
      f.onsubmit = async (e) => {
        e.preventDefault();
        const nm = f.nm.value.trim().slice(0, 12) || 'Player';
        try { localStorage.setItem('going-once-party-name', nm); } catch { /* ignore */ }
        const btn = $('button[type=submit]', f);
        btn.disabled = true;
        btn.textContent = kind === 'host' ? 'Getting a room…' : 'Knocking…';
        const err = $('.perr', f);
        err.hidden = true;
        try {
          if (kind === 'host') await hostLobby(nm);
          else await clientLobby(nm, f.code.value);
        } catch (ex) {
          err.textContent = ex.message || String(ex);
          err.hidden = false;
          btn.disabled = false;
          btn.textContent = kind === 'host' ? 'Make a room' : 'Join';
        }
      };
    }, { cls: 'wide' });
  }

  // --- online: host
  async function hostLobby(myName) {
    const players = [{ id: 'p1', name: myName, color: COLORS[0], cash: settings.cash, on: true, peer: null }];
    let started = false;
    let render = () => {};
    net = await hostRoom({
      onJoin: () => {},
      onMsg: (peerId, m) => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello') {
          if (started || players.length >= 6) {
            net.send(peerId, { t: 'nope', why: started ? 'That party already started.' : 'That party is full.' });
            setTimeout(() => net.drop(peerId), 300);
            return;
          }
          const i = players.length;
          const p = { id: 'p' + (i + 1) + '-' + peerId.slice(-4), name: String(m.name || 'Player').slice(0, 12), color: COLORS[i], cash: settings.cash, on: true, peer: peerId };
          players.push(p);
          net.send(peerId, { t: 'you', id: p.id });
          sfx('coin');
          render();
          net.broadcast({ t: 'lobby', players: players.map(strip), settings });
        } else if (m.t === 'act' && host) {
          const p = players.find((q) => q.peer === peerId);
          if (p) host.input(p.id, m.a);
        }
      },
      onLeave: (peerId) => {
        const i = players.findIndex((q) => q.peer === peerId);
        if (i < 0) return;
        if (!started) {
          players.splice(i, 1);
          players.forEach((p, k) => { p.color = COLORS[k]; });
          render();
          net?.broadcast({ t: 'lobby', players: players.map(strip), settings });
        } else {
          host?.leave(players[i].id);
          toast(`${esc(players[i].name)} dropped out.`, 'bad', 2600);
        }
      },
    });
    const st = modal((s) => {
      render = () => {
        if (!document.contains(s) || started) return;
        s.innerHTML = `<button class="icon x" aria-label="Close the room">${ICONS.close}</button><h2>Your room</h2>
          <div class="roomcode"><span>Code</span><b>${esc(net.code)}</b></div>
          <p class="muted small" style="text-align:center">Friends open Going Once, tap <b>Party mode → Join a party</b>, and type this code.</p>
          <div class="plist">${players.map((p) => `<div class="pl"><i style="background:${p.color}"></i>${esc(p.name)}${p.id === 'p1' ? ' <small>(you, host)</small>' : ''}</div>`).join('')}</div>
          ${settingsHTML()}
          <div class="foot"><button class="btn primary big" data-a="go" ${players.length < 2 ? 'disabled' : ''}>${players.length < 2 ? 'Waiting for players…' : `Start with ${players.length}`}</button></div>`;
        $('.x', s).onclick = () => { st.close(); net?.close(); net = null; home(); };
        wireSettings(s, () => { render(); net.broadcast({ t: 'lobby', players: players.map(strip), settings }); });
        $('[data-a=go]', s).onclick = () => {
          if (players.length < 2) return;
          started = true;
          sfx('ui');
          for (const p of players) p.cash = settings.cash;
          st.close();
          begin({ players, local: false, me: 'p1' });
        };
      };
      render();
    }, { cls: 'wide', dismiss: false });
    void st;
  }

  // --- online: guest
  async function clientLobby(myName, code) {
    let me = null;
    let lobbyPlayers = [];
    let render = () => {};
    let gameOn = false;
    let latest = null;
    conn = await joinRoom(code, {
      onMsg: (m) => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'you') me = m.id;
        else if (m.t === 'nope') exit(m.why);
        else if (m.t === 'lobby') {
          lobbyPlayers = m.players;
          Object.assign(settings, m.settings);
          render();
        } else if (m.t === 'state') {
          latest = m.s;
          if (!gameOn) {
            gameOn = true;
            closeModal(true);
            startView({ me, local: false, input: (pid, a) => conn?.send({ t: 'act', a }) }).then(() => view?.apply(latest));
            return;
          }
          view?.apply(latest);
        }
      },
      onClose: () => exit('The host closed the party.'),
    });
    conn.send({ t: 'hello', name: myName });
    const st = modal((s) => {
      render = () => {
        if (gameOn || !document.contains(s)) return;
        s.innerHTML = `<button class="icon x" aria-label="Leave">${ICONS.close}</button><h2>You're in.</h2>
          <p class="muted">Waiting for the host to start. ${esc(moneyShort(settings.cash))} each · ${settings.rounds} rounds.</p>
          <div class="plist">${lobbyPlayers.map((p) => `<div class="pl"><i style="background:${p.color}"></i>${esc(p.name)}${p.id === me ? ' <small>(you)</small>' : ''}</div>`).join('')}</div>`;
        $('.x', s).onclick = () => { st.close(); conn?.close(); conn = null; home(); };
      };
      render();
    }, { cls: 'wide', dismiss: false });
  }

  const strip = (p) => ({ id: p.id, name: p.name, color: p.color, cash: p.cash, on: p.on });

  async function startView({ me = null, local, input }) {
    unlockAudio();
    await fade(true);
    leaveTitle();
    view = createView({ me, local, input, onExit: () => exit() });
    await fade(false);
  }

  async function begin({ players, local, me = null }) {
    host = createHost({
      settings: { ...settings },
      players: players.map((p) => ({ ...strip(p), cash: settings.cash })),
      net,
      onState: (s) => view?.apply(s),
    });
    await startView({ me, local, input: (pid, a) => host?.input(pid, a) });
    host.start();
  }

  return home();
}
