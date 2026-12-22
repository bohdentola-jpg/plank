// Introduces players to each other. A host opens a room and gets a four-letter code; friends leave a
// connection offer under that code; the host collects it and leaves an answer. After that the browsers
// talk directly and this is no longer involved. `db` is any store with get, set, del and list.
export const VERSION = 4, STALE = 150e3;
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', rand = (n, set) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => set[v % set.length]).join('');
const CODE = /^[B-Z]{4}$/, ID = /^[a-zA-Z0-9]{8,40}$/, sdp = (o) => typeof o === 'string' && o.startsWith('v=0') && o.length < 20000;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const no = (error, status = 400) => reply({ error }, status);

export function iceServers(env) {
  const l = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  if (env.TURN_URLS) l.push({ urls: env.TURN_URLS.split(',').map((s) => s.trim()), username: env.TURN_USERNAME || '', credential: env.TURN_CREDENTIAL || '' });
  return l;
}
export async function handle(req, db, env = {}, now = Date.now()) {
  if (req.method !== 'POST') return no('POST only', 405);
  const text = await req.text(); if (text.length > 30000) return no('Too big', 413); let m; try { m = JSON.parse(text); } catch { return no('Not JSON'); } if (!m || typeof m !== 'object') return no('Not JSON');
  if (m.v !== VERSION) return no('Your game is out of date. Refresh the page.', 409);
  if (m.do === 'open') { for (let i = 0; i < 8; i++) { const code = rand(4, LETTERS), secret = rand(24, 'abcdefghijkmnpqrstuvwxyz23456789'); if (await db.set('r/' + code, { secret, at: now }, true)) return reply({ code, secret, ice: iceServers(env) }); } return no('Could not find a free code. Try again.', 503); }
  if (typeof m.code !== 'string' || !CODE.test(m.code)) return no('Codes are four letters.'); const room = await db.get('r/' + m.code);
  if (m.do === 'poll' || m.do === 'answer' || m.do === 'close') {
    if (!room || room.secret !== m.secret) return no('That room is not yours.', 403);
    if (m.do === 'close') { await db.del('r/' + m.code); return reply({ ok: 1 }); }
    if (m.do === 'answer') { if (typeof m.id !== 'string' || !ID.test(m.id) || !(m.refuse || sdp(m.answer))) return no('Bad answer'); await db.set(`a/${m.code}/${m.id}`, { answer: m.answer, refuse: m.refuse && String(m.refuse).slice(0, 80), at: now }); await db.del(`k/${m.code}/${m.id}`); return reply({ ok: 1 }); }
    if (now - room.at > 45e3) await db.set('r/' + m.code, { ...room, at: now }); const keys = (await db.list(`k/${m.code}/`)).slice(0, 8), l = await Promise.all(keys.map(async (k) => ({ id: k.split('/')[2], ...(await db.get(k)) })));
    return reply({ knocks: l.filter((k) => k.offer) });
  }
  if (!room || now - room.at > STALE) return no('No lift is running under that code.', 404);
  if (m.do === 'look') return reply({ ok: 1, ice: iceServers(env) });
  if (typeof m.id !== 'string' || !ID.test(m.id)) return no('Bad id');
  if (m.do === 'knock') { if (!sdp(m.offer) || !ID.test(m.who || '')) return no('Bad offer'); if ((await db.list(`k/${m.code}/`)).length > 12) return no('Too many people at the door. Try again.', 429); await db.set(`k/${m.code}/${m.id}`, { offer: m.offer, who: m.who, name: String(m.name || '').slice(0, 14), hat: String(m.hat || '').slice(0, 10), at: now }); return reply({ ok: 1 }); }
  if (m.do === 'wait') { const k = `a/${m.code}/${m.id}`, a = await db.get(k); if (a) await db.del(k); return reply(a ? (a.refuse ? { refuse: a.refuse } : { answer: a.answer }) : {}); }
  return no('Unknown request');
}
// Clears out rooms nobody closed.
export async function sweep(db, now = Date.now()) { let n = 0; for (const [p, age] of [['r/', 36e5], ['k/', 6e5], ['a/', 6e5]]) for (const k of await db.list(p)) { const v = await db.get(k); if (!v || now - v.at > age) { await db.del(k); n++; } } return n; }
export function memoryStore() { const m = new Map(); return { m, get: async (k) => structuredClone(m.get(k)) ?? null, set: async (k, v, fresh) => { if (fresh && m.has(k)) return false; m.set(k, structuredClone(v)); return true; }, del: async (k) => { m.delete(k); }, list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)) }; }
export function blobStore(s) { return { get: (k) => s.get(k, { type: 'json' }), set: async (k, v, fresh) => { const r = await s.setJSON(k, v, fresh ? { onlyIfNew: true } : {}); return !fresh || r.modified; }, del: (k) => s.delete(k), list: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key) }; }
