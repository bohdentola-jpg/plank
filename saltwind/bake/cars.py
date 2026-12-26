#!/usr/bin/env python3
"""Sculpts the car bodies as implicit solids and meshes them.  Usage: python3 bake/cars.py [name ...]
x forward, y up, z right, metres, ground at y=0.  Writes assets/car_<name>.json (three LODs, quantised)."""
import base64, json, math, os, sys
import numpy as np, fast_simplification
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
def spl(d):
    k = sorted(d); p = PchipInterpolator(k, [d[q] for q in k]); X = np.linspace(-3, 3, 2401); Y = p(np.clip(X, k[0], k[-1]))
    return lambda x: np.interp(x, X, Y)
def smax(a, b, k): h = np.clip(.5+.5*(a-b)/k, 0, 1); return b+(a-b)*h+k*h*(1-h)
def smin(a, b, k): return -smax(-a, -b, k)
G = lambda t: np.exp(-t*t)
def box(x, y, z, c, s, r, sl=0.):
    """rounded box, sheared along x by sl*(y-cy)"""
    qx = np.abs(x-c[0]-sl*(y-c[1]))-s[0]+r; qy = np.abs(y-c[1])-s[1]+r; qz = np.abs(z-c[2])-s[2]+r
    return np.sqrt(np.maximum(qx, 0)**2+np.maximum(qy, 0)**2+np.maximum(qz, 0)**2)+np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0)-r

