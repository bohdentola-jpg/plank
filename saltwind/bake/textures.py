#!/usr/bin/env python3
"""Bakes tileable ground materials and the foliage atlas.  Usage: python3 bake/textures.py [layer ...]
Each layer gives <name>_c.webp (albedo) and <name>_n.webp (normal xy + roughness)."""
import math, os, sys
import numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import gaussian_filter
S = 1024; OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
def noise(beta, seed, lo=1, hi=1e9, ax=1.0, ay=1.0):
    """periodic 1/f^beta noise, zero mean, unit std"""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((S, S)))
    ky = np.fft.fftfreq(S, 1/S)[:, None]*ay; kx = np.fft.fftfreq(S, 1/S)[None]*ax; k = np.hypot(kx, ky); k[0, 0] = 1e9
    f *= np.where((k >= lo) & (k <= hi), k**(-beta/2), 0); n = np.fft.ifft2(f).real; return (n-n.mean())/n.std()
@njit
def worley(n, cells, seed, jit):
    np.random.seed(seed); P = np.random.random((cells, cells, 2))*jit+(1-jit)/2; I = np.random.random((cells, cells))
    F1 = np.zeros((n, n)); F2 = np.zeros((n, n)); C = np.zeros((n, n))
    for j in range(n):
        for i in range(n):
            x = i/n*cells; y = j/n*cells; cx = int(x); cy = int(y); a = 9.; b = 9.; c = 0.
            for v in range(-1, 2):
                for u in range(-1, 2):
                    q = P[(cy+v) % cells, (cx+u) % cells]; d = math.hypot(cx+u+q[0]-x, cy+v+q[1]-y)
                    if d < a: b = a; a = d; c = I[(cy+v) % cells, (cx+u) % cells]
                    elif d < b: b = d
            F1[j, i] = a; F2[j, i] = b; C[j, i] = c
    return F1, F2, C
@njit
def strokes(col, hgt, N, seed, lmin, lmax, wid, pal, curl, hbase, hgain):
    """scatter curved tapering blades with a height test, wrapping at the edges"""
    n = hgt.shape[0]; np.random.seed(seed)
    for k in range(N):
        x = np.random.random()*n; y = np.random.random()*n; a = np.random.random()*6.2832; L = lmin+(lmax-lmin)*np.random.random()
        c = pal[np.random.randint(len(pal))]*(0.72+0.5*np.random.random()); da = (np.random.random()-.5)*curl/L; h0 = hbase+hgain*np.random.random()
        W = wid*(0.6+0.8*np.random.random()); st = int(L*1.5)
        for s in range(st):
            t = s/st; w = W*(1-t)**0.6*min(1., t*6+0.4); h = h0*(0.35+1.3*t*(1.5-t)); r = int(w+1.5)
            for v in range(-r, r+1):
                for u in range(-r, r+1):
                    X = int(x)+u; Y = int(y)+v; d = abs(-(X-x)*math.sin(a)+(Y-y)*math.cos(a)); e = math.hypot(X-x, Y-y)
                    if d <= w and e <= w+1:
                        X %= n; Y %= n; hh = h+0.05*(1-d/(w+.01))
                        if hh > hgt[Y, X]:
                            hgt[Y, X] = hh; sh = (0.62+0.5*t)*(0.86+0.28*(1-d/(w+.01)))
                            for q in range(3): col[Y, X, q] = c[q]*sh
            x += math.cos(a)/1.5; y += math.sin(a)/1.5; a += da
