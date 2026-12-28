"""Corvane Talon GTR: front-mid-engined V8 endurance racer.  python3 bake/cars/talon.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def slab(u, v, w, t, r): a = np.abs(u)-w+r; b = np.abs(v)-t+r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0))+np.minimum(np.maximum(a, b), 0)-r
def numeral(txt, u0, v0, size, flip=1, lean=.12):
    """race number as a 2-D shape: cap height `size`, centred on (u0, v0); flip -1 for the left side of the car"""
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
    ps = [np.array(q[:-1], float) for q in TextPath((0, 0), txt, size=100, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True)]; a = np.concatenate(ps); lo, hi = a.min(0), a.max(0); k = size/(hi[1]-lo[1]); ps = [(q-(lo+hi)/2)*k*[.92, 1] for q in ps]; ps = [q+np.stack([q[:, 1]*lean, 0*q[:, 1]], 1) for q in ps]; ar = [np.sum(q[:, 0]*np.roll(q[:, 1], -1)-q[:, 1]*np.roll(q[:, 0], -1)) for q in ps]; big = np.sign(ar[int(np.abs(ar).argmax())])
    P = [poly(q) for q in ps]
    def f(u, v): u = (u-u0)*flip; v = v-v0; o = np.minimum.reduce([p(u, v) for p, s in zip(P, ar) if s*big > 0]); h = [p(u, v) for p, s in zip(P, ar) if s*big < 0]; return np.maximum(o, -np.minimum.reduce(h)) if h else o
    return f
NUM = '38'
def make(c):
    c.budget = (None, 29000, 8800); h = c.h
    X = [-2.26, -1.95, -1.32, -.80, -.20, .40, .90, 1.40, 1.95, 2.44]
    side0 = Grid(X, [.10, .28, .48, .66, .82, 1.0], [
        [.86, .92, .96, .95, .94, .93, .93, .94, .92, .80],
        [.93, .985, 1.010, .945, .890, .890, .930, .985, .955, .86],
        [.95, 1.00, 1.018, .940, .880, .880, .925, .995, .965, .88],
        [.955, 1.00, 1.018, .940, .888, .882, .918, .990, .955, .865],
        [.935, .975, .985, .925, .880, .870, .895, .960, .920, .815],
        [.85, .88, .885, .85, .81, .80, .81, .85, .81, .70]], .05)
    flare = lambda x, y, xw, yw: 1-ease(.452, .506, np.hypot(x-xw, (y-yw)*1.0))
    sh = curve([(-2.3, .875), (-1.32, .845), (-.7, .800), (0, .765), (.8, .755), (1.4, .775), (2.0, .72), (2.44, .62)])
    side = lambda x, y: side0(x, y)+ridge(y-sh(x), .016, .08, .16, .010)*ease(2.35, 2.0, x)+.024*flare(x, y, h['xf'], h['rf'])+.026*flare(x, y, h['xr'], h['rr'])
    top0 = Grid([-2.26, -1.95, -1.6, -1.32, -.8, 0, .60, 1.0, 1.40, 1.80, 2.15, 2.44], [0, .30, .55, .78, .96], [
        [.940, .910, .900, .898, .870, .860, .872, .850, .805, .735, .635, .515],
        [.940, .910, .895, .893, .865, .855, .862, .838, .792, .720, .618, .490],
        [.935, .905, .893, .891, .860, .845, .845, .820, .782, .712, .605, .468],
        [.925, .912, .930, .940, .880, .838, .832, .840, .868, .806, .668, .470],
        [.895, .880, .902, .918, .858, .818, .812, .820, .845, .780, .635, .430]], .045)
    bw = curve([(.6, .30), (1.4, .235), (2.0, .16), (2.5, .085)])
    def top(x, z): z = np.abs(z); return top0(x, z)+(1-ease(bw(x)-.035, bw(x)+.035, z))*(.026*ease(.60, .95, x))
    nose = Grid([.10, .20, .32, .44, .54, .66, .90], [0, .35, .62, .85, 1.02], [
        [2.35, 2.41, 2.445, 2.475, 2.470, 2.38, 2.12], [2.335, 2.395, 2.42, 2.43, 2.40, 2.29, 2.03], [2.28, 2.335, 2.355, 2.355, 2.32, 2.21, 1.95], [2.15, 2.20, 2.215, 2.205, 2.16, 2.05, 1.79], [1.95, 1.99, 2.0, 1.985, 1.935, 1.825, 1.58]], .028)
    tail = Grid([.12, .30, .46, .62, .78, .90, 1.0, 1.14], [0, .40, .70, .90, 1.04], [
        [-1.98, -2.10, -2.16, -2.18, -2.17, -2.205, -2.245, -2.245], [-1.975, -2.095, -2.155, -2.175, -2.165, -2.20, -2.24, -2.24], [-1.95, -2.06, -2.115, -2.135, -2.125, -2.155, -2.19, -2.19], [-1.88, -1.98, -2.03, -2.045, -2.035, -2.06, -2.085, -2.08], [-1.76, -1.85, -1.89, -1.90, -1.89, -1.91, -1.925, -1.92]], .022)
    gside = Grid([-1.9, -1.5, -1.1, -.6, -.1, .30, .65, .9], [.80, .92, 1.04, 1.14], [
        [.36, .56, .70, .775, .790, .780, .735, .67], [.30, .50, .64, .720, .740, .728, .680, .61], [.22, .41, .55, .635, .660, .646, .590, .51], [.14, .31, .45, .545, .575, .558, .490, .40]], .045)
    roof = Grid([-2.1, -1.75, -1.44, -1.1, -.72, -.38, -.04, .18, .38, .56, .72, 1.0], [0, .30, .52, .70], [
        [.74, .845, .938, 1.040, 1.130, 1.168, 1.152, 1.088, .985, .872, .755, .45], [.73, .835, .928, 1.030, 1.120, 1.157, 1.140, 1.072, .965, .850, .73, .42], [.70, .80, .893, .993, 1.084, 1.120, 1.098, 1.022, .905, .783, .66, .35], [.63, .73, .82, .92, 1.012, 1.045, 1.018, .932, .800, .670, .54, .23]], .045)
    bottom = lambda x, z: .095+.24*np.clip((-x-1.40)/.75, 0, 1)**1.3*ease(1.0, .70, z)+.01*np.clip((x-2.0)/.4, 0, 1)
    # ---- air passages: behind the front wheels, rear brake scoops, exhaust cut-outs
    wt = curve([(.50, .560), (.70, .635), (1.0, .655)]); wb = curve([(.50, .13), (1.0, .13)]); wx = curve([(.10, .60), (.30, .60), (.48, .665), (.66, .80)]); wzf = curve([(.45, .90), (.62, .835), (.80, .80), (1.0, .80)])
    sl = curve([(-.95, .560), (-.75, .600), (-.45, .710), (-.28, .765)])
    def holes(x, y, z):
        w = smax(smax(smax(x-.945, wx(y)-x, .03), wzf(x)-z, .04), smax(y-wt(x), .135-y, .03), .04)
        i = smax(smax(smax(y-.790+.03*(x+.9), sl(x)-y, .035), curve([(-.98, .76), (-.70, .795), (-.45, .86), (-.3, .93)])(x)-z, .04), np.maximum(-.90-x, x+.2), .03)
        e = smax(smax(np.abs(x+.60)-.185+.25*np.maximum(y-.17, 0), y-.255, .04), .80-z, .03)
        return np.minimum.reduce([w, i, e])
    def ram(x, y, z): return np.maximum(slab(np.abs(z), y-rs(x)+.032, .098, .019, .016), np.maximum(-.62-x, x+.08))
    rs = curve([(-1.0, 1.03), (-.75, 1.135), (-.45, 1.192), (-.20, 1.196)])
    def mod(d, x, y, z):
        a = smax(np.abs(z)-.125, y-rs(x), .03); a = np.maximum(a, np.maximum(-1.05-x, x+.22+.6*(y-1.18))); d = smin(d, a, .035)
        return smax(smax(d, -holes(x, y, z), .012), -ram(x, y, z), .006)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .08+.04*ease(.8, 1.6, x), nose=.075, tail=.04, bottom=.035, roof=.11, join=.05), mod=mod, tris=(50000, 7600, 1900), step=(.0105, .015, .022))
    B = c.body; up = np.array([0, 1., 0]); az = lambda P: np.abs(P[:, 2]); hol = lambda P: holes(P[:, 0], P[:, 1], az(P)); out = lambda F, d=.012: (lambda P: np.maximum(F(P), d-hol(P))); fine = c.lod < 2; L0 = c.lod == 0
    if L0: c.skin.refine(lambda P: np.minimum(np.abs(np.hypot(P[:, 0]-h['xf'], P[:, 1]-h['rf'])-.479), np.abs(np.hypot(P[:, 0]-h['xr'], P[:, 1]-h['rr'])-.479))-.030+9*(az(P) < .8), .018)
    if L0: c.skin.refine(lambda P: np.maximum(np.abs(c.base.val(P)+hol(P))-.014, hol(P)-.03), .015)
    void = lambda P: np.maximum(c.base.val(P)+hol(P), hol(P)-.03); c.region(void, 'ductw', 'dark'); c.skin.snap('ductw', lambda P: c.base.val(P)+hol(P)); c.skin.lip(hol, c.base, ('ductw', 'ramw')); c.region(lambda P: np.maximum(ram(P[:, 0], P[:, 1], P[:, 2])-.003, 1.0-P[:, 1]), 'ramw', 'dark')
    # ---- glass
    ws = poly([(.525, -.2), (.515, .30), (.47, .54), (.395, .665), (-.015, .515), (-.055, .30), (-.065, -.2)], .035); c.glass(c.top(ws, .80), 'ws', frame=.018); c.region(c.top(lambda u, v: np.maximum(ws(u, v)+.002, u-.125+.10*v*v), .8), 'strip', 'paint2', on=['ws'])
    dlo = poly([(.27, .880), (.10, .975), (-.07, 1.052), (-.38, 1.086), (-.72, 1.056), (-1.02, .978), (-1.20, .900), (-1.05, .872), (-.4, .858)], .03); bp = stroke([(-.60, 1.2), (-.67, .8)], .045, False)
    c.region(c.side(lambda u, v: dlo(u, v)-.014, .30), 'dlo_f', 'gloss'); c.sink(c.side(minus(dlo, bp), .30), 'dlo', 'glass', .003 if L0 else .001, .0012, 'rubber', on=['dlo_f'])
    rg = poly([(-.82, -.2), (-.82, .40), (-.90, .465), (-1.36, .40), (-1.45, .30), (-1.46, -.2)], .045); c.glass(c.top(rg, .85), 'rg', 'privacy', frame=.018)
    # ---- openings
    gr = c.grille if fine else (lambda F, n, *a, on=None, **k: c.region(F, n, 'dark', on))
    c.arch(0, .386, lip=.05); c.arch(1, .396, lip=.05)
    mouth = poly([(-.1, .335), (.10, .435), (.50, .478), (.605, .445), (.665, .25), (.60, .165), (-.1, .165)], .025); gr(c.front(mouth, 1.7), 'mouth', mesh_mat('hex', .026, .0045), 'front', depth=.20, inset=.075, r=.008)
    duct = poly([(.735, .420), (.875, .450), (.900, .27), (.85, .165), (.725, .165)], .025); gr(c.front(duct, 1.6), 'duct', mesh_mat('sq', .020, .0035), 'front', depth=.16, inset=.09, r=.007)
    hx0, hx1 = 1.02, 1.74; hz0 = curve([(1.02, .318), (1.74, .262)]); hz1 = curve([(1.02, .520), (1.20, .535), (1.74, .43)])
    hv = poly([(1.02, .318), (1.02, .500), (1.12, .535), (1.60, .465), (1.735, .405), (1.745, .262)], .025); gr(c.top(hv, .5), 'hoodv', mesh_mat('hex', .016, .003), 'top', depth=.10, inset=.075, r=.005)
    fv = poly([(1.215, .775), (1.215, .905), (1.545, .905), (1.560, .775)], .025); gr(c.top(fv, .6), 'fendv', mesh_mat('hole', .010, .006), 'top', depth=.045, inset=.040, r=.004)
    rear = poly([(-.1, .800), (.52, .800), (.585, .635), (.535, .455), (-.1, .455)], .03); gr(c.rear(rear, -1.7), 'rear', mesh_mat('hex', .026, .0045), 'rear', depth=.10, inset=.03, r=.006)
    rv = poly([(.675, .20), (.905, .235), (.930, .50), (.735, .515), (.655, .40)], .03); gr(c.rear(rv, -1.6), 'rearv', mesh_mat('sq', .022, .0035), 'rear', depth=.08, inset=.03, r=.006)
    # ---- lamps: projectors inboard, three slashes outboard
    head = poly([(.530, .515), (.545, .585), (.70, .650), (.885, .712), (.935, .690), (.920, .610), (.80, .545), (.62, .512)], .022); c.lamp(c.front(head, 1.5), 'head', .095, (-1, 0, .12), lens='lens')
    tl = poly([(.640, .640), (.668, .815), (.930, .835), (.935, .700), (.80, .632)], .018); c.lamp(c.rear(tl, -1.7), 'tail', .045, (1, 0, 0), lens='lensR')
    c.region(c.rear(poly([(-.1, .842), (.95, .858), (.975, .72), (.93, .615), (.60, .612), (-.1, .612)], .02), -1.80), 'band', 'gloss', on=['paint'])
    # ---- livery and raw carbon
    cl = curve([(-2.4, .435), (-2.0, .420), (-1.80, .33), (-1.0, .215), (.4, .200), (1.0, .185), (2.0, .150), (2.5, .145)]); c.region(lambda P: P[:, 1]-cl(P[:, 0]), 'lower', 'carbon', on=['paint']); c.region(lambda P: P[:, 1]-.112, 'floor', 'dark', on=['lower', 'paint'])
    pil = poly([(.17, .84), (-.02, 1.0), (-.10, 1.2), (.0, 1.2), (.2, .98), (.45, .84)], .01)
    for i, (u, w) in enumerate(((.110, .085), (.225, .022))): c.region(out(c.side(poly([(u-.115, .200), (u+w*1.35-.115, .200), (u+w+.10, .79), (u+.10, .79)]), .5)), f'sl{i}', 'paint2', on=['paint'])
    for sg in (1, -1): c.region(c.side(circle(-.285, .545, .172), .5, sg), f'disc{sg}', 'paint2', on=['paint']); c.skin.fine(f'disc{sg}', (.016, .022, .045)[c.lod]); c.region(c.side(numeral(NUM, -.285, .545, .175, sg), .5, sg), f'num{sg}', 'gloss', on=[f'disc{sg}'])
    c.region(c.top(circle(-.40, .315, .125), .9, True), 'discr', 'paint2', on=['paint']); c.skin.fine('discr', (.016, .022, .045)[c.lod]); c.region(c.top(lambda u, v: numeral(NUM, .315, -.40, .125)(v, u), .9, True), 'numr', 'gloss', on=['discr'])
    # ---- shut lines
    if fine:
        g = lambda F, **k: c.gap(out(F), **k); g(c.side(stroke([(.395, .86), (.42, .72), (.415, .50), (.36, .29), (.24, .225), (-.38, .225), (-.60, .33), (-.665, .56), (-.655, .72), (-.70, .87)]), .4), on=None)
        g(c.top(stroke([(.585, -.1), (.580, .36), (.535, .62), (.50, .72), (.50, .795)]), .5)); g(c.side(stroke([(.500, .815), (.505, .765), (.56, .700), (.66, .668), (.80, .650)]), .5)); g(c.top(stroke([(.56, .605), (1.0, .615), (1.6, .600), (2.0, .53), (2.17, .44), (2.20, -.1)]), .4)); g(c.side(stroke([(1.765, .50), (1.86, .60), (2.02, .655)]), .4))
        g(c.top(stroke([(-1.56, -.1), (-1.555, .38), (-1.50, .56), (-1.30, .66), (-1.12, .70)]), .7)); g(c.side(stroke([(-1.70, .50), (-1.80, .62), (-1.95, .72)]), .4))
    # ---- wing on swan necks
    q0 = np.linspace(0, 1, (16, 7, 4)[c.lod]); sec = lambda q: 1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4
    foil = lambda x, y, ch, t, a, cam=.20: [(x+ch*(.5-u)*math.cos(a)-w*math.sin(a), y+w*math.cos(a)-ch*(.5-u)*math.sin(a)) for u, w in [(q, t*sec(q)*1.6-cam*ch*q*(1-q)*2) for q in q0]+[(q, -t*.55*sec(q)*1.6-cam*ch*q*(1-q)*2) for q in q0[::-1][1:-1]]]
    wz = np.linspace(-.93, .93, (25, 9, 5)[c.lod]); dip = lambda z: -.022*(1-ease(.25, .62, np.abs(z))); c.loft('carbon', [[(a, b, z) for a, b in foil(-2.165, 1.255+dip(z), .31, .036, -.10)] for z in wz], False, 2, crease=50); c.loft('carbon', [[(a, b, z) for a, b in foil(-2.345, 1.318+dip(z), .10, .012, -.42, .1)] for z in wz], False, 2, crease=50)
    ep = smooth_pts([(-1.975, 1.205), (-1.98, 1.292), (-2.00, 1.312), (-2.20, 1.352), (-2.39, 1.390), (-2.420, 1.375), (-2.425, 1.20), (-2.405, 1.165), (-2.33, 1.120), (-2.10, 1.118), (-2.0, 1.150)], (4, 2, 1)[c.lod], True); c.extrude('carbon', [(x, y, .930) for x, y in ep], (0, 0, .008), lod=2, bevel=.002)
    sn = np.array(smooth_pts([(-1.60, .885), (-1.615, 1.03), (-1.70, 1.18), (-1.86, 1.292), (-2.01, 1.305), (-2.125, 1.250)], (7, 4, 2)[c.lod])); w = np.interp(np.linspace(0, 1, len(sn)), [0, .3, .7, 1], [.085, .060, .040, .045]); t = np.gradient(sn, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nn = np.stack([-t[:, 1], t[:, 0]], 1); a = sn+nn*w[:, None]/1.6; b = sn-nn*w[:, None]/1.6
    c.extrude('carbon', [(x, y, .38) for x, y in a]+[(x, y, .38) for x, y in b[::-1]], (0, 0, .014), lod=2, bevel=.003)
    # ---- splitter, side skirts, diffuser
    o = smooth_pts([(1.76, 1.005), (1.95, .995), (2.14, .93), (2.32, .76), (2.44, .50), (2.515, .22), (2.535, 0)], (8, 4, 2)[c.lod]).tolist(); c.extrude('carbon', [(x, .066, z) for x, z in o]+[(x, .066, -z) for x, z in o[::-1][1:]], (0, .014, 0), False, 2, .003)
    c.extrude('carbon', [(.90, .070, .84), (.92, .070, 1.000), (.75, .070, 1.030), (-.78, .070, 1.030), (-.915, .070, 1.030), (-.915, .070, .84)], (0, .013, 0), lod=2)
    dz = np.linspace(-.70, .70, 2); dx = np.linspace(0, 1, (12, 6, 3)[c.lod]); dl = [(-1.62-.70*u, .098+.225*u**1.35) for u in dx]; c.loft('carbon', [[(x, y, z) for x, y in dl]+[(x-.002, y+.012, z) for x, y in dl[::-1]] for z in dz], False, 2, crease=30)
    if not fine: return
    for z in (.13, .32, .51, .692): c.extrude('carbon', [(-1.60, .075, z), (-2.18, .085, z), (-2.34, .16, z), (-2.36, .345, z), (-2.30, .345, z)]+[(x, y+.004, z) for x, y in dl[::-1][2:-1]], (0, 0, .008), lod=1)
    def on_front(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p-n*d
    def on_rear(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p-n*d
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.5, z), (0, -1, 0)); return p-n*d
    def on_side(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p-n*d
    # louvre blades: leading edge low, trailing edge flush, so hot air leaves backwards
    def louvre(x, z0, z1, ch, dep, mat, lod=1):
        e = [on_top(x+ch/2, z) for z in (z0, z1)]+[on_top(x-ch/2, z) for z in (z0, z1)]; S = []
        for k, z in enumerate(np.linspace(z0, z1, 5 if L0 else 2)): a, b = on_top(x+ch/2, z, .004), on_top(x-ch/2, z, dep); m = (a+b)/2+up*.006; S.append([a, m, b, b-up*.004, m-up*.0045, a-up*.004])
        c.loft(mat, S, lod=lod, crease=25)
    for x in np.arange(1.075, 1.72, .083): louvre(x, hz0(x)+.004, min(hz1(x), .515+.10*(1.12-x) if x > 1.12 else .52)-.012, .080, .038, 'carbon')
    for x in np.arange(1.250, 1.55, .054): louvre(x, .784, .897, .050, .026, 'paint')
    for y in (.235, .335, .435, .535): x = float(wx(y)); c.extrude('carbon', [(x-.02, y, .80), (.93, y+.015, .80), (.93, y+.015, .945), (x+.06, y+.004, .905), (x-.02, y, .87)], (0, .006, 0), lod=1)
    # ---- lamp internals
    for z, y in ((.600, .552), (.695, .592)): p = on_front(z, y, .040); c.projector(p, (.98, -.02, .16), .0275, lod=1 if z < .65 else 0)
    for L in ([(.660, .533), (.765, .553), (.862, .602), (.918, .690)], [(.770, .594), (.818, .616), (.850, .650), (.862, .692)]): c.tube('drl', [on_front(*q, .014) for q in L], [.004, .0075, .0085, .003], 8, lod=1, flat=.8)
    c.tube('amber', [on_front(.905, .640, .020), on_front(.915, .682, .018)], .004, 6)
    for L in ([(.668, .662), (.780, .668), (.872, .706), (.908, .800)], [(.690, .735), (.770, .738), (.826, .762), (.846, .808)]): L = [on_rear(*q, .015) for q in L]; c.tube('tail', L, [.005, .010, .012, .005], 8, lod=1, flat=.8); c.tube('brake', [p+np.array([.010, .024, -.006]) for p in L], [.004, .007, .008, .003], 8, lod=1)
    c.tube('amber', [on_rear(.893, .735, .02), on_rear(.905, .800, .02)], .006, 6)
    # ---- side-exit exhausts: two stacked pairs in the sill
    for x in (-.535, -.660): c.exhaust((x, .180, .990), .050, .20, d=(-.38, -.05, 1), mat='alu')
    c.extrude('gunmetal', [(-.43, .118, .885), (-.77, .118, .885), (-.77, .245, .885), (-.43, .245, .885)], (0, 0, .006), lod=1)
    # ---- mirrors
    def mir(x, y, z): u = x-.33; v = y-.985-.06*(z-.93); w = z-.930; b = (np.abs(u/.070)**2.8+np.abs(v/.056)**2.8+np.abs(w/.112)**3.2)**(1/3)-1; return smax(b*.05, (.300+.2*w)-x, .010)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('carbon', V[:, 0] > -9)], mir, (.22, .90, .79), (.43, 1.06, 1.07), .0055, tris=2600)
    c.loft('refl', [[(.302+.2*(z-.930)-.005, .985+.06*(z-.93)+.038*k*(1-(abs(z-.930)/.099)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.834, 1.026, 13)], caps=False, closed=False)
    c.tube('carbon', [(.40, .862, .735), (.375, .92, .82), (.345, .965, .87)], .009, 8, lod=1, flat=2.)
    # ---- dive planes
    for y0, x0, x1, wd in ((.300, 2.205, 1.86, .075), (.445, 2.160, 1.83, .062)):
        S = []
        for t in np.linspace(0, 1, 9 if L0 else 4): x = x0+(x1-x0)*t; y = y0+.085*t**1.7; p = on_side(x, y, .006); w = wd*(.25+.75*min(1, t/.45)**.7); q = p+np.array([-.012, .006*t, w]); S.append([p, q, q-up*.005, p-up*.005]); 
        c.loft('carbon', S, lod=1, crease=30)
    if not L0: return
    # ---- racing hardware: tow loops, dry-break fuelling, pins, aerials, wiper, splitter stays, jacks, window ties
    loop_ = lambda p, d: c.tube('reflR', [p, p+d*.035+np.array([0, .032, 0]), p+d*.075, p+d*.035-np.array([0, .032, 0]), p], .0065, 8, sym=False)
    loop_(on_front(.50, .215)+np.array([.004, 0, 0]), np.array([1., 0, 0])); loop_(np.array([-2.150, .40, -.60]), np.array([-1., 0, 0]))
    for x in (-.985, -1.085):
        p, n = B.hit((x, .845, -2), (0, 0, 1)); c.lathe('alu', [(.044, -.004), (.044, .004), (.039, .007), (.034, .004), (.033, -.012)], p, n, 32, False); c.lathe('gunmetal', [(.033, -.008), (.012, -.010), (.010, .001), (.0005, .002)], p, n, 28, False)
        for a in np.arange(6)*math.pi/3: u = np.cross(n, up); v = np.cross(n, u); c.lathe('chrome', [(.0028, .003), (.0024, .0065), (.0003, .007)], p+n*.002+(u*math.cos(a)+v*math.sin(a))*.0405, n, 8, False)
    for x, z in ((2.08, .40), (.70, .50)): p, n = B.hit((x, 1.5, z), (0, -1, 0)); c.lathe('alu', [(.018, -.001), (.018, .0018), (.006, .0025), (.005, .012), (.0005, .013)], p, n, 20)
    for x, z in ((-.62, -.30), (-.72, .22)): p = on_top(x, z); c.lathe('rubber', [(.013, -.004), (.012, .010), (.004, .014)], p, up, 14, False); c.tube('gloss', [p+up*.01, p+np.array([-.045, .16, 0])], [.0022, .0011], 6, False, soft=False)
    for z in (.27, .56): a = on_front(z, .150, .02); c.tube('alu', [a+np.array([0, .035, 0]), a+np.array([.085, -.072, 0])], .0045, 8, soft=False)
    on_ws = lambda x, z: on_top(x, z, -.012); c.tube('trim', [on_ws(.51, -.03), on_ws(.38, -.04), on_ws(.24, -.05), on_ws(.12, -.055)], [.008, .007, .005, .003], 6, False); c.tube('rubber', [on_ws(.45, -.055)-up*.006, on_ws(.28, -.065)-up*.006, on_ws(.09, -.07)-up*.006], .004, 5, False)
    for x, y in ((.18, .895), (-.02, .885), (-.25, .878), (-.48, .876), (-.10, 1.020), (-.36, 1.063), (-.52, 1.055)): p, n = B.hit((x, y, 2), (0, 0, -1)); c.lathe('alu', [(.0045, -.001), (.004, .0015), (.0003, .002)], p, n, 10)
    p, n = B.hit((.12, 1.6, 0), (0, -1, 0)); p, n = B.hit((.045, 1.6, 0), (0, -1, 0)); r = np.array([0, 0, -1.]); c.text('gloss', 'CORVANE', p+n*.0015, -r*-1, np.cross(n, r), .048, .0012, space=.10, stretch=1.1)
    p, n = B.hit((-3, .868, 0), (1, 0, 0)); c.text('paint2', 'TALON GTR', p+n*.004, (0, 0, 1), up, .030, .002, space=.12, style='oblique')
    p, n = B.hit((2.30, 1.2, 0), (0, -1, 0)); f = np.cross(n, [0, 0, 1.]); f = f if f[0] < 0 else -f; bd = [(-.030, .020), (-.010, .020), (0, -.004), (.010, .020), (.030, .020), (.004, -.030), (-.004, -.030)]; c.extrude('chrome', [p+n*.0005+np.array([0, 0, 1.])*u+f*v for u, v in bd], n*.004, False, 0, .0012)
    for z in np.linspace(-.05, .05, 5): c.lathe('brake', [(.0085, -.004), (.008, 0), (.0005, .002)], on_rear(z, .400)-np.array([.002, 0, 0]), (-1, 0, 0), 12, False)
if __name__ == '__main__': bake('talon', make, dict(bot=.09, head=[2.22, .60, .72], tail=[-2.13, .74, .78], mirror=[.33, .985, .93]))
