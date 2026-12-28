"""Miravel Lido 1600: small light front-engined coupe, 1971.  python3 bake/cars/lido.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
from scipy.ndimage import gaussian_filter1d
LX, LY, LZ, LR = 1.838, .582, .572, .080      # headlamp centre and radius
UP = np.array([0, 1., 0])
sh = curve([(-1.95, .748), (-1.12, .752), (-.4, .722), (.4, .712), (1.14, .706), (1.95, .665)])      # the one crease along the flank
def form(c):
    """the coachwork: soft panels hung on one light crease"""
    X = [-1.90, -1.55, -1.12, -.55, .10, .65, 1.14, 1.55, 1.94]
    side0 = Grid(X, [.16, .30, .50, .70, .84, 1.0], [
        [.575, .655, .715, .690, .685, .695, .715, .665, .56],
        [.655, .735, .776, .745, .738, .748, .774, .730, .635],
        [.690, .770, .796, .770, .762, .770, .794, .762, .675],
        [.680, .755, .784, .760, .750, .754, .770, .742, .660],
        [.625, .695, .726, .705, .695, .697, .708, .680, .600],
        [.56, .625, .65, .635, .625, .625, .635, .605, .53]], .05)
    def side(x, y):
        fl = sum(.013*ease(.47, .335, np.hypot(x-xw, y-.295)) for xw in (1.14, -1.12))*ease(.60, .45, y)
        return side0(x, y)+fl+ridge(y-sh(x), .015, .06, .12, .008)*ease(-1.95, -1.7, x)*ease(1.93, 1.6, x)
    top0 = Grid([-1.90, -1.60, -1.34, -.85, -.3, .20, .62, 1.14, 1.55, 1.80, 1.94], [0, .28, .46, .62, .80], [
        [.838, .866, .890, .86, .85, .85, .868, .806, .732, .676, .636],
        [.836, .864, .887, .86, .85, .85, .862, .800, .727, .671, .631],
        [.826, .856, .880, .86, .845, .845, .850, .796, .728, .672, .630],
        [.806, .840, .866, .848, .826, .822, .830, .800, .740, .684, .634],
        [.765, .800, .828, .812, .788, .782, .786, .770, .712, .656, .606]], .045)
    global TOP0; TOP0 = top0
    scoop = lambda x, z: (1-ease(.085, .150, z))*.030*ease(1.235, 1.185, x)*ease(.70, 1.14, x)
    top = lambda x, z: top0(x, z)+scoop(x, z)+ridge(z-(.40-.10*ease(.9, 1.9, x)), .006, .05, .20, .012)*ease(.75, .95, x)*ease(1.92, 1.7, x)
    nx = np.array([1.936, 1.920, 1.874, 1.785, 1.61]); nose = Grid([.12, .26, .40, .50, .58, .66, .80], [0, .30, .52, .68, .82], [[a-.150, a-.070, a-.036, a-.018, a-.004, a, a-.10] for a in nx], .03)
    tx = np.array([-1.888, -1.874, -1.830, -1.755, -1.61])
    tail = Grid([.14, .30, .44, .58, .72, .82, 1.0], [0, .35, .56, .68, .80], [[a+.185, a+.060, a+.016, a+.020, a+.012, a-.010, a-.02] for a in tx], .022)
    gx = [-1.8, -1.4, -1.0, -.5, 0, .4, .75, 1.1]; g0 = np.array([.43, .555, .645, .680, .688, .682, .655, .59])
    gside = Grid(gx, [.80, .92, 1.05, 1.17, 1.28], [g0, g0-.026, g0-.080, g0-.145, g0-.215], .045)
    r0 = np.array([.40, .66, .905, 1.075, 1.205, 1.262, 1.270, 1.222, 1.068, .868, .70, .50])
    roof = Grid([-1.85, -1.60, -1.34, -1.05, -.74, -.42, -.18, .06, .34, .62, .86, 1.15], [0, .25, .42, .56], [r0, r0-.008, r0-np.array([.035, .033, .031, .028, .026, .025, .025, .027, .032, .036, .04, .045]), r0-np.array([.10, .09, .08, .073, .068, .066, .066, .069, .075, .080, .09, .10])], .04)
    bottom = lambda x, z: .180+.125*np.clip((-x-1.35)/.55, 0, 1)**1.4+.055*np.clip((x-1.45)/.5, 0, 1)**1.4
    global BOT; BOT = bottom
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .125+.03*ease(.9, 1.7, x), nose=.085, tail=.055, bottom=.08, roof=.12, join=.055), tris=(56000, 8200, 1900))
def scoop0(x, z): return TOP0(x, z)
def outline(sig, *arcs):
    """closed shape from smooth arcs, its corners rounded by about 1.5 sig; mirrored shapes simply run past z = 0"""
    P = np.concatenate([smooth_pts(a, 16) if len(a) > 2 else np.array(a, float) for a in arcs]); P = np.concatenate([P, P[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(d[-1]/.004); t = np.arange(n)/n*d[-1]; Q = np.stack([np.interp(t, d, P[:, k]) for k in (0, 1)], 1); Q = gaussian_filter1d(Q, sig/.004, axis=0, mode='wrap'); return Q[::2]
def sweep(c, mat, P, N, prof, scale=None, lod=1, sym=True):
    """bar with cross-section prof [(out, up), ...] along points P with outward directions N"""
    P = np.array(P); N = np.array(N); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = N-T*(N*T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; U = np.cross(T, N); U *= np.sign(U[:, 1:2]); s = np.ones(len(P)) if scale is None else scale
    return c.loft(mat, [[p+(n*a+u*b)*k for a, b in prof] for p, n, u, k in zip(P, N, U, s)], sym, lod, crease=50)
def make(c):
    form(c); B = c.body; h = c.h; hi = c.lod == 0; az = np.abs
    S = lambda x, y: B.hit((x, y, 2), (0, 0, -1)); T = lambda x, z: B.hit((x, 1.6, z), (0, -1, 0)); FR = lambda z, y: B.hit((3, y, z), (-1, 0, 0)); RR = lambda z, y: B.hit((-3, y, z), (1, 0, 0))
    trim = lambda F, name, hgt, r=.0018, on=None: c.lift(F, name, 'chrome', hgt, r, on=on) if hi else c.region(F, name, 'chrome', on)
    # ---- glass, each pane in a slim chrome surround; pillars keep one narrow width because the screens are drawn by stepping off the side glass
    def pane(proj, F, name, w=.010, mat='glass', post=None):
        K = c._true(proj(F), .04); trim(lambda P: (lambda v, k: v-w*k)(*K(P)), name+'_c', .0045)
        if post: c.region(post, name+'_p', 'chrome', on=[name+'_c'])
        c.sink(proj(F), name, mat, .003 if hi else .0005, .001, 'rubber', on=[name+'_c'])
    def beside(edge, w, sg):
        e = np.array([S(x, y)[0] for x, y in smooth_pts(edge, 8)]); t = np.gradient(e, axis=0); d = np.cross(t, B.normal(e)); d /= np.linalg.norm(d, axis=1)[:, None]; d *= sg*np.sign(d[:, :1]); return B.project(e+d*w)
    fe = [(.452, .886), (.310, .990), (.165, 1.088), (.050, 1.158)]; re = [(-.800, 1.150), (-.905, 1.075), (-1.010, .985), (-1.075, .915)]
    q3 = beside(fe, .046, 1); q3 = q3[(q3[:, 0] > .10) & (q3[:, 0] < .50)]; q4 = beside(re, .062, -1)
    ws = poly(outline(.016, [(.590, -.27), (.602, 0), (.594, .22), (.568, .40), (.535, .515)], [(a, b) for a, b in q3[::3, [0, 2]]], [(.075, .37), (.055, .20), (.050, -.3)])); pane(lambda F: c.top(F, .70), ws, 'ws')
    dlo = poly(outline(.012, fe+[(-.10, 1.183), (-.35, 1.190), (-.60, 1.180)]+re, [(-1.05, .893), (-.70, .884), (-.30, .877), (.10, .874), (.44, .877)])); pane(lambda F: c.side(F, .40), dlo, 'dlo', post=c.side(stroke([(-.455, 1.3), (-.432, .80)], .020, False), .40))
    rg = poly(outline(.020, [(-.785, -.3), (-.79, .22), (-.812, .37)], [(a, b) for a, b in q4[3::3, [0, 2]] if a > -1.24], [(-1.315, .36), (-1.335, .20), (-1.342, -.3)])); pane(lambda F: c.top(F, .80), rg, 'rg')
    c.arch(0, .334, lip=.045); c.arch(1, .334, lip=.045)
    # ---- face: one chrome-framed opening, narrow in the middle and swelling around each lamp
    MY = .588; mouth = lambda u, v: smin(np.hypot(np.abs(u)-LZ, v-LY)-(LR+.021), rrect(0, MY, 2*LZ, .084, .03)(u, v), .075); ml = c.front(grow(mouth, .011), 1.5)
    trim(ml, 'mring', .006, .003); c.sink(c.front(mouth, 1.5), 'mouth', 'dark', .085, .002, 'gloss', on=['mring'], push=(-1, 0, 0))
    slot = rrect(0, .300, .62, .062, .028); c.sink(c.front(slot, 1.5), 'slot', None, .07, .004, 'paint', push=(-1, 0, 0)) if 0 else c.grille(c.front(slot, 1.5), 'slot', mesh_mat('dia', .016, .0028), 'front', depth=.07, inset=.022, r=.004)
    if hi: c.sink(lambda P: np.maximum(np.maximum(az(P[:, 2])-.088, az(P[:, 0]-1.212)-.034), scoop0(P[:, 0], P[:, 2])+.0075-P[:, 1]), 'scoop', 'mesh-f-sq-90-20', .035, .002, 'gloss', push=(-1, -.12, 0))
    # ---- tail panel: concentric round lamps either side of the plate
    TZ, TY, TR = .500, .690, .064; tl = circle(TZ, TY, TR); trim(c.rear(grow(tl, .010), -1.6), 'tring', .008, .003); c.sink(c.rear(tl, -1.6), 'tlamp', None if c.lod < 2 else 'tail', .035, .001, 'bezel', on=['tring'], push=(1, 0, 0))
    if c.lod == 2: c.region(c.rear(rrect(0, .655, .42, .10, .01), -1.6), 'pl', 'plate')
    # ---- shut lines
    on = ['paint']
    def seam(F):   # denser skin along the line first, so that the groove keeps an even width
        if hi: n = f'band{len(c.post)}'; c.region(lambda P: F(P)-.008, n, 'paint', on=on); c.skin.fine(n, .022); on.append(n)
        c.gap(F, on=on)
    bo = stroke([(.672, -.2), (.676, 0), (.668, .27), (.646, .46), (.638, .555), (.690, .600), (.86, .622), (1.14, .630), (1.55, .600), (1.78, .545), (1.856, .44), (1.884, .20), (1.888, 0), (1.884, -.2)]); seam(c.top(bo, .5))
    seam(c.side(stroke([(.455, .866), (.500, .74), (.512, .56), (.492, .36), (.430, .272), (.31, .252), (-.24, .252), (-.36, .275), (-.425, .37), (-.448, .55), (-.446, .73), (-.436, .872)]), .4))
    bt = stroke(np.concatenate([smooth_pts([(-1.385, -.2), (-1.383, .30), (-1.402, .45), (-1.46, .515), (-1.55, .530)], 14), [(-2.3, .530)]]), 0, False); br = stroke(np.concatenate([[(.640, 1.2)], smooth_pts([(.640, .66), (.628, .59), (.585, .560), (.52, .555)], 12), [(-.2, .555)]]), 0, False)
    bt = stroke(np.concatenate([smooth_pts([(-1.385, -.2), (-1.383, .30), (-1.402, .50), (-1.46, .590), (-1.55, .608)], 14), [(-2.3, .590)]]), 0, False)
    seam(lambda P: np.where(P[:, 1] > .775, np.maximum(bt(P[:, 0], np.abs(P[:, 2])), P[:, 0]+1.25), np.maximum(br(np.abs(P[:, 2]), P[:, 1]), P[:, 0]+1.6)))
    if hi: seam(c.side(lambda u, v: np.abs(circle(-1.330, .800, .050)(u, v)), .4, signed=-1))
    # ---- bright strip and dark sill
    if c.lod < 2: trim(c.side(stroke([(.795, .226), (0, .220), (-.775, .226)], .010), .5), 'sill', .004, .002, on=on)
    c.region(c.side(inter(lambda u, v: v-.2125, lambda u, v: np.abs(u)-.90), .5), 'sillb', 'trim', on=on); c.region(lambda P: P[:, 1]-BOT(P[:, 0], 0)-(.030-.017*ease(.50, .66, np.abs(P[:, 2]))), 'floor', 'dark', on+['sillb'])
    # ---- slim one-piece bumpers
    blade = [(.011*math.cos(a), .0235*math.sin(a)) for a in np.linspace(-math.pi/2, math.pi/2, 11)]+[(-.004, .020), (-.004, -.020)]
    def bumper(y, sg, pts, li):
        P = []; N = []
        for x, z in pts: o = np.array([sg*1.05, y, 0]); d = np.array([x, y, z])-o; d /= np.linalg.norm(d); p, n = B.hit(o+d*1.8, -d); n = n*[1, 0, 1]; n /= np.linalg.norm(n); P.append(p+n*li); N.append(n)
        P = smooth_pts(P, 5); N = smooth_pts(N, 5); N /= np.linalg.norm(N, axis=1)[:, None]; P = np.concatenate([P[::-1]*MIR, P[1:]]); N = np.concatenate([N[::-1]*MIR, N[1:]]); return P, N
    for y, sg, pts, li in ((.430, 1, [(1.95, 0), (1.94, .20), (1.92, .40), (1.86, .56), (1.76, .69), (1.60, .78), (1.52, .80)], .026), (.470, -1, [(-1.9, 0), (-1.89, .20), (-1.87, .40), (-1.82, .56), (-1.72, .69), (-1.58, .78), (-1.50, .80)], .026)):
        P, N = bumper(y, sg, pts, li); t = np.linspace(0, 1, len(P)); sc = np.minimum(1, .30+.70*np.sqrt(np.clip(np.minimum(t, 1-t)/.035, 0, 1))); k = (1, 3, 5)[c.lod]; ix = np.unique(np.r_[np.arange(0, len(P), k), len(P)-1]); sweep(c, 'chrome', P[ix], N[ix], blade if hi else blade[::2*c.lod]+blade[-2:], sc[ix], 2, False)
        for i in () if c.lod > 1 else (len(P)//4, 3*len(P)//4): c.tube('chrome', [P[i]-N[i]*.003, P[i]-N[i]*(li+.02)], .009, 10, False)
    m = np.array([.375, .945, .775]); ax = np.array([1., 0, 0]); L = np.array([LX, LY, LZ]); r = LR
    if not hi:   # closes the slit between wheel house and skin
        for xw in (h['xf'], h['xr']): A = [np.array([xw+.342*math.cos(a), .295+.342*math.sin(a), 0]) for a in np.linspace(-.35, math.pi+.35, 13)]; c.loft('dark', [[q+[0, 0, .73] for q in A], [q+[0, 0, c._zat(q)-.004] for q in A]], True, 2, False, closed=False)
    if c.lod > 1:
        c.lathe('refl', [(.0005, 0), (r, .003)], L, ax, 24, lod=2); c.lathe('chrome', [(r, .004), (r+.008, .006), (r+.012, -.03)], L, ax, 24, lod=2); c.tube('chrome', [(FR(q, MY)[0][0]-.01, MY, q) for q in np.linspace(-.46, .46, 5)], .007, 6, False, 2, False, False)
        c.lathe('chrome', [(.0005, .045), (.034, .030), (.045, -.025)], m, (1, 0, -.05), 18, lod=2)
        return
    # ---- grille bars and the maker's badge set off to one side
    gx = lambda z, y: np.array([FR(z, y)[0][0]-.022, y, z]); Z = np.linspace(-.52, .52, 521)
    for y in np.arange(MY-.032, MY+.034, .0128 if hi else .032):
        zz = Z[(mouth(Z, 0*Z+y) < .001) & (np.hypot(np.abs(Z)-LZ, y-LY) > LR+.010)]
        if len(zz) > 9: c.tube('chrome', [gx(z, y) for z in np.linspace(zz[0], zz[-1], 25 if hi else 7)], .0028 if hi else .005, 6, False, 1, False, False, .8)
    if hi:
        for z in np.arange(-.40, .41, .08): c.tube('alu', [gx(z, y)-[.007, 0, 0] for y in np.linspace(MY-.039, MY+.039, 4)], .0022, 6, False, 0, False, False)
    b = gx(-.235, MY)+[.006, 0, 0]; c.lathe('chrome', [(.026, .004), (.029, .006), (.032, .003), (.032, -.012)], b, ax, 32, False, 1); c.lathe('plate', [(.0005, .0040), (.026, .0036)], b, ax, 28, False); c.extrude('paint', [b+np.array([.0040, q[0]*1.25, q[1]*1.25]) for q in [(.013, -.010), (.013, .010), (-.002, .010), (-.014, 0), (-.002, -.010)]], (.0014, 0, 0), False, 0, .0003)
    # ---- headlamps: chrome ring, reflector, shielded bulb, fluted glass
    c.lathe('bezel', [(r+.009, -.029), (r+.009, -.075)], L, ax, 48, lod=1)
    c.lathe('chrome', [(r-.012, .004), (r-.010, .010), (r-.004, .015), (r+.003, .015), (r+.008, .010), (r+.010, .000), (r+.010, -.030)], L, ax, 48, lod=1)
    c.lathe('refl', [(q*(r-.008), -.050*(1-q*q)) for q in np.linspace(.004, 1, 12 if hi else 5)], L, ax, 48, lod=1, crease=80); c.lathe('low', [(.0005, -.018), (.010, -.020), (.014, -.027), (.014, -.048)], L, ax, 18, lod=1); c.lathe('chrome', [(.0005, -.006), (.013, -.008), (.017, -.013), (.017, -.018)], L, ax, 24, crease=80)
    c.lathe('lens', [(q*(r-.010), .006+.018*(1-q*q)) for q in np.linspace(.004, 1, 9)], L, ax, 48, lod=0, crease=80)
    for z in np.linspace(-.058, .058, 11): e = math.sqrt((r-.013)**2-z*z); c.tube('lens', [L+(.004+.018*(1-(z*z+y*y)/(r*r)), y, z) for y in np.linspace(-e, e, 13)], .0020, 6, caps=False, soft=False)
    # ---- indicators under the bumper, small repeaters on the wings
    def pill(mat, p, n, w, hh, d, lod=1):
        n = n/np.linalg.norm(n); rr = np.cross(UP, n); rr /= np.linalg.norm(rr); u = np.cross(n, rr); a = np.linspace(0, 2*math.pi, 25 if hi else 13)[:-1]; o = [(math.copysign(max(w-hh, 0), math.cos(q))+hh*math.cos(q), hh*math.sin(q)) for q in a]; c.extrude(mat, [p+rr*x+u*y-n*.004 for x, y in o], n*(d+.004), True, lod, min(d*.5, .003))
    p, n = FR(.520, .355); pill('chrome', p, n, .049, .0205, .006); pill('amber', p, n, .044, .0160, .012)
    p, n = S(1.545, .600); pill('chrome', p, n, .020, .0095, .004); pill('amber', p, n, .017, .0070, .008)
    # ---- tail lamps: red outer ring, amber middle, clear reversing eye, all ribbed by thin chrome circles
    q, n = RR(TZ, TY); d = np.array([-1., 0, .10]); d /= np.linalg.norm(d); q = q-np.array([-.020, 0, 0]); dome = lambda a, b, k=5: [(t, .016*(1-(t/TR)**2)) for t in np.linspace(a, b, k)]
    c.lathe('tail', dome(TR*.60, TR*.99), q, d, 40, lod=1, crease=80); c.lathe('amber', dome(TR*.30, TR*.56), q, d, 36, lod=1, crease=80); c.lathe('refl', dome(.0005, TR*.26), q, d, 24, lod=1, crease=80)
    for t in (.58, .28): c.lathe('chrome', [(TR*(t+.035), .016*(1-t*t)-.002), (TR*(t+.03), .016*(1-t*t)+.0035), (TR*(t-.03), .016*(1-t*t)+.0035), (TR*(t-.035), .016*(1-t*t)-.002)], q, d, 40, lod=1)
    c.lathe('brake', dome(TR*.74, TR*.86, 3), q+d*.0006, d, 40, lod=1, crease=80)
    # ---- handles, mirror
    H = lambda x, y, e: (lambda q: q[0]+q[1]*e)(S(x, y)); hx, hy = -.315, .785
    if hi: c.tube('chrome', [H(hx-.070, hy, .000), H(hx-.055, hy, .018), H(hx, hy, .022), H(hx+.055, hy, .018), H(hx+.070, hy, .000)], [.0065, .0060, .0055, .0060, .0065], 12, flat=.7); p, n = S(hx+.115, hy-.004); c.lathe('chrome', [(.0005, .004), (.008, .004), (.011, .001), (.011, -.003)], p, n, 24)
    c.lathe('chrome', [(.0005, .046), (.014, .043), (.028, .034), (.039, .017), (.045, -.006), (.0465, -.026), (.0465, -.032), (.044, -.034), (.042, -.032)], m, (1, 0, -.05), 36, lod=1, squash=(1.25, .92)); c.lathe('refl', [(.0005, .031), (.043, .0305)], m, (-1, 0, .05), 36, lod=1, squash=(1.25, .92))
    p, n = S(.395, .835); c.tube('chrome', [p-n*.004, p+n*.020+UP*.015, m+(.006, -.034, -.010)], [.010, .0075, .008], 12, lod=1); c.lathe('chrome', [(.0005, .006), (.016, .005), (.020, .001), (.020, -.004)], p, n, 28)
    p, n = RR(.600, .400); pill('chrome', p, n, .036, .0135, .004); pill('reflR', p, n, .032, .010, .007)
    # ---- names, plate and its lamp
    q, n = RR(0, .650); c.plate((q[0]-.012, .650, 0), 'ML 16 LI', -1, .40, .095, tilt=-.02); c.tube('chrome', [(RR(z, .728)[0][0]-.012, .728, z) for z in (-.10, 0, .10)], .009, 10, False, 1)
    q, n = RR(.285, .785) if 0 else RR(.27, .775); c.text('chrome', 'Lido', q+n*.002, np.array([0, 0, 1.])-n*n[2], UP, .032, .003, font='STIXGeneral', weight='bold', style='italic'); q, n = RR(-.27, .775); c.text('chrome', '1600', q+n*.002, np.array([0, 0, 1.])-n*n[2], UP, .024, .003, space=.10, style='oblique')
    q, n = RR(0, .795); pill('chrome', q, n, .040, .010, .012) if 0 else None
    # ---- twin tailpipes on the left
    for z in (-.395, -.335): c.lathe('chrome', [(.0170, -.22), (.0168, -.03), (.0172, -.004), (.0190, .0), (.0208, -.002), (.0212, -.008), (.0212, -.26)], (-1.885, .235, z), (-1, -.06, 0), 24, False, 1); c.lathe('dark', [(.0005, -.10), (.0172, -.10)], (-1.885, .235, z), (-1, -.06, 0), 12, False, 1)
    c.lathe('dark', [(.075, 0), (.085, -.01), (.085, -.30), (.05, -.32)], (-1.50, .235, -.36), (-1, 0, 0), 20, False, 1, squash=(1.6, .8))
    # ---- wipers
    W = lambda x, z, e: (lambda q: q[0]+q[1]*e)(T(x, z))
    for z0 in (-.32, .10):
        E = lambda z: .595-.20*z*z-.028; p, n = T(.640, z0); c.lathe('chrome', [(.0005, .014), (.008, .012), (.010, .006), (.013, .002), (.014, -.004)], p, n, 20, False); mm = z0+.215; q1 = W(E(mm), mm, .012); f = lambda t: (.640*(1-t)+E(mm)*t, z0*(1-t)+mm*t)
        c.tube('chrome', [p+n*.009, W(*f(.2), .012), W(*f(.45), .013), W(*f(.75), .013), q1], [.0045, .0036, .0030, .0026, .0024], 8, False)
        for rm, e, k in (('trim', .0085, .0028), ('rubber', .0045, .0022)): c.tube(rm, [W(E(z), z, e) for z in np.linspace(mm-.18, mm+.16, 9)], k, 6, False, 0, True, False)
if __name__ == '__main__': bake('lido', make, dict(bot=.17, head=[LX+.05, LY, LZ], tail=[-1.86, .68, .52], mirror=[.33, .93, .78]))
