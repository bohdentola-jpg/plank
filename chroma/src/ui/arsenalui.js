// Menus for the big arsenal: the Blastworks shop (class tabs, filters, sort,
// stats, lock reasons), the compact weapon pickers (CPU lobby + online rooms),
// the Collection screen and the achievements row on the results screen.
import { WEAPONS, WEAPON_IDS, SPECIALS, SUBS, CLASSES, CLASS_INFO } from '../actors/weapons.js';
import { HATS, CLOTHES, SHOES, ABILITIES } from '../actors/gear.js';
import { ACHIEVEMENTS, achDone, achProgress, weaponStatus, gearStatus, collectionStats } from '../actors/collection.js';
import { thumbImg, pumpThumbs } from './weaponthumbs.js';

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const byClass = (ids) => CLASSES.map((c) => ({ c, ids: ids.filter((id) => WEAPONS[id].type === c.type) })).filter((g) => g.ids.length);

// ------------------------------------------------------------------ pickers
// owned weapons, grouped by class, as a compact grid of chips (with thumbnails)
export function weaponPickerHTML(app, owned, selected) {
  const ids = WEAPON_IDS.filter((id) => owned.includes(id));
  return `<div class="wgrid">${byClass(ids).map(({ c, ids: list }) => `<div class="wg-row"><div class="wg-cls" title="${c.name}"><i>${c.glyph}</i>${c.name}</div><div class="wg-items">${list.map((id) => `<button class="chip wchip ${id === selected ? 'sel' : ''}${WEAPONS[id].story ? ' story' : ''}" data-w="${id}" title="${WEAPONS[id].name}">${thumbImg(app, id)}<b>${WEAPONS[id].name}</b></button>`).join('')}</div></div>`).join('')}</div>`;
}
export const pumpPickerThumbs = pumpThumbs;

