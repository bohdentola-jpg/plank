"""Nordhavn Dunefang T1: desert-raid race truck on long-travel suspension.  python3 bake/cars/dunefang.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
import carkit, fast_simplification
def solid(c, f, tris, box=None):
    """like Car.shape, for a body given directly as one implicit function f(x, y, |z|) < 0"""
    h = c.h; c.body = B = Body(f); st = (.0135, .024, .045)[c.lod]; bx = box or (h['L'][1]-.15, h['L'][0]+.15, .04, h['H']+.12); xs, ys = np.arange(bx[0], bx[1], st), np.arange(bx[2], bx[3], st); zs = np.arange(0, int(1.17/st))*st
    X = np.meshgrid(xs, ys, zs, indexing='ij'); D = f(*[q.ravel() for q in X]).reshape(X[0].shape).astype(np.float32); D = np.concatenate([D[:, :, :0:-1], D], 2); v, t, _, _ = marching_cubes(D, 0, spacing=(st,)*3); v = v+[xs[0], ys[0], -zs[-1]]
    for ag in (2, 5, 8):   # the simplifier can stall above its target: push harder then
        if len(t) > tris[c.lod]*1.05: v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=1-tris[c.lod]/len(t), agg=ag)
    v = B.project(v.astype(float), 6); n = B.normal(v); fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
    if (fn*n[t[:, 0]]).sum(1).mean() < 0: t = t[:, ::-1]
    c.skin = Sheet(v, t.astype(int), n, B); c.mats = {'paint': 'paint'}; return c
def glyphs(txt, u0, v0, size, flip=1, slant=0., stretch=1., space=0.):
    """lettering as a 2-D shape centred at (u0, v0), cap height `size`; flip=-1 where the reading direction runs along -u.  Cut into the skin with region() it follows every curve"""
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties; fp = FontProperties(family='DejaVu Sans', weight='bold'); x = 0; P = []
    for ch in txt:
        if ch == ' ': x += 40; continue
        a = lambda q: TextPath((0, 0), q, size=100, prop=fp).get_extents().x1
        P += [np.array(q[:-1] if np.allclose(q[0], q[-1]) else q)+[x, 0] for q in TextPath((0, 0), ch, size=100, prop=fp).to_polygons(closed_only=True) if len(q) > 3]; x += a(ch+'.')-a('.')+space*100
    A = np.concatenate(P); k = size/72.9; m = (A[:, 0].min()+A[:, 0].max())/2; F = [_ring(np.stack([u0+flip*((p[:, 0]-m)*stretch+(p[:, 1]-36.5)*slant)*k, v0+(p[:, 1]-36.5)*k], 1)) for p in P]
    def f(u, v):
        D = np.stack([g(u, v) for g in F]); s = np.where((D < 0).sum(0) % 2 == 1, -1, 1); return s*np.abs(D).min(0)
    return f
def _ring(p): return lambda u, v: carkit._segd(np.ravel(u).astype(float), np.ravel(v).astype(float), np.ascontiguousarray(p, float), True).reshape(np.shape(u))

def make(c):
    h = c.h; xf, xr, RT = h['xf'], h['xr'], h['rf']; RV = .605; ZI = .50
    # ---- lower body: tub, sloping nose and high wings in one skin, with swollen flares over the wheels
    side0 = Grid([-2.3, -1.54, -.95, -.3, .3, .9, 1.56, 2.24], [.48, .62, .85, 1.05, 1.22, 1.40], [
        [.90, .90, .84, .82, .82, .84, .88, .80], [.93, .93, .895, .885, .885, .89, .91, .84], [.95, .95, .925, .92, .92, .92, .93, .86],
        [.95, .95, .925, .915, .915, .915, .93, .85], [.92, .92, .90, .89, .885, .885, .90, .82], [.86, .86, .84, .83, .82, .82, .84, .76]], .035)
    def rad(x, y, xw, p=2.7, dy=0.): return (np.abs(x-xw)**p+np.abs(y-RT-dy)**p+1e-9)**(1/p)
    def side(x, y):
        s = side0(x, y)
        s = s+ridge(y-(1.075-.045*x), .020, .05, .16, .011)-.030*bump(y, .80, .13)*bump(x, .02, .55)
        for xw in (xf, xr): s = smax(s, 1.088-.75*smax(rad(x, y, xw)-.700, 0*x, .06), .05)
        return s
    top0 = Grid([-2.3, -1.9, -1.54, -1.1, -.7, 0, .7, 1.0, 1.3, 1.56, 1.9, 2.24], [0, .34, .58, .80, 1.05], [
        [1.20, 1.22, 1.25, 1.27, 1.29, 1.31, 1.325, 1.288, 1.247, 1.205, 1.135, 1.050],
        [1.20, 1.22, 1.25, 1.27, 1.28, 1.30, 1.315, 1.275, 1.232, 1.190, 1.120, 1.035],
        [1.18, 1.215, 1.25, 1.265, 1.27, 1.27, 1.270, 1.205, 1.155, 1.125, 1.075, 1.000],
        [1.17, 1.225, 1.26, 1.255, 1.25, 1.25, 1.250, 1.238, 1.236, 1.226, 1.165, 1.060],
        [1.11, 1.175, 1.21, 1.185, 1.17, 1.17, 1.170, 1.190, 1.202, 1.195, 1.130, 1.020]], .035)
    top = lambda x, z: top0(x, z)+ridge(z-.30, .010, .08, .20, .010)*ease(.72, 1.0, x)*ease(2.2, 1.95, x)
    nose = Grid([.48, .64, .80, .93, 1.03, 1.2], [0, .40, .70, .95, 1.10], [[1.80, 1.98, 2.14, 2.225, 2.225, 2.10], [1.79, 1.97, 2.125, 2.205, 2.205, 2.08], [1.77, 1.94, 2.09, 2.165, 2.16, 2.03], [1.74, 1.90, 2.035, 2.10, 2.09, 1.96], [1.68, 1.83, 1.96, 2.02, 2.005, 1.87]], .03)
    tail = Grid([.60, .90, 1.05, 1.2, 1.4], [0, .6, .95, 1.1], [[-2.14, -2.22, -2.25, -2.22, -2.10], [-2.14, -2.22, -2.25, -2.22, -2.10], [-2.10, -2.18, -2.205, -2.17, -2.05], [-2.03, -2.10, -2.12, -2.09, -1.97]], .03)
    # compact cab
    gside = Grid([-1.1, -.7, -.2, .3, .9], [1.10, 1.30, 1.55, 1.78, 1.95], [[.80, .86, .875, .87, .82], [.765, .825, .845, .84, .79], [.70, .765, .785, .775, .72], [.635, .70, .72, .705, .65], [.58, .64, .66, .645, .59]], .03)
    roof = Grid([-1.15, -.96, -.80, -.66, -.3, .05, .22, .34, .70, .86, 1.0], [0, .35, .65, .85], [[.70, 1.27, 1.70, 1.835, 1.872, 1.860, 1.822, 1.720, 1.350, 1.185, 1.04], [.70, 1.27, 1.69, 1.828, 1.865, 1.852, 1.810, 1.705, 1.333, 1.165, 1.02], [.68, 1.24, 1.66, 1.800, 1.838, 1.822, 1.770, 1.655, 1.275, 1.105, .96], [.64, 1.20, 1.61, 1.750, 1.790, 1.770, 1.700, 1.575, 1.190, 1.02, .87]], .03)
    # open space around each wheel (true z), and the cut-away rear between the wings
    fline = lambda z: .785+.17*(z-.5)
    def void(x, y, z):
        a = np.maximum(rad(x, y, xf)-RV, 0*x-9); a = smin(a, np.maximum(xf-x, y-fline(z)), .06); b = smin(rad(x, y, xr)-RV, np.maximum(x-xr, y-.965), .06); return smax(np.minimum(a, b), ZI-z, .03)
    bay = lambda x, y, z: smax(smax(z-.60, x+1.02, .04), -9-y, .04)
    def f(x, y, z):
        b = smax(z-side(x, y), y-top(x, z), .055); b = smax(b, x-nose(y, z), .06); b = smax(b, tail(y, z)-x, .05); b = smax(b, .52-y, .05)
        g = smax(z-gside(x, y), y-roof(x, z), .11); g = np.maximum(g, 1.05-y); q = smin(b, g, .035); q = smax(q, -bay(x, y, z), .03); return smax(q, -void(x, y, z), .035)
    solid(c, f, (38000, 7200, 4200)); B = c.body
    wf = lambda P: np.minimum(void(P[:, 0], P[:, 1], np.abs(P[:, 2])), bay(P[:, 0], P[:, 1], np.abs(P[:, 2])))
    if c.lod == 0: c.region(lambda P: wf(P)-.030, 'lip', 'gloss')
    c.region(lambda P: wf(P)-(.012 if c.lod == 0 else .022), 'well', 'dark')
    # ---- glass
    def pane(F, n, m='glass', frame=.018):
        if c.lod == 0: return c.glass(F, n, m, frame=frame)
        if c.lod == 1: c.region(lambda P: F(P)-frame, n+'_f', 'gloss')
        c.region(F, n, m)
    arc = lambda x0, k, z0, z1, n=9: [(x0-k*z*z, z) for z in np.linspace(z0, z1, n)]
    ws = poly(arc(.690, .13, -.2, .69)+arc(.290, .11, .60, -.2), .03); pane(c.top(ws, 1.2), 'ws', frame=.024)
    dw = poly([(.50, 1.325), (.135, 1.725), (-.40, 1.745), (-.575, 1.640), (-.500, 1.425), (-.36, 1.325)], .035); pane(c.side(dw, .5), 'dw', frame=.018)
    # ---- livery: black lower edge, sand flash that climbs over the rear wing, number panels
    side_ = lambda F, sg=0: c.side(F, .62, signed=sg); PO = ['paint', 'sand', 'blk']
    c.region(side_(lambda u, v: v-(.655+.03*u)), 'blk', 'gloss', ['paint'])
    for i, q in enumerate(([(-.66, .60), (-.40, .60), (-.95, 1.60), (-1.20, 1.60)], [(-.34, .60), (-.27, .60), (-.82, 1.60), (-.89, 1.60)])[:2 if c.lod < 2 else 1]): c.region(side_(poly(q)), f'sand{i}', 'paint2', ['paint'])
    if c.lod < 2: c.region(side_(union(poly([(1.14, 1.0), (1.21, 1.0), (.84, 1.5), (.77, 1.5)]), poly([(1.25, 1.0), (1.28, 1.0), (.91, 1.5), (.88, 1.5)]))), 'sand2', 'paint2', ['paint'])
    if c.lod < 2:
        pan = poly([(.52, .735), (.56, 1.015), (.02, 1.015), (-.10, .735)], .03); c.region(side_(pan), 'panel', 'gloss', ['paint']); c.skin.fine('panel', .07) if c.lod else 0
        for sg in (1, -1): c.region(side_(glyphs('27', .245, .875, .195, sg, .16*sg, 1.02, .02), sg), f'num{sg}', 'plate', ['panel'])
        c.region(c.top(poly([(1.60, -.235), (1.60, .235), (2.02, .205), (2.02, -.205)], .025), .9, True), 'hpan', 'gloss', ['paint']); c.skin.fine('hpan', .08) if c.lod else 0; g27 = glyphs("27", 0, -1.80, .27, 1, 0, 1.02, .02); c.region(c.top(lambda x, z: g27(-z, -x), .9, True), 'hnum', 'plate', ['hpan'])
    if c.lod == 0: c.region(lambda P: np.maximum(P[:, 1]-.785, 1.70-P[:, 0]), "blk2", "gloss", ["paint"])
    # ---- face: mesh mask with the maker's zigzag, fang lamps falling from the wing tips
    mask = poly([(-.1, .985), (.505, .985), (.475, .800), (-.1, .800)], .02); c.region(c.front(grow(mask, .022), 1.7), 'mask', 'gloss', ['paint'])
    def zig(z, y): v = y-.893-(np.abs(np.mod(z, .148)-.074)-.037)*.62; return np.abs(np.mod(v, .0465)-.02325)-.0060
    c.grille(c.front(mask, 1.7), 'grille', zig if c.lod == 0 else mesh_mat('bar', .046, .013), 'front', 'trim', depth=.09, inset=.014, thick=.016, wall='gloss', on=['mask'], cell=.03, r=.004)
    fang = poly([(.560, .815), (.572, .980), (.60, 1.004), (.985, .990), (.960, .940), (.700, .905), (.600, .812)], .012)
    if c.lod < 2: c.region(c.front(grow(fang, .012), 1.7), 'head_b', 'gloss', ['paint', 'mask'])
    c.lamp(c.front(fang, 1.7), 'head', .075, (-1, 0, 0), lens='lens' if c.lod < 2 else 'gloss', seal=0, on=['head_b', 'paint'])
    tl = rrect(.86, 1.078, .28, .062, .016); c.region(c.rear(grow(tl, .012), -1.8), 'tail_b', 'gloss', ['paint', 'sand0', 'sand1']); c.lamp(c.rear(tl, -1.8), 'tail', .045, (1, 0, 0), lens='lensR', seal=0, on=['tail_b'])
    rw = poly([(-.50, 1.38), (.50, 1.38), (.44, 1.64), (-.44, 1.64)], .03); pane(c.rear(rw, -.6), 'rw', 'privacy', frame=.018)
    # ---- outlets and intakes
    if c.lod < 2:
        lv = poly([(.98, .150), (1.42, .125), (1.42, .335), (.98, .420)], .025); c.grille(c.top(lv, 1.0), 'hoodv', (lambda u, v: np.abs(np.mod(u, .055)-.0275)-.014) if c.lod == 0 else mesh_mat('vbar', .055, .02), 'top', 'gloss', depth=.07, inset=.004, thick=.012, r=.004, on=['paint'])
        ci = poly([(-.655, 1.385), (-.700, 1.600), (-.765, 1.590), (-.845, 1.385)], .02); c.grille(c.side(ci, .5), 'cint', mesh_mat('hex', .020, .0036), 'side', depth=.08, inset=.03, r=.006, on=['paint', 'sand0', 'sand1'])
        wl = poly([(1.30, 1.135), (1.74, 1.115), (1.72, 1.165), (1.32, 1.185)], .012); 
    # ---- shut lines
    c.gap(c.side(loop([(.690, .585), (.690, 1.255), (.565, 1.318), (.165, 1.768), (-.430, 1.788), (-.635, 1.665), (-.600, 1.255), (-.600, .585)], .04), .4))
    c.gap(c.top(stroke([(.775, -.1), (.770, .45), (.775, .555), (.86, .615), (1.3, .640), (1.72, .632), (1.98, .60), (2.12, .555)]), .95))
    if c.lod == 0: c.gap(c.side(stroke([(.775, 1.30), (.775, .50)], 0, False), .60)); c.gap(c.side(stroke([(-.905, 1.235), (-.80, 1.13), (-.78, .50)], 0, False), .60))
    if c.lod == 0: c.gap(c.side(lambda u, v: np.abs(rrect(-.18, 1.52, .34, .27, .03, -.05)(u, v)), .5), .003, .003, on=['dw'])
    q = c.skin.take('well', True)   # wheel tunnels are never seen square on: keep them coarse
    if len(q.F) > (n := (4000, 600, 250)[c.lod]): v, t = fast_simplification.simplify(q.V.astype(np.float32), q.F.astype(np.int32), target_reduction=1-n/len(q.F), agg=3); q.V = v.astype(float); q.F = t.astype(int); q.N = B.normal(q.V)
    c.add('dark', q.V, q.N, q.F, False, 2)
    # ================================================================ loose parts
    ao = c._ao   # sky light bounced off the ground reaches the running gear: the ray-traced shade alone would hide it
    def lit():
        ao()
        for m in ('silver', 'paint2', 'alu', 'gunmetal', 'black'):
            if m in c.out: e = c.out[m]; e[3] = np.where(e[0][:, 1] < 1.06, np.maximum(e[3], .30)**.6, e[3])
    c._ao = lit
    up = np.array([0, 1., 0])
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2.4, z), (0, -1, 0)); return p+n*d
    def sd(x, y, d=0.): p, n = B.hit((x, y, 2), (0, 0, -1)); return p+n*d
    def slab(mat, b, sym=True, lod=0, bevel=.004): x0, x1, y0, y1, z0, z1 = b; return c.extrude(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, y1-y0, 0), sym, lod, bevel)
    def bar(mat, pts, r, n=12, sym=True, lod=1): return c.tube(mat, pts, r, n, sym, lod, True, False)
    cage = 'gunmetal'
    # ---- lamps
    if c.lod < 2:
        for z, y, r in ((.640, .945, .027), (.735, .952, .021), (.815, .960, .018)): (c.projector(fr(z, y, -.040), (1, 0, .05), r) if c.lod == 0 else c.lathe('low', [(r, 0), (r*.7, .008), (.0005, .012)], fr(z, y, -.030), (1, 0, 0), 16, lod=1))
        c.tube('drl', [fr(z, y, -.012) for z, y in ((.952, .977), (.80, .987), (.62, .988), (.587, .965), (.578, .90), (.576, .84))], .0060, 8, lod=1); c.tube('amber', [fr(z, y, -.02) for z, y in ((.88, .955), (.945, .963))], .006, 6)
        for k in range(6): p = rr(.755+.043*k, 1.078, -.022); c.lathe('refl', [(.018, .002), (.014, -.008), (.005, -.014)], p, (-1, 0, 0), 16) if c.lod == 0 else 0; c.lathe('brake' if k < 3 else 'tail' if k < 5 else 'amber', [(.0095, -.010), (.008, .002), (.0005, .005)], p, (-1, 0, 0), 12, lod=1)
        c.tube('tail', [rr(z, 1.106, -.008) for z in np.linspace(.735, .985, 5)], .004, 6, lod=1)
    # ---- roof: ram scoop, lamp bar, aerials
    ry = float(tp(-.2, 0)[1])
    def scoop(x, y, z):
        a = np.abs(z); x = x+.05; t = np.clip((.0-x)/.72, 0, 1); hi = ry+.125-.085*t**1.6; w = .235-.070*t; f = smax(a-w-.10*(ry+.06-y), y-hi, .035); f = smax(f, x-.0-.55*(y-ry), .012); return smax(f, -.76-x, .02)
    def scoop_(x, y, z): X = x+.05; m = smax(smax(np.abs(z)-.200, y-ry-.104, .03), ry+.012-y, .02); return smax(scoop(x, y, z), -np.maximum(m, -.16-X), .008)
    c.sdf(lambda V, N: [('dark', scoop(V[:, 0], V[:, 1], V[:, 2]) < -.014), ('paint', V[:, 0] > -9)], scoop_, (-.85, ry-.05, -.30), (.10, ry+.15, .30), .008, False, 2, 6000)
    bx = lambda z: .262-.10*z*z
    c.sdf('gloss', lambda x, y, z: smax(smax(np.abs(x-bx(z)+.012)-.040, np.abs(y-1.905+.05*z*z)-.040, .02), np.abs(z)-.575, .03), (.12, 1.83, -.60), (.33, 1.96, .60), .008, False, 2, 3000)
    for i, z in enumerate((.072, .214, .356, .498)):
        p = np.array([bx(z)+.029, 1.905-.05*z*z, z]); d = (1, -.03, .2*z)
        c.lathe('refl', [(.0335, .002), (.031, 0), (.024, -.010), (.010, -.017), (.002, -.018)][::1 if c.lod == 0 else 2], p, d, 24, True, 1); c.lathe('low' if i % 2 == 0 else 'refl', [(.011, -.016), (.0105, -.004), (.0005, 0)], p, d, 14, True, 1); c.lathe('gloss', [(.040, -.004), (.040, .004), (.0345, .005), (.0335, 0)], p, d, 24)
        c.lathe('lens', [(.034, .003), (.02, .006), (.0005, .0075)], p, d, 20)
    for z in (.143, .427): slab('trim', (bx(z)-.05, bx(z)-.02, 1.835, 1.88, z-.012, z+.012))
    for z, x, l in ((.52, -.60, .62), (-.52, -.60, .46)): p = tp(x, z); c.lathe('rubber', [(.0005, .032), (.008, .030), (.016, .006), (.018, -.004)], p, (0, 1, 0), 14, False); c.tube('trim', [p, p+[-.02, l*.5, 0], p+[-.07, l, 0]], [.0035, .0025, .0012], 5, False, 1)
    p = tp(-.52, .36); c.lathe('plate', [(.0005, .030), (.030, .026), (.042, .014), (.044, -.004)], p, (0, 1, 0), 24, False)
    # ---- mirrors
    def mir(x, y, z): u, v, w = x-.515, y-1.425, z-.985; return smax((np.abs(u/.07)**2.6+np.abs(v/.085)**2.8+np.abs(w/.100)**2.8)**(1/2.7)*.07-.07, (.485+.22*w)-x, .010)
    c.sdf(lambda V, N: [('gloss', N[:, 0] < -.75), ('carbon', V[:, 0] > -9)], mir, (.42, 1.32, .87), (.60, 1.53, 1.10), .006, tris=2600)
    c.loft('refl', [[(.4815+.22*(z-.985), 1.425+.070*k*(1-(abs(z-.985)/.090)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.900, 1.070, 13)], caps=False, closed=False)
    for y0, y1 in ((1.285, 1.395), (1.30, 1.440)): bar('carbon', [(.60, y0, .835), (.525, y1, .930)], .010, 8, lod=1 if y0 < 1.29 else 0)
    # ---- skid plate, nose hoop, tow loops
    nz = (30, 8, 4)[c.lod]; zs = np.linspace(-.46, .46, nz); S = []
    for x, y in ((2.155, .765), (2.075, .640), (1.975, .545), (1.86, .492), (1.72, .478), (.95, .470)):
        t = [(x-.05*max(0, abs(z)-.36), y-.008*np.clip(np.cos(z*2*np.pi/.184)*3, -1, 1)*(abs(z) < .41)+.18*max(0, abs(z)-.42), z) for z in zs]; S.append(t+[(a-.006, b+.008, z) for a, b, z in t[::-1]])
    c.loft('alu', S, False, 2, crease=30)
    if c.lod == 0: [c.lathe('trim', [(.0005, .003), (.009, .002), (.012, 0)], (2.085-.05*max(0, z-.36), .668+.18*max(0, z-.42), z), (.84, -.54, 0), 10) for z in (.0, .15, .30, .435)]
    slab('trim', (-1.02, .95, .478, .520, -.66, .66), False, 2, .01)
    bar(cage, [(2.02, .60, .40), (2.17, .700, .40), (2.225, .775, .36), (2.225, .775, -.36), (2.17, .700, -.40), (2.02, .60, -.40)], .019, 12, False)
    if c.lod == 0:
        for x, y, w in ((2.030, .592, .11), (1.955, .533, .13)):
            for z in (0, .25): c.extrude('dark', [(x+.030*b+.002-.05*max(0, z+a*w*.5-.36), y+.036*b-.002, z+a*w*.5) for a, b in ((-1, -.3), (-.8, -.42), (.8, -.42), (1, -.3), (1, .3), (.8, .42), (-.8, .42), (-1, .3))], (.0015, -.0015, 0), z > 0, 0, .0004)
    for z in (.20,): c.tube('reflR', [(2.08, .640, z-.045), (2.17, .640, z-.050), (2.225, .646, z), (2.17, .640, z+.050), (2.08, .640, z+.045)], .012, 10, lod=0)
    # ---- running gear: chassis boxes, diffs, wishbones, twin dampers, shafts, uprights
    for xw, s in ((xf, 1), (xr, -1)):
        if s < 0: c.loft('trim', [[(x, y, z) for y, z in ((.455, -w), (.455, w), (t, w*1.05), (t+.04, w*.7), (t+.04, -w*.7), (t, -w*1.05))] for x, w, t in ((-1.0, .52, .62), (-1.25, .33, .62), (-1.95, .30, .60), (-2.12, .24, .58))], False, 2)
        c.lathe('gunmetal', [(.0005, .115), (.075, .110), (.125, .075), (.140, .03), (.140, -.03), (.125, -.075), (.075, -.11), (.0005, -.115)], (xw, .515, .34 if s > 0 else .30), (0, 0, 1), 22, lod=1)
        zi = .47 if s > 0 else .31
        for (x0, y0, z0), (x1, y1, z1), r in (((xw-.30, .500, zi), (xw-.03, .372, .755), .030), ((xw+.30, .500, zi), (xw+.03, .372, .755), .030), ((xw-.22, .745, zi+.02), (xw-.02, .640, .765), .021), ((xw+.22, .745, zi+.02), (xw+.02, .640, .765), .021)):
            bar('silver', [(x0, y0, z0), (x1, y1, z1)], r, 14); c.lathe('rubber', [(r*.9, -.028), (r*1.55, -.024), (r*1.55, .024), (r*.9, .028)], (x0, y0, z0), (1, 0, 0), 12)
        c.extrude('silver', [(xw-.165, .437, .53), (xw+.165, .437, .53), (xw+.040, .374, .755), (xw-.040, .374, .755)], (0, .012, .004), lod=1); bar('silver', [(xw-.115, .685, .61), (xw+.115, .685, .61)], .012, 8, lod=0)
        c.loft('black', [[(xw+a*w, y, z+b*.026) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, z in ((.345, .035, .765), (.40, .065, .770), (.55, .070, .775), (.62, .045, .775), (.668, .030, .770))], lod=1)
        for x in (xw-.115, xw+.115):   # coil-over and bypass damper side by side
            a = np.array([x, .445, .655]); b = np.array([x+(x-xw)*.35, 1.035, .535]); L = b-a; at = lambda t: a+L*t; cx = x > xw
            c.tube('alu', [a, at(.52)], .016, 10, lod=1, soft=False); c.tube('black' if cx else 'alu', [at(.42), b], .036, 16, lod=1, soft=False); c.lathe('rubber', [(.012, -.022), (.026, -.020), (.026, .020), (.012, .022)], a, (1, 0, 0), 14)
            if cx and c.lod < 2: n = 100 if c.lod == 0 else 38; t = np.linspace(0, 1, n); u = np.cross(L, [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(L, u); w /= np.linalg.norm(w); ph = t*7.5*2*np.pi; c.tube('paint2', a+L*(.07+.80*t)[:, None]+.053*(np.cos(ph)[:, None]*u+np.sin(ph)[:, None]*w), (.0095, .011)[c.lod], 7 if c.lod == 0 else 4, lod=1, soft=False); [c.lathe('alu', [(.03, -.006), (.066, -.006), (.066, .006), (.03, .006)], at(q), L, 24) for q in (.055, .885)]
            elif c.lod == 0: [c.tube('alu', [at(.50)+[dx, 0, .040], at(.90)+[dx, 0, .040]], .008, 7, soft=False) for dx in (-.022, 0, .022)]
        c.tube('iron', [(xw, .515, zi-.06), (xw, .470, .76)], .019, 12, lod=1, soft=False); 
        for z, y in ((zi+.03, .507), (.690, .4775)): c.lathe('rubber', [(.022, -.055), (.030, -.045), (.026, -.036), (.037, -.026), (.032, -.016), (.044, -.005), (.040, .005), (.050, .018), (.050, .035), (.02, .038)], (xw, y, z), (0, .12 if z > .6 else -.12, 1 if z > .6 else -1), 12)
        c.tube('alu', [(xw-s*.17, .56, zi), (xw-s*.115, .515, .765)], .012, 10, soft=False)
        c.tube('rubber', [(xw+.03, .74, zi+.03), (xw+.05, .78, .60), (xw+.03, .66, .70), (xw+.02, .56, .76)], .0055, 6)
    # ---- rear cage
    bar(cage, smooth_pts([(-1.06, .50, .53), (-1.055, 1.00, .575), (-1.035, 1.36, .585), (-.955, 1.70, .545), (-.915, 1.800, .47), (-.900, 1.842, .36), (-.895, 1.850, 0), (-.900, 1.842, -.36), (-.915, 1.800, -.47), (-.955, 1.70, -.545), (-1.035, 1.36, -.585), (-1.055, 1.0, -.575), (-1.06, .50, -.53)], (4, 2, 1)[c.lod]), .023, 14, False, 2)
    bar(cage, smooth_pts([(-.945, 1.735, .53), (-1.40, 1.605, .555), (-1.98, 1.335, .565), (-2.150, 1.215, .56), (-2.225, 1.06, .54), (-2.235, .90, .50), (-2.17, .66, .42), (-2.10, .58, .36), (-1.90, .555, .33)], (4, 2, 1)[c.lod]), .023, 14, True, 2)
    for a, b, r in (((-1.05, 1.02, .575), (-1.95, 1.345, .565), .017), ((-1.055, .60, .54), (-1.62, 1.500, .560), .019), ((-1.62, 1.500, .560), (-2.232, .92, .505), .017), ((-1.055, .98, .575), (-2.215, .80, .47), .017), ((-1.66, .58, .34), (-1.65, .885, .53), .017)): bar(cage, [a, b], r, 12)
    for x, y, z in ((-2.150, 1.215, .56), (-2.236, .90, .50), (-2.17, .66, .42)): bar(cage, [(x, y, -z), (x, y, z)], .019, 12, False)
    bar(cage, [(-2.236, .90, .30), (-2.17, .66, .10)], .014, 10); bar(cage, [(-1.04, 1.36, .58), (-1.05, 1.0, 0)], .015, 10)
    if c.lod == 0:
        for q in ((-1.05, 1.02, .575), (-1.62, 1.500, .560), (-2.232, .91, .503), (-1.055, .60, .54), (-2.150, 1.215, .56)): c.lathe('gunmetal', [(.0005, .029), (.018, .025), (.028, .010), (.029, 0), (.028, -.010), (.018, -.025), (.0005, -.029)], q, (0, 1, 0), 12, crease=80)
    # ---- two spares, tilted along the cage line
    a = math.radians(24); n = np.array([-math.sin(a), math.cos(a), 0]); u = np.array([math.cos(a), math.sin(a), 0]); w0 = np.array([-1.610, .985, 0]); w1 = w0+n*.322+u*.20
    for o in (w0, w1): spare(c, o, n, u)
    for z in (.20,):   # ratchet straps over the top wheel
        q = [w1+u*a_+n*b_+np.array([0, 0, z]) for a_, b_ in ((.54, -.30), (.475, .06), (.42, .165), (0, .178), (-.42, .165), (-.475, .06), (-.62, -.40))]
        c.loft('fabric', [[p+[0, 0, -.021], p+[0, 0, .021], p+[0, 0, .021]+n*.003, p+[0, 0, -.021]+n*.003] for p in q], lod=1)
    c.lathe('alu', [(.0005, .225), (.022, .225), (.026, .215), (.026, .16), (.070, .155), (.075, .145), (.075, .09)], w1, n, 24, False, 1); c.extrude('alu', [w1+n*.215+u*p+np.array([0, 0, q]) for p, q in ((-.012, -.10), (.012, -.10), (.012, .10), (-.012, .10))], n*.014, False)
    # ---- tank, exhaust, rain light, plate, jack
    slab('carbon', (-1.215, -1.075, .665, 1.02, -.40, .40), False, 1, .02)
    for z in (.105,): c.exhaust((-2.255, .775, z), .043, .15, mat='alu'); c.tube('alu', [(-2.14, .775, z), (-1.98, .73, z), (-1.80, .69, z*1.6)], .040, 14, lod=0)
    slab('gloss', (-2.262, -2.232, 1.155, 1.225, -.17, .17), False, 1); [c.lathe('brake', [(.011, 0), (.009, .006), (.0005, .009)], (-2.262, 1.19, z), (-1, 0, 0), 12, lod=1) for z in (.02, .06, .10, .14)]
    c.extrude('gloss', [(-2.262, .945, -.27), (-2.262, .945, .27), (-2.206, 1.135, .27), (-2.206, 1.135, -.27)], (-.012, -.003, 0), False, 1); c.text('plate', '27', (-2.249, 1.040, 0), (0, 0, 1), (.28, 1, 0), .135, .0025, space=.04)
    c.plate((-2.262, .895, 0), 'NH 27 T1', -1, .36, .080, tilt=.05)
    c.lathe('reflR', [(.0005, .30), (.048, .30), (.055, .29), (.055, -.29), (.048, -.30), (.0005, -.30)], (-1.20, 1.13, 0), (0, 0, 1), 22, False, 1)
    # ---- mud flaps, sliders, small hardware
    for x, y0, y1, lean in ((.905, .560, .235, -.05), (-2.170, .985, .330, -.03)): c.extrude('rubber', [(x, y0, .745), (x, y0, 1.055), (x+lean, y1, 1.055), (x+lean, y1, .745)], (.008, 0, 0), lod=1)
    c.extrude('gunmetal', [(-2.166, .955, .74), (-2.166, .955, 1.06), (-2.166, .985, 1.06), (-2.166, .985, .74)], (-.012, 0, 0)); c.text('plate', 'NORDHAVN', (-2.195, .46, .90), (0, 0, 1), up, .027, .002, space=.10); c.text('plate', 'NORDHAVN', (-2.195, .46, -.90), (0, 0, 1), up, .027, .002, space=.10)
    bar(cage, [(.80, .545, .74), (.74, .512, .865), (-.66, .512, .865), (-.72, .545, .74)], .026, 14, True, 2)
    if c.lod: return
    c.text('plate', 'NORDHAVN', fr(0, 1.020, .0005), (0, 0, -1), up, .020, .002, space=.40)
    for x, z in ((.86, .50), (1.92, .50), (1.45, .565)): p, nn = B.hit((x, 2, z), (0, -1, 0)); c.lathe('alu', [(.0005, .006), (.010, .005), (.012, .002), (.021, .0018), (.022, -.002)], p, nn, 18); c.tube('iron', [p+nn*.006+[-.02, 0, 0], p+nn*.008, p+nn*.006+[.024, 0, .004]], .0022, 5)
    p, nn = B.hit((-.725, 1.165, 2), (0, 0, -1)); c.lathe('alu', [(.0005, .012), (.030, .012), (.034, .008), (.046, .006), (.049, -.002)], p, nn, 28, False); c.lathe('reflR', [(.0005, .020), (.018, .019), (.020, .011)], p, nn, 20, False)
    p, nn = B.hit((-.50, 1.165, 2), (0, 0, -1)); c.sdf('gloss', lambda x, y, z: np.maximum(np.abs(np.hypot(np.maximum(np.abs(x-p[0])-.045, 0), y-p[1])-.017)-.005, np.abs(z-p[2])-.012), (-.58, 1.13, p[2]-.02), (-.42, 1.20, p[2]+.02), .003, lod=0, tris=700)
    ow = lambda x, z: tp(x, z, .012); c.tube('trim', [ow(.72, 0), ow(.62, .03), ow(.50, .06)], [.009, .007, .005], 6, False); c.tube('rubber', [ow(.62, -.34)-up*.006, ow(.565, .04)-up*.006, ow(.50, .42)-up*.006], .0045, 5, False)

def spare(c, o, n, u):
    """an off-road tyre on a bead-lock rim lying with its axle along n"""
    v = np.cross(n, u); w = .15; R0 = .452
    c.lathe('tyre', [(.232, -w*.80), (.245, -w*.98), (.31, -w*1.06), (.375, -w*1.02), (.425, -w*.92), (.448, -w*.74), (R0, -w*.35), (R0, w*.35), (.448, w*.74), (.425, w*.92), (.375, w*1.02), (.31, w*1.06), (.245, w*.98), (.232, w*.80)], o, n, 60 if c.lod == 0 else 36, False, 2, 30)
    c.lathe('black', [(.030, .030), (.075, .030), (.085, .055), (.150, .040), (.190, .020), (.205, .06), (.212, w*.80), (.222, w*.93), (.240, w*.97), (.246, w*.90)], o, n, 60 if c.lod == 0 else 40, False, 1, 30);
    c.lathe('dark', [(.0005, .012), (.236, .010)], o, n, 24, False, 2)
    if c.lod: return
    P = lambda r, t, z: o+n*z+(u*math.cos(t)+v*math.sin(t))*r
    for k in range(24): c.lathe('alu', [(.0005, .006), (.0055, .006), (.0065, 0)], P(.231, k/24*2*math.pi, w*.96), n, 6, False)
    for k in range(6): t = (k+.5)/6*2*math.pi; c.lathe('iron', [(.0005, .018), (.008, .018), (.010, 0)], P(.055, t, .030), n, 6, False); hp = [P(r, t+d, .046-.02*(r-.1)/.09) for r, d in ((.110, -.20), (.110, .20), (.165, .30), (.182, .20), (.182, -.20), (.165, -.30))]; c.extrude('dark', hp, n*.0015, False, 0, .0005)
    V, F, S = [], [], []; NB = 28
    for i in range(NB):
        for z0, z1, off, wa, sk in ((-.142, -.090, 0, .66, .06), (-.078, -.028, .5, .72, .14), (-.020, .020, .1, .70, -.12), (.028, .078, .6, .72, .14), (.090, .142, .25, .66, -.06)):
            a0 = (i+off)/NB*2*math.pi; da = wa*math.pi/NB; k = len(V); sh_ = abs(z0+z1)/2 > .09
            for r, s in ((R0-.012, 0), (.466-.006*sh_, .03), (.469-.008*sh_, .10)):
                for aa, z in ((-1, z0), (1, z0), (1, z1), (-1, z1)): V.append(P(r, a0+aa*da*(1-s)+sk*(z-z0)*2, z+(.5*(z0+z1)-z)*s))
            f = []
            for q in (0, 4): f += [[k+q+j, k+q+(j+1) % 4, k+q+4+(j+1) % 4] for j in range(4)]+[[k+q+j, k+q+4+(j+1) % 4, k+q+4+j] for j in range(4)]
            f += [[k+8, k+9, k+10], [k+8, k+10, k+11]]; F += f; S += [k]*len(f)
    V, F, S = np.array(V), np.array(F), np.array(S); ct = np.array([V[k:k+12].mean(0) for k in S]); m = V[F].mean(1); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); bad = (fn*(m-ct)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; c.mesh('tyre', V, F, False, 0, 40)
if __name__ == '__main__': bake('dunefang', make, dict(bot=.50, head=[2.10, .96, .72], tail=[-2.2, 1.08, .80], mirror=[.50, 1.40, .98]))
