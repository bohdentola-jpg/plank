"""Halden Brik Turbo: long, upright five-door estate of the late eighties.  python3 bake/cars/brik.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    near = c.lod == 0; az = np.abs; up = np.array([0, 1., 0]); path = lambda p, n=8: smooth_pts(p, (n, max(2, n//3), 2)[c.lod])
    # ---- solid: flat panels, small radii
    X = [-2.36, -1.95, -1.30, -.60, .20, .90, 1.36, 1.80, 2.14]
    side0 = Grid(X, [.14, .24, .40, .62, .80, .90, 1.02], [
        [.760, .790, .800, .800, .800, .800, .795, .775, .725],
        [.795, .825, .836, .836, .836, .836, .830, .808, .760],
        [.822, .850, .860, .858, .858, .858, .854, .834, .790],
        [.830, .860, .870, .868, .868, .868, .864, .842, .798],
        [.822, .852, .864, .862, .862, .862, .857, .834, .788],
        [.812, .842, .854, .852, .852, .852, .846, .822, .776],
        [.792, .822, .834, .832, .832, .832, .826, .802, .756]], .05)
    line = lambda x: .835-.012*np.clip(x-.6, 0, 2)
    def side(x, y):
        s = side0(x, y)+ridge(y-line(x), .008, .05, .12, .005)
        for xw in (1.36, -1.30) if near else (): s = s+.010*ease(.455, .375, np.hypot(x-xw, y-.315))
        return s
    bon = Grid([-2.6, .6, .95, 1.4, 1.8, 2.05, 2.2], [0, .45, .80], [[.965, .965, .962, .935, .900, .872, .850], [.962, .962, .957, .929, .893, .865, .843], [.950, .950, .944, .914, .876, .847, .825]], .05)
    top = lambda x, z: bon(x, z)+.013*(1-ease(.530, .572, z-.05*ease(1.0, 2.1, x)*-1))*ease(2.10, 1.98, x)*ease(.7, 1.0, x)
    nose = Grid([.14, .24, .36, .56, .70, .84, .96], [0, .4, .7, .85], [[2.04, 2.11, 2.138, 2.150, 2.146, 2.128, 2.10], [2.032, 2.102, 2.130, 2.142, 2.138, 2.120, 2.092], [2.005, 2.075, 2.103, 2.115, 2.111, 2.093, 2.065], [1.97, 2.04, 2.068, 2.08, 2.076, 2.058, 2.03]], .03)
    tail = Grid([.14, .26, .40, .60, .80, .97, 1.10], [0, .45, .72, .85], [[-2.16, -2.27, -2.325, -2.345, -2.350, -2.342, -2.33], [-2.155, -2.265, -2.320, -2.340, -2.345, -2.337, -2.325], [-2.135, -2.245, -2.300, -2.320, -2.325, -2.317, -2.305], [-2.11, -2.22, -2.275, -2.295, -2.30, -2.292, -2.28]], .03)
    gside = Grid([-2.4, -1.6, -.6, .3, .9], [.90, 1.05, 1.20, 1.35, 1.48], [[.795, .812, .818, .815, .800], [.772, .790, .796, .793, .776], [.735, .755, .761, .757, .738], [.690, .710, .716, .711, .690], [.645, .665, .671, .666, .645]], .05)
    def roof(x, z):
        scr = 1.004+(.850-.115*z*z-x)*.665-.05*(x-.54)**2; rf = 1.452-.042*z*z-.030*np.clip((x+.62)/1.0, 0, 2)**2-.020*np.clip((-x-.62)/1.5, 0, 2)**2.2; tg = 1.0+(x+2.332-.045*z*z)*2.10-.9*np.clip(x+2.23, -.25, .25)**2
        return smin(smin(scr, rf, .10), tg, .075)
    bottom = lambda x, z: .155+.07*np.clip((-x-1.75)/.5, 0, 1)**1.5+.05*np.clip((x-1.75)/.4, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(50000, 5600, 1700), k=dict(side_top=.045, nose=.075, tail=.055, bottom=.05, roof=.085, join=.028))
    B = c.body
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2.0, z), (0, -1, 0)); return p+n*d
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    # ---- glass
    fw = .024 if c.lod < 2 else 0
    ws = poly([(.800, -.2), (.780, .36), (.725, .680), (.282, .585), (.300, .30), (.306, -.2)], .035)
    c.region(c.top(lambda u, v: np.maximum(np.maximum(.76-.10*v*v-u, u-.905+.13*v*v), v-.735), .90), 'cowl', 'trim')
    c.glass(c.top(ws, .95), 'ws', frame=fw)
    dlo = poly([(.690, .985), (.205, 1.338), (.14, 1.352), (-1.99, 1.340), (-2.03, 1.325), (-2.175, 1.000), (-2.165, .985)], .022)
    bars = union(stroke([(-.370, 1.5), (-.375, .9)], .085, False), stroke([(-1.215, 1.5), (-1.275, .9)], .085, False), lambda u, v: .545-u)
    c.region(c.side(lambda u, v: dlo(u, v)-.016, .40), 'dlo_f', 'trim' if near else 'gloss')
    c.sink(c.side(minus(dlo, bars), .40), 'dlo', 'glass', .004 if near else .001, .0015, 'rubber', on=['dlo_f'])
    rg = poly([(-.1, 1.040), (.655, 1.040), (.605, 1.345), (-.1, 1.352)], .035); c.glass(c.rear(rg, -1.9), 'rg', 'privacy', frame=fw)
    if near: c.region(c.side(band(dlo, .005, .015), .40), 'dlo_c', 'chrome', on=['dlo_f'])
    # ---- wheel openings, sills
    c.arch(0, .358, lip=.05); c.arch(1, .358, lip=.05)
    c.region(c.side(inter(lambda u, v: v-.232, lambda u, v: az(u-.03)-1.0), .5), 'sill', 'trim')
    c.region(lambda P: np.maximum(P[:, 1]-.41, az(P[:, 0]+.0975)*0+np.maximum(1.74-P[:, 0], -9.)), 'apron', 'paint', on=['paint']); c.region(lambda P: np.maximum(P[:, 1]-.42, P[:, 0]+1.70), 'rapron', 'paint', on=['paint'])
    c.lod < 2 and c.region(lambda P: P[:, 1]-.018-bottom(P[:, 0], P[:, 2]), 'floor', 'dark', on=['paint', 'sill', 'apron', 'rapron'])
    # ---- face: one dark band from corner to corner holding grille, lamps and wraparound indicators
    y0, y1, ym = .628, .792, .710
    c.region(lambda P: np.maximum(az(P[:, 1]-ym)-.082, 1.925-P[:, 0]), 'face', 'trim', on=['paint'])
    def lampu(F, n, dep, push, lens, seal, on, far): return c.lamp(F, n, dep, push, lens=lens, seal=seal, on=on) if near else c.region(F, n, far, on)   # further away a lamp is a flat patch of the right colour
    gr = poly([(-.1, .776), (.405, .776), (.405, .644), (-.1, .644)], .006)
    c.grille(c.front(gr, 1.8), 'grille', (lambda u, v: np.minimum(az(np.mod(v-.644+.0132, .0264)-.0132)-.0034, az(np.mod(u+.054*np.mod(np.floor((v-.644)/.0264), 2), .108)-.054)-.0034)) if near else mesh_mat('bar', .0264, .009), 'front', 'trim', depth=.07, inset=.010, thick=.016, wall='trim', on=['face'], cell=.03, r=.003)
    hl = poly([(.428, .778), (.722, .778), (.722, .642), (.428, .642)], .008); c.lamp(c.front(hl, 1.8), 'head', .075, (-1, 0, 0), lens='lens' if c.lod < 2 else 'drl', seal=.003 if near else 0, on=['face'])
    lampu(lambda P: np.maximum.reduce([az(P[:, 1]-ym)-.068, .733-az(P[:, 2]), 1.945-P[:, 0]]), 'ind', .035, (-.7, 0, -.7), lens='lensA', seal=.003, on=['face'], far='amber')
    ap = poly([(-.1, .378), (.40, .378), (.38, .275), (-.1, .275)], .012); c.grille(c.front(ap, 1.8), 'lowin', mesh_mat('bar', .024, .007), 'front', depth=.08, inset=.015, r=.004, on=['apron'])
    fog = rrect(.585, .325, .165, .080, .010); lampu(c.front(fog, 1.7), 'fog', .05, (-1, 0, 0), lens='lens', seal=.004, on=['apron'], far='refl')
    # ---- stacked rear lamps on the corners, plate recess
    TL = [(.606, .698, 'lensR'), (.706, .788, 'lensR'), (.796, .856, 'lens'), (.864, .950, 'lensA')]; tx = -2.235
    c.region(lambda P: np.maximum.reduce([az(P[:, 1]-.778)-.180, .698-az(P[:, 2]), P[:, 0]-tx-.008]), 'tl_f', 'trim', on=['paint'])
    for i, (a, b, m) in enumerate(TL): lampu(lambda P: np.maximum.reduce([az(P[:, 1]-(a+b)/2)-(b-a)/2, .706-az(P[:, 2]), P[:, 0]-tx]), f'tl{i}', .035, (.75, 0, -.65), lens=m, seal=0, on=['tl_f'], far=('tail', 'brake', 'refl', 'amber')[i])
    if c.lod < 2: c.sink(c.rear(rrect(0, .700, .58, .150, .018), -2.0), 'platew', 'paint', .018, .005, 'paint', on=['paint'])
    # ---- strip along the flanks, in line with the bumpers
    for i, (a, b) in enumerate(((-.915, .975),)): c.lift(c.side(rrect((a+b)/2, .533, b-a, .062, .006), .5), f'rub{i}', 'trim', .011 if near else .006, .004, on=['paint'])
    # ---- shut lines
    P_ = ['paint', 'dlo_f', 'dlo_c', 'sill']
    c.gap(c.side(stroke([(.738, .970), (.742, .80), (.742, .30)]), .5), on=['paint', 'sill']); c.gap(c.side(stroke([(.742, .262), (-.895, .262)], 0, False), .5), on=['paint', 'sill'])
    c.gap(c.side(stroke([(.738, .975), (.700, 1.010), (.232, 1.352), (.15, 1.374), (-.4, 1.379), (-1.225, 1.376)], 0, False), .4), on=['paint'])
    c.gap(c.side(stroke([(-.372, 1.378), (-.377, .262)], 0, False), .4), on=P_)
    c.gap(c.side(stroke([(-1.228, 1.376), (-1.283, .985)], 0, False), .4), on=P_); c.gap(c.side(stroke([(-1.283, .990), (-1.262, .86), (-1.19, .755), (-1.06, .675), (-.945, .545), (-.90, .40), (-.895, .262)]), .5), on=['paint', 'sill', 'rub0'])
    c.gap(c.top(stroke([(.800, .737), (1.4, .742), (2.0, .730), (2.095, .722)]), .7), on=['paint']); c.gap(c.front(stroke([(-.1, .8135), (.4, .8125), (.724, .806)]), 1.8), on=['paint'])
    c.gap(c.rear(stroke([(-.1, .598), (.655, .598), (.680, .608), (.688, .64), (.688, .94), (.682, 1.02), (.630, 1.36), (.605, 1.40)]), -1.95), on=['paint'])
    if near: c.gap(c.side(loop([(-1.70, .885), (-1.855, .885), (-1.855, .730), (-1.70, .730)], .016), .5, signed=1), .0032, on=['paint'])
    # ---- charge-cooler louvre let into the right-hand side of the bonnet
    if c.lod < 2: c.grille(c.top(poly([(1.42, .17), (1.42, .45), (1.62, .45), (1.62, .17)], .012), .7, signed=True), 'louvre', (lambda u, v: np.abs(np.mod(u, .034)-.017)-.0105) if near else mesh_mat('vbar', .034, .02), 'top', 'trim', depth=.05, inset=.004, thick=.01, r=.003, wall='trim', cell=.03)
    # ---- bumpers: deep black mouldings with a bright insert
    def outline(xa, xe, n, bow, d0, rc, yy=.50):   # plan view of a bumper: along the wing, round the corner, across the car
        s = np.sign(xe); xs = np.linspace(xa, xe-s*rc, n); zc = float(side(np.array([xe-s*rc]), np.array([yy]))[0])+d0; A = [(x, float(side(np.array([x]), np.array([yy]))[0])+d0) for x in xs]; zi = zc-rc*.92; fx = lambda z: xe-s*bow*(z/.8)**2; b0 = np.array(A[-1]); b2 = np.array([fx(zi), zi]); b1 = np.array([fx(zc), zc]); m = (9, 4, 2)[c.lod]
        C = [tuple((1-t)**2*b0+2*t*(1-t)*b1+t*t*b2) for t in np.linspace(0, 1, m+1)[1:]]; Z = [(fx(z), z) for z in np.linspace(zi, 0, (8, 4, 3)[c.lod])[1:]]; H = A+C+Z; P = np.array(H+[(x, -z) for x, z in H[-2::-1]]); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1)*s; N *= np.sign((N*(P-[xa-s*1., 0])).sum(1))[:, None]; return P, N
    def sweep(mat, o, prof, lod=2, crease=35): P, N = o; return c.loft(mat, [[(p[0]+n[0]*d, y, p[1]+n[1]*d) for d, y in prof] for p, n in zip(P, N)], False, lod, crease=crease)
    BP = [(-.11, .588), (-.014, .588), (-.004, .584), (0, .574), (0, .549), (-.007, .547), (-.007, .519), (0, .517), (.002, .44), (-.004, .412), (-.022, .402), (-.11, .402)]; BC = [(-.010, .5455), (-.003, .5455), (.0005, .541), (.0015, .533), (.0005, .525), (-.003, .5205), (-.010, .5205)]
    if c.lod == 2: BP = [(-.11, .588), (0, .588), (0, .402), (-.11, .402)]
    of = outline(1.742, 2.240, (5, 3, 2)[c.lod], .050, .016, .10); ob = outline(-1.682, -2.440, (6, 3, 2)[c.lod], .035, .016, .095)
    for o in (of, ob): sweep('trim', o, BP); sweep('chrome', o, BC, 1, 50)
    if c.lod == 0: c.tube('chrome', [sd(x, .533, .0105) for x in np.linspace(-.905, .965, 10)], .0062, 8, flat=1.)
    # air dam under the front bumper
    DP = [(-.10, .272), (-.030, .270), (-.012, .235), (.012, .188), (.010, .172), (-.004, .168), (-.03, .19), (-.10, .21)]; sweep('trim', outline(1.80, 2.140, (4, 3, 2)[c.lod], .055, -.030, .12, .30), DP)
    # ---- roof spoiler, rails
    zz = np.linspace(-.612, .612, (15, 7, 3)[c.lod]); c.loft('trim', [[(x+.045*z*z+.035*max(0, abs(z)-.55)/.06, y-.045*z*z-.05*max(0, abs(z)-.56), z) for x, y in ((-2.055, 1.4245), (-2.055, 1.4395), (-2.13, 1.4455), (-2.20, 1.4500), (-2.258, 1.4525), (-2.266, 1.4470), (-2.259, 1.4390), (-2.19, 1.4190), (-2.158, 1.380), (-2.145, 1.360))] for z in zz], False, 2, crease=32)
    rl = [(-.02, .012), (-.06, .036), (-.14, .046), (-1.0, .046), (-1.86, .046), (-1.94, .036), (-1.98, .012)]
    if c.lod < 2:
        c.tube('trim', path([tp(x, .615, d) for x, d in rl], 5), .0115, 10, lod=1, soft=False)
        for x in (-.72, -1.32): p = tp(x, .615); c.loft('trim', [[(x+a*w, p[1]+h, .615+b*w*.42) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h, w in ((-.006, .042), (.012, .034), (.042, .022))], lod=1)
    # ---- mirrors
    def mir(x, y, z):
        u = x-.565-.06*(z-.93); v = y-1.072; w = z-.952; b = ((az(u/.068)**4+az(v/.066)**5+az(w/.108)**5)**(1/4.6)-1)*.06; return smax(b, (.528+.16*(z-.95))-x, .010)
    c.sdf('trim', mir, (.44, .98, .82), (.67, 1.16, 1.08), .0055, True, 2, 2400)
    if c.lod < 2:
        c.extrude('refl', [(.5265+.16*(z-.95)-.0012, y, z) for z, y in smooth_pts([(.866, 1.072), (.875, 1.118), (.952, 1.124), (1.030, 1.118), (1.040, 1.072), (1.030, 1.025), (.952, 1.019), (.875, 1.025)], 4, True)], (-.001, 0, 0), bevel=.0002, lod=1)
        c.sdf('trim', lambda x, y, z: smax(smax(np.hypot((x-.590)/1.9, y-1.035-.12*(z-.80))-.021, .765-z, .01), z-.88, .01), (.52, .98, .74), (.66, 1.09, .90), .005, True, 1, 700)
    if c.lod > 1:   # solid blocks between the wheels so that no daylight shows through the coarse wheel arches
        for xw in (1.36, -1.30): c.extrude('dark', [(xw-.40, .17, -.56), (xw+.38, .17, -.56), (xw+.38, .17, .56), (xw-.40, .17, .56)], (0, .53, 0), False, 2)
        return
    # ---- headlamp internals: two rectangular reflectors with bulbs behind fluted glass
    def rbowl(p, ax, w, h, dep, bulb, n=6, lod=0):
        ax = np.array(ax, float); ax /= np.linalg.norm(ax); r = np.cross(up, ax); r /= np.linalg.norm(r); pr = [(math.cos(t), math.sin(t)) for t in np.linspace(0, -2*math.pi, 29)]; S = []
        for t in np.linspace(1, .16, n): S.append([p+r*w/2*t*np.sign(a)*abs(a)**(.28+.72*(1-t))+up*h/2*t*np.sign(b)*abs(b)**(.28+.72*(1-t))-ax*dep*(1-t*t) for a, b in pr])
        c.loft('alu', S, lod=lod, caps=False, crease=60, closed=False); return c.lathe(bulb, [(.011, -dep), (.0125, -dep*.85), (.011, -dep*.72), (.0005, -dep*.66)], p, ax, 14, True, lod, 80)
    rbowl(fr(.502, ym, -.016), (1, 0, 0), .138, .128, .055, 'drl', lod=1); rbowl(fr(.647, ym, -.016), (1, 0, .02), .138, .128, .055, 'low', lod=1); rbowl(fr(.585, .325, -.012), (1, 0, 0), .150, .068, .034, 'low')
    if near:
        for z in np.arange(.4345, .718, .0118): c.tube('lens', [fr(z, y, -.0045) for y in (.646, .710, .774)], .0046, 6, soft=False, caps=False)
        for z in np.arange(.512, .664, .0118): c.tube('lens', [fr(z, y, -.004) for y in (.291, .359)], .0042, 6, soft=False, caps=False)
        def finer(o, k=2): i = np.linspace(0, len(o[0])-1, (len(o[0])-1)*k+1); return [np.stack([np.interp(i, np.arange(len(q)), q[:, a]) for a in (0, 1)], 1) for q in o]
        o = outline(1.93, 2.151, 4, .070, -.0005, .078, .70); of_ = finer(o)
        cor = lambda y, d, za, xa: [q for q in (B.project(np.array([[p[0], y, p[1]]]))[0]+np.array([n[0], 0, n[1]])*d for p, n in zip(*of_)) if q[2] > za and q[0] > xa]
        for y in np.arange(.650, .775, .0105): c.tube('lensA', cor(y, -.0035, .738, 1.95), .0036, 4, soft=False, caps=False)
        c.tube('amber', cor(.71, -.020, .745, 1.96), .012, 8, soft=False)
        for y in (.7945, .6255): q = [B.project(np.array([[p[0], y, p[1]]]))[0]+np.array([n[0], 0, n[1]])*.001 for p, n in zip(*o)]; c.tube('chrome', q, .0042, 7, False, soft=False)
        o2 = finer(outline(-2.0, -2.350, 7, .025, 0, .055, .75)); co2 = lambda y, d: [q for q in (B.project(np.array([[p[0], y, p[1]]]))[0]+np.array([n[0], 0, n[1]])*d for p, n in zip(*o2)) if q[2] > .709 and q[0] < tx-.004]
        for a, b, m in TL:
            for y in np.arange(a+.007, b-.003, .0102): c.tube(m, co2(y, -.0032), .0036, 4, soft=False, caps=False)
    if near:
        for (a, b, m), k in zip(TL, ('tail', 'brake', 'refl', 'amber')): c.tube(k, [rr(z, (a+b)/2, -.020) for z in (.722, .745, .765)], .017, 8, lod=1, soft=False)
    # ---- number plates, badges
    c.plate((2.2445, .487, 0), 'HB 89 TRB', 1, .44, .100); p = rr(0, .690); c.plate((p[0]+.012, .690, 0), 'HB 89 TRB', -1, .46, .105)
    c.loft('chrome', [[rr(z, y, d) for y, d in ((.806, -.002), (.808, .009), (.818, .012), (.828, .009), (.830, -.002))] for z in np.linspace(-.655, .655, 15)], False, 1, crease=50); c.extrude('dark', [(rr(0, .795)[0]+.004, .7755, z) for z in (-.07, .07)]+[(rr(0, .795)[0]+.004, .800, z) for z in (.07, -.07)], (-.006, 0, 0), False)
    q = lambda z, y: (rr(z, y, .0012), rr(z+.02, y)-rr(z-.02, y)); p, r = q(-.545, .885); c.text('alu', 'HALDEN', p, r, up, .026, .003, space=.10, stretch=1.15); p, r = q(.545, .902); c.text('alu', 'BRIK', p, r, up, .026, .003, space=.06, stretch=1.15); p, r = q(.545, .860); c.text('alu', 'TURBO', p, r, up, .022, .003, style='oblique', space=.02)
    p = fr(-.300, .710, .001); c.text('alu', 'HALDEN', p, (0, 0, -1), up, .021, .004, space=.10, stretch=1.15)
    for s in (1, -1): p = sd(1.04, .640, .0004, s); c.text('alu', 'TURBO', p-[.10*0, 0, 0], (s*-1 if 0 else (1 if s > 0 else -1), 0, 0), up, .020, .003, style='oblique')
    # ---- door handles: pull flaps in black cups
    for x in (-.255, -1.115):
        p = sd(x, .782); c.sdf('trim', lambda X, Y, Z: smax(smax(az(X-x)-.082, az(Y-.782)-.021, .012), az(Z-p[2])-.0045, .006), (x-.09, .755, p[2]-.012), (x+.09, .81, p[2]+.012), .0035, lod=1, tris=900)
        c.sdf('chrome', lambda X, Y, Z: smax(smax(az(X-x-.012)-.052, az(Y-.787)-.0105, .006), az(Z-p[2]-.007)-.0055, .006), (x-.05, .77, p[2]-.004), (x+.075, .81, p[2]+.018), .003, tris=700)
    for x in (-.345,): p = sd(x, .742); c.lathe('chrome', [(.0005, .0025), (.0085, .0025), (.010, 0), (.010, -.004)], p, (0, 0, 1), 18)
    # ---- wipers, washers, aerial, rear wiper
    def on(x, z, d=.012): p, n = B.hit((x, 1.9, z), (0, -1, 0)); return p+n*d
    for z0, zt in ((-.52, -.02), (.06, .55)):
        a = tp(.835, z0, .010); c.lathe('trim', [(.0005, .014), (.011, .012), (.013, -.01)], a, (.3, 1, 0), 14, False); c.tube('trim', [a, on(.765, z0+.10), on(.735, (z0+zt)/2+.05, .014)], [.0075, .0065, .005], 7, False); c.tube('rubber', [on(.742, z0+.05, .007), on(.728, (z0+zt)/2+.05, .007), on(.700, zt, .007)], .0052, 6, False)
    for z in (-.20, .20): c.lathe('trim', [(.0005, .008), (.008, .007), (.011, -.002)], tp(1.02, z), (0, 1, 0), 12, False)
    p = tp(.98, -.775); c.lathe('trim', [(.013, -.004), (.012, .006), (.006, .012), (.0005, .013)], p, (0, 1, 0), 16, False); c.tube('chrome', [p, p+[-.17, .62, .0]], [.0024, .0013], 6, False, soft=False)
    a = rr(0, 1.015, .010); c.lathe('trim', [(.0005, .012), (.016, .010), (.019, -.012)], a, (-1, .2, 0), 18, False); c.tube('trim', [a, rr(-.06, 1.045, .018), rr(-.30, 1.075, .013)], [.009, .008, .005], 7, False); c.tube('rubber', [rr(-.12, 1.063, .007), rr(-.30, 1.082, .007), rr(-.49, 1.098, .007)], .005, 6, False)
    # ---- exhaust, mud flaps, towing eye
    for z in (-.485, -.555): c.exhaust((-2.415, .285, z), .026, .20, mat='chrome', sym=False)
    for x in (.955, -1.700): c.extrude('rubber', [(x, .115, .700), (x, .110, .848), (x, .235, .848), (x+.004, .270, .80), (x+.004, .270, .700)], (.006, 0, 0), lod=1)
META = dict(bot=.17, head=[2.08, .71, .58], tail=[-2.32, .80, .76], mirror=[.56, 1.04, .92])
if __name__ == '__main__': bake('brik', make, META)
