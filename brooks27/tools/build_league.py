#!/usr/bin/env python3
"""ufa.json (public stats) -> assets/league.json. Ratings are estimates derived from stats.
Usage: build_league.py UFA_JSON OUT"""
import json, sys, hashlib, math
import numpy as np
d = json.load(open(sys.argv[1]))
PAL = {
 'alleycats': (['#1c2220', '#43b04a', '#ffffff'], 'sides'), 'apex': (['#1d2733', '#e4572e', '#f2c14e'], 'peaks'), 'bighorns': (['#3a2418', '#d9712b', '#f0c58a'], 'chevron'),
 'breeze': (['#17305c', '#c8202f', '#ffffff'], 'waves'), 'cascades': (['#0a3a6b', '#1fa0b5', '#ffffff'], 'waves'), 'empire': (['#111513', '#2fb457', '#ffffff'], 'half'),
 'flyers': (['#5f9fd0', '#0b2f5e', '#ffffff'], 'fade'), 'glory': (['#151515', '#f2f2f0', '#8d9298'], 'hoops'), 'growlers': (['#d22f2f', '#17181b', '#ffffff'], 'sash'),
 'havoc': (['#15161a', '#f0d93b', '#ffffff'], 'chevron'), 'hustle': (['#4a3a8c', '#15151c', '#b9bdd8'], 'fade'), 'phoenix': (['#d23a1e', '#f79a2e', '#5a1210'], 'fade'),
 'radicals': (['#0e3157', '#b5c334', '#ffffff'], 'half'), 'royal': (['#1c2a4a', '#e66e1e', '#ffffff'], 'sash'), 'rush': (['#17171a', '#d0281e', '#ffffff'], 'sides'),
 'shred': (['#f2a33c', '#1e466e', '#ffffff'], 'peaks'), 'sol': (['#2b2f7a', '#e0442e', '#f5a623'], 'fade'), 'spiders': (['#1b1d1f', '#c9cdd1', '#e0a526'], 'chevron'),
 'steel': (['#0a3246', '#0a9aae', '#c5d3d8'], 'half'), 'thunderbirds': (['#f2b81c', '#26282b', '#ffffff'], 'sides'), 'union': (['#0a326e', '#5ec2e0', '#ffffff'], 'hoops'), 'windchill': (['#111820', '#8fa9bd', '#3e7fb1'], 'peaks')}
S = {}
for y, w in (('2026', 1.0), ('2025', .45), ('2024', .2)):
    for r in d['stats'][y]:
        a = S.setdefault(r['player']['playerID'], {}); 
        for k, v in r.items():
            if isinstance(v, (int, float)) and k != 'year':
                a[k] = a.get(k, 0) + v * w
                if y == '2026': a['c_' + k] = a.get('c_' + k, 0) + v
def h(s, k=0): return int(hashlib.md5(f'{s}|{k}'.encode()).hexdigest()[:8], 16) / 0xffffffff
def gauss(s, k): return (h(s, k) + h(s, k + 50) + h(s, k + 90) - 1.5) * 1.6
rows = []
seen = {}
for p in d['players']:
    for t in p['teams']:
        if t['year'] == 2026 and t['teamID'] in PAL: seen[p['playerID']] = (p, t)
F = []
for pid, (p, t) in seen.items():
    s = S.get(pid, {}); g = lambda k: s.get(k, 0)
    pts = g('oPointsPlayed') + g('dPointsPlayed'); shr = 40
    f = dict(pts=pts, touch=(g('completions')) / (pts + shr), comp=(g('completions') + 93) / (g('throwAttempts') + 100), huck=(g('hucksCompleted') + 1.2) / (g('hucksAttempted') + 2), hv=g('hucksAttempted') / (pts + shr),
             score=(g('goals') + g('assists') + .5 * g('hockeyAssists')) / (pts + shr), goals=g('goals') / (pts + shr), ast=(g('assists') + .5 * g('hockeyAssists')) / (pts + shr), ypc=(g('yardsReceived') + 60) / (g('catches') + 10), yd=(g('yardsReceived') + g('yardsThrown')) / (pts + shr),
             blk=g('blocks') / (g('dPointsPlayed') + g('oPointsPlayed') * .35 + 25), to=(g('throwaways') + g('drops') + g('stalls')) / (pts + shr), drop=(g('drops') + .7) / (g('catches') + 70),
             pull=g('pulls'), oshare=(g('oPointsPlayed') + 3) / (pts + 6), oeff=(g('oPointsScored') + 12) / (g('oPointsPlayed') + 19), deff=(g('dPointsScored') + 6) / (g('dPointsPlayed') + 20))
    F.append((pid, p, t, s, f))
def pct(k, inv=False):
    a = np.array([x[4][k] for x in F]); r = a.argsort().argsort() / (len(a) - 1); return 1 - r if inv else r
PC = {k: pct(k) for k in F[0][4]}; 
prod = np.array([x[4]['score'] * 1.0 + x[4]['blk'] * 1.9 + x[4]['yd'] * .011 - x[4]['to'] * .55 + min(x[4]['pts'], 260) / 260 * .22 for x in F]); PR = prod.argsort().argsort() / (len(prod) - 1)
TM = {t['teamID']: t for t in d['teams']}
out = {t: [] for t in PAL}
def cl(x):
    if x > 86: x = 86 + (x - 86) * .62
    return int(max(35, min(99, round(x))))
