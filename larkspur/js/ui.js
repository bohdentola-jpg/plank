// Everything on top of the canvas: HUD, dialogue, bag, shop, notebook, noticeboard, settings, title.
import { ICONS, drawItemShape, drawPortrait, drawCharacter } from './art.js';
import { ITEMS, FURNITURE, PROJECTS, ALMANAC_CATS, CAT_NAMES, sellPrice } from './data.js';
import { PEOPLE, ORDER, STANDING, tierOf } from './people.js';
import * as audio from './audio.js';
import { MONTHS, WEEKDAYS, strHash, rng, clamp } from './util.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const R = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

// ------------------------------------------------------------------ item pictures
const iconCache = new Map();
export function itemIcon(id, size = 96) {
  const key = id + ':' + size;
  if (iconCache.has(key)) return iconCache.get(key);
  let url;
  if (id && id.startsWith('tool:')) {
    const svg = ICONS[id.slice(5)].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace(/currentColor/g, '#f3ede1');
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } else {
    // draw large on a roomy canvas, then crop to what was drawn and centre it
    const W = size * 2;
    const big = document.createElement('canvas');
    big.width = big.height = W;
    const bx = big.getContext('2d', { willReadFrequently: true });
    bx.translate(W / 2, W / 2);
    bx.scale(size * 0.8, size * 0.8);
    drawItemShape(bx, id, 1);
    const data = bx.getImageData(0, 0, W, W).data;
    let x0 = W, y0 = W, x1 = -1, y1 = -1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const c = document.createElement('canvas');
    c.width = c.height = size;
    if (x1 >= x0) {
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const k = Math.min((size * 0.86) / bw, (size * 0.86) / bh, 1.6);
      const dw = bw * k, dh = bh * k;
      c.getContext('2d').drawImage(big, x0, y0, bw, bh, (size - dw) / 2, (size - dh) / 2, dw, dh);
    }
    url = c.toDataURL();
  }
  iconCache.set(key, url);
  return url;
}
function img(id, cls = 'ii') { const i = h('img', cls + (id.startsWith('tool:') ? ' tool-ic' : '')); i.src = itemIcon(id); i.alt = ''; i.draggable = false; return i; }

function portraitCanvas(spec, size, bg, pose = {}, sil = false) {
  const c = h('canvas', 'pc');
  const px = Math.round(size * DPR());
  c.width = c.height = px;
  c.style.width = c.style.height = size + 'px';
  const x = c.getContext('2d');
  drawPortrait(x, px, spec, { time: 0, ...pose }, sil ? null : bg);
  if (sil) {
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = 'rgba(255,255,255,0.16)';
    x.fillRect(0, 0, px, px);
    x.globalCompositeOperation = 'destination-over';
    x.fillStyle = bg;
    x.fillRect(0, 0, px, px);
  }
  return c;
}

function monthsText(ms) {
  if (!ms || ms.length >= 12) return 'All year';
  const set = new Set(ms);
  const runs = [];
  for (let m = 1; m <= 12; m++) {
    if (!set.has(m)) continue;
    const prev = m === 1 ? 12 : m - 1;
    if (set.has(prev)) continue;
    let e = m;
    for (;;) { const n = e === 12 ? 1 : e + 1; if (!set.has(n) || n === m) break; e = n; }
    runs.push(e === m ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1].slice(0, 3) + '\u2013' + MONTHS[e - 1].slice(0, 3));
  }
  return runs.join(', ');
}
function hourName(x) { x = ((x % 24) + 24) % 24; if (x === 0) return 'midnight'; if (x === 12) return 'noon'; return x < 12 ? x + 'am' : (x - 12) + 'pm'; }
function hoursText(r) { return r ? hourName(r[0]) + '\u2013' + hourName(r[1]) : 'Any time'; }
const WHERE = { sea: 'The sea', river: 'The river', pond: 'The ponds', air: 'Flying in the open', flower: 'On flowers', ground: 'In the grass', tree: 'On tree trunks', rock: 'Beside rocks', water: 'Near fresh water', light: 'Around lights after dark' };

const MARGE = {
  hello: [
    ['Prices are on the tags. The tags are correct.', "Buying or selling? Or just warming up? I don't charge for that. I could.", 'Mind the step. And the till.'],
    ['{name}. What have you got for me?', "Morning, {name}. Wipe your feet. Well, you have. Good.", "Ah. {name}. Let's see what the island coughed up."],
    ["{name}. Shut the door, the heat's for paying customers. You'll do.", "There you are. I was about to start talking to the stock."],
    ["{name}. Sit down if you want. That's not a chair, that's a crate. Same thing in here.", "I've put the kettle on. Don't tell anyone. They'll all want one."],
  ],
  big: ["[surprised] ...Where did you find that? No. Don't tell me. I'll only want one.", 'That is a very nice thing. I will pay you properly for it, and I will not enjoy it.'],
  good: ["That's a good one. I'll give you what it's worth. Don't spread it about.", "Mm. That'll sell. Here."],
  fair: ['Fair enough. That will go.', 'I can shift that.', "Right. Into the box with the others."],
  junk: ["I'll take it. I won't thank you for it.", 'Fine. Somebody will buy it. Somebody buys everything, eventually.'],
  weed: ["Nettles. You've brought me nettles.", "[think] ...Five coins. For the soup. Don't tell Hollis."],
  bought: ['Good choice. Not that I would say otherwise.', "Done. It's yours. No returns. I've had a bad experience with returns.", 'Lovely. Take it home before you change your mind.'],
  shovel: ['A shovel. Dig where the ground looks disturbed. Not in my window box.'],
  poor: ["You're short. I don't do tabs. I did once. Once."],
  full: ["Your bag's full. I'm a shop, not a cloakroom."],
};

