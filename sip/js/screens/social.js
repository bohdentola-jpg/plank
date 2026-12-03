// Friends + weekly League. (Community members are simulated until Sip has a backend — see cloud.js.)
import { html, useState } from '../../vendor/preact.js';
import { Btn, Segmented, Avatar, Ring, openSheet, toast, burst, Field } from '../ui.js';
import { Icon } from '../icons.js';
import { useStore, derive, update, checkAchievements, getState } from '../store.js';
import { MEMBERS, getMember, memberDay, memberStreak, memberWeekPoints, leagueRivals, dayPoints, suggestions, findByCodeOrHandle, splashBackChance, SIMULATED } from '../cloud.js';
import { LEAGUES } from '../catalog.js';
import { haptic, sound } from '../feedback.js';
import { fmtVol, relTime, startOfWeek, addDays, dayKey, cx } from '../util.js';

export function SocialScreen() {
  const ui = useStore((s) => s.ui);
  const [tab, setTab] = useState(ui.socialTab || 'friends');
  return html`<div class="screen social">
    <div class="screen-inner">
      <header class="row between"><h1 class="t-hero">${tab === 'friends' ? 'Friends' : 'League'}</h1>
        ${tab === 'friends' ? html`<button class="icon-btn" aria-label="Add friend" onClick=${openAddFriend}><${Icon} name="userPlus" size=${20} /></button>` : null}
      </header>
      <div class="mt-16"><${Segmented} value=${tab} onChange=${setTab} options=${[{ value: 'friends', label: 'Friends' }, { value: 'league', label: 'League' }]} /></div>
      <div key=${tab} class="mt-16 fade-in">${tab === 'friends' ? html`<${Friends} />` : html`<${League} />`}</div>
    </div>
  </div>`;
}

/* ---------------- friends ---------------- */
function Friends() {
  const { data, now } = useStore((s) => s);
  const d = derive(data, now);
  const unit = data.settings.units;
  const nowD = new Date(now);
  const me = { id: 'me', name: data.profile.name + ' (you)', color: data.profile.avatar.color, acc: data.profile.avatar.acc, ml: d.todayMl, goal: data.goal.target, streak: d.streak, me: true };
  const friends = data.social.friends.map(getMember).filter(Boolean).map((m) => {
    const x = memberDay(m, nowD, nowD);
    return { ...m, ml: x.ml, goal: x.goal, last: x.last, streak: memberStreak(m, nowD) };
  });
  const rows = [me, ...friends].sort((a, b) => b.ml / b.goal - a.ml / a.goal);
  const sugg = suggestions(data.social.friends).slice(0, 6);

  return html`<div class="col gap-14">
    <div class="invite card">
      <div class="row gap-14">
        <div class="invite-art"><${Avatar} color="#22CC98" acc="cap" size=${40} /><${Avatar} color="#FF6359" acc="bow" size=${40} /><${Avatar} color=${data.profile.avatar.color} acc=${data.profile.avatar.acc} size=${40} /></div>
        <div class="grow"><b>Hydrate together</b><div class="t-sub">Friends keep each other honest. Mostly through splashing.</div></div>
      </div>
      <div class="row mt-12">
        <div class="code-box grow"><span class="t-cap">Your code</span><b class="t-num">SIP-${data.social.code}</b></div>
        <${Btn} size="sm" icon="share" onClick=${() => shareInvite(data)}>Invite</${Btn}>
      </div>
    </div>

    ${friends.length === 0 ? html`<div class="empty-friends card">
      <div class="row gap-14"><span class="ef-ic"><${Icon} name="users" size=${24} /></span><div class="grow"><b>No friends yet</b><div class="t-sub">Add a few people from the Sip community below, or invite your own.</div></div></div>
    </div>` : html`<div class="list friend-list">
      ${rows.map((r, i) => html`<div key=${r.id} class=${cx('li friend', r.me && 'me')}>
        <span class="rank t-num">${i + 1}</span>
        <${Ring} value=${r.ml / r.goal} size=${50} stroke=${4} color=${r.ml >= r.goal ? 'var(--good)' : 'var(--accent)'}><${Avatar} color=${r.color} acc=${r.acc} size=${38} mood=${r.ml >= r.goal ? 'ecstatic' : r.ml / r.goal < 0.25 && nowD.getHours() > 14 ? 'worried' : 'happy'} /></${Ring}>
        <div class="li-main"><div class="li-title">${r.name}</div>
          <div class="li-sub t-num">${fmtVol(r.ml, unit)} · ${Math.round((r.ml / r.goal) * 100)}%${r.streak ? html` · <span class="streak-mini"><${Icon} name="flame" size=${12} stroke=${2.6} />${r.streak}</span>` : ''}${r.last ? ` · ${relTime(r.last, now)}` : ''}</div></div>
        ${r.me ? null : html`<${SplashBtn} m=${r} />`}
      </div>`)}
    </div>`}

    <div>
      <div class="list-head row between"><span class="t-cap">People on Sip</span>${SIMULATED ? html`<span class="t-cap preview-tag">Preview</span>` : null}</div>
      <div class="list">
        ${sugg.map((m) => {
          const x = memberDay(m, new Date(now), new Date(now));
          return html`<div key=${m.id} class="li">
            <${Avatar} color=${m.color} acc=${m.acc} size=${42} />
            <div class="li-main"><div class="li-title">${m.name}</div><div class="li-sub">@${m.handle} · ${m.city} · ${Math.round((x.ml / x.goal) * 100)}% today</div></div>
            <${Btn} kind="tinted" size="xs" onClick=${() => addFriend(m.id)}>Add</${Btn}>
          </div>`;
        })}
      </div>
    </div>
    ${SIMULATED ? html`<p class="t-sub sim-note"><${Icon} name="info" size=${14} /> Sip’s community is in preview: the people above are simulated on your device until cloud sync launches. Invites you send are real.</p>` : null}
  </div>`;
}

