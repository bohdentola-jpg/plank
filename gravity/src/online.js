// Online League pages: find a game, wait in the lobby, play, keep a record.
import { STADIUMS } from './stadiums.js';
import { TEAMS } from './teams.js';
import { Session, RoomLink, RtcLink, room, openGames, canRtc, newCode, cleanName, MAX_PLAYERS } from './net.js';
import { sheet, btn, seg, teamCard, esc } from './ui.js';
import { records, saveOpts } from './career.js';
import { FULL, STREET, TEAM_IDS, cyc, stadiumGrid, eight } from './main.js';

const DIV = ['Backyard', 'Bronze', 'Silver', 'Gold', 'Orbit'];
const rec = () => records.get().net || { w: 0, l: 0, p: 0 };
const standing = () => { const r = rec(), d = Math.min(4, r.p / 6 | 0); return `<div class="facts"><div><b>${DIV[d]}</b><span>division</span></div><div><b>${r.w}-${r.l}</b><span>record</span></div><div><b>${d < 4 ? 6 - r.p % 6 : r.p}</b><span>${d < 4 ? 'points to move up' : 'points'}</span></div></div>`; };

export function onlinePage(app) {
  let ns, state = 'look', games = [], t = 0, err = '', code = '', name = app.opts.nick || 'Player', invite = '', reply = '', mode = '';
  const nick = () => { app.opts.nick = cleanName(name); saveOpts(app.opts); return app.opts.nick; };
  room().then((n) => { ns = n; state = n ? 'room' : canRtc() ? 'rtc' : 'none'; if (app.ui.top === page) app.ui.draw(true); });
  const fail = (e) => { err = e?.message || 'That did not work.'; app.ui.draw(); };
  const host = async () => { try { if (ns) { const c = newCode(), l = await RoomLink.open(c); lobby(app, new Session(l, true, nick()), c); } else { lobby(app, new Session(new RtcLink(), true, nick()), ''); } } catch (e) { fail(e); } };
  const join = async (c) => { c = c.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) return fail({ message: 'Game codes are four letters.' }); try { const l = await RoomLink.open(c); lobby(app, new Session(l, false, nick()), c); } catch (e) { fail(e); } };
  const page = {
    html: () => sheet('Online League', `<p class="blurb">Up to four players, any sides you like. The computer fills the other spots.</p>${standing()}<label class="f"><span>Your name</span><input id="nick" data-in="nick" maxlength="16" value="${esc(name)}" autocomplete="off" spellcheck="false"></label>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}${
      state === 'look' ? '<p class="blurb">Looking for a connection.</p>' : state === 'room' ? `<div class="pick"><div class="line"><div><b>Host a game</b><span>Friends join from this same page</span></div>${btn('host', 'Host', 'pri')}</div>${games.map((g) => `<div class="line"><div><b>${esc(g.name)}</b><span>${esc(g.what)}, ${g.n} of ${MAX_PLAYERS} in</span></div>${btn('join:' + g.code, 'Join', '', g.n >= MAX_PLAYERS ? 'disabled' : '')}</div>`).join('') || '<p class="blurb">Nobody else is hosting right now.</p>'}</div><label class="f"><span>Have a code?</span><div class="inl"><input id="gcode" data-in="code" maxlength="4" value="${esc(code)}" autocomplete="off" autocapitalize="characters" spellcheck="false">${btn('jcode', 'Join')}</div></label><small>Friends need to be able to open this page. Its owner can share it with them.</small>`
      : state === 'rtc' ? (mode === 'join' ? `<label class="f"><span>Paste your friend's invite</span><textarea id="inv" data-in="inv" rows="4" spellcheck="false">${esc(invite)}</textarea></label>${reply ? `<label class="f"><span>Send this reply back to them</span><textarea id="rep" rows="4" readonly>${esc(reply)}</textarea></label><div class="row">${btn('copy', 'Copy reply', 'pri')}</div><p class="blurb">You will drop into the lobby once they paste it.</p>` : `<div class="row">${btn('answer', 'Make my reply', 'pri')}</div>`}` : `<div class="pick"><div class="line"><div><b>Host a game</b><span>Swap one code with each friend, directly</span></div>${btn('host', 'Host', 'pri')}</div><div class="line"><div><b>Join a friend</b><span>Paste the invite they sent you</span></div>${btn('jrtc', 'Join')}</div></div>`)
      : '<p class="blurb">This page cannot reach other players here. If you were sent a link, sign in to the account it was shared with and open it again. Split screen works everywhere: it is under Quick play.</p>'}`),
    focus: '.pri', back: () => { link?.close(); app.ui.stack.pop(); app.title(); },
    input: { nick: (v) => { name = v; }, code: (v) => { code = v; }, inv: (v) => { invite = v; } }, submit: () => { if (document.activeElement?.id === 'gcode') join(code); else document.activeElement?.blur(); },
    live: (dt) => { if (ns && (t -= dt) <= 0) { t = 1; const g = openGames(ns), k = JSON.stringify(g); if (k !== page.k) { page.k = k; games = g; app.ui.draw(); } } if (link && link.peers().some((p) => p.id === 'host')) { const l = link; link = null; lobby(app, new Session(l, false, nick()), ''); } },
    acts: { host, join, jcode: () => join(code), jrtc: () => { mode = 'join'; app.ui.draw(true); }, answer: async () => { try { err = ''; link?.close(); link = new RtcLink(); reply = await link.join(invite); app.ui.draw(); } catch { link = null; fail({ message: 'That invite did not read properly. Copy the whole thing and try again.' }); } }, copy: (v, el) => copy(reply, el) },
  }; let link = null; return page;
}
const copy = (s, el) => { navigator.clipboard?.writeText(s).then(() => { el.textContent = 'Copied'; }, () => { el.textContent = 'Select it and copy'; }); };

function lobby(app, s, code) {
  app.session = s; let inv = '', rep = '', err = '', k = ''; const C = s.cfg, rtc = s.link instanceof RtcLink, S = () => STADIUMS[s.cfg.stadium];
  const list = () => s.cfg.mode === 'street' ? [...STREET, ...FULL] : FULL, start = () => { if (C.mode === 'lts') { C.stadium = 'crown'; C.teams = eight(C.teams[0]); } s.begin(); s.link.advertise(null); go(app, s); };
  const what = { downs: '5 on 5', street: '3 on 3', lts: 'Last Team Standing' }; let shown = 'marble';
  const seats = () => { const n = s.sides, T = s.cfg.teams; return `<ul class="seats">${s.slots.map((p, i) => `<li style="--c:${TEAMS[T[p.team]]?.uni.a || '#8f7af0'}"><b>${esc(p.name)}</b><span>${n > 2 ? `Team ${p.team + 1}` : TEAMS[T[p.team]]?.name || ''}</span>${(s.host ? i === 0 : i === s.mine) ? btn('side', 'Switch side') : ''}</li>`).join('')}${s.slots.length < MAX_PLAYERS ? `<li class="open"><span>${MAX_PLAYERS - s.slots.length} open ${s.slots.length === 3 ? 'spot' : 'spots'}</span></li>` : ''}</ul>`; };
  app.ui.only({ back: () => { s.close(); app.session = null; app.title(); app.ui.go(onlinePage(app)); }, focus: '.pri',
    html: () => sheet('Lobby', `${code ? `<div class="code"><span>Game code</span><b>${code}</b></div>` : ''}${seats()}${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}${rtc && s.host && s.slots.length < MAX_PLAYERS ? (inv ? `<label class="f"><span>1. Send this invite to one friend</span><textarea id="inv" rows="3" readonly>${esc(inv)}</textarea></label><div class="row">${btn('cinv', 'Copy invite')}</div><label class="f"><span>2. Paste their reply</span><textarea id="rep" data-in="rep" rows="3" spellcheck="false">${esc(rep)}</textarea></label><div class="row">${btn('acc', 'Let them in')}</div>` : `<div class="row">${btn('inv', 'Invite a friend')}</div>`) : ''}${
      s.host ? `${seg('Game', 'mode', C.mode, [['downs', '5 on 5'], ['street', '3 on 3'], ['lts', 'Last Team Standing']])}${C.mode === 'lts' ? '' : `${stadiumGrid(list(), C.stadium)}<div class="versus">${teamCard(TEAMS[C.teams[0]], 'ta', 'Home')}${teamCard(TEAMS[C.teams[1]], 'tb', 'Away', 1)}</div>`}${seg('Computer players', 'd', C.diff, [[0.3, 'Easy'], [0.6, 'Fair'], [0.9, 'Mean']])}` : `<p class="blurb"><b>${what[s.cfg.mode]}${s.cfg.mode === 'lts' ? '' : ` at ${S().name}`}.</b> ${s.hd ? 'Waiting for the host to start.' : 'Connecting to the host.'}</p>`}`, s.host ? btn('start', s.slots.length > 1 ? 'Start' : 'Start without waiting', 'pri big') : ''),
    input: { rep: (v) => { rep = v; } },
    live: (dt) => { const r = s.poll(dt); if (r === 'start') return go(app, s); if (r === 'lost') return app.netLost(s.hd ? 'The host left.' : 'Nobody is hosting that game.'); const q = JSON.stringify([s.slots.map((p) => [p.name, p.team]), s.cfg, !!s.hd]); if (q !== k) { k = q; app.ui.draw(); } if (s.host && !rtc) { const a = JSON.stringify({ code, name: s.name, what: what[C.mode] + (C.mode === 'lts' ? '' : ' at ' + S().name), n: s.slots.length }); if (a !== s.ad) { s.ad = a; s.link.advertise(JSON.parse(a)); } } },
    acts: { side: () => s.switchSide(), mode: (m) => { if (C.mode === 'lts') { C.stadium = shown; C.teams = C.teams.slice(0, 2); } C.mode = m; if (m === 'lts') { shown = C.stadium; C.stadium = 'crown'; C.teams = eight(C.teams[0]); } else if (m === 'downs' && !FULL.includes(C.stadium)) C.stadium = 'marble'; }, st: (v) => { C.stadium = v; }, ta: (d) => { C.teams[0] = cyc(TEAM_IDS, C.teams[0], +d, C.teams[1]); }, tb: (d) => { C.teams[1] = cyc(TEAM_IDS, C.teams[1], +d, C.teams[0]); }, d: (v) => { C.diff = +v; }, start,
      inv: async () => { try { inv = await s.link.invite(); } catch { err = 'This browser would not open a connection.'; } app.ui.draw(); }, cinv: (v, el) => copy(inv, el), acc: async () => { try { await s.link.accept(rep); inv = rep = err = ''; } catch { err = 'That reply did not read properly. Ask them to copy it again.'; } app.ui.draw(); } } });
}
function go(app, s) {
  const cfg = s.matchCfg(), me = cfg.humans.find((h) => !h.remote); if (!me) return app.netLost('That game started without a seat for you.');
  const leave = () => { s.close(); app.session = null; app.title(); };
  app.play({ ...cfg, quit: leave, quitLabel: 'Leave the game' }, (m) => {
    const w = m.mode === 'lts' ? m.place[0] : m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1, won = w === me.team, others = new Set(cfg.humans.map((h) => h.team)).size > 1; if (others && w >= 0) { const q = records.get(), r = q.net || { w: 0, l: 0, p: 0 }; won ? r.w++ : r.l++; r.p = Math.max(0, r.p + (won ? 3 : -1)); q.net = r; records.set(q); }
    const back = () => { if (s.host) s.finish(); else s.t = 'lobby'; const c = s.link.code || ''; app.attract(); lobby(app, s, c); }; app.results(m, { me: me.team, sub: others ? '' : 'Everyone was on one side, so this one does not count toward your record.', buttons: [['lob', 'Back to the lobby'], ['out', 'Leave']], back: leave, acts: { lob: back, out: leave } });
  });
}
export function netLost(app, why) { app.session?.close(); app.session = null; app.title(); app.ui.go({ cls: 'dim', html: () => `<section class="result l"><h2>Disconnected</h2><p>${esc(why)}</p><div class="row">${btn('back', 'OK', 'pri')}</div></section>` }); }
