// HUD and the casino panels. Panels build their DOM once, then `tick` patches values in place.
import { BLOCKS, ORES, PLACEABLE } from './blocks.js';
import * as Gm from './games.js';
import { icon, PICK_COLORS } from './textures.js';
import { EMOTES } from './models.js';

export const $ = (id) => document.getElementById(id);
export const money = (n) => '$' + Math.floor(n).toLocaleString('en-US');
const short = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(Math.floor(n)));
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'style') for (const [q, w] of Object.entries(v)) { if (q.startsWith('--')) e.style.setProperty(q, w); else e.style[q] = w; }
    else if (k.startsWith('on')) e[k] = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((q) => q != null && q !== false));
  return e;
}
const txt = (e, s) => { s = String(s); if (e.textContent !== s) e.textContent = s; };
const show = (e, on) => { if (e.hidden === !!on) e.hidden = !on; };
const cls = (e, c, on) => e.classList.toggle(c, !!on);
const pix = (key, size = 32) => h('img.pix', { src: icon(key), width: size, height: size, alt: '' });
const pickIcon = (l) => 'pick:' + PICK_COLORS[l];

export class UI {
  constructor(app) {
    this.app = app; this.bet = 10; this.panel = null; this.sel = 0; this.feedEl = $('feed');
    this.hudKey = ''; this.hotKey = ''; this.haulKey = '';
    $('panel-close').onclick = () => app.closePanel();
    $('chat-form').onsubmit = (e) => { e.preventDefault(); const v = $('chat-in').value.trim(); if (v) app.act({ a: 'chat', text: v }); $('chat-in').value = ''; app.closeChat(); };
  }
  get S() { return this.app.S; }
  get me() { return this.app.me; }
  name(uid) { return this.S.p[uid]?.name || 'Someone'; }

  // ---- HUD ------------------------------------------------------------------------------
  slots() { return [null, ...PLACEABLE.filter((id) => this.me.inv[id])]; }
  held() { const s = this.slots(); if (this.sel >= s.length) this.sel = s.length - 1; return s[this.sel]; }
  pickSlot(i) { const n = this.slots().length; this.sel = ((i % n) + n) % n; this.hud(true); }

  hud(force) {
    const { S, me } = this; if (!me) return;
    const m = S.m, now = this.app.now(), ph = Math.min(1, (now - m.t0) / Gm.DAY_LEN), left = Math.max(0, Math.ceil(m.t0 + Gm.DAY_LEN - now));
    const night = ph > Gm.NIGHT_AT;
    txt($('day'), `Day ${m.day}${m.bought ? '' : ' of ' + Gm.DAYS}`);
    txt($('clock'), `${(left / 60) | 0}:${String(left % 60).padStart(2, '0')} to dawn`);
    cls($('status'), 'night', night); cls($('status'), 'late', left < 45 && m.paid < m.quota);
    $('sun').style.left = ph * 100 + '%';
    $('owed-fill').style.width = Math.min(100, (m.paid / m.quota) * 100) + '%';
    txt($('owed'), m.paid >= m.quota ? 'Debt covered' : `${money(m.quota - m.paid)} still owed`);
    txt($('purse'), money(me.money));
    const hk = me.hp; if (hk !== this.hpKey) { this.hpKey = hk; $('hearts').replaceChildren(...Array.from({ length: 10 }, (_, i) => h('i' + (hk >= i * 2 + 2 ? '.full' : hk > i * 2 ? '.half' : '')))); $('hearts').setAttribute('aria-label', `Health ${hk} of 20`); }
    const list = this.slots(), key = list.map((id) => id + ':' + me.inv[id]).join() + this.sel + me.pick;
    if (key !== this.hotKey || force) {
      this.hotKey = key; if (this.sel >= list.length) this.sel = list.length - 1;
      $('hotbar').replaceChildren(...list.map((id, i) => h('button.slot' + (i === this.sel ? '.on' : ''), { type: 'button', title: id ? BLOCKS[id].name : 'Pickaxe', onclick: () => this.pickSlot(i) }, pix(id || pickIcon(me.pick), 36), id ? h('b', null, short(me.inv[id])) : me.pick ? h('b', null, '+' + me.pick) : null)));
      txt($('held'), list[this.sel] ? BLOCKS[list[this.sel]].name : `${Gm.PICK_NAMES[me.pick]} pickaxe`);
    }
    const hk2 = ORES.map((o) => (me.inv[o] || 0) * 1e4 + m.price[o]).join();
    if (hk2 !== this.haulKey) {
      this.haulKey = hk2; let sum = 0;
      const rows = ORES.filter((o) => me.inv[o]).map((o) => { sum += me.inv[o] * m.price[o]; return h('li', null, pix(o, 24), h('b', null, me.inv[o])); });
      $('haul').hidden = !rows.length; $('haul-list').replaceChildren(...rows); txt($('haul-sum'), `worth ${money(sum)}`);
    }
  }
  feed(text, tone) {
    const e = h('li' + (tone ? '.' + tone : ''), null, text); this.feedEl.prepend(e);
    while (this.feedEl.children.length > 6) this.feedEl.lastChild.remove();
    setTimeout(() => e.classList.add('old'), 6500); setTimeout(() => e.remove(), 7300);
  }
  chat(m) {
    const e = h('li', null, h('b', { style: { color: m.color } }, m.name + ' '), m.text); $('chat').append(e);
    while ($('chat').children.length > 8) $('chat').firstChild.remove(); setTimeout(() => e.classList.add('old'), 12000);
  }
  float(text, tone = '') { const e = h('div.float' + (tone ? '.' + tone : ''), null, text); $('floats').append(e); setTimeout(() => e.remove(), 1700); while ($('floats').children.length > 5) $('floats').firstChild.remove(); }
  banner(title, sub, tone = '') { const e = $('banner'); e.className = tone; e.replaceChildren(h('strong', null, title), h('span', null, sub || '')); e.hidden = false; clearTimeout(this.bt); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; this.bt = setTimeout(() => { e.hidden = true; }, 4200); }
  prompt(text) { const e = $('prompt'); show(e, !!text); if (text) txt($('prompt-text'), text); }

