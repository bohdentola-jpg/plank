// Trends: week bars, month calendar, rhythm, all-time totals and achievements.
import { html, useState } from '../../vendor/preact.js';
import { Segmented, openSheet } from '../ui.js';
import { Icon } from '../icons.js';
import { useStore, derive, weekDays } from '../store.js';
import { ACHIEVEMENTS } from '../catalog.js';
import { effectiveMl } from '../hydration.js';
import { haptic } from '../feedback.js';
import { fmtVol, dayKey, addDays, startOfWeek, cx } from '../util.js';

export function TrendsScreen() {
  const { data, now } = useStore((s) => s);
  const d = derive(data, now);
  const unit = data.settings.units;
  const [view, setView] = useState('week');
  const [weekOff, setWeekOff] = useState(0);
  const [monthOff, setMonthOff] = useState(0);
  const [sel, setSel] = useState(null);

  const ref = addDays(new Date(now), weekOff * 7);
  const days = weekDays(ref);
  const vals = days.map((x) => ({ date: x, key: dayKey(x), ml: d.totals.get(dayKey(x)) || 0, goal: d.goalFor(dayKey(x)), future: x > new Date(now) }));
  const past = vals.filter((v) => !v.future && v.ml > 0);
  const avg = past.length ? Math.round(past.reduce((s, v) => s + v.ml, 0) / past.length) : 0;
  const hits = vals.filter((v) => v.ml >= v.goal).length;
  const maxV = Math.max(data.goal.max, ...vals.map((v) => v.ml)) * 1.08;
  const weekLabel = weekOff === 0 ? 'This week' : weekOff === -1 ? 'Last week' : `${days[0].toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  const selV = sel != null ? vals[sel] : null;

  return html`<div class="screen trends">
    <div class="screen-inner">
      <header class="row between"><h1 class="t-hero">Trends</h1></header>
      <div class="mt-16"><${Segmented} value=${view} onChange=${setView} options=${[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} /></div>

      <div class="trends-grid mt-16">
        ${view === 'week' ? html`<section class="card chart-card">
          <div class="row between">
            <button class="icon-btn plain" aria-label="Previous week" onClick=${() => { setWeekOff(weekOff - 1); setSel(null); haptic('light'); }}><${Icon} name="chevL" size=${20} /></button>
            <div style="text-align:center"><div class="t-h3">${weekLabel}</div>
              <div class="t-sub t-num">${selV ? `${selV.date.toLocaleDateString([], { weekday: 'long' })}: ${fmtVol(selV.ml, unit)}` : `avg ${fmtVol(avg, unit)} / day`}</div></div>
            <button class="icon-btn plain" aria-label="Next week" disabled=${weekOff >= 0} style=${weekOff >= 0 ? 'opacity:.3' : ''} onClick=${() => { if (weekOff < 0) { setWeekOff(weekOff + 1); setSel(null); haptic('light'); } }}><${Icon} name="chevR" size=${20} /></button>
          </div>
          <div class="bars mt-16">
            <div class="bars-goal" style=${`bottom:${(data.goal.target / maxV) * 100}%`}><span>goal</span></div>
            ${vals.map((v, i) => {
              const h = (v.ml / maxV) * 100;
              const today = v.key === d.today;
              return html`<button class=${cx('bar-col', today && 'today', sel === i && 'sel', v.ml >= v.goal && 'hit', v.future && 'future')} onClick=${() => { setSel(sel === i ? null : i); haptic('select'); }}>
                <div class="bar-glass"><div class="bar-fill" style=${`height:${h}%;transition-delay:${i * 40}ms`} />${v.ml >= v.goal ? html`<span class="bar-star"><${Icon} name="check" size=${12} stroke=${3.4} /></span>` : null}</div>
                <div class="bar-day">${v.date.toLocaleDateString([], { weekday: 'narrow' })}</div>
              </button>`;
            })}
          </div>
        </section>` : html`<${Month} data=${data} d=${d} now=${now} unit=${unit} off=${monthOff} setOff=${setMonthOff} />`}

        <section class="tiles">
          <div class="tile card"><span class="tile-ic" style="--c:#1E6BFF"><${Icon} name="drop" size=${18} /></span><div class="tile-v display t-num">${fmtVol(avg, unit)}</div><div class="t-sub">Daily average</div></div>
          <div class="tile card"><span class="tile-ic" style="--c:#12B76A"><${Icon} name="target" size=${18} /></span><div class="tile-v display t-num">${hits}<small>/7</small></div><div class="t-sub">Goals hit</div></div>
          <div class="tile card"><span class="tile-ic" style="--c:#FF6359"><${Icon} name="flame" size=${18} /></span><div class="tile-v display t-num">${d.streak}<small> days</small></div><div class="t-sub">Current streak</div></div>
          <div class="tile card"><span class="tile-ic" style="--c:#FFB020"><${Icon} name="trophy" size=${18} /></span><div class="tile-v display t-num">${d.bestStreak}<small> days</small></div><div class="t-sub">Best streak</div></div>
        </section>

        <${Rhythm} logs=${data.logs} now=${now} />
        <${AllTime} totalMl=${d.totalMl} unit=${unit} goalDays=${d.goalDays} />
        <${Achievements} got=${data.achievements} />
      </div>
    </div>
  </div>`;
}

function Month({ data, d, now, unit, off, setOff }) {
  const base = new Date(now);
  const first = new Date(base.getFullYear(), base.getMonth() + off, 1);
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let i = 1; i <= daysIn; i++) cells.push(new Date(first.getFullYear(), first.getMonth(), i));
  const monthTotals = cells.filter(Boolean).map((x) => d.totals.get(dayKey(x)) || 0);
  const hits = cells.filter(Boolean).filter((x) => (d.totals.get(dayKey(x)) || 0) >= d.goalFor(dayKey(x))).length;
  const logged = monthTotals.filter(Boolean);
  const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0;
  return html`<section class="card chart-card">
    <div class="row between">
      <button class="icon-btn plain" aria-label="Previous month" onClick=${() => { setOff(off - 1); haptic('light'); }}><${Icon} name="chevL" size=${20} /></button>
      <div style="text-align:center"><div class="t-h3">${first.toLocaleDateString([], { month: 'long', year: 'numeric' })}</div>
        <div class="t-sub t-num">${hits} goal ${hits === 1 ? 'day' : 'days'} · avg ${fmtVol(avg, unit)}</div></div>
      <button class="icon-btn plain" aria-label="Next month" disabled=${off >= 0} style=${off >= 0 ? 'opacity:.3' : ''} onClick=${() => { if (off < 0) { setOff(off + 1); haptic('light'); } }}><${Icon} name="chevR" size=${20} /></button>
    </div>
    <div class="cal mt-16">
      ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => html`<div class="cal-h">${x}</div>`)}
      ${cells.map((x) => {
        if (!x) return html`<div />`;
        const k = dayKey(x), v = d.totals.get(k) || 0, g = d.goalFor(k);
        const f = Math.min(1, v / g);
        const fut = x > new Date(now);
        return html`<div class=${cx('cal-c', k === d.today && 'today', v >= g && 'hit', fut && 'future')} title=${fmtVol(v, unit)}>
          <svg viewBox="0 0 100 100" class="cal-drop"><defs><clipPath id=${'cc' + k}><path d="M50 6C50 6 18 42 18 64a32 32 0 0 0 64 0C82 42 50 6 50 6Z" /></clipPath></defs>
            <path d="M50 6C50 6 18 42 18 64a32 32 0 0 0 64 0C82 42 50 6 50 6Z" class="cal-shell" />
            <rect x="0" y=${96 - f * 90} width="100" height="100" class="cal-fill" clip-path=${`url(#cc${k})`} /></svg>
          <span class="cal-n">${x.getDate()}</span></div>`;
      })}
    </div>
  </section>`;
}

function Rhythm({ logs, now }) {
  const since = addDays(new Date(now), -30).getTime();
  const b = [0, 0, 0, 0];
  for (const l of logs) {
    if (l.t < since) continue;
    const h = new Date(l.t).getHours();
    b[h < 11 ? 0 : h < 15 ? 1 : h < 19 ? 2 : 3] += effectiveMl(l);
  }
  const tot = b.reduce((a, c) => a + c, 0) || 1;
  const labels = [['Morning', 'sunrise'], ['Midday', 'sun'], ['Afternoon', 'cloudsun'], ['Evening', 'moon']];
  const top = b.indexOf(Math.max(...b));
  const verdict = tot <= 1 ? 'Log a few drinks to see your rhythm.' : ['You’re a morning sipper. Elite behavior.', 'You hydrate most around lunch.', 'Afternoon is your big water moment.', 'You save it all for the evening. Dewey has notes.'][top];
  return html`<section class="card rhythm">
    <h3 class="t-h3">Your rhythm</h3>
    <p class="t-sub mt-4">${verdict}</p>
    <div class="col mt-12 gap-6">
      ${labels.map(([l, ic], i) => html`<div class="rh-row"><span class="rh-l"><${Icon} name=${ic} size=${16} /> ${l}</span>
        <div class="bar grow"><i style=${`width:${(b[i] / tot) * 100}%`} /></div><span class="rh-p t-num">${Math.round((b[i] / tot) * 100)}%</span></div>`)}
    </div>
  </section>`;
}

function AllTime({ totalMl, unit, goalDays }) {
  const L = totalMl / 1000;
  const comps = [
    { lim: 0, text: `${Math.round(totalMl / 250)} glasses of water`, icon: 'glass' },
    { lim: 10, text: `${(totalMl / 330).toFixed(0)} soda cans’ worth`, icon: 'bottle' },
    { lim: 60, text: `${(L / 150).toFixed(2)} bathtubs`, icon: 'tub' },
    { lim: 1500, text: `${(L / 1000).toFixed(2)} hot tubs`, icon: 'tub' },
  ];
  const c = [...comps].reverse().find((x) => L >= x.lim) || comps[0];
  return html`<section class="card alltime">
    <div class="t-cap">All time</div>
    <div class="at-big display t-num mt-4">${fmtVol(totalMl, unit)}</div>
    <div class="row mt-8 muted"><${Icon} name=${c.icon} size=${18} /> That’s about ${c.text}.</div>
    <div class="row mt-4 muted"><${Icon} name="target" size=${18} /> ${goalDays} ${goalDays === 1 ? 'day' : 'days'} at goal.</div>
  </section>`;
}

export function Achievements({ got }) {
  const n = ACHIEVEMENTS.filter((a) => got[a.id]).length;
  return html`<section class="card achievements">
    <div class="row between"><h3 class="t-h3">Achievements</h3><span class="t-sub t-num">${n}/${ACHIEVEMENTS.length}</span></div>
    <div class="ach-grid mt-12">
      ${ACHIEVEMENTS.map((a) => {
        const on = !!got[a.id];
        return html`<button class=${cx('ach pressable', on && 'on')} style=${`--t:${a.tint}`} onClick=${() => openSheet(() => html`<div class="ach-detail">
            <div class=${cx('ach-medal big', on && 'on')} style=${`--t:${a.tint}`}><${Icon} name=${on ? a.icon : 'lock'} size=${40} stroke=${2.2} /></div>
            <h2 class="t-title mt-16">${a.title}</h2><p class="t-body mt-8">${a.desc}</p>
            <p class="t-sub mt-12">${on ? `Unlocked ${new Date(got[a.id]).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}` : 'Locked — keep sipping.'}</p></div>`)}>
          <div class=${cx('ach-medal', on && 'on')}><${Icon} name=${on ? a.icon : 'lock'} size=${22} stroke=${2.3} /></div>
          <div class="ach-t">${a.title}</div>
        </button>`;
      })}
    </div>
  </section>`;
}
