"""Corvane Sabre 440: big-block fastback, 1970.  python3 bake/cars/sabre.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
from scipy.ndimage import gaussian_filter1d
UP = np.array([0, 1., 0]); az = np.abs
sh = curve([(-2.55, .890), (-2.0, .925), (-1.45, .940), (-1.05, .900), (-.68, .835), (-.30, .792), (.2, .785), (1.44, .790), (2.44, .735)])      # body-side crease: level along the wings, then a hard kick over the rear wheel
def top0():
    return Grid([-2.48, -2.20, -1.94, -1.42, -.84, 0, .70, 1.10, 1.44, 1.85, 2.20, 2.44], [0, .30, .52, .70, .84, .96], [
        [.962, .948, .970, .98, .95, .94, .968, .950, .925, .870, .815, .765],
        [.960, .946, .968, .98, .95, .94, .964, .945, .919, .864, .810, .761],
        [.955, .943, .964, .98, .945, .93, .948, .928, .904, .853, .800, .753],
        [.946, .940, .960, .985, .940, .912, .926, .918, .904, .858, .806, .751],
        [.925, .930, .952, .985, .930, .892, .904, .908, .902, .858, .800, .738],
        [.888, .902, .926, .955, .905, .865, .872, .880, .872, .825, .766, .702]], .035)
TOP = top0(); XS = 1.36      # front face of the bonnet intake
bw = curve([(.6, .235), (1.0, .23), (1.6, .20), (2.3, .14)])
def bulge(x, z): return (1-ease(bw(x)-.022, bw(x)+.022, z))*.020*ease(2.30, 1.75, x)*ease(.58, .78, x)
def intake(x, z): return (1-ease(.150, .188, z))*.062*ease(XS+.030, XS-.012, x)*ease(.72, 1.18, x)
def form(c):
    X = [-2.48, -2.10, -1.42, -.80, -.25, .40, .95, 1.44, 1.95, 2.44]
    side0 = Grid(X, [.14, .30, .50, .70, .86, 1.0], [
        [.72, .82, .865, .835, .825, .835, .855, .865, .82, .70],
        [.81, .905, .945, .890, .875, .885, .915, .930, .895, .79],
        [.845, .935, .965, .905, .885, .892, .920, .940, .915, .835],
        [.850, .932, .960, .900, .872, .878, .902, .925, .905, .840],
        [.825, .902, .932, .870, .835, .840, .862, .885, .865, .800],
        [.78, .845, .87, .81, .775, .78, .80, .82, .80, .74]], .045)
    def side(x, y):
        fl = sum(.008*ease(R+.20, R+.005, np.hypot(x-xw, y-yw)) for xw, yw, R in ((1.44, .345, .385), (-1.42, .355, .40)))*ease(.74, .58, y)
        return side0(x, y)+fl+ridge(y-sh(x), .024, .055, .15+.05*ease(-.2, -1.0, x), .007)*ease(2.42, 2.0, x)*(.75+.75*ease(-.2, -1.05, x))
    top = lambda x, z: TOP(x, z)+bulge(x, z)+intake(x, z)
    nx = np.array([2.455, 2.422, 2.380, 2.325, 2.205]); nose = Grid([.12, .26, .40, .52, .61, .70, .750, .88], [0, .35, .65, .84, .96], [[a-.215, a-.140, a-.098, a-.070, a-.040, a-.012, a, a-.10] for a in nx], .022)
    tx = np.array([-2.482, -2.478, -2.460, -2.415, -2.29]); tail = Grid([.14, .30, .44, .56, .65, .78, .86, .93, 1.10], [0, .40, .66, .84, .96], [[a+.235, a+.105, a+.055, a+.040, a+.060, a+.050, a+.014, a, a-.004] for a in tx], .020)
    gx = [-2.3, -1.9, -1.4, -.9, -.4, 0, .4, .75, 1.1]; g0 = np.array([.50, .625, .735, .785, .805, .808, .795, .755, .69])
    gside = Grid(gx, [.85, .98, 1.12, 1.24, 1.34], [g0, g0-.030, g0-.095, g0-.170, g0-.245], .04)
    r0 = np.array([.72, .905, .985, 1.095, 1.205, 1.285, 1.326, 1.330, 1.285, 1.130, .958, .82, .66])
    roof = Grid([-2.45, -2.12, -1.94, -1.60, -1.20, -.84, -.45, -.20, .06, .40, .70, .93, 1.2], [0, .28, .48, .64], [r0, r0-.007, r0-np.array([.035]*6+[.028, .028, .031, .038, .044, .05, .055]), r0-np.array([.10]*4+[.09, .08, .072, .072, .078, .09, .10, .11, .12])], .04)
    bottom = lambda x, z: .190+.13*np.clip((-x-1.80)/.65, 0, 1)**1.4+.03*np.clip((x-1.8)/.6, 0, 1)
    c.bot = bottom; c.low = side
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .075+.02*ease(1.0, 2.0, x), nose=.045, tail=.035, bottom=.06, roof=.11, join=.05), tris=(45000, 7600, 1200))
def outline(sig, *arcs):
    """closed shape from smooth arcs, its corners rounded by about 1.5 sig; mirrored shapes simply run past z = 0"""
    P = np.concatenate([smooth_pts(a, 16) if len(a) > 2 else np.array(a, float) for a in arcs]); P = np.concatenate([P, P[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(d[-1]/.004); t = np.arange(n)/n*d[-1]; Q = np.stack([np.interp(t, d, P[:, k]) for k in (0, 1)], 1); Q = gaussian_filter1d(Q, sig/.004, axis=0, mode='wrap'); return Q[::2]
def sweep(c, mat, P, N, prof, scale=None, lod=1, sym=True):
    """bar with cross-section prof [(out, up), ...] along points P with outward directions N"""
    P = np.array(P); N = np.array(N); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = N-T*(N*T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; U = np.cross(T, N); U *= np.sign(U[:, 1:2]); s = np.ones(len(P)) if scale is None else scale
    return c.loft(mat, [[p+(n*a+u*b)*k for a, b in prof] for p, n, u, k in zip(P, N, U, s)], sym, lod, crease=50)
def make(c):
    form(c)
    if c.lod == 2: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=.32, agg=4); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    B = c.body; h = c.h; hi = c.lod == 0
    S = lambda x, y: B.hit((x, y, 2), (0, 0, -1)); T = lambda x, z: B.hit((x, 1.6, z), (0, -1, 0)); FR = lambda z, y: B.hit((3, y, z), (-1, 0, 0)); RR = lambda z, y: B.hit((-3, y, z), (1, 0, 0))
    trim = lambda F, name, hgt, r=.0018, on=None: c.lift(F, name, 'chrome', hgt, r, on=on) if hi else c.region(F, name, 'chrome', on)
    # ---- glass
    def pane(proj, F, name, w=.011, mat='glass', post=None):
        K = c._true(proj(F), .04); trim(lambda P: (lambda v, k: v-w*k)(*K(P)), name+'_c', .0045)
        if post: c.region(post, name+'_p', 'gloss', on=[name+'_c'])
        c.sink(proj(F), name, mat, .003 if hi else .0005, .001, 'rubber', on=[name+'_c'])
    def beside(edge, w, sg):
        e = np.array([S(x, y)[0] for x, y in smooth_pts(edge, 8)]); t = np.gradient(e, axis=0); d = np.cross(t, B.normal(e)); d /= np.linalg.norm(d, axis=1)[:, None]; d *= sg*np.sign(d[:, :1]); return B.project(e+d*w)
    fe = [(.550, .978), (.385, 1.075), (.225, 1.158), (.095, 1.212)]; q3 = beside(fe, .058, 1); q3 = q3[(q3[:, 0] > .13) & (q3[:, 0] < .60)]
    ws = poly(outline(.016, [(.690, -.27), (.706, 0), (.694, .28), (.668, .47), (.628, .605)], [(a, b) for a, b in q3[::3, [0, 2]]], [(.085, .42), (.060, .22), (.055, -.3)])); pane(lambda F: c.top(F, .80), ws, 'ws')
    dlo = poly(outline(.010, fe+[(-.05, 1.240), (-.32, 1.248), (-.62, 1.226), (-.88, 1.168), (-1.10, 1.098), (-1.215, 1.052)], [(-1.200, 1.040), (-.98, 1.004), (-.70, .980), (-.30, .968), (.10, .964), (.53, .966)])); pane(lambda F: c.side(F, .40), dlo, 'dlo', post=c.side(stroke([(-.605, 1.4), (-.560, .85)], .034, False), .40))
    rg = poly(outline(.024, [(-.90, -.3), (-.905, .25), (-.93, .455)], [(-.97, .478), (-1.40, .462), (-1.78, .425)], [(-1.86, .385), (-1.885, .22), (-1.89, -.3)])); pane(lambda F: c.top(F, .92), rg, 'rg')
    c.arch(0, .385, lip=.05); c.arch(1, .398, lip=.05)
    # ---- cream stripes: a spear under the crease that widens to the hip, and a pair of lines beside the bonnet bulge
    sw = curve([(-2.3, .080), (-1.2, .078), (.2, .040), (2.0, .016)]); c.region(c.side(lambda u, v: np.maximum(az(v-(sh(u)-.026-sw(u)/2))-sw(u)/2, az(u+.09+(v-.8)*.45)-2.10), .5), 'stripe', 'paint2')
    if c.lod < 2: c.region(c.top(lambda u, v: np.maximum(az(v-bw(u)-.050)-.013, az(u-1.53)-.72), .7), 'bstripe', 'paint2')
    # ---- face: one deep full-width opening with the lamps standing inside it
    gr = poly([(-.2, .696), (.56, .696), (.66, .709), (.845, .705), (.836, .64), (.806, .545), (.735, .524), (.63, .530), (.53, .550), (-.2, .550)], .016); trim(c.front(grow(gr, .012), 1.7), 'gring', .006, .003); c.sink(c.front(gr, 1.7), 'mouth', 'dark', .13, .002, 'gloss', on=['gring'], push=(-1, 0, 0))
    if c.lod < 2: c.grille(c.front(rrect(0, .315, .92, .075, .02), 1.7), 'slot', mesh_mat('dia', .018, .003), 'front', depth=.08, inset=.025, r=.004)
    if c.lod < 2: c.sink(lambda P: np.maximum.reduce([az(az(P[:, 2])-.079)-.066, az(P[:, 0]-XS)-.040, TOP(P[:, 0], P[:, 2])+bulge(P[:, 0], az(P[:, 2]))+.010-P[:, 1]]), 'intake', 'dark', .07, .003, 'gloss', push=(-1, 0, 0))
    c.region(c.top(lambda u, v: np.maximum.reduce([v-.60, ws(u, v)*-1+.016, u-.785+.10*(v/.6)**2, .60-u]), .85), 'cowl', 'trim', ['paint'])
    # ---- vinyl roof: everything of the glasshouse that stands clear of the lower body, edged with a bright bead
    vr = lambda P: .026-np.maximum(az(P[:, 2])-c.low(P[:, 0], P[:, 1]), P[:, 1]-TOP(P[:, 0], az(P[:, 2]))); vf = lambda P: np.maximum(vr(P), P[:, 0]-.60)
    if hi: c.region(lambda P: np.maximum(az(vf(P)-.004)-.018, .92-P[:, 1]), 'fine0', 'paint', ['paint']); c.skin.fine('fine0', .032)
    trim(lambda P: np.maximum(np.maximum(vr(P), .92-P[:, 1]), P[:, 0]-.62), 'vbead', .003, .0015, on=['paint', 'fine0']) if c.lod < 2 else None; c.region(lambda P: np.maximum(vr(P)+.009, P[:, 0]-.61), 'vinyl', 'trim', ['vbead'] if c.lod < 2 else ['paint'])
    # ---- tail: black panel in a chrome frame, four leaning lamp cells a side
    tp = poly([(-.2, .820), (.70, .820), (.835, .805), (.800, .640), (-.2, .640)], .016); trim(c.rear(grow(tp, .011), -1.9), 'tring', .006, .003) if c.lod < 2 else None; c.region(c.rear(tp, -1.9), 'tpan', 'trim', on=['tring'] if c.lod < 2 else None)
    cells = []
    for i in range(4):
        a = .315+i*.116; q = poly([(a, .662), (a+.096, .662), (a+.096+.030, .798), (a+.030, .798)], .010); cells.append(a)
        if hi: c.lamp(c.rear(q, -1.9), f'tc{i}', .040, (1, 0, 0), 'bezel', 'lensR', on=['tpan'])
        elif c.lod == 1: c.region(c.rear(q, -1.9), f'tc{i}', 'tail', on=['tpan'])
    if c.lod == 2: c.region(c.rear(rrect(.55, .73, .46, .13, .01), -1.9), 'tcs', 'tail', on=['tpan']); c.region(c.rear(rrect(0, .425, .32, .13, .01), -1.9), 'pl', 'plate')
    elif hi: c.sink(c.rear(rrect(0, .430, .40, .165, .02), -1.9), 'plw', 'trim', .018, .004, 'paint')
    # ---- shut lines
    on = ['paint', 'stripe', 'bstripe']
    def seam(F):
        n0 = len(c.post)
        if hi:
            for m, mt in (('paint', 'paint'), ('stripe', 'paint2'), ('bstripe', 'paint2')): n = f'band{n0}{m}'; c.region(lambda P: F(P)-.008, n, mt, on=[m]+[o for o in on if o.endswith(m) and o != m]); c.skin.fine(n, .030); on.append(n)
        c.gap(F, on=on)
    seam(c.top(stroke([(.800, -.2), (.805, 0), (.790, .30), (.745, .50), (.735, .640), (.80, .715), (.95, .742), (1.44, .750), (1.95, .732), (2.24, .692), (2.335, .60), (2.366, .35), (2.385, 0), (2.366, -.35)]), .6))
    seam(c.side(stroke([(.560, .958), (.655, .86), (.690, .74), (.700, .55), (.685, .36), (.630, .280), (.50, .262), (-.40, .262), (-.535, .285), (-.595, .38), (-.612, .55), (-.600, .78), (-.570, .968)]), .4))
    bt = stroke(np.concatenate([smooth_pts([(-1.965, -.2), (-1.960, .38), (-1.985, .60), (-2.05, .665), (-2.15, .680)], 14), [(-2.6, .680)]]), 0, False); seam(lambda P: np.maximum(bt(P[:, 0], az(P[:, 2])), .828-P[:, 1]))
    if hi: seam(c.side(lambda u, v: az(rrect(-1.80, .845, .125, .115, .02)(u, v)), .4, signed=-1))
    if c.lod < 2: trim(c.side(stroke([(1.00, .222), (0, .218), (-.965, .222)], .013), .5), 'sill', .004, .002, on=on)
    c.region(c.side(inter(lambda u, v: v-.208, lambda u, v: az(u)-1.05), .5), 'sillb', 'trim', on=on); c.region(lambda P: P[:, 1]-c.bot(P[:, 0], 0)-(.030-.018*ease(.55, .75, az(P[:, 2]))), 'floor', 'dark', on+['sillb'])
    # ---- bumpers: heavy chrome blades that follow the pointed nose and wrap the corners
    prof = [(-.006, -.043), (.006, -.045), (.016, -.038), (.021, -.018), (.0225, .002), (.0195, .022), (.012, .038), (.002, .043), (-.006, .041)]
    def bumper(y, sg, pts, li):
        P = []; N = []
        for x, z in pts: o = np.array([sg*1.45, y, 0]); d = np.array([x, y, z])-o; d /= np.linalg.norm(d); p, n = B.hit(o+d*1.8, -d); n = n*[1, 0, 1]; n /= np.linalg.norm(n); P.append(p+n*li); N.append(n)
        P = smooth_pts(P, 5); N = smooth_pts(N, 5); N /= np.linalg.norm(N, axis=1)[:, None]; return np.concatenate([P[::-1]*MIR, P[1:]]), np.concatenate([N[::-1]*MIR, N[1:]])
    for y, sg, pts, li in ((.462, 1, [(2.45, 0), (2.43, .12), (2.42, .30), (2.38, .52), (2.32, .72), (2.22, .85), (2.05, .925), (1.96, .94)], .022), (.560, -1, [(-2.48, 0), (-2.47, .25), (-2.46, .50), (-2.42, .72), (-2.32, .86), (-2.14, .935), (-2.0, .95)], .022)):
        P, N = bumper(y, sg, pts, li); t = np.linspace(0, 1, len(P)); sc = np.minimum(1, .30+.70*np.sqrt(np.clip(np.minimum(t, 1-t)/.03, 0, 1))); k = (1, 3, 5)[c.lod]; m = len(P)//2; ix = np.unique(np.r_[np.arange(m, -1, -k), 0, np.arange(m, len(P), k), len(P)-1]); sweep(c, 'chrome', P[ix], N[ix], prof if hi else prof[::2] if c.lod == 1 else [prof[0], prof[3], prof[5], prof[8]], sc[ix], 2, False)
    m = np.array([.470, 1.045, .895]); ax = np.array([1., 0, 0]); LY = .619; LL = [(.728, .0745), (.560, .0530)]
    lx = lambda z: FR(z, LY)[0][0]-(.040 if c.lod < 2 else -.004)
    gx = lambda z, y, d=.030: np.array([FR(az(z), y)[0][0]-(d if c.lod < 2 else 0), y, z])
    if not hi:   # closes the slit between wheel house and skin
        for xw, yw, R in ((h['xf'], h['rf'], .393), (h['xr'], h['rr'], .406)): A = [np.array([xw+R*math.cos(a), yw+R*math.sin(a), 0]) for a in np.linspace(-.35, math.pi+.35, 13)]; c.loft('dark', [[q+[0, 0, .86] for q in A], [q+[0, 0, c._zat(q)-.004] for q in A]], True, 2, False, closed=False)
    if c.lod > 1:
        for z, r in LL: c.lathe('refl', [(.0005, 0), (r, .003)], (lx(z), LY, z), ax, 24, lod=2); c.lathe('chrome', [(r, .004), (r+.009, .004), (r+.010, -.05)], (lx(z), LY, z), ax, 24, lod=2)
        c.tube('chrome', [gx(q, LY) for q in (-.47, -.2, 0, .2, .47)], .009, 6, False, 2, False, False); c.lathe('chrome', [(.0005, .045), (.036, .030), (.048, -.035)], m, (1, 0, -.05), 18, lod=2)
        return
    # ---- grille: black blades behind one bright bar, chevron in the middle
    Z = np.linspace(-.82, .82, 821)
    for y in np.arange(.561, .692, .0145 if hi else .029):
        zz = Z[(gr(az(Z), 0*Z+y) < -.002) & np.all([np.hypot(az(Z)-z, y-LY) > r+.012 for z, r in LL], 0)]
        for sgm in np.split(zz, np.where(np.diff(zz) > .01)[0]+1):
            if len(sgm) > 9 and abs(y-LY) > .008: c.tube('trim', [gx(z, y, .042) for z in np.linspace(sgm[0], sgm[-1], 13 if hi else 3)], .0036 if hi else .006, 6, False, 1, False, False, .8)
    c.tube('chrome', [gx(z, LY, .030) for z in np.linspace(-.490, .490, 25 if hi else 7)], .0070, 10, False, 1, False, False)
    if hi:
        for z in np.arange(.09, .49, .08): c.tube('trim', [gx(z, y, .048) for y in np.linspace(.552, .694, 4)], .0034, 6, True, 0, False, False)
    b = gx(0, LY, .022); c.extrude('chrome', [b+np.array([0, q[1], q[0]]) for q in ((-.050, .034), (-.026, .034), (0, -.006), (.026, .034), (.050, .034), (.012, -.034), (-.012, -.034))], (.007, 0, 0), False, 1, .0015)
    # ---- four headlamps
    for z, r in LL:
        L = np.array([lx(z), LY, z]); c.lathe('chrome', [(r-.010, .004), (r-.008, .009), (r-.002, .012), (r+.004, .012), (r+.009, .007), (r+.010, -.002), (r+.010, -.045)], L, ax, 44, lod=1); c.lathe('bezel', [(r+.009, -.044), (r+.009, -.09)], L, ax, 44)
        c.lathe('refl', [(q*(r-.008), -.045*(1-q*q)) for q in np.linspace(.004, 1, 12 if hi else 5)], L, ax, 44, lod=1, crease=80); c.lathe('low', [(.0005, -.016), (.009, -.018), (.012, -.025), (.012, -.043)], L, ax, 18, lod=1)
        c.lathe('lens', [(q*(r-.009), .005+.015*(1-q*q)) for q in np.linspace(.004, 1, 9)], L, ax, 44, crease=80)
        for u in np.linspace(-.72*r, .72*r, 9): e = math.sqrt((r-.012)**2-u*u); c.tube('lens', [L+(.003+.015*(1-(u*u+y*y)/(r*r)), y, u) for y in np.linspace(-e, e, 11)], .0020, 6, caps=False, soft=False)
    # ---- indicators in the valance, side markers, tail lamp internals
    def pill(mat, p, n, w, hh, d, lod=1, r=None):
        n = n/np.linalg.norm(n); rr = np.cross(UP, n); rr /= np.linalg.norm(rr); u = np.cross(n, rr); a = np.linspace(0, 2*math.pi, 25 if hi else 13)[:-1]; r = r or hh; o = [(math.copysign(max(w-r, 0), math.cos(q))+r*math.cos(q), math.copysign(max(hh-r, 0), math.sin(q))+r*math.sin(q)) for q in a]; c.extrude(mat, [p+rr*x+u*y-n*.006 for x, y in o], n*(d+.006), True, lod, min(d*.4, .003))
    p, n = FR(.615, .325); pill('chrome', p, n, .066, .030, .005, r=.012); pill('amber', p, n, .059, .023, .011, r=.008)
    for x, y, mt in ((2.115, .590, 'amber'), (-2.215, .690, 'reflR')): p, n = S(x, y); pill('chrome', p, n, .050, .0165, .004, r=.005); pill(mt, p, n, .044, .0110, .009, r=.004)
    if hi:
        for a in cells:
            for j in range(4): z = a+.018+j*.0225; c.tube('brake' if j in (1, 2) else 'tail', [RR(z+(y-.665)*.22, y)[0]+[.020, 0, 0] for y in (.672, .73, .790)], .0085, 8, soft=False)
        for y in (.700, .745): c.tube('chrome', [RR(z, y)[0]+[-.0025, 0, 0] for z in np.linspace(.300, .785, 9)], .0022, 6)
    q, n = RR(0, .728); c.text('chrome', 'CORVANE', q+n*.002, (0, 0, 1), UP, .030, .004, space=.75)
    # ---- handles, mirror, bonnet pins, aerial, badges
    H = lambda x, y, e: (lambda q: q[0]+q[1]*e)(S(x, y)); hx, hy = -.440, .865
    if hi: c.tube('chrome', [H(hx-.080, hy, -.002), H(hx-.062, hy, .017), H(hx, hy, .021), H(hx+.062, hy, .017), H(hx+.080, hy, -.002)], [.010, .0095, .009, .0095, .010], 12, flat=.62); p, n = S(hx+.125, hy-.004); c.lathe('chrome', [(.0005, .005), (.009, .005), (.012, .001), (.012, -.003)], p, n, 24)
    c.lathe('chrome', [(.0005, .056), (.016, .052), (.032, .040), (.043, .018), (.048, -.010), (.0495, -.036), (.0495, -.043), (.047, -.045), (.045, -.043)], m, (1, 0, -.05), 36, lod=1, squash=(1.35, .95)); c.lathe('refl', [(.0005, -.041), (.046, -.0415)][::-1], m, (-1, 0, .05), 36, lod=1, squash=(1.35, .95)) if 0 else c.lathe('refl', [(.0005, .042), (.046, .0415)], m, (-1, 0, .05), 36, lod=1, squash=(1.35, .95))
    p, n = S(.490, .935); c.tube('chrome', [p-n*.006, p+n*.016+UP*.018, m+(.004, -.036, -.012)], [.013, .0095, .010], 12, lod=1); c.lathe('chrome', [(.0005, .006), (.020, .005), (.025, .001), (.025, -.004)], p, n, 28)
    p, n = T(2.215, .52); c.lathe('chrome', [(.0005, .003), (.022, .003), (.025, .001), (.025, -.003)], p, n, 28, lod=1); c.tube('chrome', [p-n*.002, p+n*.020], .0052, 10); c.tube('alu', [p+n*.012+(-.026, 0, -.004), p+n*.012+(.022, 0, .004), p+n*.0125+(.026, 0, .010), p+n*.009+(-.020, 0, .010)], .0016, 6, soft=False); c.tube('trim', [p+n*.012+(-.026, 0, -.004), p+n*.005+(-.05, 0, .03), T(2.13, .57)[0]+n*.004, T(2.10, .60)[0]+n*.002], .0018, 6)
    p, n = T(.98, .775); c.lathe('chrome', [(.0005, .016), (.009, .014), (.014, .006), (.017, -.003)], p, n, 20, False); c.tube('chrome', [p+n*.01, p+n*.12+(-.03, 0, 0), p+(-.20, .74, .02)], [.0032, .0026, .0012], 6, False, 1)
    for sg in (1, -1): p, n = B.hit((1.13, TOP(1.13, .17)+.052, sg*2), (0, 0, -sg)); c.text('chrome', '440', p+n*.001, np.cross(UP, n), UP, .026, .003, space=.10, style='oblique'); p, n = B.hit((1.02, .625, sg*2), (0, 0, -sg)); c.text('chrome', 'Sabre', p+n*.0015, np.cross(UP, n), UP, .042, .003, font='STIXGeneral', style='italic')
    # ---- plate, exhausts, chin
    q, n = RR(0, .430); c.plate((q[0]+(.006 if hi else -.010), .430, 0), 'SB 440', -1, .32, .115, tilt=-.10)
    for z in (.500, .592): c.exhaust((-2.415, .262, z), .036, .17, (-1, -.06, 0), squash=(1.25, .85))
    c.lathe('dark', [(.09, 0), (.10, -.01), (.10, -.42), (.06, -.44)], (-1.88, .285, .52), (-1, 0, 0), 20, True, 1, squash=(1.5, .75))
    P, N = bumper(.232, 1, [(2.3, 0), (2.3, .2), (2.28, .45), (2.2, .66), (2.08, .80), (1.96, .86)], -.012); c.loft('trim', [[p, p+n*.010-UP*.075, p+n*.002-UP*.077, p-n*.012] for p, n in zip(P, N)], False, 1)
    # ---- wipers parked under the bonnet edge
    W = lambda x, z, e: (lambda q: q[0]+q[1]*e)(T(x, z))
    for z0 in (-.36, .10):
        E = lambda z: .700-.17*z*z-.020; p, n = T(.745, z0); c.lathe('trim', [(.0005, .012), (.009, .010), (.012, .004), (.013, -.004)], p, n, 20, False); mm = z0+.24; f = lambda t: (.745*(1-t)+E(mm)*t, z0*(1-t)+mm*t)
        c.tube('alu', [p+n*.009, W(*f(.2), .012), W(*f(.45), .013), W(*f(.75), .013), W(E(mm), mm, .012)], [.0045, .0036, .0030, .0026, .0024], 8, False)
        for rm, e, k in (('trim', .0085, .0028), ('rubber', .0045, .0022)): c.tube(rm, [W(E(z), z, e) for z in np.linspace(mm-.20, mm+.18, 9)], k, 6, False, 0, True, False)
if __name__ == '__main__': bake('sabre', make, dict(bot=.17, head=[2.35, .64, .66], tail=[-2.42, .73, .60], mirror=[.46, 1.04, .90]))
