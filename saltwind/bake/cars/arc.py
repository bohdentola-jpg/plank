"""Ohmen Arc E: low electric fastback coupe.  python3 bake/cars/arc.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def make(c):
    near = c.lod == 0; az = np.abs; up = np.array([0, 1., 0])
    X = [-2.46, -2.05, -1.46, -.80, -.15, .50, 1.0, 1.52, 2.0, 2.38]
    side0 = Grid(X, [.12, .30, .50, .70, .85, .98], [
        [.75, .865, .915, .880, .875, .875, .892, .912, .87, .76],
        [.84, .955, .995, .930, .905, .905, .930, .970, .935, .85],
        [.875, .985, 1.018, .952, .912, .908, .936, .988, .955, .875],
        [.880, .985, 1.014, .955, .912, .905, .928, .978, .940, .855],
        [.850, .945, .974, .928, .890, .884, .902, .940, .890, .785],
        [.775, .850, .878, .850, .820, .812, .815, .830, .770, .670]], .06)
    low = curve([(-1.1, .47), (-.5, .37), (.3, .30), (1.1, .275)])
    side = lambda x, y: side0(x, y)+ridge(y-low(x), .024, .20, .05, .016)*ease(-1.40, -.95, x)*ease(1.42, 1.05, x)
    top0 = Grid([-2.46, -2.3, -2.08, -1.46, -.8, 0, 1.12, 1.52, 1.90, 2.15, 2.38], [0, .30, .55, .75, .90, 1.0], [
        [.994, .988, 1.002, 1.0, .97, .95, .925, .874, .802, .738, .664],
        [.992, .986, 1.0, 1.0, .97, .95, .921, .870, .799, .734, .660],
        [.985, .979, .994, 1.0, .97, .945, .912, .872, .800, .732, .650],
        [.970, .965, .980, .992, .96, .935, .902, .888, .806, .725, .632],
        [.945, .940, .955, .964, .93, .905, .874, .858, .770, .682, .580],
        [.918, .912, .925, .934, .90, .875, .842, .822, .732, .640, .535]], .055)
    top = lambda x, z: top0(x, z)+.016*ease(-2.30, -2.44, x)
    ny = [.10, .20, .32, .46, .58, .68, .80, .95]; n0 = np.array([2.255, 2.335, 2.370, 2.382, 2.372, 2.325, 2.19, 1.92])
    nose0 = Grid(ny, [0, .35, .62, .82, .95, 1.05], [n0, n0-.018, n0-.080, n0-.205, n0-.365, n0-.56], .035); lz = curve([(0, .628), (.44, .626), (.62, .596), (.95, .600), (1.1, .61)]); nose = lambda y, z: nose0(y, z)+ridge(y-lz(z), .014, .045, .13, .006)
    t0 = np.array([-2.12, -2.275, -2.375, -2.408, -2.415, -2.422, -2.436, -2.454, -2.460])
    tail = Grid([.12, .28, .42, .54, .66, .78, .90, 1.0, 1.1], [0, .40, .70, .88, 1.02], [t0, t0+.012, t0+.066, t0+.170, t0+.35], .024)
    gside = Grid([-2.3, -1.9, -1.4, -.9, -.3, .2, .6, 1.0, 1.35], [.70, .84, .96, 1.08, 1.20, 1.33], [
        [.50, .655, .765, .818, .832, .830, .812, .76, .67], [.50, .655, .770, .825, .840, .838, .820, .77, .68], [.43, .590, .712, .772, .790, .788, .768, .715, .62], [.345, .510, .635, .700, .722, .720, .696, .640, .54], [.25, .415, .542, .612, .640, .638, .608, .545, .44], [.15, .315, .442, .518, .552, .550, .518, .450, .35]], .05)
    r0 = np.array([.20, .80, 1.004, 1.112, 1.205, 1.264, 1.314, 1.326, 1.290, 1.176, 1.042, .928, .79, .62]); rx = [-2.46, -2.22, -2.08, -1.7, -1.3, -.96, -.5, -.1, .28, .60, .90, 1.12, 1.35, 1.6]
    d1 = np.array([.009]*7+[.009, .011, .014, .018, .020, .022, .025]); d2 = np.array([.038]*7+[.040, .050, .064, .076, .086, .092, .10]); d3 = np.array([.085]*7+[.088, .108, .140, .165, .18, .19, .20])
    roof = Grid(rx, [0, .30, .55, .75], [r0, r0-d1, r0-d2, r0-d3], .05)
    bottom = lambda x, z: .125+.13*np.clip((-x-1.72)/.65, 0, 1)**1.4+.02*np.clip((x-1.9)/.5, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(62000, 6000, 1250), k=dict(side_top=lambda x: .11+.03*ease(1.2, 2.1, x), nose=.085, tail=.035, bottom=.05, roof=.12, join=.06))
    if c.lod == 2: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=max(0., 1-2600/len(k.F)), agg=4); v = c.body.project(v.astype(float), 6); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    B = c.body; lod1 = c.lod < 2
    # ---- one sheet of glass from the scuttle to the tail, side glass under a slim painted arch
    edge = curve([(-2.05, .470), (-1.6, .505), (-1.0, .520), (-.3, .530), (.30, .545), (.75, .620), (1.10, .690)])
    can = lambda u, v: smax(smax(v-edge(u), u-(1.150-.28*v*v), .05), -2.030+.10*v*v-u, .05)
    c.region(c.top(can, .92), 'can', 'gloss')
    cut = lambda a, b: (lambda u, v: np.maximum.reduce([can(u, v)+.020, u-a+.12*v*v, b-.10*v*v-u]))
    on = ['can']; g = dict(depth=.003 if near else .001, r=.0012, wall='rubber', on=on)
    c.sink(c.top(cut(2., .300), .92), 'ws', 'glass', **g); c.sink(c.top(cut(.262, -.935), .92), 'sky', 'privacy', **g); c.sink(c.top(cut(-.968, -3.), .92), 'rg', 'privacy', **g)
    dlo = poly([(.770, .952), (.47, 1.106), (.20, 1.206), (-.15, 1.250), (-.60, 1.228), (-1.05, 1.148), (-1.44, 1.040), (-1.600, .985), (-1.45, .970), (-.80, .960), (0, .950)], .022)
    bars = union(stroke([(-.415, 1.4), (-.470, .90)], .040, False), lambda u, v: .600+.10*(v-1.0)-u)
    c.region(c.side(lambda u, v: dlo(u, v)-.013, .36), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, bars), .36), 'dlo', 'glass', .003 if near else .001, .0012, 'rubber', on=['dlo_f'])
    # ---- wheel openings, dark lower edge
    c.arch(0, .403, lip=.055); c.arch(1, .408, lip=.055)
    c.region(c.side(inter(lambda u, v: v-(.205+.045*ease(-.2, -1.0, u)), lambda u, v: np.maximum(u-1.9, -2.2-u)), .5), 'sill', 'gloss', ['paint'])
    df = poly([(-.1, .470), (.56, .470), (.665, .405), (.80, .372), (.90, .270), (1.1, .25), (1.1, .0), (-.1, .0)], .025); c.region(c.rear(df, -1.88), 'diff', 'trim', ['paint', 'sill'])
    if lod1: c.region(lambda P: np.maximum(P[:, 1]-.165-.02*np.abs(P[:, 2]), 1.93-P[:, 0]), 'chin', 'gloss', ['paint', 'sill']); c.region(lambda P: P[:, 1]-.140, 'floor', 'dark', ['paint', 'sill', 'diff', 'chin'])
    def lamp(F, n, dep, push, lens, on, far, seal=.0025): return c.lamp(F, n, dep, push, lens=lens, seal=seal, on=on) if near else c.region(F, n, far, on)
    grille = c.grille if lod1 else lambda F, n, *a, on=None, **k: c.region(F, n, 'gloss', on)
    # ---- face: a hairline of light across the nose that steps down into the corners, pixel lamps tucked under it, closed shutters below
    fl = [(-.2, .608), (.455, .606), (.590, .572), (.93, .578), (1.10, .590)]; fcut = lambda P: 1.93-P[:, 0]; band_ = stroke(fl, 0, False)
    pod = poly([(.600, .566), (.93, .572), (1.0, .574), (.960, .520), (.90, .488), (.665, .478), (.625, .498)], .012)
    c.region(lambda P: np.maximum(np.minimum(c.front(band_, 1.6)(P)-.0150, c.front(pod, 1.6)(P)-.006), fcut(P)), 'mask', 'gloss', on=['paint'])
    lamp(lambda P: np.maximum(c.front(band_, 1.6)(P)-.0092, fcut(P)+.010), 'blade', .022, (-1, 0, -.1), 'lens', ['mask'], 'drl')
    lamp(lambda P: np.maximum(c.front(lambda u, v: np.maximum(pod(u, v)+.004, band_(u, v)*-1+.0145), 1.6)(P), fcut(P)+.014), 'pods', .050, (-1, 0, -.15), 'lens', ['mask'], 'gloss')
    sl = poly([(-.1, .318), (.500, .318), (.575, .292), (.545, .222), (.500, .204), (-.1, .204)], .016)
    if near: c.region(c.front(lambda u, v: sl(u, v)-.010, 1.8), 'sl_f', 'gloss', on=['paint', 'chin', 'sill'])
    grille(c.front(sl, 1.8), 'intake', slats(.0385, .0325) if near else mesh_mat('bar', .0385, .031), 'front', 'gloss', depth=.09, inset=.014, thick=.012, r=.004, on=['sl_f', 'paint', 'chin', 'sill'], cell=.035)
    cu = poly([(.765, .425), (.815, .438), (.850, .400), (.838, .262), (.800, .222), (.748, .228), (.772, .320)], .016); grille(c.front(cu, 1.6), 'curtain', slats(.30, .010) if near else mesh_mat('bar', .30, .010), 'front', 'gloss', depth=.18, inset=.05, r=.007, on=['paint', 'chin', 'sill'], cell=.04)
    # ---- tail: dark band with the same stepped line in red
    tm = poly([(-.1, .912), (.560, .912), (.675, .872), (1.10, .862), (1.10, .772), (.660, .768), (.560, .806), (-.1, .806)], .012); tcut = lambda P: P[:, 0]+2.165+(P[:, 1]-.82)*.6; c.region(lambda P: np.maximum(c.rear(tm, -1.8)(P), tcut(P)), 'tmask', 'gloss', on=['paint'])
    tn = [(-.2, .894), (.553, .894), (.668, .853), (1.10, .843)]; tb = stroke(tn, .024, False); foot = poly([(.690, .846), (1.10, .836), (1.10, .782), (.675, .778)], .006)
    lamp(lambda P: np.maximum(c.rear(union(tb, foot), -1.8)(P), tcut(P)+.012), 'tail', .035, (1, 0, -.12), 'lensR', ['tmask'], 'tail', 0)
    if lod1: c.sink(c.rear(poly([(-.1, .762), (.290, .762), (.312, .742), (.292, .640), (.272, .624), (-.1, .624)], .014), -2.0), 'platew', 'paint', .020, .005, 'paint', on=['paint'])
    if near: c.sink(c.rear(poly([(.848, .600), (.870, .598), (.862, .480), (.842, .470)], .004), -1.8), 'rrefl', 'reflR', .003, .0012, 'gloss', on=['paint'])
    # ---- shut lines: one long door a side, clamshell front lid, hatch round the rear glass
    def fgap(F, k, **a):   # refine the skin along the line first: keeps thin lines clean on tight curves
        if near: c.region(lambda P: F(P)-.010, f'fine{k}', 'paint', ['paint'])
        c.gap(F, on=['paint', f'fine{k}'], **a)
    c.gap(c.side(stroke([(.690, .985), (.785, .945), (.890, .892), (.940, .800), (.950, .600), (.935, .390), (.880, .285), (.760, .255), (.55, .250), (-.30, .262), (-.455, .295), (-.530, .420), (-.560, .600), (-.555, .800), (-.485, .970)]), .4), on=['paint'])
    c.gap(c.top(stroke([(.900, .560), (1.030, .650), (1.140, .728), (1.30, .785), (1.60, .800), (1.90, .752), (2.075, .650), (2.165, .490), (2.200, .260), (2.205, -.1)]), .55), on=['paint'])
    c.gap(c.side(stroke([(1.850, .640), (1.930, .600), (1.985, .578)]), .5), on=['paint'])
    c.gap(c.top(stroke([(-1.990, .465), (-2.035, .560), (-2.12, .655), (-2.26, .700), (-2.425, .710)]), .92), on=['paint']); near and fgap(c.rear(stroke([(.710, .990), (.710, .864)]), -2.2), 1)
    if near: fgap(c.rear(stroke([(.585, .800), (.555, .680), (.500, .612), (.38, .598), (-.1, .598)]), -1.9), 2)
    c.gap(c.side(stroke([(-1.835, .560), (-1.950, .680), (-2.060, .770), (-2.150, .815)]), .5), on=['paint'])
    if near: fgap(c.side(lambda u, v: az(rrect(-1.700, .850, .150, .090, .030, .06)(u, v)), .5, signed=1), 3, width=.003)
    # flush door handles: a sliver that motors out of the skin
    if near: hn = rrect(-.300, .812, .205, .026, .012, .02); c.region(c.side(grow(hn, .010), .5), 'hf', 'paint', on=['paint']); c.gap(c.side(lambda u, v: az(hn(u, v)), .5), .0026, .008, .0012, on=['hf']); c.region(c.side(rrect(-.225, .8135, .016, .010, .004), .5), 'hl', 'drl', on=['hf'])
    extras(c)
    if c.lod > 1: return
    inn = lambda d: d if near else -.0012
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-n*inn(d)
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p-n*inn(d)
    def line(p, z0, z1, n): z = np.linspace(z0, z1, n); z = np.unique(np.r_[z, [q[0] for q in p if z0 < q[0] < z1]]); return [(a, float(np.interp(a, [q[0] for q in p], [q[1] for q in p]))) for a in z]
    F, K = line(fl, 0, .955, 14), line(tn, 0, .955, 14)
    if near:
        c.tube('drl', [fr(-z, y, .0065) for z, y in F[::-1]]+[fr(z, y, .0065) for z, y in F[1:]], .0046, 7, sym=False, soft=False)
        c.tube('tail', [rr(-z, y, .008) for z, y in K[::-1]]+[rr(z, y, .008) for z, y in K[1:]], .0058, 7, sym=False, soft=False)
        def pix(m, q, n, w, h, dep=.008):   # square light pixel with a dark surround
            n = np.array(n, float); n /= np.linalg.norm(n); r = np.cross(up, n); r /= np.linalg.norm(r); u = np.cross(n, r); c.extrude(m, [q+r*a*w/2+u*b*h/2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n*dep, True, 0, .0018)
        for i in range(5):
            for j in range(2):
                z = .672+.047*i+.004*j; y = .5395-.0285*j+.002*i; p = fr(z, y, .024); nn = (1, 0, .12); pix('refl', p-np.array([.004, 0, 0]), nn, .0385, .0225, .004); pix('low' if i < 4 else 'amber', p, nn, .029, .0145, .007)
        for i in range(7):
            for j in range(2):
                z = .704+.0365*i; y = .8235-.0255*j-.0008*i
                if z < .925: pix('brake' if i < 5 else 'amber', rr(z, y, .018), (-1, 0, .12+.25*(i/6)**2), .0285, .0165, .006)
    else:
        for i in (0, 1, 2, 3): c.lathe('low', [(.012, -.001), (.0005, .001)], fr(.68+.047*i, .526), (1, 0, .1), 9, True, 1)
    # ---- names, emblem (an open ring), plates
    c.text('silver', 'OHMEN', rr(0, .846, -.001), (0, 0, 1), up, .026, .003, space=.95, weight='normal', stretch=1.2)
    p = rr(.440, .722, -.003); c.text('silver', 'ARC E', p, rr(.46, .722)-rr(.42, .722), up, .0165, .003, space=.25, weight='normal', stretch=1.2)
    p, n = B.hit((2.262, 1.2, 0), (0, -1, 0)); e = np.cross([0, 0, 1], n); e = e if e[1] > 0 or e[0] < 0 else -e; t = np.linspace(-.72*np.pi/1, .72*np.pi, 28); c.tube('silver', [p+n*.0012+(np.array([0, 0, 1])*math.sin(a)+e*math.cos(a))*.0225 for a in t], .0032, 7, False, soft=False); c.tube('silver', [p+n*.0012-e*.0225*k for k in (.55, 1.25)], .0032, 7, False, soft=False)
    c.plate((rr(0, .690)[0]+.014, .692, 0), 'ARC 26 E', -1, .46, .105); c.plate((fr(0, .400)[0]+.004, .400, 0), 'ARC 26 E', 1, .44, .095)
    for z, y, s in ((.46, .365, 1), (.70, .345, 1), (.34, .545, -1), (.66, .555, -1)): p, n = B.hit((3*s, y, z), (-s, 0, 0)); c.lathe('trim', [(.0005, .0012), (.0085, .0010), (.0095, 0), (.0095, -.004)], p, n, 18); c.lathe('dark', [(.0095, .0003), (.0110, .0003)], p, n, 18)
    # ---- single long wiper
    def on_(x, z, d=.012): p, n = B.hit((x, 1.8, z), (0, -1, 0)); return p+n*d
    c.tube('trim', [on_(1.115, -.44), on_(1.080, -.22), on_(1.050, .08), on_(1.025, .34)], [.008, .0065, .005, .003], 6, False); c.tube('rubber', [on_(1.078, -.28, .006), on_(1.046, .06, .006), on_(1.005, .46, .006)], .0045, 5, False)
def extras(c):
    """parts that shape the outline: camera mirrors, chin, skirts, diffuser"""
    B = c.body; az = np.abs
    def cam(x, y, z):   # slim blade that thickens into a camera pod
        w = ease(.80, .965, z); return smax(smax((np.sqrt(((x-.655+.020*w)/(.052+.026*w))**2+(az(y-1.003-.034*w)/(.0125+.0215*w))**2.4)-1)*(.014+.018*w), z-1.030+.35*np.maximum(x-.655, 0), .022), .76-z, .01)
    c.sdf(lambda V, N: [('gloss', (V[:, 2] < .905) | (N[:, 0] < -.8) | (V[:, 1] < 1.022)), ('paint', V[:, 0] > -9)], cam, (.52, .95, .75), (.76, 1.11, 1.06), .0045, True, 2, 2600)
    c.lathe('chrome', [(.0125, .001), (.0105, .003), (.0095, .001)], (.5570, 1.037, .985), (-1, 0, 0), 20); c.lathe('gloss', [(.0095, .001), (.005, .004), (.0005, .005)], (.5570, 1.037, .985), (-1, 0, 0), 20)
    o = smooth_pts([(1.93, .925), (2.08, .880), (2.22, .760), (2.32, .56), (2.375, .30), (2.392, 0)], (8, 5, 2)[c.lod]); c.extrude('trim', [(x, .108, z) for x, z in o]+[(x, .108, -z) for x, z in o[::-1][1:]], (0, .013, 0), False, 2, .003)
    c.extrude('trim', [(-1.02, .122, .87), (1.07, .122, .87), (1.08, .122, .915), (.85, .122, .938), (-.75, .122, .950), (-1.03, .122, .962)], (0, .016, 0), lod=1)
    for z in (0, .20, .40, .60): q = z*z*.10; c.extrude('gloss', [(-2.00, .165, z-.0045), (-2.30+q, .165, z-.0045), (-2.43+q, .195, z-.0045), (-2.445+q, .260, z-.0045), (-2.405+q, .395-.05*(z > .5), z-.0045), (-2.15, .36, z-.0045)], (0, 0, .009), z > 0, 1)
    c.loft('trim', [[(-2.435+.10*z*z, y+.0, z) if k else (-2.20, y+.045, z) for k, y in ((0, .228), (1, .172), (1, .186), (0, .246))] for z in np.linspace(-.70, .70, 13)], False, 1, crease=40)
    if c.lod < 2: c.extrude('dark', [(-1.85, .108, -.50), (1.97, .108, -.50), (1.97, .108, .50), (-1.85, .108, .50)], (0, .034, 0), False, 1)
    else:
        for xw in (1.52, -1.46): c.extrude('dark', [(xw-.44, .17, -.62), (xw+.42, .17, -.62), (xw+.42, .17, .62), (xw-.44, .17, .62)], (0, .54, 0), False, 2)
META = dict(bot=.13, head=[2.20, .57, .72], tail=[-2.34, .84, .74], mirror=[.66, 1.02, .97])
if __name__ == '__main__': bake('arc', make, META)