  // ---- panels ----------------------------------------------------------------------------
  open(station) {
    const make = PANELS[station.id]; if (!make) return;
    this.panel = make(this, station); this.panel.id = station.id;
    txt($('panel-title'), this.panel.title); $('panel-body').replaceChildren(...this.panel.body); $('panel').hidden = false; $('panel-body').scrollTop = 0;
    $('panel').dataset.game = station.id;
    this.tick();
  }
  close() { this.panel = null; $('panel').hidden = true; }
  tick() { if (this.panel && this.me) { this.panel.tick(this.app.now()); txt($('panel-purse'), money(this.me.money)); } }

  // stake selector shared by every game; keeps one value across tables
  betBar() {
    const input = h('input', { type: 'text', inputMode: 'numeric', id: 'stake', autocomplete: 'off', value: String(this.bet), 'aria-label': 'Stake' });
    const set = (v) => { this.bet = Math.max(1, Math.min(Math.floor(v) || 1, 1e9)); input.value = this.bet; this.app.sfx.chip(); this.tick(); };
    input.oninput = () => { this.bet = Math.max(1, parseInt(input.value.replace(/\D/g, ''), 10) || 1); this.tick(); };
    input.onkeydown = (e) => e.stopPropagation();
    const chip = (n, c) => h('button.chip', { type: 'button', style: { '--c': c }, onclick: () => set(this.bet === 1 && n > 1 ? n : this.bet + n), 'aria-label': `Add ${n}` }, '+' + short(n));
    const big = () => { const m = this.me.money; return m > 20000 ? 5000 : m > 2000 ? 500 : 100; };
    return h('div.stake', null, h('label', null, 'Stake', h('span.field', null, '$', input)),
      h('div.chips', null, chip(5, '#c42436'), chip(25, '#2f7fd8'), chip(big(), '#1f7a4a')),
      h('div.mini', null, ...[['Min', () => 5], ['Half', () => this.bet / 2], ['Double', () => this.bet * 2], ['All in', () => this.me.money]].map(([t, f]) => h('button', { type: 'button', onclick: () => set(f()) }, t))));
  }
  act(a) { this.app.act(a); }
  result(el, msg, tone) { el.className = 'result ' + (tone || ''); txt(el, msg); }
}

const btn = (label, onclick, c = '') => h('button.go' + (c ? '.' + c : ''), { type: 'button', onclick }, label);
const secs = (t, now) => Math.max(0, Math.ceil(t - now));
const others = (ui, bets, fmt) => Object.entries(bets).map(([u, b]) => h('li', null, h('i.dot', { style: { background: ui.S.p[u]?.color } }), h('span', null, ui.name(u) + (u === ui.me.uid ? ' (you)' : '')), h('b', null, fmt(b))));

