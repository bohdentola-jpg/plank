// Your own unit, and everything you do between auctions.
import * as THREE from 'three';
import { E } from './engine.js';
import { $, $$, el, esc, money, moneyShort, plural, clamp, RNG, isTouch, niceRound } from './util.js';
import { S, save, RUMORS, HOME_SIZES, UPGRADES, CATS, CAT_NAMES, DECOR, GRADE_FEE, rank, nextRank, netWorth, itemsValue, slotsUsed, slotCost, capacity, unlocked, rollDay, offerFor, isHot } from './state.js';
import { FAC, FACILITIES, GARAGES } from './facilities.js';
import { DEFS, tierOf, TIERS } from './items.js';
import { SIZES } from './unit.js';
import { buildHomeScene, disposeScene } from './world.js';
import { Stage } from './stage.js';
import { sfx, ambience, isMuted, setMuted } from './audio.js';
import { toast, modal, closeModal, panel, hint, fade, topbar, anchors, ask, confetti, ICONS } from './ui.js';
import { revealItem, ripCards, cardSheet } from './reveal.js';
import { drawCardFront, cardTitle, rarityLabel } from './cards.js';
import { auctionDay, syncShift } from './day.js';
import { openCars, carSheet, openRace } from './carhome.js';

let H = null; // current home scene
let unbindTap = null;
let dirty = false;

const DOORS = ['#e8641c', '#2c6fb0', '#2f7d4f', '#c8372d', '#e0b020', '#3a3d40', '#8a4fa0', '#f2ede2'];

export function hudSub() {
  return `Day ${S.day} · worth ${moneyShort(netWorth())}`;
}
export function refreshTop() {
  topbar({ cash: S.cash, sub: hudSub() });
}

// ------------------------------------------------------------------ scene
function buildScene() {
  if (H) {
    unbindTap?.();
    disposeScene(H);
  }
  const hs = HOME_SIZES[S.home];
  const place = homePlace();
  H = buildHomeScene(place, hs, S.items, S.cards, S.door, 5 + S.home, S.decor, S.cars);
  E.setScene(H.scene);
  E.setEnvIntensity(HOME_ENV[place.style] ?? 0.75);
  const s = H.lot.slot;
  const d = H.size.d, w = H.size.w;
  let back = 3.6 + Math.max(w, d * 0.8) * 0.75;
  let fov = 50;
  // hallway places: stay inside the hall and go wider instead
  const camZ = H.fx.cam?.z ?? 7;
  if (camZ < 5) {
    back = Math.min(back, camZ + 0.15);
    fov = 62;
  }
  E.rig.set(new THREE.Vector3(s.x + 0.6, 1.9, back), new THREE.Vector3(s.x, 0.95, -d * 0.42), fov);
  E.rig.offYaw = E.rig.offPitch = 0;
  bindTaps();
}

const HOME_ENV = { driveup: 0.75, barn: 0.75, container: 0.75, indoor: 0.6, cage: 0.45, vault: 0.5, night: 0.35, warehouse: 0.5, hangar: 0.8, estate: 0.7, freeport: 0.75 };
function homePlace() {
  const f = FAC[S.decor?.place];
  return f && unlocked(f) ? f : FAC.sunny;
}

