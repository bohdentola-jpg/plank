"""Halden Meridian GT: broad-shouldered V8 luxury saloon.  python3 bake/cars/merid.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    near = c.lod == 0; az = np.abs; up = np.array([0, 1., 0]); h = c.h
    X = [-2.56, -2.12, -1.46, -.85, -.20, .45, .95, 1.50, 2.00, 2.40]
    side0 = Grid(X, [.12, .30, .50, .70, .86, 1.0], [
        [.76, .87, .915, .885, .885, .885, .900, .910, .87, .77],
        [.86, .955, .988, .935, .915, .915, .935, .965, .935, .86],
        [.895, .980, 1.012, .945, .902, .900, .928, .982, .955, .885],
        [.900, .985, 1.014, .950, .902, .898, .924, .978, .948, .870],
        [.875, .955, .985, .930, .890, .885, .902, .942, .905, .825],
        [.80, .865, .895, .860, .830, .822, .820, .845, .800, .72]], .05)
    sh = curve([(-2.6, .930), (-2.0, .940), (-1.46, .932), (-.6, .895), (.3, .868), (1.0, .850), (1.6, .825), (2.4, .775)]); low = curve([(-1.0, .435), (-.4, .375), (.4, .325), (1.1, .300)])
    def side(x, y):
        s = side0(x, y)+ridge(y-sh(x), .017, .07, .17, .008)*(1-.45*bump(x, .35, .75))*ease(2.32, 1.9, x)*ease(-2.56, -2.2, x)
        return s+ridge(y-low(x), .022, .17, .05, .012)*ease(-1.35, -1.0, x)*ease(1.38, 1.05, x)
    top0 = Grid([-2.56, -2.25, -1.98, -1.46, -.8, 0, .98, 1.3, 1.7, 2.05, 2.25, 2.40], [0, .30, .55, .75, .92, 1.02], [
        [1.070, 1.062, 1.066, 1.050, 1.0, .98, .985, .972, .937, .886, .848, .806],
        [1.066, 1.058, 1.062, 1.049, 1.0, .978, .980, .966, .931, .880, .841, .798],
        [1.052, 1.046, 1.052, 1.046, 1.0, .97, .965, .952, .918, .866, .824, .778],
        [1.030, 1.024, 1.030, 1.028, .985, .955, .948, .942, .912, .856, .806, .750],
        [.995, .990, .996, .996, .950, .925, .918, .914, .880, .816, .758, .695],
        [.968, .963, .968, .968, .920, .895, .888, .884, .848, .778, .706, .625]], .045)
    bw = curve([(.8, .545), (1.4, .520), (2.0, .475), (2.4, .440)])
    top = lambda x, z: top0(x, z)+.013*(1-ease(bw(x)-.030, bw(x)+.030, az(z)))*ease(2.36, 2.15, x)*ease(.85, 1.15, x)+.013*ease(-2.40, -2.53, x)
    n0 = np.array([2.27, 2.345, 2.380, 2.396, 2.404, 2.396, 2.360, 2.12]); ny = [.10, .20, .34, .50, .64, .74, .84, 1.0]
    nose = Grid(ny, [0, .35, .62, .82, .95, 1.05], [n0, n0-.012, n0-.055, n0-.150, n0-.285, n0-.47], .03)
    t0 = np.array([-2.25, -2.400, -2.490, -2.516, -2.521, -2.527, -2.539, -2.555, -2.560])
    tail = Grid([.12, .28, .44, .56, .68, .80, .92, 1.06, 1.16], [0, .40, .70, .88, 1.02], [t0, t0+.010, t0+.060, t0+.155, t0+.33], .024)
    gside = Grid([-2.3, -1.9, -1.5, -1.0, -.4, .1, .5, .9, 1.2], [.74, .88, 1.0, 1.14, 1.28, 1.42], [
        [.55, .70, .790, .835, .850, .848, .835, .79, .73], [.55, .70, .795, .842, .858, .856, .842, .80, .74], [.49, .64, .750, .808, .828, .826, .812, .768, .70], [.415, .56, .682, .755, .785, .783, .765, .715, .63], [.32, .46, .585, .665, .700, .698, .675, .615, .52], [.22, .36, .485, .57, .61, .608, .58, .51, .40]], .045)
    r0 = np.array([.20, .86, 1.058, 1.208, 1.328, 1.397, 1.418, 1.406, 1.368, 1.222, 1.090, .990, .86, .68]); rx = [-2.56, -2.2, -1.98, -1.6, -1.18, -.7, -.3, .05, .24, .55, .80, .98, 1.2, 1.5]
    d1 = np.array([.010]*5+[.009]*2+[.010, .012, .016, .020, .022, .025, .03]); d2 = np.array([.042]*5+[.040]*2+[.046, .056, .070, .080, .090, .095, .10]); d3 = np.array([.090]*5+[.088]*2+[.100, .120, .150, .170, .185, .19, .20])
    roof = Grid(rx, [0, .30, .55, .75], [r0, r0-d1, r0-d2, r0-d3], .045)
    bottom = lambda x, z: .135+.10*np.clip((-x-1.85)/.6, 0, 1)**1.5+.02*np.clip((x-1.9)/.5, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(54000, 6200, 1250), k=dict(side_top=lambda x: .085+.04*ease(1.2, 2.1, x), nose=.06, tail=.05, bottom=.05, roof=.12, join=.05))
    if c.lod == 2: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=max(0., 1-2600/len(k.F)), agg=4); v = c.body.project(v.astype(float), 6); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    B = c.body
    # ---- glass
    fr = .022 if c.lod < 2 else 0
    ws = poly([(1.03, -.2), (1.020, .30), (.980, .52), (.925, .668), (.250, .548), (.205, .35), (.195, -.2)], .035)
    if c.lod < 2: c.region(c.top(lambda u, v: np.maximum.reduce([.93-.28*v*v-u, ws(u, v)-.075, v-.72]), .85), 'cowl', 'trim')
    c.glass(c.top(ws, .85), 'ws', frame=fr)
    dlo = poly([(.650, 1.000), (.36, 1.176), (.105, 1.292), (-.22, 1.334), (-.66, 1.314), (-1.06, 1.240), (-1.40, 1.128), (-1.525, 1.070), (-1.40, 1.048), (-.90, 1.030), (0, 1.008)], .028)
    bars = union(stroke([(-.315, 1.4), (-.355, .95)], .062, False), stroke([(-1.075, 1.4), (-1.160, .95)], .024, False), lambda u, v: .470+.10*(v-1.0)-u)
    c.region(c.side(lambda u, v: dlo(u, v)-.016, .40), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, bars), .40), 'dlo', 'glass', .003 if near else .001, .0012, 'rubber', on=['dlo_f'])
    if near: c.region(c.side(band(dlo, .004, .0145), .40), 'dlo_c', 'chrome', on=['dlo_f'])
    rg = poly([(-1.175, -.2), (-1.170, .42), (-1.225, .545), (-1.86, .500), (-1.945, .38), (-1.955, -.2)], .05); c.glass(c.top(rg, .95), 'rg', 'privacy', frame=fr)
    # ---- wheel openings
    c.arch(0, .398, lip=.055); c.arch(1, .403, lip=.055)
    c.region(c.side(inter(lambda u, v: v-(.215+.02*ease(-.9, .9, u)), lambda u, v: np.maximum(u-1.9, -2.2-u)), .5), 'sill', 'gloss', ['paint'])
    df = poly([(-.1, .425), (.40, .425), (.485, .392), (.82, .392), (.88, .33), (1.1, .235), (1.1, .0), (-.1, .0)], .02); c.region(c.rear(df, -1.85), 'diff', 'trim', ['paint', 'sill'])
    if c.lod < 2: c.region(lambda P: np.maximum(P[:, 1]-.170, 1.88-P[:, 0]), 'chin', 'gloss', ['paint', 'sill']); c.region(lambda P: P[:, 1]-.150, 'floor', 'dark', ['paint', 'sill', 'diff', 'chin'])
    def lamp(F, n, dep, push, lens, on, far, seal=.003): return c.lamp(F, n, dep, push, lens=lens, seal=seal, on=on) if near else c.region(F, n, far, on)
    grille = c.grille if c.lod < 2 else lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on)
    # ---- face: wide upright grille laid in brick bond round a bright centre spine, two-storey lamps, deep lower intakes
    gp = [(-.1, .730), (.470, .722), (.524, .690), (.440, .528), (.395, .500), (-.1, .500)]; gr = poly(gp, .020)
    c.region(c.front(lambda u, v: gr(u, v)-.018, 1.9), 'gr_f', 'gloss', on=['paint'])
    P1, P2 = .0288, .116; brick = lambda u, v: np.minimum(az(np.mod(v-.500, P1)-P1/2)-.0040, az(np.mod(u+P2/2*np.mod(np.floor((v-.500+P1/2)/P1), 2), P2)-P2/2)-.0036)
    grille(c.front(gr, 1.9), 'grille', brick if near else mesh_mat('bar', P1, .010), 'front', 'gloss', depth=.10, inset=.022, thick=.014, r=.005, on=['gr_f', 'paint'], cell=.028)
    low_in = poly([(-.1, .400), (.535, .400), (.645, .352), (.600, .205), (.545, .178), (-.1, .178)], .025); grille(c.front(low_in, 1.8), 'lowin', mesh_mat('hex', .024, .0042), 'front', depth=.16, inset=.045, r=.008, on=['paint', 'chin', 'sill'])
    cur = poly([(.690, .520), (.800, .560), (.880, .575), (.895, .500), (.868, .330), (.800, .245), (.705, .250), (.722, .380)], .025); grille(c.front(cur, 1.7), 'curtain', slats(.066, .009, -.28) if near else mesh_mat('bar', .066, .012), 'front', 'gloss', depth=.17, inset=.05, r=.007, on=['paint', 'chin', 'sill'], cell=.035)
    mask = poly([(.520, .772), (.70, .784), (.90, .806), (1.05, .818), (1.05, .752), (.93, .700), (.80, .672), (.585, .655), (.548, .690)], .016); mcut = lambda P: 2.075+(P[:, 1]-.76)*1.0-P[:, 0]
    c.region(lambda P: np.maximum(c.front(mask, 1.7)(P), mcut(P)), 'mask', 'gloss', on=['paint'])
    h1 = poly([(.532, .764), (.70, .776), (.90, .798), (1.05, .811), (1.05, .778), (.90, .762), (.72, .741), (.545, .728)], .008); lamp(lambda P: np.maximum(c.front(h1, 1.7)(P), mcut(P)+.014), 'head', .055, (-1, 0, -.15), 'lens', ['mask'], 'gloss')
    h2 = poly([(.566, .715), (.72, .728), (.90, .749), (1.05, .765), (1.05, .745), (.93, .708), (.80, .680), (.592, .664)], .008); lamp(lambda P: np.maximum(c.front(h2, 1.7)(P), mcut(P)+.014), 'head2', .070, (-1, 0, -.15), 'lens', ['mask'], 'gloss')
    # ---- vent behind the front wheel
    wv = poly([(.905, .655), (1.075, .672), (1.050, .585), (.985, .470), (.935, .440), (.918, .520)], .018); grille(c.side(wv, .6), 'wingv', slats(.044, .011, .35) if near else mesh_mat('bar', .044, .011), 'side', 'gloss', depth=.08, inset=.013, r=.005, on=['paint'], cell=.03)
    # ---- rear: one light band from wing to wing
    tm = poly([(-.1, .932), (.62, .932), (1.08, .924), (1.08, .838), (.86, .806), (.640, .816), (.560, .868), (-.1, .868)], .014); tcut = lambda P: P[:, 0]+2.150+(P[:, 1]-.87)*.9; c.region(lambda P: np.maximum(c.rear(tm, -1.8)(P), tcut(P)), 'tmask', 'gloss', on=['paint'])
    tl = poly([(-.1, .925), (.62, .925), (1.08, .917), (1.08, .849), (.855, .817), (.648, .827), (.567, .878), (-.1, .878)], .010); lamp(lambda P: np.maximum(c.rear(tl, -1.8)(P), tcut(P)+.012), 'tail', .040, (1, 0, -.12), 'lensR', ['tmask'], 'tail', .0)
    if c.lod < 2: c.sink(c.rear(poly([(-.1, .812), (.295, .812), (.335, .795), (.318, .678), (.285, .660), (-.1, .660)], .018), -2.0), 'platew', 'paint', .020, .006, 'paint', on=['paint'])
    if near: c.sink(c.rear(poly([(.52, .452), (.86, .476), (.86, .502), (.535, .478)], .005), -1.9), 'rrefl', 'reflR', .003, .0012, 'gloss', on=['paint'])
    # ---- shut lines
    def fgap(F, k):   # refine the skin along the line first: keeps thin lines clean on tight curves
        if near: c.region(lambda P: F(P)-.010, f'fine{k}', 'paint', ['paint'])
        c.gap(F, on=['paint', f'fine{k}'])
    c.gap(c.side(stroke([(.655, .985), (.755, .958), (.815, .895), (.838, .80), (.846, .56), (.830, .36), (.775, .278), (.66, .262), (0, .262), (-.72, .270), (-.875, .300), (-.945, .400), (-1.005, .560), (-1.105, .730), (-1.185, .890), (-1.235, 1.032)]), .4), on=['paint'])
    c.gap(c.side(stroke([(-.350, 1.02), (-.348, .70), (-.325, .262)]), .4), on=['paint'])
    c.gap(c.top(stroke([(.930, .680), (.985, .738), (1.05, .785), (1.18, .812), (1.55, .822), (1.95, .792), (2.13, .728), (2.225, .60), (2.285, .40), (2.305, .20), (2.31, -.1)]), .65), on=['paint'])
    c.gap(c.top(stroke([(-1.985, -.1), (-1.98, .42), (-1.99, .56), (-2.06, .650), (-2.20, .690), (-2.545, .690)]), .95), on=['paint']); fgap(c.rear(stroke([(.690, 1.06), (.690, .930)]), -2.30), 2)
    if near: fgap(c.rear(stroke([(.622, .820), (.600, .700), (.540, .642), (.40, .632), (-.1, .632)]), -1.9), 1)
    c.gap(c.side(stroke([(1.845, .575), (1.925, .660), (2.00, .710), (2.055, .745)]), .5), on=['paint']); c.gap(c.side(stroke([(-1.815, .575), (-1.93, .690), (-2.05, .780), (-2.135, .835)]), .5), on=['paint'])
    if near: fgap(c.side(loop([(-1.655, .905), (-1.795, .905), (-1.795, .775), (-1.655, .775)], .035), .5, signed=1), 3)
    if near: c.gap(c.top(stroke([(.225, .585), (-.05, .600), (-.60, .598), (-1.12, .575)]), 1.2), .007, .006, .002, on=['paint'], floor='gloss')
    extras(c)
    if c.lod > 1: return
    inn = lambda d: d if near else -.001
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-n*inn(d)
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p-n*inn(d)
    def tp(x, z, d=0.): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*d
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    if c.lod == 1:   # simplified lamp faces for the middle distance
        c.tube('drl', [fr(z, np.interp(z, [.545, .72, .90, 1.0], [.752, .767, .789, .801])) for z in (.552, .72, .86, .952)], .0065, 6, lod=1, soft=False); [c.lathe('low', [(.0185, -.001), (.012, .006), (.0005, .008)], fr(z, np.interp(z, [.58, .80, .93], [.691, .710, .733])), (1, 0, .10), 16, True, 1, 80) for z in (.635, .715, .795)]
    if near:
        # upper storey: thick light guide with a row of short bricks under it; lower storey: three square projectors and an indicator blade
        hy = lambda z: np.interp(z, [.545, .72, .90, 1.0], [.750, .765, .787, .799]); c.tube('drl', [fr(z, hy(z)+.004, .012) for z in np.linspace(.552, .952, 11)], .0062, 8)
        for i in range(8): z = .572+i*.042; c.tube('drl' if i < 7 else 'amber', [fr(z-.0145, hy(z-.0145)-.014, .020), fr(z+.0145, hy(z+.0145)-.014, .020)], .0036, 6, soft=False)
        ly = lambda z: np.interp(z, [.58, .80, .93], [.691, .710, .733])
        for z in (.635, .715, .795): p = fr(z, ly(z), .030); c.projector(p, (1, 0, .10), .0185)
        for z in (.595, .675, .755, .832): c.tube('silver', [fr(z-.004, ly(z)-.016, .026), fr(z+.006, ly(z)+.016, .026)], .0032, 6, soft=False)
        c.tube('amber', [fr(z, ly(z)+.004, .016) for z in np.linspace(.860, .935, 5)], .0055, 7)
        # tail band: unbroken upper guide, brick-bond brake lamp in the wings
        ty = lambda z: .9145-.008*max(0, z-.62)/.4; c.tube('tail', [rr(z, ty(z), .009) for z in np.linspace(-.955, .955, 33)], .0055, 8, sym=False)
        c.tube('tail', [rr(z, y, .009) for z, y in ((0, .8885), (.3, .8885), (.560, .8885), (.650, .8385), (.74, .832), (.85, .829), (.93, .841))], .0042, 7, soft=False)
        for k in range(3):
            y = .899-.0185*k
            for i in range(6):
                z = .655+.052*i+.026*(k % 2)
                if z < .92: c.tube('brake', [rr(z-.019, y-.004*i*.2, .022), rr(z+.019, y-.004*i*.2, .022)], .0058, 6, soft=False)
        for z in (.46, .50, .54): c.tube('refl', [rr(z-.014, .9015, .020), rr(z+.014, .9015, .020)], .0050, 6, soft=False)
        for z, y in ((.62, .425), (.22, .405)): p, n = B.hit((3, y, z), (-1, 0, 0)); c.lathe('trim', [(.0005, .0012), (.0085, .0010), (.0095, 0), (.0095, -.004)], p, n, 18); c.lathe('dark', [(.0095, .0003), (.0110, .0003)], p, n, 18)
        for z, y in ((.72, .600), (.42, .575)): p, n = B.hit((-3, y, z), (1, 0, 0)); c.lathe('trim', [(.0005, .0012), (.0085, .0010), (.0095, 0), (.0095, -.004)], p, n, 18); c.lathe('dark', [(.0095, .0003), (.0110, .0003)], p, n, 18)
    # ---- grille spine and badge, names, plate
    # the "meridian": one bright line through the grille, from lamp to lamp
    zz = np.linspace(-.498, .498, 21 if near else 9); c.loft('silver', [[fr(z, .657+b)+np.array([a, 0, 0]) for a, b in ((-.02, -.0062), (.004, -.0062), (.0075, -.003), (.0075, .003), (.004, .0062), (-.02, .0062))] for z in zz], False, 1, crease=30)
    p, n = B.hit((2.30, 1.3, 0), (0, -1, 0)); c.extrude('silver', [p+n*.0005+np.cross(n, [0, 0, 1])*a+np.array([0, 0, 1])*b for a, b in ((-.020, -.027), (.020, -.027), (.020, .027), (-.020, .027))], n*.004, False, 0, .0015); c.text('gloss', 'H', p+n*.0046, (0, 0, -1), np.cross([0, 0, 1], n)*-1 if np.cross([0, 0, 1], n)[1] < 0 else np.cross([0, 0, 1], n), .026, .0008)
    c.text('silver', 'HALDEN', rr(0, .842, -.0022), (0, 0, 1), up, .0185, .003, space=.55)
    p = rr(-.500, .775, -.0022); c.text('silver', 'MERIDIAN', p, rr(-.48, .775)-rr(-.52, .775), up, .0165, .003, space=.10); p = rr(.500, .775, -.0022); c.text('silver', 'GT', p, rr(.52, .775)-rr(.48, .775), up, .0165, .003, space=.10)
    c.plate((rr(0, .728)[0]+.014, .728, 0), 'MRD 24 GT', -1, .46, .105, tilt=0); c.plate((fr(0, .275)[0]-.02, .278, 0), 'MRD 24 GT', 1, .46, .100)
    # ---- pull handles, wipers
    for x in (-.185, -.965):
        y = .842 if x > -.5 else .862; a = sd(x-.092, y); b = sd(x+.092, y); c.sdf('dark', lambda X_, Y_, Z_: (np.sqrt(((X_-x)/.062)**2+((Y_-y)/.020)**2+((Z_-(a[2]+b[2])/2)/.0035)**2)-1)*.0035, (x-.07, y-.03, a[2]-.012), (x+.07, y+.03, a[2]+.012), .004, lod=0, tris=300); c.tube('paint', [a-[0, 0, .006], a+[.012, 0, .013], (a+b)/2+[0, 0, .019], b+[-.012, 0, .013], b-[0, 0, .006]], [.010, .0125, .0125, .0125, .010], 12, flat=.62, lod=1)
    def on(x, z, d=.012): p, n = B.hit((x, 1.8, z), (0, -1, 0)); return p+n*d
    c.tube('trim', [on(1.035, -.38), on(.975, -.14), on(.935, .16), on(.905, .47)], [.008, .006, .005, .003], 6, False); c.tube('rubber', [on(.978, -.18, .006), on(.932, .14, .006), on(.898, .52, .006)], .0045, 5, False)
    c.tube('trim', [on(1.030, .26), on(.975, .40), on(.925, .56)], [.008, .006, .003], 6, False); c.tube('rubber', [on(.978, .35, .006), on(.915, .60, .006)], .0045, 5, False)
def extras(c):
    """parts that shape the outline: mirrors, splitter, skirts, diffuser, exhausts"""
    B = c.body; az = np.abs
    def mir(x, y, z):
        u = x-.615-.05*(z-.98); v = y-1.095-.05*(z-.98); w = z-1.000; b = (az(u/.088)**2.7+az(v/(.064-.016*np.clip(w/.13, -1, 1)))**3+az(w/.122)**3.2)**(1/3)-1; return smax(b*.06, (.572+.20*(z-.98))-x, .012)
    c.sdf(lambda V, N: [('gloss', N[:, 0] < -.75), ('gloss', V[:, 1] < 1.066), ('paint', V[:, 0] > -9)], mir, (.48, 1.0, .84), (.74, 1.20, 1.16), .005, True, 2, 3400)
    c.loft('refl', [[(.572+.20*(z-.98)-.0045, 1.095+.05*(z-.98)+.046*k*(1-(az(z-1.0)/.108)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.897, 1.103, 13)], caps=False, closed=False)
    c.sdf('gloss', lambda x, y, z: np.maximum(np.maximum(np.hypot((x-.635)/2.6, y-1.010-.30*(z-.84))-.0125, .77-z), z-.96), (.55, .94, .75), (.72, 1.09, .98), .0045, True, 1, 700)
    o = smooth_pts([(1.90, .930), (2.08, .895), (2.24, .775), (2.345, .56), (2.395, .30), (2.408, 0)], (8, 5, 2)[c.lod]); c.extrude('trim', [(x, .112, z) for x, z in o]+[(x, .112, -z) for x, z in o[::-1][1:]], (0, .014, 0), False, 2, .003)
    c.extrude('trim', [(-1.02, .128, .87), (1.06, .128, .87), (1.07, .128, .915), (.85, .128, .938), (-.75, .128, .945), (-1.03, .128, .955)], (0, .016, 0), lod=1)
    for z in (.10, .27): c.extrude('gloss', [(-2.05, .17, z-.005), (-2.34, .19, z-.005), (-2.47, .23, z-.005), (-2.505, .30, z-.005), (-2.45, .37, z-.005), (-2.2, .34, z-.005)], (0, 0, .010), lod=1)
    for z in (.575, .705): c.exhaust((-2.515+.14*(z-.45), .318, z), .052, .20, mat='gunmetal'); c.lathe('chrome', [(.0535, -.030), (.0545, -.012), (.0525, -.002)], (-2.515+.14*(z-.45), .318, z), (-1, 0, 0), 32)
    if c.lod < 2: c.extrude('dark', [(-1.90, .120, -.50), (1.95, .120, -.50), (1.95, .120, .50), (-1.90, .120, .50)], (0, .034, 0), False, 1)
    else:
        for xw in (1.50, -1.46): c.extrude('dark', [(xw-.44, .17, -.62), (xw+.42, .17, -.62), (xw+.42, .17, .62), (xw-.44, .17, .62)], (0, .58, 0), False, 2)
META = dict(bot=.14, head=[2.24, .73, .74], tail=[-2.44, .88, .72], mirror=[.60, 1.10, 1.0])
if __name__ == '__main__': bake('merid', make, META)
