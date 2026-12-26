#!/usr/bin/env python3
"""EMBERLINE server: serves the game and relays online matches.

    python server.py            this computer only
    python server.py --lan      let others on your network join
    python server.py 9000       choose a port

Needs nothing but Python 3.8 or newer.
"""
import asyncio, base64, hashlib, json, mimetypes, os, re, secrets, socket, struct, sys, time, webbrowser
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = os.path.realpath(os.path.dirname(os.path.abspath(__file__)))
if '-h' in sys.argv or '--help' in sys.argv:
    sys.exit(__doc__)
LAN = '--lan' in sys.argv
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8090)
SEATS, MAX_MSG, MAX_ROOMS, RATE = 16, 16384, 200, 120  # players, bytes, rooms, messages per second
TYPES = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json'}
SERVED = ('index.html', 'styles.css', 'src/', 'vendor/', 'img/')
rooms = {}


def http(code, body=b'', kind='text/plain'):
    names = {200: 'OK', 400: 'Bad Request', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 503: 'Busy'}
    return (f'HTTP/1.1 {code} {names[code]}\r\nContent-Type: {kind}\r\nContent-Length: {len(body)}\r\n'
            'Cache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n').encode() + body


def static(path):
    rel = unquote(path).lstrip('/') or 'index.html'
    full = os.path.realpath(os.path.join(ROOT, rel))
    inside = full.startswith(ROOT + os.sep)
    rel = os.path.relpath(full, ROOT).replace(os.sep, '/') if inside else ''
    if not any(rel == s or (s.endswith('/') and rel.startswith(s)) for s in SERVED) or not os.path.isfile(full):
        return http(404, b'Not found')
    ext = os.path.splitext(full)[1].lower()
    with open(full, 'rb') as f:
        return http(200, f.read(), TYPES.get(ext) or mimetypes.guess_type(full)[0] or 'application/octet-stream')


def frame(data, op=1):
    n = len(data)
    head = bytes([128 | op]) + (bytes([n]) if n < 126 else b'\x7e' + struct.pack('>H', n) if n < 65536 else b'\x7f' + struct.pack('>Q', n))
    return head + data


async def read_frame(r):
    """One whole message -> (opcode, bytes); raises when the peer is gone or misbehaves."""
    out, first = b'', None
    while True:
        a, b = await r.readexactly(2)
        op, n = a & 15, b & 127
        if not b & 128:
            raise ConnectionError('unmasked frame')
        if n == 126:
            n = struct.unpack('>H', await r.readexactly(2))[0]
        elif n == 127:
            n = struct.unpack('>Q', await r.readexactly(8))[0]
        if n + len(out) > MAX_MSG:
            raise ConnectionError('message too large')
        mask = await r.readexactly(4)
        raw = await r.readexactly(n)
        key = (mask * (n // 4 + 1))[:n]
        data = (int.from_bytes(raw, 'big') ^ int.from_bytes(key, 'big')).to_bytes(n, 'big') if n else b''
        if op >= 8:
            return op, data
        first = first if first is not None else op
        out += data
        if a & 128:
            return first, out


def post(w, obj):
    # A player who cannot keep up misses snapshots rather than stalling the room
    if not w.is_closing() and w.transport.get_write_buffer_size() < 400_000:
        w.write(frame(json.dumps(obj, separators=(',', ':')).encode()))


async def play(r, w, headers, query):
    origin, host = headers.get('origin', ''), headers.get('host', '')
    code = re.sub(r'[^A-Z0-9]', '', (query.get('room') or [''])[0].upper())[:8]
    key = headers.get('sec-websocket-key', '')
    if not key or not code:
        return w.write(http(400, b'Bad request'))
    if origin and urlsplit(origin).netloc != host:
        return w.write(http(403, b'Wrong origin'))
    if code not in rooms and len(rooms) >= MAX_ROOMS:
        return w.write(http(503, b'Too many rooms'))
    accept = base64.b64encode(hashlib.sha1((key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
    w.write(f'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n'.encode())
    room = rooms.setdefault(code, {})
    if len(room) >= SEATS:
        post(w, {'t': 'full'})
        return await w.drain()
    me = 'p' + secrets.token_hex(4)
    room[me] = w
    post(w, {'t': 'id', 'id': me})
    count, since = 0, time.monotonic()
    try:
        while True:
            op, data = await asyncio.wait_for(read_frame(r), 40)
            if op == 8:
                break
            if op == 9:
                w.write(frame(data, 10))
            if op != 1:
                continue
            now = time.monotonic()
            if now - since > 1:
                count, since = 0, now
            count += 1
            if count > RATE:
                continue
            m = json.loads(data)
            if isinstance(m, dict) and m.get('t') in ('s', 'e'):
                for k, peer in list(room.items()):
                    if k != me:
                        post(peer, {'t': m['t'], 'id': me, 'd': m.get('d')})
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError, ValueError, RecursionError):
        pass
    finally:
        room.pop(me, None)
        for peer in room.values():
            post(peer, {'t': 'bye', 'id': me})
        if not room and rooms.get(code) is room:
            del rooms[code]


async def client(r, w):
    try:
        head = (await asyncio.wait_for(r.readuntil(b'\r\n\r\n'), 10)).decode('latin-1').split('\r\n')
        method, target, _ = head[0].split(' ', 2)
        headers = {k.strip().lower(): v.strip() for k, _, v in (h.partition(':') for h in head[1:] if h)}
        url = urlsplit(target)
        if url.path == '/ws' and headers.get('upgrade', '').lower() == 'websocket':
            await play(r, w, headers, parse_qs(url.query))
        elif method != 'GET':
            w.write(http(405, b'Method not allowed'))
        elif url.path == '/api/emberline':
            w.write(http(200, b'{"relay":true}', 'application/json'))
        else:
            w.write(static(url.path))
        await w.drain()
    except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError, ConnectionError, ValueError, OSError):
        pass
    finally:
        w.close()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))  # picks the outgoing interface; sends nothing
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


async def main():
    server = port = None
    for port in range(PORT, PORT + 25):
        try:
            server = await asyncio.start_server(client, '0.0.0.0' if LAN else '127.0.0.1', port, limit=65536)
            break
        except OSError:
            continue
    if not server:
        sys.exit('No free port found. Try: python server.py 9000')
    url = f'http://localhost:{port}/'
    print(f'EMBERLINE is running at {url}')
    if LAN and lan_ip():
        print(f'Others on your network can join at http://{lan_ip()}:{port}/')
    print('Press Ctrl+C to stop.', flush=True)
    if '--no-browser' not in sys.argv:
        webbrowser.open(url)
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