function bindTaps() {
  const c = E.renderer.domElement;
  let start = null;
  const pick = (x, y) => {
    const rc = E.ray(x, y);
    const hits = rc.intersectObjects([...H.placed.map((p) => p.mesh), ...(H.cars || []).map((p) => p.mesh)], true);
    for (const h of hits) if (h.object.userData.home) return h.object.userData.home;
    return null;
  };
  const pd = (e) => { start = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const pu = (e) => {
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    start = null;
    if (moved > 12) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    sfx('ui');
    if (hit.car) carSheet(hit.car);
    else if (hit.item.isBinder) openCollection('binder');
    else itemSheet(hit.item);
  };
  const pm = (e) => {
    if (e.pointerType === 'mouse') c.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
    // a gentle look toward the pointer
    if (e.pointerType === 'mouse') {
      E.rig.offYaw = -((e.clientX / E.w) - 0.5) * 0.12;
      E.rig.offPitch = -((e.clientY / E.h) - 0.5) * 0.06;
    }
  };
  c.addEventListener('pointerdown', pd);
  c.addEventListener('pointerup', pu);
  c.addEventListener('pointermove', pm);
  unbindTap = () => {
    c.removeEventListener('pointerdown', pd);
    c.removeEventListener('pointerup', pu);
    c.removeEventListener('pointermove', pm);
    c.style.cursor = '';
    E.rig.offYaw = E.rig.offPitch = 0;
  };
}

// ------------------------------------------------------------------ enter home
export async function goHome({ fromDay = null, fadeIn = true } = {}) {
  if (fadeIn) await fade(true);
  window.__mode = 'home';
  const before = rank().name;
  const msgs = fromDay ? endDay() : [];
  buildScene();
  ambience('outdoor');
  topbar({ show: true, cash: S.cash, sub: hudSub(), ctx: `<b>Your unit</b>${esc(homePlace().short)} · #${esc(H.lot.unit.number)}` });
  homePanel();
  await fade(false);
  // the news
  if (fromDay) {
    const d = fromDay;
    if (d.won) toast(`Day done. <b>${plural(d.won, 'unit')}</b> bought for ${money(d.spent)}, ${money(d.found)} found.`, d.found >= d.spent ? 'good' : '', 4200);
    else toast('Day done. Came home empty-handed this time.', '', 3200);
  }
  for (const m of msgs) toast(m.html, m.kind, 4200);
  const after = rank().name;
  if (fromDay && after !== before) {
    setTimeout(() => {
      sfx('reveal', 3);
      confetti(80);
      toast(`New rank: <b>${esc(after)}</b>`, 'good', 4200);
    }, 900);
  }
  checkUnlocks();
}

function checkUnlocks() {
  S.unlocked = S.unlocked || [];
  for (const f of FACILITIES) {
    if (f.unlock > 0 && netWorth() >= f.unlock && !S.unlocked.includes(f.id)) {
      S.unlocked.push(f.id);
      setTimeout(() => toast(`New spot unlocked: <b>${esc(f.short)}</b>`, 'good', 4200), 1600);
      // put it on today's board right away
      if (S.today && !S.today.list.some((x) => x.fac === f.id && !x.locked)) {
        S.today.list = S.today.list.filter((x) => !x.locked);
        S.today.list.unshift({ fac: f.id, seed: Math.floor(Math.random() * 1e9), done: false });
        const next = FACILITIES.find((x) => !unlocked(x));
        if (next) S.today.list.push({ fac: next.id, seed: 0, locked: true });
      }
    }
  }
  for (const f of GARAGES) {
    if (netWorth() >= f.unlock && !S.unlocked.includes(f.id)) {
      S.unlocked.push(f.id);
      setTimeout(() => toast(`Garage sales unlocked: <b>${esc(f.short)}</b>`, 'good mf', 4600), 2400);
      if (S.today) {
        S.today.garages = (S.today.garages || []).filter((x) => !x.locked);
        if (!S.today.garages.some((x) => x.fac === f.id)) S.today.garages.unshift({ fac: f.id, seed: Math.floor(Math.random() * 1e9), done: false, when: 'Lien sale' });
        const next = GARAGES.find((x) => !unlocked(x));
        if (next) S.today.garages.push({ fac: next.id, seed: 0, locked: true });
      }
    }
  }
  save();
}

function endDay() {
  const msgs = [];
  S.day++;
  if (S.day >= S.rentDay) {
    const r = HOME_SIZES[S.home].rent;
    S.cash -= r;
    S.rentDay += 7;
    msgs.push({ html: `Rent's due on your unit: <b>−${money(r)}</b>`, kind: 'bad' });
  }
  if (S.cash < 60 && !S.items.length && !S.cards.length) {
    S.cash += 150;
    S.helped++;
    msgs.push({ html: 'Your cousin paid you <b>$150</b> to help clear out a garage. Back in business.', kind: 'good' });
  }
  rollDay();
  save();
  return msgs;
}

export function leaveHome() {
  unbindTap?.();
  unbindTap = null;
  if (H) disposeScene(H);
  H = null;
}

// ------------------------------------------------------------------ main panel
export function homePanel() {
  const r = rank(), nr = nextRank();
  const used = slotsUsed(), cap = capacity();
  const hs = HOME_SIZES[S.home];
  const days = S.rentDay - S.day;
  const showCars = S.cars.length > 0 || GARAGES.some((f) => unlocked(f));
  const p = panel(`
    <div class="homehead">
      <div><div class="rank">${esc(r.name)}</div><div class="muted small">${nr ? `${money(nr.at - netWorth())} to ${esc(nr.name)}` : 'Top of the heap.'}</div></div>
      <div class="small" style="text-align:right">Rent ${money(hs.rent)}<br><span class="muted">${days <= 0 ? 'due today' : days === 1 ? 'due tomorrow' : `due in ${days} days`}</span></div>
    </div>
    <div class="cap ${used > cap ? 'over' : ''}"><div class="row spread small"><span>Your ${hs.label} unit</span><span>${used} of ${cap} spaces</span></div><div class="bar"><i style="width:${clamp((used / cap) * 100, 0, 100)}%"></i></div></div>
    <button class="btn primary big" data-a="board" style="width:100%;margin-top:12px">Today's auctions</button>
    ${showCars ? `<div class="mfrow">
      <button class="btn mfg" data-a="cars"><b>Your cars</b><span>${S.cars.length} of ${S.bays} bays${S.cars.length ? ' · ' + moneyShort(S.cars.reduce((a, c) => a + c.value, 0)) : ''}</span></button>
      <button class="btn mf" data-a="race"${S.cars.length ? '' : ' disabled'}><b>Race</b><span>${S.cars.length ? 'Downtown Loop' : 'need a car'}</span></button>
    </div>` : ''}
    <div class="dock">
      <button class="btn" data-a="sell">Sell</button>
      <button class="btn" data-a="gear">Gear</button>
      <button class="btn" data-a="col">Collection</button>
    </div>`);
  $('[data-a=board]', p).onclick = () => { sfx('ui'); openBoard(); };
  $('[data-a=sell]', p).onclick = () => { sfx('ui'); openSell(); };
  $('[data-a=gear]', p).onclick = () => { sfx('ui'); openGear(); };
  $('[data-a=col]', p).onclick = () => { sfx('ui'); openCollection(); };
  if (showCars) {
    $('[data-a=cars]', p).onclick = () => { sfx('ui'); openCars(); };
    $('[data-a=race]', p).onclick = () => { sfx('ui'); openRace(); };
  }
  syncShift();
  refreshTop();
}

export function afterChange() {
  save();
  refreshTop();
  homePanel();
  dirty = true;
}
export function rebuildIfDirty() {
  if (!dirty || !H) return;
  dirty = false;
  buildScene();
}

// ------------------------------------------------------------------ board
export function openBoard() {
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button>
      <h2>Today's auctions</h2><p class="muted">Pick one. It takes the whole day.</p>
      <div class="board" style="margin-top:16px"></div>
      <div class="mfboard"><div class="mfbh"><span>Garage sales</span><em>Going Once × Midnight Frequency</em></div><div class="board"></div></div>
      <div class="foot"><button class="btn ghost" data-a="skip">Take the day off</button></div>`;
    $('.x', s).onclick = () => st.close();
    const b = $('.board', s);
    const rots = [-1.6, 1.1, -0.6, 1.8];
    S.today.list.forEach((e, i) => {
      const f = FAC[e.fac];
      const sizes = Object.keys(f.sizes).map((k) => SIZES[k].label).join(', ');
      const fl = el('button', 'flyer' + (e.locked ? ' locked' : '') + (e.done ? ' done' : ''));
      fl.style.setProperty('--r', rots[i % rots.length] + 'deg');
      fl.style.setProperty('--fc', f.flyer || (f.style === 'vault' ? '#8a6a1f' : f.door === '#f2ede2' ? f.wall : f.door));
      if (e.locked) {
        fl.disabled = true;
        fl.innerHTML = `<div class="fname">${esc(f.short)}</div><div class="fblurb">${esc(f.blurb)}</div><div class="fmeta">Unlocks at ${money(f.unlock)} net worth</div>`;
      } else {
        const crowd = e.crowd === 'busy' ? 'Big crowd expected.' : e.crowd === 'quiet' ? 'Rain forecast. Small crowd.' : '';
        fl.innerHTML = `<div class="swatch"></div><div class="fname">${esc(f.short)}</div><div class="fwhen">${esc(e.when || '')}</div>
          <div class="fblurb">${e.rumor ? `Rumor: one of these belonged to ${esc(RUMORS[e.rumor])}.` : esc(f.blurb)}${crowd ? ' ' + crowd : ''}</div>
          <div class="fmeta">${plural(f.lots, 'unit')} · ${esc(sizes)}<br>${f.fee ? `Sign-up ${money(f.fee)}` : 'Free to bid'}</div>`;
        fl.onclick = () => go(e, f);
      }
      b.appendChild(fl);
    });
    // the garages: same auctions, but there's a car in every one
    const gb = $('.mfboard .board', s);
    const gl = S.today.garages || [];
    if (!gl.length) $('.mfboard', s).hidden = true;
    gl.forEach((e, i) => {
      const f = FAC[e.fac];
      const fl = el('button', 'flyer gflyer' + (e.locked ? ' locked' : '') + (e.done ? ' done' : ''));
      fl.style.setProperty('--r', rots[(i + 1) % rots.length] + 'deg');
      fl.style.setProperty('--fc', f.flyer || f.door);
      if (e.locked) {
        fl.disabled = true;
        fl.innerHTML = `<div class="fname">${esc(f.short)}</div><div class="fblurb">${esc(f.blurb)}</div><div class="fmeta">Unlocks at ${money(f.unlock)} net worth</div>`;
      } else {
        const crowd = e.crowd === 'busy' ? 'Big crowd expected.' : e.crowd === 'quiet' ? 'Small crowd.' : '';
        fl.innerHTML = `<div class="swatch"></div><div class="fname">${esc(f.short)}</div><div class="fwhen">${esc(e.when || '')}</div>
          <div class="fblurb">${esc(f.blurb)}${crowd ? ' ' + crowd : ''}</div>
          <div class="fmeta">3 garages · ${['Class D–C', 'Class D–B', 'Class C–A', 'Class B–S', 'Class A–S'][f.tier]} cars<br>Sign-up ${money(f.fee)}</div>`;
        fl.onclick = () => go(e, f);
      }
      gb.appendChild(fl);
    });
    $('[data-a=skip]', s).onclick = async () => {
      sfx('ui');
      st.close();
      await fade(true);
      const msgs = endDay();
      buildScene();
      homePanel();
      await fade(false);
      toast(`Day ${S.day}. New flyers on the board.`, '', 2600);
      for (const m of msgs) toast(m.html, m.kind, 4200);
    };
  }, { cls: 'wide' });

  const go = async (e, f) => {
    sfx('ui');
    if (slotsUsed() > capacity()) {
      toast('Your unit\'s packed. Sell some stuff (or move up a size) first.', 'bad', 3600);
      return;
    }
    if (f.garage && S.cars.length >= S.bays) {
      toast(`Every bay's full (${S.cars.length} of ${S.bays}). Sell a car or rent another bay first.`, 'bad', 3800);
      return;
    }
    if (S.cash < f.fee + 20) {
      toast(`You need at least ${money(f.fee + 20)} to make it worth the drive.`, 'bad', 3200);
      return;
    }
    st.close();
    S.cash -= f.fee;
    e.done = true;
    S.stats.auctions++;
    save();
    leaveHome();
    panel(null);
    window.__mode = 'day';
    await auctionDay({ fac: f, seed: e.seed, entry: e, onEnd: (day) => goHome({ fromDay: day, fadeIn: false }) });
  };
}