CARS = {
 # mid-engined supercar
 'strale': dict(xf=1.33, xr=-1.30, tz=.80, rf=.345, rr=.36, well=.40, L=(2.26, -2.16), bow=(.34, .15), rake=(.62, .36), yc=(.34, .62), ym=.56, tuck=.16, tum=.20, bot=.12,
   deck={-2.16: .90, -1.7: .935, -1.1: .92, -.4: .85, .3: .79, .8: .73, 1.3: .655, 1.8: .555, 2.26: .44},
   plan={-2.16: .90, -1.6: .965, -1.2: .975, -.6: .925, 0: .895, .6: .905, 1.2: .945, 1.7: .925, 2.26: .84},
   roof={-2.2: .70, -1.9: .80, -1.5: .925, -1.0: 1.05, -.5: 1.135, -.1: 1.158, .2: 1.135, .55: 1.01, .9: .85, 1.25: .69, 1.6: .52},
   gw={-2.1: .42, -1.6: .52, -1.0: .64, -.3: .725, .4: .73, .9: .70, 1.4: .62}, tumb=.52, belt=.80, fend=((.235, .47, .73, .25), (.085, .55, .74, .22)), flare=(.03, .035), scallop=(.055, -.35, .55, .44, .15),
   cuts=[((-.64, .60, .97), (.17, .13, .10), .045, -.55), ((2.20, .27, .58), (.20, .075, .20), .04, .3), ((2.22, .24, 0), (.16, .055, .28), .035, .3), ((-2.16, .40, 0), (.10, .075, .62), .04, 0), ((1.55, .66, .0), (.17, .05, .34), .04, 0)],
   mirror=(.62, .93, .93)),
 # long-bonnet muscle coupe
 'marauder': dict(xf=1.42, xr=-1.38, tz=.80, rf=.355, rr=.365, well=.405, L=(2.36, -2.42), bow=(.16, .13), rake=(.16, .20), yc=(.50, .66), ym=.62, tuck=.10, tum=.17, bot=.15,
   deck={-2.42: .97, -2.0: 1.0, -1.4: 1.0, -.6: .965, .2: .955, .8: .95, 1.4: .915, 2.0: .84, 2.36: .77},
   plan={-2.42: .89, -1.7: .955, -1.3: .965, -.5: .92, .3: .91, 1.0: .925, 1.5: .945, 2.0: .925, 2.36: .89},
   roof={-2.3: .82, -1.9: .97, -1.5: 1.13, -1.0: 1.29, -.5: 1.365, -.1: 1.375, .2: 1.335, .55: 1.175, .85: 1.0, 1.15: .84, 1.4: .7},
   gw={-2.2: .56, -1.6: .64, -1.0: .70, -.3: .745, .4: .74, .8: .72, 1.3: .66}, tumb=.42, belt=.95, fend=((.055, .55, .70, .25), (.075, .60, .72, .25)), flare=(.03, .045), scallop=(.035, 0., .8, .50, .13),
   cuts=[((2.36, .60, 0), (.10, .085, .70), .03, 0), ((2.36, .30, 0), (.12, .075, .52), .035, 0), ((.95, .985, 0), (.22, .035, .17), .02, 0), ((-2.42, .80, 0), (.045, .075, .72), .02, 0)],
   mirror=(.58, 1.02, .97)),
 # rally hatch
 'kite': dict(xf=1.28, xr=-1.27, tz=.775, rf=.33, rr=.33, well=.385, L=(2.06, -1.98), bow=(.22, .10), rake=(.22, .12), yc=(.45, .72), ym=.60, tuck=.09, tum=.13, bot=.17,
   deck={-1.98: .98, -1.4: .99, -.5: .97, .3: .955, .8: .93, 1.3: .875, 1.7: .80, 2.06: .69},
   plan={-1.98: .85, -1.4: .90, -.8: .885, 0: .875, .7: .885, 1.3: .905, 1.7: .89, 2.06: .82},
   roof={-2.08: 1.02, -1.95: 1.18, -1.8: 1.32, -1.55: 1.405, -1.0: 1.45, -.4: 1.465, .1: 1.44, .45: 1.34, .8: 1.15, 1.1: .98, 1.45: .78},
   gw={-2.0: .66, -1.4: .71, -.6: .745, .3: .74, .8: .71, 1.3: .64}, tumb=.30, belt=.96, fend=((.045, .44, .68, .22), (.03, .5, .70, .22)), flare=(.055, .065), scallop=(.03, 0., .7, .50, .12),
   cuts=[((2.06, .30, 0), (.14, .095, .46), .04, .1), ((2.04, .30, .70), (.13, .085, .10), .03, .1), ((1.98, .60, 0), (.10, .04, .42), .025, .2), ((-1.98, .34, 0), (.07, .07, .40), .03, 0), ((1.35, .90, 0), (.14, .04, .24), .025, 0)],
   mirror=(.62, 1.02, .93)),
 # square-shouldered 4x4
 'ridge': dict(xf=1.42, xr=-1.38, tz=.81, rf=.42, rr=.42, well=.50, L=(2.16, -2.28), bow=(.10, .05), rake=(.07, .05), yc=(.75, .9), ym=.80, tuck=.05, tum=.07, bot=.38,
   deck={-2.28: 1.14, -1.4: 1.15, -.5: 1.15, .4: 1.155, .9: 1.15, 1.5: 1.12, 2.16: 1.06},
   plan={-2.28: .92, -1.4: .95, 0: .94, 1.2: .95, 1.8: .94, 2.16: .90},
   roof={-2.4: 1.1, -2.27: 1.45, -2.18: 1.72, -2.0: 1.82, -1.4: 1.85, -.5: 1.86, .2: 1.845, .42: 1.76, .65: 1.50, .9: 1.2, 1.1: .98},
   gw={-2.3: .80, -1.2: .83, 0: .835, .6: .82, 1.0: .78}, tumb=.17, belt=1.14, fend=((.02, .5, .70, .3), (.0, .5, .7, .3)), flare=(.06, .06), scallop=(.018, 0., .9, .72, .16),
   cuts=[((2.17, .86, 0), (.055, .11, .56), .03, 0), ((2.17, .56, 0), (.07, .05, .60), .025, 0)], mirror=(.70, 1.24, 1.0), k=.055),
 # flowing 1960s-style grand tourer
 'cento': dict(xf=1.22, xr=-1.20, tz=.70, rf=.33, rr=.33, well=.375, L=(2.14, -2.10), bow=(.42, .34), rake=(.55, .55), yc=(.48, .62), ym=.52, tuck=.20, tum=.24, bot=.15,
   deck={-2.10: .70, -1.7: .82, -1.2: .88, -.5: .85, .2: .84, .8: .835, 1.3: .80, 1.8: .70, 2.14: .56},
   plan={-2.10: .70, -1.6: .82, -1.2: .855, -.5: .81, .1: .795, .7: .81, 1.2: .835, 1.7: .79, 2.14: .62},
   roof={-2.15: .60, -1.8: .80, -1.4: .99, -1.0: 1.13, -.6: 1.215, -.25: 1.235, .05: 1.19, .35: 1.05, .65: .89, .95: .74, 1.3: .6},
   gw={-2.0: .34, -1.5: .46, -1.0: .57, -.4: .635, .3: .63, .7: .59, 1.1: .52}, tumb=.46, belt=.84, fend=((.085, .50, .60, .20), (.10, .50, .64, .22)), flare=(.02, .035), scallop=(.03, -.1, .6, .44, .13),
   cuts=[((2.10, .46, 0), (.16, .085, .34), .06, .25), ((.62, .52, .82), (.17, .075, .06), .03, -.35)], mirror=(.50, .92, .80), k=.12),
}
def build(sp):
    F = {k: spl(sp[k]) for k in ('deck', 'plan', 'roof', 'gw')}; K = sp.get('k', .085); rx = (min(sp['roof']), max(sp['roof'])); ym = sp['ym']
    xw = (sp['xf'], sp['xr']); rw = (sp['rf'], sp['rr'])
    def f(x, y, z, want=False):
        z = np.abs(z); W = F['plan'](x); h = F['deck'](x)
        up = np.clip((y-ym)/.5, 0, 2); dn = np.clip((ym-y)/.5, 0, 2)
        s = W*(1-sp['tum']*up**1.7-sp['tuck']*dn**1.7)
        a, xs, sx, ys, sy = sp['scallop']; s = s-a*G((x-xs)/sx)*G((y-ys)/sy)
        for i in (0, 1):
            d = np.hypot(x-xw[i], y-rw[i]); s = s+sp['flare'][i]*np.exp(-np.maximum(0, d-sp['well'])**2/.012)*(y < 2)
            fa, fx, fz, fw = sp['fend'][i]; h = h+fa*G((x-xw[i])/fx)*G((z-fz)/fw)
        h = h-.05*z*z-.02*G(z/.28)*(sp['fend'][0][0] > .06)
        nose = x-(sp['L'][0]-sp['bow'][0]*z**2.3-sp['rake'][0]*np.abs(y-sp['yc'][0])**1.8)
        tail = (sp['L'][1]+sp['bow'][1]*z**2.3+sp['rake'][1]*np.abs(y-sp['yc'][1])**1.8)-x
        b = smax(z-s, y-h, K); b = smax(b, nose, K*.9); b = smax(b, tail, K*.55); bot = sp['bot']+.10*np.clip((-x-1.55), 0, 1)+.03*np.clip(x-1.6, 0, 1); b = smax(b, bot-y, .03)
        g = smax(z-(F['gw'](x)-sp['tumb']*(y-sp['belt'])), y-(F['roof'](x)-.06*z*z-3*np.maximum(0, x-rx[1])-14*np.maximum(0, rx[0]-x)), .10 if K > .06 else .06); g = smax(g, sp['L'][1]+.03-x, .05); g = np.maximum(g, .45-y)*.9
        b = smin(b, g, .045)
        m = np.zeros(np.shape(b), np.float32) if want else None
        for c, sz, r, sl in sp['cuts']:
            q = box(x, y, z, c, sz, r, sl)
            if want: m = np.maximum(m, (q < .012).astype(np.float32))
            b = smax(b, -q, .018)
        for i in (0, 1):
            q = np.maximum(np.hypot(x-xw[i], y-rw[i])-sp['well'], (sp['tz']-.20)-z)
            if want: m = np.maximum(m, (q < .010).astype(np.float32))
            b = smax(b, -q, .016)
        if want: m = np.maximum(m, (y < sp['bot']+.012).astype(np.float32))
        mx, my, mz = sp['mirror']; e = np.sqrt(((x-mx)/.085)**2+((y-my)/.068)**2+((z-mz)/.115)**2); e = (e-1)*.068
        e = np.maximum(e, (mx-.045)-x); arm = box(x, y, z, (mx, my-.055, mz-.13), (.035, .014, .11), .012)
        b = np.minimum(b, np.minimum(e, arm)); return (b, m) if want else b
    return f
