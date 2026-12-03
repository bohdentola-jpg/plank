// Theme resolution (auto/light/dark + accent colors).
import { ACCENTS } from './catalog.js';

export function resolveDark(settings) {
  const mode = settings?.theme || 'auto';
  return mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
}
export function applyTheme(settings) {
  const root = document.documentElement;
  const dark = resolveDark(settings);
  root.dataset.theme = dark ? 'dark' : 'light';
  const acc = ACCENTS[settings?.accent] || ACCENTS.ocean;
  root.style.setProperty('--accent', acc.a);
  root.style.setProperty('--accent-2', acc.b);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#050E1C' : '#F2F7FD'));
  try { localStorage.setItem('sip.theme', JSON.stringify({ theme: settings?.theme || 'auto', accent: settings?.accent || 'ocean' })); } catch {}
}
