// The social layer.
// ⚠️ Sip has no server yet, so the community below is SIMULATED on-device: a fixed cast of
// sippers whose days progress realistically (and deterministically) with the clock.
// Everything social goes through this module, so swapping in a real backend
// (Supabase, Firebase, CloudKit…) later only means re-implementing these functions.
import { rng, hashStr, dayKey, addDays, startOfWeek, clamp } from './util.js';
import { AVATAR_COLORS as AVATAR } from './catalog.js';

export const SIMULATED = true;

const FIRST = ['Maya', 'Leo', 'Ava', 'Noah', 'Zoe', 'Kai', 'Isla', 'Mateo', 'Priya', 'Jonah', 'Lena', 'Omar', 'Chloe', 'Theo', 'Nia', 'Elijah', 'Sofia', 'Ravi', 'Hana', 'Luca', 'Amara', 'Ezra', 'Mila', 'Diego', 'Freya', 'Kenji', 'Ruby', 'Sami', 'Jade', 'Felix', 'Iris', 'Marco', 'Talia', 'Wes', 'Yara', 'Arlo', 'Nora', 'Dev', 'Elle', 'Ben'];
const LAST = 'ABCDEFGHJKLMNPRSTVWZ';
const ACCS = ['none', 'none', 'none', 'headband', 'shades', 'cap', 'bow', 'crown'];

function makeMember(i) {
  const r = rng('member' + i);
  const first = FIRST[i % FIRST.length];
  const last = LAST[Math.floor(r() * LAST.length)];
  const handle = (first + last).toLowerCase() + Math.floor(r() * 90 + 10);
  return {
    id: 'm' + i,
    name: `${first} ${last}.`,
    handle,
    color: AVATAR[Math.floor(r() * AVATAR.length)],
    acc: ACCS[Math.floor(r() * ACCS.length)],
    goal: Math.round((1900 + r() * 1700) / 50) * 50,
    diligence: 0.62 + r() * 0.55,       // how well they keep pace
    consistency: 0.55 + r() * 0.45,     // chance of a good day
    wake: 6 * 60 + Math.floor(r() * 150),
    sleep: 22 * 60 + Math.floor(r() * 120),
    streakBase: Math.floor(Math.pow(r(), 2.2) * 120),
    city: ['Austin', 'Toronto', 'London', 'Sydney', 'Denver', 'Seattle', 'Miami', 'Chicago', 'Berlin', 'Lisbon', 'Tokyo', 'Phoenix'][Math.floor(r() * 12)],
  };
}
export const MEMBERS = Array.from({ length: 40 }, (_, i) => makeMember(i));
const byId = new Map(MEMBERS.map((m) => [m.id, m]));
export const getMember = (id) => byId.get(id);

/** How much a member drank on a given day, as of `now`. */
export function memberDay(m, date, now = new Date()) {
  const k = dayKey(date);
  const r = rng(m.id + k);
  const good = r() < m.consistency;
  const dayFinal = clamp(m.goal * (good ? 0.98 + r() * 0.3 : 0.55 + r() * 0.4) * (0.85 + m.diligence * 0.15), 600, 5000);
  const isToday = k === dayKey(now);
  const isFuture = startOfDayMs(date) > now.getTime();
  if (isFuture) return { ml: 0, goal: m.goal, last: null };
  if (!isToday) return { ml: Math.round(dayFinal / 50) * 50, goal: m.goal, last: null };
  const t = now.getHours() * 60 + now.getMinutes();
  const f = clamp((t - m.wake) / (m.sleep - 60 - m.wake), 0, 1);
  // drinks land in ~250ml chunks; progress curve depends on diligence
  const curve = Math.pow(f, 1.25 - m.diligence * 0.35);
  const steps = Math.floor((dayFinal * curve) / 250 + rng(m.id + k + 'j')() * 0.6);
  const ml = Math.min(steps * 250, Math.round(dayFinal / 50) * 50);
  const lastMin = steps > 0 ? Math.round(m.wake + (t - m.wake) * (0.65 + rng(m.id + k + 'l')() * 0.35)) : null;
  const last = lastMin != null ? new Date(new Date(now).setHours(0, lastMin, 0, 0)).getTime() : null;
  return { ml, goal: m.goal, last };
}
function startOfDayMs(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }

export function memberStreak(m, now = new Date()) {
  let s = 0;
  const today = memberDay(m, now, now);
  let d = today.ml >= today.goal ? now : addDays(now, -1);
  for (let i = 0; i < 14; i++) {
    const x = memberDay(m, d, now);
    if (x.ml >= x.goal) { s++; d = addDays(d, -1); } else break;
  }
  return s >= 14 ? s + m.streakBase : s;
}

/* ---------------- points & leagues ---------------- */
/** Daily points: 1 per 50ml (capped at 120% of goal) + 20 for hitting the goal. */
export function dayPoints(ml, goal) {
  if (!ml) return 0;
  return Math.floor(Math.min(ml, goal * 1.2) / 50) + (ml >= goal ? 20 : 0);
}
export function memberWeekPoints(m, now = new Date()) {
  const s = startOfWeek(now);
  let pts = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(s, i);
    if (d > now) break;
    const x = memberDay(m, d, now);
    pts += dayPoints(x.ml, x.goal);
  }
  return pts;
}
/** 19 rivals for this week's league, chosen per (week, tier). */
export function leagueRivals(tier, now = new Date()) {
  const wk = dayKey(startOfWeek(now));
  const r = rng(`league|${wk}|${tier}`);
  const ids = MEMBERS.map((m) => m.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  // higher tiers have more diligent rivals
  const boost = tier * 0.04;
  return ids.slice(0, 19).map((id) => {
    const m = getMember(id);
    return { ...m, points: Math.round(memberWeekPoints(m, now) * (0.9 + boost + r() * 0.15)) };
  });
}

/* ---------------- friends ---------------- */
export function suggestions(excludeIds = []) {
  const ex = new Set(excludeIds);
  return MEMBERS.filter((m) => !ex.has(m.id)).slice(0, 40);
}
export function findByCodeOrHandle(q) {
  const s = String(q || '').trim().toLowerCase().replace(/^@/, '');
  if (!s) return null;
  return MEMBERS.find((m) => m.handle === s || memberCode(m) === s.toUpperCase().replace(/^SIP-?/, '')) || null;
}
export function memberCode(m) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = hashStr(m.id + 'code'), s = '';
  for (let i = 0; i < 5; i++) { s += chars[h % chars.length]; h = Math.floor(h / chars.length) + 7 * i; }
  return s;
}
/** Simulated friends sometimes splash you back. */
export function splashBackChance(id) { return (hashStr(id + dayKey()) % 100) < 35; }