// ------------------------------------------------------------------ item sheet
async function itemSheet(it) {
  const offer = offerFor(it);
  const btns = [{ label: `Sell · ${money(offer)}`, cls: 'primary', value: 'sell' }];
  if (it.special === 'wax' || it.special === 'pack') btns.push({ label: 'Rip it open', cls: '', value: 'rip' });
  btns.push({ label: 'Keep', cls: '', value: 'keep' });
  const v = await revealItem(it, { buttons: btns, headline: `${TIERS[tierOf(it.value)].name}${isHot(it) ? ' · hot right now' : ''}` });
  if (v === 'sell') sellItem(it, offer);
  else if (v === 'rip') await ripSealed(it);
  rebuildIfDirty();
}

async function ripSealed(it) {
  const res = await ripCards(it.cardList, { title: it.name, sub: `Sealed value was ${money(it.sealed)}`, sealed: true });
  S.items = S.items.filter((x) => x !== it);
  for (const c of it.cardList) {
    if (c.value >= 1) S.cards.push(c);
    else {
      S.bulk.n++;
      S.bulk.value = Math.round((S.bulk.value + c.value) * 100) / 100;
    }
  }
  S.stats.cardsPulled += it.cardList.length;
  toast(res.total >= it.sealed ? `Ripped it. <b>${money(res.total)}</b> in cards — beat the box.` : `Ripped it. ${money(res.total)} in cards. Should've kept it sealed.`, res.total >= it.sealed ? 'good' : 'bad', 3600);
  afterChange();
}

