"""Miravel Cento GT: coach-built front-engined grand tourer, 1964.  python3 bake/cars/cento.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
from scipy.ndimage import gaussian_filter1d
LX, LY, LZ, LR = 1.940, .630, .612, .088      # headlamp centre and radius
UP = np.array([0, 1., 0])
def form(c):
    """the coachwork: one soft solid"""
    side0 = Grid([-2.10, -1.70, -1.20, -.50, .20, .75, 1.22, 1.70, 2.14], [.14, .32, .50, .66, .85, 1.0], [
        [.56, .700, .775, .735, .725, .740, .765, .695, .53],
        [.625, .775, .838, .787, .775, .792, .826, .765, .60],
        [.655, .815, .866, .816, .803, .819, .853, .797, .645],
        [.66, .820, .868, .820, .805, .820, .855, .803, .655],
        [.63, .780, .828, .780, .765, .780, .817, .763, .62],
        [.57, .715, .76, .72, .705, .72, .75, .70, .56]], .06)
    top0 = Grid([-2.10, -1.70, -1.15, -.55, 0, .62, 1.22, 1.70, 1.95, 2.14], [0, .28, .46, .66, .85], [
        [.775, .868, .905, .87, .86, .860, .800, .706, .638, .575],
        [.768, .860, .900, .87, .85, .850, .800, .702, .630, .565],
        [.758, .857, .908, .86, .84, .853, .835, .750, .676, .594],
        [.740, .856, .938, .862, .820, .849, .882, .834, .762, .655],
        [.700, .825, .916, .845, .802, .822, .874, .823, .745, .635]], .055)
    nx = np.array([2.145, 2.095, 1.965, 1.80, 1.57]); nose0 = Grid([.12, .26, .38, .50, .62, .80], [0, .30, .50, .68, .85], [[a-.165, a-.06, a-.010, a, a-.040, a-.165] for a in nx], .06)
    def nose(y, z): r = np.hypot(y-LY, z-LZ); w = ease(.215, .080, r); return nose0(y, z)*(1-w)+w*(LX+.012)
    tail = Grid([.14, .30, .46, .62, .76, .90, 1.10], [0, .35, .58, .74, .88], [
        [-1.90, -2.02, -2.075, -2.095, -2.105, -2.09, -2.04], [-1.88, -2.0, -2.055, -2.075, -2.085, -2.07, -2.02], [-1.80, -1.915, -1.97, -1.99, -2.0, -1.985, -1.935], [-1.66, -1.775, -1.83, -1.85, -1.855, -1.84, -1.79], [-1.44, -1.55, -1.60, -1.62, -1.625, -1.61, -1.56]], .045)
    gx = [-1.9, -1.45, -1.0, -.5, 0, .4, .8, 1.15]; g0 = np.array([.36, .50, .625, .680, .699, .702, .680, .60])
    gside = Grid(gx, [.80, .92, 1.05, 1.17, 1.28], [g0, g0-.032, g0-.088, g0-.165, g0-.25], .05)
    r0 = np.array([.44, .74, .945, 1.085, 1.190, 1.236, 1.225, 1.180, 1.045, .864, .70, .52])
    roof = Grid([-2.0, -1.68, -1.40, -1.08, -.74, -.42, -.18, .04, .32, .62, .88, 1.15], [0, .25, .42, .58], [r0, r0-.010, r0-np.array([.045, .042, .038, .034, .030, .030, .030, .033, .038, .042, .045, .05]), r0-np.array([.11, .10, .092, .085, .08, .078, .078, .082, .088, .092, .10, .11])], .05)
    bottom = lambda x, z: .170+.115*np.clip((-x-1.45)/.65, 0, 1)**1.4+.07*np.clip((x-1.6)/.5, 0, 1)**1.4
    c.shape(side0, top0, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .22+.04*ease(.6, 1.5, x), nose=.16, tail=.10, bottom=.10, roof=.17, join=.09), tris=(54000, 8200, 1800))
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
    # ---- glass, each pane in a slim chrome surround
    trim = lambda F, name, hgt, r=.0018, on=None: c.lift(F, name, 'chrome', hgt, r, on=on) if hi else c.region(F, name, 'chrome', on)
    def pane(proj, F, name, w=.011, mat='glass', post=None):
        K = c._true(proj(F), .04); trim(lambda P: (lambda v, k: v-w*k)(*K(P)), name+'_c', .0045)
        if post: c.region(post, name+'_p', 'chrome', on=[name+'_c'])
        c.sink(proj(F), name, mat, .003 if hi else .0005, .001, 'rubber', on=[name+'_c'])
    edge = [(.452, .884), (.288, .990), (.115, 1.083), (-.05, 1.138), (-.28, 1.163)]   # front edge of the side glass; the windscreen follows it one slim pillar away
    e3 = np.array([S(x, y)[0] for x, y in smooth_pts(edge, 8)[1:21]]); t3 = np.gradient(e3, axis=0); d3 = np.cross(t3, B.normal(e3)); d3 /= np.linalg.norm(d3, axis=1)[:, None]; d3 *= np.sign(d3[:, :1]); q3 = B.project(e3+d3*.052); q3 = q3[(q3[:, 0] > .10) & (q3[:, 0] < .47)]; print('  pillar', q3[[0, -1]].round(3).tolist()) if hi else 0
    ws = poly(outline(.018, [(.590, -.27), (.604, 0), (.597, .22), (.567, .40), (.530, .515)], [(a, b) for a, b in q3[::3, [0, 2]]], [(.060, .36), (.045, .20), (.040, -.3)])); pane(lambda F: c.top(F, .70), ws, 'ws')
    dlo = poly(outline(.014, edge+[(-.55, 1.150), (-.80, 1.090), (-.98, 1.020), (-1.075, .975)], [(-1.06, .966), (-.92, .948), (-.72, .912), (-.50, .890), (-.20, .879), (.10, .876), (.45, .877)])); pane(lambda F: c.side(F, .40), dlo, 'dlo', post=c.side(stroke([(-.505, 1.3), (-.480, .80)], .024, False), .40))
    rg = poly(outline(.022, [(-.795, -.3), (-.80, .22), (-.835, .405)], [(-.87, .425), (-1.10, .415), (-1.30, .385)], [(-1.355, .34), (-1.39, .20), (-1.40, -.3)])); pane(lambda F: c.top(F, .80), rg, 'rg')
    # ---- openings
    c.arch(0, .366, lip=.05); c.arch(1, .366, lip=.05)
    mouth = poly(outline(.022, [(-.2, .5215), (0, .518), (.2, .5245), (.34, .533), (.418, .522)], [(.420, .500), (.385, .435), (.29, .378), (.15, .347), (0, .338), (-.2, .3525)])); ml = c.front(grow(mouth, .012), 1.6)
    trim(ml, 'mring', .007, .004); c.sink(c.front(mouth, 1.6), 'mouth', 'dark', .12, .003, 'gloss', on=['mring'], push=(-1, 0, 0))
    vent = poly(outline(.010, [(.545, .588), (.66, .632), (.812, .640)], [(.822, .57), (.812, .508)], [(.74, .512), (.64, .540), (.545, .578)])); c.sink(c.side(vent, .5), 'vent', 'dark', .045, .008, 'paint')
    cv = poly(outline(.006, [(.700, .10), (.697, .26), (.684, .42)], [(.728, .42), (.741, .26), (.744, .10)])); trim(c.top(grow(cv, .005), .7), 'cvr', .003, .0015)
    if hi: c.sink(c.top(cv, .7), 'cowlv', 'dark', .012, .001, 'dark', on=['cvr'])
    # ---- lamps
    c.sink(c.front(circle(LZ, LY, LR+.002), 1.5), 'head', None if c.lod < 2 else 'refl', .10, .002, 'bezel', push=(-1, 0, 0))
    TZ, TY = .555, .610; tl = rrect(TZ, TY, .172, .080, .039, .06); trim(c.rear(grow(tl, .0065), -1.6), 'tring', .006, .003)
    if c.lod < 2:
        c.lamp(c.rear(inter(tl, lambda u, v: .528-u), -1.6), 'tred', .014, (1, 0, 0), 'tail', 'lens', seal=0, on=['tring']); c.lamp(c.rear(inter(tl, lambda u, v: u-.522), -1.6), 'tamb', .014, (1, 0, 0), 'amber', 'lens', seal=0, on=['tring'])
    else: c.region(c.rear(inter(tl, lambda u, v: .525-u), -1.6), 'tred', 'tail', on=['tring']); c.region(c.rear(inter(tl, lambda u, v: u-.525), -1.6), 'tamb', 'amber', on=['tring']); c.region(c.rear(rrect(0, .400, .40, .095, .01), -1.6), 'pl', 'plate')
    if hi:   # finer skin where small parts throw contact shadows
        for i, f in enumerate((grow(tl, .024), rrect(.30, .600, .16, .075, .02), rrect(0, .545, .19, .05, .02))): c.region(c.rear(f, -1.6), f'fine{i}', 'paint', on=['paint']); c.skin.fine(f'fine{i}', .012)
    # ---- shut lines
    on = ['paint']
    def seam(F):   # denser skin along the line first, so that the groove keeps an even width
        if hi: n = f'band{len(c.post)}'; c.region(lambda P: F(P)-.008, n, 'paint', on=on); c.skin.fine(n, .024); on.append(n)
        c.gap(F, on=on)
    bo = poly(outline(.022, [(.788, -.27), (.798, 0), (.788, .27), (.760, .505)], [(1.0, .512), (1.35, .492), (1.68, .425), (1.88, .32), (1.965, .17), (1.985, 0), (1.965, -.17), (1.92, -.3)])); seam(c.top(lambda u, v: np.abs(bo(u, v)), .5))
    seam(c.side(stroke([(.452, .868), (.486, .74), (.490, .56), (.470, .34), (.415, .262), (.30, .247), (-.30, .247), (-.42, .27), (-.478, .37), (-.492, .56), (-.488, .75), (-.484, .884)]), .4))
    bt = stroke(np.concatenate([smooth_pts([(-1.475, -.2), (-1.472, .28), (-1.492, .375), (-1.555, .425), (-1.65, .440)], 14), [(-2.3, .440)]]), 0, False); br = stroke(np.concatenate([[(.440, 1.2)], smooth_pts([(.440, .590), (.430, .535), (.395, .500), (.34, .490)], 12), [(-.2, .490)]]), 0, False); seam(lambda P: np.where(P[:, 1] > .66, np.maximum(bt(P[:, 0], np.abs(P[:, 2])), P[:, 0]+1.3), np.maximum(br(np.abs(P[:, 2]), P[:, 1]), P[:, 0]+1.7)))
    # ---- bright trim along the skin
    if c.lod < 2: trim(c.side(stroke([(.835, .222), (0, .212), (-.815, .222)], .011), .5), 'sill', .004, .002, on=on)
    if c.lod < 2: trim(c.top(inter(lambda u, v: np.abs(v)-.0035-.002*(1.98-u), lambda u, v: .83-u, lambda u, v: u-1.955), .5), 'spear', .004, .0018, on=on)
    c.region(lambda P: P[:, 1]-.178, 'floor', 'dark')
    # ---- bumperettes: blade, rubber insert, bracket
    blade = [(.013*math.cos(a), .030*math.sin(a)) for a in np.linspace(-math.pi/2, math.pi/2, 13)]+[(-.006, .026), (-.006, -.026)]; ins = [(.0165, -.0075), (.0165, .0075), (.0085, .010), (.0085, -.010)]
    def corner(y, sg, pts, lift):
        P = []; N = []
        for x, z in pts:   # rays from outside towards a centre inside the wing
            o = np.array([sg*1.25, y, .15]); d = np.array([x, y, z])-o; d /= np.linalg.norm(d); p, n = B.hit(o+d*1.8, -d); n = n*[1, 0, 1]; n /= np.linalg.norm(n); P.append(p+n*lift); N.append(n)
        P = smooth_pts(P, 5); N = smooth_pts(N, 5); return P, N/np.linalg.norm(N, axis=1)[:, None]
    for y, sg, pts, li in ((.405, 1, [(2.2, .455), (2.1, .56), (2.0, .66), (1.85, .75), (1.70, .80)], .030), (.420, -1, [(-2.2, .34), (-2.15, .46), (-2.05, .58), (-1.90, .70), (-1.70, .80)], .030)):
        P, N = corner(y, sg, pts, li); t = np.linspace(0, 1, len(P)); sc = np.minimum(1, .35+.65*np.sqrt(np.clip(np.minimum(t, 1-t)/.10, 0, 1))); sweep(c, 'chrome', P, N, blade, sc) if hi else sweep(c, 'chrome', P[::(0, 3, 5)[c.lod]], N[::(0, 3, 5)[c.lod]], blade[::(0, 3, 6)[c.lod]]+blade[-2:], sc[::(0, 3, 5)[c.lod]], 2); m = slice(2, len(P)-2); sweep(c, 'rubber', P[m], N[m], ins, np.minimum(1, .72+.28*np.sqrt(np.clip(np.minimum(t, 1-t)[m]/.12-.35, 0, 1))), lod=0)
        for i in () if c.lod > 1 else (len(P)//4, 3*len(P)//4): c.tube('chrome', [P[i]-N[i]*.004, P[i]-N[i]*(li+.02)], .010, 10)
    m = np.array([.365, .925, .800])
    if c.lod > 1:
        for z in (.41, .455, .50): c.tube('chrome', [FR(q, z)[0]+[.003, 0, 0] for q in np.linspace(-.33, .33, 7)], .004, 6, False, 2, False, False)
        for xw in (h['xf'], h['xr']):   # closes the slit between wheel house and skin
            A = [np.array([xw+.376*math.cos(a), .33+.376*math.sin(a), 0]) for a in np.linspace(-.35, math.pi+.35, 13)]; c.loft('dark', [[q+[0, 0, .78] for q in A], [q+[0, 0, c._zat(q)-.004] for q in A]], True, 2, False, closed=False)
        c.lathe('chrome', [(.0005, .066), (.034, .035), (.049, -.036)], m, (1, 0, -.05), 18, lod=2); return
    # ---- grille: fine horizontal bars on slim uprights, split by a centre blade in line with the bonnet spear
    gx = lambda z, y: FR(z, y)[0]-[.030, 0, 0]; Z = np.linspace(-.45, .45, 451)
    for y in np.arange(.355, .53, .0165 if hi else .033):
        zz = Z[mouth(np.abs(Z), 0*Z+y) < .002]
        if len(zz) > 9: c.tube('chrome', [gx(z, y) for z in np.linspace(zz[0], zz[-1], 25 if hi else 7)], .0030 if hi else .0045, 6, False, 1, False, False, .8)
    if hi:
        yy = np.linspace(.32, .55, 116)
        for z in np.arange(.045, .42, .045): q = yy[mouth(0*yy+z, yy) < .002]; c.tube('alu', [gx(z, y)-[.007, 0, 0] for y in np.linspace(q[0], q[-1], 5)], .0024, 6, True, 0, False, False)
    c.tube('chrome', [gx(0, y)+[.010, 0, 0] for y in np.linspace(.333, .524, 6)], .0065, 10, False, 1, False)
    # ---- headlamps: chrome rim, reflector bowl, shielded bulb, fluted dome
    ax = np.array([1., 0, 0]); L = np.array([LX, LY, LZ]); r = LR
    c.lathe('chrome', [(r-.012, .004), (r-.010, .010), (r-.004, .015), (r+.004, .015), (r+.010, .009), (r+.012, .000), (r+.012, -.012)], L, ax, 48, lod=1)
    c.lathe('refl', [(q*(r-.008), -.055*(1-q*q)) for q in np.linspace(.004, 1, 12 if hi else 5)], L, ax, 48, lod=1, crease=80); c.lathe('low', [(.0005, -.018), (.010, -.020), (.014, -.027), (.014, -.052)], L, ax, 18, lod=1); c.lathe('chrome', [(.0005, -.006), (.013, -.008), (.017, -.013), (.017, -.018)], L, ax, 24, crease=80)
    c.lathe('lens', [(q*(r-.010), .006+.020*(1-q*q)) for q in np.linspace(.004, 1, 9)], L, ax, 48, lod=0, crease=80)
    for z in np.linspace(-.062, .062, 11): e = math.sqrt((r-.013)**2-z*z); c.tube('lens', [L+(.004+.020*(1-(z*z+y*y)/(r*r)), y, z) for y in np.linspace(-e, e, 13)], .0022, 6, caps=False, soft=False)
    # ---- front indicators and tail lamp internals
    p, n = FR(.655, .494); n = n+ax*.45+UP*.22; n /= np.linalg.norm(n); p = p+n*.007; c.lathe('chrome', [(.022, .006), (.0245, .010), (.029, .006), (.031, -.035)], p, n, 28, lod=1); c.lathe('amber', [(q*.0225, .006+.011*(1-q*q)) for q in np.linspace(.01, 1, 6 if hi else 3)], p, n, 28, lod=1, crease=80)
    rl = lambda z, y, d: (lambda q: q[0]-q[1]*d)(RR(z, y))
    tq, tn = RR(.582, TY); tq = tq-tn*.009; c.lathe('refl', [(.0275, .003), (.0255, .0035), (.0235, .001)], tq, tn, 32); c.lathe('brake', [(q*.0225, .004*(1-q*q)-.003) for q in np.linspace(.02, 1, 6)], tq, tn, 28, lod=1, crease=80); c.tube('chrome', [rl(.525, TY+y, -.004) for y in (-.038, 0, .038)], .0026, 8)
    for z in np.arange(.108, .418, .0125): c.tube('chrome', [(lambda q: q[0]-q[1]*.0015)(T(x-.012*((z-.1)/.32)**2, z)) for x in (.698, .746)], .0024, 6, caps=False, soft=False) if hi else 0
    # ---- side vent strakes, handles, mirror
    for y, x0, x1 in ((.607, .598, .824), (.574, .560, .824), (.541, .625, .824)): c.tube('chrome', [(lambda q, x=x: q[0]+q[1]*(.004-.012*((x-(x0+x1)/2)/(x1-x0)*2)**8))(S(x, y+(x-.7)*.02)) for x in np.linspace(x0, x1, 9)], [.0025, .0042, .0046, .0046, .0046], 8, lod=1)
    hx, hy = -.335, .748; H = lambda x, y, d: (lambda q: q[0]+q[1]*d)(S(x, y)); c.tube('chrome', [H(hx-.075, hy, .002), H(hx-.060, hy, .020), H(hx-.02, hy, .029), H(hx+.035, hy, .026), H(hx+.055, hy, .020)], [.0075, .0065, .006, .0065, .009], 12, lod=1)
    p, n = S(hx+.055, hy); c.lathe('chrome', [(.0005, .029), (.009, .028), (.0105, .024), (.0105, .018), (.013, .017), (.0135, .003), (.017, .002), (.018, -.002)], p, n, 28, lod=1); p, n = S(hx-.075, hy); c.lathe('chrome', [(.0005, .005), (.011, .004), (.014, -.001)], p, n, 24)
    m = np.array([.365, .925, .800]); c.lathe('chrome', [(.0005, .066), (.014, .061), (.028, .046), (.040, .022), (.047, -.008), (.049, -.036), (.0495, -.046), (.047, -.049), (.045, -.046)][:], m, (1, 0, -.05), 36, lod=1, squash=(1.12, .92)); c.lathe('refl', [(.0005, .045), (.046, .0445)], m, (-1, 0, .05), 36, lod=1, squash=(1.12, .92))
    p, n = B.hit((.375, .80, 2), (0, 0, -1)); c.tube('chrome', [p-n*.004, p+n*.018+UP*.02, m+(.01, -.040, -.012)], [.0095, .0075, .0085], 12, lod=1); c.lathe('chrome', [(.0005, .006), (.018, .005), (.022, .001), (.022, -.004)], p, n, 28)
    # ---- fuel filler on the left rear wing
    p, n = T(-1.33, -.640); c.lathe('chrome', [(.0005, .017), (.030, .0155), (.036, .012), (.038, .008), (.038, .004), (.048, .0035), (.051, -.003)], p, n, 40, False, 1); f = np.cross(n, [0, 0, 1]); f /= np.linalg.norm(f); c.tube('chrome', [p+n*.013-f*.044, p+n*.020-f*.02, p+n*.021+f*.02, p+n*.012+f*.052], [.004, .0055, .0055, .004], 10, False)
    # ---- badges
    p, n = FR(0, .575) if 0 else T(1.99, 0); up = np.cross([0, 0, 1.], n) ; c.lathe('chrome', [(.018, .0045), (.0205, .005), (.0225, .003), (.023, -.003)], p, n, 32, False); c.lathe('plate', [(.0005, .0040), (.018, .0038)], p, n, 28, False); c.extrude('paint', [p+n*.0040+np.array(q[0])*up+np.array([0, 0, q[1]]) for q in [(.013, -.010), (.013, .010), (-.002, .010), (-.014, 0), (-.002, -.010)]], n*.0012, False, 0, .0003)
    q, n = RR(.30, .600); c.text('chrome', 'Cento', q+n*.0035, np.array([0, 0, 1.])-n*n[2], UP, .036, .003, font='STIXGeneral', weight='bold', style='italic')
    # ---- boot handle, plate lamp, plate
    q, n = RR(0, .545); c.tube('chrome', [q+n*.001+[0, 0, -.075], q+n*.020+[0, 0, -.05], q+n*.022, q+n*.020+[0, 0, .05], q+n*.001+[0, 0, .075]], [.006, .007, .008, .007, .006], 12, False, 1)
    q, n = RR(0, .400); c.plate(q+n*.008, 'MC 64 GT', -1, .40, .095, tilt=-.12)
    for z in (.265, .325): c.lathe('chrome', [(.0170, -.20), (.0168, -.03), (.0172, -.004), (.0190, .0), (.0208, -.002), (.0212, -.008), (.0212, -.24)], (-2.105, .236, z), (-1, -.05, 0), 24, lod=1); c.lathe('dark', [(.0005, -.10), (.0172, -.10)], (-2.105, .236, z), (-1, -.05, 0), 12, lod=1)
    # ---- wipers
    W = lambda x, z, d: (lambda q: q[0]+q[1]*d)(T(x, z))
    for z0 in (-.34, .10):
        E = lambda z: .604-.23*z*z-.026
        p, n = T(.648, z0); c.lathe('chrome', [(.0005, .014), (.008, .012), (.010, .006), (.013, .002), (.014, -.004)], p, n, 20, False); m = z0+.235; q1 = W(E(m), m, .012); f = lambda t: (.648*(1-t)+E(m)*t, z0*(1-t)+m*t)
        c.tube('chrome', [p+n*.009, W(*f(.2), .012), W(*f(.45), .013), W(*f(.75), .013), q1], [.0045, .0036, .0030, .0026, .0024], 8, False)
        for r, d, k in (('trim', .0085, .0028), ('rubber', .0045, .0022)): c.tube(r, [W(E(z), z, d) for z in np.linspace(m-.20, m+.18, 9)], k, 6, False, 0, True, False)
if __name__ == '__main__': bake('cento', make, dict(bot=.17, head=[LX+.05, LY, LZ], tail=[-2.09, .61, .56], mirror=[.365, .925, .80]))
