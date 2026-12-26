"""Aurel Kite RS: rally-bred five-door hot hatch.  python3 bake/cars/kite.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    near = c.lod == 0; only = lambda n: n if near else None   # black frames round openings only close up
    X = [-1.98, -1.62, -1.27, -.85, -.35, .25, .78, 1.28, 1.65, 2.06]
    side0 = Grid(X, [.14, .30, .48, .66, .82, .95, 1.08], [
        [.72, .78, .80, .79, .785, .785, .79, .80, .79, .70],
        [.785, .85, .865, .845, .83, .83, .845, .865, .855, .765],
        [.80, .87, .885, .86, .845, .845, .86, .885, .875, .79],
        [.80, .87, .885, .865, .852, .852, .865, .885, .87, .785],
        [.785, .855, .87, .86, .85, .85, .855, .86, .84, .755],
        [.745, .81, .83, .825, .82, .82, .82, .815, .79, .70],
        [.68, .74, .765, .765, .76, .76, .76, .75, .72, .62]], .05)
    def blister(x, y, xw, a0, a1, b):   # boxed arch: flat-topped swelling around the wheel, a0 behind it, a1 ahead of it
        u = np.abs(x-xw)/np.where(x < xw, a0, a1); v = np.maximum(y-.33, 0)/b; return ease(1.09, .92, (u**3.2+v**3.2)**(1/3.2))
    sh = curve([(-2.0, .915), (-1.2, .905), (-.4, .875), (.4, .85), (1.2, .815), (2.0, .74)]); low = curve([(-1.0, .43), (-.3, .35), (.4, .315), (1.0, .33)])
    def side(x, y):
        s = side0(x, y)+.046*blister(x, y, -1.27, .85, .50, .47)+.046*blister(x, y, 1.28, .50, .80, .455)
        s = s+ridge(y-sh(x), .014, .10, .14, .009)*ease(1.75, 1.2, x)*ease(-1.98, -1.6, x)
        return s+ridge(y-low(x), .026, .15, .05, .010)*ease(-.86, -.55, x)*ease(.86, .55, x)
    top0 = Grid([-1.98, -1.6, -1.2, -.7, -.2, .3, .8, 1.1, 1.4, 1.7, 1.9, 2.06], [0, .35, .60, .78, .92], [
        [1.02, 1.03, 1.03, 1.01, .99, .985, .985, .958, .912, .845, .785, .72],
        [1.02, 1.03, 1.03, 1.01, .99, .98, .978, .953, .908, .838, .775, .705],
        [1.015, 1.03, 1.03, 1.01, .99, .975, .965, .942, .898, .822, .75, .67],
        [1.00, 1.025, 1.025, 1.005, .985, .968, .952, .92, .872, .785, .70, .61],
        [.96, .99, .99, .975, .96, .945, .925, .885, .83, .73, .63, .53]], .045)
    hl = curve([(.8, .62), (1.3, .53), (1.9, .43)]); top = lambda x, z: top0(x, z)+ridge(z-hl(x), .012, .12, .20, .012)*ease(.80, 1.1, x)*ease(1.98, 1.75, x)
    ny = [.12, .25, .40, .55, .68, .78, .88, 1.05]; n0 = np.array([1.965, 2.025, 2.055, 2.06, 2.045, 2.01, 1.90, 1.58])
    nose = Grid(ny, [0, .35, .60, .78, .92], [n0, n0-.022, n0-.082, n0-.20, n0-.40], .03)
    ty = [.14, .28, .42, .56, .65, .74, .90, 1.02, 1.2]; t0 = np.array([-1.84, -1.915, -1.97, -1.98, -1.955, -1.925, -1.93, -1.92, -1.90])
    tail = Grid(ty, [0, .40, .65, .82, .95], [t0, t0+.012, t0+.055, t0+.145, t0+.30], .022)
    gx = [-1.95, -1.6, -1.2, -.7, -.2, .3, .7, 1.0]
    gside = Grid(gx, [.95, 1.10, 1.25, 1.40, 1.5], [[.625, .705, .755, .778, .785, .778, .745, .69], [.565, .65, .705, .73, .738, .728, .69, .625], [.495, .585, .643, .668, .676, .665, .62, .55], [.42, .515, .573, .598, .606, .595, .545, .47], [.37, .465, .523, .548, .556, .545, .495, .42]], .04)
    rx = [-2.05, -1.86, -1.73, -1.62, -1.4, -1.0, -.5, -.1, .18, .55, .88, 1.1, 1.35]; r0 = np.array([.75, 1.03, 1.215, 1.355, 1.402, 1.436, 1.45, 1.438, 1.397, 1.205, 1.00, .86, .70])
    fr = np.array([0, 0, 0, .3, .5, .6, .7, .8, 1, 1.15, 1.2, 1.2, 1.2])
    roof = Grid(rx, [0, .30, .55, .72], [r0, r0-.012-np.array([.008]*3+[0]*7+[.004]*3), r0-.042-np.array([.045, .045, .03, .008]+[0]*5+[.004, .018, .02, .02]), r0-.085-np.array([.10, .10, .07, .02]+[0]*5+[.02, .05, .05, .05])], .035)
    bottom = lambda x, z: .122+.09*np.clip((-x-1.5)/.45, 0, 1)**1.5+.03*np.clip((x-1.6)/.4, 0, 1)*.4
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(54000, 4300, 950), k=dict(side_top=lambda x: .085+.04*ease(.7, 1.6, x), nose=.075, tail=.05, bottom=.05, roof=lambda x: .10-.03*ease(-1.3, -1.6, x), join=.045))
    if c.lod:   # the kit's gentle simplifier stops early on this shape: a second, firmer pass for the far versions
        k = c.skin; n0_ = len(k.F); want = (0, 4500, 2700)[c.lod]
        v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=max(0., 1-want/n0_), agg=5); v = c.body.project(v.astype(float), 6); n = c.body.normal(v); c.skin = Sheet(v, t.astype(int), n, c.body)
        for _ in range(5):   # the bonnet is nearly flat: give its vents, and the tail band, triangles small enough to be cut from
            k = c.skin; E, eo = k._edges(); P, Q = k.V[E[:, 0]], k.V[E[:, 1]]; M = (P+Q)/2; L = np.linalg.norm(P-Q, axis=1); sel = (L > .10) & (((np.abs(M[:, 0]-1.31) < .16+L/3) & (np.abs(np.abs(M[:, 2])-.32) < .15+L/3) & (M[:, 1] > .80)) | ((M[:, 0] < -1.7) & (np.abs(M[:, 1]-.86) < .07))); i = np.where(sel)[0]
            if not len(i): break
            mid = np.zeros(len(E), int); mid[i] = k._add(M[i], k.N[E[i, 0]]+k.N[E[i, 1]]); k._split(eo, sel, mid)
        if os.environ.get('V'): print('  skin', n0_, '->', len(t))
    # ---- glass
    ws = poly([(.90, -.2), (.895, .25), (.86, .50), (.80, .635), (.20, .515), (.165, .30), (.155, -.2)], .035); c.glass(c.top(ws, .85), 'ws', frame=.022)
    dlo = poly([(.735, .992), (.45, 1.145), (.14, 1.292), (-.25, 1.345), (-.75, 1.336), (-1.15, 1.296), (-1.45, 1.225), (-1.52, 1.18), (-1.36, 1.075), (-1.15, 1.052), (-.3, 1.018), (.55, .985)], .03)
    c.region(c.side(lambda u, v: dlo(u, v)-.014, .40), 'dlo_f', 'gloss'); bp = stroke([(-.285, 1.4), (-.33, .95)], .07, False); cp = stroke([(-1.06, 1.4), (-1.13, .95)], .035, False); ap = stroke([(.47, 1.3), (.43, .95)], .022, False)
    c.sink(c.side(minus(dlo, union(bp, cp, ap)), .40), 'dlo', 'glass', .003 if c.lod == 0 else .001, .0012, 'rubber', on=['dlo_f'])
    rg = poly([(-.1, 1.335), (.47, 1.32), (.52, 1.29), (.585, 1.09), (.55, 1.06), (-.1, 1.055)], .03); c.glass(c.rear(rg, -1.55), 'rg', 'privacy', frame=.02)
    cw = curve([(-.3, .952), (0, .957), (.3, .950), (.5, .920), (.62, .878), (.70, .825), (.745, .775)]); near and c.region(c.top(lambda u, v: smax(smax(u-cw(v), .805-u, .02), v-.678, .03), .85), 'cowl', 'trim', on=['paint'])
    # ---- wheel openings, lower cladding
    c.arch(0, .372, lip=.05); c.arch(1, .372, lip=.05)
    c.region(c.side(inter(lambda u, v: v-.205, lambda u, v: np.abs(u-.005)-1.0), .5), 'sill', 'trim')
    c.region(lambda P: np.maximum(P[:, 1]-.190-.02*np.abs(P[:, 2]), 1.45-P[:, 0]), 'chin', 'trim'); dif = poly([(-.1, .43), (.52, .43), (.60, .37), (.66, .27), (1.2, .245), (1.2, 0), (-.1, 0)], .025); c.region(c.rear(dif, -1.55), 'diff', 'trim'); c.lod < 2 and c.region(lambda P: P[:, 1]-.140, 'floor', 'dark')
    # ---- face: slim slot between the lamps, deep hexagonal mouth with the intercooler in its lower half, tall corner ducts
    slot = poly([(-.1, .742), (.395, .738), (.395, .688), (-.1, .690)], .006); c.region(c.front(slot, 1.6), 'slot', 'gloss'); near and c.grille(c.front(poly([(-.1, .706), (.375, .705), (.375, .694), (-.1, .695)], .003), 1.6), 'slit', mesh_mat('hex', .012, .002), 'front', depth=.04, inset=.02, r=.002, on=['slot'])
    mouth = poly([(-.1, .468), (.455, .458), (.565, .262), (.545, .222), (-.1, .215)], .025); mf = c.front(mouth, 1.5); c.region(lambda P: mf(P)-.012, 'mouth_f', 'gloss', on=['paint', 'chin'])
    c.grille(c.front(inter(mouth, lambda u, v: .405-v), 1.5), 'mouth', mesh_mat('hex', .022, .004), 'front', depth=.10, inset=.03, r=.005, on=['mouth_f'])
    c.grille(c.front(inter(mouth, lambda u, v: v-.392), 1.5), 'cool', lambda u, v: np.abs(v-.302)-.0045, 'front', 'gloss', depth=.17, inset=.03, thick=.02, r=.006, cell=.04, on=['mouth_f'])
    kn = poly([(.265, .562), (.40, .602), (.478, .575), (.375, .530)], .010); near and c.region(lambda P: c.front(kn, 1.5)(P)-.007, 'kn_f', 'gloss', on=['paint']); c.grille(c.front(kn, 1.5), 'kn', mesh_mat('hex', .014, .0028), 'front', depth=.07, inset=.022, r=.004, on=only(['kn_f']))
    duct = poly([(.655, .575), (.80, .600), (.850, .53), (.815, .30), (.715, .262), (.668, .43)], .03); near and c.region(lambda P: c.front(duct, 1.4)(P)-.010, 'duct_f', 'gloss'); c.grille(c.front(duct, 1.4), 'duct', slats(.052, .007, .22), 'front', 'gloss', depth=.13, inset=.05, r=.005, cell=.035, on=only(['duct_f']))
    # ---- lamps
    head = poly([(.402, .742), (.60, .768), (.80, .812), (.862, .815), (.815, .745), (.62, .680), (.402, .686)], .012); c.lamp(c.front(head, 1.45), 'head', .085, (-1, -.12, 0), lens='lens', seal=.004 if c.lod < 2 else 0)
    tl = poly([(.44, .900), (.66, .912), (.90, .940), (.90, .865), (.74, .782), (.62, .800), (.44, .838)], .014); c.lamp(lambda P: np.maximum(c.rear(tl, -1.45)(P), (P[:, 0]+1.695-.95*(P[:, 1]-.87))*.72), 'tail', .055, (1, 0, 0), lens='lensR', seal=.004 if c.lod < 2 else 0)
    c.region(c.rear(poly([(-.1, .900), (.435, .900), (.435, .838), (-.1, .838)], .003), -1.7), 'tband', 'gloss')
    near and c.sink(c.rear(poly([(-.1, .795), (.262, .798), (.300, .765), (.275, .668), (-.1, .672)], .02), -1.7), 'recess', 'paint', .016, .006, 'paint')
    c.region(c.rear(poly([(.735, .60), (.80, .615), (.80, .43), (.735, .405)], .012), -1.5), 'rvent', 'gloss'); c.lod < 2 and c.region(c.rear(poly([(.745, .585), (.79, .595), (.79, .555), (.745, .545)], .006), -1.5), 'rref', 'brake', on=['rvent'])
    # ---- vents in the bonnet and behind the front wheel
    hv = poly([(1.20, .23), (1.235, .435), (1.375, .395), (1.42, .225), (1.33, .205)], .018); near and c.region(lambda P: c.top(hv, .6)(P)-.008, 'hv_f', 'gloss'); c.grille(c.top(hv, .6), 'hoodv', (lambda u, v: np.abs(np.mod(u+.25*v, .038)-.019)-.010), 'top', 'gloss', depth=.05, inset=.010, r=.003, on=only(['hv_f']))
    fv = poly([(.815, .665), (.895, .675), (.862, .48), (.835, .455), (.80, .475)], .012); c.grille(c.side(fv, .5), 'fendv', slats(.042, .012, -.5), 'side', 'gloss', depth=.05, inset=.012, r=.005)
    # ---- shut lines
    c.gap(c.side(stroke([(.742, 1.0), (.752, .84), (.745, .60), (.725, .36), (.68, .285), (.55, .262), (0, .262), (-.52, .262), (-.655, .285), (-.705, .38), (-.722, .56), (-.775, .72), (-.90, .845), (-1.07, .945), (-1.155, 1.02), (-1.17, 1.07)]), .4), on=['paint'])
    c.gap(c.side(stroke([(-.302, .262), (-.302, .60), (-.318, .86), (-.33, 1.03)]), .4), on=['paint'])
    c.gap(c.top(stroke([(.822, .655), (.86, .684), (.94, .704), (1.10, .710), (1.40, .690), (1.70, .645), (1.93, .59)]), .6), on=['paint']); c.gap(c.front(stroke([(-.1, .776), (.30, .775), (.50, .778), (.605, .772)]), 1.6), on=['paint'])
    c.gap(c.side(stroke([(1.60, .50), (1.665, .60), (1.70, .70), (1.74, .79)]), .4), on=['paint']); c.gap(c.side(stroke([(-1.60, .50), (-1.655, .62), (-1.71, .73), (-1.755, .83)]), .4), on=['paint'])
    c.gap(c.rear(stroke([(.628, 1.11), (.640, 1.06), (.650, .98), (.625, .90)]), -1.45), on=['paint']); c.gap(c.rear(stroke([(.615, .81), (.585, .70), (.52, .648), (.30, .640), (-.1, .638)]), -1.7), on=['paint'])
    c.gap(c.top(stroke([(.19, .555), (-.10, .572), (-.60, .572), (-1.10, .555), (-1.56, .515)]), 1.2), .008, .008, .002, on=['paint'], floor='rubber')
    near and c.gap(c.side(loop([(-1.49, .835), (-1.345, .835), (-1.33, .925), (-1.475, .93)], .028), .5, signed=1), .003, on=['paint'])
    if c.lod > 1: extras(c, roof, gside); return
    extras(c, roof, gside); B = c.body; up = np.array([0, 1., 0])
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-np.array([d, 0, 0])
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+np.array([d, 0, 0])
    def on_side(x, y): return B.hit((x, y, 2), (0, 0, -1))
    # ---- headlamp: kinked light guide, two square-cut modules, three fine blades further out
    c.tube('drl', [on_front(*q, .014) for q in [(.425, .701), (.52, .697), (.615, .695), (.71, .728), (.795, .765), (.822, .794)]], .0065, 8, lod=1)
    c.tube('refl', [on_front(*q, .020) for q in [(.42, .731), (.60, .755), (.79, .798)]], .0035, 6)
    for z, y in ((.480, .716), (.555, .719)): c.projector(on_front(z, y, .038), (1, 0, .05), .0165)
    for i in range(4): z = .650+.036*i; c.tube('drl' if i < 3 else 'amber', [on_front(z, .722+.32*(z-.65)+.006, .035), on_front(z+.016, .752+.26*(z-.65), .035)], .0038, 6, soft=False)
    # corner duct: three stacked light blades
    for i in range(3): y = .535-.045*i; c.tube('drl', [on_front(.735-.012*i, y-.004, .022), on_front(.808-.008*i, y+.012, .012)], .006, 8, lod=1, soft=False)
    # intercooler core, end tanks
    c.extrude('alu', [(1.950, .235, -.44), (1.950, .235, .44), (1.950, .375, .44), (1.950, .375, -.44)], (.012, 0, 0), False, 1)
    if c.lod == 0:
        for i in range(6): y = .247+.0225*i; c.extrude('silver', [(1.960, y-.004, -.43), (1.960, y-.004, .43), (1.960, y+.004, .43), (1.960, y+.004, -.43)], (.014, 0, 0), False, 0, .001)
        c.extrude('iron', [(1.962, .238, -.425), (1.962, .238, .425), (1.962, .372, .425), (1.962, .372, -.425)], (.002, 0, 0), False, 0, .0005)
    c.sdf('iron', lambda x, y, z: (np.abs((x-1.94)/.036)**6+np.abs((y-.300)/.080)**8+np.abs((z-.465)/.038)**6)**(1/6)*.03-.03, (1.88, .20, .40), (2.00, .40, .52), .008, tris=500, lod=0)
    # ---- tail lamp: two nested open wedges, brake bar, indicator
    c.tube('tail', [on_rear(*q, .012) for q in [(.465, .884), (.66, .893), (.805, .912), (.795, .868), (.725, .808), (.63, .817), (.465, .852)]], .0058, 8, lod=1)
    c.tube('brake', [on_rear(z, .869+.03*(z-.5), .028) for z in np.linspace(.49, .745, 6)], .0085, 8, lod=1)
    c.tube('amber', [on_rear(z, .842-.18*(z-.62), .034) for z in np.linspace(.64, .735, 4)], .005, 6)
    # ---- badges, plates
    ltr = 'AUREL'
    for i, ch in enumerate(ltr): z = (i-2)*.098; p = on_rear(z, .869); c.text('chrome', ch, p-np.array([.0005, 0, 0]), (0, 0, 1), up, .026, .003, font='DejaVu Sans', weight='bold', stretch=1.25)
    for ch, z in zip('KITERS', (0, .0215, .0415, .065, .106, .131)):
        z += .365; q0 = on_rear(z-.012, .757); q1 = on_rear(z+.012, .757); c.text('chrome', ch, (q0+q1)/2-np.array([.0015, 0, 0]), q1-q0, on_rear(z, .768)-on_rear(z, .746), .022, .003, font='DejaVu Sans', weight='bold', style='oblique')
    for i, ch in enumerate(ltr): z = (2-i)*.034; p = on_front(z, .7225); c.text('chrome', ch, p+np.array([.0004, 0, 0]), (0, 0, -1), up, .0165, .0025, font='DejaVu Sans', weight='bold', stretch=1.2)
    p = on_front(0, .560); c.plate((p[0]+.004, .560, 0), 'KR 25 RS', 1, .40, .10); p = on_rear(0, .733, .004 if near else -.008); c.plate((p[0], .733, 0), 'KR 25 RS', -1, .44, .10)
    # ---- wipers
    def on_ws(x, z): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*.012
    c.tube('trim', [on_ws(.925, -.42), on_ws(.86, -.25), on_ws(.80, .05), on_ws(.765, .28)], [.008, .007, .005, .003], 6, False, 0); c.tube('rubber', [on_ws(.85, -.30)-up*.004, on_ws(.79, .02)-up*.004, on_ws(.75, .32)-up*.004], .0045, 5, False, 0)
    c.tube('trim', [on_ws(.925, .20), on_ws(.87, .33), on_ws(.80, .52)], [.008, .006, .003], 6, False, 0); c.tube('rubber', [on_ws(.88, .27)-up*.004, on_ws(.83, .42)-up*.004, on_ws(.77, .555)-up*.004], .0045, 5, False, 0)
    def on_rg(z, y): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*.012
    c.tube('trim', [on_rg(0, 1.045), on_rg(.05, 1.075), on_rg(.20, 1.10), on_rg(.33, 1.112)], [.011, .009, .006, .004], 7, False, 0); c.tube('rubber', [on_rg(.08, 1.088), on_rg(.22, 1.112), on_rg(.37, 1.125)], .0045, 5, False, 0); p = on_rg(0, 1.045); c.lathe('trim', [(.0005, .010), (.014, .008), (.018, -.012)], p, (-1, .5, 0), 20, False, 0)
    # ---- front door handles, hidden rear ones
    p, n = on_side(-.17, .872); c.sdf('paint', lambda x, y, z: smax((np.sqrt(((x-p[0])/.098)**4+((y-p[1]+.03*(x-p[0]))/.0155)**4)-1)*.012, np.abs(z-p[2]-.012-.012*(1-((x-p[0])/.098)**2))-.007, .008), (-.28, .85, p[2]-.01), (-.06, .90, p[2]+.045), .004, lod=1, tris=1100)
    # ---- exhausts
    for z in (.42,): c.lathe('dark', [(.0005, -.16), (.052, -.16), (.053, -.03)], (-1.955, .315, z), (-1, 0, 0), 28, True, 1); c.lathe('chrome', [(.060, -.16), (.062, -.10), (.062, -.004), (.061, 0), (.057, .0005), (.055, -.004), (.053, -.03)], (-1.955, .315, z), (-1, 0, 0), 32, True, 1, 50); c.lathe('gunmetal', [(.0655, -.10), (.066, -.012), (.0635, -.006)], (-1.955, .315, z), (-1, 0, 0), 32, True, 1)
def extras(c, roof, gside):
    """parts that shape the outline and stay at every distance: spoiler, mirrors, sills, splitter, flaps, fin"""
    B = c.body; up = np.array([0, 1., 0]); T = curve([(-1.40, 1.402), (-1.55, 1.391), (-1.72, 1.384), (-1.92, 1.392)]); U = curve([(-1.40, 1.32), (-1.60, 1.322), (-1.74, 1.340), (-1.92, 1.358)]); cr = lambda z: .10*z*z+.25*np.abs(z)**5
    def wing(x, y, z):
        y = y+cr(z); f = smax(y-T(x)-.004, U(x)-y, .014); f = smax(f, -1.93+.10*z*z*1.6-x, .016); f = smax(f, x+1.50+.05*z*z+.75*np.maximum(np.abs(z)-.38, 0), .012); return smax(f, z-.556+.10*(-1.5-x), .03)
    c.sdf('paint', wing, (-1.95, 1.27, -.60), (-1.48, 1.42, .60), .006, False, 2, 8000)
    xt = curve([(1.375, -1.875), (1.34, -1.868), (1.29, -1.835), (1.22, -1.785), (1.14, -1.740), (1.07, -1.725)]); sec = []   # side fins: blend out of the pillar, trail behind the glass
    for y in np.linspace(1.322, 1.075, (15, 6)[min(c.lod, 1)]):
        a = -1.56; b = float(xt(np.array([y]))[0]); g = lambda x: float(gside(np.array([-1.56]), np.array([y]))[0])-.0055-.13*(a-x)-.10*max(0, -1.70-x); q = np.linspace(0, 1, (9, 5)[min(c.lod, 1)]); w = lambda t: .032-.014*t
        out = [(a+(b+.006-a)*t, g(a+(b+.006-a)*t)) for t in q]; e = out[-1]; tip = [(b+.0015, e[1]-.004), (b, e[1]-.009), (b+.0015, e[1]-.014)]; sec.append([(x, y, z) for x, z in out+tip+[(x, z-w(t)) for (x, z), t in zip(out[::-1], q[::-1])]])
    c.loft('paint', sec, True, 1, crease=50)
    c.tube('brake', [(-1.915+.16*z*z, 1.366-cr(z), z) for z in np.linspace(-.17, .17, 7)], .006, 6, False, 1)
    def mir(x, y, z):
        u = x-.515-.10*(z-.93); v = y-1.085-.06*(z-.93); w = z-.945; b = ((np.abs(u/.085)**2.6+np.abs(v/(.066-.02*np.clip(w/.13, -1, 1)))**2.8+np.abs(w/.120)**3)**(1/2.8)-1)*.06; return smax(b, .468+.18*(z-.94)-x, .012)
    cutm = lambda x, y, z: y-1.060-.06*(z-.93)
    c.sdf(lambda V, N: [('gloss', N[:, 0] < -.75), ('paint', V[:, 0] > -9)], lambda x, y, z: smax(mir(x, y, z), .0015-cutm(x, y, z), .004), (.40, 1.0, .80), (.63, 1.17, 1.09), .005, True, 2, 3000)
    c.sdf('gloss', lambda x, y, z: smax(mir(x, y, z), .0015+cutm(x, y, z), .004), (.40, 1.0, .80), (.63, 1.17, 1.09), .005, True, 2, 1400)
    c.loft('refl', [[(.4645+.18*(z-.94), 1.085+.06*(z-.93)+.046*k*max(0, 1-(abs(z-.943)/.106)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.838, 1.048, 13)], caps=False, closed=False)
    c.sdf('gloss', lambda x, y, z: smax(smax(np.hypot((x-.535-.25*(z-.80))/2.6, y-1.030-.16*(z-.80))-.014, .735-z, .01), z-.90, .01), (.44, .98, .72), (.65, 1.08, .92), .005, True, 1, 900)
    c.tube('amber', [(.592-1.4*(z-.94)**2-.02*abs(z-.94), 1.066+.06*(z-.93), z) for z in np.linspace(.90, 1.045, 6)], .004, 5)
    # sill blade, splitter, diffuser fins, mud flaps, fin aerial
    c.extrude('trim', [(-.84, .120, .84), (.86, .120, .84), (.90, .120, .895), (.78, .120, .908), (-.70, .120, .908), (-.84, .120, .895)], (0, .014, 0), lod=1, bevel=.003)
    o = smooth_pts([(1.63, .875), (1.80, .835), (1.935, .70), (2.025, .42), (2.065, 0)], 8); c.extrude('trim', [(x, .122, z) for x, z in o]+[(x, .122, -z) for x, z in o[::-1][1:]], (0, .016, 0), False, 2 if c.lod == 2 else 1, .003)
    for z in (.10, .27): c.extrude('gloss', [(-1.70, .20, z-.004), (-1.93, .185, z-.004), (-1.985, .21, z-.004), (-1.985, .30, z-.004), (-1.94, .37, z-.004), (-1.80, .37, z-.004)], (0, 0, .008), lod=1)
    for x in (.872, -1.678): c.extrude('rubber', [(x, .075, .705), (x, .070, .878), (x, .155, .872), (x+.004, .185, .82), (x+.004, .185, .705)], (.006, 0, 0), lod=1)
    c.sdf('gloss', lambda x, y, z: smax((np.abs(z)-.030*np.clip((1.505-y)/.075, 0, 1)**.7*np.clip(1-((x+1.27)/.11)**2, 0, 1)**.5-.0025), y-1.495+3.2*np.maximum(x+1.32, 0)**1.6+30*np.maximum(-1.335-x, 0)**2, .008), (-1.40, 1.40, -.045), (-1.13, 1.51, .045), .005, False, 1, 700)
META = dict(bot=.15, head=[1.86, .71, .64], tail=[-1.88, .87, .66], mirror=[.50, 1.07, .90])
if __name__ == '__main__': bake('kite', make, META)
