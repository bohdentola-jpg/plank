// The fun part: item reveals, ripping cards, and the receipt.
import { $, el, esc, money, plural, clamp } from './util.js';
import { modal, closeModal, confetti } from './ui.js';
import { Stage } from './stage.js';
import { sfx, vibrate } from './audio.js';
import { tierOf, standsOut, TIERS, DEFS } from './items.js';
import { drawCardFront, drawCardBack, cardTitle, rarityLabel } from './cards.js';

const TIER_WORD = ['Junk', 'Fair find', 'Good find', 'Great find', 'Jackpot!'];

function condLine(it) {
  if (it.special === 'wax' || it.special === 'pack') return 'Factory sealed';
  if (it.special === 'binder' || it.special === 'cards') return `${plural(it.cardList?.length || it.cards || 0, 'card')} inside`;
  if (it.special === 'slab') return 'Graded and slabbed';
  return it.cond ? `${it.cond} condition` : '';
}

// Show one found item, big. buttons: [{label, cls, value}] Returns chosen value.
export function revealItem(it, { buttons = null, headline = null, value = null, extraCls = '', tier: forced = null } = {}) {
  const v = value ?? it.value;
  const tier = forced ?? tierOf(v);
  sfx('reveal', tier);
  if (tier >= 3) {
    vibrate(tier >= 4 ? [30, 40, 60] : 30);
    confetti(tier >= 4 ? 140 : 60);
  }
  return new Promise((res) => {
    const st = modal((s) => {
      s.innerHTML = `
        <div class="stage"></div>
        <span class="tier">${headline || TIER_WORD[tier]}</span>
        <div class="name">${esc(it.name)}</div>
        <div class="cond">${esc(condLine(it))}</div>
        ${it.note ? `<p class="note">“${esc(it.note)}”</p>` : ''}
        <div><span class="pricetag">${money(v)}</span></div>
        <div class="foot"></div>`;
      const foot = $('.foot', s);
      const list = buttons || [{ label: 'Nice', cls: 'primary', value: 'ok' }];
      for (const b of list) {
        const btn = el('button', 'btn ' + (b.cls || ''), b.label);
        btn.onclick = () => {
          sfx('ui');
          st.close(b.value);
        };
        foot.appendChild(btn);
      }
      requestAnimationFrame(() => Stage.show($('.stage', s), it.model, it.mp));
    }, { cls: 'reveal t' + tier + (extraCls ? ' ' + extraCls : ''), dismiss: !buttons || buttons.length === 1, onClose: () => {} });
    st.closed.then((val) => {
      Stage.hide();
      res(val ?? (buttons ? buttons[0].value : 'ok'));
    });
  });
}