for i, (pid, p, t, s, f) in enumerate(F):
    q = PR[i]; base = 60 + 24 * q ** 1.15 + 11 * max(0, q - .85) / .15 * ((q - .85) / .15 if q > .85 else 0)
    H = PC['touch'][i] * .6 + (1 - PC['ypc'][i]) * .4; role = 'H' if H > .60 else 'C'; line = 'O' if f['oshare'] > .5 else 'D'
    n = lambda k, a=3.2: gauss(pid, k) * a; b = base
    thr = b + (4 if role == 'H' else -8); ath = b + (-3 if role == 'H' else 5)
    a = dict(spd=ath + (PC['ypc'][i] - .5) * 7 + n(1), agi=ath + (PC['goals'][i] - .5) * 4 + n(2), jmp=ath + (PC['blk'][i] - .5) * 5 + (PC['ypc'][i] - .5) * 5 + n(3, 5), sta=b + (PC['pts'][i] - .5) * 12 + n(4),
             bh=thr + (PC['comp'][i] - .5) * 9 + n(5), fh=thr + (PC['comp'][i] - .5) * 9 + n(6), ovh=thr - 5 + (PC['hv'][i] - .5) * 6 + n(7, 5), pow=thr + (PC['hv'][i] - .5) * 12 + (6 if f['pull'] > 20 else 0) + n(8),
             cat=b + 5 + (.5 - PC['drop'][i]) * 9 + n(9, 2), lay=b + (PC['blk'][i] - .5) * 7 + n(10, 5), dfn=b + (PC['blk'][i] - .5) * 15 + (3 if line == 'D' else -9) + n(11), mrk=b + (PC['blk'][i] - .5) * 8 + (3 if role == 'H' else -1) + (2 if line == 'D' else -3) + n(12), iq=b + (PC['pts'][i] - .5) * 8 + n(13))
    cover = p['firstName'] == 'Tobias' and p['lastName'] == 'Brooks'   # cover athlete: explicit card
    CV = dict(spd=93, agi=96, jmp=93, sta=94, bh=96, fh=97, ovh=93, pow=95, cat=97, lay=97, dfn=85, mrk=84, iq=95)
    A = [cl(a[k]) for k in ('spd', 'agi', 'jmp', 'sta', 'bh', 'fh', 'ovh', 'pow', 'cat', 'lay', 'dfn', 'mrk', 'iq')]
    if cover: A = list(CV.values())
    c = lambda k: int(s.get('c_' + k, 0))
    out[t['teamID']].append(dict(i=pid, f=p['firstName'].strip(), l=p['lastName'].strip(), n=t['jerseyNumber'] or str(int(h(pid, 77) * 99)), r=role, ln=line, a=A, act=1 if t['active'] else 0, pts=round(f['pts']),
        st=[c('goals'), c('assists'), c('hockeyAssists'), c('blocks'), c('throwaways') + c('drops') + c('stalls'), c('completions'), c('throwAttempts'), c('yardsThrown'), c('yardsReceived'), c('oPointsPlayed') + c('dPointsPlayed')]))
teams = []
for tid, (col, pat) in PAL.items():
    t = TM[tid]; P = sorted(out[tid], key=lambda x: (-x['act'], -x['pts'])); keep = P[:30]
    for p in P: del p['act']; del p['pts']
    teams.append(dict(id=tid, city=t['city'], name=t['name'], ab=t['abbrev'], div=t['division']['name'], colors=col, pattern=pat, w=t['wins'], l=t['losses'], players=keep, reserves=P[30:]))
games = [[int(g['week'].split('-')[1]), g['homeTeamID'], g['awayTeamID'], g['location'] or '', g['homeScore'], g['awayScore']] for g in d['games'] if g['homeTeamID'] in PAL and g['awayTeamID'] in PAL]
games.sort(key=lambda g: g[0])
json.dump(dict(season=2026, source='ufastats.com public API', teams=teams, games=games), open(sys.argv[2], 'w'), separators=(',', ':'), ensure_ascii=False)
W = {'H': np.array([.06, .10, .03, .05, .17, .17, .05, .12, .08, .03, .05, .04, .05]), 'C': np.array([.15, .11, .12, .06, .05, .05, .02, .06, .15, .07, .08, .03, .05])}
allp = [(round(float(np.array(p['a']) @ W[p['r']]), 1), p['f'], p['l'], p['r'], p['ln'], t['ab'], p['a']) for t in teams for p in t['players']]
allp.sort(reverse=True); [print(x) for x in allp[:14]]; print(len(allp), np.percentile([x[0] for x in allp], [5, 50, 95]))
from collections import Counter
print(Counter(g[0] for g in games), len(games)); print({t['ab']: (len(t['players']), sum(p['r'] == 'H' for p in t['players']), sum(p['ln'] == 'O' for p in t['players'])) for t in teams}); print([g for g in games if g[0] >= 13])
