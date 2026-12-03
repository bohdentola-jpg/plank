// Onboarding: meet Dewey → body → routine quiz → schedule → your number → how strict Dewey gets.
import { html, useState, useEffect, useMemo } from '../../vendor/preact.js';
import { Btn, Segmented, Rolling, burst, toast } from '../ui.js';
import { Icon } from '../icons.js';
import { Dewey, deweyLine } from '../dewey.js';
import { Ruler, HeightStage, Scale } from '../pickers.js';
import { QUIZ, computeNeeds } from '../hydration.js';
import { getState, setProfile, setSettings, setAnswers, setGoal, completeOnboarding, useStore } from '../store.js';
import { requestNotifications, notifSupported } from '../notify.js';
import { haptic, sound } from '../feedback.js';
import { cmToFtIn, kgToLb, lbToKg, fmtVol, clamp, cx, round50, isIOS, isStandalone } from '../util.js';

export function Onboarding() {
  const data = useStore((s) => s.data);
  const p = data.profile, set = data.settings;
  const [answers, setA] = useState(data.answers || {});
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [body, setBody] = useState({ age: p.age, sex: p.sex, heightCm: p.heightCm, weightKg: p.weightKg, wake: p.wake, sleep: p.sleep });
  const [units, setUnits] = useState({ h: set.heightUnit, w: set.weightUnit, v: set.units });

  const quiz = QUIZ.filter((q) => (!q.showIf || q.showIf(answers)) && !(q.id === 'special' && body.sex === 'male'));
  const steps = ['hello', 'basics', 'height', 'weight', ...quiz.map((q) => 'q:' + q.id), 'schedule', 'calc', 'result', 'dewey'];
  const step = steps[idx];
  const progress = idx / (steps.length - 1);

  const next = () => { setDir(1); setIdx((i) => Math.min(steps.length - 1, i + 1)); haptic('light'); };
  const back = () => { setDir(-1); setIdx((i) => Math.max(0, i - 1)); haptic('light'); };
  const saveBody = () => { setProfile(body); setSettings({ heightUnit: units.h, weightUnit: units.w, units: units.v }); };

  const needs = useMemo(() => computeNeeds(body, answers), [body, answers]);

  let content;
  if (step === 'hello') content = html`<${Hello} name=${p.name} onNext=${next} color=${p.avatar.color} />`;
  else if (step === 'basics') content = html`<${Basics} body=${body} setBody=${setBody} onNext=${next} />`;
  else if (step === 'height') content = html`<${Height} body=${body} setBody=${setBody} unit=${units.h} setUnit=${(h) => setUnits({ ...units, h })} onNext=${next} color=${p.avatar.color} />`;
  else if (step === 'weight') content = html`<${Weight} body=${body} setBody=${setBody} unit=${units.w} setUnit=${(w) => setUnits({ ...units, w, v: w === 'lb' ? 'oz' : 'ml' })} onNext=${() => { saveBody(); next(); }} color=${p.avatar.color} />`;
  else if (step.startsWith('q:')) {
    const q = quiz.find((x) => 'q:' + x.id === step);
    content = html`<${Question} key=${q.id} q=${q} value=${answers[q.id]} onPick=${(v, auto) => { const a = { ...answers, [q.id]: v }; setA(a); if (auto) setTimeout(next, 320); }} onNext=${next} />`;
  } else if (step === 'schedule') content = html`<${Schedule} body=${body} setBody=${setBody} onNext=${() => { saveBody(); setAnswers(answers); next(); }} />`;
  else if (step === 'calc') content = html`<${Calc} answers=${answers} onDone=${next} />`;
  else if (step === 'result') content = html`<${Result} needs=${needs} unit=${units.v} onNext=${(target) => { setGoal({ ...needs, target, custom: target !== needs.target }); next(); }} />`;
  else if (step === 'dewey') content = html`<${Strictness} onDone=${() => { completeOnboarding(); }} />`;

  const hideChrome = step === 'hello' || step === 'calc';
  return html`<div class="onb">
    <div class="onb-bg" aria-hidden="true" />
    <div class=${cx('onb-top', hideChrome && 'ghosted')}>
      <button class="icon-btn plain" aria-label="Back" onClick=${back} disabled=${idx === 0 || step === 'result'} style=${idx === 0 || step === 'result' ? 'visibility:hidden' : ''}><${Icon} name="chevL" size=${22} stroke=${2.6} /></button>
      <div class="onb-progress" role="progressbar" aria-valuenow=${Math.round(progress * 100)}><i style=${`width:${Math.max(4, progress * 100)}%`} /></div>
      <div style="width:40px" />
    </div>
    <div key=${step} class="onb-step" style=${`animation-name:${dir > 0 ? 'slideL' : 'slideR'}`}>${content}</div>
  </div>`;
}

