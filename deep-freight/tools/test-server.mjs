// The room server against both stores: node tools/test-server.mjs
import { handle, memoryStore, blobStore, sweep, VERSION as v } from '../netlify/lib/room.mjs'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
async function suite(name, db) {
  const go = async (m, now) => { const r = await handle(new Request('http://x', { method: 'POST', body: JSON.stringify({ v, ...m }) }), db, { TURN_URLS: 'turn:t.example:3478', TURN_USERNAME: 'u', TURN_CREDENTIAL: 'c' }, now); return { s: r.status, ...(await r.json()) }; };
  const h = await go({ do: 'open' }), offer = 'v=0\r\noffer', id = 'abcdefgh1234', who = 'someone12345'; ok(name + ' opens a room', /^[A-Z]{4}$/.test(h.code) && h.ice.length === 2);
  ok(name + ' unknown code', (await go({ do: 'look', code: 'ZZZZ' })).s === 404); ok(name + ' bad input refused', (await go({ do: 'knock', code: h.code, id: '../x', offer })).s === 400 && (await go({ do: 'look', code: '../a' })).s === 400 && (await go({ do: 'open', v: 1 })).s === 409);
  ok(name + ' knock', (await go({ do: 'knock', code: h.code, id, who, offer, name: 'Sam' })).ok === 1); ok(name + ' strangers cannot collect knocks', (await go({ do: 'poll', code: h.code, secret: 'nope' })).s === 403);
  const p = await go({ do: 'poll', code: h.code, secret: h.secret }); ok(name + ' host sees the knock', p.knocks.length === 1 && p.knocks[0].offer === offer && p.knocks[0].name === 'Sam'); ok(name + ' nothing yet', !(await go({ do: 'wait', code: h.code, id })).answer);
  await go({ do: 'answer', code: h.code, secret: h.secret, id, answer: 'v=0\r\nanswer' }); ok(name + ' answer arrives once', (await go({ do: 'wait', code: h.code, id })).answer === 'v=0\r\nanswer' && !(await go({ do: 'wait', code: h.code, id })).answer && !(await go({ do: 'poll', code: h.code, secret: h.secret })).knocks.length);
  ok(name + ' abandoned room goes quiet', (await go({ do: 'look', code: h.code }, Date.now() + 2e5)).s === 404); ok(name + ' sweep clears it', (await sweep(db, Date.now() + 4e6)) >= 1 && (await go({ do: 'look', code: h.code })).s === 404);
}
await suite('memory', memoryStore());
const { BlobsServer } = await import('@netlify/blobs/server'), { getStore } = await import('@netlify/blobs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'df-')), srv = new BlobsServer({ directory: dir, token: 't' }), { port } = await srv.start();
await suite('blobs', blobStore(getStore({ name: 'deep-freight', siteID: 's', token: 't', edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, consistency: 'strong' }))); await srv.stop(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
