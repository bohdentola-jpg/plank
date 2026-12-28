"""Tessaro Cuneo 12: mid-engined twelve-cylinder wedge, 1986.  python3 bake/cars/cuneo.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
from scipy.ndimage import gaussian_filter1d
UP = np.array([0, 1., 0]); az = np.abs
sh = curve([(-2.1, .766), (-1.22, .748), (-.3, .688), (.6, .612), (1.28, .548), (1.8, .492), (2.2, .452)])      # one straight wedge line from the nose to the tail
cu = curve([(-.72, .716), (-.2, .672), (.50, .612)]); cl = curve([(-.72, .385), (-.2, .470), (.50, .585)])      # upper and lower edge of the channel in the door
DX = -.640                                                                                                        # where the channel dives into the intake
DEEP = [1.]
def channel(x, y): return DEEP[0]*.100*ease(.52, -.60, x)**.8*ease(DX-.034, DX+.004, x)*ease(cu(x)+.012, cu(x)-.034, y)*ease(cl(x)-.004, cl(x)+.085, y)
def form(c):
    """flat planes meeting on tight creases"""
    DEEP[0] = (1., .85, .3)[c.lod]
    X = [-2.02, -1.62, -1.22, -.70, -.20, .40, .90, 1.28, 1.65, 2.18]
    side0 = Grid(X, [.12, .30, .48, .64, .80, .95], [
        [.80, .87, .90, .88, .865, .86, .86, .85, .83, .76],
        [.885, .960, .990, .940, .905, .900, .905, .915, .895, .83],
        [.905, .980, 1.004, .945, .895, .888, .905, .930, .905, .85],
        [.900, .970, .994, .930, .872, .862, .885, .915, .890, .84],
        [.855, .915, .935, .872, .815, .805, .835, .865, .840, .80],
        [.77, .82, .835, .78, .73, .72, .75, .78, .76, .72]], .03)
    def side(x, y):
        fl = sum(w*ease(R+.17, R+.004, np.hypot(x-xw, y-yw)) for xw, yw, R, w in ((1.28, .325, .364, .010), (-1.22, .345, .388, .010)))*ease(.72, .60, y)
        return side0(x, y)+fl+ridge(y-sh(x), .026, .07, .26, .004)*ease(2.16, 1.9, x)-channel(x, y)
    top0 = Grid([-2.02, -1.62, -1.22, -.70, 0, .50, 1.06, 1.28, 1.60, 1.90, 2.18], [0, .35, .58, .78, .95], [
        [.846, .856, .866, .85, .80, .775, .738, .688, .612, .540, .470],
        [.846, .856, .866, .85, .80, .775, .736, .687, .611, .538, .467],
        [.846, .858, .872, .85, .795, .770, .736, .700, .620, .540, .463],
        [.843, .864, .886, .85, .785, .762, .748, .734, .650, .548, .458],
        [.826, .850, .872, .83, .768, .745, .734, .722, .636, .534, .448]], .025)
    top = lambda x, z: top0(x, z)+ridge(z-(.600-.13*ease(1.0, 2.1, x)), .007, .05, .16, .006)*ease(1.0, 1.2, x)*ease(2.12, 1.8, x)
    nx = np.array([2.180, 2.168, 2.128, 2.045, 1.895]); nose = Grid([.10, .20, .30, .38, .455, .52, .62], [0, .35, .62, .82, .95], [[a-.190, a-.105, a-.052, a-.016, a, a-.030, a-.12] for a in nx], .016)
    tx = np.array([-2.020, -2.014, -1.990, -1.940, -1.83]); tail = Grid([.12, .28, .42, .54, .66, .80, .90, 1.10], [0, .40, .66, .84, .97], [[a+.250, a+.085, a+.012, a, a+.010, a-.006, a-.012, a-.012] for a in tx], .014)
    gx = [-1.9, -1.5, -1.15, -.8, -.4, 0, .4, .8, 1.12]; g0 = np.array([.46, .56, .655, .735, .778, .790, .785, .742, .66])
    gside = Grid(gx, [.74, .88, .99, 1.10], [g0, g0-.060, g0-.130, g0-.215], .025)
    r0 = np.array([.70, .800, .905, .980, 1.045, 1.084, 1.090, 1.060, .957, .850, .744, .66, .52])
    roof = Grid([-2.05, -1.62, -1.24, -.90, -.56, -.28, -.02, .18, .50, .80, 1.06, 1.25, 1.55], [0, .28, .45, .60], [r0, r0-.004, r0-np.array([.014]*7+[.016, .020, .026, .032, .036, .04]), r0-np.array([.045]*7+[.050, .058, .068, .078, .085, .09])], .025)
    bottom = lambda x, z: .125+.11*np.clip((-x-1.50)/.5, 0, 1)**1.3+.015*np.clip((x-1.7)/.5, 0, 1)
    c.bot = bottom
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .045+.015*ease(.9, 1.5, x), nose=.030, tail=.026, bottom=.04, roof=.062, join=.035), tris=(38000, 7000, 1500))
    c.body.side0 = lambda x, y: side(x, y)+channel(x, y)
    if c.lod: k = c.skin; v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=(0, .15, .40)[c.lod], agg=4); v = c.body.project(v.astype(float), 4); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
def outline(sig, *arcs):
    """closed shape from smooth arcs, its corners rounded by about 1.5 sig; mirrored shapes simply run past z = 0"""
    P = np.concatenate([smooth_pts(a, 16) if len(a) > 2 else np.array(a, float) for a in arcs]); P = np.concatenate([P, P[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(d[-1]/.004); t = np.arange(n)/n*d[-1]; Q = np.stack([np.interp(t, d, P[:, k]) for k in (0, 1)], 1); Q = gaussian_filter1d(Q, sig/.004, axis=0, mode='wrap'); return Q[::2]
def sweep(c, mat, P, N, prof, scale=None, lod=1, sym=True):
    """bar with cross-section prof [(out, up), ...] along points P with outward directions N"""
    P = np.array(P); N = np.array(N); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = N-T*(N*T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; U = np.cross(T, N); U *= np.sign(U[:, 1:2]); s = np.ones(len(P)) if scale is None else scale
    return c.loft(mat, [[p+(n*a+u*b)*k for a, b in prof] for p, n, u, k in zip(P, N, U, s)], sym, lod, crease=50)
def make(c):
    form(c); B = c.body; h = c.h; hi = c.lod == 0
    S = lambda x, y: B.hit((x, y, 2), (0, 0, -1)); T = lambda x, z: B.hit((x, 1.6, z), (0, -1, 0)); FR = lambda z, y: B.hit((3, y, z), (-1, 0, 0)); RR = lambda z, y: B.hit((-3, y, z), (1, 0, 0))
    if c.lod < 2:   # denser skin where the channel folds, with edges laid along its rim
        for i, (a, b, x0, x1, q) in enumerate(((.012, -.036, DX-.05, .50, .016), (-.036, -.40, DX-.05, .45, .026))): c.region(c.side(lambda u, v: np.maximum.reduce([v-cu(u)-a, cu(u)+b-v, x0-u, u-x1, cl(u)-.02-v]), .5), f'ch{i}', 'paint'); c.skin.fine(f'ch{i}', q*(1, 3)[c.lod])
        if hi: c.region(c.rear(rrect(.28, .500, 1.10, .075, .02), -1.8), 'txt', 'paint'); c.skin.fine('txt', .014)
        PN = ['paint', 'ch0', 'ch1', 'txt']
    else: PN = ['paint']
    # ---- glass: flat panes bonded in black; the slim pillar between them is blacked out so that screen and side glass read as one visor
    def pane(proj, F, name, w=.018, mat='glass'):
        K = c._true(proj(F), .05); c.region(lambda P: (lambda v, k: v-w*k)(*K(P)), name+'_f', 'gloss'); c.sink(proj(F), name, mat, .002 if hi else .0005, .001, 'rubber', on=[name+'_f'])
    def beside(edge, w, sg):
        e = np.array([S(x, y)[0] for x, y in smooth_pts(edge, 8)]); t = np.gradient(e, axis=0); d = np.cross(t, B.normal(e)); d /= np.linalg.norm(d, axis=1)[:, None]; d *= sg*np.sign(d[:, :1]); return B.project(e+d*w)
    fe = [(.800, .822), (.580, .900), (.360, .974), (.180, 1.022)]; q3 = beside(fe, .062, 1); q3 = q3[(q3[:, 0] > .24) & (q3[:, 0] < .93)]
    base = len(c.skin.names); ws = poly(outline(.012, [(1.045, -.27), (1.054, 0), (1.045, .26), (1.020, .46), (.992, .560)], [(a, b) for a, b in q3[::3, [0, 2]]], [(.205, .46), (.185, .24), (.180, -.3)]))
    dlo = poly(outline(.008, fe+[(-.02, 1.036), (-.24, 1.034), (-.40, 1.016)], [(-.415, 1.006), (-.575, .832)], [(-.565, .822), (-.10, .806), (.35, .798), (.785, .800)])); kw = c._true(c.top(ws, .70), .6); kd = c._true(c.side(dlo, .40), .6)
    def visor(P): a, i = kw(P); b, j = kd(P); return np.where(P[:, 0] > .02, smin(a/np.maximum(i, .35), b/np.maximum(j, .35), .02+.17*ease(.17, .34, P[:, 0])*ease(1.02, .88, P[:, 0])), 1.)-.016
    c.region(visor, 'visor', 'gloss'); pane(lambda F: c.top(F, .70), ws, 'ws'); pane(lambda F: c.side(F, .40), dlo, 'dlo', .014)
    c.arch(0, .364, lip=.05); c.arch(1, .388, lip=.05)
    raw = lambda P: az(P[:, 2])-(B.side0(P[:, 0], P[:, 1])-.016)      # below zero on the walls of the channel
    # ---- nose: smoked band with the driving lamps, low intake, corner ducts
    band = poly([(-.2, .438), (.90, .432), (1.1, .432), (1.1, .374), (.90, .374), (-.2, .370)], .004); c.region(c.front(band, 1.80), 'band', 'gloss')
    if c.lod < 2: c.sink(c.front(rrect(0, .404, .92, .034, .006), 1.8), 'slit', 'dark', .03, .0015, 'gloss', on=['band'])
    la = poly([(.505, .427), (.775, .425), (.775, .379), (.520, .380)], .006); lb = poly([(.790, .425), (.905, .423), (.905, .380), (.790, .379)], .006)
    if c.lod < 2: c.lamp(c.front(la, 1.8), 'head', .055, (-1, 0, -.10), lens='lens', on=['band']); c.lamp(c.front(lb, 1.6), 'turn', .020, (-1, 0, -.4), 'amber', 'lens', on=['band'])
    else: c.region(c.front(la, 1.8), 'head', 'refl', on=['band']); c.region(c.front(lb, 1.6), 'turn', 'amber', on=['band'])
    low = poly([(-.2, .318), (.60, .318), (.655, .300), (.625, .200), (.58, .188), (-.2, .188)], .014); c.grille(c.front(low, 1.7), 'low', mesh_mat('sq', .020, .0032), 'front', depth=.14, inset=.045, r=.005)
    dc = poly([(.700, .318), (.865, .318), (.850, .200), (.690, .200)], .014); c.grille(c.front(dc, 1.6), 'dc', slats(.040, .010, 0) if hi else mesh_mat('bar', .040, .010), 'front', 'gloss', depth=.10, inset=.022, r=.004)
    ev = poly([(1.215, -.2), (1.215, .33), (1.235, .355), (1.385, .325), (1.400, .30), (1.400, -.2)], .012); c.grille(c.top(ev, .5), 'ev', (lambda u, v: az(np.mod(u-1.215, .037)-.0185)-.0085) if hi else 'mesh-{}-vbar-370-170', 'top', 'trim', depth=.07, inset=.010, r=.003)
    # ---- door channel: mouth of the engine intake at its deep end, and the black line that leads into it
    if c.lod < 2: c.sink(lambda P: np.maximum.reduce([raw(P), P[:, 0]-(DX+.004), DX-.060-P[:, 0], .40-P[:, 1], P[:, 1]-.735]), 'intake', 'mesh-f-hex-200-36', .050, .002, 'gloss', push=(-1, 0, 0))
    else: c.region(lambda P: np.maximum.reduce([raw(P), P[:, 0]-(DX+.03), DX-.060-P[:, 0], .40-P[:, 1], P[:, 1]-.735]), 'intake', 'dark')
    c.region(c.side(lambda u, v: np.maximum.reduce([az(v-sh(u)+.022)-.0085, np.minimum(.46-u, u-DX+.055), u-2.3]), .5), 'line', 'trim', on=PN)
    # ---- engine cover well, deck mesh, blacked-out sail vents
    LW = curve([(-1.6, .40), (-.6, .465)]); well = lambda u, v: np.maximum.reduce([az(v)-LW(u), az(u+1.075)-.445]); c.sink(c.top(well, .7), 'well', 'dark', .050 if hi else .02, .003, 'gloss')
    dm = poly([(-1.600, -.3), (-1.600, .47), (-1.625, .50), (-1.905, .50), (-1.930, .47), (-1.930, -.3)], .02); c.grille(c.top(dm, .7), 'dm', mesh_mat('hex', .018, .0034), 'top', depth=.05, inset=.012, r=.003)
    sv = poly([(-.500, 1.004), (-.92, .936), (-.99, .905), (-.668, .872)], .012); c.grille(c.side(sv, .585), 'sv', slats(.036, .017, 1.0) if hi else mesh_mat('vbar', .036, .017), 'side', 'gloss', depth=.045, inset=.008, r=.003)
    # ---- tail: flat black panel with two slim rows of lamps
    tp = poly([(-.2, .772), (.90, .768), (.95, .760), (.95, .588), (.90, .580), (-.2, .580)], .010); c.region(c.rear(tp, -1.62), 'tpan', 'trim')
    rows = [(.722, .756, .930), (.592, .626, .740)]; amb = poly([(.752, .626), (.930, .626), (.930, .592), (.752, .592)], .005)
    for i, (y0, y1, z1) in enumerate(rows):
        q = poly([(.350, y0), (.350+.02*(1-2*i), y1), (z1, y1), (z1, y0)], .005)
        if hi: c.lamp(c.rear(q, -1.6), f'tl{i}', .030, (1, 0, 0), 'bezel', 'lensR', on=['tpan'])
        else: c.region(c.rear(q, -1.6), f'tl{i}', 'tail', on=['tpan'])
    if hi: c.lamp(c.rear(amb, -1.6), 'ta', .020, (1, 0, 0), 'amber', 'lensA', on=['tpan'])
    else: c.region(c.rear(amb, -1.6), 'ta', 'amber', on=['tpan'])
    if c.lod == 2: c.region(c.rear(rrect(0, .675, .42, .11, .01), -1.6), 'pl', 'plate', on=['tpan'])
    df = poly([(-.2, .415), (.52, .415), (.585, .385), (.66, .20), (.66, 0), (-.2, 0)], .015); c.region(c.rear(df, -1.55), 'diff', 'trim')
    # ---- shut lines
    on = list(PN)
    def seam(F):
        if hi: n = f'band{len(c.post)}'; c.region(lambda P: F(P)-.008, n, 'paint', on=PN); c.skin.fine(n, .028); on.append(n)
        c.gap(F, on=on+['line'])
    seam(c.side(stroke([(.905, .790), (.930, .66), (.925, .46), (.878, .315), (.825, .243), (.72, .222), (.45, .220), (-.20, .220), (-.36, .222), (-.465, .246), (-.525, .335), (-.555, .46), (-.566, .62), (-.560, .83)], 0, True), .4))
    seam(c.top(stroke([(1.095, -.2), (1.100, .30), (1.080, .56), (1.060, .690), (1.13, .705), (1.55, .640), (1.90, .560), (2.055, .46), (2.095, .25), (2.105, 0), (2.095, -.25)]), .35))
    if c.lod < 2: seam(c.top(loop([(1.600, .335), (1.600, .580), (1.835, .535), (1.835, .310)], .02), .35))      # lids of the pop-up lamps
    seam(c.top(stroke([(-.640, -.2), (-.640, .50), (-.665, .560), (-.80, .620), (-1.30, .655), (-1.90, .665), (-2.10, .665)]), .79))
    if hi: seam(c.side(lambda u, v: az(rrect(-1.02, .800, .13, .085, .018, .02)(u, v)), .4, signed=-1)); seam(c.side(stroke([(1.63, .455), (1.80, .478), (1.98, .470)]), .5)) if 0 else None
    if hi: c.sink(c.side(rrect(-.470, .758, .105, .026, .008, .03), .4), 'hd', 'dark', .016, .003, 'gloss', on=on)
    # ---- black sills and floor
    if c.lod < 2: c.region(c.side(inter(lambda u, v: v-.196, lambda u, v: az(u-.02)-1.02), .5), 'sill', 'trim', on=on)
    c.region(lambda P: np.maximum(P[:, 1]-.178, 1.55-P[:, 0]), 'chin', 'trim', on=on); c.region(lambda P: P[:, 1]-c.bot(P[:, 0], 0)-(.026-.014*ease(.55, .75, az(P[:, 2]))), 'floor', 'dark', on+['sill', 'diff', 'chin'])
    top = lambda x, z, d=0.: (lambda q: q[0]+q[1]*d)(T(x, z)); rr_ = lambda z, y, d=0.: (lambda q: q[0]-q[1]*d)(RR(z, y)); ff = lambda z, y, d=0.: (lambda q: q[0]-q[1]*d)(FR(z, y))
    # ---- louvres over the engine: blades that rise towards the tail
    n = 9; xs = np.linspace(-.655, -1.505, n+1)
    for i in range(n if c.lod < 2 else 0):
        x0, x1 = xs[i]-.004, xs[i+1]-.016; S_ = []
        for z in np.linspace(-1, 1, 11 if hi else 3): a, b = top(x0, z*(LW(x0)-.006)), top(x1, z*(LW(x1)-.006)); a = a+UP*-.026; b = b+UP*.008; S_.append([a, b, b-UP*.007+(.004, 0, 0), a-UP*.007])
        c.loft('gloss' if 0 else 'trim', S_, False, 1, True, 30)
    if not hi:   # closes the slit between wheel house and skin
        for xw, yw, R in ((h['xf'], h['rf'], .372), (h['xr'], h['rr'], .396)): A = [np.array([xw+R*math.cos(a), yw+R*math.sin(a), 0]) for a in np.linspace(-.35, math.pi+.35, 13)]; c.loft('dark', [[q+[0, 0, .88] for q in A], [q+[0, 0, c._zat(q)-.004] for q in A]], True, 2, False, closed=False)
    if c.lod == 2:
        for x in np.linspace(-.72, -1.44, 5): c.tube('trim', [top(x, z, .0) for z in (-.38, 0, .38)], .020, 6, False, 2, False, False, .5)
    # ---- wing on two blades, with canted end plates
    foil = lambda x, y, ch, t, a, m=16: [(x+ch*(.5-u)*math.cos(a)-w*math.sin(a), y+w*math.cos(a)-ch*(.5-u)*math.sin(a)) for u, w in [(q, t*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.09*ch*q*(1-q)*1.5) for q in np.linspace(0, 1, m)**1.3]+[(q, -t*.55*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.09*ch*q*(1-q)*1.5) for q in np.linspace(1, 0, m)[1:-1]]]
    WX, WY, SP = -1.865, 1.085, .915; c.loft('paint', [[(a, b, z) for a, b in foil(WX-.05*(az(z)/SP)**3, WY-.018*(az(z)/SP)**2, .335-.045*(az(z)/SP)**2, .040, -.085, (16, 8, 4)[c.lod])] for z in np.sin(np.linspace(-1.35, 1.35, (33, 9, 5)[c.lod]))/math.sin(1.35)*SP], False, 2, crease=50)
    ep = [(-1.700, 1.045), (-1.745, 1.108), (-2.045, 1.140), (-2.075, 1.125), (-2.065, 1.020), (-2.02, .985), (-1.76, 1.000)]; c.extrude('trim', [(x, y, SP-.004+(y-1.07)*.20) for x, y in ep], (0, 0, .012), lod=2, bevel=.003)
    c.extrude('trim', [(-1.735, .835, .565), (-1.925, .835, .565), (-1.985, 1.070, .565), (-1.805, 1.070, .565)], (0, 0, .020), lod=2, bevel=.005)
    if hi: c.loft('trim', [[(WX-.05*(az(z)/SP)**3-.158+.022*(az(z)/SP)**2, WY-.018*(az(z)/SP)**2+a, z) for a in (.006, .034)] for z in np.linspace(-SP, SP, 25)], False, 0, False, closed=False)
    if c.lod > 1: c.loft('paint', [[(.64, .872, z), (.69, .905, z), (.64, .945, z), (.565, .945, z), (.565, .872, z)] for z in (.845, 1.02)], lod=2); return
    # ---- lamp internals
    for z in (.560, .625): c.projector(ff(z, .403, .030), (1, 0, .12), .0165)
    for z in (.700, .745): c.bowl(ff(z, .403, .012), (1, 0, .2), .0200, .028)
    c.tube('drl', [ff(z, .4205, .012) for z in np.linspace(.520, .765, 7 if hi else 3)], .0032, 6, lod=1)
    if hi:
        for i, (y0, y1, z1) in enumerate(rows):
            for y, mt, r in (((y0+y1)/2+.008, 'tail', .0052), ((y0+y1)/2-.007, 'brake', .0062)): c.tube(mt, [rr_(z, y, .014) for z in np.linspace(.366, z1-.012, 15)], r, 8, soft=False)
    for y in (.675, .660): c.tube('trim', [rr_(z, y, -.002) for z in np.linspace(.25, .925, 11)], .0035, 6)
    # ---- mirrors: square-shouldered pods on a short foot
    def mir(x, y, z): u = x-.640; v = y-.908-.05*(z-.93); w = z-.930; b = (az(u/.088)**4+az(v/(.047+.10*(u+.05)*-.25))**4+az(w/.112)**5)**(1/4.3)-1; return smax(b*.045, (.578+.20*(z-.93))-x, .010)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('trim', V[:, 1] < .885), ('paint', V[:, 0] > -9)], mir, (.52, .83, .77), (.76, .98, 1.08), .005, tris=3200)
    c.loft('refl', [[(.578+.20*(z-.93)-.004, .908+.05*(z-.93)+.036*k, z) for k in (-1, 1)] for z in np.linspace(.838, 1.020, 9)], caps=False, closed=False)
    c.sdf('trim', lambda x, y, z: np.maximum(np.maximum(np.hypot((x-.665+.10*(z-.78))/2.2, y-.848-.30*(z-.78))-.012, .70-z), z-.90), (.58, .78, .68), (.75, .93, .92), .0045, tris=600)
    # ---- exhausts, diffuser fins, chin lip
    q, _ = RR(.12, .315)
    for z in (.054, .162): c.exhaust((-2.055, .318, z), .0435, .20, (-1, 0, 0), mat='alu')
    for z in (.30, .47): c.extrude('trim', [(-1.70, .185, z), (-2.00, .205, z), (-2.035, .235, z), (-2.02, .385, z), (-1.9, .36, z)], (0, 0, .010), lod=1)
    P = [B.hit((3, .162, z), (-1, 0, 0))[0] for z in (0, .25, .45, .60, .70, .775)]; P = smooth_pts([(p[0], p[2]) for p in P], 5); c.extrude('trim', [(x+.030, .108, z) for x, z in P]+[(x+.030, .108, -z) for x, z in P[::-1][1:]], (0, .018, 0), False, 1, .004)
    # ---- names, plate, badge
    q, nn = RR(0, .675); c.plate((q[0]-.008, .675, 0), 'TS 12 CU', -1, .40, .098, tilt=-.01)
    q, nn = RR(0, .500); c.text('gloss', 'TESSARO', q+nn*.0015, (0, 0, 1), UP, .036, .003, space=1.30, stretch=1.15); q, nn = RR(.62, .500); c.text('gloss', 'Cuneo 12', q+nn*.0015, np.array([0, 0, 1.])-nn*nn[2], UP, .026, .003, style='oblique', space=.10)
    p, nn = T(2.02, 0); c.lathe('chrome', [(.0005, .0045), (.019, .004), (.025, .002), (.026, -.002)], p, nn, 28, False, 0); c.lathe('gloss', [(.0005, .0052), (.016, .0047)], p, nn, 24, False, 0)
    # ---- side markers, single long wiper
    for x, y, mt in ((1.80, .400, 'amber'), (-1.80, .500, 'reflR')): p, nn = S(x, y); t = np.cross(UP, nn); t /= np.linalg.norm(t); u = np.cross(nn, t); c.extrude(mt, [p+t*a+u*b-nn*.004 for a, b in ((-.040, -.010), (.040, -.010), (.040, .010), (-.040, .010))], nn*.009, lod=1, bevel=.002)
    W = lambda x, z, e: (lambda q: q[0]+q[1]*e)(T(x, z)); p, nn = T(1.068, .06); c.lathe('trim', [(.0005, .018), (.013, .016), (.017, .006), (.019, -.004)], p, nn, 24, False)
    c.tube('trim', [p+nn*.012, W(1.03, .02, .014), W(.985, -.20, .016), W(.970, -.32, .013)], [.0075, .0065, .005, .004], 8, False); c.tube('rubber', [W(x, z, .006) for x, z in ((1.035, .02), (1.005, -.16), (.970, -.33), (.925, -.50))], .0045, 6, False)
if __name__ == '__main__': bake('cuneo', make, dict(bot=.12, head=[2.18, .405, .62], tail=[-2.0, .665, .62], mirror=[.70, .90, .93]))
