// Settings and saves in localStorage, with an in-memory fallback when storage is blocked.
const mem = {}; const P = globalThis.document?.documentElement.dataset.save || 'brooks27.'; // each game page keeps its own saves
export const store = {
  get(k) { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { delete mem[k]; try { localStorage.removeItem(P + k); } catch { /* blocked */ } },
};
export const settings = { cam: 'field', gfx: 2, diff: 1, quarter: 240, hints: true, replays: true, slowmo: true, autosprint: false, sfx: .8, crowd: .7, music: .35, voice: false, handle: '', ...(store.get('settings') || {}), save() { const { save, ...o } = this; store.set('settings', o); } };
