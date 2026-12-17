// Going Once × Midnight Frequency, at home: your cars, selling them, renting
// another bay, and putting one on the line in a street race.
import { $, $$, el, esc, money, moneyShort, plural } from './util.js';
import { S, save } from './state.js';
import { CAR_BY_ID, CAR_PARTS, PART_BY_ID, carName, legendOf, carOffer } from './carcore.js';
import { Stage } from './stage.js';
import { sfx, ambience } from './audio.js';
import { toast, modal, ask, confetti, ICONS } from './ui.js';
import { runRace, STAKES, LEVELS, PAYS, TRACK } from './race.js';
import { afterChange, rebuildIfDirty } from './home.js';

export const BAY_PRICES = [0, 0, 12000, 30000, 75000, 160000]; // price of bay n+1 (index = bays you have)
export const MAX_BAYS = 6;

const mood = () => S.today?.mood ?? 0.8;
export const offerForCar = (c) => carOffer(c, mood(), S.upgrades.gab);

function carThumb(img, c) {
  img.src = Stage.thumb('mfcar', { car: { id: c.id, look: c.look, uid: c.uid } }, 140);
}

// ------------------------------------------------------------------ the list
export function openCars() {
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button>
      <div class="mfkicker">GOING ONCE × MIDNIGHT FREQUENCY</div>
      <h2>Your garage</h2>
      <p class="muted" data-r="sub"></p>
      <div class="list"></div>
      <div class="foot"></div>`;
    $('.x', s).onclick = () => st.close();
  }, { cls: 'wide', onClose: () => rebuildIfDirty() });
  let token = 0;
  const render = () => {
    const s = st.sheet;
    const list = $('.list', s), foot = $('.foot', s);
    list.innerHTML = '';
    foot.innerHTML = '';
    $('[data-r=sub]', s).textContent = `${plural(S.cars.length, 'car')} in ${plural(S.bays, 'bay')}.${S.cars.length > S.bays ? ' Over capacity: sell one before the next garage sale.' : ''}`;
    if (!S.cars.length) list.innerHTML = '<p class="muted">No cars yet. Win a garage at a lien sale and whatever\'s parked inside is yours.</p>';
    const imgs = [];
    const my = ++token;
    for (const c of S.cars.slice().sort((a, b) => b.value - a.value)) {
      const offer = offerForCar(c);
      const L = legendOf(c);
      const row = el('div', 'item-row car-row');
      row.innerHTML = `<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
        <div><div class="nm">${esc(carName(c))}</div><div class="meta">${L ? `<span class="pill t4">${esc(L.name)}'s</span> ` : ''}<span class="pill cls">${c.cls}</span> worth ${money(c.value)}${c.paid ? ` · paid ${moneyShort(c.paid)} for the lot` : ''}</div></div>
        <div class="acts"><button class="btn mf" data-a="race">Race</button><button class="btn" data-a="sell">${money(offer)}</button></div>`;
      $('[data-a=sell]', row).onclick = async () => { if (await sellCar(c, offer)) render(); };
      $('[data-a=race]', row).onclick = () => { st.close(); openRace(c); };
      $('img', row).onclick = () => { st.close(); carSheet(c); };
      list.appendChild(row);
      imgs.push([$('img', row), c]);
    }
    if (S.bays < MAX_BAYS) {
      const price = BAY_PRICES[S.bays];
      const b = el('button', 'btn', `Rent another bay · ${money(price)}`);
      b.disabled = S.cash < price;
      b.onclick = () => {
        if (S.cash < price) return;
        S.cash -= price;
        S.bays++;
        sfx('cash');
        toast(`Another bay. Room for <b>${plural(S.bays, 'car')}</b> now.`, 'good');
        afterChange();
        render();
      };
      foot.appendChild(b);
    }
    (async () => {
      for (const [img, c] of imgs) {
        if (my !== token) return;
        carThumb(img, c);
        await new Promise((r) => setTimeout(r, 0));
      }
    })();
  };
  render();
}

async function sellCar(c, offer) {
  const ok = await ask(`Sell the ${esc(c.model)}?`, `<p>Halcyon Motors will give you <b>${money(offer)}</b> for it. It's worth about ${money(c.value)}.</p>`, [{ label: `Sell · ${money(offer)}`, cls: 'primary', value: 'yes' }, { label: 'Keep it', value: 'no' }]);
  if (ok !== 'yes') return false;
  S.cars = S.cars.filter((x) => x !== c);
  S.cash += offer;
  S.stats.earned += offer;
  sfx('cash');
  toast(`Sold the ${esc(carName(c))} for <b>${money(offer)}</b>`, 'good', 2600);
  afterChange();
  return true;
}

