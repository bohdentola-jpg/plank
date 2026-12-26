#!/usr/bin/env python3
"""Bakes the island: height, erosion, roads, town, AO.  Usage: python3 bake/world.py
Writes assets/height.png (RG = 16-bit height, B = distance to road), assets/biome.png, assets/world.json"""
import json, heapq, math, os, sys, time
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, gaussian_filter1d, map_coordinates, distance_transform_edt

N = 2048; CELL = 2.5; SIZE = N * CELL; HALF = SIZE / 2
HMIN, HMAX = -60.0, 840.0
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
rng = np.random.default_rng(20)
t0 = time.time()
log = lambda *a: print(f'[{time.time()-t0:6.1f}s]', *a, flush=True)

@njit
def h2(ix, iy, s):
    n = (ix * 374761393 + iy * 668265263 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
@njit
def grad(ix, iy, s, fx, fy):
    a = h2(ix, iy, s) * 6.2831853
    return math.cos(a) * fx + math.sin(a) * fy
@njit
def perlin(x, y, s):
    ix = math.floor(x); iy = math.floor(y); fx = x - ix; fy = y - iy
    u = fx*fx*fx*(fx*(fx*6-15)+10); v = fy*fy*fy*(fy*(fy*6-15)+10)
    a = grad(ix, iy, s, fx, fy); b = grad(ix+1, iy, s, fx-1, fy)
    c = grad(ix, iy+1, s, fx, fy-1); d = grad(ix+1, iy+1, s, fx-1, fy-1)
    return 1.5 * ((a + (b-a)*u) + ((c + (d-c)*u) - (a + (b-a)*u)) * v)
@njit
def fbm(x, y, o, s):
    a = 0.5; r = 0.0
    for i in range(o):
        r += a * perlin(x, y, s + i); x, y = 2.03*(x*0.8-y*0.6), 2.03*(x*0.6+y*0.8); a *= 0.5
    return r
@njit
def ridged(x, y, o, s):
    a = 0.55; r = 0.0; w = 1.0
    for i in range(o):
        n = 1 - abs(perlin(x, y, s + i)); n = n*n*w; w = min(1.0, max(0.0, n*1.6)); r += a*n
        x, y = 2.05*(x*0.8-y*0.6), 2.05*(x*0.6+y*0.8); a *= 0.5
    return r
@njit
def ss(a, b, x):
    t = min(1.0, max(0.0, (x-a)/(b-a))); return t*t*(3-2*t)

TOWN = (1420.0, 420.0, 9.0); FEST = (-330.0, 760.0, 58.0); STRIP = (-1020.0, 1010.0, 40.0)

@njit(parallel=True)
def base(n, cell):
    H = np.zeros((n, n))
    for j in prange(n):
        for i in range(n):
            x = (i - n/2) * cell; z = (j - n/2) * cell
            wx = x + 240*fbm(x/900, z/900, 4, 11); wz = z + 240*fbm(x/900+9, z/900+3, 4, 21)
            r = math.hypot(wx/1.0, wz/0.92); ang = math.atan2(wz, wx)
            R = 2020 + 170*math.sin(ang*2+0.6) + 120*math.sin(ang*3+2.0) + 190*fbm(math.cos(ang)*1.6, math.sin(ang)*1.6, 3, 31)
            # a wide bay bites into the east coast
            R -= 520*math.exp(-((wx-2150)**2 + (wz-330)**2)/(2*430.0**2))
            land = ss(R+140, R-330, r)
            coast = ss(R+90, R-70, r)
            hills = 34 + 60*(fbm(wx/620, wz/620, 5, 41)+0.25) + 26*ss(0.0, 0.8, fbm(wx/300, wz/300, 4, 51)+0.3)
            # volcano, north-west of centre
            vx = wx + 330; vz = wz + 720; vr = math.hypot(vx, vz)
            cone = 560*math.exp(-(vr/560.0)**1.25)
            cone -= 95*math.exp(-(vr/120.0)**2.2)
            rg = ridged(wx/760, wz/760, 7, 61)
            mt = math.exp(-(vr/1050.0)**2.4)
            ridge = 300*rg*mt
            # western sea cliffs and an eastern spine
            wc = ss(-900, -1700, wx) * (70 + 130*ridged(wx/520, wz/520, 6, 71))
            es = 240*math.exp(-((wx-1050)**2/(2*300.0**2) + (wz+760)**2/(2*420.0**2)))*(0.35+ridged(wx/600, wz/600, 6, 81))
            h = land*(hills*(0.35+0.65*land) + cone + ridge + wc + es)
            h = h*coast + (-1-46*ss(R+20, R+520, r)) * (1-coast) + coast*2.2
            for (cx, cz, ch, ra) in ((TOWN[0], TOWN[1], TOWN[2], 330.0), (FEST[0], FEST[1], FEST[2], 250.0), (STRIP[0], STRIP[1], STRIP[2], 330.0)):
                d = math.hypot(x-cx, (z-cz)*(1.0 if ch != STRIP[2] else 1.9))
                w = ss(ra*1.9, ra*0.75, d)
                tgt = ch + (0.018*(cx - x) if ch == TOWN[2] else 0.0) + 2.0*fbm(x/200, z/200, 3, 5)
                h = h + (tgt - h)*w*coast
            H[j, i] = h
    return H

@njit
def erode(H, drops, seed, cell):
    n = H.shape[0]; np.random.seed(seed); flow = np.zeros_like(H); R = 3
    for k in range(drops):
        x = np.random.random()*(n-3)+1; y = np.random.random()*(n-3)+1
        dx = 0.0; dy = 0.0; v = 1.0; w = 1.0; sed = 0.0
        for it in range(70):
            ix = int(x); iy = int(y); fx = x-ix; fy = y-iy
            a = H[iy, ix]; b = H[iy, ix+1]; c = H[iy+1, ix]; d = H[iy+1, ix+1]
            gx = (b-a)*(1-fy)+(d-c)*fy; gy = (c-a)*(1-fx)+(d-b)*fx
            h0 = a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy
            if h0 < 0.5: break
            dx = dx*0.12 - gx*0.88; dy = dy*0.12 - gy*0.88; L = math.hypot(dx, dy)
            if L < 1e-6: break
            dx /= L; dy /= L; nx = x+dx; ny = y+dy
            if nx < 2 or ny < 2 or nx > n-4 or ny > n-4: break
            jx = int(nx); jy = int(ny); gx2 = nx-jx; gy2 = ny-jy
            h1 = H[jy, jx]*(1-gx2)*(1-gy2)+H[jy, jx+1]*gx2*(1-gy2)+H[jy+1, jx]*(1-gx2)*gy2+H[jy+1, jx+1]*gx2*gy2
            dh = h1-h0; cap = max(-dh/cell, 0.012)*v*w*7.0
            if dh > 0 or sed > cap:
                dep = min(dh, sed) if dh > 0 else (sed-cap)*0.28
                sed -= dep
                H[iy, ix] += dep*(1-fx)*(1-fy); H[iy, ix+1] += dep*fx*(1-fy); H[iy+1, ix] += dep*(1-fx)*fy; H[iy+1, ix+1] += dep*fx*fy
            else:
                er = min((cap-sed)*0.26, -dh); tot = 0.0
                for oy in range(-R, R+1):
                    for ox in range(-R, R+1):
                        tot += max(0.0, R-math.hypot(ox, oy))
                for oy in range(-R, R+1):
                    for ox in range(-R, R+1):
                        q = max(0.0, R-math.hypot(ox, oy))
                        X = ix+ox; Y = iy+oy
                        if q > 0 and 0 <= X < n and 0 <= Y < n: H[Y, X] -= er*q/tot
                sed += er
            flow[iy, ix] += w; v = math.sqrt(max(0.05, v*v - dh*0.35)); w *= 0.985; x = nx; y = ny
    return flow

@njit(parallel=True)
def detail(H, cell):
    n = H.shape[0]; O = H.copy()
    for j in prange(1, n-1):
        for i in range(1, n-1):
            x = (i-n/2)*cell; z = (j-n/2)*cell
            s = math.hypot(H[j, i+1]-H[j, i-1], H[j+1, i]-H[j-1, i])/(2*cell)
            rock = ss(0.45, 0.95, s)
            O[j, i] += (0.5*fbm(x/34, z/34, 4, 91) + rock*(5.5*(ridged(x/46, z/46, 5, 101)-0.45))) * ss(-2, 6, H[j, i])
    return O
import hashlib, tempfile
# the slow terrain stage is cached, keyed on everything in this file above the road section
src = open(__file__).read(); src = src[:src.index('# ---------------------------------------------------------------- roads')]
cache = os.path.join(tempfile.gettempdir() if 'SW_CACHE' not in os.environ else os.environ['SW_CACHE'], 'sw_terrain_'+hashlib.md5(src.encode()).hexdigest()[:10]+'.npz')
if os.path.exists(cache): _c = np.load(cache); H, flow = _c['H'], _c['flow']; log('terrain from cache')
else:
    log('base'); H = base(1024, 5.0); log('erosion'); flow = erode(H, 520000, 7, 5.0)
    H = zoom(H, 2, order=3, grid_mode=True, mode='nearest'); flow = zoom(np.log1p(flow), 2, order=1, grid_mode=True, mode='nearest')
    H = detail(H, CELL); np.savez(cache, H=H, flow=flow)
g2w = lambda i: (i - N/2) * CELL
w2g = lambda w: w / CELL + N/2
def sample(A, x, z): return map_coordinates(A, [np.atleast_1d(w2g(np.asarray(z))), np.atleast_1d(w2g(np.asarray(x)))], order=1, mode='nearest')

# ---------------------------------------------------------------- roads
CG = 8; CS = CELL * CG      # 20 m planning cells
Hs = gaussian_filter(H, 7); Hc = Hs[CG//2::CG, CG//2::CG].copy()
near = np.zeros_like(Hc)
DIRS = np.array([(a, b) for a in range(-3, 4) for b in range(-3, 4) if math.gcd(a, b) == 1])
def c2w(c): return ((c[0]+0.5)*CS - HALF, (c[1]+0.5)*CS - HALF)
def w2c(p): return (int((p[0]+HALF)//CS), int((p[1]+HALF)//CS))
@njit
def _astar(Hc, near, D, S0, S1, T0, T1, grade, avoid, CS):
    n = Hc.shape[0]; done = np.zeros((n, n), np.bool_); prev = np.full((n, n), -1); G = np.full((n, n), 1e18); inc = np.full((n, n), -1)
    G[S1, S0] = 0.0; pq = [(0.0, S1*n+S0)]
    while pq:
        f, c = heapq.heappop(pq); y = c//n; x = c % n
        if done[y, x]: continue
        done[y, x] = True
        if x == T0 and y == T1: break
        for k in range(len(D)):
            X = x+D[k, 0]; Y = y+D[k, 1]
            if X < 0 or Y < 0 or X >= n or Y >= n or done[Y, X]: continue
            h1 = Hc[Y, X]
            if h1 < 3.2: continue
            L = math.hypot(D[k, 0], D[k, 1])*CS; sl = abs(h1-Hc[y, x])/L
            cost = L*(1+(sl/grade)**2*2.4+(90*(sl-grade*1.35) if sl > grade*1.35 else 0.0))
            if h1 < 6: cost *= 1.5
            if min(math.hypot(X-S0, Y-S1), math.hypot(X-T0, Y-T1)) > 5: cost *= 1+avoid*near[Y, X]
            q = inc[y, x]
            if q >= 0:
                cs = (D[k, 0]*D[q, 0]+D[k, 1]*D[q, 1])/(math.hypot(D[k, 0], D[k, 1])*math.hypot(D[q, 0], D[q, 1])); cost += 55*(1-cs)
            g = G[y, x]+cost
            if g < G[Y, X]:
                G[Y, X] = g; prev[Y, X] = c; inc[Y, X] = k
                heapq.heappush(pq, (g+math.hypot(X-T0, Y-T1)*CS, Y*n+X))
    return prev
def astar(a, b, grade, avoid=6.0):
    S, T = w2c(a), w2c(b); pv = _astar(Hc, near, DIRS, *S, *T, grade, avoid, CS); n = len(Hc); path = [T]; c = pv[T[1], T[0]]
    assert c >= 0, ('no route', a, b)
    while c >= 0: path.append((c % n, c//n)); c = pv[c//n, c % n]
    path = [c2w(c) for c in path[::-1]]; path[0] = tuple(a); path[-1] = tuple(b); return path
def despur(P, near_=48.0, span=700.0):
    P = resample(P, 10); out = [P[0]]; i = 0; k = int(span/10)
    while i < len(P)-1:
        j = i+1; d = np.hypot(P[i+12:i+k, 0]-P[i, 0], P[i+12:i+k, 1]-P[i, 1]); w = np.nonzero(d < near_)[0]
        if len(w): j = i+12+int(w[-1])
        out.append(P[j]); i = j
    return np.array(out)
def limit(y, g, y0, y1, closed):
    n = len(y); Y = np.tile(y, 3) if closed else y; lo = Y.copy(); hi = Y.copy(); s = g*4
    for i in range(1, len(Y)): lo[i] = max(lo[i], lo[i-1]-s); hi[i] = min(hi[i], hi[i-1]+s)
    for i in range(len(Y)-2, -1, -1): lo[i] = max(lo[i], lo[i+1]-s); hi[i] = min(hi[i], hi[i+1]+s)
    y = (lo+hi)/2
    if closed: return y[n:2*n]
    d = np.arange(n)*s
    if y0 is not None: y = np.clip(y, y0-d, y0+d)
    if y1 is not None: y = np.clip(y, y1-d[::-1], y1+d[::-1])
    return y
def resample(P, step, closed=False):
    P = np.asarray(P, float)
    if closed: P = np.vstack([P, P[:1]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
    n = max(4, int(round(d[-1]/step))); s = np.linspace(0, d[-1], n+1)
    Q = np.stack([np.interp(s, d, P[:, k]) for k in range(P.shape[1])], 1)
    return Q[:-1] if closed else Q
def smooth(P, sig, closed):
    if closed: return gaussian_filter1d(P, sig, axis=0, mode='wrap')
    # reflect through the endpoints so they stay put
    k = int(sig*4); k = min(k, len(P)-1)
    E = np.vstack([2*P[0]-P[k:0:-1], P, 2*P[-1]-P[-2:-k-2:-1]])
    return gaussian_filter1d(E, sig, axis=0)[k:-k]
def markNear(P):
    for x, z in P[:, :2]:
        c = w2c((x, z))
        near[c[1]-3:c[1]+4, c[0]-3:c[0]+4] = 1.0
roads = []
def finish(name, P, width, kind, closed=False, y0=None, y1=None, sig=9, psig=14, bankmax=0.055, rmin=22, gmax=0.10, par=()):
    P = resample(P, 4, closed); P = smooth(P, sig, closed); P = resample(P, 4, closed)
    for it in range(400):   # relax only the corners tighter than rmin
        d1 = np.roll(P, -1, 0)-P; d0 = P-np.roll(P, 1, 0)
        k = np.abs(np.angle((d1[:, 0]+1j*d1[:, 1])*np.conj(d0[:, 0]+1j*d0[:, 1])))/4
        if not closed: k[0] = k[-1] = 0
        if k.max() < 1/rmin: break
        m = np.clip(gaussian_filter1d((k > 0.85/rmin).astype(float), 5, mode='wrap' if closed else 'constant')*3, 0, 1)[:, None]
        if not closed: m[0] = m[-1] = 0
        P = P*(1-m)+smooth(P, 3, closed)*m
        if it % 10 == 9: P = resample(P, 4, closed)
    P = resample(P, 4, closed)
    y = sample(Hs, P[:, 0], P[:, 1]); y = np.maximum(y, 3.6)
    if closed: y = gaussian_filter1d(y, psig, mode='wrap')
    else:
        n = len(y); w = np.arange(n)*4.0
        y = gaussian_filter1d(y, psig, mode='nearest')
        if y0 is not None: y += (y0-y[0])*np.exp(-(w/90)**2)
        if y1 is not None: y += (y1-y[-1])*np.exp(-((w[-1]-w)/90)**2)
    y = limit(y, gmax, y0, y1, closed); y = gaussian_filter1d(y, 5, mode='wrap') if closed else smooth(y[:, None], 5, False)[:, 0]
    for end, R in enumerate(par):   # ride on the parent road's surface for as long as the two lanes overlap, then ease off
        o = slice(None, None, -1 if end else 1); Q = P[o]; v = y[o].copy(); m = min(len(Q), 150)
        D = np.hypot(Q[:m, None, 0]-R['P'][None, :, 0], Q[:m, None, 1]-R['P'][None, :, 1]); near_i = D.argmin(1); over = D.min(1) < (R['w']+width)/2+2.5; c = int(np.argmin(over)) if not over.all() else m
        tgt = gaussian_filter1d(R['y'][near_i[:c]], 2, mode='nearest')
        if c == 0: continue
        e = tgt[-1]-v[c-1]; v[:c] = tgt; L = max(16, abs(e)/0.05/4); u = np.arange(len(v)-c)/L; v[c:] += e*np.where(u < 1, (1-u)**2*(1+2*u), 0); y[o] = v
    if par: y[3:-3] = gaussian_filter1d(y, 1.5, mode='nearest')[3:-3]
    T = np.gradient(P, axis=0) if not closed else (np.roll(P, -1, 0)-np.roll(P, 1, 0))/2
    T /= np.linalg.norm(T, axis=1)[:, None]; an = np.unwrap(np.arctan2(T[:, 1], T[:, 0]))
    k = (np.gradient(an) if not closed else gaussian_filter1d(np.angle(np.exp(1j*(np.roll(an, -1)-np.roll(an, 1))))/2, 1, mode='wrap'))/4
    bank = np.clip(gaussian_filter1d(k, 6, mode='wrap' if closed else 'nearest')*4.0, -bankmax, bankmax)
    if not closed:
        f = np.minimum(1, np.minimum(np.arange(len(k)), np.arange(len(k))[::-1])/12); bank = bank*f
    roads.append(dict(name=name, kind=kind, w=width, closed=closed, P=P, y=y, bank=bank)); markNear(P)
    log(f'road {name}: {len(P)*4/1000:.2f} km  y {y.min():.0f}..{y.max():.0f}  max grade {np.abs(np.diff(y)).max()/4:.3f}  min radius {1/np.abs(k).max():.0f} m')
    return roads[-1]
def at(road, p):
    i = int(np.argmin(np.hypot(road['P'][:, 0]-p[0], road['P'][:, 1]-p[1]))); return tuple(road['P'][i]), float(road['y'][i])
def link(name, ra, a, rb, b, width, kind, via=(), grade=0.075, **kw):
    pa, ya = at(ra, a); pb, yb = at(rb, b); pts = [pa, *via, pb]; path = []
    for u, v in zip(pts, pts[1:]): path += astar(u, v, grade)[(1 if path else 0):]
    return finish(name, despur(path), width, kind, y0=ya, y1=yb, gmax=min(0.17, grade*1.45), par=(ra, rb), **kw)

# pick ring nodes by walking in from the sea until the ground is high enough
def shore(deg, hmin, inset):
    a = math.radians(deg)
    for r in np.arange(2500, 300, -10):
        if sample(Hs, math.cos(a)*r, math.sin(a)*r)[0] > hmin: r -= inset; return (math.cos(a)*r, math.sin(a)*r)
ring = []
nodes = [shore(d, 7, 70) for d in (0, 40, 68, 95, 125, 155, 182, 208, 236, 262, 290, 318, 342)]
nodes[0] = (1395., 420.)
for u, v in zip(nodes, nodes[1:]+nodes[:1]): ring += astar(u, v, 0.07)[2:-2]
coast = finish('Coast Ring', ring, 11.0, 0, closed=True, sig=10, psig=16, rmin=45)
strip = finish('Old Airstrip', [(-1500, 1020), (-1020, 1010), (-540, 1000)], 24.0, 0, sig=4, psig=60)
W, E = tuple(strip['P'][0]), tuple(strip['P'][-1])
link('Airstrip West', coast, (-1900, 900), strip, W, 9.0, 0, psig=9)
fest = link('Festival Road', strip, E, coast, (150, 1800), 11.0, 0, via=((-330, 760),))
vale = link('Vale Road', fest, (-200, 800), coast, (1300, 330), 10.0, 0, via=((560, 420),))
cald = link('Caldera Pass', vale, (520, 420), coast, (-250, -1900), 9.0, 0, via=((130, -330), (110, -900),), grade=0.09, sig=6, psig=10)
link('Westfall Climb', fest, (-480, 760), coast, (-1900, -300), 9.0, 0, via=((-1050, 150),), grade=0.09, sig=6, psig=10)
link('Pinewood Trail', vale, (700, 400), coast, (1300, -1250), 7.0, 1, via=((860, -500),), grade=0.11, sig=5, psig=6)
link('Dune Track', fest, (-100, 1250), coast, (900, 1500), 7.0, 1, via=((480, 1130),), grade=0.11, sig=5, psig=6)
link('Goat Trail', cald, (110, -900), coast, (-1500, -1300), 6.5, 1, via=((-420, -1330),), grade=0.13, sig=5, psig=6)
# town streets
th = math.radians(8); ux, uz = math.cos(th), math.sin(th)
def tp(a, b): return (TOWN[0]+a*ux-b*uz, TOWN[1]+a*uz+b*ux)
def street(name, a, b, w=8.0): finish(name, [a, ((a[0]+b[0])/2, (a[1]+b[1])/2), b], w, 2, y0=None, y1=None, sig=2, psig=10)
street('Harbour Street', tp(170, -230), tp(170, 270)); street('Chandler Street', tp(60, -230), tp(60, 270))
street('Lantern Lane', tp(-15, -230), tp(172, -230), 7.); street('Market Row', tp(-10, -90), tp(172, -90), 7.); street('Tideway', tp(-10, 70), tp(172, 70), 7.); street('Quay Lane', tp(-10, 270), tp(172, 270), 7.)

# ---------------------------------------------------------------- carve
@njit(parallel=True)
def carve(H, P, meta, off, hashI, hashN, hg, hc):
    n = H.shape[0]; D = np.full((n, n), 60.0, np.float32); O = H.copy(); nr = len(meta)
    for j in prange(n):
        for i in range(n):
            x = (i-n/2)*CELL; z = (j-n/2)*CELL
            cx = int((x+HALF)//hc); cz = int((z+HALF)//hc); bd = np.full(nr, 1e9); bh = np.zeros(nr)
            for a in range(-1, 2):
                for b in range(-1, 2):
                    X = cx+a; Z = cz+b
                    if X < 0 or Z < 0 or X >= hg or Z >= hg: continue
                    for q in range(hashN[Z*hg+X], hashN[Z*hg+X+1]):
                        s = hashI[q]; r = int(P[s, 5]); s2 = int(P[s, 6])
                        if s2 < 0: continue
                        ax = P[s, 0]; az = P[s, 1]; ex = P[s2, 0]-ax; ez = P[s2, 1]-az
                        t = ((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez); t = min(1.0, max(0.0, t))
                        px = ax+ex*t; pz = az+ez*t; d = math.hypot(x-px, z-pz)
                        if d < bd[r]:
                            bd[r] = d; L = math.hypot(ex, ez); lat = ((x-px)*(-ez)+(z-pz)*ex)/L
                            lat = min(meta[r, 0]*0.5+2, max(-meta[r, 0]*0.5-2, lat))
                            bh[r] = P[s, 2]+(P[s2, 2]-P[s, 2])*t + lat*(P[s, 3]+(P[s2, 3]-P[s, 3])*t)
            sw = 0.0; sh = 0.0; mw = 0.0; dm = 60.0
            for r in range(nr):
                if bd[r] > 1e8: continue
                e = bd[r]-meta[r, 0]*0.5; dm = min(dm, e)
                w = 1-ss(2.6, 26.0 if meta[r, 1] != 2 else 14.0, e)
                if w <= 0: continue
                ww = w*w*(8.0 if e < 2.6 else 1.0)/(1+0.05*max(0.0, bd[r])**2); sw += ww; sh += ww*(bh[r]-0.10 - 0.16*ss(0.2, 2.4, e)*(1.0 if meta[r, 1] != 2 else 0.0)); mw = max(mw, w)
            if sw > 0: O[j, i] = H[j, i]+(sh/sw-H[j, i])*mw
            D[j, i] = dm
    return O, D
rows = []; meta = []
for r, R in enumerate(roads):
    o = len(rows); n = len(R['P'])
    for i in range(n): rows.append([R['P'][i, 0], R['P'][i, 1], R['y'][i], R['bank'][i], R['w'], r, (o+(i+1) % n) if (i < n-1 or R['closed']) else -1])
    meta.append([R['w'], R['kind']])
P = np.array(rows); meta = np.array(meta, float); hc = 44.0; hg = int(SIZE//hc)+1
key = ((P[:, 1]+HALF)//hc).astype(int)*hg+((P[:, 0]+HALF)//hc).astype(int); order = np.argsort(key, kind='stable')
cnt = np.zeros(hg*hg+1, int); np.add.at(cnt, key+1, 1); cnt = np.cumsum(cnt)
log('carve'); H, D = carve(H, P, meta, 0, order, cnt, hg, hc)

# ---------------------------------------------------------------- ambient occlusion from the horizon
@njit(parallel=True)
def ao(H, cell):
    n = H.shape[0]; A = np.ones((n, n))
    for j in prange(n):
        for i in range(n):
            acc = 0.0
            for k in range(12):
                a = k*math.pi/6+0.2; dx = math.cos(a); dy = math.sin(a); m = 0.0; r = 1.5
                while r < 70:
                    X = int(i+dx*r); Y = int(j+dy*r)
                    if X < 0 or Y < 0 or X >= n or Y >= n: break
                    m = max(m, (H[Y, X]-H[j, i])/(r*cell)); r *= 1.35
                acc += 1-m/math.sqrt(1+m*m)
            A[j, i] = acc/12
    return A
log('ao'); A = ao(H[::2, ::2].copy(), 5.0)

gy, gx = np.gradient(gaussian_filter(H, 1.2), CELL); slope = np.hypot(gx, gy)
xs = g2w(np.arange(N)); X, Z = np.meshgrid(xs, xs)
@njit(parallel=True)
def nf(n, cell, sc, o, s):
    R = np.zeros((n, n))
    for j in prange(n):
        for i in range(n): R[j, i] = fbm((i-n/2)*cell/sc, (j-n/2)*cell/sc, o, s)
    return R
f1 = nf(N, CELL, 420., 5, 201); f2 = nf(N, CELL, 90., 4, 221)
sst = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
dens = sst(-0.12, 0.22, f1+0.45*f2 + 0.12*sst(100, 260, H)) * sst(5, 14, H) * sst(0.85, 0.5, slope) * sst(430, 330, H+60*f2)
clear = np.ones_like(H)
for (cx, cz, ra) in ((TOWN[0], TOWN[1], 330), (FEST[0], FEST[1], 215)): clear *= sst(ra*0.8, ra*1.15, np.hypot(X-cx, Z-cz))
clear *= sst(20, 60, np.maximum(np.abs(X-STRIP[0])-520, np.abs(Z-STRIP[1])-10))
dens = np.clip(dens*0.96+0.035*sst(6, 16, H)*sst(.7, .4, slope)*sst(420, 340, H), 0, 1)*clear*sst(2.5, 9, D)
fl = np.clip((flow-np.percentile(flow, 50))/(np.percentile(flow, 99.3)-np.percentile(flow, 50)), 0, 1)

# ---------------------------------------------------------------- town buildings
bl = []; occ = []
def tryb(a, b, w, d, rot, fl_):
    x, z = tp(a, b)
    c = [(x+math.cos(rot)*u*w/2-math.sin(rot)*v*d/2, z+math.sin(rot)*u*w/2+math.cos(rot)*v*d/2) for u in (-1, 0, 1) for v in (-1, 0, 1)]
    hs = [sample(H, *q)[0] for q in c]
    if min(sample(D, *q)[0] for q in c) < 2.2 or min(hs) < 2.5: return
    for o in occ:
        if math.hypot(o[0]-x, o[1]-z) < (max(w, d)+max(o[2], o[3]))*0.5+0.6: return
    occ.append((x, z, w, d)); bl.append([round(x, 2), round(float(min(hs)), 2), round(z, 2), round(rot, 4), round(w, 1), round(d, 1), fl_, int(rng.integers(0, 1 << 16))])
for sx in (170, 60):
    for side in (-1, 1):
        b = -222
        while b < 285:
            w = rng.uniform(9, 14); d = rng.uniform(9, 12)
            tryb(sx+side*(4+3.2+d/2), b+w/2, d, w, th, int(rng.integers(2, 5) if sx == 170 else rng.integers(1, 4))); b += w+(rng.uniform(0.7, 5) if rng.random() < .8 else 9)
for k in range(260):
    a = rng.uniform(-330, 40); b = rng.uniform(-330, 380); tryb(a, b, rng.uniform(8, 13), rng.uniform(8, 11), th+rng.choice([0, math.pi/2])+rng.normal(0, .05), int(rng.integers(1, 3)))
log('buildings', len(bl))

# ---------------------------------------------------------------- write
q = np.clip((H-HMIN)/(HMAX-HMIN)*65535+0.5, 0, 65535).astype(np.uint16)
im = np.zeros((N, N, 3), np.uint8); im[..., 0] = q >> 8; im[..., 1] = q & 255; im[..., 2] = np.clip((D+8)*4, 0, 255)
Image.fromarray(im).save(f'{OUT}/height.png', optimize=True)
b = np.zeros((N//2, N//2, 3), np.uint8); hf = lambda a: a.reshape(N//2, 2, N//2, 2).mean((1, 3))
b[..., 0] = hf(dens)*255; b[..., 1] = hf(fl)*255; b[..., 2] = np.clip(A, 0, 1)*255
Image.fromarray(b).save(f'{OUT}/biome.png', optimize=True)
js = dict(n=N, cell=CELL, hmin=HMIN, hmax=HMAX, town=TOWN, fest=FEST, strip=STRIP, buildings=bl,
  roads=[dict(name=R['name'], kind=R['kind'], w=R['w'], closed=R['closed'], p=[round(float(v), 3) for i in range(len(R['P'])) for v in (R['P'][i, 0], R['y'][i], R['P'][i, 1], R['bank'][i])]) for R in roads])
json.dump(js, open(f'{OUT}/world.json', 'w'), separators=(',', ':'))
log('height', H.min(), H.max(), 'files', {f: os.path.getsize(f'{OUT}/{f}')//1024 for f in os.listdir(OUT)})
if len(sys.argv) > 1:
    n = np.dstack([-gx, -gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2)[..., None]; sh = np.clip(n @ np.array([-.5, -.5, .7]), 0, 1)
    c = np.where((H < 0)[..., None], [40, 90, 130], np.where((slope > .75)[..., None], [125, 115, 105], np.where((H > 420)[..., None], [240, 240, 245], np.where((dens > .4)[..., None], [45, 80, 40], [130, 150, 80]))))*(0.35+0.75*sh)[..., None]*(0.5+0.5*zoom(A, 2, order=1, grid_mode=True, mode='nearest'))[..., None]
    c[D < 0] = [30, 30, 32]
    for q_ in bl: i, j = int(w2g(q_[0])), int(w2g(q_[2])); c[j-2:j+3, i-2:i+3] = [220, 90, 50]
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).resize((1400, 1400), Image.LANCZOS).save(sys.argv[1])
