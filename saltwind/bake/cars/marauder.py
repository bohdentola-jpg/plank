"""Corvane Marauder 427: long-bonnet V8 fastback coupe.  python3 bake/cars/marauder.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    X = [-2.42, -2.00, -1.38, -.80, -.20, .40, .90, 1.42, 1.95, 2.36]
    side0 = Grid(X, [.12, .30, .50, .70, .86, 1.02], [
        [.73, .85, .90, .875, .875, .875, .885, .89, .85, .74],
        [.82, .925, .970, .925, .905, .905, .925, .955, .915, .83],
        [.855, .955, 1.00, .940, .895, .890, .920, .975, .935, .85],
        [.865, .960, 1.005, .945, .900, .895, .920, .972, .930, .835],
        [.84, .935, .985, .930, .885, .880, .900, .945, .895, .79],
        [.76, .84, .885, .84, .80, .79, .80, .845, .79, .69]], .045)
    # shoulder in two parts: one line falls back from the lamps and dies in the door, the haunch line starts there and climbs over the rear wheel
    sf = curve([(-.8, .70), (0, .735), (.8, .775), (1.42, .805), (2.4, .77)]); sr = curve([(-2.5, .945), (-2.0, .945), (-1.38, .925), (-.8, .875), (-.2, .815), (.3, .77)]); low = curve([(-1.1, .33), (-.3, .29), (.5, .275), (1.1, .30)])
    def side(x, y):
        s = side0(x, y)+ridge(y-sf(x), .017, .09, .16, .010)*ease(-.55, .35, x)*ease(2.3, 1.9, x)+ridge(y-sr(x), .026, .08, .19, .010)*ease(.15, -.75, x)
        return s+ridge(y-low(x), .024, .10, .05, .010)*ease(-.95, -.55, x)*ease(1.02, .65, x)
    top0 = Grid([-2.42, -2.10, -1.78, -1.38, -.8, 0, .80, 1.10, 1.42, 1.80, 2.10, 2.36], [0, .30, .55, .75, .90, 1.0], [
        [1.050, 1.022, 1.030, 1.03, 1.0, .98, .985, .970, .945, .895, .845, .785],
        [1.048, 1.020, 1.028, 1.03, 1.0, .98, .980, .964, .938, .888, .838, .778],
        [1.040, 1.012, 1.022, 1.03, 1.0, .97, .965, .950, .925, .872, .822, .762],
        [1.025, 1.002, 1.015, 1.03, .985, .955, .955, .952, .937, .888, .830, .755],
        [1.000, .982, .996, 1.005, .95, .92, .925, .930, .918, .868, .805, .725],
        [.975, .955, .968, .975, .92, .89, .895, .905, .892, .838, .775, .695]], .04)
    bw = curve([(.6, .40), (1.0, .385), (1.6, .33), (2.3, .25)]); az = np.abs
    def top(x, z):
        z = az(z); e = 1-ease(bw(x)-.040, bw(x)+.040, z)
        return top0(x, z)+e*(.024*ease(2.28, 1.80, x)*ease(.55, .8, x))+(1-ease(.20, .275, z))*.036*ease(1.615, 1.555, x)*ease(.90, 1.45, x)
    nose = Grid([.10, .20, .34, .50, .60, .68, .77, .95], [0, .35, .62, .82, .95, 1.05], [
        [2.23, 2.30, 2.338, 2.350, 2.326, 2.320, 2.362, 2.26], [2.222, 2.29, 2.328, 2.338, 2.314, 2.308, 2.348, 2.245], [2.18, 2.25, 2.285, 2.293, 2.268, 2.262, 2.298, 2.195],
        [2.08, 2.15, 2.185, 2.190, 2.166, 2.160, 2.188, 2.08], [1.92, 1.99, 2.02, 2.022, 2.0, 1.992, 2.008, 1.90], [1.70, 1.77, 1.80, 1.80, 1.78, 1.772, 1.78, 1.67]], .022)
    tail = Grid([.12, .28, .44, .60, .72, .82, .93, 1.02, 1.12], [0, .40, .70, .88, 1.02], [
        [-2.14, -2.28, -2.375, -2.385, -2.350, -2.330, -2.370, -2.42, -2.43], [-2.135, -2.275, -2.37, -2.38, -2.345, -2.325, -2.365, -2.415, -2.425], [-2.09, -2.23, -2.32, -2.33, -2.295, -2.275, -2.312, -2.355, -2.365],
        [-2.0, -2.14, -2.225, -2.235, -2.20, -2.18, -2.21, -2.25, -2.26], [-1.85, -1.99, -2.07, -2.08, -2.045, -2.03, -2.05, -2.08, -2.09]], .022)
    gside = Grid([-2.2, -1.8, -1.4, -1.0, -.5, 0, .4, .8, 1.1], [.85, .98, 1.12, 1.25, 1.36], [
        [.50, .66, .79, .845, .865, .865, .85, .81, .74], [.44, .605, .745, .815, .84, .84, .825, .775, .70], [.36, .52, .665, .745, .775, .775, .755, .70, .61], [.27, .43, .575, .66, .70, .70, .675, .61, .50], [.18, .34, .485, .575, .62, .62, .59, .52, .40]], .04)
    roof = Grid([-2.42, -2.1, -1.78, -1.40, -1.02, -.6, -.25, .06, .32, .58, .80, 1.0, 1.4], [0, .30, .55, .75], [
        [.25, .69, 1.035, 1.200, 1.318, 1.376, 1.384, 1.352, 1.258, 1.128, 1.005, .87, .60], [.24, .68, 1.025, 1.192, 1.310, 1.368, 1.376, 1.342, 1.244, 1.108, .982, .845, .57], [.21, .65, .995, 1.165, 1.282, 1.340, 1.346, 1.308, 1.200, 1.055, .92, .78, .50], [.16, .60, .95, 1.12, 1.235, 1.29, 1.294, 1.25, 1.13, .97, .83, .69, .40]], .045)
    bottom = lambda x, z: .135+.10*np.clip((-x-1.75)/.6, 0, 1)**1.5+.02*np.clip((x-1.8)/.5, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .09+.04*ease(1.0, 2.0, x), nose=.06, tail=.045, bottom=.05, roof=.13, join=.055))
    if c.lod == 2: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=.18, agg=3); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    L0 = c.lod == 0; bars = lambda p, w, a=0.: slats(p, w, a) if L0 else mesh_mat('bar', p, w)
    # ---- twin tonal stripes over the bulge, then glass
    c.region(c.top(lambda u, v: np.maximum(az(v-.118)-.052, az(u-1.60)-.85), .7), 'stripe', 'gloss')
    ws = poly([(.86, -.2), (.855, .30), (.825, .52), (.765, .672), (.085, .545), (.045, .35), (.035, -.2)], .035)
    fr = .022 if c.lod < 2 else 0
    if c.lod < 2: c.region(c.top(lambda u, v: np.maximum.reduce([.775-u, ws(u, v)-.080, v-.700]), .8), 'cowl', 'trim')
    c.glass(c.top(ws, .80), 'ws', frame=fr)
    dlo = poly([(.60, .985), (.29, 1.163), (.02, 1.268), (-.35, 1.298), (-.72, 1.272), (-1.02, 1.195), (-1.24, 1.085), (-1.17, 1.035), (-.60, 1.005), (0, .985)], .03); bp = stroke([(-.60, 1.4), (-.70, .9)], .055, False)
    c.region(c.side(lambda u, v: dlo(u, v)-.014, .40), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, bp), .40), 'dlo', 'glass', .003 if c.lod == 0 else .001, .0012, 'rubber', on=['dlo_f'])
    rg = poly([(-1.03, -.2), (-1.03, .42), (-1.10, .53), (-1.66, .49), (-1.745, .38), (-1.755, -.2)], .05); c.glass(c.top(rg, .95), 'rg', 'privacy', frame=fr)
    # ---- openings (flat dark patches in the far model)
    grille = c.grille if c.lod < 2 else lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on)
    c.arch(0, .390, lip=.055); c.arch(1, .400, lip=.055)
    mask = poly([(-.1, .690), (.12, .690), (.45, .702), (.93, .752), (1.0, .755), (1.0, .69), (.93, .665), (.60, .598), (.44, .585), (.12, .585), (-.1, .585)], .012); c.region(lambda P: np.maximum(c.front(mask, 1.6)(P), 1.985+(P[:, 1]-.70)*.9-P[:, 0]), 'mask', 'gloss')
    gr = poly([(-.1, .672), (.40, .678), (.425, .668), (.395, .604), (-.1, .604)], .008); grille(c.front(gr, 1.6), 'grille', mesh_mat('hex', .016, .003), 'front', depth=.10, inset=.03, r=.004, on=['mask'])
    low_in = poly([(-.1, .500), (.47, .500), (.555, .465), (.625, .225), (.585, .175), (-.1, .175)], .028); grille(c.front(low_in, 1.6), 'lowin', mesh_mat('dia', .028, .0045), 'front', depth=.18, inset=.06, r=.008)
    cur = poly([(.745, .540), (.855, .565), (.862, .33), (.81, .215), (.705, .215), (.70, .30)], .022); grille(c.front(cur, 1.5), 'curtain', bars(.062, .009, -.35), 'front', 'gloss', depth=.15, inset=.045, r=.006)
    ex = poly([(1.13, .47), (1.115, .625), (1.36, .60), (1.44, .43), (1.42, .415)], .018)
    if c.lod < 2: grille(c.top(ex, .7), 'exv', bars(.040, .013, 1.75), 'top', 'gloss', depth=.06, inset=.010, r=.004)
    if c.lod < 2: c.sink(lambda P: np.maximum(np.maximum(az(P[:, 2])-.205, az(P[:, 0]-1.588)-.022), top0(P[:, 0], P[:, 2])+.030-P[:, 1]), 'scoop', 'mesh-f-hex-140-28', .045, .003, 'gloss', push=(-1, -.10, 0))
    wv = poly([(.90, .72), (.965, .74), (.985, .66), (.93, .47), (.865, .43), (.86, .50)], .018)
    if c.lod < 2: grille(c.side(wv, .6), 'wingv', bars(.052, .012, .5), 'side', 'gloss', depth=.09, inset=.014, r=.005)
    # ---- lamps
    lampu = c.lamp if L0 else lambda F, n, *a, lens, on: c.region(F, n, 'brake' if n == 'tail' else 'gloss', on)
    head = poly([(.475, .612), (.60, .622), (.90, .685), (.99, .705), (.99, .742), (.92, .738), (.47, .690), (.455, .675)], .010); lampu(lambda P: np.maximum(c.front(head, 1.6)(P), 2.005+(P[:, 1]-.70)*.9-P[:, 0]), 'head', .075, (-1, 0, -.15), lens='lens', on=['mask'])
    tp = poly([(-.1, .905), (.55, .905), (1.05, .895), (1.05, .775), (.86, .765), (.50, .745), (-.1, .745)], .015); tcut = lambda P: P[:, 0]+2.045+(P[:, 1]-.83)*.8; c.region(lambda P: np.maximum(c.rear(tp, -1.7)(P), tcut(P)), 'tpanel', 'gloss')
    tl = poly([(.30, .890), (.55, .890), (1.05, .880), (1.05, .800), (.85, .788), (.70, .778), (.345, .825)], .010); lampu(lambda P: np.maximum(c.rear(tl, -1.7)(P), tcut(P)+.012), 'tail', .045, (1, 0, -.1), lens='lensR', on=['tpanel'])
    # ---- lower cladding
    c.region(c.side(inter(lambda u, v: v-(.20+.02*ease(-.9, .9, u)), lambda u, v: np.maximum(u-1.80, -2.1-u)), .5), 'sill', 'trim', ['paint'])
    df = poly([(-.1, .445), (.34, .445), (.42, .405), (.76, .405), (.83, .33), (1.1, .20), (1.1, .0), (-.1, .0)], .02); c.region(c.rear(df, -1.75), 'diff', 'trim', ['paint', 'sill'])
    if c.lod < 2: c.region(lambda P: np.maximum(P[:, 1]-.165, 1.75-P[:, 0]), 'chin', 'trim', ['paint', 'sill']); c.region(lambda P: P[:, 1]-.145, 'floor', 'dark', ['paint', 'sill', 'diff', 'chin'])
    if L0: c.sink(c.rear(rrect(0, .558, .56, .150, .035), -1.8), 'platew', 'trim', .016, .004, 'paint')
    if L0: c.region(c.rear(poly([(.53, .43), (.82, .444), (.82, .51), (.54, .496)]), -1.8), 'fine0', 'paint'); c.sink(c.rear(poly([(.55, .448), (.80, .462), (.80, .492), (.56, .478)], .005), -1.8), 'rrefl', 'reflR', .003, .0012, 'gloss')
    # ---- shut lines
    def fgap(F, k):   # refine the skin along the line first: keeps thin lines clean on tight curves
        if L0: c.region(lambda P: F(P)-.010, f'fine{k}', 'paint', ['paint'])
        c.gap(F, on=['paint', f'fine{k}'])
    c.gap(c.side(stroke([(.672, .968), (.70, .925), (.735, .80), (.745, .55), (.72, .34), (.64, .262), (.50, .25), (-.40, .25), (-.56, .28), (-.655, .42), (-.70, .65), (-.725, .85), (-.715, .99)]), .4))
    c.gap(c.top(stroke([(.835, .695), (.90, .745), (1.02, .790), (1.42, .800), (1.85, .772), (2.08, .72), (2.20, .60), (2.275, .40), (2.305, .20), (2.31, -.1)]), .6))
    c.gap(c.top(stroke([(-1.80, -.1), (-1.795, .45), (-1.83, .62), (-1.95, .69), (-2.12, .70), (-2.36, .70)]), .90)); fgap(c.rear(stroke([(.70, .895), (.70, 1.07)]), -2.33), 2)
    if L0: c.gap(c.side(stroke([(1.775, .53), (1.85, .60), (1.93, .665), (2.0, .70)]), .5)); c.gap(c.side(stroke([(-1.72, .57), (-1.83, .68), (-1.96, .80), (-2.065, .85)]), .5))
    if L0: fgap(c.side(lambda u, v: az(circle(-1.64, .860, .066)(u, v)), .5, signed=1), 3)
    if L0: fgap(c.rear(stroke([(-.1, .655), (.50, .655), (.63, .668), (.73, .710), (.80, .80)]), -1.8), 1)
    B = c.body; h = c.h; up = np.array([0, 1., 0])
    inn = lambda d: d if L0 else (-.001, -.006)[c.lod-1]
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-n*inn(d)
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p-n*inn(d)
    if c.lod > 1:
        c.tube('drl', [on_front(z, .679+(z-.47)*.107) for z in (.48, .70, .915)], .0055, 6, lod=2, caps=False, soft=False); c.tube('tail', [on_rear(z, .878-.010*max(0, z-.55)/.4) for z in (.325, .63, .93)], .0055, 6, lod=2, caps=False, soft=False)
        c.lod = 1; c.loft('paint', [[(.54, 1.045, z), (.575, 1.08, z), (.54, 1.115, z), (.475, 1.12, z), (.475, 1.04, z)] for z in (.875, 1.06)], lod=2); c.lod = 2; return
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p-n*d
    def on_side(x, y, d=0.): p, n = B.hit((x, y, 2), (0, 0, -1)); return p-n*d
    # ---- head lamps: blade along the brow, two projectors, slashes towards the grille
    brow = lambda z: .690+(z-.47)*(.048/.45); c.tube('drl', [on_front(z, brow(z)-.011, .012) for z in np.linspace(.48, .915, 9 if L0 else 4)], .0055, 8, lod=1, soft=L0)
    for z, y in ((.835, .697), (.755, .683)): c.projector(on_front(z, y, .030), (1, 0, .12), .0185)
    for i in range(4): z = .515+i*.038; c.tube('drl', [on_front(z, .624+.004*i, .022), on_front(z+.014, .664+.004*i, .022)], .0042, 6, soft=False)
    c.tube('amber', [on_front(z, y, .02) for z, y in ((.885, .700), (.915, .718))], .006, 6)
    # ---- tail lamps: long blade above, slanted brake slashes that grow outwards, thin link behind the name
    c.tube('tail', [on_rear(z, .878-.010*max(0, z-.55)/.4, .010) for z in np.linspace(.325, .93, 11 if L0 else 4)], .0055, 8, lod=1, soft=L0)
    for i in range(9): z = .41+i*.056; b = np.interp(z, [.345, .70, .85, .96], [.825, .775, .785, .812])+.012; c.tube('brake', [on_rear(z-.012, b, .020), on_rear(z+.012, .862-.010*max(0, z-.55)/.4, .020)], .0068, 6, lod=1, soft=False)
    c.tube('tail', [on_rear(z, .878, -.001) for z in np.linspace(-.29, .29, 7 if L0 else 3)], .0032, 6, sym=False, lod=1, soft=L0)
    for p, n in (B.hit((3, .553, .635), (-1, 0, 0)), B.hit((3, .548, .24), (-1, 0, 0)), B.hit((-3, .585, .70), (1, 0, 0)), B.hit((-3, .585, .39), (1, 0, 0))): c.lathe('trim', [(.0005, .0012), (.0085, .0010), (.0095, 0), (.0095, -.004)], p, n, 20); c.lathe('dark', [(.0095, .0003), (.0112, .0003)], p, n, 20)   # parking sensors
    c.extrude('dark', [(-1.85, .118, -.47), (1.86, .118, -.47), (1.86, .118, .47), (-1.85, .118, .47)], (0, .034, 0), False, 1)
    # ---- mirrors
    def mir(x, y, z):
        u = x-.515-.05*(z-.95); v = y-1.075-.06*(z-.95); w = z-.965; b = (az(u/.085)**2.8+az(v/.068)**3+az(w/.122)**3.2)**(1/3)-1; return smax(b*.06, (.475+.22*(z-.95))-x, .012)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('gloss', V[:, 1] < 1.045), ('paint', V[:, 0] > -9)], mir, (.38, .98, .80), (.64, 1.18, 1.13), .005, tris=3600)
    c.loft('refl', [[(.475+.22*(z-.95)-.005, 1.075+.06*(z-.95)+.050*k*(1-(az(z-.965)/.108)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.862, 1.068, 13)], caps=False, closed=False)
    c.sdf('gloss', lambda x, y, z: np.maximum(np.maximum((np.hypot((x-.53)/2.6, y-.985-.30*(z-.80))-.013), .74-z), z-.93), (.46, .92, .72), (.60, 1.07, .95), .0045, tris=700)
    # ---- splitter, skirts, diffuser fins
    o = smooth_pts([(1.80, .925), (1.98, .895), (2.14, .80), (2.27, .58), (2.335, .30), (2.35, 0)], 8); c.extrude('carbon', [(x, .112, z) for x, z in o]+[(x, .112, -z) for x, z in o[::-1][1:]], (0, .014, 0), False, 1, .003)
    c.extrude('carbon', [(-.95, .128, .86), (1.0, .128, .86), (1.01, .128, .905), (.80, .128, .925), (-.75, .128, .930), (-.96, .128, .945)], (0, .014, 0), lod=1)
    for z in (.10, .27): c.extrude('trim', [(-1.95, .17, z), (-2.20, .19, z), (-2.33, .23, z), (-2.365, .30, z), (-2.30, .37, z), (-2.1, .34, z)], (0, 0, .010), lod=1)
    for z in (.515, .655): c.exhaust((-2.395+.10*(z-.5), .305, z), .054, .18, mat='silver')
    # ---- names, plate, handles, wipers
    x = on_front(0, .64)[0]-.004; c.extrude('chrome', [(x, y, z) for z, y in ((-.052, .668), (-.026, .668), (0, .629), (.026, .668), (.052, .668), (.012, .607), (-.012, .607))], (.007, 0, 0), False, bevel=.0015)
    p, n = B.hit((-3, .825, 0), (1, 0, 0)); c.text('chrome', 'CORVANE', p+n*.001, (0, 0, 1), up, .026, .003, space=.60, font='DejaVu Sans', weight='bold')
    c.plate((-2.385, .555, 0), 'CV 427 M', -1, tilt=-.03)
    p, n = B.hit((1.115, .845, 2), (0, 0, -1)); c.text('chrome', '427', p+n*.0015, np.cross(up, n), up, .030, .003, sym=False, space=.08, style='oblique'); p, n = B.hit((1.115, .845, -2), (0, 0, 1)); c.text('chrome', '427', p+n*.0015, np.cross(up, n), up, .030, .003, sym=False, space=.08, style='oblique')
    p = on_side(-.50, .80); q = on_side(-.33, .795); c.tube('gloss', [p-[0, 0, .004], p+[.02, 0, .014], q+[-.02, 0, .014], q-[0, 0, .004]], [.009, .011, .011, .009], 10, flat=.75)
    def on_ws(x, z): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*.012
    c.tube('trim', [on_ws(.885, -.36), on_ws(.83, -.12), on_ws(.79, .16), on_ws(.775, .46)], [.008, .006, .005, .003], 6, False, 0); c.tube('rubber', [on_ws(.835, -.16)-up*.006, on_ws(.79, .14)-up*.006, on_ws(.772, .50)-up*.006], .004, 5, False, 0)
if __name__ == '__main__': bake('marauder', make, dict(bot=.14, head=[2.20, .68, .72], tail=[-2.28, .83, .66], mirror=[.50, 1.08, .97]))
