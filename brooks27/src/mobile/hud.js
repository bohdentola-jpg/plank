// Portrait match interface: one gesture surface, receiver bubbles, aim line, one action button.
import { HUD, esc } from '../hud.js';
import { input } from '../input.js';

export const buzz = (p) => { if (buzz.on) try { navigator.vibrate?.(p); } catch { /* not allowed here */ } };
buzz.on = true;

export class MobileHUD extends HUD {
  constructor(...a) {
    super(...a); this.portrait = true; this.el.classList.add('mob'); this.el.querySelector('.tp').remove();
    this.el.insertAdjacentHTML('beforeend', `<svg class="aim"><path class="a0"/><path class="a1"/><circle r="13"/></svg><i class="stick"><s></s></i>
<button class="mb act" data-b="act"><b></b></button><button class="mb aux" data-b="ham">Hammer</button><button class="mb aux" data-b="switch">Switch</button><button class="mb pz" data-b="pause" aria-label="Pause"><i></i><i></i></button>`);
    const q = (s) => this.el.querySelector(s);
    Object.assign(this.$, { aim: q('.aim'), a0: q('.a0'), a1: q('.a1'), ac: q('.aim circle'), knob: q('.stick'), act: q('.mb.act'), ham: q('.mb[data-b=ham]'), sw: q('.mb[data-b=switch]') });
    this.goalText = ''; this.gestures();
  }
  touchInit() { /* the big game's stick and buttons are not used here */ }

  // One finger drives everything. `g` is the live gesture, `up` the one that just ended.
  gestures() {
    const el = this.el; this.g = this.up = null; this.hits = new Set(); this.second = false;
    const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest?.('.mb'); if (b) { this.hits.add(b.dataset.b); return; }
      if (this.g) { this.second = true; return; }
      const [x, y] = at(e), rc = e.target.closest?.('.rc.on');
      this.g = { id: e.pointerId, x0: x, y0: y, x, y, age: 0, max: 0, path: [[x, y]], icon: rc ? +rc.dataset.r : -1, kind: null };
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    });
    el.addEventListener('pointermove', (e) => {
      const g = this.g; if (!g || e.pointerId !== g.id) return; const [x, y] = at(e); g.x = x; g.y = y;
      g.max = Math.max(g.max, Math.hypot(x - g.x0, y - g.y0)); const l = g.path[g.path.length - 1];
      if (Math.hypot(x - l[0], y - l[1]) > 3 && g.path.length < 400) g.path.push([x, y]);
    });
    const end = (e) => { if (this.g && e.pointerId === this.g.id) { if (e.type === 'pointerup') this.up = this.g; this.g = null; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  drop() { this.g = this.up = null; this.hits.clear(); this.second = false; this.knob(null); this.aimLine(null); }

  ckTxt(f) { return this.goalText && f.clock > 3000 ? this.goalText : super.ckTxt(f); }
  pdTxt(f) { return this.goalText && f.clock > 3000 ? 'wins' : super.pdTxt(f); }
  glyph(dev, lb, p) { return String(this.stage.roster[p.team][p.id]?.n ?? ''); }
  /** Bubbles for receivers off the edge: clear of the buttons and the tip line, and never on top of each other. */
  edges(X, Y, off, st, i) {
    if (this.frameI == null || i <= this.frameI) this.placed = []; this.frameI = i; if (!off) { this.placed.push([X, Y]); return [X, Y]; }
    Y = Math.min(Y, st.h - 215); Y = Math.max(Y, 150); for (let n = 0; n < 7; n++) { const h = this.placed.find(([x, y]) => Math.abs(x - X) < 44 && Math.abs(y - Y) < 46); if (!h) break; Y = Y > st.h / 2 ? h[1] - 47 : h[1] + 47; } this.placed.push([X, Y]); return [X, Y];
  }
  /** Smoothed completion chance per receiver, from the engine when this phone runs the match. */
  read(f, i) { return this.reads?.[i] ?? null; }
  radar() { /* edge bubbles replace the radar on a phone */ }

  /** pts: screen points of the predicted flight; tone: open | tight | covered | space */
  aimLine(pts, tone = 'space', hot = false) {
    const $ = this.$; $.aim.style.display = pts ? 'block' : 'none'; if (!pts) return;
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''); $.a0.setAttribute('d', d); $.a1.setAttribute('d', d);
    const e = pts[pts.length - 1]; $.ac.setAttribute('cx', e[0].toFixed(1)); $.ac.setAttribute('cy', e[1].toFixed(1)); $.aim.setAttribute('class', `aim ${tone}${hot ? ' hot' : ''}`);
  }
  knob(g) {
    const k = this.$.knob; k.style.display = g ? 'block' : 'none'; if (!g) return;
    k.style.transform = `translate(${g.x0}px,${g.y0}px)`; const dx = g.x - g.x0, dy = g.y - g.y0, m = Math.max(1, Math.hypot(dx, dy) / 46); k.firstChild.style.transform = `translate(${dx / m}px,${dy / m}px)`;
  }
  buttons(act, ham, sw) {
    const $ = this.$; if (this.memo.act !== act) { this.memo.act = act; $.act.hidden = !act; $.act.firstChild.textContent = act || ''; $.act.classList.toggle('go2', act === 'Sky it' || act === 'Lay out' || act === 'Block it'); }
    if (this.memo.ham !== ham) { this.memo.ham = ham; $.ham.hidden = ham == null; $.ham.classList.toggle('sel', !!ham); } if (this.memo.sw !== sw) { this.memo.sw = sw; $.sw.hidden = !sw; }
  }
  dispose() { super.dispose(); input.touch.on = false; }
}
export { esc };
