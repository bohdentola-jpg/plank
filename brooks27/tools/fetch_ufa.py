#!/usr/bin/env python3
"""Downloads public UFA stats (backend.ufastats.com API v1). Usage: fetch_ufa.py CACHEDIR"""
import json, sys, time, urllib.request, urllib.parse, os
from concurrent.futures import ThreadPoolExecutor
B = 'https://www.backend.ufastats.com/api/v1/'; C = sys.argv[1]; os.makedirs(C, exist_ok=True)
def get(p):
    for k in range(4):
        try: return json.load(urllib.request.urlopen(B + p, timeout=30))['data']
        except Exception as e: err = e; time.sleep(1 + k)
    raise err
T = get('teams?years=2026'); P = get('players?years=2026'); G = get('games?date=2026-04:2026-09')
ids = [p['playerID'] for p in P]; ch = [ids[i:i + 90] for i in range(0, len(ids), 90)]
S = {}
for y in (2026, 2025, 2024):
    with ThreadPoolExecutor(3) as ex: S[y] = [r for part in ex.map(lambda c: get(f'playerStats?playerIDs={",".join(c)}&years={y}'), ch) for r in part]
    print(y, len(S[y]))
json.dump(dict(teams=T, players=P, games=G, stats=S), open(C + '/ufa.json', 'w')); print(len(T), len(P), len(G))