// ------------------------------------------------------------------ cards
// Flip through a stack of cards one by one. Resolves when done.
export function ripCards(cards, { title = 'Cards', sub = '', sealed = false } = {}) {
  return new Promise((resolve) => {
    sfx(sealed ? 'rip' : 'rustle');
    const box = el('div', 'rip');
    box.innerHTML = `
      <div class="rtitle"><b>${esc(title)}</b><span>${esc(sub)}</span></div>
      <div class="deck" role="button" aria-label="Flip the next card" tabindex="0"></div>
      <div>
        <div class="val"></div>
        <div class="rbtns"><button class="btn" data-a="all">Flip them all</button></div>
        <div class="tally"></div>
      </div>`;
    $('#app').appendChild(box);
    const deck = $('.deck', box), val = $('.val', box), tally = $('.tally', box), btns = $('.rbtns', box);
    let i = 0, total = 0, best = null, flipped = false, busy = false;
    const els = [];
    // stack, last card on top
    for (let k = cards.length - 1; k >= 0; k--) {
      const c = cards[k];
      const cd = el('div', 'card3d');
      const back = el('div', 'face back');
      back.appendChild(drawCardBack(c, 1));
      const front = el('div', 'face front');
      front.appendChild(drawCardFront(c, 2));
      if (['parallel', 'auto', 'grail'].includes(c.rarity) || (c.era === 'chrome' && c.rarity !== 'base')) front.appendChild(el('div', 'foil'));
      cd.append(back, front);
      cd.style.transform = `translate(${(k - i) * 0}px, ${-Math.min(k, 6) * 1.5}px)`;
      cd.style.zIndex = String(100 - k);
      deck.appendChild(cd);
      els[k] = cd;
    }
    const show = () => {
      tally.textContent = `${i + (flipped ? 1 : 0)} of ${cards.length} · ${money(total)} so far`;
    };
    show();
    const flip = () => {
      if (busy) return;
      if (i >= cards.length) return;
      const c = cards[i];
      const cd = els[i];
      if (!flipped) {
        flipped = true;
        cd.style.transform = '';
        cd.classList.add('flipped');
        sfx('card');
        total += c.value;
        if (!best || c.value > best.value) best = c;
        const tier = tierOf(c.value);
        if (tier >= 2) {
          busy = true;
          setTimeout(() => { busy = false; }, 380);
          sfx('reveal', tier);
          if (tier >= 3) {
            vibrate(40);
            cd.querySelector('.front').classList.add('glow');
            confetti(tier >= 4 ? 140 : 50);
          }
        }
        val.innerHTML = `<span class="pricetag">${money(c.value)}</span><span class="rl">${esc(rarityLabel(c))}${c.grade ? ' · ' + c.grade : ''} — ${esc(c.player)}, ${c.year}</span>`;
        show();
      } else {
        cd.classList.add('gone');
        sfx('whoosh');
        i++;
        flipped = false;
        val.innerHTML = '';
        show();
        if (i >= cards.length) setTimeout(finish, 260);
      }
    };
    const finish = () => {
      deck.innerHTML = '';
      if (best) {
        const big = el('div', 'card3d flipped');
        const front = el('div', 'face front');
        front.appendChild(drawCardFront(best, 2));
        if (best.value >= 50) front.appendChild(el('div', 'foil'));
        big.appendChild(front);
        deck.appendChild(big);
      }
      val.innerHTML = `<span class="pricetag">${money(total)}</span><span class="rl">Best pull: ${best ? esc(cardTitle(best)) + ' — ' + money(best.value) : '—'}</span>`;
      tally.textContent = `${plural(cards.length, 'card')} into the binder`;
      btns.innerHTML = '<button class="btn primary big" data-a="done">Into the binder</button>';
      $('[data-a=done]', btns).focus({ preventScroll: true });
      $('[data-a=done]', btns).onclick = () => {
        sfx('ui');
        box.remove();
        resolve({ total, best });
      };
    };
    deck.onclick = flip;
    deck.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
    deck.onpointermove = (e) => {
      const r = deck.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      deck.style.transform = `rotateY(${nx * 14}deg) rotateX(${-ny * 14}deg)`;
      deck.style.setProperty('--fx', clamp(50 + nx * 120, 0, 100) + '%');
      for (const f of deck.querySelectorAll('.foil')) f.style.setProperty('--fx', clamp(50 + nx * 120, 0, 100) + '%');
    };
    deck.onpointerleave = () => { deck.style.transform = ''; };
    $('[data-a=all]', box).onclick = async () => {
      sfx('ui');
      btns.innerHTML = '';
      busy = false;
      while (i < cards.length) {
        if (!flipped) flip();
        await new Promise((r) => setTimeout(r, cards[i] && tierOf(cards[i].value) >= 2 ? 650 : 140));
        if (i < cards.length) {
          busy = false;
          flip();
        }
        await new Promise((r) => setTimeout(r, 90));
      }
    };
    deck.focus({ preventScroll: true });
  });
}