const LEAFLET = [
  'Lost: one left glove, green. Found: one left glove, green. Hollis would like to know whose glove this is, since it is not his and it is in his coat.',
  "Correction: last week\u2019s Leaflet said the moths were \u201chaving a moment.\u201d Fennel would like it known they are in their peak flight period.",
  'Marge reminds readers that the shop is not a post office. The shop is, however, where the post is.',
  'Ines is not taking commissions. Ines would like that underlined. (Underlined.)',
  "Overheard at the dock: \u201cIt\u2019s not a squall.\u201d It was a squall.",
  'Tide tables: Bram says high water is when the water is high. He is, technically, correct.',
  'Wes asks whoever keeps leaving sandwiches on the houseboat deck to please continue.',
  'Gardening notes: Hollis says the frost is coming. Hollis says this every week. One week he will be right, and he will not mention it.',
  'Wanted: anyone who knows how to fix a valve radio. Reward: the radio, working.',
  'Reminder: the well is not a wishing well. Please stop wishing into it. It is getting full.',
];

// ====================================================================== UI
export class UI {
  constructor(root) {
    this.root = root;
    this._busy = false;
    this.panel = null;
    this.fading = false;
    this.blocking = 0;
    this.typing = null;
    this.textSpeed = 1;
    this.lastAct = null;
    this.build();
  }
  get busy() { return this._busy || !!this.panel || this.fading || this.blocking > 0; }
  set busy(v) { this._busy = v; }

