// Calling a play on a phone: the wristband laid out as cards to tap, the way
// the mobile games do it. The formations (or the coverage families) are tabs
// across the top, every play in one a card with its diagram, two rows that
// scroll sideways. A tap on a card calls it; COACH'S PICK calls the coach's
// idea; FLIP mirrors the offense. It drives the same Wristband the console
// card does (match/wristband.js): its tabs, its coach's pick, its result.
import { OFFENSE } from '../sim/plays/offense.js';
import { drawPlayArt, drawDefArt, drawSpecialArt } from '../match/playart.js';
import { downText, quarterText, fmtClock } from '../match/hud.js';
import { uiSound } from '../core/menu.js';

export const CALL_CSS = `
.hc-call { position: absolute; inset: 0; pointer-events: auto; display: flex; flex-direction: column; color: #fff;
  padding: var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l); transition: opacity 0.22s;
  background: linear-gradient(180deg, rgba(5,7,11,0.94), rgba(10,12,18,0.9)); }
.hc-call.called { opacity: 0; pointer-events: none; }
.hc-call .top { display: flex; align-items: center; gap: 8px; min-height: 38px; }
.hc-call .title { font-weight: 900; letter-spacing: 0.1em; color: #ffd23a; font-size: clamp(13px, 4.4vh, 18px); white-space: nowrap; }
.hc-call .sit { font-weight: 800; letter-spacing: 0.05em; font-size: clamp(10px, 3.2vh, 13px); color: #dfe6f2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.hc-call .sp { flex: 1; }
.hc-call .btn { flex: none; height: clamp(30px, 9.5vh, 38px); padding: 0 12px; border-radius: 999px; font-weight: 900; font-size: clamp(10px, 3.2vh, 13px); letter-spacing: 0.08em;
  background: #2b3242; border: 2px solid rgba(255,255,255,0.5) !important; color: #fff; }
.hc-call .btn.pz { width: clamp(30px, 9.5vh, 38px); padding: 0; letter-spacing: 0; }
.hc-call .btn.gold { background: linear-gradient(#ffd23a, #c99a12); color: #1a1400; border-color: #fff3b0 !important; }
.hc-call .btn.on { background: #c4101f; border-color: #ffd23a !important; }
.hc-call .tabs { display: flex; gap: 6px; overflow-x: auto; padding: 5px 0 6px; touch-action: pan-x; scrollbar-width: none; flex: none; }
.hc-call .tabs::-webkit-scrollbar, .hc-call .grid::-webkit-scrollbar { display: none; }
.hc-call .tab { flex: none; height: clamp(28px, 8.5vh, 34px); padding: 0 12px; border-radius: 6px; font-weight: 900; font-size: clamp(10px, 3.2vh, 13px); letter-spacing: 0.06em;
  background: #1b2130; border: 1px solid rgba(255,255,255,0.25) !important; color: #cfd7e6; touch-action: pan-x; }
.hc-call .tab.on { background: #c4101f; color: #fff; border-color: #ffd23a !important; }
.hc-call .grid { flex: 1; min-height: 0; display: grid; grid-auto-flow: column; grid-template-rows: repeat(2, minmax(0, 1fr));
  grid-auto-columns: clamp(128px, 42vh, 200px); gap: 8px; overflow-x: auto; overflow-y: hidden; touch-action: pan-x; scrollbar-width: none; }
.hc-call .grid.one { grid-template-rows: minmax(0, 1fr); grid-auto-columns: clamp(170px, 62vh, 280px); }
.hc-call .card { position: relative; border-radius: 8px; background: #efe9d8; color: #15161a; display: flex; flex-direction: column; overflow: hidden;
  border: 2px solid #c9c1a8 !important; touch-action: pan-x; text-align: left; padding: 0; }
.hc-call .card.coach { border-color: #ffd23a !important; box-shadow: 0 0 0 2px #ffd23a; background: #fff3a8; }
.hc-call .card:active { filter: brightness(0.9); }
.hc-call .card canvas { flex: 1; width: 100%; min-height: 0; display: block; pointer-events: none; }
.hc-call .card .nm { font-weight: 900; font-size: clamp(11px, 3.6vh, 15px); padding: 2px 7px 0; letter-spacing: 0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
.hc-call .card .kd { font-weight: 800; font-size: clamp(8px, 2.6vh, 10px); letter-spacing: 0.1em; color: #6b6450; padding: 0 7px 4px; pointer-events: none; }
.hc-call .card .tag { position: absolute; top: 4px; right: 4px; background: #c4101f; color: #fff; font-weight: 900; font-size: 9px; letter-spacing: 0.08em; padding: 2px 5px; border-radius: 3px; pointer-events: none; }
`;

const TITLE = { offense: 'OFFENSE', defense: 'DEFENSE', two: 'TWO-POINT TRY', kickoff: 'KICKOFF', return: 'KICK RETURN', pat: 'AFTER THE TOUCHDOWN' };
const KIND = { pass: 'PASS', run: 'RUN', option: 'OPTION', qbrun: 'QB RUN', screen: 'SCREEN', trick: 'TRICK PLAY', kneel: 'KNEEL', spike: 'SPIKE', punt: 'PUNT', fg: 'FIELD GOAL', fake: 'FAKE' };

function el(tag, cls, parent, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  if (parent) parent.appendChild(e);
  return e;
}

