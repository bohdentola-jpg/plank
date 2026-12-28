// The screens that live in the boat shed: home, the Zero to Hero ladder, the workshop, and the story cards between them.
import { CARS, CLASSES, PARTS, partCost, tune } from './config.js';
import { CHAPTERS, RIVALS, NEED, END, allowed, podiums, calledOut, isOpen, complete, climb, nextUp } from './career.js';
export function makeHome(X, H) {
  const { $, esc, num, ic, fl, stars, badge, cr, dist, focus, ask, thumb, rate, hub, toast, replay, purse, TYPE, surface, poster, bars, blip, unitTime } = H, { save, G, spec } = X;
  const hero = () => save.mode === 'hero', best = (ids) => ids.sort((a, b) => rate(spec(b)).pr - rate(spec(a)).pr)[0];
  /** a driver's helmet in their colours */
  const helmet = ([a, b], c = '') => `<svg class="helm ${c}" viewBox="0 0 64 60" aria-hidden="true"><path fill="${a}" d="M6 36C4 16 17 4 34 4c17 0 27 12 27 27 0 5-1 9-3 13l-5 9c-1 2-3 3-5 3H20c-3 0-5-2-6-4z"/><path fill="${b}" d="M24 5c4-1 8-1 12-1l7 14H30zM8 42l24 3-3 11h-9c-3 0-5-2-6-4z"/><path fill="#06242b" d="M32 19c10-2 20-1 28 3 1 3 1 6 1 9l-1 6-25 1c-6-4-8-14-3-19z"/><path fill="#ffffff" opacity=".28" d="M36 21c7-1 14 0 20 2l-13 13h-6c-4-4-5-11-1-15z"/></svg>`;
  const steps = (h) => `<span class="climb">${CHAPTERS.map((c, i) => `<i class="${h?.beat.includes(c.rival) ? 'on' : h && i === h.ch ? 'at' : ''}" style="--h:${28 + i * 14.4}%"></i>`).join('')}</span>`;

  // ---------------------------------------------------------------- story cards
  let queue = []; function tell(card) { queue.push(card); if ($('ask').hidden) turn(); }
  function turn() {
    const c = queue.shift(); if (!c) return; let i = 0; const A = $('ask'), draw = () => { const last = i === c.lines.length - 1; ask({ raw: `<div class="tale" role="dialog" aria-modal="true" aria-label="${esc(c.head)}">${c.hat ? `<div class="who">${helmet(c.hat)}</div>` : ''}<div class="words"><h2>${esc(c.head)}</h2>${c.sub ? `<p class="sub">${esc(c.sub)}</p>` : ''}<p class="say">${esc(c.lines[i])}</p><div class="acts"><button class="btn go">${last ? esc(c.yes || 'Continue') : 'Next'}</button></div></div></div>` }); A.querySelector('.go').onclick = () => { if (last) { ask(null); c.then?.(); turn(); } else { i++; draw(); } }; }; draw();
  }
  /** story beats that have come due and have not been told yet */
  function beats() {
    const h = save.hero; if (!hero() || !h) return; const once = (k, f) => { if (h.told.includes(k)) return; h.told.push(k); f(); X.store(); };
    CHAPTERS.forEach((c, i) => {
      const r = RIVALS[c.rival], won = h.beat.includes(c.rival); if (won) once('b' + i, () => { tell({ head: r.name, sub: 'Beaten', hat: r.hat, lines: [c.beaten], yes: 'Take the keys', then: () => H.yours(CARS[r.car]) }); });
      if (h.ch === i && !won) once('i' + i, () => tell({ head: c.name, sub: `Chapter ${i + 1} of ${CHAPTERS.length}, class ${c.cls}`, lines: c.intro, yes: 'Let’s go' }));
      if (h.ch === i && !won && calledOut(h, c)) once('c' + i, () => tell({ head: r.name, sub: `Calls you out, in a ${CARS[r.car].name}`, hat: r.hat, lines: [c.taunt], yes: 'Accept', then: () => hub('career', c.duel) }));
    }); if (complete(h)) once('end', () => tell({ head: 'Zero to Hero', sub: 'The fastest name on the island', lines: END, yes: 'Take it all in', then: () => { G.party = 8; } }));
  }

  // ---------------------------------------------------------------- moving between the two garages
  async function swap(to) { if (save.mode === to || G.busy) return; G.busy = true; await H.cover({ name: to === 'hero' ? 'Zero to Hero' : 'Free play', icon: to === 'hero' ? 'fame' : 'car' }, to === 'hero' ? 'One shed, one car, no name' : 'Your other garage'); X.profile(to); await X.ensure(save.car); X.spawnCar(save.car); X.tier(); X.guests(); G.busy = false; hub(to === 'hero' ? 'career' : 'home'); H.shoot(save.car); H.reveal(); }

  // ---------------------------------------------------------------- home
  function homeTab() {
    const T = $('home'), c = spec(save.car), r = rate(c), own = Object.keys(save.own).length, t = H.totals(), h = hero() ? save.hero : save.slots.hero?.hero, C = h && CHAPTERS[h.ch], up = save.up[save.car] || {}, parts = Object.values(up).reduce((a, b) => a + b, 0), n = hero() && nextUp(h);
    T.innerHTML = `<div class="mine"><p>${hero() ? 'Zero to Hero' : 'Free play'}</p><h2>${esc(c.name)}</h2><div>${badge(c.cls, r.pr)}<span>${c.year} ${esc(c.make)}, ${Math.round(c.kw * 1.341)} hp</span></div></div>
    <div class="htiles">
      <button class="tile h-hero ${hero() ? 'go' : ''}" data-a="hero">${steps(h)}<span class="hx"><b>Zero to Hero</b><span>${!h ? 'Start with nothing. Beat everyone.' : complete(h) ? 'Finished. The island is yours.' : `Chapter ${h.ch + 1} of ${CHAPTERS.length}: ${esc(C.name)}`}</span>${n ? `<em>${ic('play')}Next: ${esc(n.name)}</em>` : ''}</span></button>
      <button class="tile h-free ${hero() ? '' : 'go'}" data-a="drive"><span class="gust"><i></i><i></i><i></i></span><span class="hx"><b>Free drive</b><span>Take it out on the island</span></span></button>
      <button class="tile h-cars" data-a="garage"><span class="shot">${thumb(save.car)}</span><span class="hx"><b>Cars</b><span>${own} of ${Object.keys(CARS).length} in your garage</span></span></button>
      <button class="tile h-tune" data-a="tune"><span class="pips">${Object.keys(PARTS).map((k) => `<i>${[1, 2, 3].map((q) => `<u class="${(up[k] || 0) >= q ? 'on' : ''}"></u>`).join('')}</i>`).join('')}</span><span class="hx"><b>Workshop</b><span>${parts ? `${parts} of 12 upgrades fitted` : 'Still factory fresh'}</span></span></button>
      <button class="tile h-ev" data-a="events"><span class="big">${ic('star', 'on')}${t.stars}<small>of ${t.max}</small></span><span class="hx"><b>Island events</b><span>${t.n} to win, any car</span></span></button>
      ${h ? `<button class="tile h-swap" data-a="swap">${ic(hero() ? 'car' : 'fame')}<span class="hx"><b>${hero() ? 'Free play' : 'Your career'}</b><span>${hero() ? 'Separate cars and credits' : `${num(save.slots.hero.cr)} credits, ${Object.keys(save.slots.hero.own).length} cars`}</span></span></button>` : ''}
    </div>`;
    const go = { hero: () => (hero() ? hub('career') : swap('hero')), drive: () => X.resume(), garage: () => hub('garage'), tune: () => hub('tune'), events: () => hub('events'), swap: () => swap(hero() ? 'free' : 'hero') };
    T.querySelectorAll('[data-a]').forEach((b) => { b.onclick = go[b.dataset.a]; }); focus(T.querySelector('.tile.go'), true); beats();
  }

  // ---------------------------------------------------------------- the ladder
  let ch = 0, ev = null; function careerTab(sel) {
    const T = $('career'); if (!hero()) { const h = save.slots.hero?.hero; T.innerHTML = `<div class="shut start">${steps(h)}<h2>Zero to Hero</h2><p>Arrive with a 1997 Pip and ${cr(1500)}. Podium in ${NEED} of 5 races to call out each chapter’s rival, beat them one on one, and drive home in their car. Six rivals, class D to class X.</p><p>It has its own garage and credits, so your free play cars stay as they are.</p><div class="acts"><button class="btn go">${ic('play')}${h ? 'Continue your career' : 'Get on the ferry'}</button></div></div>`; T.querySelector('.go').onclick = () => swap('hero'); focus(T.querySelector('.go'), true); return; }
    const h = save.hero; ev = sel || nextUp(h); ch = ev.ch; draw(); beats();
  }
  function draw(keep) {
    const T = $('career'), h = save.hero, C = CHAPTERS[ch], R = RIVALS[C.rival], won = h.beat.includes(C.rival), pod = podiums(h, C), open = ch <= h.ch;
    T.innerHTML = `<div class="evl lad"><div class="rungs">${CHAPTERS.map((c, i) => `<button data-f="ch${i}" data-c="${i}" aria-pressed="${i === ch}" class="${h.beat.includes(c.rival) ? 'done' : i > h.ch ? 'far' : ''}" style="--h:${1.9 + i * .52}rem" aria-label="Chapter ${i + 1}, ${c.name}${i > h.ch ? ', locked' : ''}"><i></i><b>${c.cls}</b></button>`).join('')}</div>
      <div class="chead2"><h2>${esc(C.name)}</h2><p>${won ? `You beat ${esc(R.name)}` : open ? calledOut(h, C) ? `${esc(R.name)} is waiting for you` : `${pod} of ${NEED} podiums to call out ${esc(R.name)}` : `Beat ${esc(RIVALS[CHAPTERS[ch - 1].rival].name)} to get here`}</p></div>
      <div class="evr scroll">${[...C.events, C.duel].map((e) => { const ok = isOpen(h, e); return `<button class="row${e.duel ? ' duel' : ''}${ok ? '' : ' shutrow'}" data-f="${e.id}" data-id="${e.id}">${e.duel ? helmet(R.hat) : fl(e.type)}<span><b>${esc(e.name)}</b><span>${e.duel ? `${e.all ? 'Everyone you have beaten, and' : 'One on one with'} ${esc(R.name)}` : `${TYPE[e.type]}, ${dist(len(e))}`}</span></span>${ok ? e.duel ? won ? ic('star', 'on') : '' : stars(h.ev[e.id] || 0) : ic('lock')}</button>`; }).join('')}</div></div><div class="evd scroll"></div>`;
    T.querySelectorAll('.rungs button').forEach((b) => { b.onclick = () => { ch = +b.dataset.c; const c = CHAPTERS[ch]; ev = ch === h.ch ? nextUp(h) : c.events[0]; draw(); focus(T.querySelector(`[data-f="ch${ch}"]`), true); }; });
    T.querySelectorAll('.row').forEach((b) => { const e = [...C.events, C.duel].find((q) => q.id === b.dataset.id); b.onfocus = () => detail(e); b.onclick = () => { detail(e); const g = T.querySelector('.evd .btn:not(:disabled)'); if (g) focus(g, true); }; });
    detail(ev); if (!keep) { const b = T.querySelector(`[data-id="${ev.id}"]`); focus(b, true); b.scrollIntoView({ block: 'nearest' }); }
  }
  const len = (e) => (e.route ||= X.nav.slice(e.road, e.from, e.to)).len;
  function detail(e) {
    ev = e; const T = $('career'), D = T.querySelector('.evd'), h = save.hero, C = CHAPTERS[e.ch], R = RIVALS[C.rival], ok = isOpen(h, e), won = h.beat.includes(C.rival); len(e); T.querySelectorAll('.row').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === e.id));
    const mine = allowed(save.car, e.ch), alt = !mine && best(Object.keys(save.own).filter((k) => allowed(k, e.ch))), low = mine && CLASSES.indexOf(CARS[save.car].cls) < e.ch;
    D.innerHTML = `${e.duel ? `<div class="poster rival" style="--c:${R.hat[1]}">${helmet(R.hat)}<span class="shot">${thumb(R.car, C.rival)}</span><div><span><b>${esc(R.name)}</b><span>${esc(CARS[R.car].make)} ${esc(CARS[R.car].name)}</span></span></div></div>` : `<div class="poster" style="--c:${H.FLAG[e.type].c}"><canvas></canvas><div>${fl(e.type)}<span><b>${esc(e.name)}</b><span>${TYPE[e.type]}</span></span></div></div>`}
      <div class="body"><h2 class="enm">${esc(e.name)}</h2>${e.duel ? `<p class="note">${esc(R.who)}</p>` : ''}<dl><div><dt>Class</dt><dd>${C.cls}${e.ch ? ' or lower' : ''}</dd></div><div><dt>Length</dt><dd>${dist(e.route.len)}, ${surface(e).toLowerCase()}</dd></div><div><dt>When</dt><dd>${unitTime(e.time)}${e.weather === 'rain' ? ', rain' : ''}</dd></div>${e.duel ? `<div><dt>Win</dt><dd>${won ? cr(e.pay) : cr(e.pay + C.prize)}</dd></div>${won ? '' : `<div><dt>And</dt><dd>${/^[aeiou]/i.test(CARS[R.car].name) ? 'an' : 'a'} ${esc(CARS[R.car].name)}</dd></div>`}` : `<div><dt>First place pays</dt><dd>${cr(e.pay)}</dd></div>`}${H.best(e) ? `<div><dt>Best time</dt><dd>${H.best(e)}</dd></div>` : ''}</dl>
      ${!ok ? `<p class="note lockd">${ic('lock')}${e.ch > h.ch ? `Beat ${esc(RIVALS[CHAPTERS[e.ch - 1].rival].name)} first.` : `Finish on the podium in ${NEED - podiums(h, C)} more to call ${esc(R.name)} out.`}</p>` : `${low ? `<p class="note">Your ${esc(CARS[save.car].name)} is a class ${CARS[save.car].cls} car. It is allowed, but the others will be quicker.</p>` : ''}${mine ? '' : `<p class="note">Your ${esc(CARS[save.car].name)} is too fast for this one.</p>`}<div class="acts"><button class="btn go" data-a="${mine ? 'start' : 'swap'}">${ic(mine ? 'play' : 'car')}${mine ? e.duel ? 'Line up' : 'Start race' : `Take the ${esc(CARS[alt].name)}`}</button></div>`}</div>`;
    const cv = D.querySelector('canvas'); if (cv) poster(cv, e); const b = D.querySelector('[data-a]'); if (b) b.onclick = async () => { if (b.dataset.a === 'swap') { save.car = alt; X.store(); await X.ensure(alt); X.spawnCar(alt); X.guests(); draw(true); focus($('career').querySelector('.evd .go'), true); } else X.startRace(e); };
  }

  // ---------------------------------------------------------------- workshop
  let look = null; function tuneTab(keep) {
    const T = $('tune'), id = save.car, c = spec(id), up = save.up[id] || {}, k0 = look && (up[look] || 0) < 3 ? look : null, plan = k0 ? tune(id, { ...up, [k0]: (up[k0] || 0) + 1 }) : c; plan.id ??= id; const r = rate(plan);
    T.innerHTML = `<div class="ginfo scroll"><div class="gname">${badge(c.cls, r.pr)}<h2>${esc(c.name)}</h2><p>${c.year} ${esc(c.make)}</p></div><div class="bars">${bars(plan, c, plan !== c)}</div>${plan !== c ? `<p class="note vs"><s></s>With ${PARTS[k0].name.toLowerCase()} stage ${(up[k0] || 0) + 1} fitted</p>` : ''}</div>
      <div class="bench"><h2>Workshop</h2>${Object.entries(PARTS).map(([k, p]) => { const n = up[k] || 0, cost = n < 3 && partCost(id, k, n + 1), short = cost - save.cr, notes = !c.cyl && p.ev || p.note; return `<button class="part" data-f="t${k}" data-k="${k}" ${n > 2 ? 'data-full="1"' : ''}><span class="pips"><i>${[1, 2, 3].map((q) => `<u class="${n >= q ? 'on' : n + 1 === q && k === k0 ? 'nx' : ''}"></u>`).join('')}</i></span><span><b>${p.name}</b><span>${n < 3 ? notes[n] : 'Nothing left to do here'}</span></span>${n < 3 ? `<span class="pc ${short > 0 ? 'no' : ''}">${cr(cost)}</span>` : `<span class="pc">${ic('star', 'on')}</span>`}</button>`; }).join('')}<p class="note">Upgrades never change the car’s class. They do change who is in your mirrors.</p></div>`;
    T.querySelectorAll('.part').forEach((b) => { const k = b.dataset.k; b.onfocus = () => { if (look !== k) { look = k; tuneTab(k); } }; b.onclick = () => { if (look !== k) { look = k; tuneTab(k); return; } const n = up[k] || 0; if (n > 2) return; const cost = partCost(id, k, n + 1); if (cost > save.cr) { toast(`${num(cost - save.cr)} credits short`, 'lock'); return; } save.cr -= cost; (save.up[id] ||= {})[k] = n + 1; X.refit(); X.store(); purse(); X.audio.burst(2400, .09, .25, 'bandpass'); X.audio.tone([62, 69, 74], 'square', .06, .05); tuneTab(k); replay(T.querySelector('.bars'), 'grow'); }; });
    focus(T.querySelector(`[data-f="t${keep || look || 'eng'}"]`), true);
  }
  /** what the results screen says about the climb */
  function outcome(q) { const h = q.hero; if (!h) return null; const R = RIVALS[h.chapter.rival]; return h.won ? { t: `You beat ${R.name}. The ${CARS[R.car].name} is yours.`, hat: R.hat, good: 1 } : h.lost ? { t: `${q.e.all ? 'Not first yet.' : `${R.name} keeps the keys.`} Tune up and try again.`, hat: R.hat } : h.called ? { t: `${R.name} wants a word with you.`, hat: R.hat, good: 1 } : h.chapter && !save.hero.beat.includes(h.chapter.rival) ? { t: `${podiums(save.hero, h.chapter)} of ${NEED} podiums in ${h.chapter.name}` } : null; }
  return { home: homeTab, career: careerTab, tune: tuneTab, outcome, next: () => nextUp(save.hero), beats };
}