/* ---------------- steps ---------------- */
function Hello({ name, onNext, color }) {
  const first = String(name).split(' ')[0];
  return html`<div class="onb-hello">
    <div class="hello-dewey"><${Dewey} mood="ecstatic" size=${150} color=${color} /></div>
    <div class="speech down hello-bubble">Hi ${first}! I’m <b>Dewey</b>. I’m going to figure out exactly how much water you need…</div>
    <div class="speech down hello-bubble second">…and then I’m going to make sure you actually drink it. 😌</div>
    <div class="onb-foot"><${Btn} block onClick=${onNext}>Let’s do this</${Btn}></div>
  </div>`;
}

function Basics({ body, setBody, onNext }) {
  return html`<div class="onb-pad">
    <h1 class="t-title">A little about you</h1>
    <p class="t-body mt-8">Age changes how well you notice thirst.</p>
    <div class="big-readout mt-24"><span class="t-num">${body.age}</span><small>years old</small></div>
    <div class="mt-12"><${Ruler} min=${13} max=${95} step=${1} major=${5} mid=${0} px=${22} value=${body.age} onChange=${(v) => setBody({ ...body, age: v })} /></div>
    <div class="t-cap mt-32" style="text-align:center">Body type</div>
    <div class="mt-12"><${Segmented} value=${body.sex} onChange=${(v) => setBody({ ...body, sex: v })} options=${[
      { value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} /></div>
    <p class="t-sub mt-8" style="text-align:center">Optional — only used for a couple of questions.</p>
    <div class="onb-foot"><${Btn} block onClick=${onNext}>Continue</${Btn}></div>
  </div>`;
}

function Height({ body, setBody, unit, setUnit, onNext, color }) {
  const { ft, inch } = cmToFtIn(body.heightCm);
  const label = unit === 'ft' ? html`${ft}<small>ft</small> ${inch}<small>in</small>` : html`${Math.round(body.heightCm)}<small>cm</small>`;
  return html`<div class="onb-pad">
    <div class="row between">
      <h1 class="t-title">How tall are you?</h1>
    </div>
    <div class="row between mt-12">
      <div class="big-readout left t-num">${label}</div>
      <${Segmented} class="unit-seg" value=${unit} onChange=${setUnit} options=${[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft/in' }]} />
    </div>
    <div class="height-row mt-12">
      <${HeightStage} cm=${body.heightCm} color=${color} />
      ${unit === 'cm'
        ? html`<${Ruler} key="cm" vertical size=${380} min=${120} max=${220} step=${1} major=${10} mid=${5} px=${10} value=${Math.round(body.heightCm)} onChange=${(v) => setBody({ ...body, heightCm: v })} />`
        : html`<${Ruler} key="in" vertical size=${380} min=${48} max=${86} step=${1} major=${12} mid=${6} px=${16} fmt=${(v) => `${v / 12}′`} value=${Math.round(body.heightCm / 2.54)} onChange=${(v) => setBody({ ...body, heightCm: Math.round(v * 2.54 * 10) / 10 })} />`}
    </div>
    <div class="onb-foot"><${Btn} block onClick=${onNext}>Continue</${Btn}></div>
  </div>`;
}