function sellItem(it, offer) {
  S.items = S.items.filter((x) => x !== it);
  S.cash += offer;
  S.stats.earned += offer;
  sfx('cash');
  toast(`Sold ${esc(it.name)} for <b>${money(offer)}</b>`, 'good', 2200);
  afterChange();
}

function sellCard(c, offer) {
  S.cards = S.cards.filter((x) => x !== c);
  S.cash += offer;
  S.stats.earned += offer;
  sfx('cash');
  toast(`Sold ${esc(c.player)} for <b>${money(offer)}</b>`, 'good', 2200);
  afterChange();
}

// ------------------------------------------------------------------ sell
const cardThumbs = new Map();
function cardThumb(c) {
  if (cardThumbs.has(c.id)) return cardThumbs.get(c.id);
  const cv = drawCardFront(c, 0.4);
  const url = cv.toDataURL('image/jpeg', 0.85);
  cardThumbs.set(c.id, url);
  return url;
}

function moodWord(m) {
  return m > 0.83 ? 'in a great mood' : m > 0.78 ? 'in a decent mood' : 'grumpy today';
}

export function openSell(tab = 'stuff') {
  const st = modal((s) => {
    const t = S.today;
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button>
      <h2>Sell</h2>
      <div class="chalk">Hot this week: ${t.hot.map((h) => esc(CAT_NAMES[h] || h)).join(' &amp; ')}<small>Dot the dealer is ${moodWord(t.mood)}. Hot stuff goes for more.</small></div>
      <div class="tabs" role="tablist"><button data-t="stuff">Stuff</button><button data-t="cards">Cards</button></div>
      <div class="list"></div>
      <div class="foot"></div>`;
    $('.x', s).onclick = () => st.close();
    for (const b of $$('.tabs button', s)) b.onclick = () => { sfx('ui'); tab = b.dataset.t; render(); };
  }, { cls: 'wide', onClose: () => rebuildIfDirty() });

  let token = 0;
  render();
  function render() {
    const s = st.sheet;
    for (const b of $$('.tabs button', s)) b.classList.toggle('on', b.dataset.t === tab);
    const list = $('.list', s);
    const foot = $('.foot', s);
    list.innerHTML = '';
    foot.innerHTML = '';
    const my = ++token;
    if (tab === 'stuff') {
      $$('.tabs button', s)[0].textContent = `Stuff (${S.items.length})`;
      $$('.tabs button', s)[1].textContent = `Cards (${S.cards.length + (S.bulk.n ? 1 : 0)})`;
      const items = S.items.slice().sort((a, b) => (isHot(b) - isHot(a)) || b.value - a.value);
      if (!items.length) list.innerHTML = '<p class="muted">Nothing to sell. Go win a unit.</p>';
      const imgs = [];
      for (const it of items) {
        const offer = offerFor(it);
        const row = el('div', 'item-row' + (isHot(it) ? ' hot' : ''));
        const tier = tierOf(it.value);
        const haggled = S.haggled[it.uid];
        row.innerHTML = `<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
          <div><div class="nm">${esc(it.name)}</div><div class="meta">${isHot(it) ? '<span class="pill hot">hot</span> ' : ''}${tier >= 3 ? `<span class="pill t${tier}">${TIERS[tier].name}</span> ` : ''}worth ${money(it.value)}${it.cond ? ' · ' + esc(it.cond) : ''}</div></div>
          <div class="acts"><button class="btn primary" data-a="sell">${money(offer)}</button>${haggled ? '' : '<button class="btn" data-a="haggle">Haggle</button>'}</div>`;
        $('[data-a=sell]', row).onclick = () => { sellItem(it, offer); render(); };
        const hg = $('[data-a=haggle]', row);
        if (hg) hg.onclick = () => { haggle(it); render(); };
        $('img', row).onclick = () => { st.close(); itemSheet(it); };
        list.appendChild(row);
        imgs.push([$('img', row), it]);
      }
      const junk = items.filter((it) => it.value < 25);
      if (junk.length > 1) {
        const tot = junk.reduce((a, it) => a + offerFor(it), 0);
        const b = el('button', 'btn', `Sell everything under $25 · ${money(tot)}`);
        b.onclick = () => {
          for (const it of junk) {
            S.items = S.items.filter((x) => x !== it);
            S.cash += offerFor(it);
            S.stats.earned += offerFor(it);
          }
          sfx('cash');
          toast(`Cleared out ${plural(junk.length, 'thing')} for <b>${money(tot)}</b>`, 'good');
          afterChange();
          render();
        };
        foot.appendChild(b);
      }
      // thumbnails, a few at a time so the sheet opens instantly
      (async () => {
        for (const [img, it] of imgs) {
          if (my !== token) return;
          img.src = Stage.thumb(it.model, it.mp, 112);
          await new Promise((r) => setTimeout(r, 0));
        }
      })();
    } else {
      const cards = S.cards.slice().sort((a, b) => b.value - a.value);
      if (!cards.length && !S.bulk.n) list.innerHTML = '<p class="muted">No cards yet. Keep an eye out for binders and shoeboxes.</p>';
      if (S.bulk.n) {
        const off = Math.max(1, Math.round(S.bulk.value * 0.9 * 100) / 100);
        const row = el('div', 'item-row');
        row.innerHTML = `<div style="width:56px;height:56px;border-radius:6px;background:#ece6d8;display:grid;place-items:center" class="marker">×${S.bulk.n}</div>
          <div><div class="nm">Bulk commons</div><div class="meta">${plural(S.bulk.n, 'card')} worth under a buck each</div></div>
          <div class="acts"><button class="btn primary" data-a="sell">${money(off)}</button></div>`;
        $('[data-a=sell]', row).onclick = () => {
          S.cash += off;
          S.stats.earned += off;
          S.bulk = { n: 0, value: 0 };
          sfx('cash');
          toast(`Sold the bulk box for <b>${money(off)}</b>`, 'good');
          afterChange();
          render();
        };
        list.appendChild(row);
      }
      for (const c of cards) {
        const offer = offerFor({ ...c, isCard: true, uid: c.id });
        const row = el('div', 'item-row' + (isHot({ isCard: true }) ? ' hot' : ''));
        row.innerHTML = `<img alt="" src="${cardThumb(c)}" style="object-fit:cover">
          <div><div class="nm">${esc(cardTitle(c))}</div><div class="meta">${esc(rarityLabel(c))}${c.grade ? ' · ' + c.grade : ''} · worth ${money(c.value)}</div></div>
          <div class="acts"><button class="btn primary" data-a="sell">${money(offer)}</button></div>`;
        $('[data-a=sell]', row).onclick = () => { sellCard(c, offer); render(); };
        $('img', row).onclick = async () => {
          const v = await cardSheet(c, { buttons: [{ label: `Sell · ${money(offer)}`, cls: 'primary', value: 'sell' }] });
          if (v === 'sell') sellCard(c, offer);
          openSell('cards');
        };
        list.appendChild(row);
      }
      const cheap = cards.filter((c) => c.value < 10);
      if (cheap.length > 1) {
        const tot = cheap.reduce((a, c) => a + offerFor({ ...c, isCard: true, uid: c.id }), 0);
        const b = el('button', 'btn', `Sell cards under $10 · ${money(tot)}`);
        b.onclick = () => {
          for (const c of cheap) {
            S.cards = S.cards.filter((x) => x !== c);
            const o = offerFor({ ...c, isCard: true, uid: c.id });
            S.cash += o;
            S.stats.earned += o;
          }
          sfx('cash');
          toast(`Sold ${plural(cheap.length, 'card')} for <b>${money(tot)}</b>`, 'good');
          afterChange();
          render();
        };
        foot.appendChild(b);
      }
    }
  }

  function haggle(it) {
    const r = Math.random();
    const chance = 0.42 + S.upgrades.gab * 0.08;
    if (r < chance) {
      S.haggled[it.uid] = 1.08 + Math.random() * 0.14;
      sfx('coin');
      toast(`“Fine. ${money(offerFor(it))}, and that's it.”`, 'good', 2400);
    } else {
      S.haggled[it.uid] = 0.92;
      sfx('fail');
      toast(`“Now it's ${money(offerFor(it))}. Keep pushing.”`, 'bad', 2400);
    }
    save();
  }
}