export class PlayCall {
  /** wb: the Wristband to call off; io.press / io.release work player one's buttons. */
  constructor(wb, parent, io) {
    this.wb = wb;
    this.io = io;
    const m = wb.m;
    this.el = el('div', 'hc-call', parent);
    const top = el('div', 'top', this.el);
    // the pause menu is a tap away here too
    const pz = el('button', 'btn pz', top, '❚❚');
    pz.setAttribute('aria-label', 'Pause');
    pz.addEventListener('click', () => { this.io.press('options'); setTimeout(() => this.io.release('options'), 90); });
    el('div', 'title', top, TITLE[wb.kind] || wb.tabs[0]?.name || 'CALL A PLAY');
    this.sit = el('div', 'sit', top, '');
    el('div', 'sp', top);
    // a timeout from the huddle (playcall only, while there are any)
    this.timeout = el('button', 'btn', top, 'TIMEOUT');
    this.timeout.addEventListener('click', () => { this.io.press('touch'); setTimeout(() => this.io.release('touch'), 90); });
    this.flipBtn = el('button', 'btn', top, 'FLIP');
    this.flipBtn.addEventListener('click', () => { wb.flip = !wb.flip; uiSound('tab'); this.render(); });
    const coach = el('button', 'btn gold', top, "COACH'S PICK");
    coach.addEventListener('click', () => {
      const p = wb.tabs.flatMap((t) => t.plays).find((q) => q.id === wb.coach);
      if (p) this.call(p);
    });
    this.tabsEl = el('div', 'tabs', this.el);
    this.grid = el('div', 'grid', this.el);
    this.tabBtns = wb.tabs.map((t, i) => {
      const b = el('button', 'tab', this.tabsEl, t.name);
      b.addEventListener('click', () => { if (wb.tab !== i) { wb.tab = i; wb.page = 0; wb.sel = 0; uiSound('tab'); this.render(); } });
      return b;
    });
    if (wb.tabs.length < 2) this.tabsEl.style.display = 'none';
    this.update();
    this.render();
    void m;
  }

  /** The cards of the open tab (all of them: the grid scrolls). */
  render() {
    const wb = this.wb, tab = wb.tabs[wb.tab];
    this.tabBtns.forEach((b, i) => b.classList.toggle('on', i === wb.tab));
    this.tabBtns[wb.tab]?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    const canFlip = !tab.special && !tab.def;
    this.flipBtn.style.display = canFlip ? '' : 'none';
    this.flipBtn.classList.toggle('on', !!wb.flip);
    this.grid.textContent = '';
    this.grid.classList.toggle('one', tab.plays.length <= 3);
    const cards = [];
    for (const p of tab.plays) {
      const c = el('button', `card${p.id === wb.coach ? ' coach' : ''}`, this.grid);
      const cv = el('canvas', null, c);
      el('div', 'nm', c, p.name);
      const kd = tab.def ? '' : p.pat ? (p.id === 'kick' ? '1 POINT' : '2 POINTS') : (p.tags?.includes('pa') ? 'PLAY ACTION' : KIND[p.kind] || '');
      if (kd) el('div', 'kd', c, kd);
      if (p.id === wb.coach) el('div', 'tag', c, 'COACH');
      c.addEventListener('click', () => this.call(p));
      cards.push([cv, p]);
    }
    // the diagrams, once the cards have their size
    for (const [cv, p] of cards) this.drawArt(cv, p, tab);
    const coachCard = this.grid.querySelector('.coach');
    coachCard?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }

  drawArt(cv, p, tab) {
    const r = cv.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const paper = p.id === this.wb.coach ? '#fff3a8' : '#efe9d8';
    const w = r.width, h = r.height;
    try {
      if (tab.def) drawDefArt(ctx, p, 2, 2, w - 4, h - 4, { paper });
      else if (tab.special || p.pat) {
        const art = p.pat ? (p.id === 'kick' ? { kind: 'fg', id: 'pat' } : OFFENSE.find((q) => q.id === 'gl_sneak') || { kind: 'fg', id: 'two' }) : p;
        if (art.form) drawPlayArt(ctx, art, 2, 2, w - 4, h - 4, { paper }); else drawSpecialArt(ctx, art, 2, 2, w - 4, h - 4, { paper });
      } else drawPlayArt(ctx, p, 2, 2, w - 4, h - 4, { flip: this.wb.flip, paper });
    } catch (e) { console.warn(e); }
  }

  call(p) {
    const wb = this.wb;
    if (wb.done) return;
    uiSound('select');
    try { navigator.vibrate?.(12); } catch { /* */ }
    wb.done = { id: p.id, flip: wb.flip, play: p };
    wb.doneT = 0;
    this.el.classList.add('called');
  }

  /** Every frame: the situation line and the timeout button. */
  update() {
    const wb = this.wb, m = wb.m;
    const sc = m.scoreShown ? m.scoreShown() : m.score;
    const kick = wb.kind === 'kickoff' || wb.kind === 'return';
    const sit = [
      `${m.teams.away.abbr} ${sc.away} – ${m.teams.home.abbr} ${sc.home}`,
      `${quarterText(m)} ${m.ot ? '' : fmtClock(m.clock)}`.trim(),
      kick || wb.kind === 'pat' ? null : downText(m),
      kick || wb.kind === 'pat' ? null : m.field.spotText(m.los, m.offDir),
    ].filter(Boolean).join('  ·  ');
    if (this.sit.textContent !== sit) this.sit.textContent = sit;
    const tos = m.timeouts?.[wb.side] ?? 0;
    const showTo = m.phase === 'playcall' && tos > 0 && !m.lock;
    this.timeout.style.display = showTo ? '' : 'none';
    const lbl = `TIMEOUT (${tos})`;
    if (showTo && this.timeout.textContent !== lbl) this.timeout.textContent = lbl;
  }

  destroy() { this.el.remove(); }
}