function Weight({ body, setBody, unit, setUnit, onNext, color }) {
  const label = unit === 'lb' ? `${Math.round(kgToLb(body.weightKg))} lb` : `${Math.round(body.weightKg)} kg`;
  return html`<div class="onb-pad">
    <h1 class="t-title">And your weight?</h1>
    <p class="t-body mt-8">Only used to calculate your water. Never shared, never shown.</p>
    <div class="row" style="justify-content:flex-end;margin-top:12px">
      <${Segmented} class="unit-seg" value=${unit} onChange=${setUnit} options=${[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
    </div>
    <${Scale} kg=${body.weightKg} label=${label} color=${color} />
    <div class="mt-16">
      ${unit === 'kg'
        ? html`<${Ruler} key="kg" min=${30} max=${200} step=${1} major=${10} mid=${5} px=${12} value=${Math.round(body.weightKg)} onChange=${(v) => setBody({ ...body, weightKg: v })} />`
        : html`<${Ruler} key="lb" min=${66} max=${440} step=${1} major=${10} mid=${5} px=${9} value=${Math.round(kgToLb(body.weightKg))} onChange=${(v) => setBody({ ...body, weightKg: Math.round(lbToKg(v) * 10) / 10 })} />`}
    </div>
    <div class="onb-foot"><${Btn} block onClick=${onNext}>Continue</${Btn}></div>
  </div>`;
}

function Question({ q, value, onPick, onNext }) {
  const multi = !!q.multi;
  const sel = multi ? new Set(value || []) : null;
  const toggle = (id) => {
    haptic('select'); sound('select');
    if (!multi) return onPick(id, true);
    const s = new Set(sel);
    if (id === 'balanced') { s.clear(); s.add('balanced'); }
    else { s.delete('balanced'); s.has(id) ? s.delete(id) : s.add(id); }
    onPick([...s], false);
  };
  return html`<div class="onb-pad">
    <h1 class="t-title">${q.title}</h1>
    ${q.sub ? html`<p class="t-body mt-8">${q.sub}</p>` : null}
    <div class="opts mt-24">
      ${q.options.map((o, i) => {
        const on = multi ? sel.has(o.id) : value === o.id;
        return html`<button class=${cx('opt pressable', on && 'on')} style=${`animation-delay:${60 + i * 45}ms`} onClick=${() => toggle(o.id)}>
          <span class="opt-ic"><${Icon} name=${o.icon} size=${22} /></span>
          <span class="grow"><span class="opt-label">${o.label}</span>${o.sub ? html`<span class="opt-sub">${o.sub}</span>` : null}</span>
          <span class="opt-check"><${Icon} name="check" size=${16} stroke=${3} /></span>
        </button>`;
      })}
    </div>
    ${multi ? html`<div class="onb-foot"><${Btn} block disabled=${!sel.size} onClick=${onNext}>Continue</${Btn}></div>` : null}
  </div>`;
}

function TimeCard({ icon, label, value, onChange }) {
  return html`<label class="time-card pressable">
    <span class="opt-ic"><${Icon} name=${icon} size=${22} /></span>
    <span class="grow"><span class="t-cap">${label}</span></span>
    <input type="time" value=${value} onInput=${(e) => onChange(e.currentTarget.value)} onChange=${(e) => onChange(e.currentTarget.value)} />
  </label>`;
}
function Schedule({ body, setBody, onNext }) {
  return html`<div class="onb-pad">
    <h1 class="t-title">When does your day start and end?</h1>
    <p class="t-body mt-8">Dewey paces your water across your waking hours — and won’t bug you while you sleep.</p>
    <div class="col gap-14 mt-24">
      <${TimeCard} icon="sunrise" label="I wake up around" value=${body.wake} onChange=${(v) => setBody({ ...body, wake: v || '07:00' })} />
      <${TimeCard} icon="moon" label="I go to bed around" value=${body.sleep} onChange=${(v) => setBody({ ...body, sleep: v || '23:00' })} />
    </div>
    <div class="onb-foot"><${Btn} block onClick=${onNext}>Calculate my water</${Btn}></div>
  </div>`;
}