def bake(name):
    sp = CARS[name]; f = build(sp); s = .0165
    xs = np.arange(-2.6, 2.6, s, dtype=np.float32); ys = np.arange(.05, 2.0 if name == 'ridge' else 1.56, s, dtype=np.float32); zs = (np.arange(0, int(1.2/s))*s).astype(np.float32)
    V = f(xs[:, None, None], ys[None, :, None], zs[None, None, :]).astype(np.float32); V = np.concatenate([V[:, :, :0:-1], V], 2)
    v, t, _, _ = marching_cubes(V, 0, spacing=(s, s, s)); v = v+np.array([xs[0], ys[0], -zs[-1]]); t = t[:, ::-1]
    def grad(p):
        e = .003; g = np.stack([f(p[:, 0]+e*(i == 0), p[:, 1]+e*(i == 1), p[:, 2]+e*(i == 2))-f(p[:, 0]-e*(i == 0), p[:, 1]-e*(i == 1), p[:, 2]-e*(i == 2)) for i in range(3)], 1)/(2*e); return g
    lods = []
    for target in (52000, 9000, 1500):
        a, b = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=max(0., 1-target/len(t)), agg=4); a = a.astype(float)
        for _ in range(4):
            g = grad(a); step = f(*a.T)[:, None]*g/np.maximum((g*g).sum(1), .2)[:, None]; L = np.linalg.norm(step, axis=1)[:, None]; a = a-step*np.minimum(1, .01/np.maximum(L, 1e-9))
        g = grad(a); n = g/np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]
        fn = np.cross(a[b[:, 1]]-a[b[:, 0]], a[b[:, 2]]-a[b[:, 0]])
        if (fn*n[b[:, 0]]).sum(1).mean() < 0: b = b[:, ::-1]
        _, m = f(*a.T, want=True); q = np.round(a/3*32767).astype('<i2'); qn = np.zeros((len(a), 4), np.int8); qn[:, :3] = np.round(n*127); qn[:, 3] = np.round(m*127)
        e = lambda A: base64.b64encode(A.tobytes()).decode(); lods.append(dict(v=len(a), t=len(b), p=e(q), n=e(qn), i=e(b.astype('<u2' if len(a) < 65536 else '<u4')), w=2 if len(a) < 65536 else 4))
    meta = {k: sp[k] for k in ('xf', 'xr', 'tz', 'rf', 'rr', 'well', 'L', 'bot', 'mirror', 'belt')}
    X = np.linspace(sp['L'][1], sp['L'][0], 60)   # centre-line, used to place wings, lamps and seats
    meta['line'] = [[round(float(x), 3), round(float(spl(sp['deck'])(x)), 3), round(float(spl(sp['roof'])(x)), 3), round(float(spl(sp['plan'])(x)), 3), round(float(spl(sp['gw'])(x)-sp['tumb']*(max(spl(sp['roof'])(x), sp['belt'])-sp['belt'])), 3)] for x in X]
    meta['arch'] = []   # outline of each wheel opening: a trim lip follows it
    for xw, rw in ((sp['xf'], sp['rf']), (sp['xr'], sp['rr'])):
        A = np.linspace(-.35, math.pi+.35, 45); R = sp['well']+.012; px = xw+R*np.cos(A); py = rw+R*np.sin(A); zz = np.arange(1.15, .45, -.002); D = f(np.repeat(px[:, None], len(zz), 1), np.repeat(py[:, None], len(zz), 1), np.repeat(zz[None], len(A), 0)) < .0; ok = D.any(1) & (py > sp['bot']+.015); z = zz[D.argmax(1)]
        meta['arch'].append([[round(float(a), 3), round(float(b), 3), round(float(c), 3)] for a, b, c, o in zip(px, py, z, ok) if o])
    p = f'{OUT}/car_{name}.json'; json.dump(dict(meta=meta, lods=lods), open(p, 'w'), separators=(',', ':')); print(name, [l['t'] for l in lods], os.path.getsize(p)//1024, 'KB', flush=True)
if __name__ == '__main__':
    for n in (sys.argv[1:] or CARS): bake(n)
