"""Ishida Kaze R: all-wheel-drive twin-turbo heavyweight coupe of 2014.  python3 bake/cars/kaze.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    L0 = c.lod == 0; near = c.lod < 2; az = np.abs
    X = [-2.30, -1.90, -1.36, -.85, -.25, .35, .90, 1.40, 1.85, 2.32]
    side0 = Grid(X, [.12, .30, .50, .70, .86, 1.00, 1.10], [
        [.74, .85, .885, .865, .865, .865, .87, .875, .85, .76],
        [.81, .905, .930, .900, .885, .885, .900, .920, .895, .83],
        [.83, .925, .945, .895, .868, .868, .890, .930, .905, .85],
        [.835, .930, .950, .905, .878, .874, .892, .925, .895, .84],
        [.825, .918, .938, .905, .885, .880, .885, .905, .870, .80],
        [.79, .875, .895, .865, .845, .84, .84, .85, .81, .73],
        [.73, .81, .83, .80, .78, .775, .775, .78, .74, .66]], .045)
    def blister(x, y, xw, a0, a1, b, n=4.6):   # squared-off arch: flat-topped swelling round the wheel, a0 behind it, a1 ahead of it
        u = az(x-xw)/np.where(x < xw, a0, a1); v = np.maximum(y-.34, 0)/b; return ease(1.085, .885, (u**n+v**n)**(1/n))
    sh = curve([(-2.4, .955), (-1.36, .945), (-.5, .905), (.4, .872), (1.4, .835), (2.3, .765)]); low = curve([(-1.0, .44), (-.5, .375), (.2, .32), (.95, .30)])
    def side(x, y):
        s = side0(x, y)+.034*blister(x, y, -1.36, .92, .60, .56)+.030*blister(x, y, 1.40, .50, .90, .47)
        s = s+ridge(y-sh(x), .017, .09, .15, .007)*ease(2.28, 1.7, x)
        return s+ridge(y-low(x), .028, .16, .05, .008)*ease(-.98, -.62, x)*ease(1.02, .70, x)
    top0 = Grid([-2.30, -2.0, -1.62, -1.36, -.8, 0, .84, 1.10, 1.40, 1.75, 2.05, 2.32], [0, .30, .55, .75, .90, 1.0], [
        [1.050, 1.032, 1.030, 1.03, 1.0, .98, .978, .962, .932, .886, .834, .768],
        [1.048, 1.030, 1.030, 1.03, 1.0, .98, .972, .956, .927, .880, .827, .762],
        [1.042, 1.024, 1.025, 1.03, 1.0, .97, .955, .941, .916, .866, .810, .745],
        [1.028, 1.016, 1.022, 1.03, .985, .955, .945, .944, .930, .876, .806, .728],
        [1.005, .998, 1.010, 1.012, .955, .92, .915, .926, .916, .858, .782, .700],
        [.965, .960, .975, .975, .92, .89, .885, .898, .888, .825, .745, .665]], .04)
    hl = curve([(.7, .565), (1.3, .485), (2.3, .33)])
    def top(x, z):
        t = top0(x, z)+ridge(z-hl(x), .013, .06, .20, .008)*ease(.78, 1.0, x)*ease(2.30, 2.0, x)
        return t+(1-ease(.10, .20, z+.10*ease(1.2, 2.2, x)))*.014*ease(.85, 1.1, x)*ease(2.25, 1.9, x)
    ny = [.10, .22, .36, .50, .62, .72, .79, .95]; n0 = np.array([2.215, 2.285, 2.312, 2.318, 2.312, 2.302, 2.270, 2.03])
    nose = Grid(ny, [0, .35, .62, .80, .92, 1.02], [n0, n0-.012, n0-.058, n0-.140, n0-.275, n0-.50], .022)
    ty = [.12, .28, .44, .58, .70, .79, .94, 1.03, 1.14]; t0 = np.array([-2.03, -2.165, -2.262, -2.285, -2.270, -2.232, -2.236, -2.312, -2.318])
    tail = Grid(ty, [0, .40, .68, .84, .94, 1.02], [t0, t0+.010, t0+.050, t0+.118, t0+.215, t0+.36], .018)
    gside = Grid([-2.1, -1.7, -1.3, -.9, -.45, 0, .42, .84, 1.1], [.85, .97, 1.10, 1.22, 1.33], [
        [.54, .70, .80, .845, .86, .86, .85, .81, .75], [.48, .64, .755, .81, .832, .832, .82, .775, .71], [.40, .555, .675, .738, .765, .765, .748, .695, .62],
        [.31, .465, .59, .662, .695, .695, .672, .605, .52], [.22, .375, .505, .585, .622, .622, .595, .52, .42]], .035)
    rx = [-2.30, -1.95, -1.62, -1.28, -.94, -.55, -.20, .12, .36, .60, .84, 1.05, 1.40]
    r0 = np.array([.64, .83, 1.035, 1.190, 1.310, 1.354, 1.360, 1.328, 1.238, 1.110, .978, .840, .59])
    roof = Grid(rx, [0, .30, .55, .72], [r0-.010*bump(np.array(rx), -.35, .45), r0-.004-np.array([0]*8+[.002, .005, .010, .01, .01]), r0-.034-np.array([0]*7+[.004, .012, .022, .032, .035, .035]), r0-.078-np.array([0]*7+[.012, .03, .05, .065, .07, .07])], .035)
    bottom = lambda x, z: .130+.13*np.clip((-x-1.68)/.55, 0, 1)**1.4+.02*np.clip((x-1.85)/.4, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .075+.03*ease(1.0, 2.0, x), nose=.055, tail=.040, bottom=.05, roof=.085, join=.045), tris=(66000, 5600, 1700))
    if c.lod: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=(0, .47, .12)[c.lod], agg=4); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    # ---- glass
    fr = .022 if near else 0
    ws = poly([(.905, -.2), (.895, .30), (.862, .53), (.80, .690), (.145, .560), (.105, .36), (.095, -.2)], .03)
    if near: c.region(c.top(lambda u, v: np.maximum.reduce([.810-u, ws(u, v)-.080, v-.715]), .85), 'cowl', 'trim')
    c.glass(c.top(ws, .85), 'ws', frame=fr)
    dlo = poly([(.655, .982), (.36, 1.140), (.10, 1.248), (-.22, 1.282), (-.62, 1.270), (-.92, 1.205), (-1.165, 1.105), (-.965, .990), (-.50, .980), (.1, .972)], .020); bp = stroke([(-.525, 1.4), (-.605, .9)], .060, False)
    c.region(c.side(lambda u, v: dlo(u, v)-.014, .40), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, bp), .40), 'dlo', 'glass', .003 if L0 else .001, .0012, 'rubber', on=['dlo_f'])
    rg = poly([(-.970, -.2), (-.965, .44), (-1.03, .530), (-1.55, .555), (-1.625, .49), (-1.64, -.2)], .04); c.glass(c.top(rg, .95), 'rg', 'privacy', frame=fr)
    # ---- wheel openings
    c.arch(0, .398, lip=.055); c.arch(1, .398, lip=.055)
    grille = c.grille if near else lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on)
    # ---- face: one tall six-sided mouth, black brow linking it with the lamps, bladed ducts at the corners
    mouth = poly([(-.1, .672), (.285, .672), (.500, .395), (.455, .230), (.385, .185), (-.1, .185)], .022)
    brow = poly([(-.1, .712), (.52, .720), (.99, .790), (.99, .745), (.80, .680), (.60, .628), (.47, .610), (.40, .640), (-.1, .640)], .010); mf = c.front(mouth, 1.7); bf = c.front(brow, 1.5); bcut = lambda P: 1.945+(P[:, 1]-.72)*.9-P[:, 0]
    if near: c.region(lambda P: mf(P)-.016, 'mouth_f', 'gloss')
    grille(mf, 'mouth', mesh_mat('hex', .026, .0042), 'front', depth=.17, inset=.055, r=.007)
    duct = poly([(.520, .540), (.690, .568), (.838, .590), (.860, .520), (.815, .270), (.715, .215), (.585, .215), (.592, .375)], .020); df = c.front(duct, 1.5)
    if near: c.region(lambda P: df(P)-.010, 'duct_f', 'gloss')
    grille(df, 'duct', slats(.092, .011, .22) if L0 else mesh_mat('bar', .092, .011), 'front', 'gloss', depth=.14, inset=.030, thick=.022, r=.006, cell=.03)
    # ---- bonnet outlets and the tall outlet behind each front wheel
    hv = poly([(1.275, .175), (1.335, .405), (1.470, .392), (1.610, .325), (1.545, .185)], .016)
    if near: c.region(lambda P: c.top(hv, .6)(P)-.008, 'hv_f', 'gloss'); c.grille(c.top(hv, .6), 'hoodv', slats(.052, .016, 1.36), 'top', 'gloss', depth=.06, inset=.010, thick=.008, r=.004)
    fv = poly([(.850, .805), (1.070, .812), (.985, .625), (.948, .430), (.885, .405), (.868, .60)], .014)
    if near: c.region(lambda P: c.side(fv, .6)(P)-.009, 'fv_f', 'gloss'); c.grille(c.side(fv, .6), 'fendv', slats(.105, .016, -.55), 'side', 'paint', depth=.10, inset=.012, thick=.02, r=.005)
    else: c.region(c.side(fv, .6), 'fendv', 'dark')
    # ---- lamps
    lampu = c.lamp if near else lambda F, n, *a, lens, on=None, **k: c.region(F, n, 'gloss' if n == 'head' else 'brake', on)
    head = poly([(.495, .702), (.62, .722), (.99, .782), (.99, .742), (.845, .688), (.800, .628), (.735, .612), (.700, .652), (.600, .640), (.480, .640)], .008); lampu(lambda P: np.maximum(c.front(head, 1.5)(P), bcut(P)), 'head', .075, (-1, 0, -.12), lens='lens')
    tp = poly([(-.1, .935), (1.05, .935), (1.05, .790), (-.1, .790)], .012); tcut = lambda P: P[:, 0]+1.985+(P[:, 1]-.86)*.55
    c.region(lambda P: np.maximum(c.rear(tp, -1.7)(P), tcut(P)), 'tpanel', 'gloss')
    tl = poly([(.265, .920), (1.05, .920), (1.05, .804), (.42, .804)], .010); lampu(lambda P: np.maximum(c.rear(tl, -1.7)(P), tcut(P)+.012), 'tail', .045, (1, 0, -.1), lens='lensR', on=['tpanel'])
    # ---- lower cladding
    c.region(c.side(inter(lambda u, v: v-(.195+.015*ease(-.9, .9, u)), lambda u, v: np.maximum(u-1.80, -1.75-u) if near else np.maximum(u-.96, -.92-u)), .5), 'sill', 'carbon' if near else 'trim', ['paint'])
    dif = poly([(-.1, .520), (.34, .520), (.40, .470), (.70, .455), (.80, .400), (.855, .26), (1.1, .235), (1.1, 0), (-.1, 0)], .018); c.region(c.rear(dif, -1.80), 'diff', 'trim', ['paint', 'sill'])
    if near:
        c.region(lambda P: np.maximum(P[:, 1]-.160, 1.75-P[:, 0]), 'chin', 'carbon', ['paint', 'sill']); c.region(lambda P: P[:, 1]-.142, 'floor', 'dark', ['paint', 'sill', 'diff', 'chin'])
        rv = poly([(.800, .660), (.885, .700), (.900, .470), (.850, .430)], .014); c.region(lambda P: c.rear(rv, -1.6)(P)-.007, 'rv_f', 'gloss'); c.grille(c.rear(rv, -1.6), 'rvent', slats(.060, .010, .3), 'rear', 'gloss', depth=.06, inset=.014, r=.004)
    if L0: c.sink(c.rear(rrect(0, .645, .56, .150, .02), -1.8), 'platew', 'trim', .016, .004, 'paint'); c.sink(c.rear(rrect(.605, .492, .20, .022, .006), -1.8), 'rrefl', 'reflR', .003, .0015, 'gloss')
    # ---- shut lines
    def gap(F, k=None, **q):
        if L0 and k: c.region(lambda P: F(P)-.010, 'fine'+k, 'paint', ['paint'])
        c.gap(F, on=['paint']+(['fine'+k] if k else []), **q)
    gap(c.side(stroke([(.720, .965), (.752, .90), (.772, .80), (.775, .55), (.750, .34), (.67, .268), (.52, .256), (-.42, .256), (-.575, .285), (-.660, .42), (-.700, .62), (-.715, .84), (-.700, .99)]), .4))
    gap(c.top(stroke([(.870, .715), (.96, .765), (1.10, .775), (1.45, .752), (1.80, .692), (2.03, .650), (2.16, .620), (2.235, .598)]), .6))
    gap(c.front(stroke([(-.1, .737), (.30, .736), (.52, .738), (.62, .742)]), 1.7), 'a')
    gap(c.side(stroke([(1.755, .53), (1.82, .60), (1.90, .68), (1.965, .725)]), .4)); gap(c.side(stroke([(-1.715, .53), (-1.80, .64), (-1.90, .74), (-2.0, .815)]), .4))
    gap(c.top(stroke([(-1.665, -.1), (-1.665, .50), (-1.70, .655), (-1.84, .735), (-2.00, .745), (-2.40, .745)]), .95)); gap(c.rear(stroke([(.745, .930), (.745, 1.10)]), -2.0), 'c')
    gap(c.rear(stroke([(-.1, .740), (.40, .740), (.56, .745), (.65, .765), (.71, .790)]), -1.8), 'd')
    if L0: gap(c.side(loop([(-1.545, .905), (-1.385, .915), (-1.375, .815), (-1.52, .805)], .018), .5, signed=1), width=.003)
    B = c.body; h = c.h; up = np.array([0, 1., 0])
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-np.array([d, 0, 0])
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+np.array([d, 0, 0])
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p-n*d
    inn = lambda d: d if near else -.004
    # ---- rear lamp signature, "gust": three slanted streaks per side, each starting further out, all swept up into the corner
    for i, (z0, y0) in enumerate(((.345, .898), (.460, .865), (.575, .832))):
        q = [(z, y0-.004+(.010 if z > .84 else 0)*(z-.84)/.1) for z in np.linspace(z0+.03, .888, (9, 5, 3)[c.lod])]; c.tube('tail', [on_rear(z0-.018, y0-.017, inn(.012))]+[on_rear(z, y, inn(.012)) for z, y in q], [.0045]+[.0062]*8, 8, lod=2, soft=False, caps=near)
        if near: c.tube('brake', [on_rear(z, y0-.018, .024) for z in np.linspace(z0+.055, .80, (6, 3, 2)[c.lod])], .0065, 6, lod=1, soft=False)
    if near:
        c.tube('amber', [on_rear(z, .818, .022) for z in np.linspace(.68, .87, 5)], .005, 6)
    # ---- wing: flat blade with cut ends on two raked stands
    N = (15, 7, 5)[c.lod]
    def foil(x, y, ch, t, a, n=(14, 7, 5)[c.lod]):
        u = np.linspace(0, 1, n)**1.5; q = 1.6*t*(1.48*np.sqrt(u)-.63*u-1.76*u*u+1.42*u**3-.51*u**4); P = np.r_[np.c_[ch*(.5-u), .5*q], np.c_[ch*(.5-u), -.9*q][::-1][1:-1]]
        return [(x+p*math.cos(a)-w*math.sin(a), y+w*math.cos(a)+p*math.sin(a)) for p, w in P]
    c.loft('paint', [[(a, b, z) for a, b in foil(-2.155+.05*(abs(z)/.80)**2.5, 1.240-.018*(z/.8)**2, .250, .034, -.13)] for z in np.linspace(-.80, .80, N)], False, 2, crease=60)
    ep = [(-1.995, 1.240), (-2.000, 1.218), (-2.060, 1.168), (-2.190, 1.160), (-2.235, 1.193), (-2.250, 1.270), (-2.12, 1.262)]
    c.extrude('gloss', [(x, y, .797) for x, y in ep], (0, 0, .010), lod=2, bevel=.002)
    c.extrude('gloss', [(-1.900, 1.000, .560), (-2.040, 1.216, .560), (-2.170, 1.216, .560), (-2.142, 1.175, .560), (-2.110, 1.000, .560)], (0, 0, .016), lod=2, bevel=.003)
    c.tube('brake', [(-2.262, 1.052 if near else 1.055, z) for z in np.linspace(-.13, .13, 3)], .004, 6, False, 1)
    # ---- mirrors
    def mir(x, y, z):
        u = x-.555-.12*(z-.96); v = y-1.075-.10*(z-.96); w = z-.965; b = ((az(u/.088)**3+az(v/(.060-.014*np.clip(w/.12, -1, 1)))**3.6+az(w/.115)**3.6)**(1/3.4)-1)*.06; return smax(b, .515+.20*(z-.96)-x, .010)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('gloss', V[:, 1] < 1.046+.10*(V[:, 2]-.96)), ('paint', V[:, 0] > -9)], mir, (.44, .98, .82), (.68, 1.17, 1.11), .005, True, 2, 3200)
    c.sdf('gloss', lambda x, y, z: smax(smax(smax(az(x-.590-.10*(z-.84))-.040, az(y-1.020-.30*(z-.84))-.012, .012), .72-z, .01), z-.95, .01), (.46, .94, .70), (.72, 1.10, .97), .005, True, 1, 700)
    if c.lod == 2:
        for z in (.52, .66): c.lathe('silver', [(.058, -.06), (.058, 0), (.05, 0)], (-2.295+.10*(z-.5), .335, z), (-1, 0, 0), 18, lod=2)
        c.tube('drl', [on_front(z, y, -.003) for z, y in ((.51, .694), (.66, .712), (.90, .752))], .006, 6, lod=2, soft=False, caps=False); p = on_rear(0, .645, -.004)[0]; c.extrude('plate', [(p, .593, -.22), (p, .593, .22), (p, .697, .22), (p, .697, -.22)], (-.004, 0, 0), False, 2, .0005); return
    c.loft('refl', [[(.511+.20*(z-.96), 1.075+.10*(z-.96)+.045*k*max(0, 1-(abs(z-.965)/.107)**6)**.5, z) for k in (-1, 1)] for z in np.linspace(.862, 1.068, 13)], caps=False, closed=False)
    # ---- head lamps: running light along the brow that folds down into a fang, stacked square projectors
    c.tube('drl', [on_front(z, y, .012) for z, y in ((.507, .692), (.62, .708), (.76, .731), (.862, .748))], .0062, 8, lod=1); c.tube('drl', [on_front(z, y, .012) for z, y in ((.825, .728), (.812, .690), (.778, .646), (.745, .628))], .0060, 8, lod=1)
    for z, y in ((.565, .674), (.645, .684)): c.projector(on_front(z, y, .034), (1, 0, .06), .0195, lod=1)
    c.projector(on_front(.735, .694, .036), (1, 0, .10), .0165)
    c.tube('amber', [on_front(z, y, .020) for z, y in ((.838, .702), (.862, .716), (.880, .729))], .0055, 6); c.tube('refl', [on_front(z, y, .022) for z, y in ((.50, .652), (.60, .653), (.69, .663))], .004, 6)
    # mouth: horizontal spear with the badge
    x = on_front(0, .565, .012)[0]; c.loft('gloss', [[(x-.45*max(0, abs(z)-.1)**2, .565+a, z) for a in (0,)]+[(x-.45*max(0, abs(z)-.1)**2-.03, .565+a, z) for a in (.018, -.018)] for z in np.linspace(-.425, .425, 9)], False, 1)
    c.lathe('chrome', [(.0005, .007), (.024, .006), (.029, .003), (.030, -.004)], (x+.001, .567, 0), (1, 0, 0), 32, False, 0, 40, (1.45, 1)); c.extrude('gloss', [(x+.0085, .567+y, z) for z, y in ((-.027, .012), (.027, .012), (.027, .005), (.005, .005), (.005, -.015), (-.005, -.015), (-.005, .005), (-.027, .005))], (.0015, 0, 0), False, 0, .0004)
    c.extrude('alu', [(2.09, .20, -.39), (2.09, .20, .39), (2.09, .52, .40), (2.09, .52, -.40)], (.01, 0, 0), False, 1)
    for i in range(12): y = .212+.0265*i; L0 and c.extrude('iron', [(2.10, y-.006, -.385), (2.10, y-.006, .385), (2.10, y+.006, .385), (2.10, y+.006, -.385)], (.008, 0, 0), False, 0, .001)
    # ---- splitter, skirts, diffuser, exhausts
    o = smooth_pts([(1.80, .952), (1.98, .910), (2.12, .815), (2.255, .60), (2.325, .30), (2.335, 0)], 8); c.extrude('carbon', [(x, .108, z) for x, z in o]+[(x, .108, -z) for x, z in o[::-1][1:]], (0, .016, 0), False, 1, .003)
    c.extrude('carbon', [(-.92, .124, .86), (.96, .124, .86), (.985, .124, .925), (.80, .124, .945), (-.72, .124, .955), (-.94, .124, .975)], (0, .015, 0), lod=1); c.extrude('carbon', [(-.935, .124, .925), (-.70, .124, .925), (-.905, .235, .925), (-.945, .235, .925)], (0, 0, .010), lod=1)
    c.extrude('dark', [(-1.75, .124, -.47), (1.90, .124, -.47), (1.90, .124, .47), (-1.75, .124, .47)], (0, .034, 0), False, 1)
    for z in (.09, .235, .375): c.extrude('carbon', [(-1.90, .215, z), (-2.18, .180, z), (-2.285, .195, z), (-2.325, .285, z), (-2.31, .405, z), (-2.18, .40, z)], (0, 0, .009), lod=1)
    for z in (.520, .665): c.exhaust((-2.300+.10*(z-.5), .335, z), .058, .17, mat='silver'); c.lathe('gunmetal', [(.0605, -.12), (.061, -.022), (.0585, -.016)], (-2.300+.10*(z-.5), .335, z), (-1, 0, 0), 28)
    # ---- names, plates, sensors
    p, n = B.hit((-3, .862, 0), (1, 0, 0)); c.text('chrome', 'ISHIDA', p+n*.001, (0, 0, 1), up, .028, .003, space=.55, stretch=1.2)
    q0 = on_rear(.52, .985); q1 = on_rear(.62, .985); c.text('chrome', 'KAZE R', (q0+q1)/2-np.array([.0015, 0, 0]), q1-q0, on_rear(.57, .997)-on_rear(.57, .973), .021, .0025, space=.10, style='oblique')
    p = on_rear(0, .645, .012 if L0 else -.004); c.plate((p[0], .645, 0), 'KZ 14 RR', -1)
    for p, n in (B.hit((-3, .615, .45), (1, 0, 0)), B.hit((-3, .600, .70), (1, 0, 0))): c.lathe('trim', [(.0005, .0012), (.0085, .0010), (.0095, 0), (.0095, -.004)], p, n, 18); c.lathe('dark', [(.0095, .0003), (.0112, .0003)], p, n, 18)
    # ---- handles, wipers, fin
    p, n = B.hit((-.545, .865, 2), (0, 0, -1)); c.sdf('paint', lambda x, y, z: smax((((az(x-p[0])/.092)**5+(az(y-p[1]+.03*(x-p[0]))/.0135)**4)**.25-1)*.011, az(z-p[2]-.010+.10*(y-p[1]))-.005, .008), (p[0]-.11, p[1]-.03, p[2]-.02), (p[0]+.11, p[1]+.03, p[2]+.03), .0035, tris=1000, lod=1); c.sdf('dark', lambda x, y, z: (np.sqrt(((x-p[0]-.02)/.058)**4+((y-p[1]+.004)/.020)**4)-1)*.012+np.maximum(0, az(z-p[2])-.002), (p[0]-.08, p[1]-.04, p[2]-.012), (p[0]+.10, p[1]+.04, p[2]+.012), .004, tris=400)
    def on_ws(x, z): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*.012
    for a, b, m, e in (((.920, -.44), (.870, -.26), (.825, .02), (.80, .20)), ((.920, .12), (.870, .28), (.810, .47), (.762, .60))):
        c.tube('trim', [on_ws(*a), on_ws(*b), on_ws(*m)], [.009, .007, .005], 6, False); c.tube('rubber', [on_ws(b[0]-.005, b[1]-.06)-up*.006, on_ws(m[0]-.002, m[1]-.02)-up*.006, on_ws(*e)-up*.006], .0045, 5, False)
    p = on_top(-.80, 0); c.sdf('gloss', lambda x, y, z: smax(az(z)-(.004+.30*np.maximum(p[1]+.055-y, 0)**1.3), smax(y-p[1]-.048+.62*np.maximum(x+.875, 0), smax(p[1]-.03-y, -.895+.15*(y-p[1])-x, .004), .006), .006), (-.93, p[1]-.03, -.035), (-.70, p[1]+.06, .035), .004, False, 1, 700)
if __name__ == '__main__': bake('kaze', make, dict(bot=.13, head=[2.17, .69, .66], tail=[-2.18, .86, .66], mirror=[.56, 1.08, .965]))