function Calc({ onDone }) {
  const lines = ['Measuring your body', 'Factoring in workouts', 'Checking the weather', 'Reading your plate', 'Consulting Dewey'];
  const [n, setN] = useState(0);
  useEffect(() => {
    const ts = lines.map((_, i) => setTimeout(() => { setN(i + 1); haptic('select'); }, 380 + i * 360));
    const end = setTimeout(onDone, 380 + lines.length * 360 + 450);
    return () => { ts.forEach(clearTimeout); clearTimeout(end); };
  }, []);
  return html`<div class="onb-calc">
    <div class="calc-glass"><i style=${`height:${(n / lines.length) * 100}%`} /><svg viewBox="0 0 120 20" preserveAspectRatio="none" class="calc-wave" style=${`bottom:calc(${(n / lines.length) * 100}% - 10px)`}><path d="M0 10 Q15 0 30 10 T60 10 T90 10 T120 10 V20 H0Z" /></svg></div>
    <h2 class="t-title mt-32">Mixing your formula…</h2>
    <div class="calc-lines mt-16">
      ${lines.map((l, i) => html`<div class=${cx('calc-line', i < n && 'on')}><span class="calc-dot"><${Icon} name="check" size=${13} stroke=${3.4} /></span>${l}</div>`)}
    </div>
  </div>`;
}

function Result({ needs, unit, onNext }) {
  const [target, setTarget] = useState(needs.target);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // count up for drama
    const t0 = performance.now();
    let raf;
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1100);
      setShown(Math.round(needs.target * (1 - Math.pow(1 - k, 3)) / 10) * 10);
      if (k < 1) raf = requestAnimationFrame(tick);
      else { haptic('success'); sound('success'); const r = document.querySelector('.res-number')?.getBoundingClientRect(); if (r) burst(r.left + r.width / 2, r.top + r.height / 2, { count: 30 }); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const lo = Math.max(1000, needs.min - 500), hi = Math.min(6000, needs.max + 500);
  const pos = (v) => ((v - lo) / (hi - lo)) * 100;
  const display = shown < needs.target ? shown : target;
  const big = unit === 'oz' ? Math.round(display / 29.5735) : (display / 1000).toFixed(2);
  return html`<div class="onb-pad">
    <p class="t-cap" style="text-align:center">Your daily water</p>
    <div class="res-number display t-num">${big}<small>${unit === 'oz' ? 'oz' : 'L'}</small></div>
    <div class="res-range">
      <div class="res-track">
        <div class="res-band" style=${`left:${pos(needs.min)}%;right:${100 - pos(needs.max)}%`} />
        <div class="res-thumb" style=${`left:${pos(target)}%`} />
      </div>
      <div class="row between t-sub mt-8"><span><b>${fmtVol(needs.min, unit)}</b> min</span><span>max <b>${fmtVol(needs.max, unit)}</b></span></div>
    </div>
    <p class="t-body mt-16" style="text-align:center">Anywhere in the band is healthy for you. Dewey suggests aiming for <b style="color:var(--text)">${fmtVol(needs.target, unit)}</b>${needs.workoutDayExtra ? html`, plus about <b style="color:var(--text)">${fmtVol(needs.workoutDayExtra, unit)}</b> on workout days` : ''}.</p>

    <div class="card mt-24">
      <div class="t-cap">What goes into it</div>
      <div class="res-parts mt-12">
        ${needs.parts.map((x, i) => html`<div class="res-part" style=${`animation-delay:${200 + i * 70}ms`}>
          <span class="opt-ic sm"><${Icon} name=${x.icon} size=${16} /></span><span class="grow">${x.label}</span>
          <b class="t-num">${x.id === 'body' ? '' : x.ml > 0 ? '+' : '−'}${fmtVol(Math.abs(x.ml), unit)}</b></div>`)}
      </div>
    </div>

    <div class="card mt-16">
      <div class="row between"><div class="t-cap">Fine-tune your goal</div><b class="t-num accent">${fmtVol(target, unit)}</b></div>
      <input class="range mt-12" type="range" min=${lo} max=${hi} step="50" value=${target}
        style=${`--p:${pos(target)}%`}
        onInput=${(e) => { const v = +e.currentTarget.value; if (v !== target) haptic('select'); setTarget(v); }} />
      ${target < needs.min || target > needs.max ? html`<div class="chip warn mt-8"><${Icon} name="info" size=${14} /> Outside your healthy range</div>` : null}
    </div>
    <p class="t-sub mt-16" style="text-align:center;font-size:12.5px">Estimates based on body size and sports-medicine rules of thumb. Not medical advice.</p>
    <div class="onb-foot"><${Btn} block onClick=${() => onNext(target)}>Looks good</${Btn}></div>
  </div>`;
}