function SplashBtn({ m }) {
  const data = useStore((s) => s.data);
  const last = data.social.splashes[m.id] || 0;
  const cooling = Date.now() - last < 60 * 60 * 1000;
  const done = m.ml >= m.goal;
  const onSplash = (e) => {
    if (cooling) { toast(`You already splashed ${m.name.split(' ')[0]}. Give them a minute.`, { icon: 'clock' }); return; }
    const r = e.currentTarget.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, { count: 18, spread: 0.9 });
    sound('splash'); haptic('medium');
    update((d) => { d.social.splashes[m.id] = Date.now(); d.social.splashCount = (d.social.splashCount || 0) + 1; });
    const fresh = checkAchievements();
    toast(done ? `High-fived ${m.name.split(' ')[0]} for hitting their goal 🙌` : `Splashed ${m.name.split(' ')[0]} 💦 They’ve been notified.`, { icon: 'wave', tone: 'var(--accent-2)' });
    if (!done && splashBackChance(m.id)) setTimeout(() => { sound('splash'); toast(`${m.name.split(' ')[0]} splashed you back! 💦`, { icon: 'wave', tone: '#22CC98' }); }, 4200);
    fresh.forEach((a) => setTimeout(() => toast(`Achievement unlocked: ${a.title}`, { icon: 'medal', tone: a.tint }), 1400));
  };
  return html`<button class=${cx('splash-btn pressable', cooling && 'cool', done && 'done')} onClick=${onSplash} aria-label=${done ? 'High five' : 'Splash'}>
    <${Icon} name=${done ? 'hand' : 'wave'} size=${18} stroke=${2.4} /><span>${cooling ? 'Sent' : done ? 'Cheer' : 'Splash'}</span></button>`;
}

function addFriend(id) {
  const m = getMember(id);
  if (!m) return;
  update((d) => { if (!d.social.friends.includes(id)) d.social.friends.push(id); });
  haptic('success'); sound('select');
  toast(`${m.name.split(' ')[0]} added`, { icon: 'userPlus', tone: 'var(--good)' });
  const fresh = checkAchievements();
  fresh.forEach((a) => setTimeout(() => { sound('unlock'); toast(`Achievement unlocked: ${a.title}`, { icon: 'medal', tone: a.tint }); }, 900));
}

async function shareInvite(data) {
  const url = `${location.origin}${location.pathname}?invite=${data.social.code}`;
  const text = `Join me on Sip — the water app with a mascot who threatens you. My code: SIP-${data.social.code}`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Sip', text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('Invite link copied', { icon: 'copy' });
  } catch (e) { if (e?.name !== 'AbortError') toast('Couldn’t share — your code is SIP-' + data.social.code, { icon: 'info' }); }
}

function openAddFriend() {
  openSheet(({ close }) => html`<${AddFriend} close=${close} />`, { title: 'Add a friend' });
}
function AddFriend({ close }) {
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);
  const go = () => {
    const m = findByCodeOrHandle(q);
    if (m) { addFriend(m.id); close(); return; }
    if (/^(sip-?)?[a-z0-9]{5}$/i.test(q.trim())) {
      setErr('Couldn’t find that code yet. Friends on other devices will show up once Sip cloud sync launches.');
    } else setErr('Try a friend code like SIP-7KQ2M or a handle like @maya42.');
    setShake((x) => x + 1); haptic('warning');
  };
  const data = getState().data;
  return html`<div class="col gap-14">
    <${Field} label="Friend code or @handle" value=${q} onInput=${(v) => { setQ(v); setErr(''); }} error=${err} shakeKey=${shake} autoFocus onEnter=${go} />
    <${Btn} block onClick=${go}>Add friend</${Btn}>
    <div class="or-line"><span>or</span></div>
    <${Btn} kind="secondary" block icon="share" onClick=${() => shareInvite(data)}>Share your invite link</${Btn}>
  </div>`;
}

