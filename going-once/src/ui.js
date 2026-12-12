// Shared DOM bits: toasts, modal sheets, panel, hints, 3D-anchored labels.
import * as THREE from 'three';
import { $, el, esc, money, clamp } from './util.js';
import { E } from './engine.js';
import { sfx } from './audio.js';

// ------------------------------------------------------------------ toasts
export function toast(html, kind = '', ms = 2600) {
  const box = $('#toasts');
  const t = el('div', 'toast ' + kind, html);
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 320);
  }, ms);
  return t;
}

// ------------------------------------------------------------------ modal
let modalState = null;

// content: html string or (sheet) => void. Returns { sheet, close, closed: Promise }
export function modal(content, { cls = '', dismiss = true, onClose = null } = {}) {
  closeModal(true);
  const m = $('#modal');
  const sheet = $('.sheet', m);
  sheet.className = 'sheet ' + cls;
  m.dataset.kind = cls;
  sheet.innerHTML = '';
  sheet.scrollTop = 0;
  m.hidden = false;
  let resolve;
  const closed = new Promise((r) => (resolve = r));
  const st = { sheet, dismiss, onClose, resolve, closed };
  modalState = st;
  if (typeof content === 'string') sheet.innerHTML = content;
  else content(sheet);
  $('.scrim', m).onclick = () => { if (st.dismiss) closeModal(); };
  st.close = (v) => { if (modalState === st) closeModal(false, v); };
  const first = sheet.querySelector('[autofocus]') || sheet.querySelector('.btn.primary') || null;
  if (first && !matchMedia('(pointer: coarse)').matches) setTimeout(() => first.focus({ preventScroll: true }), 50);
  return st;
}

export function closeModal(silent = false, value) {
  const st = modalState;
  if (!st) return;
  modalState = null;
  $('#modal').hidden = true;
  const sheet = $('#modal .sheet');
  sheet.innerHTML = '';
  if (!silent) st.onClose?.(value);
  st.resolve(value);
}

export function modalOpen() {
  return !!modalState;
}

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalState?.dismiss) closeModal();
});

// a small helper for sheets with buttons: [{label, cls, value}]
export function ask(title, body, buttons, opts = {}) {
  return new Promise((res) => {
    const st = modal((s) => {
      s.innerHTML = `<h2>${title}</h2>${body ? `<div class="body">${body}</div>` : ''}<div class="foot"></div>`;
      const foot = $('.foot', s);
      for (const b of buttons) {
        const btn = el('button', 'btn ' + (b.cls || ''), b.label);
        btn.onclick = () => {
          sfx('ui');
          st.close(b.value);
        };
        foot.appendChild(btn);
      }
    }, { dismiss: opts.dismiss ?? true, cls: opts.cls || '', onClose: () => {} });
    st.closed.then((v) => res(v));
  });
}

// ------------------------------------------------------------------ panel
export function panel(html) {
  const p = $('#panel');
  if (html == null) {
    p.hidden = true;
    p.innerHTML = '';
    return p;
  }
  const wasHidden = p.hidden;
  p.innerHTML = html;
  p.hidden = false;
  if (wasHidden) {
    p.style.animation = 'none';
    void p.offsetWidth;
    p.style.animation = '';
  }
  return p;
}

// ------------------------------------------------------------------ hint
let hintTimer = 0;
export function hint(text, ms = 0) {
  const h = $('#hint');
  clearTimeout(hintTimer);
  if (!text) {
    h.hidden = true;
    return;
  }
  h.innerHTML = text;
  h.hidden = false;
  if (ms) hintTimer = setTimeout(() => (h.hidden = true), ms);
}

// ------------------------------------------------------------------ fade
export function fade(on) {
  const f = $('#fade');
  f.classList.toggle('on', on);
  return new Promise((r) => setTimeout(r, 470));
}

// ------------------------------------------------------------------ top bar
export function topbar({ show = true, cash, sub, ctx } = {}) {
  const top = $('#top');
  top.hidden = !show;
  if (cash != null) {
    const v = $('.cash-v', top);
    const old = Number(v.dataset.v || cash);
    v.dataset.v = cash;
    v.textContent = money(cash);
    const chip = $('#cash');
    if (old !== cash) {
      chip.classList.remove('bump', 'up', 'down');
      void chip.offsetWidth;
      chip.classList.add('bump', cash > old ? 'up' : 'down');
      clearTimeout(chip._t);
      chip._t = setTimeout(() => chip.classList.remove('up', 'down'), 900);
    }
  }
  if (sub != null) $('.cash-sub', top).textContent = sub;
  if (ctx != null) $('#ctx').innerHTML = ctx;
}

