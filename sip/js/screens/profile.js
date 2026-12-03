// You: identity, collection, and every setting — grouped iOS-style.
import { html, useState } from '../../vendor/preact.js';
import { Btn, Segmented, Toggle, Avatar, ListItem, openSheet, toast, burst } from '../ui.js';
import { Icon } from '../icons.js';
import { Dewey } from '../dewey.js';
import { Ruler } from '../pickers.js';
import { useStore, derive, setSettings, setProfile, setGoal, update, signOut, deleteAccount, getState } from '../store.js';
import { computeNeeds } from '../hydration.js';
import { ACCENTS, CAPS, LIQUIDS, AVATAR_COLORS, ACCESSORIES, LEAGUES, isUnlocked, reqText } from '../catalog.js';
import { requestNotifications, notifPermission, notifSupported, testNotification, downloadICS, reminderTimes, planReminders, updateBadge } from '../notify.js';
import { openInstallGuide } from './home.js';
import { haptic, sound } from '../feedback.js';
import { fmtVol, fmtHM, parseHM, cmToFtIn, kgToLb, lbToKg, download, isStandalone, isIOS, cx } from '../util.js';

export const VERSION = '1.0.0';

export function ProfileScreen() {
  const { data, account, now } = useStore((s) => s);
  const d = derive(data, now);
  const { profile, settings, goal } = data;
  const unit = settings.units;
  const tier = LEAGUES[Math.min(LEAGUES.length - 1, data.social.league?.tier ?? 1)];
  const since = new Date(data.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' });
  const { ft, inch } = cmToFtIn(profile.heightCm);
  const bodyText = `${settings.heightUnit === 'ft' ? `${ft}′${inch}″` : `${Math.round(profile.heightCm)} cm`} · ${settings.weightUnit === 'lb' ? `${Math.round(kgToLb(profile.weightKg))} lb` : `${Math.round(profile.weightKg)} kg`}`;

  return html`<div class="screen profile">
    <div class="screen-inner">
      <section class="me-hero">
        <button class="me-avatar pressable" onClick=${openAvatar} aria-label="Edit avatar">
          <${Avatar} color=${profile.avatar.color} acc=${profile.avatar.acc} size=${104} mood=${d.todayDone ? 'ecstatic' : 'happy'} />
          <span class="me-edit"><${Icon} name="edit" size=${14} stroke=${2.6} /></span>
        </button>
        <h1 class="t-title mt-12">${profile.name}</h1>
        <p class="t-sub">@${profile.handle} · Sipping since ${since}</p>
        <div class="me-stats mt-16">
          <div><b class="display t-num">${d.streak}</b><span>Streak</span></div>
          <div><b class="display t-num">${d.goalDays}</b><span>Goal days</span></div>
          <div><b class="display t-num">${fmtVol(d.totalMl, unit, { short: true })}</b><span>${unit === 'oz' ? 'Total oz' : d.totalMl >= 1000 ? 'Total L' : 'Total ml'}</span></div>
          <div><b class="display" style=${`color:${tier.color}`}>${tier.label}</b><span>League</span></div>
        </div>
      </section>

      <div class="settings-grid">
        <div>
          <div class="list-head t-cap">Hydration</div>
          <div class="list">
            <${ListItem} icon="target" tint="#1E6BFF" title="Daily goal" value=${fmtVol(goal.target, unit)} onClick=${openGoal} />
            <${ListItem} icon="ruler" tint="#00A3A3" title="Height & weight" value=${bodyText} onClick=${openBody} />
            <${ListItem} icon="clock" tint="#7C4DFF" title="Day schedule" value=${`${fmtHM(parseHM(profile.wake))} – ${fmtHM(parseHM(profile.sleep))}`} onClick=${openSchedule} />
            <${ListItem} icon="sparkle" tint="#FF5FA2" title="Retake the quiz" sub="Recalculate from scratch" onClick=${() => { update((x) => { x.onboarded = false; }); }} />
          </div>

          <div class="list-head t-cap">Dewey</div>
          <div class="list">
            <div class="li"><span class="li-icon" style="background:#F04461"><${Icon} name="flame" size=${18} stroke=${2.3} /></span>
              <div class="li-main"><div class="li-title">Strictness</div><div class="mt-8"><${Segmented} value=${settings.strictness} onChange=${(v) => { setSettings({ strictness: v }); planReminders(); }} options=${[{ value: 'chill', label: 'Chill' }, { value: 'persistent', label: 'Persistent' }, { value: 'unhinged', label: 'Unhinged' }]} /></div></div></div>
            <${ListItem} icon="bell" tint="#F79009" title="Reminders" sub=${reminderSub(settings)} right=${html`<${Toggle} value=${settings.notifications} onChange=${toggleNotifs} label="Reminders" />`} />
            <${ListItem} icon="calendar" tint="#12B76A" title="Lock-screen reminders" sub="Works even when Sip is closed" onClick=${openCalendar} />
            ${settings.notifications ? html`<${ListItem} icon="smartphone" tint="#5B6CFF" title="Send a test reminder" onClick=${() => { testNotification(); toast('Sent! Check your notifications.', { icon: 'bell' }); }} />` : null}
          </div>
        </div>

        <div>
          <div class="list-head t-cap">Look & feel</div>
          <div class="list">
            <div class="li"><span class="li-icon" style="background:#0B1B33"><${Icon} name="moon" size=${18} stroke=${2.3} /></span>
              <div class="li-main"><div class="li-title">Appearance</div><div class="mt-8"><${Segmented} value=${settings.theme} onChange=${(v) => setSettings({ theme: v })} options=${[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></div></div></div>
            <div class="li"><span class="li-icon" style="background:var(--accent)"><${Icon} name="palette" size=${18} stroke=${2.3} /></span>
              <div class="li-main"><div class="li-title">Accent</div>
                <div class="swatches mt-8">${Object.entries(ACCENTS).map(([id, a]) => html`<button class=${cx('swatch pressable', settings.accent === id && 'on')} aria-label=${a.label} style=${`--a:${a.a};--b:${a.b}`} onClick=${() => { setSettings({ accent: id }); haptic('select'); sound('select'); }} />`)}</div></div></div>
            <${ListItem} icon="bottle" tint="#3FA9FF" title="Bottle" sub="Cap & liquid — unlock more with streaks" onClick=${openBottle} />
            <div class="li"><span class="li-icon" style="background:#00A3A3"><${Icon} name="drop" size=${18} stroke=${2.3} /></span>
              <div class="li-main"><div class="li-title">Units</div><div class="mt-8"><${Segmented} value=${settings.units} onChange=${(v) => setSettings({ units: v, presets: v === 'oz' ? [237, 355, 591] : [150, 250, 500] })} options=${[{ value: 'ml', label: 'Milliliters' }, { value: 'oz', label: 'Ounces' }]} /></div></div></div>
            <${ListItem} icon="volume" tint="#FF6359" title="Sounds" right=${html`<${Toggle} value=${settings.sound} onChange=${(v) => { setSettings({ sound: v }); if (v) sound('sip'); }} label="Sounds" />`} />
            <${ListItem} icon="vibrate" tint="#8A4DFF" title="Haptics" right=${html`<${Toggle} value=${settings.haptics} onChange=${(v) => setSettings({ haptics: v })} label="Haptics" />`} />
          </div>

          <div class="list-head t-cap">Connections</div>
          <div class="list">
            <${ListItem} icon="health" tint="#FF2D55" title="Apple Health" value=${html`<span class="chip">Soon</span>`} onClick=${openHealth} />
          </div>

          <div class="list-head t-cap">App</div>
          <div class="list">
            ${!isStandalone() ? html`<${ListItem} icon="smartphone" tint="#1E6BFF" title="Install Sip" sub="Full-screen app with its own icon" onClick=${installNow} />` : null}
            <${ListItem} icon="download" tint="#56677F" title="Export my data" onClick=${exportData} />
            <${ListItem} icon="info" tint="#93A1B5" title="About Sip" value=${`v${VERSION}`} onClick=${openAbout} />
          </div>

          <div class="list-head t-cap">Account</div>
          <div class="list">
            <${ListItem} icon="mail" tint="#56677F" title=${account.email} />
            <${ListItem} icon="logout" tint="#F79009" title="Sign out" onClick=${() => confirmSheet('Sign out?', 'Your data stays on this device. Sign back in anytime.', 'Sign Out', () => signOut())} />
            <${ListItem} icon="trash" tint="#F04461" title="Delete account" onClick=${() => confirmSheet('Delete your account?', 'This erases your account and all of your water history from this device. Dewey will never forget, but Sip will.', 'Delete Forever', () => deleteAccount(), true)} />
          </div>
          <p class="t-sub" style="text-align:center;margin:28px 0 8px">Made with 💧 · Sip ${VERSION}</p>
        </div>
      </div>
    </div>
  </div>`;
}

function reminderSub(s) {
  if (!notifSupported()) return isIOS() && !isStandalone() ? 'Add Sip to your Home Screen to enable' : 'Not supported in this browser';
  if (notifPermission() === 'denied') return 'Blocked in system settings';
  return s.notifications ? 'Dewey checks in while Sip is open' : 'Off';
}
async function toggleNotifs(v) {
  if (!v) { setSettings({ notifications: false }); planReminders(); updateBadge(); return; }
  if (!notifSupported()) { if (isIOS() && !isStandalone()) openInstallGuide(); else toast('This browser can’t show notifications.', { icon: 'info' }); return; }
  const r = await requestNotifications();
  if (r === 'granted') { setSettings({ notifications: true }); planReminders(); updateBadge(); toast('Reminders on. Dewey is thrilled.', { icon: 'bell' }); }
  else toast('Notifications are blocked — enable them for Sip in your system settings.', { icon: 'info', duration: 4500 });
}

function confirmSheet(title, body, cta, fn, danger) {
  openSheet(({ close }) => html`<div class="confirm">
    <div class="center"><${Dewey} mood=${danger ? 'sad' : 'worried'} size=${90} /></div>
    <h2 class="t-title mt-12" style="text-align:center">${title}</h2>
    <p class="t-body mt-8" style="text-align:center">${body}</p>
    <div class="col mt-24"><${Btn} kind=${danger ? 'danger' : 'primary'} block onClick=${() => { close(); setTimeout(fn, 250); }}>${cta}</${Btn}><${Btn} kind="ghost" block onClick=${close}>Cancel</${Btn}></div>
  </div>`);
}

/* ---------------- sheets ---------------- */
function openAvatar() { openSheet(({ close }) => html`<${AvatarSheet} close=${close} />`, { title: 'Your Dewey' }); }
function AvatarSheet({ close }) {
  const data = useStore((s) => s.data);
  const d = derive(data);
  const av = data.profile.avatar;
  const stats = { bestStreak: d.bestStreak, goalDays: d.goalDays };
  return html`<div class="col gap-14">
    <div class="center av-preview"><${Dewey} mood="happy" size=${120} color=${av.color} acc=${av.acc} /></div>
    <div class="t-cap">Color</div>
    <div class="swatches">${AVATAR_COLORS.map((c) => html`<button class=${cx('swatch pressable', av.color === c && 'on')} style=${`--a:${c};--b:${c}`} aria-label=${c} onClick=${() => { setProfile({ avatar: { ...av, color: c } }); haptic('select'); sound('select'); }} />`)}</div>
    <div class="t-cap mt-8">Accessory</div>
    <div class="acc-grid">${ACCESSORIES.map((a) => {
      const ok = isUnlocked(a.req, stats);
      return html`<button class=${cx('acc-tile pressable', av.acc === a.id && 'on', !ok && 'locked')} onClick=${() => { if (!ok) { haptic('warning'); toast(`Unlock with: ${reqText(a.req)}`, { icon: 'lock' }); return; } setProfile({ avatar: { ...av, acc: a.id } }); haptic('select'); sound('select'); }}>
        <${Dewey} mood="happy" size=${46} color=${av.color} acc=${a.id} bob=${false} />
        <span>${ok ? a.label : html`<${Icon} name="lock" size=${12} stroke=${2.6} /> ${reqText(a.req)}`}</span></button>`;
    })}</div>
    <${Btn} block class="mt-8" onClick=${close}>Done</${Btn}>
  </div>`;
}

function openBottle() { openSheet(({ close }) => html`<${BottleSheet} close=${close} />`, { title: 'Customize your bottle' }); }
function BottleSheet({ close }) {
  const data = useStore((s) => s.data);
  const d = derive(data);
  const b = data.settings.bottle;
  const stats = { bestStreak: d.bestStreak, goalDays: d.goalDays };
  const cap = CAPS.find((c) => c.id === b.cap) || CAPS[0];
  const liq = LIQUIDS.find((c) => c.id === b.liquid) || LIQUIDS[0];
  const pick = (kind, item) => {
    if (!isUnlocked(item.req, stats)) { haptic('warning'); sound('error'); toast(`Unlock with: ${reqText(item.req)}`, { icon: 'lock' }); return; }
    setSettings({ bottle: { ...b, [kind]: item.id } }); haptic('select'); sound('select');
  };
  return html`<div class="col gap-14">
    <div class="mini-bottle center" style=${`--cap:${cap.color};--c1:${liq.c1};--c2:${liq.c2}`}><div class="mb-cap" /><div class="mb-body"><i /></div></div>
    <div class="t-cap">Cap</div>
    <div class="cos-grid">${CAPS.map((c) => {
      const ok = isUnlocked(c.req, stats);
      return html`<button class=${cx('cos pressable', b.cap === c.id && 'on', !ok && 'locked')} onClick=${() => pick('cap', c)}>
        <span class="cos-dot" style=${`background:${c.color}`}>${ok ? null : html`<${Icon} name="lock" size=${14} stroke=${2.6} />`}</span><span>${ok ? c.label : reqText(c.req)}</span></button>`;
    })}</div>
    <div class="t-cap mt-8">Liquid</div>
    <div class="cos-grid">${LIQUIDS.map((c) => {
      const ok = isUnlocked(c.req, stats);
      return html`<button class=${cx('cos pressable', b.liquid === c.id && 'on', !ok && 'locked')} onClick=${() => pick('liquid', c)}>
        <span class="cos-dot" style=${`background:linear-gradient(180deg,${c.c1},${c.c2})`}>${ok ? null : html`<${Icon} name="lock" size=${14} stroke=${2.6} />`}</span><span>${ok ? c.label : reqText(c.req)}</span></button>`;
    })}</div>
    <p class="t-sub">Liquid colors are just for looks — it all counts as water. Dewey checked.</p>
    <${Btn} block onClick=${close}>Done</${Btn}>
  </div>`;
}

function openGoal() { openSheet(({ close }) => html`<${GoalSheet} close=${close} />`, { title: 'Daily goal' }); }
function GoalSheet({ close }) {
  const data = useStore((s) => s.data);
  const unit = data.settings.units;
  const needs = computeNeeds(data.profile, data.answers);
  const [t, setT] = useState(data.goal.target);
  const lo = Math.max(1000, needs.min - 500), hi = Math.min(6000, needs.max + 500);
  const pos = ((t - lo) / (hi - lo)) * 100;
  return html`<div class="col gap-14">
    <div class="big-readout"><span class="t-num">${unit === 'oz' ? Math.round(t / 29.5735) : (t / 1000).toFixed(2)}</span><small>${unit === 'oz' ? 'oz' : 'L'}</small></div>
    <p class="t-sub" style="text-align:center">Your healthy range is <b>${fmtVol(needs.min, unit)}</b> – <b>${fmtVol(needs.max, unit)}</b>. Dewey recommends <b>${fmtVol(needs.target, unit)}</b>.</p>
    <input class="range" type="range" min=${lo} max=${hi} step="50" value=${t} style=${`--p:${pos}%`} onInput=${(e) => { setT(+e.currentTarget.value); haptic('select'); }} />
    <div class="row">
      <${Btn} kind="secondary" class="grow" onClick=${() => setT(needs.target)}>Use recommended</${Btn}>
      <${Btn} class="grow" onClick=${() => { setGoal({ ...needs, target: t, custom: t !== needs.target }); close(); haptic('success'); toast(`Goal set to ${fmtVol(t, unit)}`, { icon: 'target' }); }}>Save</${Btn}>
    </div>
  </div>`;
}

function openBody() { openSheet(({ close }) => html`<${BodySheet} close=${close} />`, { title: 'Height & weight' }); }
function BodySheet({ close }) {
  const data = useStore((s) => s.data);
  const s = data.settings;
  const [h, setH] = useState(data.profile.heightCm);
  const [w, setW] = useState(data.profile.weightKg);
  const { ft, inch } = cmToFtIn(h);
  return html`<div class="col gap-14">
    <div class="row between"><div class="t-cap">Height</div><b class="t-num">${s.heightUnit === 'ft' ? `${ft}′ ${inch}″` : `${Math.round(h)} cm`}</b></div>
    ${s.heightUnit === 'ft'
      ? html`<${Ruler} key="in" min=${48} max=${86} step=${1} major=${12} mid=${6} px=${16} fmt=${(v) => `${v / 12}′`} value=${Math.round(h / 2.54)} onChange=${(v) => setH(Math.round(v * 25.4) / 10)} />`
      : html`<${Ruler} key="cm" min=${120} max=${220} step=${1} major=${10} mid=${5} px=${10} value=${Math.round(h)} onChange=${setH} />`}
    <div class="row between mt-8"><div class="t-cap">Weight</div><b class="t-num">${s.weightUnit === 'lb' ? `${Math.round(kgToLb(w))} lb` : `${Math.round(w)} kg`}</b></div>
    ${s.weightUnit === 'lb'
      ? html`<${Ruler} key="lb" min=${66} max=${440} step=${1} major=${10} mid=${5} px=${9} value=${Math.round(kgToLb(w))} onChange=${(v) => setW(Math.round(lbToKg(v) * 10) / 10)} />`
      : html`<${Ruler} key="kg" min=${30} max=${200} step=${1} major=${10} mid=${5} px=${12} value=${Math.round(w)} onChange=${setW} />`}
    <div class="row mt-8">
      <${Segmented} class="grow" value=${s.heightUnit} onChange=${(v) => setSettings({ heightUnit: v })} options=${[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft/in' }]} />
      <${Segmented} class="grow" value=${s.weightUnit} onChange=${(v) => setSettings({ weightUnit: v })} options=${[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
    </div>
    <${Btn} block class="mt-8" onClick=${() => {
      setProfile({ heightCm: h, weightKg: w });
      const st = getState().data;
      const needs = computeNeeds(st.profile, st.answers);
      if (!st.goal.custom) setGoal({ ...needs, custom: false }); else setGoal({ min: needs.min, max: needs.max, parts: needs.parts, workoutDayExtra: needs.workoutDayExtra });
      close(); haptic('success'); toast(st.goal.custom ? 'Saved. Your healthy range was updated.' : `Saved. New goal: ${fmtVol(needs.target, s.units)}`, { icon: 'check' });
    }}>Save</${Btn}>
  </div>`;
}

function openSchedule() { openSheet(({ close }) => html`<${ScheduleSheet} close=${close} />`, { title: 'Day schedule' }); }
function ScheduleSheet({ close }) {
  const p = getState().data.profile;
  const [wake, setWake] = useState(p.wake);
  const [sleep, setSleep] = useState(p.sleep);
  return html`<div class="col gap-14">
    <label class="time-card"><span class="opt-ic"><${Icon} name="sunrise" size=${22} /></span><span class="grow t-cap">Wake up</span><input type="time" value=${wake} onInput=${(e) => setWake(e.currentTarget.value || '07:00')} /></label>
    <label class="time-card"><span class="opt-ic"><${Icon} name="moon" size=${22} /></span><span class="grow t-cap">Bedtime</span><input type="time" value=${sleep} onInput=${(e) => setSleep(e.currentTarget.value || '23:00')} /></label>
    <p class="t-sub">Dewey paces your goal between these times and stays quiet while you sleep.</p>
    <${Btn} block onClick=${() => { setProfile({ wake, sleep }); planReminders(); close(); haptic('success'); }}>Save</${Btn}>
  </div>`;
}

function openCalendar() {
  const { profile, settings } = getState().data;
  const times = reminderTimes(profile, settings.strictness);
  openSheet(({ close }) => html`<div class="col gap-14">
    <div class="center"><${Dewey} mood="angry" size=${86} color=${profile.avatar.color} /></div>
    <p class="t-body">Web apps can’t wake your phone when they’re closed — but your calendar can. Add Dewey’s reminders to your calendar and they’ll pop up on your lock screen every day, ${settings.strictness === 'unhinged' ? 'threats included' : 'right on schedule'}.</p>
    <div class="card flat"><div class="t-cap">${times.length} reminders a day</div><div class="time-chips mt-8">${times.map((m) => html`<span class="chip">${fmtHM(m)}</span>`)}</div></div>
    <p class="t-sub">Based on your schedule and Dewey’s strictness (${settings.strictness}). Re-download if you change either. ${isIOS() ? 'On iPhone, tap “Add All” when the calendar opens.' : 'Open the downloaded file to add it to your calendar.'}</p>
    <${Btn} block icon="calendar" onClick=${() => { downloadICS(profile, settings.strictness); close(); toast('Calendar file downloaded', { icon: 'calendar' }); }}>Add to Calendar</${Btn}>
  </div>`, { title: 'Lock-screen reminders' });
}

function openHealth() {
  openSheet(() => html`<div class="col gap-14">
    <div class="health-art center"><span class="health-heart"><${Icon} name="heart" size=${34} fill="#fff" stroke=${0} /></span></div>
    <h2 class="t-title" style="text-align:center">Apple Health is coming</h2>
    <p class="t-body" style="text-align:center">Apple only lets native iPhone apps read and write Health data, so syncing your water, weight and workouts arrives with the App Store version of Sip.</p>
    <div class="card flat col gap-6">
      <div class="row"><${Icon} name="drop" size=${18} class="accent" /> Write every drink to Health → Water</div>
      <div class="row"><${Icon} name="scale" size=${18} class="accent" /> Keep your weight in sync automatically</div>
      <div class="row"><${Icon} name="run" size=${18} class="accent" /> Bump your goal on workout days</div>
    </div>
  </div>`, { title: '' });
}

async function installNow() {
  const ev = getState().install;
  if (ev) { ev.prompt(); await ev.userChoice; } else openInstallGuide();
}

function exportData() {
  const { data, account } = getState();
  download(`sip-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ account: { email: account.email, name: account.name }, ...data }, null, 2), 'application/json');
  toast('Export downloaded', { icon: 'download' });
}

function openAbout() {
  openSheet(() => html`<div class="col gap-14" style="text-align:center">
    <div class="center"><${Dewey} mood="ecstatic" size=${100} /></div>
    <h2 class="t-title">Sip ${VERSION}</h2>
    <p class="t-body">Hydration, with attitude. Built as a web app you can install full-screen today — and wrap for the App Store later.</p>
    <p class="t-sub">Water estimates use body-size formulas plus activity, climate and diet adjustments. They’re guidance, not medical advice — talk to a doctor if you have kidney, heart or other conditions that affect fluids.</p>
  </div>`, { title: '' });
}