// show one card large (binder view)
export function cardSheet(c, { buttons = [], headline = null } = {}) {
  return new Promise((res) => {
    const st = modal((s) => {
      s.innerHTML = `${headline ? `<span class="tier" style="margin:0 0 10px">${esc(headline)}</span>` : ''}<div class="stage" style="width:min(300px,70vw,48vh);aspect-ratio:5/7;margin:0 auto;perspective:1000px"></div>
        <div class="name">${esc(cardTitle(c))}</div>
        <div class="cond">${esc(rarityLabel(c))}${c.grade ? ' · ' + (c.slab ? 'graded ' : '') + c.grade : ''} · ${esc(c.team)}</div>
        <div><span class="pricetag">${money(c.value)}</span></div><div class="foot"></div>`;
      const stg = $('.stage', s);
      const cd = el('div', 'card3d flipped');
      const front = el('div', 'face front');
      front.appendChild(drawCardFront(c, 2));
      if (c.value >= 50 || c.rarity === 'parallel') front.appendChild(el('div', 'foil'));
      cd.appendChild(front);
      stg.appendChild(cd);
      stg.onpointermove = (e) => {
        const r = stg.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        cd.style.transform = `rotateY(${180 + nx * 18}deg) rotateX(${-ny * 18}deg)`;
        const f = $('.foil', cd);
        if (f) f.style.setProperty('--fx', clamp(50 + nx * 120, 0, 100) + '%');
      };
      stg.onpointerleave = () => { cd.style.transform = ''; };
      const foot = $('.foot', s);
      for (const b of [...buttons, { label: 'Close', cls: '', value: null }]) {
        const btn = el('button', 'btn ' + (b.cls || ''), b.label);
        btn.onclick = () => { sfx('ui'); st.close(b.value); };
        foot.appendChild(btn);
      }
    }, { cls: 'reveal t' + tierOf(c.value) });
    st.closed.then((v) => res(v));
  });
}

// ------------------------------------------------------------------ receipt
export function receipt({ facName, unitNo, sizeLabel, paid, kept, curb, cardsTotal = 0 }) {
  const found = kept.reduce((s, it) => s + it.value, 0) + curb.value;
  const profit = found - paid;
  const lines = kept.slice().sort((a, b) => b.value - a.value);
  const shown = lines.slice(0, 8);
  const more = lines.slice(8);
  sfx('stamp');
  return new Promise((res) => {
    const st = modal((s) => {
      const d = new Date();
      s.innerHTML = `
        <div class="rhead"><b>${esc(facName)}</b>Unit ${esc(unitNo)} · ${esc(sizeLabel)}<br>${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · cash sale</div>
        ${shown.map((it) => `<div class="line"><span>${esc(it.name)}</span><span${standsOut(it.value, paid) ? ' class="hi"' : ''}>${money(it.value)}</span></div>`).join('')}
        ${more.length ? `<div class="line dim"><span>+ ${plural(more.length, 'more thing')}</span><span>${money(more.reduce((s, x) => s + x.value, 0))}</span></div>` : ''}
        ${curb.n ? `<div class="line dim"><span>Curb pile (${plural(curb.n, 'junk item')}), sold</span><span>${money(curb.value)}</span></div>` : ''}
        <div class="line big"><span>Found</span><span>${money(found)}</span></div>
        <div class="line"><span>Paid</span><span>−${money(paid).replace('$', '$')}</span></div>
        <span class="stamp ${profit >= 0 ? 'profit' : 'loss'}">${profit >= 0 ? 'PROFIT ' + money(profit) : 'LOSS ' + money(profit)}</span>
        <p class="muted small" style="text-align:center;margin-top:10px">Appraised values. The dealer pays a bit less — unless it's on the hot list.</p>
        <div class="foot"><button class="btn primary big">Load the truck</button></div>`;
      $('.foot .btn', s).onclick = () => { sfx('ui'); st.close('ok'); };
    }, { cls: 'receipt', dismiss: false });
    st.closed.then(() => res({ found, profit }));
  });
}