const LEVELS = [
  { id: 'chill', label: 'Chill', sub: 'Gentle nudges. Very supportive.', mood: 'content' },
  { id: 'persistent', label: 'Persistent', sub: 'Passive-aggressive. Gets results.', mood: 'angry' },
  { id: 'unhinged', label: 'Unhinged', sub: 'Threats. Drama. You asked for this.', mood: 'furious' },
];
function Strictness({ onDone }) {
  const data = useStore((s) => s.data);
  const [lvl, setLvl] = useState(data.settings.strictness || 'persistent');
  const [notif, setNotif] = useState(false);
  const status = { mood: LEVELS.find((l) => l.id === lvl).mood, pct: 0.3, asleep: false };
  const line = deweyLine({ status, strictness: lvl, name: data.profile.name, behindText: '400 ml', hour: 15, todayMl: 500, seed: 'onb' });
  const enable = async () => {
    const r = await requestNotifications();
    if (r === 'granted') { setNotif(true); setSettings({ notifications: true }); haptic('success'); toast('Reminders on. Dewey is thrilled.', { icon: 'bell' }); }
    else if (r === 'unsupported') toast(isIOS() && !isStandalone() ? 'Add Sip to your Home Screen first to get notifications.' : 'This browser can’t show notifications.', { icon: 'info' });
    else toast('No worries — you can turn reminders on later in Settings.', { icon: 'info' });
  };
  return html`<div class="onb-pad">
    <h1 class="t-title">How strict should Dewey be?</h1>
    <p class="t-body mt-8">This changes how he talks to you when you fall behind.</p>
    <div class="strict-preview mt-16">
      <${Dewey} mood=${status.mood} size=${78} color=${data.profile.avatar.color} />
      <div key=${lvl} class="speech">${line}</div>
    </div>
    <div class="opts mt-16">
      ${LEVELS.map((l) => html`<button class=${cx('opt pressable', lvl === l.id && 'on')} onClick=${() => { haptic('select'); sound('select'); setLvl(l.id); setSettings({ strictness: l.id }); }}>
        <span class="grow"><span class="opt-label">${l.label}</span><span class="opt-sub">${l.sub}</span></span>
        <span class="opt-check"><${Icon} name="check" size=${16} stroke=${3} /></span></button>`)}
    </div>
    ${notifSupported() ? html`<button class=${cx('notif-card pressable mt-16', notif && 'on')} onClick=${notif ? null : enable}>
      <span class="opt-ic"><${Icon} name="bell" size=${20} /></span>
      <span class="grow"><span class="opt-label">${notif ? 'Reminders are on' : 'Turn on reminders'}</span><span class="opt-sub">${notif ? 'Dewey will check in while Sip is running.' : 'Let Dewey nudge you when you fall behind.'}</span></span>
      ${notif ? html`<${Icon} name="check" size=${20} stroke=${3} class="accent" />` : html`<${Icon} name="chevR" size=${18} />`}
    </button>` : null}
    <div class="onb-foot"><${Btn} block onClick=${() => { haptic('success'); sound('success'); onDone(); }}>Start sipping</${Btn}></div>
  </div>`;
}
