// Reminders: system notifications (while Sip is running), the app-icon badge,
// and an .ics calendar of Dewey's threats for reminders that work even when Sip is closed.
import { getState, derive } from './store.js';
import { hydrationStatus } from './hydration.js';
import { NUDGES } from './dewey.js';
import { parseHM, fmtVol, rng, pick, download, dayKey } from './util.js';

export const notifSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const notifPermission = () => (notifSupported() ? Notification.permission : 'unsupported');

export async function requestNotifications() {
  if (!notifSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

async function show(title, body, tag = 'sip-reminder') {
  if (notifPermission() !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: './' } });
  } catch {
    try { new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch {}
  }
}

const EVERY = { chill: 150, persistent: 100, unhinged: 60 }; // minutes between nudges when behind
let timer = null;

/** Re-plan the next in-app reminder. Call whenever data changes or the app regains focus. */
export function planReminders() {
  clearTimeout(timer);
  const { data } = getState();
  if (!data || !data.settings.notifications || notifPermission() !== 'granted') return;
  const strict = data.settings.strictness;
  const gap = EVERY[strict] || 100;
  const d = derive(data, Date.now());
  const last = d.lastDrinkAt || Date.now() - gap * 60000;
  let next = Math.max(Date.now() + 60000, last + gap * 60000);
  const status = hydrationStatus({ intake: d.todayMl, goal: data.goal, profile: data.profile, lastDrinkAt: d.lastDrinkAt, now: new Date(next) });
  if (status.asleep || status.pct >= 1) return;
  const delay = next - Date.now();
  if (delay > 2 ** 31 - 1) return;
  timer = setTimeout(() => {
    const s = getState();
    if (!s.data) return;
    const dd = derive(s.data, Date.now());
    const st = hydrationStatus({ intake: dd.todayMl, goal: s.data.goal, profile: s.data.profile, lastDrinkAt: dd.lastDrinkAt });
    if (st.behind > 0 && !st.asleep && document.visibilityState !== 'visible') {
      const [title, body] = pick(NUDGES[strict] || NUDGES.persistent, rng(Date.now()));
      show(title, `${body} (${fmtVol(st.behind, s.data.settings.units)} behind)`);
    }
    planReminders();
  }, delay);
}

export async function testNotification() {
  const strict = getState().data?.settings.strictness || 'persistent';
  const [title, body] = pick(NUDGES[strict], rng(Date.now()));
  await show(title, body, 'sip-test');
}

/** App-icon badge = glasses (250 ml) left today. Supported on installed web apps (iOS 16.4+, Chrome). */
export function updateBadge() {
  const { data } = getState();
  if (!('setAppBadge' in navigator)) return;
  try {
    if (!data) return navigator.clearAppBadge();
    const d = derive(data, Date.now());
    const left = Math.ceil(Math.max(0, data.goal.target - d.todayMl) / 250);
    if (left > 0 && data.settings.notifications) navigator.setAppBadge(left);
    else navigator.clearAppBadge();
  } catch {}
}

/* ---------------- calendar reminders ---------------- */
function icsDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
}
const esc = (s) => String(s).replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');

/** Times (minutes of day) for reminders between wake and an hour before bed. */
export function reminderTimes(profile, strictness = 'persistent') {
  const wake = parseHM(profile.wake || '07:00');
  let sleep = parseHM(profile.sleep || '23:00');
  if (sleep <= wake) sleep += 1440;
  const gap = EVERY[strictness] || 100;
  const out = [];
  for (let t = wake + 45; t <= sleep - 60; t += gap) out.push(Math.round(t / 5) * 5 % 1440);
  return out;
}

export function buildICS(profile, strictness = 'persistent') {
  const times = reminderTimes(profile, strictness);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sip//Hydration Reminders//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Sip · Dewey', 'X-APPLE-CALENDAR-COLOR:#1E6BFF'];
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const pool = NUDGES[strictness] || NUDGES.persistent;
  const stamp = icsDate(new Date());
  times.forEach((m, i) => {
    const d = new Date(start);
    d.setHours(Math.floor(m / 60), m % 60, 0, 0);
    const end = new Date(d.getTime() + 5 * 60000);
    const [title, body] = pool[i % pool.length];
    lines.push(
      'BEGIN:VEVENT',
      `UID:sip-${dayKey()}-${i}@sip.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDate(d)}`,
      `DTEND:${icsDate(end)}`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:${esc('💧 ' + title)}`,
      `DESCRIPTION:${esc(body + '\nLog it in Sip.')}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title + ' — ' + body)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadICS(profile, strictness) {
  download('sip-reminders.ics', buildICS(profile, strictness), 'text/calendar');
}