/* ---------------- league ---------------- */
function League() {
  const { data, now } = useStore((s) => s);
  const d = derive(data, now);
  const nowD = new Date(now);
  const tier = Math.min(LEAGUES.length - 1, data.social.league?.tier ?? 1);
  const L = LEAGUES[tier];
  // my points this week
  const s = startOfWeek(nowD);
  let mine = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(s, i);
    if (day > nowD) break;
    const k = dayKey(day);
    mine += dayPoints(d.totals.get(k) || 0, d.goalFor(k));
  }
  const rivals = leagueRivals(tier, nowD);
  const rows = [...rivals, { id: 'me', name: data.profile.name, color: data.profile.avatar.color, acc: data.profile.avatar.acc, points: mine, me: true }]
    .sort((a, b) => b.points - a.points || (a.me ? -1 : 1));
  const myRank = rows.findIndex((r) => r.me) + 1;
  const end = addDays(s, 7);
  const msLeft = end - nowD;
  const dLeft = Math.floor(msLeft / 864e5), hLeft = Math.floor((msLeft % 864e5) / 36e5);
  const promote = 5, demote = rows.length - 5;

  return html`<div class="col gap-14">
    <div class="league-hero" style=${`--l1:${L.color};--l2:${L.c2}`}>
      <div class="lh-tiers">${LEAGUES.map((x, i) => html`<div class=${cx('lh-tier', i === tier && 'on', i < tier && 'past')} style=${`--l1:${x.color};--l2:${x.c2}`}>
        <svg viewBox="0 0 100 100"><path d="M50 3C50 3 46.5 15 36 30C25.5 45 16 55.5 16 67C16 85 31 97 50 97C69 97 84 85 84 67C84 55.5 74.5 45 64 30C53.5 15 50 3 50 3Z" /></svg></div>`)}</div>
      <h2 class="t-title lh-title">${L.label} League</h2>
      <p class="lh-sub">Top ${promote} move up to ${LEAGUES[tier + 1]?.label || 'glory'} · ${dLeft}d ${hLeft}h left</p>
      <div class="lh-me"><span class="t-num">#${myRank}</span> · <span class="t-num">${mine}</span> pts</div>
    </div>
    <p class="t-sub" style="padding:0 4px">Earn 1 point per ${fmtVol(50, data.settings.units)} you drink (up to 120% of your goal), plus 20 for every day you hit your goal.</p>
    <div class="list league-list">
      ${rows.map((r, i) => html`
        ${i === promote ? html`<div class="zone up"><${Icon} name="arrowUp" size=${14} stroke=${2.8} /> Promotion zone</div>` : null}
        ${i === demote ? html`<div class="zone down"><${Icon} name="arrowDown" size=${14} stroke=${2.8} /> Demotion zone</div>` : null}
        <div key=${r.id} class=${cx('li lrow', r.me && 'me', i < 3 && 'podium')}>
          <span class=${cx('rank t-num', i < 3 && 'medal-' + i)}>${i + 1}</span>
          <${Avatar} color=${r.color} acc=${r.acc} size=${40} />
          <div class="li-main"><div class="li-title">${r.name}${r.me ? html` <span class="you-tag">You</span>` : ''}</div></div>
          <span class="pts t-num">${r.points}<small> pts</small></span>
        </div>`)}
    </div>
    ${SIMULATED ? html`<p class="t-sub sim-note"><${Icon} name="info" size=${14} /> League rivals are simulated in this preview. Your own points are real and come from what you log.</p>` : null}
  </div>`;
}

/** Called once per launch: settles last week's league if a new week started. */
export function settleLeague() {
  const s = getState();
  if (!s.data) return;
  const lg = s.data.social.league || { tier: 1, week: dayKey(startOfWeek()) };
  const thisWeek = dayKey(startOfWeek());
  if (lg.week === thisWeek) return;
  // Score last week using the same rules.
  const lastStart = startOfWeek(addDays(new Date(), -7));
  const lastEnd = addDays(lastStart, 6);
  lastEnd.setHours(23, 59, 59);
  const d = derive(s.data, Date.now());
  let mine = 0;
  for (let i = 0; i < 7; i++) { const k = dayKey(addDays(lastStart, i)); mine += dayPoints(d.totals.get(k) || 0, d.goalFor(k)); }
  const rivals = leagueRivals(lg.tier, lastEnd);
  const rank = [...rivals.map((r) => r.points), mine].sort((a, b) => b - a).indexOf(mine) + 1;
  let tier = lg.tier;
  let msg = null;
  if (mine > 0 && rank <= 5 && tier < LEAGUES.length - 1) { tier++; msg = `Promoted to the ${LEAGUES[tier].label} League! 🎉`; }
  else if (rank > 15 && tier > 0) { tier--; msg = `Demoted to the ${LEAGUES[tier].label} League. Dewey is… processing.`; }
  update((dd) => { dd.social.league = { tier, week: thisWeek, results: [...(lg.results || []).slice(-11), { week: lg.week, rank, points: mine }] }; });
  if (msg) setTimeout(() => toast(msg, { icon: 'trophy', tone: LEAGUES[tier].color, duration: 5000 }), 2600);
}