def lerp(a, b, t): return np.asarray(a, float)*(1-t[..., None])+np.asarray(b, float)*t[..., None]
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def save(name, c, h, nrm, rough):
    g = lambda ax: (np.roll(h, -1, ax)-np.roll(h, 1, ax))*nrm
    nx, ny = -g(1), -g(0); l = np.sqrt(nx*nx+ny*ny+1); n = np.dstack([nx/l*.5+.5, ny/l*.5+.5, np.broadcast_to(np.clip(rough, 0, 1), h.shape)])
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'{OUT}/{name}_c.webp', quality=88)
    Image.fromarray(np.clip(n*255+.5, 0, 255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=90)
def grass():
    c = lerp([40, 36, 22], [62, 54, 32], sm(-1, 1, noise(1.6, 1))); h = noise(1.8, 2)*.03
    pal = np.array([[74, 92, 34], [92, 108, 42], [58, 80, 30], [112, 118, 56], [128, 122, 70], [84, 100, 36]], float)
    strokes(c, h, 52000, 3, 18, 52, 1.9, pal, 1.6, .15, .7); strokes(c, h, 5000, 4, 12, 40, 1.6, np.array([[150, 136, 88], [134, 118, 74]], float), 1.2, .3, .55)
    save('grass', c*(1+.07*noise(2, 5))[..., None], h, 2.2, .9)
def forest():
    c = lerp([38, 28, 19], [66, 50, 34], sm(-1, 1, noise(1.5, 11))); h = noise(1.9, 12)*.05
    strokes(c, h, 42000, 13, 14, 38, 1.1, np.array([[110, 74, 42], [86, 58, 34], [132, 92, 54], [70, 52, 36]], float), .6, .1, .45)
    strokes(c, h, 2600, 14, 14, 22, 5.5, np.array([[118, 78, 38], [92, 66, 32], [70, 74, 34]], float), 1.5, .35, .3)
    m = sm(.4, 1.3, noise(2.4, 15)); c = c*(1-.6*m[..., None])+np.array([64, 78, 32])*.6*m[..., None]
    save('forest', c, h, 2.0, .92)
def rock():
    a = noise(2.3, 21, 1, 200); r = 1-np.abs(noise(2.4, 22, 2, 260)); r2 = 1-np.abs(noise(2.2, 23, 6, 400)); st = noise(1.9, 24, 1, 400, .35, 2.2)
    f1, f2, ci = worley(S, 7, 25, 1.); crack = sm(0, .055, f2-f1+.02*noise(1.5, 26)); f1b, f2b, cb = worley(S, 19, 27, 1.); cr2 = sm(0, .07, f2b-f1b+.03*noise(1.5, 28))
    h = .35*a+.4*r+.22*r2+.35*st+.5*(ci-.5)+.22*(cb-.5)-.55*(1-crack)-.18*(1-cr2); h = (h-h.mean())/h.std()
    c = lerp([74, 69, 64], [148, 140, 130], sm(-2, 2, h+.5*noise(1.2, 29))); c = lerp(c.mean((0, 1)), [0, 0, 0], np.zeros((S, S)))*0+c
    ir = sm(.5, 2, noise(2.2, 30)); c = c*(1-.35*ir[..., None])+np.array([134, 104, 76])*.35*ir[..., None]
    li = sm(1.0, 1.6, noise(1.7, 31, 4)+.4*h); c = c*(1-.45*li[..., None])+np.array([146, 146, 112])*.45*li[..., None]
    save('rock', c*(.62+.38*crack*cr2)[..., None]*(1+.05*noise(.4, 32))[..., None], gaussian_filter(h, .7, mode='wrap'), .95, .82-.05*h)
def sand():
    y = np.arange(S)[:, None]/S; w = noise(2.8, 41, 1, 30)*.045; rip = np.abs(np.sin((y*11+w*7)*math.pi)); rip = 1-rip**.7
    h = rip*.9+.35*noise(1.8, 42)+.12*noise(0, 43); c = lerp([172, 150, 112], [214, 194, 152], sm(-1, 2, h+.5*noise(1.8, 44)))
    c *= (1+.055*noise(0, 45))[..., None]; f1, f2, ci = worley(S, 40, 46, 1.); sh = (f1 < .13) & (ci > .9); c[sh] = [226, 214, 196]; save('sand', c, h, .55, .88)
def dirt():
    c = lerp([96, 76, 56], [138, 112, 82], sm(-1.5, 1.5, noise(1.7, 51))); h = noise(1.9, 52)*.3; r = np.random.default_rng(5)
    for cells, seed, thr, amp in ((90, 53, .25, .35), (46, 54, .55, .7), (22, 55, .82, 1.1)):
        f1, f2, ci = worley(S, cells, seed, 1.); rad = .22+.3*ci; dome = np.sqrt(np.clip(1-(f1/rad)**2, 0, 1))*(ci > thr); m = dome > .05
        tone = (.62+.6*((ci*37.7) % 1)); pc = np.stack([tone*150, tone*138, tone*122], 2)*(.6+.45*dome)[..., None]; q = dome*amp+h*.4; k = m & (q > h*.4)
        c[k] = pc[k]; h = np.where(m, np.maximum(h, h*.4+dome*amp), h)
    save('dirt', c*(1+.05*noise(.5, 56))[..., None], h, 1.5, .9)
def snow():
    h = noise(2.7, 61, 1, 120)*.6+noise(1.2, 62)*.08; c = lerp([222, 230, 242], [250, 251, 254], sm(-1.5, 1.5, h)); save('snow', c*(1+.012*noise(0, 63))[..., None], h, .9, .55+.12*noise(0, 64))
def asphalt():
    c = lerp([46, 46, 48], [60, 60, 61], sm(-1.5, 1.5, noise(1.6, 71))); h = noise(1.2, 72)*.12
    for cells, seed, amp in ((210, 73, .55), (130, 74, .8)):
        f1, f2, ci = worley(S, cells, seed, 1.); d = np.clip(1-(f1/.46)**2, 0, 1); tone = 44+70*((ci*17.3) % 1)**1.7; m = d > .12
        c = np.where(m[..., None], c*(.35)+(tone*(.72+.3*d))[..., None]*.65*np.array([1.0, .985, .96]), c*.93); h = np.maximum(h, d*amp)
    v = noise(2.6, 75, 2); seam = np.exp(-(np.abs(v)/.012)**2)*sm(.2, .9, noise(2.4, 76, 1, 12)); c *= (1-.55*seam)[..., None]; h -= seam*.6
    save('asphalt', c*(1+.06*noise(2.2, 77))[..., None], h, .75, .8+.05*noise(1.6, 78))
def plaster():
    h = noise(1.9, 81)*.5+noise(.8, 82)*.2; st = sm(.3, 2.2, noise(2, 83, 1, 200, 2.4, .35)); c = lerp([228, 224, 216], [188, 180, 166], st*.55)*(1+.03*noise(1.5, 84))[..., None]; save('plaster', c, h, .5, .86)

# ---------------------------------------------------------------- foliage atlas: 2x2 cells of alpha cards
@njit
def leaf(col, z, x0, y0, x1, y1, w, c, shade, zz, x0c, y0c, n, fold):
    L = math.hypot(x1-x0, y1-y0)+1e-6; dx = (x1-x0)/L; dy = (y1-y0)/L; r = int(L/2+w+2); mx = (x0+x1)/2; my = (y0+y1)/2
    for Y in range(int(my)-r, int(my)+r+1):
        for X in range(int(mx)-r, int(mx)+r+1):
            if X < x0c or Y < y0c or X >= x0c+n or Y >= y0c+n: continue
            t = ((X-x0)*dx+(Y-y0)*dy)/L; d = -(X-x0)*dy+(Y-y0)*dx
            if t < 0 or t > 1: continue
            ww = w*math.sin(math.pi*t**.8)**.8
            if abs(d) > ww: continue
            if zz >= z[Y, X]:
                z[Y, X] = zz; s = shade*(1.0+fold*(1 if d > 0 else -1)*.5)*(1.12 if abs(d) < w*.09 else 1.)*(.86+.24*t)
                for q in range(3): col[Y, X, q] = c[q]*s
                col[Y, X, 3] = 255
def foliage():
    n = 1024; A = np.zeros((2*n, 2*n, 4)); Z = np.full((2*n, 2*n), -1.); r = np.random.default_rng(9)
    def twig(x0, y0, x1, y1, w, ox, oy, c=(74, 58, 42), z=.3):
        L = int(math.hypot(x1-x0, y1-y0))
        for s in range(L+1):
            t = s/max(1, L); x, y = x0+(x1-x0)*t, y0+(y1-y0)*t; ww = max(1, int(w*(1-.65*t)))
            a, b, u, v = [int(q) for q in (y-ww, y+ww+1, x-ww, x+ww+1)]; a = max(a, oy); b = min(b, oy+n); u = max(u, ox); v = min(v, ox+n)
            if a < b and u < v: m = Z[a:b, u:v] < z; Z[a:b, u:v][m] = z; A[a:b, u:v][m] = [*c, 255]
    # 0 broadleaf spray
    ox = oy = 0
    def spray(x, y, a, L, dep, pal, lw):
        x1, y1 = x+math.cos(a)*L, y+math.sin(a)*L; twig(x, y, x1, y1, 2+dep*2, ox, oy)
        if dep:
            for k in range(4): t = .3+.23*k; spray(x+(x1-x)*t, y+(y1-y)*t, a+(1 if k % 2 else -1)*r.uniform(.45, .95), L*r.uniform(.5, .68), dep-1, pal, lw)
        for k in range(int(L/15)):
            t = r.uniform(.15, 1.02); b = a+r.normal(0, 1.0); l = r.uniform(38, 62)*lw; px, py = x+(x1-x)*t, y+(y1-y)*t
            leaf(A, Z, px, py, px+math.cos(b)*l, py+math.sin(b)*l, l*.29, np.array(pal[r.integers(len(pal))], float), r.uniform(.62, 1.12), r.uniform(.35, 1), ox, oy, n, r.uniform(.05, .3))
    P1 = [(84, 110, 40), (98, 124, 48), (70, 96, 36), (112, 130, 54), (90, 106, 38)]
    for a in (-2.35, -1.95, -1.57, -1.2, -.8): spray(512, 1010, a, r.uniform(430, 560), 2, P1, 1.)
    # 1 conifer bough
    ox, oy = n, 0
    def bough(x, y, a, L, dep):
        x1, y1 = x+math.cos(a)*L, y+math.sin(a)*L; twig(x, y, x1, y1, 2+dep*2, ox, oy, (82, 60, 42))
        for k in range(int(L/2.1)):
            t = r.uniform(.05, 1.0); b = a+(1 if k % 2 else -1)*r.uniform(.35, 1.05); l = r.uniform(24, 40); px, py = x+(x1-x)*t, y+(y1-y)*t
            leaf(A, Z, px, py, px+math.cos(b)*l, py+math.sin(b)*l, 2.6, np.array([(50, 78, 48), (62, 92, 52), (42, 68, 44), (78, 102, 58)][r.integers(4)], float), r.uniform(.6, 1.15), r.uniform(.35, 1), ox, oy, n, 0.)
        if dep:
            for k in range(24): t = .06+.038*k; bough(x+(x1-x)*t, y+(y1-y)*t, a+(1 if k % 2 else -1)*r.uniform(.6, .85), L*(.56*(1-t)+.12), dep-1)
    bough(n+512, 1015, -math.pi/2, 960, 2 if False else 1)
    # 2 meadow tuft with flower heads
    ox, oy = 0, n
    for k in range(300):
        x = 512+r.normal(0, 130); a = -math.pi/2+(x-512)/520+r.normal(0, .16); L = r.uniform(300, 960)*(1-abs(x-512)/900); g = np.array([(96, 116, 48), (118, 130, 62), (140, 138, 82), (82, 104, 42)][r.integers(4)], float); px, py = x, 2*n-4; z = r.uniform(.2, .8); m = 14; da = r.normal(0, .035)
        for s in range(m):
            qx, qy = px+math.cos(a)*L/m, py+math.sin(a)*L/m; w = max(1, int(5*(1-s/m)))
            for t in np.linspace(0, 1, int(L/m)):
                X, Y = int(px+(qx-px)*t), int(py+(qy-py)*t)
                if n <= Y < 2*n and w <= X < n-w: sl = np.s_[Y, X-w:X+w+1]; mk = Z[sl] < z; Z[sl][mk] = z; A[sl][mk] = [*(g*(.45+.65*s/m)), 255]
            px, py = qx, qy; a += da
        if k % 9 == 0 and py > n+40:
            fc = [(232, 226, 214), (226, 186, 52), (176, 92, 150)][k//9 % 3]
            for q in range(9): b = q*.7; leaf(A, Z, px, py, px+math.cos(b)*24, py+math.sin(b)*17, 7., np.array(fc, float), r.uniform(.8, 1.08), .95, ox, oy, n, .1)
    # 3 palm frond
    ox, oy = n, n; twig(n+512, 2*n-4, n+512, n+20, 7, ox, oy, (128, 126, 74))
    for k in range(170):
        t = k/170; y = 2*n-60-t*930; s = 1 if k % 2 else -1; l = 440*math.sin(math.pi*min(1, .16+t*.86))**.7+26; b = -math.pi/2+s*(1.15-.6*t)+r.normal(0, .05)
        leaf(A, Z, n+512, y, n+512+math.cos(b)*l, y+math.sin(b)*l, 9.5, np.array([(92, 112, 46), (110, 126, 58), (78, 100, 42)][k % 3], float), r.uniform(.75, 1.1), r.uniform(.4, .9), ox, oy, n, .35)
    # bleed colour under the alpha so mips do not darken
    a = A[..., 3:]/255; rgb = A[..., :3]*a; W = a.copy(); acc = rgb.copy()
    for s in (2, 5, 14, 40, 90): acc += np.dstack([gaussian_filter(rgb[..., q], s) for q in range(3)])*10.**(-math.log(s)); W += gaussian_filter(a[..., 0], s)[..., None]*10.**(-math.log(s))
    A[..., :3] = np.where(a > 0, A[..., :3], acc/np.maximum(W, 1e-6))
    Image.fromarray(np.clip(A, 0, 255).astype(np.uint8), 'RGBA').resize((2048, 2048)).resize((1024*1, 1024*1) if False else (2048, 2048)).save(f'{OUT}/foliage.webp', quality=86, exact=True)
def bark():
    v = 1-np.abs(noise(2.0, 91, 2, 300, 1.6, .28)); h = v+.3*noise(1.4, 92, 1, 500, 1.4, .5); h = (h-h.mean())/h.std(); c = lerp([46, 36, 28], [128, 108, 88], sm(-1.6, 1.8, h)); m = sm(.8, 2, noise(2.2, 93)); save('bark', c*(1-.4*m[..., None])+np.array([84, 92, 58])*.4*m[..., None], h, .9, .92)
ALL = dict(grass=grass, forest=forest, rock=rock, sand=sand, dirt=dirt, snow=snow, asphalt=asphalt, plaster=plaster, foliage=foliage, bark=bark)
for k in (sys.argv[1:] or ALL): ALL[k](); print('baked', k, flush=True)
