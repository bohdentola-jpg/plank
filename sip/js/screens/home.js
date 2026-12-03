// Today: the bottle, Dewey's running commentary, one-tap logging, and today's sips.
import { html, useState, useEffect, useRef, useMemo } from '../../vendor/preact.js';
import { Btn, IconBtn, Rolling, Avatar, openSheet, toast, burst, Segmented } from '../ui.js';
import { Icon, Vessel } from '../icons.js';
import { Dewey, deweyLine } from '../dewey.js';
import { Ruler } from '../pickers.js';
import { useStore, derive, addDrink, removeDrink, restoreDrink, editDrink, setSettings, setUI, markSeen, getState } from '../store.js';
import { hydrationStatus, DRINKS, effectiveMl } from '../hydration.js';
import { CAPS, LIQUIDS } from '../catalog.js';
import { haptic, sound } from '../feedback.js';
import { resolveDark } from '../theme.js';
import { fmtVol, volParts, fmtTime, partOfDay, cx, ML_PER_OZ, isStandalone, isIOS, clamp } from '../util.js';

/* ---------------- the 3D bottle (with graceful fallback) ---------------- */
const bottleLabels = (goal, unit) => [0.25, 0.5, 0.75, 1].map((f) => unit === 'oz' ? `${Math.round((goal * f) / ML_PER_OZ)} oz` : `${((goal * f) / 1000).toFixed(1)} L`);

function BottleView({ ml, goal, splashKey, dark, cap, liquid, api, unit }) {
  const host = useRef();
  const inst = useRef(null);
  const level = goal ? ml / goal : 0;
  useEffect(() => {
    let dead = false;
    import('../bottle3d.js').then(({ createBottle }) => {
      if (dead || !host.current) return;
      inst.current = createBottle(host.current, { level: Math.min(1, level), capColor: cap.color, liquidColor: liquid.c1, liquidColor2: liquid.c2, dark, labels: bottleLabels(goal, unit) });
      api.current = inst.current;
    }).catch((e) => {
      console.warn('[sip] 3D bottle unavailable, using fallback', e);
      if (!dead) host.current?.classList.add('bottle-fallback-on');
    });
    return () => { dead = true; inst.current?.dispose?.(); inst.current = null; api.current = null; };
  }, []);
  useEffect(() => { inst.current?.setLevel(Math.min(1, level)); }, [level]);
  useEffect(() => { if (splashKey) inst.current?.splash(1); }, [splashKey]);
  useEffect(() => { inst.current?.setDark?.(dark); }, [dark]);
  useEffect(() => { inst.current?.setStyle?.({ capColor: cap.color, liquidColor: liquid.c1, liquidColor2: liquid.c2, labels: bottleLabels(goal, unit) }); }, [cap.color, liquid.c1, liquid.c2, goal, unit]);
  return html`<div class="bottle-host" ref=${host}>
    <div class="bottle-fallback" style=${`--lvl:${Math.min(1, level) * 100}%;--c1:${liquid.c1};--c2:${liquid.c2};--cap:${cap.color}`}><div class="bf-cap" /><div class="bf-body"><i /></div></div>
  </div>`;
}

