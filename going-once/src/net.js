// Online party play over WebRTC (PeerJS). The host's browser is the source of
// truth; everyone else sends taps and draws whatever state the host sends back.
let loading = null;
function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!loading) {
    loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/peerjs.min.js';
      s.onload = () => (window.Peer ? res(window.Peer) : rej(new Error('Online play isn\'t available here. Same-device mode works anywhere.')));
      s.onerror = () => {
        loading = null;
        rej(new Error('Online play isn\'t available here. Same-device mode works anywhere.'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

// ?peer=host:port points at a self-hosted PeerJS server (handy for testing)
function peerOpts() {
  const q = new URLSearchParams(location.search).get('peer');
  const base = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
  if (!q) return base;
  const [host, port] = q.split(':');
  return { ...base, host, port: Number(port || 9000), path: '/', secure: false, config: { iceServers: [] } };
}

export function webrtcOK() {
  return typeof RTCPeerConnection !== 'undefined';
}

const PREFIX = 'going-once-party-v1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function makeCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += LETTERS[Math.floor(Math.random() * LETTERS.length)];
  return s;
}

function openPeer(Peer, id) {
  return new Promise((res, rej) => {
    let opened = false;
    const peer = id ? new Peer(id, peerOpts()) : new Peer(peerOpts());
    const to = setTimeout(() => {
      if (opened) return;
      peer.destroy();
      rej(Object.assign(new Error('Couldn\'t reach the matchmaking server.'), { type: 'timeout' }));
    }, 12000);
    peer.on('open', () => {
      opened = true;
      clearTimeout(to);
      res(peer);
    });
    peer.on('error', (e) => {
      if (opened) {
        peer.__onError?.(e);
        return;
      }
      clearTimeout(to);
      peer.destroy();
      rej(e);
    });
  });
}

// Make a room. Returns { code, send(id, msg), broadcast(msg), drop(id), close() }
export async function hostRoom({ onJoin, onMsg, onLeave }) {
  const Peer = await loadPeer();
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = makeCode();
    let peer;
    try {
      peer = await openPeer(Peer, PREFIX + code);
    } catch (e) {
      if (e.type === 'unavailable-id') continue;
      throw friendly(e);
    }
    const conns = new Map();
    peer.on('connection', (c) => {
      c.on('open', () => {
        conns.set(c.peer, c);
        onJoin?.(c.peer);
      });
      c.on('data', (d) => onMsg?.(c.peer, d));
      c.on('close', () => {
        conns.delete(c.peer);
        onLeave?.(c.peer);
      });
      c.on('error', () => {});
    });
    peer.on('disconnected', () => {
      try { peer.reconnect(); } catch { /* gone for good */ }
    });
    return {
      code,
      send(id, msg) {
        const c = conns.get(id);
        if (c?.open) c.send(msg);
      },
      broadcast(msg) {
        for (const c of conns.values()) if (c.open) c.send(msg);
      },
      drop(id) {
        conns.get(id)?.close();
      },
      close() {
        for (const c of conns.values()) c.close();
        peer.destroy();
      },
    };
  }
  throw new Error('Couldn\'t get a room code. Try again.');
}

// Join a room by its 4-letter code. Returns { send(msg), close() }
export async function joinRoom(code, { onMsg, onClose }) {
  const Peer = await loadPeer();
  let peer;
  try {
    peer = await openPeer(Peer, null);
  } catch (e) {
    throw friendly(e);
  }
  return new Promise((res, rej) => {
    let ok = false;
    const c = peer.connect(PREFIX + code.toUpperCase().trim(), { reliable: true });
    const to = setTimeout(() => {
      if (ok) return;
      peer.destroy();
      rej(new Error('Nobody answered with that code.'));
    }, 15000);
    c.on('open', () => {
      ok = true;
      clearTimeout(to);
      res({
        send: (m) => c.open && c.send(m),
        close: () => {
          c.close();
          peer.destroy();
        },
      });
    });
    c.on('data', (d) => onMsg?.(d));
    c.on('close', () => ok && onClose?.());
    peer.__onError = (e) => {
      if (!ok) {
        clearTimeout(to);
        peer.destroy();
        rej(e.type === 'peer-unavailable' ? new Error('No party with that code.') : friendly(e));
      } else onClose?.();
    };
  });
}

function friendly(e) {
  if (e.type === 'browser-incompatible') return new Error('This browser can\'t do online play here. Try same-device mode.');
  if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'timeout') return new Error('Couldn\'t reach the matchmaking server. Online play needs the open internet — try same-device mode.');
  return new Error(e.message || 'Something went wrong with the connection.');
}