// ------------------------------------------------------------------ Blastworks
export function openWeaponShop(menus, { onPreview, onEquip, onTry, onClose }) {
  const app = menus.app, p = app.profile;
  let sel = p.weapon, cls = 'all', show = 'all', sort = 'class';
  const node = el(`<div class="overlay side-right wshop"><div class="panel shopwide">
    <div class="shop-head"><h2>BLASTWORKS</h2><div class="shop-count"></div><div class="coins"><span class="coin">◉</span> <b class="cv"></b></div></div>
    <div class="ws-tabs"><button class="chip" data-cls="all">ALL</button>${CLASSES.map((c) => `<button class="chip" data-cls="${c.type}" title="${c.name}"><i>${c.glyph}</i>${c.name}</button>`).join('')}</div>
    <div class="ws-filters">
      <span>Show</span>${['all', 'owned', 'shop', 'locked'].map((k) => `<button class="chip" data-show="${k}">${{ all: 'Everything', owned: 'Owned', shop: 'Can buy', locked: 'Locked' }[k]}</button>`).join('')}
      <label>Sort <select data-sort>${[['class', 'Class'], ['price', 'Price'], ['level', 'Level'], ['name', 'Name']].map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    </div>
    <div class="shop-cols"><div class="shop-list"></div><div class="shop-detail"></div></div>
    <button class="btn ghost" data-back>LEAVE COUNTER</button>
  </div></div>`);
  const close = menus.open(node);
  const list = node.querySelector('.shop-list'), det = node.querySelector('.shop-detail');
  const visible = () => {
    let ids = WEAPON_IDS.filter((id) => cls === 'all' || WEAPONS[id].type === cls);
    ids = ids.filter((id) => {
      const s = weaponStatus(p, id);
      if (show === 'owned') return s.owned;
      if (show === 'shop') return !s.owned && !s.locked;
      if (show === 'locked') return !s.owned && !!s.locked;
      return true;
    });
    const k = (id) => WEAPONS[id];
    if (sort === 'price') ids.sort((a, b) => (k(a).story ? 1e9 : k(a).price) - (k(b).story ? 1e9 : k(b).price));
    else if (sort === 'level') ids.sort((a, b) => (k(a).level || 1) - (k(b).level || 1) || k(a).price - k(b).price);
    else if (sort === 'name') ids.sort((a, b) => k(a).name.localeCompare(k(b).name));
    else ids.sort((a, b) => CLASS_INFO[k(a).type].order - CLASS_INFO[k(b).type].order || (k(a).story ? 1 : 0) - (k(b).story ? 1 : 0) || k(a).price - k(b).price);
    return ids;
  };
  const render = () => {
    node.querySelector('.cv').textContent = fmt(p.coins);
    const st = collectionStats(p);
    node.querySelector('.shop-count').innerHTML = `<b>${st.weapons[0]}</b>/${st.weapons[1]} owned`;
    node.querySelectorAll('[data-cls]').forEach((b) => b.classList.toggle('sel', b.dataset.cls === cls));
    node.querySelectorAll('[data-show]').forEach((b) => b.classList.toggle('sel', b.dataset.show === show));
    node.querySelector('[data-sort]').value = sort;
    const ids = visible();
    const secret = (id) => WEAPONS[id].story === 'island' && !p.owned.includes(id); // the second story's weapon stays a secret
    let lastCls = null;
    list.innerHTML = ids.length ? ids.map((id) => {
      const w = WEAPONS[id], s = weaponStatus(p, id);
      const head = sort === 'class' && cls === 'all' && w.type !== lastCls ? `<div class="ws-group"><i>${CLASS_INFO[w.type].glyph}</i> ${CLASS_INFO[w.type].name.toUpperCase()}</div>` : '';
      lastCls = w.type;
      const tag = s.owned ? 'OWNED' : s.locked ? `🔒 ${s.locked.kind === 'level' ? `LV ${w.level}` : s.locked.kind === 'story' ? 'STORY' : 'ACHIEVEMENT'}` : `◉ ${fmt(w.price)}`;
      return `${head}<button class="witem ${id === sel ? 'sel' : ''} ${s.owned ? 'own' : ''} ${s.locked ? 'locked' : ''} ${w.story ? 'story' : ''}" data-id="${id}">
        ${secret(id) ? '<span class="wthumb secret">?</span>' : thumbImg(app, id)}<span class="wi-txt"><b>${secret(id) ? '???' : w.name}</b><small>${w.cls} · ${tag}</small></span>${p.weapon === id ? '<i>★</i>' : ''}</button>`;
    }).join('') : '<p class="hint">Nothing here yet.</p>';
    pumpThumbs(node);
    const w = WEAPONS[sel] || WEAPONS[p.weapon], s = weaponStatus(p, w.id);
    const eq = p.weapon === w.id;
    const bars = Object.entries(w.stats).map(([k, v]) => `<div class="stat"><span>${k}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    let action;
    if (eq) action = '<div class="tag eq">EQUIPPED</div>';
    else if (s.owned) action = '<button class="btn" data-eq>EQUIP</button>';
    else if (s.locked) action = `<div class="tag lock">${s.locked.kind === 'story' ? 'STORY REWARD' : 'LOCKED'}</div>`;
    else action = `<button class="btn buy" data-buy ${p.coins < w.price ? 'disabled' : ''}><span class="coin">◉</span> ${fmt(w.price)}</button>`;
    const req = s.owned ? (w.story ? '<div class="ws-req story">★ Story reward — you earned this one.</div>' : '') : `<div class="ws-req ${s.locked ? 'lock' : ''}${w.story ? ' story' : ''}">${s.locked ? `🔒 ${s.locked.text}` : `Unlocked · ${s.hint}`}</div>`;
    if (secret(w.id)) det.innerHTML = `<div class="wd-cls">???</div><div class="wd-name">???</div><div class="wc-desc">A reward from a story nobody has told yet. Some say it washed up from somewhere across the water…</div>${req}`;
    else det.innerHTML = `
      <div class="wd-cls"><i>${CLASS_INFO[w.type].glyph}</i> ${w.cls.toUpperCase()}${w.scope === false ? ' · NO SCOPE' : ''}</div>
      <div class="wd-name">${w.name}</div>
      <div class="wc-desc">${w.desc}</div>
      ${req}
      <div class="wd-actions">${action}${eq || w.story && !s.owned ? '' : '<button class="btn ghost small" data-try>TRY IT</button>'}</div>
      <div class="stats">${bars}</div>
      <div class="kit"><div><small>SUB</small><b>${SUBS[w.sub].name}</b><span>${SUBS[w.sub].desc}</span></div><div><small>SPECIAL</small><b>${SPECIALS[w.special].name}</b><span>${SPECIALS[w.special].desc}</span></div></div>`;
    list.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { sel = b.dataset.id; menus.sfx('ui_move'); if (!secret(sel)) onPreview(sel); render(); });
    det.querySelector('[data-eq]')?.addEventListener('click', () => { p.weapon = sel; app.save(); onEquip(sel); menus.sfx('ui_select'); render(); });
    det.querySelector('[data-try]')?.addEventListener('click', () => { onTry(sel); menus.sfx('ui_select'); menus.flash(`Trying the <b>${w.name}</b> — head to the Practice Yard!`); });
    det.querySelector('[data-buy]')?.addEventListener('click', () => {
      const s2 = weaponStatus(p, w.id);
      if (p.coins < w.price || s2.locked || s2.owned) { menus.sfx('ui_error'); return; }
      p.coins -= w.price; p.owned.push(w.id); p.weapon = w.id; app.save();
      menus.sfx('buy'); onEquip(w.id); render();
    });
  };
  node.querySelectorAll('[data-cls]').forEach((b) => b.onclick = () => { cls = b.dataset.cls; menus.sfx('ui_move'); render(); });
  node.querySelectorAll('[data-show]').forEach((b) => b.onclick = () => { show = b.dataset.show; menus.sfx('ui_move'); render(); });
  node.querySelector('[data-sort]').onchange = (e) => { sort = e.target.value; menus.sfx('ui_move'); render(); };
  onPreview(sel);
  render();
  node.querySelector('[data-back]').onclick = () => { menus.sfx('ui_back'); close(); onClose(); };
  menus.padNav(node);
  return { render };
}

// ------------------------------------------------------------------ Collection
export function openCollection(menus, { onClose, tab: tab0 = 'weapons' } = {}) {
  const app = menus.app, p = app.profile;
  let tab = tab0;
  const node = el(`<div class="overlay dim collection"><div class="panel wide coll-panel">
    <div class="lobby-head"><h2>COLLECTION</h2><div class="coll-pct"></div></div>
    <div class="coll-tiles"></div>
    <div class="tabs coll-tabs">${['weapons', 'gear', 'achievements'].map((k) => `<button class="chip" data-tab="${k}">${k.toUpperCase()}</button>`).join('')}</div>
    <div class="coll-body"></div>
    <div class="lobby-actions"><button class="btn ghost" data-back>CLOSE</button><span class="hint">Weapons come from Blastworks, gear from Scale &amp; Thread — some only unlock with achievements, and a few only by finishing a story.</span></div>
  </div></div>`);
  const close = menus.open(node);
  const body = node.querySelector('.coll-body');
  const bar = (a, b) => `<i class="cbar"><b style="width:${b ? Math.round((a / b) * 100) : 0}%"></b></i>`;
  const render = () => {
    const st = collectionStats(p);
    node.querySelector('.coll-pct').innerHTML = `<b>${st.pct.toFixed(1)}%</b> COMPLETE`;
    node.querySelector('.coll-tiles').innerHTML = [['WEAPONS', st.weapons], ['GEAR', st.gear], ['ACHIEVEMENTS', st.ach]].map(([k, [a, b]]) => `<div class="ctile"><small>${k}</small><b>${a}<span>/${b}</span></b>${bar(a, b)}</div>`).join('');
    node.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('sel', b.dataset.tab === tab));
    if (tab === 'weapons') {
      body.innerHTML = byClass(WEAPON_IDS).map(({ c, ids }) => {
        const n = ids.filter((id) => p.owned.includes(id)).length;
        return `<div class="cg"><div class="cg-head"><i>${c.glyph}</i> ${c.name.toUpperCase()} <small>${n}/${ids.length}</small></div><div class="cg-items">${ids.map((id) => {
          const w = WEAPONS[id], s = weaponStatus(p, id);
          return `<div class="citem ${s.owned ? 'own' : ''} ${w.story ? 'story' : ''}" data-item="${id}">${!s.owned && w.story === 'island' ? '<span class="wthumb secret">?</span>' : thumbImg(app, id, 'wthumb' + (s.owned ? '' : ' dim'))}<b>${s.owned || !w.story || w.story === 'underside' ? w.name : '???'}</b><small>${s.owned ? (w.story ? '★ STORY REWARD' : '✓ OWNED') : s.locked ? s.locked.text : s.hint}</small></div>`;
        }).join('')}</div></div>`;
      }).join('');
      pumpThumbs(node);
    } else if (tab === 'gear') {
      body.innerHTML = [['HEADGEAR', HATS], ['CLOTHING', CLOTHES], ['SHOES', SHOES]].map(([k, arr]) => {
        const items = arr.filter((g) => g.id !== 'none');
        const n = items.filter((g) => p.gear.includes(g.id)).length;
        return `<div class="cg"><div class="cg-head">${k} <small>${n}/${items.length}</small></div><div class="cg-items gear">${items.map((g) => {
          const s = gearStatus(p, g);
          const name = s.owned || g.story !== 'island' ? g.name : '???';
          return `<div class="citem ${s.owned ? 'own' : ''} ${g.story ? 'story' : ''}" data-item="${g.id}"><span class="gsw" style="--c:${g.c1 || '#888'};--d:${g.c2 || '#444'}"></span><b>${name}</b><small>${s.owned ? (g.story ? '★ STORY REWARD' : `✓ ${g.ability ? ABILITIES[g.ability].short : 'OWNED'}`) : s.locked ? s.locked.text : s.hint}</small></div>`;
        }).join('')}</div></div>`;
      }).join('');
    } else {
      const cats = [...new Set(ACHIEVEMENTS.map((a) => a.cat))];
      body.innerHTML = cats.map((cat) => {
        const list = ACHIEVEMENTS.filter((a) => a.cat === cat);
        const n = list.filter((a) => achDone(p, a.id)).length;
        return `<div class="cg"><div class="cg-head">${cat.toUpperCase()} <small>${n}/${list.length}</small></div><div class="ach-list">${list.map((a) => {
          const done = achDone(p, a.id), v = achProgress(p, a.id);
          const hidden = a.secret && !done;
          return `<div class="ach ${done ? 'done' : ''}" data-ach="${a.id}"><span class="ach-ico">${done ? '🏆' : hidden ? '❔' : '◇'}</span><div><b>${hidden ? '???' : a.name}</b><small>${hidden ? a.secret : a.desc}</small>${a.goal > 1 && !done && !hidden ? `<div class="ach-prog">${bar(v, a.goal)}<span>${fmt(v)} / ${fmt(a.goal)}</span></div>` : ''}</div></div>`;
        }).join('')}</div></div>`;
      }).join('');
    }
  };
  node.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; menus.sfx('ui_move'); render(); body.scrollTop = 0; });
  const done = () => { menus.sfx('ui_back'); removeEventListener('keydown', esc, true); close(); onClose?.(); };
  const esc = (e) => { if (e.code === 'Escape' && node.isConnected && !node.dataset.closed) { e.preventDefault(); e.stopPropagation(); done(); } };
  addEventListener('keydown', esc, true);
  node.querySelector('[data-back]').onclick = done;
  render();
  menus.padNav(node);
  return { render, close: done };
}

// the "achievements unlocked" row on the results screen
export function achievementsRow(list) {
  if (!list?.length) return '';
  return `<div class="rs-ach">${list.map((a) => `<div class="rs-ach-item">🏆 <b>${a.name}</b><small>${a.desc}</small></div>`).join('')}</div>`;
}
