"""Nordhavn Ridge 90: upright expedition 4x4 on a separate chassis.  python3 bake/cars/ridge.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    h = c.h; xf, xr = h['xf'], h['xr']; AY, AR = .455, .478
    # ---- one solid from sill to roof: section by height, tapered in plan, swollen over the wheels
    HY = [.40, .55, .75, .92, 1.05, 1.115, 1.165, 1.23, 1.45, 1.65, 1.80, 1.95]; HW = [.880, .902, .917, .919, .911, .900, .869, .852, .818, .780, .744, .70]
    WG = Grid([-2.4, 2.4], HY, [[w]*2 for w in HW], .016)
    def side(x, y):
        s = WG(x*0, y)-.080*np.clip((x-1.15)/.9, 0, 2)**2.2-.045*np.clip((-x-1.35)/.85, 0, 2)**2.2
        for xw in (xf, xr): s = s+.025*ease(AR+.185, AR+.045, np.hypot(x-xw, y-AY))
        return s+ridge(y-.690, .010 if c.lod == 0 else .006, .04, .09, .008 if c.lod == 0 else .035)*ease(-.79, -.66, x)*ease(.83, .70, x)
    bon = Grid([.2, .8, 1.2, 1.6, 1.9, 2.15], [0, 1], [[1.188, 1.176, 1.164, 1.145, 1.122, 1.092], [1.166, 1.154, 1.140, 1.119, 1.094, 1.060]], .05)
    def top(x, z):
        b = bon(x, z*z)+.018*ease(.55, .47, z)*ease(2.02, 1.78, x)
        scr = 1.20+(.825-.12*z*z-x)*1.38; rf = 1.848-.055*z*z-.010*((x+.9)/1.2)**2
        return smax(b, smin(scr, rf, .10), .04)
    nose = Grid([.40, .60, .74, .85, 1.0, 1.10, 1.3], [0, .8], [[1.85, 1.93, 2.015, 2.040, 2.042, 2.032, 2.00], [1.79, 1.87, 1.955, 1.980, 1.982, 1.972, 1.94]], .03)
    tail = Grid([.40, .60, .80, 1.2, 1.5, 1.8, 2.0], [0, .8], [[-2.06, -2.14, -2.185, -2.205, -2.185, -2.140, -2.10], [-2.03, -2.11, -2.155, -2.175, -2.155, -2.110, -2.07]], .035)
    bottom = lambda x, z: .50+.10*ease(1.75, 2.0, x)+.06*ease(-1.85, -2.1, x)
    c.shape(side, top, lambda y, z: nose(y, z*z/.8), lambda y, z: tail(y, z*z/.8), lambda x, y: 0*x+.3, lambda x, z: 0*x+.8, bottom, tris=(35000, 3600, 900), k=dict(side_top=lambda x: .085+.055*ease(.9, .3, x), nose=.12, tail=.125, bottom=.04))
    B = c.body; up = np.array([0, 1., 0])
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2.4, z), (0, -1, 0)); return p+n*d
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    def box(x, y, z, b, r):   # rounded box distance; b = (x0,x1,y0,y1,z0,z1)
        q = [np.abs(a-(lo+hi)/2)-(hi-lo)/2+r for a, lo, hi in zip((x, y, z), b[::2], b[1::2])]; return np.sqrt(sum(np.maximum(a, 0)**2 for a in q))+np.minimum(np.maximum.reduce(q), 0)-r
    def block(mat, b, r=.01, sym=True, lod=0, res=.008, tris=700):
        if c.lod > lod: return
        if c.lod: return slab(mat, b, sym, 2, .003)
        c.sdf(mat, lambda x, y, z: box(x, y, z, b, r), b[::2], b[1::2], res, sym, lod, tris)
    def slab(mat, b, sym=True, lod=0, bevel=.004): x0, x1, y0, y1, z0, z1 = b; return c.extrude(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, y1-y0, 0), sym, lod, bevel)
    path = lambda pts: smooth_pts(pts, (8, 3, 2)[c.lod])
    # ---- glass
    def pane(F, n, m='glass', frame=.018):   # distant versions: flat colour, no edges
        if c.lod == 0: return c.glass(F, n, m, frame=frame)
        if c.lod == 1: c.region(lambda P: F(P)-frame, n+'_f', 'gloss')
        c.region(F, n, m)
    arc = lambda x0, k, z0, z1, n=9: [(x0-k*z*z, z) for z in np.linspace(z0, z1, n)]   # line across the car, bowed like the glass
    ws = poly(arc(.775, .105, -.2, .685)+arc(.424, .095, .625, -.2), .030); pane(c.top(ws, 1.15), 'ws', frame=.026)
    dw = poly([(.618, 1.200), (.290, 1.700), (-.50, 1.700), (-.545, 1.200)], .045); pane(c.side(dw, .5), 'dw', frame=.018)
    qw = poly([(-.700, 1.200), (-.655, 1.700), (-1.56, 1.700), (-1.80, 1.290), (-1.80, 1.200)], .045); pane(c.side(qw, .5), 'qw', 'privacy', frame=.018)
    rw = poly([(-.60, 1.27), (.60, 1.27), (.575, 1.69), (-.575, 1.69)], .05); pane(c.rear(rw, -1.7), 'rw', 'privacy', frame=.022)
    # ---- wheel openings, sill cladding
    for i, xw in enumerate((xf, xr)):
        if c.lod: c.region(c.side(circle(xw, AY, AR+.062), .45), 'clad', 'trim')
        c.arch(i, AR, inner=.42, lip=.05, dy=AY-.42, trim=None if c.lod else .062, trim_h=.012, low=.0)
    (c.lift if c.lod == 0 else lambda F, n, m, a, b, on: c.region(F, n, m, on))(c.side(poly([(-.835, .40), (-.835, .615), (.875, .615), (.875, .40)], .008), .5), 'sill', 'trim', .010, .003, on=['paint'])
    c.region(lambda P: P[:, 1]-.018-bottom(P[:, 0], P[:, 2]), 'floor', 'dark', on=['paint', 'sill'])
    # ---- face: painted, with upright lamps at the corners and a "ridge line" grille of zigzag bars between them
    lampF = rrect(.692, .912, .150, .246, .050); grF = poly([(-.2, 1.014), (.500, 1.014), (.452, .812), (-.2, .812)], .040)
    if c.lod < 2: c.region(c.front(grow(lampF, .012), 1.6), 'head_b', 'gloss', on=['paint'])
    c.lamp(c.front(lampF, 1.6), 'head', .085, (-1, 0, 0), lens='lens' if c.lod < 2 else 'gloss', seal=.002 if c.lod == 0 else 0, on=['head_b', 'paint'])
    (c.lift if c.lod == 0 else lambda F, n, m, a, b, on: c.region(F, n, m, on))(c.front(grow(grF, .020), 1.6), 'face', 'trim', .007, .003, on=['paint'])
    def zig(z, y): v = y-.913-(np.abs(np.mod(z, .148)-.074)-.037)*.62; return np.abs(np.mod(v, .042)-.021)-.0068
    c.grille(c.front(grF, 1.6), 'grille', zig if c.lod == 0 else mesh_mat('bar', .042, .014), 'front', 'trim', depth=.09, inset=.012, thick=.020, wall='trim', on=['face'], cell=.03, r=.004)
    # ---- rear lamps, high brake lamp
    tl = rrect(.772, .945, .098, .300, .030); c.lamp(c.rear(tl, -1.7), 'tail', .055, (1, 0, 0), lens='lensR', seal=.004 if c.lod == 0 else 0)
    hb = rrect(0, 1.752, .30, .022, .010)
    if c.lod < 2: c.lamp(c.rear(hb, -1.7), 'high', .02, (1, 0, 0), lens='lensR', seal=.003)
    # ---- cowl grille, wing vent
    c.region(c.top(poly(arc(.806, .100, -.2, .70)+arc(.878, .090, .715, -.2), .010), 1.0), 'cowl', 'trim', on=['paint'])
    vent = poly([(.772, 1.055), (.880, 1.055), (.836, .925), (.772, .925)], .014)
    if c.lod < 2: c.grille(c.side(vent, .6), 'vent', slats(.024, .012) if c.lod == 0 else mesh_mat('bar', .024, .012), 'side', 'trim', depth=.05, inset=.004, thick=.012, wall='trim', r=.003, cell=.06)
    # ---- shut lines
    door = loop([(.708, .632), (.708, 1.150), (.338, 1.748), (-.560, 1.748), (-.605, 1.18), (-.605, .632)], .035); c.gap(c.side(door, .4))
    c.gap(c.top(stroke(arc(.882, .090, -.2, .705)+[(.858, .762), (1.2, .775), (1.6, .768), (1.82, .748), (1.915, .690), (1.948, .59), (1.962, .30), (1.965, -.2)]), .9))
    c.gap(c.side(stroke([(1.885, 1.20), (1.885, .60)], 0, False), .712))
    c.gap(c.rear(loop([(-.9, .665), (.700, .665), (.700, 1.16), (.655, 1.782), (-.9, 1.782)], .05), -1.7))
    if c.lod == 0:
        flap = rrect(-1.965, .985, .126, .112, .022); c.region(c.side(grow(flap, .02), .5, signed=1), 'flap', 'paint', on=['paint']); c.skin.fine('flap', .014); c.gap(c.side(lambda u, v: np.abs(flap(u, v)), .5, signed=1), .003)
    # ---- lamp internals
    for y in (.964, .866): c.projector(fr(.696, y, -.042), (1, 0, .03), .031)
    if c.lod == 1: [c.lathe('low', [(.030, -.004), (.020, .008), (.0005, .013)], fr(.696, y, -.030), (1, 0, 0), 24, lod=1, crease=80) for y in (.964, .866)]
    for z in (.6365, .7455): c.tube('drl', [fr(z, y, -.012 if c.lod < 2 else .001) for y in np.linspace(.832, .992, 4)], .0055, 8, lod=2, soft=False)
    c.tube('amber', [fr(z, .812, -.022) for z in np.linspace(.655, .730, 4)], .0055, 6); c.tube('refl', [fr(z, .915, -.034) for z in (.655, .735)], .0035, 6)
    fx = [(z, y) for z, y in [(.742, 1.072), (.802, 1.072), (.802, .818), (.742, .818), (.742, 1.072)]]
    c.tube('tail', [rr(z, y, -.014) for z, y in fx], .0055, 8, lod=2, soft=False)
    for y, m in ((1.02, 'brake'), (.945, 'amber'), (.870, None)): [c.lathe('refl', [(.026, 0), (.021, -.009), (.013, -.019), (.004, -.026)], rr(.772, y, -.026), (-1, 0, 0), 22, crease=80), c.lathe(m or 'refl', [(.0075, -.026), (.007, -.014), (.0005, -.009)], rr(.772, y, -.026), (-1, 0, 0), 12, crease=80)]
    c.tube('brake', [rr(z, 1.752, -.008) for z in (-.135, 0, .135)], .006, 6, sym=False, lod=1)
    # ---- badges
    p = fr(0, .913, .004); c.lathe('silver', [(.041, -.030), (.041, 0), (.0395, .0025), (.0365, .0025), (.035, .0005)], p, (1, 0, 0), 40, False); c.lathe('gloss', [(.0355, .0008), (.0005, .0014)], p, (1, 0, 0), 32, False)
    for dy, k in ((.004, 1.), (-.010, .8)): c.tube('silver', [p+[.0022, dy+v*k, z*k] for z, v in ((-.026, -.008), (-.012, .008), (-.003, -.002), (.008, .013), (.026, -.008))], .0021, 6, False, soft=False)
    c.text('silver', 'NORDHAVN', rr(-.555, .742, .0005), (0, 0, 1), up, .0195, .003, space=.40)
    c.text('silver', 'RIDGE 90', sd(.40, 1.066, .0005), (1, 0, 0), up, .021, .003, space=.30); c.text('silver', 'RIDGE 90', sd(.40, 1.066, .0005, -1), (-1, 0, 0), up, .021, .003, space=.30)
    # ---- front bumper: folded steel, winch bay, fog lamps
    zz = lambda z: np.abs(z)
    def bump_(x, y, z):
        a = zz(z); xo = np.minimum(2.160, 2.160-(a-.44)*.34); yb = .555+.055*np.clip((a-.40)/.45, 0, 1); yt = .752-.020*np.clip((a-.30)/.05, 0, 1); f = smax((x-xo)*.95, y-yt, .022); f = smax(f, yb-y, .022); f = smax(f, 1.900-x, .01); f = smax(f, a-.888, .03)
        f = smax(f, x-xo+.9*(.63-y), .012)                                                              # lower face folds back
        f = smax(f, -box(x, y, a, (2.02, 2.5, .600, .722, -.3, .245), .012), .008); return smax(f, -(np.hypot(y-.672, a-.655)-.042), .006) if c.lod == 0 else f
    c.sdf('trim', bump_, (1.90, .54, -.90), (2.17, .77, .90), .0085, False, 2, 6000)
    c.projector((2.066, .672, .655), (1, 0, .30), .027); c.lathe('black', [(.0375, -.012), (.0375, .004), (.040, .0065), (.045, .0065), (.0485, .001), (.0485, -.012)][::-1], (2.0835, .672, .655), (1, 0, .30), 36)
    if c.lod == 1: c.lathe('low', [(.032, 0), (.020, .008), (.0005, .012)], (2.080, .672, .655), (1, 0, .3), 24, lod=1, crease=80)
    for z in (.300, .520): c.lathe('iron', [(.0005, .008), (.0085, .008), (.0095, .006), (.0095, 0)], (2.160-max(0, z-.44)*.34, .708, z), (1, 0, .3 if z > .44 else 0), 6)
    # winch: rope drum, motor ends, roller fairlead, hook
    c.lathe('silver', [(.040+.004*(k % 2), -.13+.26*k/30) for k in range(31)], (2.055, .660, 0), (0, 0, 1), 18, False, 0, 80)
    c.lathe('trim', [(.0005, .235), (.046, .235), (.052, .225), (.052, .135), (.040, .132)], (2.055, .660, 0), (0, 0, 1), 24)
    for y in (.628, .694): c.lathe('alu', [(.0005, -.118), (.010, -.118), (.0125, -.114), (.0125, .114), (.010, .118), (.0005, .118)], (2.168, y, 0), (0, 0, 1), 16, False, 0)
    for z in (.104,): c.lathe('alu', [(.0005, -.05), (.010, -.05), (.0125, -.046), (.0125, .046), (.010, .05), (.0005, .05)], (2.180, .661, z), (0, 1, 0), 16)
    c.extrude('black', [(2.160, .600, .128), (2.194, .604, .128), (2.194, .718, .128), (2.160, .722, .128)], (0, 0, .008)); c.tube('fabric', [(2.08, .665, .02), (2.17, .661, .005), (2.200, .655, 0)], .0055, 6, False)
    c.tube('iron', [(2.198, .658, 0), (2.214, .640, .004), (2.214, .606, .016), (2.206, .590, 0), (2.204, .604, -.020), (2.206, .622, -.020)], [.008, .009, .010, .009, .007, .005], 8, False)
    # recovery eyes and shackles
    for x0, s, yy in ((2.150, 1, .640), (-2.262, -1, .585)):
        c.extrude('trim', [(x0, yy+.040, .372), (x0+s*.040, yy+.030, .372), (x0+s*.056, yy, .372), (x0+s*.040, yy-.030, .372), (x0, yy-.040, .372)], (0, 0, .022), lod=1, bevel=.003); X = x0+s*.034
        c.tube('iron', [(X, yy, .350), (X+s*.004, yy-.030, .345), (X+s*.012, yy-.066, .360), (X+s*.014, yy-.076, .383), (X+s*.012, yy-.066, .406), (X+s*.004, yy-.030, .421), (X, yy, .416)], .0095, 7); c.lathe('iron', [(.0005, -.050), (.013, -.050), (.013, -.040), (.0085, -.038), (.0085, .046), (.0005, .046)], (X, yy, .383), (0, 0, 1), 14)
    # ---- skid plate with pressed ribs
    S = []; zs = np.linspace(-.37, .37, 38 if c.lod == 0 else 10)
    for x, y in ((2.085, .560), (1.86, .435), (1.80, .405), (1.62, .345), (1.56, .335), (1.10, .335)): t = [(x, y-.010*np.clip(np.cos(z*2*np.pi/.185)*3, -1, 1)*(abs(z) < .33)+.05*max(0, abs(z)-.33), z) for z in zs]; S.append(t+[(x-.004, b+.008, z) for _, b, z in t[::-1]])
    c.loft('alu', S, False, 1, crease=30)
    # ---- ladder chassis, axles, springs, dampers
    rail = [(1.93, .600), (1.72, .560), (1.42, .545), (1.10, .470), (.85, .440), (-.75, .440), (-1.05, .480), (-1.38, .560), (-1.75, .570), (-2.12, .560)]; q = smooth_pts(rail, 5 if c.lod == 0 else 2); c.loft('trim', [[(x, y+a*.055, .355+b*.036) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))] for x, y in q], lod=1)
    for x, y in ((.55, .43), (-.10, .43), (-.78, .43), (-1.80, .57)): c.tube('trim', [(x, y, -.33), (x, y, .33)], .032, 10, False)
    for xw, s in ((xf, -1), (xr, 1)):
        c.tube('trim', [(xw, .42, -.665), (xw, .42, .665)], .041, 14, False, 2); dz = .13
        c.sdf('trim', lambda x, y, z: smin(np.sqrt(((x-xw)/.135)**2+((y-.42)/.130)**2+((z-dz)/.125)**2)*.13-.13, np.hypot(x-xw, y-.42)-.050-.03*np.clip(1-np.abs(z-dz)/.26, 0, 1), .05) if 1 else 0, (xw-.16, .27, -.16), (xw+.16, .57, .42), .012, False, 1, 1300)
        c.lathe('gunmetal', [(.0005, .150), (.060, .147), (.092, .135), (.100, .118), (.112, .116), (.112, .100)], (xw, .42, dz), (-s, 0, 0), 28, False, 0)
        for a in np.arange(10)/10*2*np.pi: c.lathe('iron', [(.0005, .124), (.0075, .124), (.0075, .112)], (xw, .42+.106*math.sin(a), dz+.106*math.cos(a)), (-s, 0, 0), 6, False, 0)
        c.lathe('trim', [(.0005, -.03), (.075, -.03), (.085, 0), (.085, .055), (.05, .07), (.0005, .07)], (xw, .42, .610), (0, 0, 1), 20)
        # coil spring over the axle, damper beside it, trailing arm, panhard rod
        t = np.linspace(0, 5.5*2*np.pi, 80); c.tube('gunmetal', np.stack([xw+.062*np.cos(t), .475+.33*t/t[-1], .535+.062*np.sin(t)], 1), .0095, 6, soft=False); c.lathe('trim', [(.0005, 0), (.080, 0), (.084, .010), (.080, .018), (.045, .020), (.0005, .020)], (xw, .455, .535), (0, 1, 0), 20)
        c.tube('trim', [(xw+s*.125, .37, .555), (xw+s*.150, .60, .535)], .027, 12, soft=False); c.tube('alu', [(xw+s*.150, .60, .535), (xw+s*.172, .84, .515)], .012, 8, soft=False); c.lathe('rubber', [(.020, -.022), (.030, -.018), (.030, .018), (.020, .022)], (xw+s*.122, .355, .555), (0, 0, 1), 14)
        c.tube('trim', [(xw, .365, .480), (xw+s*.35, .372, .455), (xw+s*.80, .415, .405)], [.026, .024, .026], 10); c.tube('trim', [(xw-s*.10, .485, -.50), (xw-s*.10, .545, .34)], .014, 8, False)
        c.tube('gunmetal', [(xw+s*.13, .425, dz), (xw+s*.95, .435, .10)], .026, 12, False); 
    c.tube('trim', [(xf+.155, .400, -.62), (xf+.155, .400, .62)], .016, 8, False); c.tube('alu', [(xf+.165, .455, -.42), (xf+.165, .455, .02)], .021, 10, False)
    for b in ((-.52, .42, .385, .56, -.15, .18), (-1.02, -.60, .365, .52, -.30, .30)): slab('trim', b, False, 0, .03)
    slab('dark', (.45, 1.15, .40, .62, -.20, .20), False, 0, .05)
    c.tube('gunmetal', [(.9, .43, -.25), (.2, .41, -.27), (-.5, .41, -.29)], .026, 10, False); c.lathe('gunmetal', [(.0005, -.20), (.070, -.20), (.082, -.185), (.082, .185), (.070, .20), (.0005, .20)], (-1.86, .515, -.10), (0, 0, 1), 22, False)
    c.tube('gunmetal', [(-1.86, .515, .10), (-1.92, .505, .30), (-2.00, .495, .50), (-2.10, .485, .535)], .025, 12, False); c.exhaust((-2.215, .480, .545), .030, .12, (-1, -.06, .05), 'gunmetal', False)
    # ---- side steps
    c.tube('trim', path([(.800, .445, .60), (.800, .432, .74), (.775, .420, .880), (.700, .415, .925), (.40, .415, .930), (-.10, .415, .930), (-.50, .415, .930), (-.640, .415, .925), (-.715, .420, .880), (-.740, .432, .74), (-.740, .445, .60)]), .034, 14, lod=2, soft=False)
    for x in (.62, .02, -.56): slab('trim', (x-.022, x+.022, .400, .435, .36, .905), lod=0)
    for a, b in ((.10, .56), (-.52, -.06)): c.extrude('rubber', [(a, .447, .905), (b, .447, .905), (b, .447, .958), (a, .447, .958)], (0, .006, 0), bevel=.0025); [c.tube('rubber', [(x, .4545, .912), (x, .4545, .951)], .003, 5) for x in np.arange(a+.02, b-.01, .022)]
    # ---- rear bumper
    def rb(x, y, z):
        a = zz(z); xo = np.maximum(-2.275, -2.275+(a-.55)*.28); f = smax(xo-x, y-.655, .020); f = smax(f, .515+.05*np.clip((a-.5)/.35, 0, 1)-y, .02); f = smax(f, x+2.08, .01); f = smax(f, a-.888, .03); return smax(f, xo-x+.8*(.565-y), .012)
    c.sdf('trim', rb, (-2.29, .50, -.90), (-2.07, .67, .90), .0085, False, 2, 4000)
    c.extrude('rubber', [(-2.262, .6555, .30), (-2.110, .6555, .30), (-2.110, .6555, .80), (-2.215, .6555, .80), (-2.262, .6555, .60)], (0, .005, 0)); c.plate((-2.281, .584, 0), 'NH 90 RD', -1, .44, .098)
    block('trim', (-2.31, -2.10, .470, .530, -.035, .035), .006, False, 0, .008, 400); block('dark', (-2.3125, -2.30, .482, .518, -.022, .022), .003, False, 0, .006, 200)
    # ---- spare wheel on its carrier
    sx, sy, sz, Rt = -2.352, 1.078, .0, .405; w = .108
    pr = [(.222, -w*.86), (.236, -w*.96), (.300, -w*1.06), (.350, -w*1.03), (.382, -w*.92), (.398, -w*.80), (.400, -w*.40), (.401, 0), (.400, w*.40), (.398, w*.80), (.382, w*.92), (.350, w*1.03), (.300, w*1.06), (.236, w*.96), (.222, w*.86)]
    c.lathe('tyre', [(r*(1 if c.lod == 0 else 1.012), z) for r, z in pr], (sx, sy, sz), (1, 0, 0), 72 if c.lod == 0 else 44, False, 2, 30)
    if c.lod == 0:
        V = []; F = []; Q = lambda a, r, z: (sx+z, sy+r*math.sin(a), sz+r*math.cos(a)); NB = 34
        for i in range(NB):
            for z0, z1, off, wa, sk in ((-.100, -.066, 0, .64, .10), (-.058, -.022, .5, .70, .16), (-.014, .014, .1, .74, -.12), (.022, .058, .6, .70, .16), (.066, .100, .25, .64, -.10)):
                a0 = (i+off)/NB*2*math.pi; da = wa*math.pi/NB*1.0; k = len(V); r0 = .394; r1 = Rt+.006-(.008 if abs(z0+z1)/2 > .06 else 0); g = .10
                for r, sh in ((r0, 0), (r1-.002, .02), (r1, .10)):
                    for aa, zz_ in ((-1, z0), (1, z0), (1, z1), (-1, z1)): V.append(Q(a0+aa*da*(1-sh)+sk*(zz_-z0)*2, r, zz_+(.5*(z0+z1)-zz_)*sh))
                for u in (0, 4): F += [[k+u+j, k+u+(j+1) % 4, k+u+4+(j+1) % 4] for j in range(4)]+[[k+u+j, k+u+4+(j+1) % 4, k+u+4+j] for j in range(4)]
                F += [[k+8, k+9, k+10], [k+8, k+10, k+11]]
            for sg in (-1, 1):   # shoulder lugs
                a0 = (i+.25)/NB*2*math.pi; da = .60*math.pi/NB; k = len(V)
                for (rA, zA), (rB, zB) in (((.396, .100), (.392, .092)), ((.372, .118), (.368, .106))):
                    for aa in (-1, 1): V += [Q(a0+aa*da, rA, sg*zA), Q(a0+aa*da, rB, sg*zB)]
                F += [[k, k+2, k+6], [k, k+6, k+4], [k, k+4, k+5], [k, k+5, k+1], [k+2, k+3, k+7], [k+2, k+7, k+6], [k+4, k+6, k+7], [k+4, k+7, k+5]]
        V = np.array(V); F = np.array(F); o = np.array([sx, sy, sz]); m = V[F].mean(1); rad = m-o; rad[:, 0] *= 0; ctr = np.repeat(V.reshape(-1, 1, 3), 1, 1); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])
        comp = np.concatenate([np.r_[np.repeat(i*76+np.arange(5)*12, 18), np.repeat(i*76+60+np.arange(2)*8, 8)] for i in range(NB)]); size = np.concatenate([np.r_[np.repeat(12, 90), np.repeat(8, 16)] for i in range(NB)]); cen = np.stack([V[s0:s0+n0].mean(0) for s0, n0 in zip(comp, size)]); bad = (fn*(m-cen)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; c.mesh('tyre', V, F, False, 0, 40)
    AX = (-1, 0, 0); c.lathe('black', [(.150, .040), (.196, .060), (.204, .090), (.222, .100), (.227, .096), (.227, .080), (.214, .070), (.200, .02), (.200, -.08)], (sx, sy, sz), AX, 56, False, 2, 35); c.lathe('dark', [(.205, .010), (.0005, .010)], (sx, sy, sz), AX, 32, False, 2)
    for i in range(6):
        a = i*math.pi/3+math.pi/6; u = np.array([0, math.sin(a), math.cos(a)]); v = np.array([0, math.cos(a), -math.sin(a)]); o = np.array([sx, sy, sz]); X = np.array([-1., 0, 0]); sec = [[o+u*r+v*b*e+X*(z-d*(abs(b) > .9)*.5-g) for b, g in ((-1, 0), (-.7, -.0), (.7, 0), (1, 0), (1, .03), (-1, .03))] for r, e, z, d in ((.060, .026, .062, .006), (.110, .023, .068, .006), (.160, .023, .074, .006), (.203, .030, .082, .006))]; c.loft('black', sec, False, 1, crease=30)
        c.lathe('chrome', [(.0005, .092), (.008, .091), (.0095, .086), (.0095, .060)], o+u*.0698*0+(np.array([0, math.sin(a+.52), math.cos(a+.52)])*.058), AX, 6, False)
        c.lathe('iron', [(.0005, .1035), (.0045, .1035), (.0050, .098)], o+u*.213, AX, 6, False); c.lathe('iron', [(.0005, .1035), (.0045, .1035), (.0050, .098)], o+np.array([0, math.sin(a+.52), math.cos(a+.52)])*.213, AX, 6, False)
    c.lathe('black', [(.0005, .100), (.030, .100), (.034, .096), (.036, .072), (.082, .066), (.086, .055), (.086, .02)], (sx, sy, sz), AX, 32, False, 1)
    c.extrude('trim', [(-2.215, sy+.10, -.12), (-2.215, sy+.10, .60), (-2.215, sy+.04, .66), (-2.215, sy+.04, .70), (-2.215, sy-.03, .70), (-2.215, sy-.10, .12), (-2.215, sy-.10, -.12)], (-.028, 0, 0), False, 1)
    # ---- rear door furniture
    for y in (.80, 1.17):
        p = rr(.700, y); c.lathe('trim', [(.0005, -.052), (.014, -.052), (.016, -.048), (.016, .048), (.014, .052), (.0005, .052)], p+[-.012, 0, 0], (0, 1, 0), 14, False)
        for z0, z1 in ((.585, .690), (.708, .738)): c.loft('trim', [[rr(z, y+b, -.004) for b in (-.034, .034)]+[rr(z, y+b, .011) for b in (.030, -.030)] for z in np.linspace(z0, z1, 4)], False, 0, crease=30)
    p = rr(-.600, 1.02); block('trim', (p[0]-.040, p[0]-.022, .925, 1.115, -.614, -.586), .008, False, 0, .005, 600); [block('trim', (p[0]-.034, p[0]+.01, y-.014, y+.014, -.612, -.588), .006, False, 0, .005, 200) for y in (.945, 1.095)]
    c.tube('trim', [rr(.02, 1.235, .012), rr(.02, 1.262, .016), rr(.012, 1.30, .012), rr(-.40, 1.305, .012)], [.012, .010, .006, .005], 6, False)
    # ---- front door furniture
    for y in (.755, 1.005):
        p = sd(.712, y); c.lathe('trim', [(.0005, -.046), (.012, -.046), (.014, -.043), (.014, .043), (.012, .046), (.0005, .046)], p+[0, 0, .010], (0, 1, 0), 14)
        for x0, x1 in ((.612, .702), (.720, .752)): c.loft('trim', [[sd(x, y+b, -.004) for b in (-.030, .030)]+[sd(x, y+b, .010) for b in (.026, -.026)] for x in np.linspace(x0, x1, 4)], crease=30)
        for x in (.632, .672): c.lathe('iron', [(.0005, .015), (.0075, .015), (.008, .010), (.008, .006)], sd(x, y), (0, 0, 1), 6)
    p = sd(-.50, 1.035); block('trim', (-.580, -.415, 1.018, 1.050, p[2]+.018, p[2]+.034), .010, True, 0, .005, 900); [block('trim', (x-.014, x+.014, 1.020, 1.048, p[2]-.01, p[2]+.030), .008, True, 0, .005, 250) for x in (-.562, -.433)]; c.lathe('chrome', [(.0005, .004), (.009, .004), (.011, .001), (.011, -.004)], sd(-.535, .985), (0, 0, 1), 18)
    # ---- mirrors
    def mir(x, y, z):
        b = box(x, y, z, (.545, .655, 1.165, 1.385, .945, 1.115), .034); b = smax(b, (.578+.10*(z-1.03))-x, .010); return smax(b, x-.650+.25*(z-.95)+.35*np.maximum(y-1.33, 0), .03)
    c.sdf('trim', mir, (.53, 1.15, .93), (.67, 1.40, 1.13), .006, True, 2, 2600)
    c.extrude('refl', [(.580+.10*(1.03+u-1.03)-.002, 1.275+v, 1.030+u) for u, v in [(a*.052+math.cos(t)*.020, b*.076+math.sin(t)*.020) for a, b, t0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for t in np.linspace(t0*math.pi/2, (t0+1)*math.pi/2, 5)]], (-.003, 0, 0), bevel=.001)
    for y in (1.215, 1.315): c.tube('trim', [(.600, y, .955), (.612, y-.002, .90), (.622, y-.010, .830)], .012, 10, lod=1, soft=False)
    c.loft('trim', [[(x, y, W_+d) for x, y in ((.640, 1.185), (.640-.092*1, 1.345), (.575, 1.345-.02), (.600, 1.185))] for W_, d in ((.835, 0), (.848, 0))], lod=1)
    # ---- rain gutters
    gx = [(.700, 1.268), (.420, 1.690), (.340, 1.768), (.20, 1.782), (-.6, 1.785), (-1.4, 1.784), (-1.95, 1.778), (-2.06, 1.768)]; gp = smooth_pts(gx, 6 if c.lod == 0 else 2); c.tube('paint', [sd(x, y, .004 if 0 < i < len(gp)-1 else -.007) for i, (x, y) in enumerate(gp)], [.005]+[.0095]*(len(gx)*2-2)+[.005], 8, lod=1, soft=False)
    # ---- roof rack on gutter feet
    ry = 1.925; c.tube('trim', path([(.10, ry, 0), (.10, ry, .56), (.06, ry, .645), (-.02, ry, .675), (-1.0, ry, .675), (-1.90, ry, .675), (-1.985, ry, .645), (-2.02, ry, .56), (-2.02, ry, 0)]), .0165, 12, lod=2, soft=False)
    for x in np.linspace(-.20, -1.82, 6): c.loft('trim', [[(x+a, ry+b, z) for a, b in ((-.028, -.010), (.028, -.010), (.028, .008), (.022, .014), (.005, .014), (.005, .008), (-.005, .008), (-.005, .014), (-.022, .014), (-.028, .008))] for z in (-.672, .672)], False, 1, crease=30)
    for x in (-.04, -.66, -1.28, -1.88):
        g = sd(x, 1.785, .004); c.loft('trim', [[(x+a*w_, y+b, z) for a, b in ((-1, -.006), (1, -.006), (1, .006), (-1, .006))] for y, z, w_ in ((ry-.004, .660, .022), (ry-.012, .700, .022), (ry-.045, .738, .026), (g[1]+.03, g[2]+.010, .032), (g[1]-.012, g[2]+.014, .034))], lod=1, crease=50); c.lathe('iron', [(.0005, .010), (.007, .010), (.007, 0)], (x, ry-.055, .748), (0, .3, 1), 6)
    # LED light bar
    lx, ly = .175, 1.930; block('trim', (lx-.055, lx, ly-.036, ly+.036, -.545, .545), .010, False, 2, .009, 1400)
    for i in range(12):
        z = (i-5.5)*.0865; c.lathe('refl', [(.031, 0), (.026, -.006), (.017, -.014), (.007, -.018)], (lx+.004, ly, z), (1, 0, 0), 16, False, 0, 80); c.lathe('low', [(.0075, -.018), (.0065, -.011), (.0005, -.008)], (lx+.004, ly, z), (1, 0, 0), 10, False, 0, 80)
    c.extrude('lens', [(lx+.006, ly-.031, -.530), (lx+.006, ly+.031, -.530), (lx+.006, ly+.031, .530), (lx+.006, ly-.031, .530)], (.004, 0, 0), False); [c.lathe('trim', [(.0005, .014), (.017, .014), (.019, .010), (.019, -.004)], (lx-.028, ly, .545), (0, 0, 1), 16), c.tube('trim', [(lx-.028, ly, .556), (.10, ry, .572)], .011, 8)]
    # ---- snorkel up the right-hand pillar
    sp = [(1.060, 1.005, .905), (1.000, 1.050, .935), (.930, 1.110, .932), (.850, 1.190, .905), (.720, 1.360, .872), (.560, 1.578, .832), (.450, 1.728, .806), (.415, 1.790, .800), (.405, 1.850, .800)]; c.tube('trim', path(sp), [.034, .036, .036, .034, .032, .032, .033, .034, .036], 18, False, 2, flat=.80, soft=False)
    c.sdf('trim', lambda x, y, z: smin(box(x, y, z, (.345, .470, 1.838, 1.950, .748, .852), .030), np.hypot(x-.405, z-.800)-.040+.5*np.maximum(y-1.86, 0), .02), (.33, 1.80, .73), (.49, 1.96, .87), .006, False, 2, 1800); c.extrude('mesh-f-bar-120-50', [(.4712, 1.856, .766), (.4712, 1.856, .834), (.4712, 1.934, .834), (.4712, 1.934, .766)], (.002, 0, 0), False, 1, .0005)
    c.sdf('trim', lambda x, y, z: smin(box(x, y, z, (.955, 1.120, .955, 1.060, .86, .938), .025), np.sqrt((x-1.0)**2+(y-1.05)**2+(z-.93)**2)-.034, .04), (.93, .93, .85), (1.15, 1.10, .98), .007, False, 1, 1200)
    for x, y in ((.660, 1.440), (.490, 1.672)): c.sdf('trim', lambda X_, Y_, Z_: box(X_, Y_, Z_, (x-.045, x+.045, y-.016, y+.016, .75+.0, .865-.16*(y-1.44)), .006), (x-.05, y-.02, .74), (x+.05, y+.02, .88), .006, False, 0, 400)
    # ---- bonnet latches, washer jets, wipers, aerial
    for x in (1.80,): p = tp(x, .752); c.sdf('rubber', lambda X_, Y_, Z_: np.minimum(box(X_, Y_, Z_, (x-.014, x+.014, p[1]-.030, p[1]+.016, .700, .800), .009), box(X_, Y_, Z_, (x-.028, x+.028, p[1]-.002, p[1]+.020, .690, .712), .008)), (x-.03, p[1]-.035, .685), (x+.03, p[1]+.022, .81), .005, True, 0, 900)
    for z0, z1 in ((-.52, -.02), (.10, .60)):
        a = tp(.838, z0, .012); b_ = tp(.752, z0+.10, .022); e_ = tp(.735, z1-.03, .020); m_ = tp(.742, (z0+z1)/2+.05, .026); c.lathe('trim', [(.0005, .012), (.012, .010), (.014, -.02)], a, (0, 1, 0), 14, False); c.tube('trim', [a, tp(.800, z0+.045, .028), b_, m_], [.007, .008, .006, .005], 8, False); c.tube('rubber', [b_-up*.006-[0, 0, .10], m_-up*.007, e_-up*.004], .0055, 6, False, soft=True)
    p = tp(.93, -.79, 0); c.lathe('rubber', [(.016, -.01), (.015, .012), (.008, .022), (.0005, .024)], p, (0, 1, 0), 16, False); c.tube('trim', [p, p+[-.10, .80, 0]], [.0035, .0018], 6, False, 1, soft=False)
META = dict(bot=.36, head=[2.03, .912, .692], tail=[-2.19, .945, .772], mirror=[.60, 1.28, 1.03])
if __name__ == '__main__': bake('ridge', make, META)