// ------------------------------------------------------------------ one car
export async function carSheet(c) {
  const offer = offerForCar(c);
  const L = legendOf(c);
  const spec = CAR_BY_ID[c.id];
  const v = await new Promise((res) => {
    const st = modal((s) => {
      s.innerHTML = `
        <div class="stage wide"></div>
        <span class="tier">${L ? `${esc(L.name)}'s car` : `Class ${spec.cls}`}</span>
        <div class="cc-make">${spec.year} ${esc(spec.make)}</div>
        <div class="name">${esc(spec.model)}</div>
        <div class="cond">${esc(spec.blurb)}</div>
        <div class="cc-lines">${c.lines.map((l) => `<div class="cc-line"><span class="cc-n">${esc(PART_BY_ID[l.id].name)}</span><span class="cc-g">${esc(l.grade)}</span><span class="cc-v">${money(l.value)}</span></div>`).join('')}</div>
        <div><span class="pricetag">${money(c.value)}</span></div>
        <div class="foot three">
          <button class="btn mf" data-v="race">Race it</button>
          <button class="btn primary" data-v="sell">Sell · ${money(offer)}</button>
          <button class="btn" data-v="keep">Keep</button>
        </div>`;
      for (const b of $$('.foot .btn', s)) b.onclick = () => { sfx('ui'); st.close(b.dataset.v); };
      requestAnimationFrame(() => Stage.show($('.stage', s), 'mfcar', { car: { id: c.id, look: c.look, uid: c.uid } }));
    }, { cls: 'reveal carcard t' + (L ? 4 : 2) });
    st.closed.then((x) => { Stage.hide(); res(x); });
  });
  if (v === 'sell') await sellCar(c, offer);
  else if (v === 'race') openRace(c);
  rebuildIfDirty();
}

// ------------------------------------------------------------------ race
export function openRace(pre = null) {
  if (!S.cars.length) {
    toast('You need a car first. Garages are on the auction board.', '', 3000);
    return;
  }
  let car = pre && S.cars.includes(pre) ? pre : S.cars.slice().sort((a, b) => b.value - a.value)[0];
  let level = 0;
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button>
      <div class="mfrace">
        <div class="mflogo"><b>MIDNIGHT</b><i></i><span>FREQUENCY</span></div>
        <div class="mft">${esc(TRACK.name)}</div>
        <p class="mfb">${esc(TRACK.blurb)} Five rivals, same class as your car. Win and it pays three times your stake.</p>
        <div class="mfh">Your car</div><div class="mfcars"></div>
        <div class="mfh">Stakes</div><div class="mfstakes"></div>
        <div class="mfpay"></div>
        <div class="foot"><button class="btn mf big" data-a="go"></button></div>
        <p class="mfhelp">${matchMedia('(pointer: coarse)').matches ? 'Hold your phone sideways. Thumb on the left to steer, gas and brake on the right.' : 'Arrows or WASD to drive, Space for the handbrake, Shift for nitrous. A gamepad works too.'}</p>
      </div>`;
    $('.x', s).onclick = () => st.close();
  }, { cls: 'wide mfsheet' });
  const render = () => {
    const s = st.sheet;
    const spec = CAR_BY_ID[car.id];
    const cars = $('.mfcars', s);
    cars.innerHTML = '';
    for (const c of S.cars) {
      const b = el('button', 'mfcar' + (c === car ? ' on' : ''), `<b>${esc(c.model)}</b><small>${c.year} ${esc(c.make)} · ${c.cls}</small>`);
      b.onclick = () => { sfx('ui'); car = c; render(); };
      cars.appendChild(b);
    }
    const stakes = STAKES[spec.cls];
    const box = $('.mfstakes', s);
    box.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = el('button', 'mfstake' + (i === level ? ' on' : ''), `<b>${money(stakes[i])}</b><span>${esc(L.name)}</span><small>${esc(L.blurb)}</small>`);
      b.disabled = S.cash < stakes[i];
      b.onclick = () => { sfx('ui'); level = i; render(); };
      box.appendChild(b);
    });
    if (S.cash < stakes[level]) level = Math.max(0, stakes.findIndex((x) => S.cash >= x));
    const stake = stakes[level];
    $('.mfpay', s).innerHTML = PAYS.map((k, i) => `<span><em>${['1st', '2nd', '3rd'][i]}</em>${money(Math.round(stake * k))}</span>`).join('') + '<span class="lose"><em>4th–6th</em>$0</span>';
    const go = $('[data-a=go]', s);
    go.textContent = S.cash >= stake ? `Race for ${money(stake)}` : `You need ${money(stake)}`;
    go.disabled = S.cash < stake;
    go.onclick = async () => {
      sfx('ui');
      st.close();
      const res = await runRace({ car, stake, level });
      ambience('outdoor');
      if (res.cancelled) {
        toast('Backed out before the lights. Stake\'s still yours.', '', 2600);
        return;
      }
      afterChange();
      if (res.out) toast(`Forfeited. <b>−${money(stake)}</b>`, 'bad', 3600);
      else if (res.pay > stake) {
        sfx('reveal', res.place === 1 ? 4 : 2);
        if (res.place === 1) confetti(120);
        toast(`${res.place === 1 ? '<b>You won!</b>' : `${ordinal(res.place)} place.`} Took home <b>${money(res.pay)}</b> (+${money(res.net)})`, 'good', 4200);
      } else if (res.pay === stake) toast(`3rd place. Got your stake back.`, '', 3600);
      else toast(`${ordinal(res.place)} place. <b>−${money(stake)}</b>`, 'bad', 3600);
    };
  };
  render();
}

function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10 < 4 ? n % 10 : 0] || 'th');
}

void CAR_PARTS;