const PANELS = {
  slots(ui, s) {
    const reels = [0, 1, 2].map(() => h('div.reel', null, h('img.pix', { width: 80, height: 80, alt: '' }))), msg = h('p.result', null, 'Three in a row pays. Two from the left gets your stake back.'), jp = h('b');
    const spin = () => { ui.app.act({ a: 'slot', m: s.m, bet: ui.bet }); }, go = btn('Spin', spin, 'big'); let lastT = null, stopped = 3;
    const table = h('ul.pays', null, ['lucky', 'diamond', 'emerald', 'gold', 'tnt', 'iron', 'coal'].map((k) => h('li', null, pix(k, 24), h('span', null, `${Gm.PAY3[k]}x`), k === 'diamond' ? h('em', null, '+ jackpot') : k === 'lucky' ? h('em', null, 'wild') : null)));
    return { title: 'Slots', body: [h('p.jackpot', null, 'Jackpot ', jp), h('div.reels', null, reels), msg, ui.betBar(), go, table], tick(now) {
      txt(jp, money(ui.S.m.jackpot)); const m = ui.S.t.slots.m[s.m], e = m ? now - m.t : 99, busy = e < 2.5;
      go.disabled = busy || ui.bet > ui.me.money; txt(go, busy ? (m.uid === ui.me.uid ? 'Good luck' : `${ui.name(m.uid)} is playing`) : `Spin for ${money(ui.bet)}`);
      reels.forEach((r, i) => { const st = 0.9 + i * 0.6, img = r.firstChild; if (m && e < st) { img.src = icon(Gm.SYM[(Math.random() * 7) | 0]); cls(r, 'spin', true); } else { const src = icon(Gm.SYM[m ? m.r[i] : [6, 4, 6][i]]); if (img.src !== src) img.src = src; cls(r, 'spin', false); } cls(r, 'hit', m && !busy && m.win > 0 && !(m.line === 'pair' && i === 2)); });
      if (busy) { const n = [0.9, 1.5, 2.1].filter((q) => e >= q).length; if (m.t !== lastT) { lastT = m.t; stopped = 0; ui.result(msg, 'Spinning...'); } if (n > stopped) { stopped = n; ui.app.sfx.stop(); } else ui.app.sfx.reel(); }
      else if (m && m.t === lastT) { lastT = null; if (stopped < 3) ui.app.sfx.stop(); stopped = 3; ui.result(msg, m.line === 'pair' ? 'A pair. Stake back.' : m.win ? `${m.line === 'tnt' ? 'Boom!' : 'Three ' + m.line + '!'} ${money(m.win)}` : 'Nothing. It is due, probably.', m.win > m.bet ? 'good' : m.win ? '' : 'bad'); }
    } };
  },

  roulette(ui) {
    const spots = {}, status = h('p.result'), hist = h('div.hist'), list = h('ul.table');
    const cell = (s, label, c) => { const b = h('button.' + c, { type: 'button', onclick: () => ui.act({ a: 'rbet', spot: s, amt: ui.bet }) }, label, h('i')); spots[s] = b; return b; };
    const grid = h('div.felt', null, cell('n0', '0', 'zero'), ...Array.from({ length: 36 }, (_, i) => cell('n' + (i + 1), i + 1, Gm.RED.has(i + 1) ? 'red' : 'black')),
      cell('d1', '1 to 12', 'third'), cell('d2', '13 to 24', 'third'), cell('d3', '25 to 36', 'third'),
      cell('low', '1-18', 'sixth'), cell('even', 'Even', 'sixth'), cell('red', 'Red', 'sixth.red'), cell('black', 'Black', 'sixth.black'), cell('odd', 'Odd', 'sixth'), cell('high', '19-36', 'sixth'));
    const clear = btn('Take bets back', () => ui.act({ a: 'rclear' }), 'quiet'); let hk = '', lk = '';
    return { title: 'Roulette', body: [status, ui.betBar(), h('p.hint', null, 'Tap a spot to put your stake on it. Numbers pay 36x, thirds 3x, the rest 2x.'), grid, clear, h('h3', null, 'On the table'), list, h('h3', null, 'Last numbers'), hist], tick(now) {
      const t = ui.S.t.roulette, mine = t.bets[ui.me.uid] || {}, e = t.ph === 'spin' ? 9 - (t.ends - now) : 0, done = t.ph === 'spin' && e > 6.1;
      for (const [s, b] of Object.entries(spots)) { txt(b.lastChild, mine[s] ? short(mine[s]) : ''); b.disabled = t.ph === 'spin'; cls(b, 'won', done && Gm.roulettePay(s, t.n) > 0); }
      const tot = Object.values(mine).reduce((a, b) => a + b, 0), w = done ? Object.entries(mine).reduce((a, [s, v]) => a + v * Gm.roulettePay(s, t.n), 0) : 0;
      ui.result(status, t.ph === 'idle' ? 'First bet starts the wheel.' : t.ph === 'bet' ? `No more bets in ${secs(t.ends, now)}` : !done ? 'Round and round it goes' : `${t.n} ${t.n === 0 ? 'green' : Gm.RED.has(t.n) ? 'red' : 'black'}${tot ? (w ? `. You get ${money(w)}` : '. Not yours.') : ''}`, done && tot ? (w > tot ? 'good' : w ? '' : 'bad') : '');
      clear.disabled = t.ph !== 'bet' || !tot;
      const k = JSON.stringify(t.bets); if (k !== lk) { lk = k; list.replaceChildren(...others(ui, t.bets, (b) => money(Object.values(b).reduce((x, y) => x + y, 0)))); if (!list.children.length) list.append(h('li.none', null, 'Nobody yet')); }
      const k2 = t.hist.join(); if (k2 !== hk) { hk = k2; hist.replaceChildren(...t.hist.map((n) => h('span.' + (n === 0 ? 'zero' : Gm.RED.has(n) ? 'red' : 'black'), null, n))); }
    } };
  },

  bj(ui) {
    const status = h('p.result'), table = h('div.bj'), bar = ui.betBar(), sit = btn('Deal me in', () => ui.act({ a: 'bjbet', amt: ui.bet }), 'big');
    const mv = (m, l) => btn(l, () => { ui.app.sfx.card(); ui.act({ a: 'bj', m }); }), hit = mv('hit', 'Hit'), stand = mv('stand', 'Stand'), dbl = mv('double', 'Double'), moves = h('div.row', null, hit, stand, dbl); let key = '';
    const card = (c) => (c == null ? h('span.card.back') : h('span.card' + (((c / 13) | 0) % 3 ? '.r' : ''), null, ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c % 13], h('i', null, ['♠', '♥', '♦', '♣'][(c / 13) | 0])));
    const hand = (label, cards, sub, on) => h('div.hand' + (on ? '.on' : ''), null, h('div.who', null, h('span', null, label), h('b', null, sub)), h('div.cards', null, cards.map(card)));
    return { title: 'Blackjack', body: [status, table, moves, bar, sit, h('p.hint', null, 'Dealer stands on 17. Blackjack pays 3 to 2.')], tick(now) {
      const t = ui.S.t.bj, i = t.seats.findIndex((s) => s.uid === ui.me.uid), s = t.seats[i], my = t.ph === 'play' && t.turn === i && !!s;
      const k = JSON.stringify([t.seats, t.dealer, t.turn, t.ph]);
      if (k !== key) { if (key) ui.app.sfx.card(); key = k; const tot = (c) => { const q = Gm.handTotal(c); return (q.soft && q.t < 21 ? 'soft ' : '') + q.t; };
        table.replaceChildren(t.dealer.length ? hand('Dealer', t.dealer, tot(t.dealer)) : h('div.hand.empty', null, 'The dealer is waiting'), ...t.seats.map((q, j) => hand(`${ui.name(q.uid)}, ${money(q.bet)}`, q.cards, q.res || (q.cards.length ? tot(q.cards) : ''), j === t.turn))); }
      show(moves, my); show(bar, !s); show(sit, !s); sit.disabled = !['idle', 'bet'].includes(t.ph) || ui.bet > ui.me.money; dbl.disabled = !s || s.cards.length !== 2 || ui.me.money < s.bet;
      const tone = s?.res ? (['Win', 'Blackjack'].includes(s.res) ? 'good' : s.res === 'Push' ? '' : 'bad') : '';
      ui.result(status, s?.res ? s.res + (s.res === 'Blackjack' ? '!' : '.') : my ? `Your move (${secs(t.ends, now)})` : t.ph === 'bet' ? `Dealing in ${secs(t.ends, now)}` : t.ph === 'play' ? `${ui.name(t.seats[t.turn]?.uid)} is thinking` : t.ph === 'dealer' ? 'Dealer draws' : 'Take a seat.', tone);
    } };
  },

  crash(ui) {
    const cv = h('canvas', { width: 380, height: 190 }), big = h('div.mult'), status = h('p.result'), list = h('ul.table'), hist = h('div.hist.wide'), auto = h('input', { type: 'text', inputMode: 'decimal', placeholder: 'off', id: 'auto', autocomplete: 'off', value: ui.auto || '' }); let lk = '', hk = '', tick = 0;
    auto.oninput = () => { ui.auto = auto.value; }; auto.onkeydown = (e) => e.stopPropagation();
    const go = btn('', () => { const t = ui.S.t.crash; if (t.ph === 'run') ui.act({ a: 'cout' }); else ui.act({ a: 'cbet', amt: ui.bet, auto: parseFloat(ui.auto) || 0 }); }, 'big'), bar = ui.betBar(), al = h('label.auto', null, 'Bail out automatically at', auto);
    return { title: 'TNT crash', body: [h('div.screen', null, cv, big), status, go, bar, al, list, h('h3', null, 'Last blasts'), hist, h('p.hint', null, 'The fuse is lit and the payout climbs. Cash out before it blows, or lose the stake.')], tick(now) {
      const t = ui.S.t.crash, b = t.bets[ui.me.uid], run = t.ph === 'run', m = run ? Math.max(1, Gm.crashMult(now - t.start)) : t.point || 1;
      txt(big, run ? m.toFixed(2) + 'x' : t.ph === 'boom' ? `${m.toFixed(2)}x` : t.ph === 'wait' ? secs(t.ends, now) : '1.00x'); cls(big, 'dead', t.ph === 'boom'); cls(big, 'hot', run);
      const live = run && b && !b.out; go.disabled = run ? !live : t.ph === 'boom' || !!b || ui.bet > ui.me.money; cls(go, 'cash', live);
      txt(go, live ? `Cash out ${money(b.amt * m)}` : b?.out ? `Out at ${b.out.toFixed(2)}x` : b && t.ph === 'wait' ? 'You are in' : run ? 'Wait for the next one' : `Bet ${money(ui.bet)}`); show(bar, !b && !run); show(al, !b && !run);
      ui.result(status, b?.out ? `You kept ${money(b.amt * b.out)}.` : t.ph === 'boom' ? (b ? `Boom. ${money(b.amt)} went with it.` : 'Boom.') : t.ph === 'wait' ? 'Lighting the fuse' : run ? 'Burning' : 'First bet lights the fuse.', b?.out ? 'good' : t.ph === 'boom' && b ? 'bad' : '');
      if (run && ++tick % 3 === 0) ui.app.sfx.tension(m);
      const x = cv.getContext('2d'), W = 380, H = 190; x.clearRect(0, 0, W, H); x.strokeStyle = 'rgba(255,243,214,.12)'; x.lineWidth = 1; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, i * 38 + 0.5); x.lineTo(W, i * 38 + 0.5); x.stroke(); }
      if (run || t.ph === 'boom') { const T = Math.max(0.01, Gm.crashTime(m)), top = Math.max(2, m * 1.15), sx = (W - 40) / Math.max(6, T); x.beginPath(); for (let i = 0; i <= 60; i++) { const q = T * i / 60; x.lineTo(q * sx, H - 8 - ((Math.exp(Gm.CRASH_RATE * q) - 1) / (top - 1)) * (H - 40)); } x.strokeStyle = t.ph === 'boom' ? '#ff5a4a' : '#ffcf4a'; x.lineWidth = 5; x.stroke(); x.lineTo(T * sx, H); x.lineTo(0, H); x.fillStyle = t.ph === 'boom' ? 'rgba(255,90,74,.16)' : 'rgba(255,207,74,.16)'; x.fill(); if (run) { x.fillStyle = '#fff'; const y = H - 8 - ((m - 1) / (top - 1)) * (H - 40), r = 4 + Math.random() * 4; x.fillRect(T * sx - r / 2, y - r / 2, r, r); } }
      const k = JSON.stringify(t.bets) + t.ph; if (k !== lk) { lk = k; list.replaceChildren(...others(ui, t.bets, (q) => (q.out ? `${money(q.amt * q.out)} at ${q.out.toFixed(2)}x` : t.ph === 'boom' ? 'blown up' : money(q.amt)))); }
      const k2 = t.hist.join(); if (k2 !== hk) { hk = k2; hist.replaceChildren(...t.hist.map((n) => h('span' + (n >= 2 ? '.up' : '.down'), null, n.toFixed(2) + 'x'))); }
    } };
  },

  mines(ui) {
    ui.bombs ||= 5; const cells = Array.from({ length: 25 }, (_, i) => h('button.cell', { type: 'button', 'aria-label': `Tile ${i + 1}`, onclick: () => ui.act({ a: 'mopen', i }) })), status = h('p.result');
    const picks = [1, 3, 5, 8, 12, 18].map((n) => h('button', { type: 'button', onclick: () => { ui.bombs = n; ui.tick(); } }, n)), sel = h('div.pick', null, h('span', null, 'TNT buried'), h('div.mini', null, picks)), bar = ui.betBar(); let key = '', opened = 0;
    const go = btn('', () => { const g = ui.S.t.mines[ui.me.uid]; ui.act(g?.live ? { a: 'mcash' } : { a: 'mstart', bet: ui.bet, bombs: ui.bombs }); }, 'big');
    return { title: 'Mines', body: [status, h('div.mines', null, cells), go, bar, sel, h('p.hint', null, 'Every diamond raises the payout. One TNT ends it.')], tick() {
      const g = ui.S.t.mines[ui.me.uid], live = g?.live, k = JSON.stringify(g) || '';
      if (k !== key) { if (live && g.open.length > opened) ui.app.sfx.ore(Math.min(2, g.open.length / 3)); opened = g?.open.length || 0; if (key && g?.hit != null && !live) ui.app.sfx.boom(0.6); key = k;
        cells.forEach((c, i) => { const o = g?.open.includes(i), bomb = g?.shown?.includes(i); c.className = 'cell' + (o ? ' open' : '') + (g?.hit === i ? ' hit' : '') + (bomb ? ' bomb' : '') + (!live && g && !o && !bomb ? ' spent' : ''); c.replaceChildren(...(o ? [pix('diamond', 34)] : bomb ? [pix('tnt', 34)] : [])); c.disabled = !live || o; }); }
      picks.forEach((p) => cls(p, 'on', +p.textContent === ui.bombs)); show(bar, !live); show(sel, !live);
      go.disabled = live ? !g.open.length : ui.bet > ui.me.money; cls(go, 'cash', live && g.open.length); txt(go, live ? (g.open.length ? `Cash out ${money(g.bet * g.mult)}` : 'Pick a tile') : `Play ${money(ui.bet)}`);
      ui.result(status, live ? `${g.open.length ? g.mult.toFixed(2) + 'x now, ' : ''}next tile makes it ${Gm.minesMult(g.bombs, g.open.length + 1).toFixed(2)}x` : g ? (g.hit != null ? `Boom. ${money(g.bet)} gone.` : `Out with ${money(g.bet * g.mult)}.`) : `First tile pays ${Gm.minesMult(ui.bombs, 1).toFixed(2)}x`, live || !g ? '' : g.hit != null ? 'bad' : 'good');
    } };
  },

  cashier(ui) {
    const rows = {}, sum = h('strong'), list = h('ul.ore', null, ORES.map((o) => { const n = h('span.n'), p = h('b'), d = h('em'), c = h('canvas', { width: 90, height: 28 }), b = h('button', { type: 'button', onclick: () => ui.act({ a: 'sell', id: o }) }, 'Sell'); rows[o] = { n, p, d, c, b }; return h('li', null, pix(o, 36), h('div', null, h('span', null, BLOCKS[o].name), n), c, h('div.price', null, p, d), b); }));
    const all = btn('', () => ui.act({ a: 'sell' }), 'big'), dbl = btn('', () => { ui.act({ a: 'sell', double: true }); }, 'risk'), status = h('p.result', null, 'Prices move all day. Sell now, or hold.');
    ui.onDbl = (win, amt) => { ui.result(status, 'The cashier flips a coin...'); setTimeout(() => ui.result(status, win ? `Doubled! ${money(amt * 2)}` : `Gone. All ${money(amt)} of it.`, win ? 'good' : 'bad'), 1600); };
    return { title: 'Cashier', body: [status, list, h('p.total', null, 'Your haul is worth ', sum), all, dbl], tick() {
      let s = 0; const { price, hist } = ui.S.m;
      for (const o of ORES) { const r = rows[o], n = ui.me.inv[o] || 0, l = hist[o], ch = l.length > 1 ? price[o] - l[l.length - 2] : 0; s += n * price[o]; txt(r.n, n ? `x${n}` : 'none'); txt(r.p, money(price[o])); txt(r.d, ch > 0 ? '+' + ch : ch < 0 ? String(ch) : ''); r.d.className = ch > 0 ? 'up' : 'down'; r.b.disabled = !n;
        const k = l.join(); if (r.k !== k) { r.k = k; const x = r.c.getContext('2d'), mx = Math.max(...l) * 1.05, mn = Math.min(...l) * 0.95; x.clearRect(0, 0, 90, 28); x.beginPath(); l.forEach((v, i) => x.lineTo(2 + i * 86 / Math.max(1, l.length - 1), 26 - (v - mn) / (mx - mn || 1) * 24)); x.strokeStyle = l.at(-1) >= l[0] ? '#6ef0a0' : '#ff8a7a'; x.lineWidth = 2.5; x.stroke(); } }
      txt(sum, money(s)); all.disabled = dbl.disabled = !s; txt(all, `Sell everything for ${money(s)}`); txt(dbl, `Double or nothing: ${money(s * 2)} or zero`);
    } };
  },

  shop(ui) {
    const rows = Gm.SHOP.map((it) => { const b = h('button', { type: 'button', onclick: () => ui.act({ a: 'buy', id: it.id }) }, money(it.price)), i = it.block ? pix(it.block, 40) : h('span.glyph.' + it.id); return { it, b, el: h('li', null, i, h('div', null, h('span', null, it.name), h('small', null, it.desc)), b) }; });
    return { title: 'Shop', body: [h('ul.shop', null, rows.map((r) => r.el))], tick() { for (const { it, b } of rows) { const own = it.once && ui.me.gear[it.id]; b.disabled = own || ui.me.money < it.price; txt(b, own ? 'Owned' : money(it.price)); } } };
  },

  forge(ui) {
    const from = h('div'), to = h('div'), odds = h('div.odds', null, h('i'), h('span')), note = h('p.hint'), status = h('p.result', null, 'Faster digging, more ore per block.'), go = btn('', () => ui.act({ a: 'forge' }), 'big'); let k = -1;
    ui.onForge = (f) => { ui.result(status, f.win ? `It holds. ${Gm.PICK_NAMES[f.lvl]} pickaxe.` : f.lvl < f.was ? 'It cracked. Down a level.' : 'It did not take. The money did.', f.win ? 'good' : 'bad'); };
    const item = (l) => [pix(pickIcon(l), 72), h('b', null, `${Gm.PICK_NAMES[l]} +${l}`), h('span', null, `${Gm.pickSpeed(l).toFixed(1)}x speed`), h('span', null, `+${Math.round(Gm.pickFortune(l) * 100)}% ore`)];
    return { title: 'The forge', body: [h('div.forge', null, from, h('span.arrow', null, '→'), to), odds, status, go, note], tick() {
      const l = ui.me.pick, max = l >= Gm.MAX_PICK; if (l !== k) { k = l; from.replaceChildren(...item(l)); to.replaceChildren(...(max ? [h('b', null, 'As good as it gets')] : item(l + 1))); }
      const o = max ? 1 : Gm.forgeOdds(l); odds.firstChild.style.width = o * 100 + '%'; txt(odds.lastChild, max ? 'Maxed' : `${Math.round(o * 100)}% chance it takes`); go.disabled = max || ui.me.money < Gm.forgeCost(l); txt(go, max ? 'Nothing left to forge' : `Strike for ${money(Gm.forgeCost(l))}`);
      txt(note, max ? '' : l >= 4 ? 'From +4 on, a failed strike costs you a level.' : 'A failed strike only costs the money, until +4.');
    } };
  },

  vault(ui) {
    const left = h('div.debt'), fill = h('i'), sub = h('p.hint'), list = h('ul.table'), pays = [['A quarter', 0.25], ['Half', 0.5], ['Everything', 1]].map(([t, f]) => { const b = h('button', { type: 'button', onclick: () => ui.act({ a: 'pay', amt: Math.ceil(ui.me.money * f) }) }, t, h('small')); b.f = f; return b; });
    const all = btn('', () => ui.act({ a: 'pay', amt: ui.S.m.quota - ui.S.m.paid }), 'big'), bell = btn('Ring in the dawn', () => ui.act({ a: 'dawn' }), 'big cash'.replace(' ', '.')), next = h('p.hint');
    return { title: 'The debt', body: [left, h('div.bar', null, fill), sub, all, h('div.row.pay', null, pays), bell, next, h('h3', null, 'Who has chipped in this run'), list], tick(now) {
      const m = ui.S.m, L = m.quota - m.paid, my = ui.me.money, n = ui.app.online().length; txt(left, L > 0 ? money(L) : 'Paid up'); cls(left, 'ok', L <= 0); fill.style.width = Math.min(100, m.paid / m.quota * 100) + '%';
      txt(sub, L > 0 ? `${money(m.paid)} of ${money(m.quota)} in. Due in ${secs(m.t0 + Gm.DAY_LEN, now)} seconds.` : 'Nothing due until tomorrow. Ring the bell to start the next day early, or keep playing.');
      show(all, L > 0); show(pays[0].parentNode, L > 0); show(bell, L <= 0); all.disabled = my < 1; txt(all, my >= L ? `Pay it all: ${money(L)}` : `Put in your ${money(my)}`); pays.forEach((b) => { b.disabled = my < 1; txt(b.lastChild, money(Math.min(L, Math.ceil(my * b.f)))); });
      txt(next, `Tomorrow the House wants ${money(Gm.quotaFor(m.day + 1, n))}${m.bought ? '' : m.day < Gm.DAYS ? `. Clear day ${Gm.DAYS} and the casino is yours.` : '.'}`);
      list.replaceChildren(...Object.values(ui.S.p).filter((p) => p.peer || p.stats.paid).sort((a, b) => b.stats.paid - a.stats.paid).map((p) => h('li', null, h('i.dot', { style: { background: p.color } }), h('span', null, p.name), h('b', null, money(p.stats.paid)))));
    } };
  },

  flip(ui) {
    ui.side ??= 0; const status = h('p.result'), list = h('ul.offers'), sides = [['diamond', 'Diamond'], ['tnt', 'TNT']].map(([k, t], i) => h('button', { type: 'button', onclick: () => { ui.side = i; ui.tick(); } }, pix(k, 40), t));
    const post = btn('', () => ui.act(ui.S.t.flip.offers.some((o) => o.by === ui.me.uid) ? { a: 'fcancel' } : { a: 'fopen', amt: ui.bet, side: ui.side }), 'big'), house = btn('', () => ui.act({ a: 'fhouse', amt: ui.bet, side: ui.side }), 'quiet'); let k = null;
    return { title: 'Coin flips', body: [status, h('h3', null, 'Open challenges'), list, h('div.sides', null, sides), ui.betBar(), post, house, h('p.hint', null, 'Against a friend it is a straight 50/50 and nobody takes a cut. The dealer wins 51%.')], tick(now) {
      const t = ui.S.t.flip, L = t.live, mine = t.offers.find((o) => o.by === ui.me.uid); sides.forEach((s, i) => cls(s, 'on', ui.side === i));
      if (L) { const e = now - L.start, w = L.res === L.side ? L.a : L.b, wn = w ? ui.name(w) : 'The dealer', inIt = [L.a, L.b].includes(ui.me.uid); ui.result(status, e < 2.6 ? `${ui.name(L.a)} vs ${L.b ? ui.name(L.b) : 'the dealer'} for ${money(L.amt)}` : `${L.res ? 'TNT' : 'Diamond'}! ${wn} takes ${money(L.amt * 2)}`, e < 2.6 || !inIt ? '' : w === ui.me.uid ? 'good' : 'bad'); } else ui.result(status, 'Call it in the air.');
      const kk = JSON.stringify(t.offers) + !!L + ui.me.money; if (kk !== k) { k = kk; list.replaceChildren(...(t.offers.length ? t.offers.map((o) => h('li', null, pix(o.side ? 'tnt' : 'diamond', 28), h('span', null, `${ui.name(o.by)}, ${money(o.amt)}`), o.by === ui.me.uid ? h('em', null, 'waiting') : h('button', { type: 'button', disabled: !!L || ui.me.money < o.amt, onclick: () => ui.act({ a: 'faccept', id: o.id }) }, 'Take it'))) : [h('li.none', null, 'None. Post one and see who bites.')])); }
      post.disabled = !mine && ui.bet > ui.me.money; txt(post, mine ? 'Withdraw my challenge' : `Challenge the room for ${money(ui.bet)}`); house.disabled = !!L || ui.bet > ui.me.money; txt(house, `Flip the dealer for ${money(ui.bet)}`);
    } };
  },

  pigs(ui) {
    const status = h('p.result'), hist = h('div.hist.wide'), rows = Gm.PIGS.map((p, i) => { const mine = h('b'), bar = h('i'), b = h('button', { type: 'button', onclick: () => ui.act({ a: 'pbet', i, amt: ui.bet }) }, 'Back it'); return { mine, bar, b, el: h('li', { style: { '--c': p.color } }, h('span.num', null, i + 1), h('div', null, h('span', null, p.name), h('small', null, `pays ${p.odds}x`), h('div.run', null, bar)), mine, b) }; }); let hk = '';
    return { title: 'Pig races', body: [status, h('ul.pigs', null, rows.map((r) => r.el)), ui.betBar(), h('h3', null, 'Last winners'), hist], tick(now) {
      const t = ui.S.t.pigs, mine = t.bets[ui.me.uid] || {}, e = t.ph === 'race' ? now - t.start : -1, over = e > Gm.RACE_LEN - 1.4;
      rows.forEach((r, i) => { txt(r.mine, mine[i] ? money(mine[i]) : ''); r.b.disabled = t.ph === 'race' || ui.bet > ui.me.money; r.bar.style.width = (t.race && e > 0 ? Math.min(1, Gm.pigAt(t.race, i, e)) * 100 : 0) + '%'; cls(r.el, 'won', over && t.race?.winner === i); });
      const w = over && t.race ? Gm.PIGS[t.race.winner] : null, my = Object.values(mine).reduce((a, b) => a + b, 0), got = w ? Math.floor((mine[t.race.winner] || 0) * w.odds) : 0;
      ui.result(status, t.ph === 'idle' ? 'First bet calls the pigs to the line.' : t.ph === 'bet' ? `They're off in ${secs(t.ends, now)}` : w ? `${w.name} takes it${my ? (got ? `. ${money(got)} for you` : '. Not your pig') : ''}.` : 'And they are away', w && my ? (got > my ? 'good' : got ? '' : 'bad') : '');
      const k = t.hist.join(); if (k !== hk) { hk = k; hist.replaceChildren(...t.hist.map((n) => h('span', { style: { background: Gm.PIGS[n].color } }, Gm.PIGS[n].name))); }
    } };
  },

  players(ui) {
    const list = h('ul.people'), inv = h('p.hint', null, ui.app.inviteText()), bar = ui.betBar(); let k = '';
    return { title: 'The table', body: [list, bar, h('p.hint', null, 'Set an amount, then slip it to someone.'), h('h3', null, 'Bring friends'), inv, h('h3', null, 'Emotes'), h('div.mini.emotes', null, EMOTES.map((e, n) => h('button', { type: 'button', onclick: () => { ui.act({ a: 'emote', n }); ui.app.closePanel(); } }, e)))], tick() {
      const ps = Object.values(ui.S.p).filter((p) => p.peer).sort((a, b) => b.money - a.money), key = JSON.stringify(ps.map((p) => [p.uid, p.name, p.money, p.stats, p.pick])) + ui.bet + ui.me.money; if (key === k) return; k = key;
      list.replaceChildren(...ps.map((p) => h('li', null, h('i.dot', { style: { background: p.color } }), h('div', null, h('span', null, p.name + (p === ui.me ? ' (you)' : '')), h('small', null, `${Gm.PICK_NAMES[p.pick]} pickaxe, ${p.stats.mined} ore, best win ${money(p.stats.best)}`)), h('b', null, money(p.money)), p === ui.me ? null : h('button', { type: 'button', disabled: ui.bet > ui.me.money, onclick: () => ui.act({ a: 'gift', to: p.uid, amt: ui.bet }) }, `Give ${money(ui.bet)}`))));
    } };
  },
};

export function awards(S) {
  const ps = Object.values(S.p).filter((p) => p.peer || p.stats.wagered || p.stats.mined), top = (f) => ps.reduce((a, b) => (f(b) > f(a) ? b : a), ps[0]);
  const rows = [['Biggest single win', (p) => p.stats.best, money], ['Biggest single loss', (p) => p.stats.worst, money], ['Most wagered', (p) => p.stats.wagered, money], ['Most ore dug', (p) => p.stats.mined, (n) => n.toLocaleString('en-US')], ['Paid the most debt', (p) => p.stats.paid, money], ['Still holding', (p) => p.money, money], ['Collectors flattened', (p) => p.stats.goons, String]];
  return ps.length ? rows.map(([t, f, fmt]) => { const p = top(f); return f(p) > 0 ? h('li', null, h('span', null, t), h('b', { style: { color: p.color } }, p.name), h('em', null, fmt(f(p)))) : null; }).filter(Boolean) : [];
}
