// Boot: restore session, render, play the launch floosh, register the service worker.
import { html, render } from '../vendor/preact.js';
import { App } from './app.js';
import { applyTheme } from './theme.js';
import { restoreSession, bumpLaunches, getState, setState, addDrink, derive } from './store.js';
import { settleLeague } from './screens/social.js';
import { planReminders, updateBadge } from './notify.js';
import { toast } from './ui.js';
import { fmtVol, dayKey } from './util.js';

const params = new URLSearchParams(location.search);
const signedIn = restoreSession();
applyTheme(getState().data?.settings);

render(html`<${App} />`, document.getElementById('app'));

// Launch animation: the full floosh on first launch each day (or when signed out), a quick one otherwise.
const launches = bumpLaunches();
let lastDay = null;
try { lastDay = localStorage.getItem('sip.lastLaunchDay'); localStorage.setItem('sip.lastLaunchDay', dayKey()); } catch {}
const short = signedIn && lastDay === dayKey() && launches > 1;
const splashDone = import('./splash.js')
  .then((m) => m.playSplash({ short }))
  .catch((e) => console.warn('[sip] splash skipped', e));

// Keep time-based UI (pace, Dewey's mood) fresh.
setInterval(() => setState({ now: Date.now() }), 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { setState({ now: Date.now() }); planReminders(); updateBadge(); }
});

// Install prompt (Chrome / Edge / Android).
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); setState({ install: e }); });
addEventListener('appinstalled', () => { setState({ install: null }); toast('Sip installed. Find it on your Home Screen.', { icon: 'check' }); });

// Weekly league settlement + home-screen shortcut (?add=250) + invite links.
if (signedIn) settleLeague();
splashDone.then(() => {
  const s = getState();
  const add = Number(params.get('add'));
  if (add > 0 && s.data?.onboarded) {
    addDrink(add, 'water');
    toast(`+${fmtVol(add, s.data.settings.units)} logged from your Home Screen`, { icon: 'drop' });
  }
  if (params.get('invite') && !s.account) {
    setTimeout(() => toast(`You were invited with code SIP-${params.get('invite').toUpperCase()} — create an account to join.`, { icon: 'users', duration: 5000 }), 400);
  }
  if (params.has('add') || params.has('invite') || params.has('source')) history.replaceState(null, '', location.pathname);
});

// Service worker: offline support + notifications.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('[sip] SW registration failed', e));
  });
  navigator.serviceWorker.addEventListener?.('message', (e) => {
    if (e.data?.type === 'sip-update') toast('Sip was updated.', { icon: 'sparkle', action: { label: 'Reload', fn: () => location.reload() }, duration: 8000 });
  });
}

// Expose a tiny debug handle in the console.
window.sip = { getState, derive };