  build() {
    const r = this.root;
    // HUD
    this.hudEl = h('div', 'hud hidden');
    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="clock card"><span class="wx"></span><div><div class="time"></div><div class="date"></div></div></div>
        <div class="right">
          <div class="coins card"><span class="ci">${ICONS.coin}</span><span class="n">0</span></div>
          <button class="rb sm menu-b" aria-label="Settings">${ICONS.menu}</button>
        </div>
      </div>
      <div class="goal"></div>
      <div class="hud-bot">
        <button class="rb bag-b" aria-label="Bag">${ICONS.bag}<span class="lbl">Bag</span></button>
        <button class="rb book-b" aria-label="Notebook">${ICONS.book}<span class="lbl">Notebook</span><i class="dot"></i></button>
        <div class="act-wrap"><span class="act-lbl"></span><button class="act" aria-label="Action"><span class="ic"></span></button></div>
      </div>`;
    r.appendChild(this.hudEl);
    this.timeEl = this.hudEl.querySelector('.time');
    this.dateEl = this.hudEl.querySelector('.date');
    this.wxEl = this.hudEl.querySelector('.wx');
    this.coinEl = this.hudEl.querySelector('.coins .n');
    this.goalEl = this.hudEl.querySelector('.goal');
    this.actBtn = this.hudEl.querySelector('.act');
    this.actIc = this.hudEl.querySelector('.act .ic');
    this.actLbl = this.hudEl.querySelector('.act-lbl');
    this.bookDot = this.hudEl.querySelector('.book-b .dot');
    // joystick
    this.stick = h('div', 'stick', '<div class="knob"></div>');
    r.appendChild(this.stick);
    // dialogue
    this.talkEl = h('div', 'talk hidden');
    this.talkEl.innerHTML = `<div class="choices"></div><div class="box"><div class="por"></div><div class="plate"></div><div class="txt"></div><div class="more"></div></div>`;
    r.appendChild(this.talkEl);
    this.box = this.talkEl.querySelector('.box');
    this.porWrap = this.talkEl.querySelector('.por');
    this.porC = h('canvas');
    this.porWrap.appendChild(this.porC);
    this.plate = this.talkEl.querySelector('.plate');
    this.txt = this.talkEl.querySelector('.txt');
    this.choicesEl = this.talkEl.querySelector('.choices');
    this.talkEl.addEventListener('pointerdown', (e) => { if (e.target.closest('.choice')) return; e.preventDefault(); this.advance(); });
    // toasts, notices, panel, fade
    this.toastsEl = h('div', 'toasts');
    r.appendChild(this.toastsEl);
    this.panelEl = h('div', 'panel hidden');
    r.appendChild(this.panelEl);
    this.panelEl.addEventListener('pointerdown', (e) => { if (e.target === this.panelEl) this.closePanel(); });
    this.fadeEl = h('div', 'fade');
    r.appendChild(this.fadeEl);
    this.modalEl = h('div', 'modal hidden');
    r.appendChild(this.modalEl);
    this.titleEl = h('div', 'title hidden');
    r.appendChild(this.titleEl);
    for (const el of [this.hudEl, this.panelEl, this.modalEl, this.titleEl, this.toastsEl]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.talkEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  bind(game) {
    this.g = game;
    const tapBtn = (el, fn) => el.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); fn(); });
    tapBtn(this.actBtn, () => { if (!this.busy) game.action(); });
    tapBtn(this.hudEl.querySelector('.bag-b'), () => { if (!this.busy) { audio.sfx('open'); this.openBag(game); } });
    tapBtn(this.hudEl.querySelector('.book-b'), () => { if (!this.busy) { audio.sfx('open'); this.openJournal(game); } });
    tapBtn(this.hudEl.querySelector('.menu-b'), () => { if (!this.busy) { audio.sfx('open'); this.openSettings(game); } });
  }

  // ---------------------------------------------------------------- HUD
  hud(show) { this.hudEl.classList.toggle('hidden', !show); }
  updateHud(g) {
    const hr = g.hour;
    let H = Math.floor(hr), M = Math.floor((hr - H) * 60);
    const h12 = this.h12 ?? (this.h12 = (() => { try { return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hourCycle?.startsWith('h1'); } catch { return true; } })());
    const mm = String(M).padStart(2, '0');
    const ts = h12 ? `${((H + 11) % 12) + 1}:${mm} ${H < 12 ? 'am' : 'pm'}` : `${String(H).padStart(2, '0')}:${mm}`;
    if (this.timeEl.textContent !== ts) this.timeEl.textContent = ts;
    const d = g.date;
    const ds = `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[g.month - 1]}`;
    if (this.dateEl.textContent !== ds) this.dateEl.textContent = ds;
    const night = hr >= 19.5 || hr < 6;
    const wk = g.weather === 'rain' ? 'rain' : g.weather === 'snow' ? 'snow' : g.weather === 'cloudy' ? 'cloud' : night ? 'moon' : 'sun';
    if (this.wxKey !== wk) { this.wxKey = wk; this.wxEl.innerHTML = ICONS[wk]; this.wxEl.className = 'wx ' + wk; }
    const cs = g.state.coins.toLocaleString();
    if (this.coinEl.textContent !== cs) this.coinEl.textContent = cs;
    const goals = g.objectives();
    const gs = goals[0] || '';
    if (this.goalText !== gs) {
      this.goalText = gs;
      this.goalEl.innerHTML = gs ? `<span class="pin">${ICONS.pin}</span><span>${esc(gs)}</span>` : '';
      this.goalEl.classList.toggle('hidden', !gs);
      this.goalEl.classList.remove('flash'); void this.goalEl.offsetWidth; this.goalEl.classList.add('flash');
    }
    this.bookDot.classList.toggle('on', !!g.newEntry);
  }
  setAction(tg) {
    const key = tg ? tg.icon + '|' + tg.label : '';
    if (key === this.lastAct) return;
    this.lastAct = key;
    if (tg) {
      this.actIc.innerHTML = ICONS[tg.icon] || ICONS.hand;
      this.actLbl.textContent = tg.label;
      this.actBtn.classList.remove('idle');
      this.actLbl.classList.remove('hidden');
    } else {
      this.actIc.innerHTML = this.g && this.g.state.tools.net ? ICONS.net : ICONS.hand;
      this.actBtn.classList.add('idle');
      this.actLbl.classList.add('hidden');
    }
  }
  pulseAction() {
    this.actBtn.classList.remove('pulse'); void this.actBtn.offsetWidth; this.actBtn.classList.add('pulse');
  }
  showStick(on, x, y, kx, ky) {
    if (!on) { this.stick.classList.remove('on'); return; }
    this.stick.classList.add('on');
    this.stick.style.transform = `translate(${x}px, ${y}px)`;
    this.stick.firstChild.style.transform = `translate(${kx}px, ${ky}px)`;
  }

  // ---------------------------------------------------------------- dialogue
  say(sp, text, expr, mouthCb) {
    return new Promise((resolve) => {
      this.talkEl.classList.remove('hidden', 'choosing');
      this.box.classList.toggle('narr', !sp);
      this.box.classList.remove('done');
      this.choicesEl.innerHTML = '';
      if (sp) {
        if (this.plate.textContent !== sp.name) this.plate.textContent = sp.name;
        this.plate.style.background = sp.plate;
        const px = Math.round(84 * DPR());
        if (this.porC.width !== px) { this.porC.width = this.porC.height = px; }
      }
      this.txt.innerHTML = '<span class="on"></span><span class="off"></span>';
      this.txt.lastChild.textContent = text;
      this.typing = { text, i: 0, acc: 0, pause: 0.05, cps: sp ? sp.voice.speed * 0.95 + 8 : 58, resolve, sp, expr, mouthCb, done: false, t0: performance.now(), porKey: '' };
      this.drawPor(0);
    });
  }
  drawPor(t) {
    const ty = this.typing;
    if (!ty || !ty.sp) return;
    const talking = !ty.done && ty.pause <= 0;
    const mouth = talking && Math.floor(t * 9) % 2 === 0;
    const blink = (t % 3.3) < 0.13;
    const key = (ty.expr || '') + mouth + blink;
    if (key === ty.porKey) return;
    ty.porKey = key;
    if (ty.mouthCb) ty.mouthCb(mouth);
    drawPortrait(this.porC.getContext('2d'), this.porC.width, ty.sp.spec, { expr: ty.expr, mouth, blink, time: t }, ty.sp.plate);
  }
  tick(dt, t) {
    const hb = this.busy || !!(this.g && this.g.locked);
    if (hb !== this._hb) { this._hb = hb; this.hudEl.classList.toggle('busy', hb); }
    const ty = this.typing;
    if (ty && !ty.done) {
      if (ty.pause > 0) ty.pause -= dt;
      else {
        ty.acc += dt * ty.cps * this.textSpeed;
        let changed = false;
        while (ty.acc >= 1 && ty.i < ty.text.length) {
          ty.acc -= 1;
          const ch = ty.text[ty.i++];
          changed = true;
          if (ty.sp && /[a-z0-9]/i.test(ch) && ty.i % 2 === 0) audio.blip(ty.sp.voice, ch);
          const nx = ty.text[ty.i];
          if ('.?!'.includes(ch) && (nx === ' ' || nx === '\u201d' && ty.text[ty.i + 1] === ' ')) { ty.pause = 0.26 / this.textSpeed; ty.acc = 0; break; }
          if ((',;:'.includes(ch) && nx === ' ') || ch === '\u2014') { ty.pause = 0.1 / this.textSpeed; ty.acc = 0; break; }
        }
        if (changed) this.renderTyped();
        if (ty.i >= ty.text.length) this.finishTyping();
      }
    }
    if (ty) this.drawPor(t);
  }
  renderTyped() {
    const ty = this.typing;
    this.txt.firstChild.textContent = ty.text.slice(0, ty.i);
    this.txt.lastChild.textContent = ty.text.slice(ty.i);
  }
  finishTyping() {
    const ty = this.typing;
    ty.i = ty.text.length;
    ty.done = true;
    this.renderTyped();
    this.box.classList.add('done');
    if (ty.mouthCb) ty.mouthCb(false);
  }
  advance() {
    const ty = this.typing;
    if (!ty || this.talkEl.classList.contains('choosing')) return;
    if (performance.now() - ty.t0 < 140) return;
    if (!ty.done) { this.finishTyping(); return; }
    audio.sfx('ui');
    const res = ty.resolve;
    ty.resolve = null;
    if (res) res();
  }
  choose(labels) {
    return new Promise((resolve) => {
      this.talkEl.classList.remove('hidden');
      this.talkEl.classList.add('choosing');
      this.box.classList.add('done', 'quiet');
      this.choicesEl.innerHTML = '';
      labels.forEach((l, i) => {
        const b = h('button', 'choice');
        b.textContent = l;
        b.style.animationDelay = i * 50 + 'ms';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          audio.sfx('ui');
          this.choicesEl.innerHTML = '';
          this.talkEl.classList.remove('choosing');
          this.box.classList.remove('quiet');
          this.chooser = null;
          resolve(i);
        });
        this.choicesEl.appendChild(b);
      });
      this.chooser = { labels, resolve, sel: 0 };
    });
  }
  endTalk() {
    this.typing = null;
    this.chooser = null;
    this.talkEl.classList.add('hidden');
    this.choicesEl.innerHTML = '';
  }
  key(k) {
    // keyboard: returns true if consumed
    if (this.modalEl.classList.contains('hidden') === false) { if (k === 'act' || k === 'esc') this.modalEl.click(); return true; }
    if (this.chooser) {
      const bs = [...this.choicesEl.querySelectorAll('.choice')];
      if (k === 'up') { this.chooser.sel = (this.chooser.sel + bs.length - 1) % bs.length; bs[this.chooser.sel].focus(); return true; }
      if (k === 'down') { this.chooser.sel = (this.chooser.sel + 1) % bs.length; bs[this.chooser.sel].focus(); return true; }
      if (k === 'act') { bs[this.chooser.sel]?.click(); return true; }
      if (/^[1-9]$/.test(k) && bs[+k - 1]) { bs[+k - 1].click(); return true; }
      return true;
    }
    if (this.typing) { if (k === 'act') this.advance(); return true; }
    if (this.panel) { if (k === 'esc' || k === 'bag' && this.panel.kind === 'bag' || k === 'book' && this.panel.kind === 'book') this.closePanel(); return true; }
    return false;
  }

  // ---------------------------------------------------------------- toasts
  toast(id, title, note, small) {
    const el = h('div', 'toast' + (small ? ' small' : '') + (note ? ' big' : ''));
    if (id) el.appendChild(img(id));
    const tx = h('div', 'tt');
    tx.appendChild(h('div', 'tl', esc(title)));
    if (note) tx.appendChild(h('div', 'tn', esc(note)));
    el.appendChild(tx);
    this.toastsEl.appendChild(el);
    while (this.toastsEl.children.length > 3) this.toastsEl.firstChild.remove();
    const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    el.addEventListener('click', kill);
    setTimeout(kill, small ? 1700 : note ? 5600 : 2600);
  }
  toastWait(id, title, note) {
    return new Promise((resolve) => {
      this.blocking++;
      const m = this.modalEl;
      m.innerHTML = '';
      const card = h('div', 'mcard');
      if (id) card.appendChild(img(id, 'ii big'));
      card.appendChild(h('div', 'mt', esc(title)));
      if (note) card.appendChild(h('div', 'mn', esc(note)));
      card.appendChild(h('div', 'mh', 'Tap to continue'));
      m.appendChild(card);
      m.classList.remove('hidden');
      const t0 = performance.now();
      const done = (e) => {
        if (performance.now() - t0 < 450) return;
        m.removeEventListener('click', done);
        m.classList.add('hidden');
        this.blocking--;
        audio.sfx('ui');
        resolve();
      };
      m.addEventListener('click', done);
    });
  }
  notice(text, ms = 2400) {
    if (this.noticeEl && this.noticeEl.isConnected) this.noticeEl.remove();
    const n = h('div', 'toast note');
    n.textContent = text;
    this.noticeEl = n;
    this.toastsEl.appendChild(n);
    while (this.toastsEl.children.length > 3) this.toastsEl.firstChild.remove();
    const kill = () => { n.classList.add('out'); setTimeout(() => n.remove(), 300); };
    n.addEventListener('click', kill);
    setTimeout(kill, ms);
  }
  fade(v) {
    this.fading = true;
    this.fadeEl.classList.toggle('on', !!v);
    return wait(420).then(() => { this.fading = false; });
  }

  // ---------------------------------------------------------------- panels
  openPanel(kind, title, opts = {}) {
    this.closePanel(true);
    const el = this.panelEl;
    el.innerHTML = '';
    el.className = 'panel ' + kind;
    const sheet = h('div', 'sheet');
    const head = h('div', 'ph');
    const ttl = h('div', 'pt', title);
    head.appendChild(ttl);
    const x = h('button', 'rb sm close', ICONS.close);
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () => { audio.sfx('close'); this.closePanel(); });
    head.appendChild(x);
    sheet.appendChild(head);
    const body = h('div', 'pb');
    sheet.appendChild(body);
    el.appendChild(sheet);
    this.panel = { kind, el: sheet, body, head, title: ttl, onClose: opts.onClose };
    return this.panel;
  }
  closePanel(silent) {
    const p = this.panel;
    if (!p) return;
    this.panel = null;
    this.panelEl.classList.add('hidden');
    if (p.onClose) p.onClose();
    if (this.g) this.g.updateHud();
  }
  showPanel() { this.panelEl.classList.remove('hidden'); }
  tabs(p, names, cur, fn) {
    const t = h('div', 'tabs');
    names.forEach(([id, label]) => {
      const b = h('button', 'tab' + (id === cur ? ' on' : ''), esc(label));
      b.addEventListener('click', () => { audio.sfx('ui'); fn(id); });
      t.appendChild(b);
    });
    return t;
  }

  // ---------------------------------------------------------------- bag
  openBag(g, pick) {
    const st = g.state;
    const p = this.openPanel('bag', pick ? esc(pick.title) : 'Bag', { onClose: () => { if (pick && !pick.done) { pick.done = true; pick.resolve(null); } } });
    let sel = -1;
    const draw = () => {
      const b = p.body;
      b.innerHTML = '';
      if (!pick) {
        const tools = h('div', 'tools');
        for (const [k, n] of [['rod', 'Rod'], ['net', 'Net'], ['shovel', 'Shovel']]) {
          const t = h('div', 'tool' + (st.tools[k] ? '' : ' off'), `${ICONS[k]}<span>${st.tools[k] ? n : 'No ' + n.toLowerCase()}</span>`);
          tools.appendChild(t);
        }
        b.appendChild(tools);
      }
      const grid = h('div', 'grid');
      st.inv.forEach((s, i) => {
        const cell = h('button', 'slot' + (i === sel ? ' sel' : ''));
        const ok = s && (!pick || pick.filter(s));
        if (s) {
          cell.appendChild(img(s.id));
          if (s.n > 1) cell.appendChild(h('span', 'cnt', s.n));
          if (!ok) cell.classList.add('dim');
        } else cell.classList.add('empty');
        cell.setAttribute('aria-label', s ? ITEMS[s.id].name : 'Empty');
        cell.addEventListener('click', () => { if (!s || !ok) return; audio.sfx('ui'); sel = i === sel && !pick ? -1 : i; draw(); });
        grid.appendChild(cell);
      });
      b.appendChild(grid);
      const det = h('div', 'detail');
      const s = st.inv[sel];
      if (s) {
        const it = ITEMS[s.id];
        const price = sellPrice(s.id);
        det.innerHTML = `<div class="dh"><img class="ii" src="${itemIcon(s.id)}" alt=""><div><div class="dn">${esc(it.name)}${s.n > 1 ? ` <span class="muted">\u00d7${s.n}</span>` : ''}</div><div class="dc">${esc(capital(CAT_NAMES[it.cat] || it.cat))}${price ? ` \u00b7 sells for ${price.toLocaleString()}` : it.gift ? ' \u00b7 a gift' : ''}</div></div></div>${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}`;
        const acts = h('div', 'acts');
        if (pick) {
          acts.classList.add('give');
          const give = h('button', 'btn primary', 'Give this');
          give.addEventListener('click', () => { pick.done = true; this.closePanel(); pick.resolve(sel); });
          acts.appendChild(give);
        } else {
          if (g.map.kind === 'home' && it.cat === 'furniture') {
            const pl = h('button', 'btn primary', `${ICONS.place}<span>Place in front of you</span>`);
            pl.addEventListener('click', () => { if (g.placeFurniture(sel)) { this.closePanel(); } });
            acts.appendChild(pl);
          }
          if (g.map.kind === 'island' && !(it.cat === 'furniture' && it.gift)) {
            const lbl = it.cat === 'fish' || it.cat === 'bug' ? 'Let it go' : 'Put it down';
            const dr = h('button', 'btn', lbl);
            dr.addEventListener('click', () => { g.dropItem(sel); if (!st.inv[sel]) sel = -1; draw(); });
            acts.appendChild(dr);
          }
          if (g.map.kind === 'home' && it.cat !== 'furniture') det.appendChild(h('p', 'hint', 'Furniture can go anywhere in here. Everything else, Marge will buy.'));
        }
        det.appendChild(acts);
      } else {
        const used = st.inv.filter(Boolean).length;
        det.innerHTML = pick ? '<p class="hint">Choose something to give.</p>' : `<p class="hint">${used} of ${st.inv.length} spaces used. Tap something to look at it.${g.map.kind === 'home' ? ' Furniture can be placed from here.' : ''}</p>`;
      }
      b.appendChild(det);
    };
    draw();
    this.showPanel();
  }
  pickItem(g, title, filter) {
    return new Promise((resolve) => {
      if (!g.state.inv.some((s) => s && filter(s))) { resolve(null); return; }
      this.talkEl.classList.add('hidden');
      this.openBag(g, { title, filter, resolve: (v) => { this.talkEl.classList.remove('hidden'); resolve(v); } });
    });
  }

  // ---------------------------------------------------------------- shop
  openShop(g) {
    const p = this.openPanel('shop', "Marge\u2019s Provisions");
    const st = g.state;
    const tier = g.tier('marge');
    let tab = 'buy';
    let line = g.sub(R(MARGE.hello[tier]));
    const head = h('div', 'shead');
    const por = portraitCanvas(PEOPLE.marge.look, 58, PEOPLE.marge.plate, { expr: 'neutral' });
    head.appendChild(por);
    const say = h('div', 'say');
    head.appendChild(say);
    const setLine = (l) => {
      let expr = 'neutral';
      const m = /^\[(\w+)\]\s*/.exec(l);
      if (m) { expr = m[1]; l = l.slice(m[0].length); }
      say.textContent = g.sub(l);
      const c = por.getContext('2d');
      drawPortrait(c, por.width, PEOPLE.marge.look, { expr, time: 0 }, PEOPLE.marge.plate);
      say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop');
      audio.blip(PEOPLE.marge.voice, 'a');
    };
    const draw = () => {
      const b = p.body;
      b.innerHTML = '';
      b.appendChild(head);
      b.appendChild(this.tabs(p, [['buy', 'Buy'], ['sell', 'Sell']], tab, (t) => { tab = t; draw(); }));
      const list = h('div', 'rows');
      if (tab === 'buy') {
        const stock = [];
        if (!st.tools.shovel) stock.push({ id: 'tool:shovel', name: 'Shovel', price: 300, note: 'For buried things.' });
        if (!st.tools.net) stock.push({ id: 'tool:net', name: 'Insect net', price: 450, note: 'Fennel would rather you had one.' });
        if (!st.tools.rod) stock.push({ id: 'tool:rod', name: 'Fishing rod', price: 400, note: 'Second-hand. Third-hand.' });
        for (const id of g.stock().items) stock.push({ id, name: ITEMS[id].name, price: ITEMS[id].price, note: "Today only. Then it's somebody else's." });
        for (const s of stock) {
          const row = h('div', 'row');
          const ic = img(s.id);
          if (s.id.startsWith('tool:')) ic.classList.add('tool-ic');
          row.appendChild(ic);
          row.appendChild(h('div', 'rt', `<div class="rn">${esc(s.name)}</div><div class="rs">${esc(s.note)}</div>`));
          const btn = h('button', 'btn price' + (st.coins < s.price ? ' poor' : ''), `<span class="ci">${ICONS.coin}</span>${s.price.toLocaleString()}`);
          btn.addEventListener('click', () => {
            const r = g.buy(s.id, s.price);
            if (r === 'poor') { setLine(R(MARGE.poor)); return; }
            if (r === 'full') { setLine(R(MARGE.full)); return; }
            setLine(s.id === 'tool:shovel' ? MARGE.shovel[0] : R(MARGE.bought));
            this.toast(s.id, `Bought: ${s.name}`, null, true);
            draw();
          });
          row.appendChild(btn);
          list.appendChild(row);
        }
        b.appendChild(list);
        b.appendChild(h('p', 'hint', `You have <b>${st.coins.toLocaleString()}</b> coins.`));
      } else {
        let any = false;
        st.inv.forEach((s, i) => {
          if (!s) return;
          const price = sellPrice(s.id);
          if (!price) return;
          any = true;
          const it = ITEMS[s.id];
          const row = h('div', 'row');
          row.appendChild(img(s.id));
          row.appendChild(h('div', 'rt', `<div class="rn">${esc(it.name)}${s.n > 1 ? ` <span class="muted">\u00d7${s.n}</span>` : ''}</div><div class="rs"><span class="ci">${ICONS.coin}</span>${price.toLocaleString()} each</div>`));
          const sell = (n) => {
            const got = g.sell(i, n);
            if (!got) return;
            setLine(s.id === 'nettles' ? R(MARGE.weed) : price >= 900 ? R(MARGE.big) : price >= 300 ? R(MARGE.good) : price >= 60 ? R(MARGE.fair) : R(MARGE.junk));
            this.notice(`+${got.toLocaleString()} coins`, 1500);
            draw();
          };
          const b1 = h('button', 'btn', 'Sell');
          b1.addEventListener('click', () => sell(1));
          row.appendChild(b1);
          if (s.n > 1) { const ba = h('button', 'btn', 'All'); ba.addEventListener('click', () => sell(s.n)); row.appendChild(ba); }
          list.appendChild(row);
        });
        b.appendChild(list);
        if (!any) b.appendChild(h('p', 'hint', "Nothing to sell. Marge looks almost disappointed."));
        else b.appendChild(h('p', 'hint', `You have <b>${st.coins.toLocaleString()}</b> coins.`));
      }
    };
    draw();
    setLine(line);
    this.showPanel();
  }

  // ---------------------------------------------------------------- noticeboard
  openBoard(g) {
    audio.sfx('open');
    const p = this.openPanel('board', 'Noticeboard');
    const st = g.state;
    const draw = () => {
      const b = p.body;
      b.innerHTML = '';
      const pr = g.currentProject();
      if (pr) {
        const have = st.projects[pr.id] || 0;
        const card = h('div', 'proj');
        card.innerHTML = `<div class="pk">Island fund</div><div class="pn">${esc(pr.name)}</div><p class="pq">\u201c${esc(pr.text)}\u201d</p><div class="pby">\u2014 ${esc(pr.by)}</div>
          <div class="bar"><i style="width:${(have / pr.cost * 100).toFixed(1)}%"></i></div>
          <div class="pnum"><b>${have.toLocaleString()}</b> of ${pr.cost.toLocaleString()} coins</div>`;
        const acts = h('div', 'acts');
        for (const amt of [100, 500, 1000]) {
          const btn = h('button', 'btn' + (st.coins < Math.min(amt, pr.cost - have) ? ' poor' : ''), `Put in ${amt.toLocaleString()}`);
          btn.addEventListener('click', async () => { if (st.coins <= 0) { this.notice("You're out of coins."); return; } await g.contribute(pr.id, amt); if (this.panel === p) draw(); });
          acts.appendChild(btn);
        }
        const rest = Math.min(st.coins, pr.cost - have);
        if (rest > 0) {
          const all = h('button', 'btn primary', rest === pr.cost - have ? `Finish it (${rest.toLocaleString()})` : `Everything (${rest.toLocaleString()})`);
          all.addEventListener('click', async () => { await g.contribute(pr.id, rest); if (this.panel === p) draw(); });
          acts.appendChild(all);
        }
        card.appendChild(acts);
        card.appendChild(h('p', 'hint', `You have <b>${st.coins.toLocaleString()}</b> coins.`));
        b.appendChild(card);
      } else {
        b.appendChild(h('div', 'proj done', '<div class="pk">Island fund</div><div class="pn">Nothing left to fund</div><p class="pq">The bridge is mended, the lanterns are lit, and the lighthouse turns. Juniper has pinned up a note that just says \u201cTHANK YOU\u201d in very large letters.</p>'));
      }
      const doneList = PROJECTS.filter((x) => g.flags[x.id]);
      if (doneList.length) {
        const d = h('div', 'donelist');
        for (const x of doneList) d.appendChild(h('div', 'dl', `<span class="tick">\u2713</span>${esc(x.name)}`));
        b.appendChild(d);
      }
      // the Leaflet
      const R2 = rng(strHash('leaflet' + g.key));
      const items = [...LEAFLET].sort(() => R2() - 0.5).slice(0, 2);
      const wx = { clear: 'Fair. Bram says it will not last, and is usually right, and is insufferable about it.', cloudy: 'Grey and undecided. Like the council.', rain: 'Rain, coming in off the point. Fish rise for it. So does Bram.', snow: 'Snow on the water. It does not settle. It never has.' }[g.weather];
      const leaf = h('div', 'leaflet');
      let welcome = '';
      if (g.flags.arrived && (!g.flags.arrivedKey || g.flags.arrivedKey === g.key)) welcome = `<p><b>Welcome</b> to ${esc(st.name)}, who has taken the Whitlow cottage. Please say hello. Not all at once.</p>`;
      leaf.innerHTML = `<div class="lh"><span>The Leaflet</span><span class="ld">${esc(WEEKDAYS[g.date.getDay()])} ${g.date.getDate()} ${MONTHS[g.month - 1]}</span></div>
        ${welcome}<p><b>Weather.</b> ${esc(wx)}</p><p><b>Ferry.</b> ${g.ferryDay ? 'Today. Marigold leaves the dock mid-morning and comes back when Bram says so.' : 'Tuesdays and Fridays. Not today. Do not ask Bram about Wednesdays.'}</p>
        ${items.map((t) => `<p>${esc(t)}</p>`).join('')}<div class="lsig">Ed. J. Hart</div>`;
      b.appendChild(leaf);
    };
    draw();
    this.showPanel();
  }

  // ---------------------------------------------------------------- notebook
  openJournal(g, tab = 'fish') {
    g.newEntry = false;
    const p = this.openPanel('book', 'Notebook');
    const st = g.state;
    let sel = null;
    const draw = () => {
      const b = p.body;
      b.innerHTML = '';
      b.appendChild(this.tabs(p, [['fish', 'Fish'], ['bug', 'Insects'], ['shell', 'Shore'], ['relic', 'Finds'], ['people', 'Neighbours']], tab, (t) => { tab = t; sel = null; draw(); }));
      if (tab === 'people') return this.drawPeople(g, b);
      const cat = ALMANAC_CATS.find((c) => c.id === tab);
      const got = cat.list.filter((x) => st.journal[x.id]).length;
      b.appendChild(h('div', 'count', `${got} of ${cat.list.length} found`));
      const grid = h('div', 'grid alm');
      for (const x of cat.list) {
        const have = st.journal[x.id];
        const cell = h('button', 'slot' + (have ? '' : ' unk') + (sel === x.id ? ' sel' : ''));
        const i = img(x.id);
        if (!have) i.classList.add('sil');
        cell.appendChild(i);
        cell.addEventListener('click', () => { audio.sfx('ui'); sel = x.id; draw(); });
        grid.appendChild(cell);
      }
      b.appendChild(grid);
      const det = h('div', 'detail');
      if (sel) {
        const x = ITEMS[sel], have = st.journal[sel];
        const facts = [];
        if (x.where) facts.push(WHERE[x.where]);
        if (x.months) facts.push(monthsText(x.months));
        if (x.cat === 'fish' || x.cat === 'bug') facts.push(hoursText(x.hours));
        if (x.cat === 'shell') facts.push('The beaches, any day');
        if (x.cat === 'relic') facts.push('Buried. Look for disturbed ground');
        det.innerHTML = have
          ? `<div class="dh"><img class="ii" src="${itemIcon(sel)}" alt=""><div><div class="dn">${esc(x.name)}</div><div class="dc">${esc(facts.join(' \u00b7 '))}</div></div></div><p class="note">${esc(x.note)}</p><p class="hint">Found ${have.n} so far. Marge pays ${sellPrice(sel).toLocaleString()}.</p>`
          : `<div class="dh"><img class="ii sil" src="${itemIcon(sel)}" alt=""><div><div class="dn">Not found yet</div><div class="dc">${esc(facts.join(' \u00b7 '))}</div></div></div>`;
      } else det.innerHTML = '<p class="hint">Tap anything to see where and when it turns up.</p>';
      b.appendChild(det);
    };
    draw();
    this.showPanel();
  }
  drawPeople(g, b) {
    const list = h('div', 'people');
    for (const id of ORDER) {
      const P = PEOPLE[id], f = g.friend(id);
      const row = h('div', 'person' + (f.met ? '' : ' unmet'));
      const c = portraitCanvas(P.look, 64, f.met ? P.plate : '#2a3436', { expr: 'neutral' }, !f.met);
      row.appendChild(c);
      const tier = tierOf(f.pts);
      const pips = [0, 1, 2, 3].map((k) => `<i class="${k < tier || (k === tier && f.pts > [0, 15, 40, 80][k]) ? (k < tier ? 'on' : 'half') : ''}"></i>`).join('');
      const fav = f.request ? `<div class="fav">Would like ${esc(f.request.label)}.</div>` : '';
      row.appendChild(h('div', 'pt2', f.met
        ? `<div class="pnm"><span>${esc(P.name)}</span><span class="pips">${pips}</span></div><div class="prole">${esc(P.role)}</div><div class="pst">${esc(STANDING[id][tier])}</div>${fav}`
        : `<div class="pnm"><span>Someone</span></div><div class="prole">${esc(P.role)}</div><div class="pst">You haven\u2019t met yet.</div>`));
      list.appendChild(row);
    }
    b.appendChild(list);
    b.appendChild(h('p', 'hint', 'Talk to people every day. Bring them things they like. Do them favours when they ask.'));
  }

  // ---------------------------------------------------------------- settings
  openSettings(g) {
    const p = this.openPanel('settings', 'Settings');
    const st = g.state;
    let confirm = false;
    const draw = () => {
      const b = p.body;
      b.innerHTML = '';
      const slider = (label, k) => {
        const row = h('label', 'srow', `<span>${label}</span>`);
        const inp = h('input');
        inp.type = 'range'; inp.min = 0; inp.max = 1; inp.step = 0.05; inp.value = st.settings[k];
        inp.addEventListener('input', () => { st.settings[k] = +inp.value; audio.setSetting(k, +inp.value); g.dirty(); });
        inp.addEventListener('change', () => { if (k === 'sfx') audio.sfx('coin'); });
        row.appendChild(inp);
        return row;
      };
      const toggle = (label, on, fn) => {
        const row = h('div', 'srow');
        row.appendChild(h('span', '', label));
        const t = h('button', 'sw' + (on ? ' on' : ''), '<i></i>');
        t.setAttribute('role', 'switch');
        t.setAttribute('aria-checked', on);
        t.setAttribute('aria-label', label);
        t.addEventListener('click', () => { fn(); draw(); });
        row.appendChild(t);
        return row;
      };
      b.appendChild(slider('Music', 'music'));
      b.appendChild(slider('Sound effects', 'sfx'));
      b.appendChild(toggle('Voices', st.settings.voices, () => { st.settings.voices = !st.settings.voices; audio.setSetting('voices', st.settings.voices); g.dirty(); }));
      b.appendChild(toggle('Quick text', st.settings.fast, () => { st.settings.fast = !st.settings.fast; this.textSpeed = st.settings.fast ? 1.9 : 1; g.dirty(); }));
      const ago = st.savedAt ? Math.max(0, Math.round((Date.now() - st.savedAt) / 60000)) : null;
      b.appendChild(h('p', 'hint', `Your island saves itself as you play${ago != null ? ` (last saved ${ago < 1 ? 'just now' : ago === 1 ? 'a minute ago' : ago + ' minutes ago'})` : ''}. ${g.cloud ? 'It follows you to any device you open this on.' : ''}`));
      b.appendChild(h('p', 'hint', 'The island keeps real time. Mornings are mornings; the shop shuts at ten; the seasons turn with the calendar.'));
      const danger = h('div', 'danger');
      if (!confirm) {
        const btn = h('button', 'btn ghost', 'Start over');
        btn.addEventListener('click', () => { confirm = true; draw(); });
        danger.appendChild(btn);
      } else {
        danger.appendChild(h('p', 'warn', 'This erases your cottage, your notebook and every friendship. It can\u2019t be undone.'));
        const no = h('button', 'btn', 'Keep playing');
        no.addEventListener('click', () => { confirm = false; draw(); });
        const yes = h('button', 'btn danger', 'Erase and start over');
        yes.addEventListener('click', () => { this.closePanel(); g.restart(); });
        danger.appendChild(no);
        danger.appendChild(yes);
      }
      b.appendChild(danger);
      b.appendChild(h('p', 'credit', 'Larkspur. Every picture is drawn in code as you play, and the music is played live by your phone.'));
    };
    draw();
    this.showPanel();
  }

  // ---------------------------------------------------------------- title & creation
  showTitle(hasSave, name, onContinue, onNew) {
    const t = this.titleEl;
    t.innerHTML = '';
    t.classList.remove('hidden', 'out');
    const inner = h('div', 'tinner');
    inner.innerHTML = `<div class="logo">Larkspur</div><div class="sub">An island, seven neighbours, and whatever the tide brings in.</div>`;
    const btns = h('div', 'tbtns');
    if (hasSave) {
      const c = h('button', 'btn primary big', `Continue${name ? ` as ${esc(name)}` : ''}`);
      c.addEventListener('click', () => { audio.unlock(); audio.sfx('open'); onContinue(); });
      btns.appendChild(c);
    }
    const n = h('button', 'btn big' + (hasSave ? '' : ' primary'), hasSave ? 'New island' : 'Begin');
    let armed = false;
    n.addEventListener('click', () => {
      audio.unlock();
      if (hasSave && !armed) { armed = true; n.textContent = 'Tap again to erase your save and begin'; n.classList.add('danger'); return; }
      audio.sfx('open');
      onNew();
    });
    btns.appendChild(n);
    inner.appendChild(btns);
    inner.appendChild(h('div', 'tfoot', 'Best with sound on. Plays in real time.'));
    t.appendChild(inner);
  }
  hideTitle() {
    this.titleEl.classList.add('out');
    setTimeout(() => this.titleEl.classList.add('hidden'), 500);
  }
  showCreate(look, onDone) {
    const t = this.titleEl;
    t.innerHTML = '';
    t.classList.remove('hidden', 'out');
    const L = { ...look };
    let name = '';
    const card = h('div', 'create');
    card.innerHTML = `<div class="ch">Who\u2019s getting off the ferry?</div>`;
    const prev = h('canvas', 'cprev');
    const px = Math.round(150 * DPR());
    prev.width = px; prev.height = Math.round(170 * DPR());
    prev.style.width = '150px'; prev.style.height = '170px';
    const drawPrev = (tm = 0) => {
      const c = prev.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, prev.width, prev.height);
      c.translate(prev.width / 2, prev.height * 0.94);
      const s = prev.height / 1.95;
      c.scale(s, s);
      drawCharacter(c, { species: 'human', fur: L.skin, skin: L.skin, hair: L.hair, hairStyle: L.hairStyle, outfit: { type: 'tee', c: L.shirt }, feet: '#5a4a3a' }, { face: 'down', time: tm, expr: 'happy' });
    };
    const top = h('div', 'ctop');
    top.appendChild(prev);
    const nm = h('div', 'cname');
    nm.innerHTML = '<label for="pname">Your name</label>';
    const inp = h('input');
    inp.id = 'pname';
    inp.maxLength = 14;
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    inp.placeholder = 'Type a name';
    inp.setAttribute('enterkeyhint', 'done');
    nm.appendChild(inp);
    top.appendChild(nm);
    card.appendChild(top);
    const row = (label, values, key, kind) => {
      const r = h('div', 'crow');
      r.appendChild(h('div', 'cl', label));
      const opts = h('div', 'copts' + (kind === 'sw' ? ' swr' : ''));
      for (const v of values) {
        const b = h('button', 'opt' + (kind === 'sw' ? ' sw2' : ' txt') + (L[key] === v ? ' on' : ''));
        if (kind === 'sw') { b.style.background = v; b.setAttribute('aria-label', label + ' ' + v); }
        else b.textContent = capital(v);
        b.addEventListener('click', () => { L[key] = v; audio.sfx('ui'); [...opts.children].forEach((c) => c.classList.remove('on')); b.classList.add('on'); drawPrev(); });
        opts.appendChild(b);
      }
      r.appendChild(opts);
      return r;
    };
    card.appendChild(row('Skin', ['#f3d3b5', '#e8c4a0', '#d1a47a', '#b07c55', '#8a5a3a', '#5e3c27'], 'skin', 'sw'));
    card.appendChild(row('Hair', ['short', 'curly', 'bob', 'long', 'tied'], 'hairStyle', 'txt'));
    card.appendChild(row('Colour', ['#2a1d16', '#5a3a24', '#8a5a32', '#c08a4a', '#e0c07a', '#b0452a', '#9a9a9a', '#3a4a6a'], 'hair', 'sw'));
    card.appendChild(row('Jumper', ['#4f7a9a', '#a8483a', '#5a7a3a', '#d2a23a', '#6b5a8a', '#e9e4d8', '#2f3f4f', '#c96b8f'], 'shirt', 'sw'));
    const go = h('button', 'btn primary big', 'Take the ferry');
    const err = h('div', 'cerr');
    const submit = () => {
      name = inp.value.trim().replace(/\s+/g, ' ');
      if (!name) { err.textContent = 'Bram will want something to call you.'; inp.focus(); return; }
      inp.blur();
      audio.unlock();
      audio.sfx('open');
      onDone(name, L);
    };
    go.addEventListener('click', submit);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } e.stopPropagation(); });
    card.appendChild(err);
    card.appendChild(go);
    t.appendChild(card);
    drawPrev();
  }
}

function capital(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
