"""Ishida Tora S: low, slim rear-drive turbo coupe of 1994.  python3 bake/cars/tora.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    L0 = c.lod == 0; near = c.lod < 2; az = np.abs
    X = [-2.24, -1.80, -1.25, -.75, -.20, .35, .80, 1.26, 1.75, 2.20]
    # soft barrel sides: widest just above the wheel centres, a shallow hollow along the doors, wings swelling over the wheels
    side0 = Grid(X, [.12, .28, .44, .60, .75, .90, 1.02], [
        [.72, .785, .81, .79, .785, .785, .79, .80, .78, .70],
        [.785, .85, .872, .840, .828, .828, .838, .862, .845, .77],
        [.81, .872, .892, .848, .834, .834, .846, .880, .862, .79],
        [.815, .876, .896, .856, .842, .840, .850, .882, .862, .785],
        [.795, .857, .878, .852, .838, .834, .840, .862, .835, .76],
        [.745, .80, .825, .815, .80, .795, .795, .80, .77, .69],
        [.68, .73, .755, .75, .735, .73, .73, .73, .70, .62]], .06)
    sh = curve([(-2.3, .800), (-1.25, .775), (-.3, .735), (.6, .705), (1.4, .668), (2.2, .61)]); low = curve([(-1.0, .285), (0, .255), (.95, .275)])
    def side(x, y):
        s = side0(x, y)+ridge(y-sh(x), .011, .09, .13, .014)*ease(1.95, 1.2, x)*ease(-2.2, -1.7, x)
        return s+ridge(y-low(x), .022, .07, .05, .010)*ease(-.90, -.70, x)*ease(.90, .70, x)
    top0 = Grid([-2.24, -1.95, -1.56, -1.25, -.8, 0, .74, 1.00, 1.26, 1.60, 1.90, 2.08, 2.20], [0, .30, .55, .72, .85], [
        [.948, .945, .955, .955, .94, .92, .912, .888, .856, .802, .741, .694, .652],
        [.946, .943, .953, .955, .94, .92, .905, .881, .849, .795, .733, .685, .643],
        [.936, .934, .944, .950, .93, .90, .885, .864, .836, .782, .716, .665, .620],
        [.915, .914, .925, .932, .91, .88, .868, .852, .828, .770, .697, .640, .590],
        [.865, .866, .880, .890, .87, .84, .835, .820, .796, .735, .655, .595, .54]], .05)
    hl = curve([(.7, .52), (1.3, .455), (2.1, .33)])
    def top(x, z): return top0(x, z)+ridge(z-hl(x), .009, .10, .20, .016)*ease(.78, 1.05, x)*ease(2.15, 1.8, x)
    ny = [.10, .20, .32, .44, .54, .61, .68, .85]; n0 = np.array([2.095, 2.160, 2.190, 2.196, 2.188, 2.166, 2.11, 1.86])
    nose = Grid(ny, [0, .30, .52, .68, .80, .92], [n0, n0-.014, n0-.056, n0-.130, n0-.250, n0-.46], .035)
    ty = [.12, .24, .38, .52, .62, .72, .82, .92, 1.05]; t0 = np.array([-2.07, -2.160, -2.215, -2.225, -2.212, -2.205, -2.212, -2.228, -2.225])
    tail = Grid(ty, [0, .35, .58, .74, .86, .95], [t0, t0+.012, t0+.048, t0+.120, t0+.250, t0+.42], .03)
    gside = Grid([-2.0, -1.56, -1.2, -.8, -.4, 0, .4, .75, 1.0], [.80, .90, 1.02, 1.14, 1.24], [
        [.46, .62, .735, .785, .80, .80, .79, .745, .69], [.40, .565, .69, .748, .765, .765, .752, .70, .635], [.32, .485, .615, .680, .70, .70, .682, .62, .54], [.23, .39, .525, .595, .62, .62, .597, .525, .43], [.15, .31, .445, .52, .548, .548, .522, .445, .34]], .04)
    rx = [-2.24, -1.90, -1.56, -1.20, -.84, -.50, -.18, .10, .32, .54, .74, .95, 1.30]
    r0 = np.array([.58, .775, .957, 1.108, 1.212, 1.256, 1.264, 1.232, 1.150, 1.030, .905, .765, .52])
    roof = Grid(rx, [0, .28, .50, .68], [r0, r0-.010-np.array([0]*8+[.002, .005, .008, .01, .01]), r0-.040-np.array([0]*7+[.004, .012, .020, .028, .03, .03]), r0-.092-np.array([0]*7+[.010, .03, .045, .06, .07, .07])], .045)
    bottom = lambda x, z: .125+.10*np.clip((-x-1.65)/.55, 0, 1)**1.5+.02*np.clip((x-1.75)/.4, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .15+.03*ease(.9, 1.7, x), nose=.10, tail=.075, bottom=.06, roof=.13, join=.055), tris=(64000, 5600, 1700))
    if c.lod == 1: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=.36, agg=4); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    # ---- glass
    fr = .020 if near else 0
    ws = poly([(.80, -.2), (.795, .28), (.765, .47), (.705, .612), (.125, .492), (.085, .32), (.075, -.2)], .035)
    if near: c.region(c.top(lambda u, v: np.maximum.reduce([.715-u, ws(u, v)-.075, v-.640]), .8), 'cowl', 'trim')
    c.glass(c.top(ws, .80), 'ws', frame=fr)
    dlo = poly([(.555, .902), (.32, 1.040), (.06, 1.146), (-.24, 1.178), (-.58, 1.168), (-.84, 1.118), (-1.06, 1.030), (-1.185, .955), (-1.13, .925), (-.55, .905), (.1, .896)], .035); bp = stroke([(-.515, 1.3), (-.565, .85)], .050, False); ap = stroke([(.335, 1.15), (.335, .85)], .016, False)
    c.region(c.side(lambda u, v: dlo(u, v)-.013, .38), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, union(bp, ap)), .38), 'dlo', 'glass', .003 if L0 else .001, .0012, 'rubber', on=['dlo_f'])
    rg = poly([(-.875, -.2), (-.875, .37), (-.935, .455), (-1.44, .505), (-1.545, .44), (-1.565, -.2)], .055); c.glass(c.top(rg, .85), 'rg', 'glass', frame=fr)
    # ---- wheel openings
    c.arch(0, .352, lip=.05); c.arch(1, .357, lip=.05)
    grille = c.grille if near else lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on)
    # ---- face: thin slot between slim lamps, wide smiling mouth with the intercooler, fog lamps in round-cornered pockets
    slot = poly([(-.1, .618), (.30, .612), (.345, .600), (.335, .578), (.28, .570), (-.1, .572)], .012); grille(c.front(slot, 1.6), 'slot', slats(.0155, .0045), 'front', 'gloss', depth=.05, inset=.012, r=.004)
    mouth = poly([(-.1, .428), (.40, .420), (.515, .372), (.500, .235), (.40, .190), (-.1, .186)], .075); grille(c.front(mouth, 1.6), 'mouth', lambda u, v: np.minimum(az(v-.392)-.004, 1.), 'front', 'trim', depth=.17, inset=.022, thick=.016, r=.012, cell=.04)
    fogp = poly([(.562, .335), (.600, .385), (.690, .392), (.750, .345), (.742, .265), (.680, .222), (.600, .222), (.562, .270)], soft=True)
    if near: c.sink(c.front(fogp, 1.4), 'fogp', 'trim', .045, .009, 'paint', push=(-1, 0, 0))
    else: c.region(c.front(fogp, 1.4), 'fogp', 'dark')
    # ---- lamps
    lampu = c.lamp if near else lambda F, n, *a, lens, on=None, **k: c.region(F, n, 'refl' if n == 'head' else 'brake', on)
    head = poly([(.405, .578), (.400, .632), (.52, .664), (.70, .682), (.90, .690), (.90, .640), (.76, .612), (.60, .585)], .018); hcut = lambda P: 1.785+.55*(P[:, 1]-.64)-P[:, 0]
    lampu(lambda P: np.maximum(c.front(head, 1.45)(P), hcut(P)), 'head', .07, (-1, 0, -.10), lens='lens')
    tl = poly([(.385, .800), (.62, .812), (.92, .805), (.92, .690), (.80, .672), (.60, .662), (.385, .668)], .030); tcut = lambda P: P[:, 0]+1.93+.25*(P[:, 1]-.74)
    c.region(c.rear(poly([(-.1, .800), (.42, .800), (.42, .668), (-.1, .668)], .004), -1.7), 'tpanel', 'gloss')
    lampu(lambda P: np.maximum(c.rear(tl, -1.6)(P), tcut(P)), 'tail', .045, (1, 0, -.1), lens='lensR')
    if c.lod == 2: c.region(lambda P: np.maximum(np.maximum(c.front(head, 1.45)(P), hcut(P)), .655-az(P[:, 2])), 'ind', 'amber', ['head']); c.region(lambda P: np.maximum(np.maximum(c.rear(tl, -1.6)(P), tcut(P)), np.maximum(.665-az(P[:, 2]), .735-P[:, 1])), 'indr', 'amber', ['tail'])
    # ---- lower trim
    dif = poly([(-.1, .330), (.30, .330), (.38, .262), (.52, .240), (.60, .225), (.60, 0), (-.1, 0)], .03); c.region(c.rear(dif, -1.75), 'diff', 'trim', ['paint'])
    if near: c.region(lambda P: np.maximum(P[:, 1]-.160, 1.65-P[:, 0]), 'chin', 'trim', ['paint']); c.region(lambda P: P[:, 1]-.140, 'floor', 'dark', ['paint', 'diff', 'chin'])
    if L0: c.sink(c.rear(rrect(0, .505, .54, .165, .035), -1.8), 'platew', 'trim', .014, .006, 'paint')
    # slim rubbing strip level with the bumpers
    if near: c.region(c.side(lambda u, v: np.maximum(az(v-.485)-.009, np.maximum(u-.84, -.80-u)), .5), 'rub', 'trim', on=['paint'])
    if near:
        rs = lambda P: np.maximum(az(P[:, 1]-.485)-.009, np.maximum(P[:, 0]+1.66, .335-az(P[:, 2]))); c.region(rs, 'rubr', 'trim', on=['paint'])
        fs = lambda P: np.maximum(az(P[:, 1]-.485)-.009, 1.66-P[:, 0]); c.region(fs, 'rubf', 'trim', on=['paint'])
        if L0: c.sink(c.rear(rrect(.665, .345, .15, .034, .010), -1.6), 'rrefl', 'reflR', .003, .0015, 'gloss')
    # ---- shut lines
    def gap(F, k=None, **q):
        if L0 and k: c.region(lambda P: F(P)-.010, 'fine'+k, 'paint', ['paint'])
        c.gap(F, on=['paint', 'rub', 'rubr', 'rubf']+(['fine'+k] if k else []), **q)
    gap(c.side(stroke([(.598, .885), (.622, .82), (.648, .68), (.650, .50), (.630, .33), (.575, .262), (.46, .250), (-.42, .250), (-.545, .268), (-.608, .36), (-.632, .52), (-.622, .70), (-.590, .84), (-.575, .92)]), .4))
    gap(c.side(stroke([(.92, .275), (.70, .268), (.61, .264)]), .4)); gap(c.side(stroke([(-.565, .264), (-.75, .270), (-.92, .30)]), .4))
    gap(c.top(stroke([(.765, .635), (.86, .680), (1.00, .705), (1.35, .712), (1.70, .690), (1.90, .655), (1.99, .625)]), .55))
    gap(c.front(stroke([(-.1, .652), (.25, .646), (.405, .634)]), 1.6), 'a')
    gap(c.front(stroke([(.402, .600), (.36, .560), (.25, .548), (-.1, .546)]), 1.6), 'b')
    gap(c.side(stroke([(1.612, .45), (1.66, .53), (1.735, .60), (1.80, .645)]), .4))
    gap(c.top(stroke([(-1.60, -.1), (-1.60, .44), (-1.625, .56), (-1.72, .625), (-1.95, .640), (-2.30, .640)]), .80)); gap(c.rear(stroke([(.632, .802), (.632, 1.0)]), -2.0), 'c')
    gap(c.rear(stroke([(-.1, .636), (.40, .636), (.62, .632), (.86, .650), (.95, .668)]), -1.75), 'd')
    gap(c.side(stroke([(-1.605, .46), (-1.68, .54), (-1.78, .61), (-1.92, .668)]), .4))
    if L0: gap(c.side(loop([(-1.36, .845), (-1.23, .848), (-1.225, .755), (-1.36, .752)], .022), .5, signed=1), width=.003)
    B = c.body; h = c.h; up = np.array([0, 1., 0])
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-np.array([d, 0, 0])
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+np.array([d, 0, 0])
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p-n*d
    # ---- wing on two pedestals
    N = (17, 9, 7)[c.lod]; bend = lambda z: .045*max(0, (abs(z)-.42)/.24)**2.2
    def foil(x, y, ch, t, a, n=(14, 7, 5)[c.lod]):
        u = np.linspace(0, 1, n)**1.5; q = 1.6*t*(1.48*np.sqrt(u)-.63*u-1.76*u*u+1.42*u**3-.51*u**4); P = np.r_[np.c_[ch*(.5-u), q], np.c_[ch*(.5-u), -.55*q][::-1][1:-1]]
        return [(x+p*math.cos(a)-w*math.sin(a), y+w*math.cos(a)+p*math.sin(a)) for p, w in P]
    c.loft('paint', [[(a, b, z) for a, b in foil(-2.085+.05*(z/.70)**2+.03*bend(z), 1.058-bend(z)-.012*(z/.7)**2, .200-.05*(abs(z)/.70)**6, .028, -.07)] for z in np.sin(np.linspace(-1, 1, N)*1.5)*.70], False, 2, crease=60)
    def ped(x, y, z): return smax(smax(az(x+2.070-.35*(1.055-y))-(.062+.9*np.maximum(.985-y, 0)**1.25), az(z-.545)-(.014+1.1*np.maximum(.975-y, 0)**1.35), .018), np.maximum(y-1.040, .90-y), .004)
    c.sdf('paint', ped, (-2.24, .90, .45), (-1.88, 1.07, .66), .005, True, 2, 2400)
    c.tube('brake', [(-2.183, 1.048, z) for z in np.linspace(-.15, .15, 5)], .005, 6, False, 1)
    # ---- mirrors
    def mir(x, y, z):
        u = x-.455-.16*(z-.87); v = y-.975-.06*(z-.87); w = z-.872; b = ((az(u/.088)**2.3+az(v/(.064-.013*np.clip(w/.115, -1, 1)))**2.6+az(w/.112)**2.6)**(1/2.5)-1)*.06; return smax(b, .420+.18*(z-.87)-x, .012)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('paint', V[:, 0] > -9)], mir, (.34, .88, .72), (.59, 1.07, 1.02), .005, True, 2, 3000)
    c.sdf('trim', lambda x, y, z: smax(smax(np.hypot((x-.470-.25*(z-.78))/2.6, y-.930-.22*(z-.78))-.023, .68-z, .01), z-.86, .01), (.36, .85, .66), (.62, 1.02, .88), .005, True, 1, 700)
    if c.lod == 2:
        c.extrude('trim', [(2.02, .21, -.40), (2.02, .21, .40), (2.02, .40, .40), (2.02, .40, -.40)], (.01, 0, 0), False, 2); p = on_rear(0, .505, -.004)[0]; c.extrude('plate', [(p, .455, -.22), (p, .455, .22), (p, .558, .22), (p, .558, -.22)], (-.004, 0, 0), False, 2, .0005); return
    c.loft('refl', [[(.416+.18*(z-.87), .975+.06*(z-.87)+.045*k*max(0, 1-(abs(z-.870)/.098)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.773, .967, 13)], caps=False, closed=False)
    # ---- head lamps: reflector lamp and slim projector behind clear covers, amber corner
    c.loft('refl', [[tuple(on_front(z, y, .055)) for y in (np.interp(z, [.42, .60, .76], [.592, .598, .622]), np.interp(z, [.42, .52, .76], [.628, .652, .674]))] for z in np.linspace(.425, .70, 8)], caps=False, closed=False, lod=1)
    c.projector(on_front(.480, .619, .030), (1, 0, .03), .0225, lod=1)
    p = on_front(.585, .632, .012); c.bowl(p, (1, 0, .05), .029, .035); c.lathe('chrome', [(.029, -.002), (.0305, .001), (.032, -.002)], p, (1, 0, .05), 32)
    c.loft('amber', [[tuple(on_front(z, y, .020)) for y in (np.interp(z, [.66, .76, .80], [.612, .630, .640]), np.interp(z, [.66, .80], [.668, .677]))] for z in np.linspace(.662, .795, 6)], caps=False, closed=False, lod=1)
    c.tube('gloss', [on_front(.650, .600, .012), on_front(.650, .672, .012)], .004, 6, soft=False)
    c.tube('gloss', [on_front(z, np.interp(z, [.42, .60, .64], [.588, .596, .601]), .012) for z in np.linspace(.42, .64, 6)], .0045, 6)
    # fog lamps
    p = on_front(.645, .305, .022); c.bowl(p, (1, 0, .06), .046, .035, 'refl', 'low'); c.lathe('trim', [(.046, -.004), (.048, .004), (.054, .004), (.058, -.03)], p, (1, 0, .06), 32, lod=1); a_ = np.linspace(1, 0.02, 6); c.lathe('lens', [(.046*t, .010*(1-t*t)) for t in a_], p, (1, 0, .06), 28)
    # ---- intercooler: core with bars, tanks, hoses
    xi = 2.095; c.extrude('silver', [(xi, .205, -.375), (xi, .205, .375), (xi, .402, .375), (xi, .402, -.375)], (.012, 0, 0), False, 1)
    if L0:
        for i in range(9): y = .218+.0212*i; c.extrude('silver', [(xi+.012, y-.0055, -.372), (xi+.012, y-.0055, .372), (xi+.012, y+.0055, .372), (xi+.012, y+.0055, -.372)], (.010, 0, 0), False, 0, .001)
    c.sdf('alu', lambda x, y, z: (az((x-xi)/.040)**5+az((y-.303)/.102)**7+az((z-.415)/.042)**4)**(1/5)*.03-.03, (xi-.05, .19, .36), (xi+.05, .42, .47), .007, tris=700, lod=1)
    # ---- tail lamps: a glowing soft-cornered frame round two brake bars, amber and clear strip on the outside
    lp = [(.430, .775), (.415, .737), (.430, .700), (.535, .694), (.640, .700), (.652, .737), (.640, .775), (.535, .781)]; c.tube('tail', [on_rear(z, y, .012) for z, y in lp+lp[:2]], .0085, 8, lod=1, caps=False)
    for y in (.722, .752): c.tube('brake', [on_rear(z, y, .018) for z in np.linspace(.455, .612, 4)], .0095, 8, lod=1)
    c.loft('refl', [[tuple(on_rear(z, y, .030)) for y in (.705, .770)] for z in np.linspace(.435, .635, 5)], caps=False, closed=False)
    c.loft('amber', [[tuple(on_rear(z, y, .014)) for y in (.745, .790)] for z in np.linspace(.675, .835, 7)], caps=False, closed=False, lod=1); c.loft('refl', [[tuple(on_rear(z, y, .014)) for y in (.690, .735)] for z in np.linspace(.675, .82, 7)], caps=False, closed=False, lod=1)
    # ---- skirts, front lip, underfloor
    o = smooth_pts([(1.64, .842), (1.80, .802), (1.95, .700), (2.06, .520), (2.125, .28), (2.135, 0)], 8); c.extrude('trim', [(x, .128, z) for x, z in o]+[(x, .128, -z) for x, z in o[::-1][1:]], (0, .018, 0), False, 1, .004)
    c.extrude('dark', [(-1.75, .122, -.45), (1.80, .122, -.45), (1.80, .122, .45), (-1.75, .122, .45)], (0, .03, 0), False, 1)
    sk = []
    for x in .01+.83*np.sin(np.linspace(-1, 1, (25, 7, 3)[c.lod])*math.pi/2):
        z0 = B.hit((x, .262, 2), (0, 0, -1))[0][2]; e = max(1-(abs(x-.01)/.835)**7, 0)**.6; sk.append([(x, .250+.012*e, z0-.004+.006*e), (x, .243, z0-.004+.020*e), (x, .228, z0-.004+.031*e), (x, .170, z0-.006+.041*e), (x, .150+.02*(1-e), z0-.010+.036*e), (x, .150+.02*(1-e), z0-.06), (x, .250, z0-.06)])
    c.loft('paint', sk, True, 1, crease=50)
    # ---- single big exhaust on the right
    c.exhaust((-2.245, .235, .43), .058, .24, mat='chrome', sym=False); c.lathe('dark', [(.066, -.03), (.066, -.20)], (-2.20, .235, .43), (-1, 0, 0), 24, False)
    # ---- names, badge, plates
    p, n = B.hit((-3, .742, 0), (1, 0, 0)); c.text('chrome', 'ISHIDA', p+n*.001, (0, 0, 1), up, .030, .003, space=.55, stretch=1.15)
    q0 = on_rear(.45, .862); q1 = on_rear(.55, .862); c.text('chrome', 'TORA S', (q0+q1)/2-np.array([.0015, 0, 0]), q1-q0, on_rear(.5, .88)-on_rear(.5, .845), .021, .0025, space=.08, style='oblique')
    p, n = B.hit((3, .595, 0), (-1, 0, 0)); c.lathe('chrome', [(.0005, .006), (.018, .0055), (.0215, .003), (.022, -.004)], p+np.array([.001, 0, 0]), (1, 0, 0), 32, False, 0, 40, (1.45, 1)); c.extrude('gloss', [(p[0]+.0065, .595+y, z) for z, y in ((-.020, .009), (.020, .009), (.020, .004), (.004, .004), (.004, -.011), (-.004, -.011), (-.004, .004), (-.020, .004))], (.0015, 0, 0), False, 0, .0004)
    p = on_rear(0, .505, .010 if L0 else -.004); c.plate((p[0], .505, 0), 'IS 94 TR', -1, tilt=0)
    for z in (.18, -.18): c.lathe('low', [(.0005, .002), (.010, 0)], on_rear(z, .578, .006), (-1, -.4, 0), 12, False)
    # ---- handles: flap in a dished pocket
    p, n = B.hit((-.47, .775, 2), (0, 0, -1)); c.sdf('dark', lambda x, y, z: (np.sqrt(((x-p[0])/.068)**4+((y-p[1])/.022)**4)-1)*.012+np.maximum(0, az(z-p[2])-.003), (p[0]-.09, p[1]-.04, p[2]-.012), (p[0]+.09, p[1]+.04, p[2]+.012), .004, tris=500)
    c.sdf('paint', lambda x, y, z: smax((((az(x-p[0])/.064)**5+(az(y-p[1]-.004)/.0155)**4)**.25-1)*.012, az(z-p[2]-.006+.10*(y-p[1]))-.006, .008), (p[0]-.08, p[1]-.03, p[2]-.02), (p[0]+.08, p[1]+.035, p[2]+.03), .0035, tris=1000, lod=1)
    p, n = B.hit((-.375, .775, 2), (0, 0, -1)); c.lathe('chrome', [(.0005, .002), (.008, .002), (.0095, -.002)], p, n, 16)
    # side repeaters
    p, n = B.hit((1.02, .56, 2), (0, 0, -1)); p, n = B.hit((.80, .600, 2), (0, 0, -1)); c.sdf('amber', lambda x, y, z: (np.sqrt(((x-p[0])/.026)**2+((y-p[1])/.012)**2+((z-p[2])/.007)**2)-1)*.007, (p[0]-.04, p[1]-.02, p[2]-.012), (p[0]+.04, p[1]+.02, p[2]+.012), .003, tris=400)
    # ---- wipers, washer jets, aerial
    def on_ws(x, z): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*.012
    for a, b, m, e in (((.815, -.40), (.765, -.24), (.725, 0), (.70, .16)), ((.815, .12), (.765, .26), (.715, .42), (.675, .53))):
        c.tube('trim', [on_ws(*a), on_ws(*b), on_ws(*m)], [.009, .007, .005], 6, False); c.tube('rubber', [on_ws(b[0]-.005, b[1]-.06)-up*.006, on_ws(m[0]-.002, m[1]-.02)-up*.006, on_ws(*e)-up*.006], .0045, 5, False)
    for z in (.22, -.22): c.sdf('trim', (lambda q: lambda x, y, z: (np.sqrt(((x-q[0])/.012)**2+((y-q[1])/.007)**2+((z-q[2])/.009)**2)-1)*.007)(on_top(.93, z)), on_top(.93, z)-.018, on_top(.93, z)+.018, .003, False, 0, 200)
    p = on_top(-1.70, -.70); c.lathe('trim', [(.0005, .012), (.007, .010), (.011, 0)], p, (0, 1, 0), 14, False); c.tube('chrome', [p+[0, .01, 0], p+[-.05, .20, 0]], .0018, 5, False)
if __name__ == '__main__': bake('tora', make, dict(bot=.14, head=[2.06, .625, .56], tail=[-2.17, .74, .56], mirror=[.45, .99, .905]))