/* ---------------- flying droplet ---------------- */
function flyDrop(from, to, color) {
  return new Promise((res) => {
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return res();
    const d = document.createElement('div');
    d.className = 'fly-drop';
    d.style.setProperty('--c', color);
    document.body.appendChild(d);
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
    const x1 = to.left + to.width / 2, y1 = to.top + to.height * 0.32;
    const mx = (x0 + x1) / 2 + (x1 > x0 ? -40 : 40), my = Math.min(y0, y1) - 90;
    const a = d.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(.5)`, opacity: 0.2 },
      { transform: `translate(${mx}px, ${my}px) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${x1}px, ${y1}px) scale(.7, 1.2)`, opacity: 1 },
    ], { duration: 520, easing: 'cubic-bezier(.3,.6,.45,1)' });
    a.onfinish = () => { d.remove(); res(); };
    setTimeout(() => { d.remove(); res(); }, 900);
  });
}

/* ---------------- screen ---------------- */
export function HomeScreen() {
  const { data, now } = useStore((s) => s);
  const d = derive(data, now);
  const { profile, settings, goal } = data;
  const unit = settings.units;
  const status = hydrationStatus({ intake: d.todayMl, goal, profile, lastDrinkAt: d.lastDrinkAt, now: new Date(now) });
  const dark = resolveDark(settings);
  const cap = CAPS.find((c) => c.id === settings.bottle.cap) || CAPS[0];
  const liquid = LIQUIDS.find((c) => c.id === settings.bottle.liquid) || LIQUIDS[0];

  const [shownMl, setShownMl] = useState(d.todayMl);
  const [splashKey, setSplashKey] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [squish, setSquish] = useState(0);
  const flying = useRef(0);
  const bottleBox = useRef();
  const bottleApi = useRef(null);
  useEffect(() => { if (!flying.current) setShownMl(d.todayMl); }, [d.todayMl]);

  const line = deweyLine({ status, strictness: settings.strictness, name: profile.name, behindText: fmtVol(status.behind, unit), leftText: fmtVol(Math.max(0, goal.target - d.todayMl), unit), streak: d.streak, todayMl: d.todayMl, hour: new Date(now).getHours(), nonce, seed: data.createdAt + d.today });

  const log = async (ml, type = 'water', fromEl, t) => {
    const res = addDrink(ml, type, t);
    haptic(ml >= 500 ? 'medium' : 'light');
    sound(ml >= 700 ? 'big' : ml >= 300 ? 'pour' : 'sip');
    flying.current++;
    await flyDrop(fromEl?.getBoundingClientRect(), bottleBox.current?.getBoundingClientRect(), DRINKS[type]?.color || liquid.c1);
    flying.current--;
    const after = derive(getState().data, Date.now());
    setShownMl(after.todayMl);
    setSplashKey((k) => k + 1);
    setSquish((k) => k + 1);
    if (res.goalJustHit) {
      setTimeout(() => {
        haptic('success'); sound('success');
        const r = bottleBox.current?.getBoundingClientRect();
        if (r) { burst(r.left + r.width / 2, r.top + r.height * 0.3, { count: 44 }); }
        toast(`Goal reached! ${d.streak + 1 > 1 ? `${d.streak + 1}-day streak 🔥` : 'Streak started 🔥'}`, { icon: 'trophy', tone: '#FFB020', duration: 4200 });
      }, 250);
    } else {
      toast(`+${fmtVol(ml, unit)} ${DRINKS[type]?.label.toLowerCase() || 'water'} · ${fmtVol(after.todayMl, unit)} today`, { group: 'drink', icon: 'drop', tone: 'var(--accent-2)', action: { label: 'Undo', fn: () => { removeDrink(res.log.id); sound('undo'); haptic('light'); } }, duration: 3600 });
    }
    for (const a of res.unlocked) {
      setTimeout(() => { sound('unlock'); toast(`Achievement unlocked: ${a.title}`, { icon: 'medal', tone: a.tint, duration: 4000 }); }, res.goalJustHit ? 1600 : 900);
    }
  };

  // One intervention per few hours when you're seriously behind.
  useEffect(() => {
    const seen = data.seen.intervention || 0;
    if ((status.mood === 'furious' || status.mood === 'angry') && Date.now() - seen > 3 * 3600e3 && d.todayMl < goal.target) {
      const t = setTimeout(() => { markSeen('intervention'); openIntervention(); }, 2600);
      return () => clearTimeout(t);
    }
  }, []);
  const openIntervention = () => {
    haptic('warning');
    openSheet(({ close }) => {
      const st = hydrationStatus({ intake: derive(getState().data).todayMl, goal, profile, lastDrinkAt: d.lastDrinkAt });
      return html`<div class="intervention">
        <div class="iv-dewey"><${Dewey} mood="furious" size=${130} color=${profile.avatar.color} /></div>
        <h2 class="t-title" style="text-align:center">We need to talk.</h2>
        <p class="t-body mt-8" style="text-align:center">You’re <b style="color:var(--bad)">${fmtVol(st.behind, unit)}</b> behind where you should be. ${settings.strictness === 'unhinged' ? 'I have been staring at this empty bottle for HOURS.' : settings.strictness === 'chill' ? 'No stress — one big glass gets you most of the way back.' : 'Dewey is not angry. Dewey is disappointed.'}</p>
        <div class="col mt-24">
          <${Btn} block onClick=${(e) => { close(); setTimeout(() => log(settings.presets[2] || 500, 'water', document.querySelector('.qa-btn:nth-child(3)')), 320); }}>Fine. I’ll drink ${fmtVol(settings.presets[2] || 500, unit)}</${Btn}>
          <${Btn} kind="ghost" block onClick=${close}>${settings.strictness === 'unhinged' ? 'I choose violence (later)' : 'Remind me later'}</${Btn}>
        </div>
      </div>`;
    });
  };

  const tapDewey = () => { setNonce((n) => n + 1); setSquish((k) => k + 1); haptic('light'); sound('tap'); };

  const { num, unit: u } = volParts(shownMl, unit);
  const pct = Math.round((shownMl / goal.target) * 100);
  const maxScale = Math.max(goal.max, shownMl) * 1.02;
  const p = (v) => clamp((v / maxScale) * 100, 0, 100);
  const pace = d.todayDone ? { cls: 'good', icon: 'trophy', text: 'Goal smashed' }
    : status.asleep ? { cls: '', icon: 'moon', text: 'Dewey is off duty' }
    : status.behind <= 0 ? { cls: 'good', icon: 'check', text: status.ahead > 100 ? `${fmtVol(status.ahead, unit)} ahead of pace` : 'Right on pace' }
    : status.behind < goal.target * 0.1 ? { cls: 'warn', icon: 'clock', text: `${fmtVol(status.behind, unit)} behind pace` }
    : { cls: 'bad', icon: 'flame', text: `${fmtVol(status.behind, unit)} behind pace` };

  const part = partOfDay(new Date(now));
  const greet = { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Up late' }[part];
  const first = String(profile.name).split(' ')[0];
  const date = new Date(now).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  const presets = settings.presets;
  const kinds = ['sip', 'glass', 'bottle'];

  return html`<div class="screen home" data-part=${part}>
    <div class="home-sky" aria-hidden="true" />
    <div class="screen-inner">
      <header class="home-head">
        <div class="grow">
          <div class="t-cap">${date}</div>
          <h1 class="t-title mt-4">${greet}, ${first}</h1>
        </div>
        <button class="pill pressable streak-pill" onClick=${() => setUI({ tab: 'trends' })} aria-label=${`${d.streak} day streak`}>
          <span class=${cx('streak-ic', d.streak > 0 && 'lit', d.streakAtRisk && 'risk')}><${Icon} name="flame" size=${17} stroke=${2.4} /></span>
          <span class="t-num">${d.streak}</span>
        </button>
        <button class="pressable" onClick=${() => setUI({ tab: 'you' })} aria-label="Profile"><${Avatar} color=${profile.avatar.color} acc=${profile.avatar.acc} size=${40} /></button>
      </header>

      <div class="home-grid">
        <section class="bottle-card">
          <div class="bottle-stage" ref=${bottleBox}>
            <${BottleView} ml=${shownMl} goal=${goal.target} unit=${unit} splashKey=${splashKey} dark=${dark} cap=${cap} liquid=${liquid} api=${bottleApi} />
            <div class="bottle-readout">
              <div class="br-num display"><${Rolling} value=${num.toLocaleString()} /><span class="br-unit">${u}</span></div>
              <div class="br-sub">of ${fmtVol(goal.target, unit)} · <b class="t-num">${pct}%</b></div>
              <span class=${'chip br-pace ' + pace.cls}><${Icon} name=${pace.icon} size=${13} stroke=${2.6} /> ${pace.text}</span>
            </div>
          </div>
          <div class="range-meter" aria-label="Today versus your healthy range">
            <div class="rm-track">
              <div class="rm-band" style=${`left:${p(goal.min)}%;right:${100 - p(goal.max)}%`} />
              <div class="rm-fill" style=${`width:${p(shownMl)}%`} />
              <div class="rm-goal" style=${`left:${p(goal.target)}%`} />
              ${!status.asleep && !d.todayDone ? html`<div class="rm-pace" style=${`left:${p(status.expected)}%`} title="Where you should be by now" />` : null}
            </div>
            <div class="rm-labels t-num"><span style=${`left:${p(goal.min)}%`}>min ${fmtVol(goal.min, unit, { short: true })}</span><span style=${`left:${p(goal.max)}%`}>max ${fmtVol(goal.max, unit, { short: true })}</span></div>
          </div>
        </section>

        <section class="home-side">
          <div class="dewey-row">
            <button key=${'s' + squish} class=${cx('dewey-btn', squish && 'squish-wrap')} onClick=${tapDewey} aria-label="Tap Dewey">
              <${Dewey} mood=${status.mood} size=${66} color=${profile.avatar.color} acc=${profile.avatar.acc} />
            </button>
            <div key=${line} class="speech grow">${line}</div>
          </div>

          <div class="quick-add">
            ${presets.map((ml, i) => html`<${QuickBtn} key=${i} kind=${kinds[i]} ml=${ml} unit=${unit} onAdd=${(el) => log(ml, 'water', el)} onEdit=${() => editPreset(i)} />`)}
            <button class="qa-btn qa-custom pressable" onClick=${(e) => openCustom(e.currentTarget)}>
              <span class="qa-plus"><${Icon} name="plus" size=${26} stroke=${2.8} /></span>
              <span class="qa-label">Custom</span>
            </button>
          </div>
          <p class="qa-hint">Tip: long-press a cup to change its size.</p>

          ${!isStandalone() && !data.seen.installHint ? html`<${InstallHint} />` : null}

          <div class="log-card card">
            <div class="row between"><h3 class="t-h3">Today</h3><span class="t-sub t-num">${d.todayLogs.length} ${d.todayLogs.length === 1 ? 'drink' : 'drinks'}</span></div>
            ${d.todayLogs.length === 0 ? html`<div class="log-empty"><${Icon} name="drop" size=${28} /><div>Nothing yet. The bottle is waiting.</div></div>` :
              html`<div class="log-list">${[...d.todayLogs].reverse().map((l) => html`<button key=${l.id} class="log-row pressable" onClick=${() => openEdit(l)}>
                <span class="log-ic" style=${`--c:${DRINKS[l.type]?.color || '#3FB8FF'}`}><${Icon} name=${DRINKS[l.type]?.icon || 'water'} size=${18} /></span>
                <span class="grow"><b class="t-num">${fmtVol(l.ml, unit)}</b> <span class="muted">${DRINKS[l.type]?.label || 'Water'}</span>
                  ${DRINKS[l.type]?.factor !== 1 ? html`<span class="log-eff t-num">counts as ${fmtVol(effectiveMl(l), unit)}</span>` : null}</span>
                <span class="t-sub t-num">${fmtTime(l.t)}</span>
              </button>`)}</div>`}
          </div>
        </section>
      </div>
    </div>
  </div>`;

  function editPreset(i) {
    haptic('medium');
    openSheet(({ close }) => html`<${PresetSheet} i=${i} kind=${kinds[i]} close=${close} />`, { title: 'Change cup size' });
  }
  function openCustom(fromEl) {
    openSheet(({ close }) => html`<${CustomSheet} close=${close} unit=${unit} onAdd=${(ml, type, t) => { close(); setTimeout(() => log(ml, type, fromEl, t), 280); }} />`, { title: 'Add a drink' });
  }
  function openEdit(l) {
    openSheet(({ close }) => html`<${EditSheet} log=${l} unit=${unit} close=${close} />`, { title: 'Edit drink' });
  }
}

function QuickBtn({ kind, ml, unit, onAdd, onEdit }) {
  const ref = useRef();
  const t = useRef(null);
  const long = useRef(false);
  const down = () => { long.current = false; t.current = setTimeout(() => { long.current = true; onEdit(); }, 520); };
  const up = () => clearTimeout(t.current);
  const fill = { sip: 0.45, glass: 0.62, bottle: 0.7 }[kind];
  return html`<button ref=${ref} class="qa-btn pressable" onPointerDown=${down} onPointerUp=${up} onPointerLeave=${up} onPointerCancel=${up} onContextMenu=${(e) => e.preventDefault()}
      onClick=${() => { if (!long.current) onAdd(ref.current); }}>
    <span class="qa-vessel"><${Vessel} kind=${kind} size=${46} fill=${fill} /></span>
    <span class="qa-amt t-num">${fmtVol(ml, unit)}</span>
    <span class="qa-label">${{ sip: 'Sip', glass: 'Glass', bottle: 'Bottle' }[kind]}</span>
  </button>`;
}

function AmountPicker({ ml, setMl, unit }) {
  return unit === 'oz'
    ? html`<${Ruler} key="oz" min=${1} max=${64} step=${1} major=${4} mid=${2} px=${14} fmt=${(v) => v} value=${Math.max(1, Math.round(ml / ML_PER_OZ))} onChange=${(v) => setMl(Math.round(v * ML_PER_OZ))} />`
    : html`<${Ruler} key="ml" min=${10} max=${2000} step=${10} major=${10} mid=${5} px=${9} fmt=${(v) => v} value=${Math.round(ml / 10) * 10} onChange=${setMl} />`;
}

function CustomSheet({ close, unit, onAdd }) {
  const [type, setType] = useState('water');
  const [ml, setMl] = useState(unit === 'oz' ? Math.round(12 * ML_PER_OZ) : 350);
  const nowHM = (() => { const x = new Date(); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; })();
  const [when, setWhen] = useState(nowHM);
  const chips = unit === 'oz' ? [8, 12, 16, 20, 24, 32].map((o) => Math.round(o * ML_PER_OZ)) : [100, 200, 330, 500, 750, 1000];
  const ts = () => {
    if (!when || when === nowHM) return undefined;
    const [h, m] = when.split(':').map(Number);
    const x = new Date(); x.setHours(h, m, 0, 0);
    return x.getTime() > Date.now() ? Date.now() : x.getTime();
  };
  return html`<div class="custom-sheet">
    <div class="drink-types">
      ${Object.entries(DRINKS).map(([id, dk]) => html`<button class=${cx('dt pressable', type === id && 'on')} style=${`--c:${dk.color}`} onClick=${() => { setType(id); haptic('select'); sound('select'); }}>
        <span class="dt-ic"><${Icon} name=${dk.icon} size=${22} /></span><span>${dk.label}</span></button>`)}
    </div>
    <div class="big-readout mt-16"><span class="t-num">${unit === 'oz' ? Math.round(ml / ML_PER_OZ) : ml}</span><small>${unit}</small></div>
    ${DRINKS[type].factor !== 1 ? html`<p class="t-sub" style="text-align:center">Counts as ${fmtVol(Math.round(ml * DRINKS[type].factor), unit)} of water</p>` : null}
    <div class="mt-12"><${AmountPicker} ml=${ml} setMl=${setMl} unit=${unit} /></div>
    <div class="amt-chips mt-12">${chips.map((c) => html`<button class=${cx('chip pressable', Math.abs(c - ml) < 5 && 'acc')} onClick=${() => { setMl(c); haptic('select'); }}>${fmtVol(c, unit)}</button>`)}</div>
    <label class="when-row mt-16"><span class="row gap-6"><${Icon} name="clock" size=${18} /> When</span>
      <span class="row gap-6">${when === nowHM ? html`<span class="muted">Now ·</span>` : null}<input type="time" value=${when} onInput=${(e) => setWhen(e.currentTarget.value || nowHM)} /></span></label>
    <${Btn} block class="mt-16" onClick=${() => onAdd(ml, type, ts())}>Add ${fmtVol(ml, unit)} of ${DRINKS[type].label.toLowerCase()}</${Btn}>
  </div>`;
}

function EditSheet({ log, unit, close }) {
  const [ml, setMl] = useState(log.ml);
  const [type, setType] = useState(log.type);
  return html`<div class="custom-sheet">
    <div class="drink-types">
      ${Object.entries(DRINKS).map(([id, dk]) => html`<button class=${cx('dt pressable', type === id && 'on')} style=${`--c:${dk.color}`} onClick=${() => { setType(id); haptic('select'); }}>
        <span class="dt-ic"><${Icon} name=${dk.icon} size=${22} /></span><span>${dk.label}</span></button>`)}
    </div>
    <div class="big-readout mt-16"><span class="t-num">${unit === 'oz' ? Math.round(ml / ML_PER_OZ) : ml}</span><small>${unit}</small></div>
    <p class="t-sub" style="text-align:center">Logged at ${fmtTime(log.t)}</p>
    <div class="mt-12"><${AmountPicker} ml=${ml} setMl=${setMl} unit=${unit} /></div>
    <div class="row mt-24">
      <${Btn} kind="danger" icon="trash" onClick=${() => { removeDrink(log.id); close(); sound('undo'); toast('Drink deleted', { icon: 'trash', action: { label: 'Undo', fn: () => restoreDrink(log) } }); }}>Delete</${Btn}>
      <${Btn} class="grow" onClick=${() => { editDrink(log.id, { ml, type }); close(); haptic('success'); }}>Save</${Btn}>
    </div>
  </div>`;
}

function PresetSheet({ i, kind, close }) {
  const s = getState().data.settings;
  const unit = s.units;
  const [ml, setMl] = useState(s.presets[i]);
  return html`<div class="custom-sheet">
    <div class="center"><${Vessel} kind=${kind} size=${80} fill=${0.65} /></div>
    <div class="big-readout mt-8"><span class="t-num">${unit === 'oz' ? Math.round(ml / ML_PER_OZ) : ml}</span><small>${unit}</small></div>
    <div class="mt-12"><${AmountPicker} ml=${ml} setMl=${setMl} unit=${unit} /></div>
    <${Btn} block class="mt-24" onClick=${() => { const p = [...s.presets]; p[i] = ml; setSettings({ presets: p }); close(); haptic('success'); toast('Cup updated', { icon: 'check' }); }}>Save</${Btn}>
  </div>`;
}

function InstallHint() {
  const install = useStore((s) => s.install);
  const ios = isIOS();
  const onInstall = async () => {
    if (install) { install.prompt(); const r = await install.userChoice; if (r.outcome === 'accepted') markSeen('installHint'); }
    else openInstallGuide();
  };
  return html`<div class="install-hint card">
    <button class="ih-x icon-btn plain" aria-label="Dismiss" onClick=${() => markSeen('installHint')}><${Icon} name="x" size=${16} /></button>
    <div class="row gap-14">
      <span class="ih-ic"><${Icon} name="smartphone" size=${22} /></span>
      <div class="grow"><b>Get the full-screen app</b><div class="t-sub">${ios ? 'Add Sip to your Home Screen — no browser bars, plus reminders.' : 'Install Sip for a full-screen app with its own icon.'}</div></div>
    </div>
    <${Btn} kind="tinted" size="sm" block class="mt-12" onClick=${onInstall}>${install ? 'Install Sip' : 'Show me how'}</${Btn}>
  </div>`;
}

export function openInstallGuide() {
  const ios = isIOS();
  openSheet(() => html`<div class="install-guide">
    ${ios ? html`
      <div class="ig-step"><span class="ig-n">1</span><div>Tap the <b>Share</b> button <span class="ig-glyph"><${Icon} name="share" size=${16} /></span> in Safari’s toolbar.</div></div>
      <div class="ig-step"><span class="ig-n">2</span><div>Scroll down and tap <b>Add to Home Screen</b> <span class="ig-glyph"><${Icon} name="addSquare" size=${16} /></span>.</div></div>
      <div class="ig-step"><span class="ig-n">3</span><div>Tap <b>Add</b>. Sip opens full-screen from your Home Screen, like any other app.</div></div>
      <p class="t-sub mt-16">Using Chrome on iPhone? Tap the share icon in the address bar, then “Add to Home Screen”.</p>` : html`
      <div class="ig-step"><span class="ig-n">1</span><div>In Chrome or Edge, click the <b>Install</b> icon <span class="ig-glyph"><${Icon} name="download" size=${16} /></span> at the right of the address bar.</div></div>
      <div class="ig-step"><span class="ig-n">2</span><div>Or open the browser menu <b>⋮</b> → <b>Install Sip…</b> (Android: <b>Add to Home screen</b>).</div></div>
      <div class="ig-step"><span class="ig-n">3</span><div>Sip gets its own window and icon — no tabs, no address bar.</div></div>
      <p class="t-sub mt-16">On a Mac with Safari: File → <b>Add to Dock</b>.</p>`}
  </div>`, { title: 'Install Sip' });
}