// ------------------------------------------------------------------ gear
export function openGear() {
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button><h2>Gear</h2><p class="muted">Better tools, better odds.</p><div class="list" style="margin-top:12px"></div>
      <h3>Your unit</h3><div class="unitbox"></div>
      <h3>Door color</h3><div class="swatches"></div>
      <h3>Make it yours</h3><div class="decor"></div>`;
    $('.x', s).onclick = () => st.close();
  }, { cls: 'wide', onClose: () => rebuildIfDirty() });
  render();

  function render() {
    const s = st.sheet;
    const list = $('.list', s);
    list.innerHTML = '';
    for (const u of UPGRADES) {
      const lv = S.upgrades[u.id];
      const cur = u.levels[lv];
      const nxt = u.levels[lv + 1];
      const row = el('div', 'upg');
      row.innerHTML = `<div><b>${esc(u.name)}</b> · <span>${esc(cur.name)}</span>
        <div class="lv">${u.levels.map((_, i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</div>
        ${nxt ? `<div class="small muted" style="margin-top:4px">Next: ${esc(nxt.name)}${nxt.desc ? ' — ' + esc(nxt.desc) : ''}</div>` : '<div class="small muted" style="margin-top:4px">Maxed out.</div>'}</div>
        ${nxt ? `<button class="btn ${S.cash >= nxt.price ? 'primary' : ''}" ${S.cash >= nxt.price ? '' : 'disabled'}>${money(nxt.price)}</button>` : ''}`;
      const b = $('button', row);
      if (b) b.onclick = () => {
        if (S.cash < nxt.price) return;
        S.cash -= nxt.price;
        S.upgrades[u.id]++;
        sfx('cash');
        toast(`Got the <b>${esc(nxt.name)}</b>`, 'good');
        afterChange();
        render();
      };
      list.appendChild(row);
    }
    // unit size
    const ub = $('.unitbox', s);
    const hs = HOME_SIZES[S.home], nx = HOME_SIZES[S.home + 1];
    ub.innerHTML = `<div class="upg"><div><b>${hs.label}</b> · ${hs.slots} spaces · rent ${money(hs.rent)} a week
      ${nx ? `<div class="small muted" style="margin-top:4px">Move up to ${nx.label}: ${nx.slots} spaces, rent ${money(nx.rent)} a week.</div>` : '<div class="small muted">Biggest one they have.</div>'}</div>
      ${nx ? `<button class="btn ${S.cash >= nx.price ? 'primary' : ''}" ${S.cash >= nx.price ? '' : 'disabled'}>${money(nx.price)}</button>` : ''}</div>`;
    const ubtn = $('button', ub);
    if (ubtn) ubtn.onclick = () => {
      if (S.cash < nx.price) return;
      S.cash -= nx.price;
      S.home++;
      sfx('cash');
      toast(`Moved into a <b>${nx.label}</b>. Room to breathe.`, 'good');
      afterChange();
      render();
    };
    renderDecor($('.decor', s), render);
    const sw = $('.swatches', s);
    sw.innerHTML = '';
    for (const c of DOORS) {
      const b = el('button', c === S.door ? 'on' : '');
      b.style.background = c;
      b.setAttribute('aria-label', 'Door color ' + c);
      b.onclick = () => {
        sfx('ui');
        S.door = c;
        afterChange();
        render();
      };
      sw.appendChild(b);
    }
  }
}

// decor: buy once, then swap freely. Plus where your unit is and the doormat.
function renderDecor(box, rerender) {
  box.innerHTML = '';
  const D = S.decor;
  const row = (label, chips) => {
    const r = el('div', 'drow');
    r.innerHTML = `<span class="dlab">${esc(label)}</span><div class="chips"></div>`;
    for (const c of chips) $('.chips', r).appendChild(c);
    box.appendChild(r);
  };
  const chip = (text, sub, on, can, fn) => {
    const b = el('button', 'chip2' + (on ? ' on' : ''), `${esc(text)}${sub ? `<small>${sub}</small>` : ''}`);
    b.disabled = !can && !on;
    b.onclick = fn;
    return b;
  };
  for (const [cat, info] of Object.entries(DECOR)) {
    const chips = [chip('None', '', !D[cat], true, () => { sfx('ui'); D[cat] = null; afterChange(); rerender(); })];
    for (const it of info.list) {
      const own = D.owned.includes(it.id);
      chips.push(chip(it.name, own ? '' : money(it.price), D[cat] === it.id, own || S.cash >= it.price, () => {
        if (!own) {
          if (S.cash < it.price) return;
          S.cash -= it.price;
          D.owned.push(it.id);
          sfx('cash');
          toast(`Bought the <b>${esc(it.name.toLowerCase())}</b>.`, 'good', 2000);
        } else sfx('ui');
        D[cat] = it.id;
        afterChange();
        rerender();
      }));
    }
    row(info.name, chips);
  }
  // where your unit is: any place you've unlocked
  const places = FACILITIES.filter((f) => unlocked(f)).map((f) => chip(f.short, '', homePlace() === f, true, () => {
    sfx('ui');
    D.place = f.id;
    toast(`Moved your stuff to <b>${esc(f.short)}</b>. Same rent.`, 'good', 2200);
    afterChange();
    rerender();
  }));
  row('Location', places);
  const m = el('div', 'drow');
  m.innerHTML = `<span class="dlab">Doormat</span><div class="chips"><input class="matin" maxlength="14" spellcheck="false" aria-label="Doormat text"><button class="chip2">Print it</button></div>`;
  const inp = $('input', m);
  inp.value = D.mat || 'WELCOME';
  $('button', m).onclick = () => {
    const v = inp.value.replace(/[^\w !?'&.-]/g, '').trim().toUpperCase().slice(0, 14) || 'WELCOME';
    D.mat = v;
    sfx('stamp');
    toast(`New doormat: <b>${esc(v)}</b>`, 'good', 1800);
    afterChange();
    rerender();
  };
  box.appendChild(m);
}

// send a card off to be graded. Comes back slabbed, better or worse.
const GRADES = [
  { n: 10, label: 'GEM 10', m: 3 },
  { n: 9, label: 'MINT 9', m: 1.7 },
  { n: 8, label: 'NM-MT 8', m: 1.15 },
  { n: 7, label: 'NM 7', m: 0.95 },
  { n: 6, label: 'EX-MT 6', m: 0.8 },
];
const GRADE_ODDS = {
  'GEM 10': [0.45, 0.4, 0.15, 0, 0],
  'MINT 9': [0.15, 0.5, 0.3, 0.05, 0],
  NM: [0.05, 0.25, 0.4, 0.2, 0.1],
  EX: [0, 0.08, 0.27, 0.35, 0.3],
};
async function gradeCard(c) {
  if (S.cash < GRADE_FEE) return toast('Not enough cash for grading.', 'bad', 2000);
  S.cash -= GRADE_FEE;
  const odds = GRADE_ODDS[c.grade] || GRADE_ODDS.EX;
  const rng = new RNG((Date.now() % 1e9) + c.value * 7);
  const g = rng.weighted(GRADES.map((x, i) => ({ ...x, w: odds[i] }))) || GRADES[3];
  const prem = c.grade === 'GEM 10' ? 2.2 : c.grade === 'MINT 9' ? 1.4 : 1;
  const before = c.value;
  c.value = Math.max(1, niceRound((c.value / prem) * g.m));
  c.grade = g.label;
  c.slab = true;
  save();
  refreshTop();
  homePanel();
  const up = c.value >= before;
  sfx(up ? 'reveal' : 'fail', up ? Math.min(4, g.n - 6) : 0);
  if (g.n === 10) confetti(90);
  await cardSheet(c, { buttons: [] , headline: `Graded ${g.label}` });
  toast(`Came back <b>${esc(g.label)}</b>. ${up ? `Now worth ${money(c.value)}.` : `Worth ${money(c.value)} now. Ouch.`}`, up ? 'good' : 'bad', 3200);
}

// ------------------------------------------------------------------ collection
export function openCollection(tab = 'binder') {
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button><h2>Collection</h2>
      <div class="tabs"><button data-t="binder">Binder</button><button data-t="finds">Finds</button><button data-t="records">Records</button></div><div class="body"></div>`;
    $('.x', s).onclick = () => st.close();
    for (const b of $$('.tabs button', s)) b.onclick = () => { sfx('ui'); tab = b.dataset.t; render(); };
  }, { cls: 'wide', onClose: () => rebuildIfDirty() });
  render();

  function render() {
    const s = st.sheet;
    for (const b of $$('.tabs button', s)) b.classList.toggle('on', b.dataset.t === tab);
    const body = $('.body', s);
    body.innerHTML = '';
    if (tab === 'binder') {
      const cards = S.cards.slice().sort((a, b) => b.value - a.value);
      const tot = cards.reduce((a, c) => a + c.value, 0);
      body.innerHTML = `<p class="muted">${plural(cards.length, 'card')} · ${money(tot)}${S.bulk.n ? ` · plus ${S.bulk.n} commons` : ''}</p><div class="cardgrid"></div>`;
      if (!cards.length) body.innerHTML += '<p>Empty binder. Cards turn up in binders, shoeboxes and sealed boxes — sports units especially.</p>';
      const g = $('.cardgrid', body);
      for (const c of cards) {
        const b = el('button', 'cardthumb');
        b.innerHTML = `<img alt="${esc(cardTitle(c))}" src="${cardThumb(c)}"><b>${money(c.value)}</b>`;
        b.onclick = async () => {
          sfx('card');
          const offer = offerFor({ ...c, isCard: true, uid: c.id });
          const btns = [{ label: `Sell · ${money(offer)}`, cls: '', value: 'sell' }];
          if (!c.slab && c.value >= 5) btns.unshift({ label: `Get it graded · ${money(GRADE_FEE)}`, cls: 'primary', value: 'grade' });
          const v = await cardSheet(c, { buttons: btns });
          if (v === 'sell') sellCard(c, offer);
          if (v === 'grade') await gradeCard(c);
          openCollection('binder');
        };
        g.appendChild(b);
      }
    } else if (tab === 'finds') {
      const defs = Object.values(DEFS);
      const got = defs.filter((d) => S.found[d.id]).length;
      body.innerHTML = `<p class="muted">Found ${got} of ${defs.length} kinds of things.</p><div class="catlist"></div>`;
      const cl = $('.catlist', body);
      const sorted = defs.slice().sort((a, b) => (S.found[b.id] ? 1 : 0) - (S.found[a.id] ? 1 : 0) || a.name.localeCompare(b.name));
      for (const d of sorted) {
        const n = S.found[d.id];
        const vfound = (d.v2 || []).filter((v) => S.found['v:' + v.name]);
        const x = el('div', n ? (vfound.length ? 'v' : '') : 'no');
        x.innerHTML = n ? `${esc(d.name)} <span class="muted">×${n}</span>${vfound.length ? `<br><b>★ ${vfound.map((v) => esc(v.name)).join(', ')}</b>` : ''}` : '???';
        cl.appendChild(x);
      }
    } else {
      const st2 = S.stats;
      body.innerHTML = `<div class="list">
        ${[
          ['Net worth', money(netWorth())],
          ['Cash', money(S.cash)],
          ['Stuff in your unit', money(itemsValue())],
          ['Days', S.day],
          ['Auctions attended', st2.auctions],
          ['Units bought', st2.units],
          ['Spent on units', money(st2.spent)],
          ['Made selling', money(st2.earned)],
          ['Best find', st2.best ? `${esc(st2.best.name)} · ${money(st2.best.value)}` : '—'],
          ['Best flip', st2.bestProfit != null ? money(st2.bestProfit) : '—'],
          ['Cards pulled', st2.cardsPulled],
        ].map(([k, v]) => `<div class="row spread" style="border-bottom:1px dashed #bdb5a3;padding:6px 0"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>`;
    }
  }
}

// ------------------------------------------------------------------ net worth / menu
export function openWorth() {
  const nr = nextRank();
  modal(`<button class="icon x" aria-label="Close">${ICONS.close}</button><h2>${esc(rank().name)}</h2>
    <div class="list" style="margin-top:8px">
      <div class="row spread"><span>Cash</span><b>${money(S.cash)}</b></div>
      <div class="row spread"><span>Stuff (appraised)</span><b>${money(itemsValue())}</b></div>
      <div class="row spread" style="border-top:2px dashed var(--ink);padding-top:6px"><span>Net worth</span><b>${money(netWorth())}</b></div>
    </div>
    <p class="muted" style="margin-top:12px">${nr ? `${money(nr.at - netWorth())} more to make <b>${esc(nr.name)}</b>.` : 'You made it. Storage legend.'}</p>`);
  $('#modal .x').onclick = () => closeModal();
}

export function howToPlay() {
  return new Promise((res) => {
    const st = modal(`<h2>How it works</h2>
      <ol style="padding-left:20px;margin:8px 0;display:grid;gap:8px">
        <li><b>Pick an auction</b> off the board. Each one takes a day.</li>
        <li>When the door rolls up you get <b>a few seconds with a flashlight</b>. Look for labels, safes, anything that isn't a mattress.</li>
        <li><b>Bid</b> against the regulars. Everyone has a limit. Some have hunches.</li>
        <li><b>Dig</b> through what you win. Keep the good stuff in your unit and sell it to the dealer.</li>
      </ol>
      <p class="muted">Rent's due every 7 days. Grow your net worth to unlock fancier places.</p>
      <div class="foot"><button class="btn primary big">Got it</button></div>`);
    $('#modal .foot .btn').onclick = () => { sfx('ui'); st.close(); };
    st.closed.then(res);
  });
}
