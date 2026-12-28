#!/usr/bin/env python3
"""DIAMOND HANDS table server. Standard library only.

Serves the game and relays messages between everyone who opens it. The first
player to sit down hosts the game in their browser; this script never looks at
the rules, it just passes notes.

Run: python serve.py [port] [--local] [--no-browser]
  --local   only this computer can connect (no firewall prompt)
"""
import base64
import hashlib
import json
import os
import queue
import socket
import struct
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
VENDOR = os.path.join(os.path.dirname(HERE), 'vendor')
MAX_MSG = 8 * 1024 * 1024
MAX_PLAYERS = 12

lock = threading.Lock()
clients = {}      # id -> Client, in the order they arrived
host_id = None
next_id = 1


class Client:
    def __init__(self, sock):
        self.sock = sock
        self.out = queue.Queue(maxsize=2000)
        self.name = '?'

    def send(self, obj):
        try:
            self.out.put_nowait(json.dumps(obj, separators=(',', ':')).encode())
        except queue.Full:
            self.close()  # hopelessly behind; they can rejoin and get a snapshot

    def close(self):
        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass

    def writer(self):
        while True:
            data = self.out.get()
            if data is None:
                return
            n = len(data)
            head = b'\x81' + (bytes([n]) if n < 126 else b'\x7e' + struct.pack('>H', n) if n < 65536
                              else b'\x7f' + struct.pack('>Q', n))
            try:
                self.sock.sendall(head + data)
            except OSError:
                return self.close()


def read_exact(f, n):
    data = f.read(n)
    if data is None or len(data) < n:
        raise ConnectionError
    return data


def read_message(f, sock):
    """One text message, joining fragments and answering pings."""
    buf = b''
    while True:
        a, b = read_exact(f, 2)
        op, n = a & 15, b & 127
        if n == 126:
            n = struct.unpack('>H', read_exact(f, 2))[0]
        elif n == 127:
            n = struct.unpack('>Q', read_exact(f, 8))[0]
        if not b & 128 or n + len(buf) > MAX_MSG:
            raise ConnectionError
        mask = read_exact(f, 4)
        raw = read_exact(f, n)
        if n:
            key = (mask * (n // 4 + 1))[:n]
            raw = (int.from_bytes(raw, 'big') ^ int.from_bytes(key, 'big')).to_bytes(n, 'big')
        if op == 8:
            raise ConnectionError
        if op in (9, 10):
            continue  # browsers never ping; nothing to answer
        buf += raw
        if a & 128:
            return buf


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.woff2': 'font/woff2'}

    def translate_path(self, path):
        path = path.split('?', 1)[0].split('#', 1)[0]
        root = HERE
        if path.startswith('/vendor/'):
            root, path = VENDOR, path[len('/vendor'):]
        self.directory = root
        return super().translate_path(path)

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def log_message(self, fmt, *a):
        pass

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path == '/ws':
            return self.websocket()
        if path == '/who':
            with lock:
                body = json.dumps({'names': [c.name for c in clients.values()]}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def websocket(self):
        global host_id, next_id
        key = self.headers.get('Sec-WebSocket-Key')
        origin = self.headers.get('Origin', '')
        if not key or origin.split('://')[-1] != self.headers.get('Host'):
            return self.send_error(400)
        accept = base64.b64encode(hashlib.sha1((key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
        self.close_connection = True
        self.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        me = Client(self.connection)
        with lock:
            if len(clients) >= MAX_PLAYERS:
                full = True
            else:
                full = False
                pid = f'p{next_id}'
                next_id += 1
                clients[pid] = me
                if host_id is None:
                    host_id = pid
        if full:
            return self.send_error(503)
        self.wfile.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                          f'Sec-WebSocket-Accept: {accept}\r\n\r\n').encode())
        self.wfile.flush()
        threading.Thread(target=me.writer, daemon=True).start()
        me.send({'sys': 'welcome', 'id': pid, 'host': host_id})
        try:
            while True:
                m = json.loads(read_message(self.rfile, self.connection))
                d, to = m.get('d'), m.get('to')
                if isinstance(d, dict) and isinstance(d.get('a'), dict) and d['a'].get('a') == 'hello':
                    me.name = str(d['a'].get('name', '?'))[:14]
                if isinstance(d, dict) and 'name' in d:
                    me.name = str(d['name'])[:14]
                    continue
                with lock:
                    targets = [c for i, c in clients.items() if i != pid] if to == '*' else [clients[to]] if to in clients else []
                for c in targets:
                    c.send({'from': pid, 'd': d})
        except (ConnectionError, OSError, ValueError, AttributeError, TypeError):
            pass
        finally:
            with lock:
                clients.pop(pid, None)
                others = list(clients.values())
                promoted = None
                if host_id == pid:
                    host_id = promoted = next(iter(clients), None)
            for c in others:
                if promoted:
                    c.send({'sys': 'host', 'id': promoted})
                c.send({'sys': 'left', 'id': pid})
            me.out.put(None) if not me.out.full() else None
            me.close()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))  # no packet is sent; this only picks an interface
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def main():
    nums = [a for a in sys.argv[1:] if a.isdigit()]
    start = int(nums[0]) if nums else 8100
    local = '--local' in sys.argv
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer.allow_reuse_address = os.name != 'nt'
    httpd = None
    for port in range(start, start + 25):
        try:
            httpd = ThreadingHTTPServer(('127.0.0.1' if local else '0.0.0.0', port), Handler)
            break
        except OSError:
            continue
    if httpd is None:
        input('Could not find a free port. Close other game windows and press Enter.')
        return
    ip = None if local else lan_ip()
    print('\n  DIAMOND HANDS\n')
    print(f'  You:              http://localhost:{port}')
    if ip:
        print(f'  Friends on Wi-Fi: http://{ip}:{port}')
        print(f'  Friends elsewhere: run  cloudflared tunnel --url http://localhost:{port}')
        print('                     and send them the https link it prints')
    print('\n  Keep this window open while you play. Ctrl+C to stop.\n', flush=True)
    if '--no-browser' not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(f'http://localhost:{port}')).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
