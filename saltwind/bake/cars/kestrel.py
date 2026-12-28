"""Aurel Kestrel Evo: short, boxy, bolted-together rally homologation coupe of 1986.  python3 bake/cars/kestrel.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def rbox(x, y, z, c, h, r):
    """rounded box: centre c, half sizes h, edge radius r"""
    q = [np.abs(a-b)-d+r for a, b, d in zip((x, y, z), c, h)]; return np.sqrt(sum(np.maximum(a, 0)**2 for a in q))+np.minimum(np.maximum.reduce(q), 0)-r
def make(c):
    L0 = c.lod == 0; near = c.lod < 2; az = np.abs; h = c.h
    X = [-1.98, -1.60, -1.18, -.75, -.20, .35, .80, 1.22, 1.60, 2.06]
    side0 = Grid(X, [.14, .30, .50, .70, .84, .95, 1.05], [
        [.735, .775, .78, .78, .78, .78, .78, .78, .77, .72],
        [.770, .805, .812, .812, .812, .812, .812, .806, .795, .755],
        [.782, .818, .826, .826, .826, .826, .824, .818, .805, .768],
        [.782, .820, .830, .830, .830, .830, .826, .818, .803, .765],
        [.772, .812, .822, .822, .820, .820, .816, .806, .788, .748],
        [.745, .785, .795, .795, .793, .792, .787, .775, .755, .712],
        [.695, .735, .745, .745, .743, .742, .737, .725, .70, .655]], .04)
    def fl(xw, d=0.): return [(xw-.505-d, .02), (xw-.480-d, .46), (xw-.315-d*.6, .772+d), (xw+.315+d*.6, .772+d), (xw+.480+d, .46), (xw+.505+d, .02)]
    FR = poly(fl(h['xf']), .05); RR = poly(fl(h['xr']), .05); flares = union(FR, RR); by = curve([(-2.0, .868), (0, .862), (2.06, .815)])
    def side(x, y):
        d = flares(x, y); s = side0(x, y)+(.082+.016*ease(.75, .50, y))*ease(.020, -.034, d)   # slab-sided arch extensions
        s = s+.048*ease(.262, .238, y)*ease(-.75, -.70, x)*ease(.76, .71, x)                    # sill box between them
        return s+ridge(y-by(x), .010, .05, .10, .005)*ease(2.03, 1.9, x)
    top0 = Grid([-1.98, -1.75, -1.58, -1.18, -.7, 0, .70, .95, 1.22, 1.55, 1.82, 2.06], [0, .30, .55, .72, .82], [
        [.992, .990, .988, .985, .97, .965, .972, .955, .928, .888, .850, .812], [.990, .988, .987, .985, .97, .965, .970, .953, .926, .886, .848, .810], [.985, .983, .983, .985, .97, .96, .964, .947, .920, .879, .841, .803],
        [.973, .972, .973, .975, .955, .945, .950, .934, .907, .866, .828, .790], [.948, .948, .950, .95, .93, .92, .922, .907, .880, .840, .802, .765]], .035)
    top = lambda x, z: top0(x, z)+(1-ease(.335, .365, z))*.011*ease(.74, .82, x)*ease(2.10, 1.95, x)
    ny = [.12, .22, .34, .455, .52, .585, .68, .80, .92]; n0 = np.array([1.985, 2.040, 2.058, 2.060, 2.052, 2.014, 2.008, 1.985, 1.90])
    nose = Grid(ny, [0, .35, .58, .70, .78, .88], [n0, n0-.006, n0-.022, n0-.048, n0-.092, n0-.20], .018)
    ty = [.14, .28, .42, .535, .60, .74, .90, .98, 1.08]; t0 = np.array([-1.86, -1.935, -1.978, -1.980, -1.935, -1.925, -1.935, -1.955, -1.955])
    tail = Grid(ty, [0, .40, .62, .74, .82, .92], [t0, t0+.006, t0+.022, t0+.050, t0+.105, t0+.23], .016)
    gside = Grid([-1.9, -1.5, -1.1, -.7, -.3, .1, .45, .72, 1.0], [.80, .92, 1.05, 1.18, 1.30], [
        [.62, .705, .755, .775, .78, .78, .772, .745, .69], [.58, .672, .725, .745, .75, .75, .74, .712, .655], [.515, .612, .668, .69, .696, .695, .682, .648, .59],
        [.44, .545, .605, .63, .637, .635, .618, .58, .52], [.37, .478, .542, .57, .578, .575, .556, .515, .45]], .035)
    rx = [-1.98, -1.78, -1.58, -1.28, -.98, -.60, -.20, .14, .33, .52, .70, .88, 1.20]; r0 = np.array([.56, .765, .988, 1.152, 1.308, 1.350, 1.354, 1.326, 1.222, 1.102, .980, .845, .62])
    roof = Grid(rx, [0, .30, .52, .68], [r0, r0-.006, r0-.020-np.array([0]*7+[.002, .008, .013, .02, .02, .02]), r0-.048-np.array([0]*7+[.006, .018, .03, .045, .05, .05])], .028)
    bottom = lambda x, z: .150+.09*np.clip((-x-1.55)/.4, 0, 1)**1.4+.03*np.clip((x-1.65)/.4, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=.055, nose=.042, tail=.036, bottom=.04, roof=.070, join=.030), tris=(42000, 5000, 1700))
    if c.lod: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=(0, .52, .22)[c.lod], agg=4); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
    # ---- glass, rubber-sealed; the rear quarter carries louvres instead of a window
    fr = .020 if near else 0
    ws = poly([(.752, -.2), (.745, .32), (.722, .52), (.690, .628), (.155, .528), (.125, .36), (.118, -.2)], .025)
    if near: c.region(c.top(lambda u, v: np.maximum.reduce([.690-u, ws(u, v)-.070, v-.650]), .85), 'cowl', 'trim')
    c.glass(c.top(ws, .85), 'ws', frame=fr, frame_mat='trim')
    dlo = poly([(.500, .945), (.275, 1.098), (.085, 1.228), (-.20, 1.258), (-.575, 1.256), (-.600, .945)], .022); q = poly([(-.665, 1.252), (-.945, 1.222), (-1.225, .985), (-1.205, .948), (-.690, .945)], .022); ap = stroke([(.255, 1.2), (.255, .9)], .018, False)
    c.region(c.side(lambda u, v: dlo(u, v)-.014, .38), 'dlo_f', 'trim'); c.sink(c.side(minus(dlo, ap), .38), 'dlo', 'glass', .003 if L0 else .001, .0012, 'rubber', on=['dlo_f'])
    if near: c.region(lambda P: c.side(q, .38)(P)-.012, 'q_f', 'trim'); c.grille(c.side(q, .38), 'louvre', slats(.0445, .025) if L0 else mesh_mat('bar', .0445, .025), 'side', 'trim', depth=.045, inset=.004, thick=.014, r=.003, cell=.045)
    else: c.region(c.side(q, .38), 'louvre', 'dark')
    rg = poly([(-1.02, -.2), (-1.02, .42), (-1.05, .505), (-1.50, .585), (-1.545, .54), (-1.555, -.2)], .03); c.glass(c.top(rg, .95), 'rg', 'glass', frame=fr, frame_mat='trim')
    # ---- livery: a broad red band with a black line under it from the lamps to the tail, on a cream ground so that it reads on any paint
    P3 = ['paint', 'cream', 'red', 'blackl']
    yb = curve([(-2.1, .851), (0, .851), (1.22, .852), (1.60, .834), (2.10, .786)])
    st = lambda a, b: (lambda P: np.maximum.reduce([P[:, 1]-yb(P[:, 0])-b, yb(P[:, 0])+a-P[:, 1], P[:, 0]-1.93, -1.865-P[:, 0], .60-az(P[:, 2])]))
    c.region(st(-.062, .010), 'cream', 'paint2', ['paint']); c.region(st(-.036, .004), 'red', 'reflR', ['cream', 'paint'])
    if near: c.region(st(-.056, -.044), 'blackl', 'gloss', ['cream', 'paint'])
    # ---- wheel openings
    c.arch(0, .366, lip=.07); c.arch(1, .366, lip=.07)
    grille = c.grille if near else lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on)
    # ---- face: narrow barred slot, one square lamp at each corner, deep bumper with a wide lower opening and round brake ducts
    slot = poly([(-.1, .738), (.435, .738), (.435, .618), (-.1, .618)], .010); sf = c.front(slot, 1.6)
    if near: c.region(lambda P: sf(P)-.012, 'slot_f', 'trim', P3)
    grille(sf, 'slot', (lambda u, v: np.maximum(slats(.0245, .008)(u, v), -(az(np.abs(u)-.150)-.006))) if L0 else mesh_mat('bar', .0245, .008), 'front', 'trim', depth=.09, inset=.012, thick=.02, r=.004)
    low = poly([(-.1, .432), (.475, .432), (.505, .405), (.455, .235), (-.1, .235)], .014); grille(c.front(low, 1.6), 'lowm', mesh_mat('sq', .020, .0035), 'front', depth=.16, inset=.035, r=.008)
    duct = circle(.632, .335, .056); grille(c.front(duct, 1.5), 'duct', mesh_mat('sq', .012, .002), 'front', depth=.12, inset=.05, r=.007)
    strip = lambda P: np.maximum(np.maximum(az(P[:, 1]-.503)-.022, 1.728-P[:, 0]), -9); c.region(strip, 'fstrip', 'trim', P3)
    rstrip = lambda P: np.maximum(az(P[:, 1]-.503)-.024, P[:, 0]+1.692); c.region(rstrip, 'rstrip', 'trim', P3)
    # ---- lamps
    lampu = c.lamp if near else lambda F, n, *a, lens, on=None, **k: c.region(F, n, 'refl' if n == 'head' else 'brake', on)
    lz, ly = .588, .680; head = rrect(lz, ly, .188, .150, .018)
    if near: c.region(lambda P: c.front(head, 1.5)(P)-.012, 'head_f', 'trim')
    lampu(c.front(head, 1.5), 'head', .075, (-1, 0, 0), lens='lens')
    ind = rrect(.605, .503, .150, .030, .006); c.sink(c.front(ind, 1.5), 'ind', 'amber', .002, .001, 'rubber', on=['fstrip'])
    tl = poly([(.400, .800), (.800, .800), (.800, .660), (.400, .660)], .012); tf = lambda P: np.maximum(c.rear(tl, -1.55)(P), P[:, 0]+1.835)
    if near: c.region(lambda P: tf(P)-.011, 'tail_f', 'trim')
    lampu(tf, 'tail', .05, (1, 0, 0), lens='lensR')
    c.region(c.rear(poly([(-.1, .800), (.375, .800), (.375, .660), (-.1, .660)], .010), -1.6), 'tpanel', 'trim', P3)
    # ---- bonnet vents, tail outlets, lower trim
    for k, (a, b) in enumerate(((1.10, .0), (1.33, .0))):
        hv = poly([(a, .400), (a, .600), (a+.165, .588), (a+.165, .400)], .010)
        if near: c.region(lambda P: c.top(hv, .6)(P)-.008, f'hv{k}_f', 'trim', P3); c.grille(c.top(hv, .6), f'hv{k}', slats(.0415, .015, math.pi/2) if L0 else mesh_mat('vbar', .0415, .015), 'top', 'trim', depth=.06, inset=.004, thick=.012, r=.003, cell=.03)
        else: c.region(c.top(hv, .6), f'hv{k}', 'dark', ['paint'])
    rv = poly([(.480, .625), (.740, .625), (.740, .575), (.480, .575)], .008); near and c.grille(c.rear(rv, -1.6), 'rvent', mesh_mat('sq', .012, .002), 'rear', depth=.05, inset=.012, r=.003)
    c.region(c.rear(poly([(-.1, .345), (1.2, .345), (1.2, 0), (-.1, 0)], .01), -1.72), 'diff', 'trim', P3)
    if near:
        c.region(lambda P: np.maximum(P[:, 1]-.198, 1.72-P[:, 0]), 'chin', 'trim', P3); c.region(c.side(lambda u, v: np.maximum(v-.232, az(u-.02)-.69), .5), 'sill', 'trim', P3); c.region(lambda P: P[:, 1]-.166, 'floor', 'dark', P3+['diff', 'chin', 'sill'])
    if L0: c.sink(c.rear(rrect(0, .730, .53, .118, .008), -1.7), 'platew', 'trim', .012, .003, 'trim', on=['tpanel'])
    # ---- shut lines
    def gap(F, k=None, on=(), **q):
        if L0 and k: c.region(lambda P: F(P)-.010, 'fine'+k, 'paint', ['paint'])
        c.gap(F, on=P3+list(on)+(['fine'+k] if k else []), **q)
    gap(c.side(stroke([(.545, .930), (.560, .860), (.560, .330), (.525, .272), (-.555, .272), (-.605, .330), (-.612, .860), (-.622, .935)], soft=False), .4))
    gap(c.top(stroke([(.700, .660), (.80, .686), (1.0, .690), (1.50, .672), (1.94, .640)], soft=False), .6)); gap(c.front(stroke([(-.1, .778), (.640, .778)], soft=False), 1.7), 'a')
    gap(c.front(stroke([(-.1, .560), (.90, .560)], soft=False), 1.72)); gap(c.rear(stroke([(-.1, .560), (.90, .560)], soft=False), -1.70))
    gap(c.top(stroke([(-1.615, -.1), (-1.615, .655), (-2.10, .655)], soft=False), .93)); gap(c.rear(stroke([(.652, 1.1), (.652, .826), (-.1, .826)], soft=False), -1.75), 'c')
    for n, F in (('f', FR), ('r', RR)): c.gap(c.side(lambda u, v, F=F: np.maximum(np.maximum(az(F(u, v)-.020), .24-v), np.where((u > -.86) & (u < -.60) & (v < .745) & (v > .44), .05, 0.)), .5), width=.0030, depth=.006, on=P3+['sill', 'fstrip', 'rstrip'])   # edge of the bolted-on arch
    gap(c.top(stroke([(.10, .545), (-.30, .552), (-.95, .548)]), 1.2), width=.007, depth=.007)
    if L0: gap(c.side(lambda u, v: az(np.hypot(u+1.440, v-.905)-.048), .5, signed=1), width=.003)
    B = c.body; up = np.array([0, 1., 0])
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-np.array([d, 0, 0])
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+np.array([d, 0, 0])
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p-n*d
    def on_side(x, y): return B.hit((x, y, 2), (0, 0, -1))
    # ---- lamp pod: moulded box on the nose with four round driving lamps
    ptop = lambda x, z: .968-.30*np.maximum(1.900-x, 0)**1.25-.14*z*z; pod = lambda x, y, z: smax(smax(smax(y-ptop(x, z), .74-y, .01), x-(2.012-.05*z*z-.10*(y-.80)), .030), smax(az(z)-(.462-.25*np.maximum(1.9-x, 0)), 1.60-x, .02), .035)
    c.sdf('paint', pod, (1.58, .74, -.50), (2.04, .99, .50), .0085, False, 2, 4800)
    for z in (.115, .340):
        x = 2.012-.05*z*z-.10*(.872-.80)-.003; p = (x, .872, z); a_ = np.linspace(1, .02, 6)
        if near:
            c.lathe('trim', [(.0915, -.012), (.0915, .013), (.0895, .017), (.084, .017), (.082, .010)], p, (1, 0, 0), 40, lod=1); c.lathe('chrome', [(.084, .0165), (.082, .019), (.079, .012)], p, (1, 0, 0), 40)
            c.bowl((x+.010, .872, z), (1, 0, 0), .080, .030, 'refl', 'low') if L0 else c.lathe('refl', [(.0005, .008), (.080, .008)], p, (1, 0, 0), 24, lod=1); c.lathe('lens', [(.081*t, .013+.012*(1-t*t)) for t in a_], p, (1, 0, 0), 32); c.lathe('gloss', [(.016, .028), (.014, .031), (.0005, .032)], p, (1, 0, 0), 20)
            for dz in (-.040, .040): c.tube('trim', [(x+.0235, .872-.066, z+dz), (x+.0235, .872+.066, z+dz)], .0022, 5, soft=False)
        else: c.lathe('refl', [(.0005, .008), (.080, .008), (.088, 0)], p, (1, 0, 0), 24, lod=2)
    # ---- bonnet scoop and roof vent: hollow boxes that breathe forwards
    y0 = on_top(1.20, 0)[1]; sc = lambda x, y, z: smax(smax(y-(y0+.066-.11*np.maximum(1.30-x, 0)**1.0-.25*z*z), az(z)-(.175-.06*np.maximum(1.30-x, 0)), .024), smax(x-(1.375-.35*(y-y0)), smax(.90-x, y0-.06-y, .01), .008), .010)
    c.sdf('paint', sc if c.lod == 2 else lambda x, y, z: smax(sc(x, y, z), -smax(smax(y-(y0+.052-.11*np.maximum(1.30-x, 0)-.25*z*z), az(z)-.158, .016), 1.20-x, .02), .005), (.86, y0-.06, -.20), (1.42, y0+.09, .20), .006, False, 2, 3600); xd = 1.366 if c.lod == 2 else 1.262; c.extrude('dark', [(xd, y0-.03, -.165), (xd, y0-.03, .165), (xd-.014, y0+.040, .160), (xd-.014, y0+.040, -.160)], (.004, 0, 0), False, 2, .001)
    y1 = 1.352; rvf = lambda x, y, z: smax(smax(y-(y1+.060-.18*np.maximum(-.16-x, 0)-.12*z*z), az(z)-(.185-.08*np.maximum(-.16-x, 0)), .022), smax(x-(-.070-.45*(y-y1)), smax(-.52-x, y1-.05-y, .01), .008), .010)
    c.sdf('paint', rvf if c.lod == 2 else lambda x, y, z: smax(rvf(x, y, z), -smax(smax(y-(y1+.047-.18*np.maximum(-.16-x, 0)-.12*z*z), az(z)-.168, .014), smax(y1+.006-y, -.24-x, .01), .012), .005), (-.55, y1-.05, -.21), (-.04, y1+.08, .21), .006, False, 2, 3200); xd = -.070 if c.lod == 2 else -.170; c.extrude('dark', [(xd, y1-.02, -.172), (xd, y1-.02, .172), (xd-.02, y1+.044, .166), (xd-.02, y1+.044, -.166)], (.004, 0, 0), False, 2, .001)
    # ---- air boxes behind the doors, feeding out of the arch
    zs = .832; sb = lambda x, y, z: smax(smax(z-(zs+.110-.10*np.maximum(y-.70, 0)), az(y-.590)-(.150-.05*np.maximum(-.70-x, 0)), .022), smax(x-(-.650-.18*(z-zs)), smax(-.86-x, .74-z, .01), .008), .010)
    c.sdf('paint', sb if c.lod == 2 else lambda x, y, z: smax(sb(x, y, z), -smax(smax(z-(zs+.096), az(y-.590)-.136, .014), smax(zs-.012-z, -.80-x, .01), .01), .005), (-.88, .42, .73), (-.63, .76, .97), .006, True, 2, 2200); xd = -.648 if c.lod == 2 else -.735; c.extrude('dark', [(xd, .455, zs-.03), (xd-.015, .455, zs+.092), (xd-.015, .725, zs+.092), (xd, .725, zs-.03)], (.004, 0, 0), lod=2, bevel=.001)
    if near:
        for y in (.545, .635): c.extrude('trim', [(-.665, y-.004, zs-.01), (-.680, y-.004, zs+.098), (-.72, y-.004, zs+.098), (-.72, y-.004, zs-.01)], (0, .008, 0), lod=1, bevel=.001)
    # ---- tall wing: plank on two drilled plates, big ends
    def foil(x, y, ch, t, a, n=(14, 7, 5)[c.lod]):
        u = np.linspace(0, 1, n)**1.5; q = 1.6*t*(1.48*np.sqrt(u)-.63*u-1.76*u*u+1.42*u**3-.51*u**4); P = np.r_[np.c_[ch*(.5-u), .6*q], np.c_[ch*(.5-u), -.9*q][::-1][1:-1]]
        return [(x+p*math.cos(a)-w*math.sin(a), y+w*math.cos(a)+p*math.sin(a)) for p, w in P]
    c.loft('paint', [[(a, b, z) for a, b in foil(-1.820, 1.345, .270, .036, -.16)] for z in np.linspace(-.735, .735, 3)], False, 2, crease=60); c.loft('trim', [[(a, b, z) for a, b in foil(-1.975, 1.405, .090, .014, -.52)] for z in np.linspace(-.735, .735, 3)], False, 2, crease=60)
    ep = [(-1.670, 1.300), (-1.690, 1.385), (-1.900, 1.440), (-2.045, 1.470), (-2.045, 1.330), (-1.960, 1.225), (-1.720, 1.225)]; c.extrude('paint', [(x, y, .735) for x, y in ep], (0, 0, .012), lod=2, bevel=.002)
    c.extrude('trim', [(-1.660, .955, .470), (-1.735, 1.330, .470), (-1.900, 1.330, .470), (-1.880, .955, .470)], (0, 0, .010), lod=2, bevel=.002)
    if L0:
        for i in range(5):
            y = 1.050+.055*i; x = -1.785-.012*i
            for zz, d in ((.4805, 1), (.4695, -1)): c.lathe('dark', [(.0005, .0004), (.016, .0004)], (x, y, zz), (0, 0, d), 18)
        for x, y in ((-1.785, 1.312), (-1.855, 1.312)): c.lathe('alu', [(.0005, .005), (.007, .005), (.008, 0)], (x, y, .480), (0, 0, 1), 10)
        for x, y in ((-1.755, 1.335), (-1.835, 1.348)): c.lathe('alu', [(.0005, .005), (.008, .005), (.009, 0)], (x, y, .747), (0, 0, 1), 10)
    # ---- mirrors: square black housings on stout feet
    def mir(x, y, z): return smax(rbox(x-.10*(z-.88), y, z, (.440, 1.030, .885), (.062, .060, .092), .026), .402+.14*(z-.88)-x, .008)
    c.sdf('trim', mir, (.34, .94, .76), (.54, 1.12, 1.00), .005, True, 2, 1600); c.sdf('trim', lambda x, y, z: smax(smax(az(x-.455)-.030, az(y-.985-.18*(z-.78))-.020, .012), smax(.70-z, z-.84, .01), .008), (.40, .90, .69), (.52, 1.04, .86), .005, True, 1, 500)
    # ---- mud flaps, underfloor, lip
    for x in (.800, -1.588): c.extrude('rubber', [(x, .085, .660), (x, .085, .888), (x, .200, .888), (x+.01, .300, .860), (x+.01, .300, .660)], (.007, 0, 0), lod=2)
    c.extrude('trim', [(1.72, .178, z) if abs(z) > .8 else (x, .178, z) for x, z in ((1.72, .880), (1.80, .850), (1.99, .755), (2.075, .60), (2.095, .30), (2.095, -.30), (2.075, -.60), (1.99, -.755), (1.80, -.850), (1.72, -.880))], (0, .018, 0), False, 2 if not near else 1, .004)
    if c.lod == 2:
        c.extrude('plate', [(on_rear(0, .73, -.004)[0], .680, -.22), (on_rear(0, .73, -.004)[0], .680, .22), (on_rear(0, .73, -.004)[0], .782, .22), (on_rear(0, .73, -.004)[0], .782, -.22)], (-.004, 0, 0), False, 2, .0005); return
    c.extrude('dark', [(-1.60, .142, -.47), (1.72, .142, -.47), (1.72, .142, .47), (-1.60, .142, .47)], (0, .034, 0), False, 1); c.extrude('alu', [(1.52, .150, -.36), (1.98, .186, -.36), (1.98, .186, .36), (1.52, .150, .36)], (0, .006, 0), False, 1)
    c.loft('refl', [[(.3985+.24*(z-.885), 1.030+.050*k, z) for k in (-1, 1)] for z in np.linspace(.806, .964, 4)], caps=False, closed=False)
    # ---- arch bolts
    if L0:
        for xw, F in ((h['xf'], FR), (h['xr'], RR)):
            ring = np.array(fl(xw, -.034)); seg = [(ring[i], ring[i+1]) for i in range(1, 4)]; pts = [a+(b-a)*t for (a, b), m in zip(seg, (3, 6, 3)) for t in (np.arange(m)+.5)/m]
            for x, y in pts:
                if -.88 < x < -.60 and .42 < y < .76: continue
                p, n = on_side(x, y); c.lathe('alu', [(.0005, .0052), (.0055, .0050), (.0068, .003), (.0068, .0012), (.0100, .0010), (.0104, -.002)], p, n, 12)
    # ---- square lamps: ribbed bowl, round bulb cover; tail lamps in three cells
    p = on_front(lz, ly); xh = p[0]; c.loft('refl', [[(xh-.062+.030*max(az(z-lz)/.085, 0)**2, ly+k*.068, z) for k in np.linspace(-1, 1, 5)] for z in np.linspace(lz-.085, lz+.085, 9)], caps=False, closed=False, lod=1)
    c.bowl((xh-.018, ly, lz), (1, 0, 0), .060, .038, 'refl', 'low', lod=1); c.lathe('chrome', [(.060, -.020), (.0625, -.016), (.066, -.018)], (xh, ly, lz), (1, 0, 0), 32)
    if L0:
        for i in range(9): z = lz-.076+.019*i; c.tube('lens', [on_front(z, ly-.066, .004), on_front(z, ly+.066, .004)], .0022, 4, soft=False)
    def cell(m, z0, z1, y0, y1, d=.012, lod=1): c.loft(m, [[tuple(on_rear(z, y, d)) for y in np.linspace(y0, y1, 3)] for z in np.linspace(z0, z1, 4)], caps=False, closed=False, lod=lod)
    cell('tail', .410, .520, .668, .792); cell('brake', .528, .640, .735, .792); cell('refl', .528, .640, .668, .727); cell('amber', .648, .765, .668, .792)
    for z in (.524, .644): c.tube('bezel', [on_rear(z, .668, .006), on_rear(z, .792, .006)], .004, 5, soft=False)
    c.tube('bezel', [on_rear(.528, .731, .006), on_rear(.640, .731, .006)], .004, 5, soft=False)
    # ---- bonnet pins, tow loops, exhaust, handles, aerial, wipers
    for x, z in ((1.50, .60), (.86, .60)): p, n = B.hit((x, 1.7, z), (0, -1, 0)); c.lathe('alu', [(.0005, .003), (.020, .003), (.023, -.001)], p, n, 24); c.lathe('chrome', [(.0005, .016), (.004, .015), (.0045, .002)], p, n, 12); c.tube('chrome', [p+n*.009+[-.022, 0, -.006], p+n*.009+[.022, 0, .006]], .0018, 5, soft=False)
    c.tube('reflR', [(2.03, .235, .30), (2.085, .222, .285), (2.105, .205, .30), (2.085, .222, .315), (2.03, .235, .318)], .0055, 6)
    c.tube('reflR', [(-1.95, .325, -.40), (-2.0, .30, -.385), (-2.018, .275, -.40), (-2.0, .30, -.415), (-1.95, .325, -.42)], .0055, 6, False)
    for z in (.345, .470): c.exhaust((-2.018, .268, z), .046, .26, mat='silver', sym=False)
    p, n = on_side(-.475, .790); c.sdf('trim', lambda x, y, z: smax(rbox(x, y, z, (p[0], p[1], p[2]+.004), (.066, .017, .014), .006), -rbox(x, y, z, (p[0]-.012, p[1]-.016, p[2]+.018), (.040, .010, .012), .004), .003), (p[0]-.08, p[1]-.03, p[2]-.02), (p[0]+.08, p[1]+.03, p[2]+.03), .004, tris=700, lod=1); q_, n = on_side(-.385, .790); c.lathe('chrome', [(.0005, .002), (.008, .002), (.0095, -.002)], q_, n, 16)
    p = on_top(-.80, .30); c.lathe('trim', [(.0005, .016), (.007, .014), (.012, 0)], p, (0, 1, 0), 14, False); c.tube('trim', [p+[0, .01, 0], p+[-.20, .30, 0]], [.0022, .0012], 5, False)
    def on_ws(x, z): p, n = B.hit((x, 1.7, z), (0, -1, 0)); return p+n*.012
    for a, b, m, e in (((.775, -.40), (.735, -.24), (.690, .0), (.665, .14)), ((.775, .10), (.735, .24), (.685, .42), (.650, .52))):
        c.tube('trim', [on_ws(*a), on_ws(*b), on_ws(*m)], [.009, .007, .005], 6, False); c.tube('rubber', [on_ws(b[0]-.005, b[1]-.06)-up*.006, on_ws(m[0]-.002, m[1]-.02)-up*.006, on_ws(*e)-up*.006], .0045, 5, False)
    # ---- names and plates
    p = on_rear(0, .730, .010 if L0 else -.004); c.plate((p[0], .730, 0), 'KE 86 EV', -1)
    q0 = on_rear(-.56, .885); q1 = on_rear(-.36, .885); c.text('gloss', 'KESTREL', (q0+q1)/2-np.array([.0035, 0, 0]), q1-q0, up, .026, .003, space=.10, style='oblique'); q0 = on_rear(.40, .885); q1 = on_rear(.52, .885); c.text('reflR', 'EVO', (q0+q1)/2-np.array([.0035, 0, 0]), q1-q0, up, .026, .003, space=.10, style='oblique')
    p = on_front(-.300, .678, .004); c.text('chrome', 'AUREL', p, (0, 0, -1), up, .026, .005, space=.25)
    for sg in (1, -1): p, n = B.hit((-.02, .345, 2*sg), (0, 0, -sg)); c.text('gloss', 'KESTREL EVO', p+n*.0008, np.cross(up, n), up, .034, .0012, space=.14, style='oblique')
if __name__ == '__main__': bake('kestrel', make, dict(bot=.15, head=[2.00, .68, .588], tail=[-1.92, .73, .56], mirror=[.44, 1.03, .885]))