// ------------------------------------------------------------------ anchored labels
const tmpV = new THREE.Vector3();
// Things that follow a 3D point on screen. Updated every frame.
class Anchors {
  constructor() {
    this.list = new Set();
    E.hook(() => this.update());
  }
  add(elm, getPos, { parent = '#tags', life = 0, offsetY = 0, hideBehind = true } = {}) {
    $(parent).appendChild(elm);
    const a = { el: elm, getPos, life, t: 0, offsetY, hideBehind };
    this.list.add(a);
    this.place(a);
    return {
      el: elm,
      remove: () => {
        this.list.delete(a);
        elm.remove();
      },
    };
  }
  place(a) {
    const p = a.getPos(tmpV);
    if (!p) return;
    const s = E.project(p);
    if (!s || s.x < -200 || s.x > innerWidth + 200) {
      a.el.style.visibility = 'hidden';
      return;
    }
    a.el.style.visibility = '';
    a.el.style.left = s.x + 'px';
    a.el.style.top = s.y + a.offsetY + 'px';
  }
  update() {
    for (const a of this.list) {
      a.t += E.dt;
      if (a.life && a.t > a.life) {
        a.el.style.transition = 'opacity .3s';
        a.el.style.opacity = '0';
        if (a.t > a.life + 0.35) {
          this.list.delete(a);
          a.el.remove();
        }
      }
      this.place(a);
    }
  }
  clear(parentSel) {
    for (const a of [...this.list]) {
      if (!parentSel || a.el.parentNode === $(parentSel)) {
        this.list.delete(a);
        a.el.remove();
      }
    }
  }
}
export const anchors = new Anchors();

// speech bubble over a 3D point
export function bubble(getPos, html, cls = '', life = 1.8) {
  return anchors.add(el('div', 'bubble ' + cls, html), getPos, { parent: '#bubbles', life });
}

// rising "+$12" text from a 3D point
export function floatText(pos, html) {
  const p0 = pos.clone();
  const f = el('div', 'float', html);
  let k = 0;
  const a = anchors.add(f, (v) => v.copy(p0).setY(p0.y + k * 0.5), { parent: '#bubbles', life: 1.3 });
  E.tween(1.3, (e) => { k = e; });
  return a;
}

// ------------------------------------------------------------------ haul + timer
export const haul = {
  show(paid) {
    this.paid = paid;
    this.found = 0;
    this.green = false;
    const h = $('#haul');
    h.hidden = false;
    h.className = '';
    h.innerHTML = `<div class="h-row"><span class="h-found">$0</span><span class="h-paid">paid ${money(paid)}</span></div><div class="h-bar"><i></i><b></b></div><div class="h-left"></div>`;
    this.update(0, null);
  },
  update(found, left) {
    this.found = found;
    const h = $('#haul');
    if (h.hidden) return;
    const max = Math.max(this.paid * 1.6, found * 1.1, 10);
    $('.h-found', h).textContent = money(found);
    $('.h-bar i', h).style.width = clamp((found / max) * 100, 0, 100) + '%';
    $('.h-bar b', h).style.left = clamp((this.paid / max) * 100, 0, 100) + '%';
    if (left != null) $('.h-left', h).textContent = left ? `${left} left to open` : 'All opened';
    const g = found >= this.paid && this.paid > 0;
    h.classList.toggle('green', g);
    if (g && !this.green) {
      this.green = true;
      return true;
    }
    return false;
  },
  hide() {
    $('#haul').hidden = true;
  },
};

export const timer = {
  show(total) {
    this.total = total;
    $('#timer').hidden = false;
    this.set(total);
  },
  set(left) {
    const t = $('#timer');
    $('.tape i', t).style.transform = `scaleX(${clamp(left / this.total, 0, 1)})`;
    $('span', t).textContent = Math.ceil(left) + 's';
    t.classList.toggle('low', left <= 5);
  },
  hide() {
    $('#timer').hidden = true;
  },
};

// ------------------------------------------------------------------ confetti
export function confetti(n = 80) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el('div', 'confetti');
  const colors = ['#ef6a1f', '#2c7a4b', '#2350a0', '#f4f0e6', '#e8c040', '#c8372d'];
  for (let i = 0; i < n; i++) {
    const c = el('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = colors[i % colors.length];
    c.style.setProperty('--dx', (Math.random() - 0.5) * 200 + 'px');
    c.style.setProperty('--rot', (Math.random() * 1080 - 540) + 'deg');
    c.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    c.style.animationDelay = Math.random() * 0.4 + 's';
    c.style.width = 6 + Math.random() * 8 + 'px';
    c.style.height = 8 + Math.random() * 8 + 'px';
    box.appendChild(c);
  }
  $('#app').appendChild(box);
  setTimeout(() => box.remove(), 3800);
}

export const ICONS = {
  soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

export { esc };
