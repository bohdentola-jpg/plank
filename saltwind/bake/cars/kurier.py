"""Halden Kurier Sport: medium panel van with somewhere to be, 2021.  python3 bake/cars/kurier.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
XF, XR, RW, R = 1.52, -1.44, .345, .388
PANELS = (rrect(-.760, 1.425, .86, .52, .07), rrect(-1.885, 1.425, .98, .52, .07))   # blanked-off window pressings in the sides
def pdist(x, y): return np.minimum(*[f(x, y) for f in PANELS])
def form(c):
    HY = [.14, .28, .46, .70, .92, 1.08, 1.18, 1.32, 1.55, 1.75, 1.88, 2.02]; HW = np.array([.868, .915, .945, .952, .945, .930, .918, .902, .872, .842, .815, .78])
    X = [-2.60, -2.1, -1.44, -.8, 0, .7, 1.2, 1.55, 1.9, 2.2, 2.42]; tp_ = np.array([-.045, -.012, 0, 0, 0, -.002, -.014, -.036, -.085, -.155, -.225])
    sg = Grid(X, HY, [w+tp_*(1+.0*w) for w in HW], .03)
    sh = curve([(-2.6, 1.075), (-1.4, 1.060), (0, 1.02), (1.1, .965), (2.0, .90), (2.4, .85)]); lo = curve([(-1.0, .50), (0, .44), (1.1, .415)])
    def side(x, y):
        s = sg(x, y)+ridge(y-sh(x), (.014, .009, .006)[c.lod], .07, .15, (.009, .04, .09)[c.lod])*ease(2.15, 1.75, x)+ridge(y-lo(x), (.016, .011, .007)[c.lod], .16, .05, (.010, .04, .09)[c.lod])*ease(-1.02, -.80, x)*ease(1.10, .90, x)
        for xw in (XF, XR): s = s+.020*ease(R+(.085, .14, .18)[c.lod], R+.012, np.hypot(x-xw, y-RW))*ease(.10, .34, y)
        return s-.007*ease(.013, -.013, pdist(x, y)) if c.lod < 1 else s
    bon = Grid([1.0, 1.35, 1.65, 1.95, 2.15, 2.30, 2.45], [0, .35, .60, .78, .92], [[z0+d for z0, d in zip([1.30, 1.182, 1.115, 1.030, .950, .875, .78], ds)] for ds in ([0]*7, [-.004]*7, [-.012, -.012, -.010, -.008, -.012, -.02, -.03], [-.03, -.03, -.026, -.024, -.035, -.05, -.06], [-.07, -.07, -.062, -.06, -.075, -.10, -.12])], .05)
    hl = curve([(1.2, .60), (1.8, .545), (2.3, .42)])
    def top(x, z):
        z = np.abs(z); b = bon(x, z)+ridge(z-hl(x), .013, .12, .16, .014)*ease(1.30, 1.55, x)*ease(2.28, 2.05, x)
        scr = 1.182+(1.335-.17*z*z-x)*.945; rf = 1.925-.050*z*z-.030*np.clip((x+.3)/1.1, 0, 2)**2-.022*np.clip((-x-.9)/1.6, 0, 2)**2
        if c.lod == 0: rf = rf+.005*np.clip(np.cos(z*2*np.pi/.235)*2.2, -1, 1)*ease(.68, .62, z)*ease(-.12, -.22, x)*ease(-2.32, -2.22, x)
        return smax(b, smin(scr, rf, .20), .045)
    n0 = np.array([2.270, 2.335, 2.365, 2.372, 2.355, 2.300, 2.19, 1.95]); nose = Grid([.14, .26, .42, .58, .74, .88, 1.0, 1.2], [0, .35, .60, .78, .92], [n0, n0-.028, n0-.098, n0-.205, n0-.40], .04)
    q0 = np.array([-2.44, -2.50, -2.535, -2.540, -2.535, -2.505, -2.46, -2.40]); tail = Grid([.14, .30, .50, .90, 1.30, 1.65, 1.86, 2.02], [0, .55, .78, .92], [q0, q0+.006, q0+.028, q0+.10], .035)
    bottom = lambda x, z: .150+.13*np.clip((-x-2.0)/.55, 0, 1)**1.5+.02*np.clip((x-2.0)/.4, 0, 1)
    c.shape(side, top, nose, tail, lambda x, y: 0*x+.3, lambda x, z: 0*x+.8, bottom, tris=(36000, 4000, 1000), k=dict(side_top=lambda x: .17+.03*ease(1.2, 1.7, x), nose=.12, tail=.075, bottom=.05))
    if c.lod:   # a second, firmer thinning for the far versions
        k = c.skin; n0_ = len(k.F); v, t = fast_simplification.simplify(k.V.astype(np.float32), k.F.astype(np.int32), target_reduction=max(0., 1-(0, 6200, 3300)[c.lod]/n0_), agg=6); v = c.body.project(v.astype(float), 6); c.skin = Sheet(v, t.astype(int), c.body.normal(v), c.body)
        if os.environ.get('V'): print('  skin', n0_, '->', len(t))
def make(c):
    form(c); B = c.body; near = c.lod == 0; far = c.lod == 2; on = ['paint']; up = np.array([0, 1., 0])
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2.6, z), (0, -1, 0)); return p+n*d
    def fr(z, y, d=0.): p, n = B.hit((3.2, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3.4, y, z), (1, 0, 0)); return p+n*d
    arc = lambda x0, k, z0, z1, n=9: [(x0-k*z*z, z) for z in np.linspace(z0, z1, n)]
    if near:
        for n, F, h in (('ps', lambda P: np.maximum(np.abs(pdist(P[:, 0], P[:, 1]))-.019, .6-np.abs(P[:, 2])), .021), ('af', lambda P: np.maximum(np.minimum(np.hypot(P[:, 0]-XF, P[:, 1]-RW), np.hypot(P[:, 0]-XR, P[:, 1]-RW))-R-.09, .7-np.abs(P[:, 2])), .042)): c.region(F, n, 'paint', on=on); c.skin.fine(n, h); on.append(n)
    near and (c.region(c.rear(rrect(.40, .94, .62, .40, .02), -2.2), 'tx', 'paint', on=on), c.skin.fine('tx', .030), on.append('tx'))
    # ---- glass
    ws = poly(arc(1.318, .17, -.2, .795)+arc(.700, .13, .690, -.2), .045); c.glass(c.top(ws, 1.10), 'ws', frame=.028)
    dw = poly([(1.075, 1.142), (.70, 1.485), (.485, 1.665), (.36, 1.722), (-.150, 1.735), (-.165, 1.150), (.60, 1.128)], .035); vp = stroke([(.735, 1.6), (.735, 1.0)], .026, False)
    c.region(c.side(grow(dw, .020), .5), 'dw_f', 'gloss', on=on); c.sink(c.side(minus(dw, vp), .5), 'dw', 'glass', .004 if near else .001, .0015, 'rubber', on=['dw_f'])
    rw = poly([(.075, 1.215), (.690, 1.215), (.655, 1.700), (.075, 1.705)], .05); c.glass(c.rear(rw, -2.2), 'rw', 'privacy', frame=.020)
    # ---- wheel openings, lower cladding
    c.arch(0, R, lip=.055); c.arch(1, R, lip=.055); c.post = [(*e[:8], 'trim', *e[9:]) if e[0] == 'arch' else e for e in c.post]   # black arch liners
    c.region(c.side(inter(lambda u, v: v-.232, lambda u, v: np.abs(u-.04)-1.12), .5), 'sill', 'gloss', on=on); c.lod < 2 and c.region(lambda P: P[:, 1]-.172, 'floor', 'dark')
    dif = poly([(-.1, .455), (.56, .455), (.66, .40), (.735, .295), (1.2, .27), (1.2, 0), (-.1, 0)], .03); c.region(c.rear(dif, -1.75), 'diff', 'trim', on=on)
    # ---- face: lamp band, deep mouth, corner ducts
    band_ = poly([(-.1, .852), (.44, .850), (.60, .862), (.76, .898), (.875, .940), (.900, .925), (.885, .855), (.80, .795), (.64, .770), (.45, .772), (-.1, .778)], .014); c.region(c.front(band_, 1.7), 'band', 'gloss', on=on)
    hl = poly([(.468, .840), (.60, .850), (.76, .886), (.865, .924), (.872, .862), (.79, .807), (.64, .782), (.468, .784)], .012); c.lamp(c.front(hl, 1.7), 'head', .080, (-1, -.05, 0), lens='lens', seal=0, on=['band'])
    mouth = poly([(-.1, .640), (.50, .640), (.575, .600), (.612, .400), (.560, .285), (-.1, .270)], .035); mf = c.front(mouth, 1.7); blade = lambda u, v: np.abs(v-.478-.03*u*u)-.040; c.region(lambda P: mf(P)-.014, 'mouth_f', 'gloss', on=on)
    c.grille(c.front(minus(mouth, blade), 1.7), 'mouth', mesh_mat('hex', .026, .0045), 'front', depth=.12, inset=.030, r=.005, on=['mouth_f'])
    duct = poly([(.655, .640), (.800, .690), (.872, .665), (.850, .430), (.770, .300), (.690, .300), (.655, .46)], .03); near and c.region(lambda P: c.front(duct, 1.6)(P)-.011, 'duct_f', 'gloss', on=on); c.grille(c.front(duct, 1.6), 'duct', slats(.060, .008, .25) if near else mesh_mat('bar', .060, .010), 'front', 'gloss', depth=.13, inset=.045, r=.005, cell=.04, on=['duct_f'] if near else on)
    c.region(lambda P: np.maximum(P[:, 1]-.205, 1.90-P[:, 0]), 'chin', 'trim', on=on)
    # ---- tail lamps up the corners
    tl = lambda P: np.maximum.reduce([.808-np.abs(P[:, 2])-.03*np.clip(P[:, 1]-1.0, -1, 1)*0, np.abs(P[:, 1]-1.005)-.315, P[:, 0]+2.395-.10*(P[:, 1]-1.005)]); c.region(lambda P: tl(P)-.007, 'tl_b', 'gloss', on=on); c.lamp(tl, 'tail', .035, (1, 0, -.25), housing='bezel', lens='lensR', seal=0, on=['tl_b'])
    # ---- shut lines
    g = lambda F, *a, **k: c.gap(F, *a, on=on, **k)
    g(c.side(stroke([(1.115, .232), (1.105, .60), (1.112, .95), (1.150, 1.085), (1.120, 1.150), (.80, 1.455), (.53, 1.690), (.38, 1.775), (.20, 1.800), (-.12, 1.803), (-.195, 1.770), (-.215, 1.68), (-.218, 1.20), (-.218, .30), (-.218, .232)]), .5))
    sl = [(-.195, 1.770), (-.27, 1.800), (-.36, 1.803), (-1.18, 1.803), (-1.262, 1.79), (-1.288, 1.73), (-1.288, 1.10), (-1.288, .815)]; ar = [(XR+(R+.050)*math.cos(a), RW+(R+.050)*math.sin(a)) for a in np.linspace(1.20, -.10, 8)]; g(c.side(stroke(sl+ar[:-1]+[(-1.006, .232)]), .5))
    c.sink(c.side(rrect(-1.80, 1.128, .96, .034, .014), .5), 'track', 'dark' if far else 'trim', .022, .003, 'trim', on=on) if not far else c.region(c.side(rrect(-1.80, 1.128, .96, .034, .014), .5), 'track', 'trim', on=on)
    g(c.top(stroke(arc(1.352, .17, -.1, .80)+[(1.28, .845), (1.50, .848), (1.75, .826), (1.98, .790), (2.1, .765)]), .90))
    g(c.side(stroke([(1.80, .60), (1.90, .665), (1.975, .77), (2.02, .90)]), .5)); g(c.side(stroke([(-1.83, .52), (-2.05, .560), (-2.35, .575), (-2.7, .575)]), .5))
    g(c.rear(stroke([(0, .575), (0, 1.838)], 0, False), -2.2)); g(c.rear(stroke([(.0, .575), (.70, .575), (.765, .59), (.786, .65), (.786, 1.35), (.765, 1.66), (.735, 1.795), (.66, 1.836), (0, 1.846)]), -2.2)); g(c.rear(stroke([(.786, .575), (1., .575)], 0, False), -2.2))
    fl = rrect(-2.075, .845, .15, .15, .03); near and c.gap(c.side(lambda u, v: np.abs(fl(u, v)), .5, signed=-1), .003, on=on)
    if not far:   # two slashes behind the arch and the name along the sliding door
        for k in (0, 1): c.region(c.side(poly([(-.330-.10*k, .515), (-.275-.10*k, .515), (-.215-.10*k, .640), (-.270-.10*k, .640)], .003), .5), f'sl{k}', 'gloss', on=on)
    # ---- parts that shape the outline: roof spoiler, mirrors, skirts, splitter, exhausts
    def wing(x, y, z):
        a = np.abs(z); Y = y+.040*z*z; t = np.clip((-2.36-x)/.28, 0, 1); f = smax(Y-(1.908+.004*t), (1.862+.022*t)-Y, .016); f = smax(f, -2.640+.10*z*z-x, .02); f = smax(f, x+2.33, .01); return smax(f, a-.735+.10*t, .05)
    c.sdf('paint', wing, (-2.65, 1.80, -.78), (-2.30, 1.94, .78), .008, False, 2, 3500); c.lod < 2 and c.tube('brake', [(-2.637+.10*z*z, 1.885-.04*z*z, z) for z in np.linspace(-.22, .22, 7)], .0065, 6, False, 1)
    def mir(x, y, z): u = x-.985-.16*(z-1.05); b = ((np.abs(u/.078)**2.6+np.abs((y-1.285)/(.118-.10*np.clip(z-1.07, -.05, .1)))**3.4+np.abs((z-1.055)/.108)**3.2)**(1/3)-1)*.06; return smax(b, .945+.16*(z-1.05)-x, .012)
    c.sdf(lambda V, N: [('gloss', (V[:, 1] < 1.225) | (N[:, 0] < -.8)), ('paint', V[:, 0] > -9)], mir, (.86, 1.14, .92), (1.10, 1.43, 1.19), .007, True, 2, 2400); c.sdf('gloss', lambda x, y, z: smax(np.hypot((x-1.00-.2*(z-.95))/2.0, y-1.185-.35*(z-.95))-.019, np.abs(z-.945)-.075, .01), (.92, 1.11, .84), (1.09, 1.26, 1.04), .006, True, 1, 900)
    c.extrude('refl', [(.9445+.16*(z-1.05), y, z) for z, y in [(1.053+.082*math.copysign(abs(math.cos(t))**.6, math.cos(t)), 1.290+.092*math.copysign(abs(math.sin(t))**.6, math.sin(t))) for t in np.linspace(0, 2*math.pi, 24, endpoint=False)]], (-.002, 0, 0), lod=1, bevel=.0008); c.tube('amber', [(1.050-.9*(z-1.04)**2, 1.262, z) for z in np.linspace(.99, 1.125, 6)], .005, 6)
    S = []   # side skirt
    for x in np.linspace(-1.005, 1.085, (15, 7, 3)[c.lod]): e = .012*ease(.2, 1.0, abs((x-.04)/1.045)); z = sd(x, .30)[2]; S.append([(x, .118, z-.10), (x, .112, z+.012+e), (x, .122, z+.020+e), (x, .150, z+.016+e*.5), (x, .235, z+.004), (x, .240, z-.05)])
    c.loft('trim', S, True, 2, crease=30)
    o = [(1.915, .868), (2.06, .820), (2.205, .725), (2.305, .585), (2.356, .40), (2.378, .15)]; o = smooth_pts(o+[(2.380, 0)]+[(x, -z) for x, z in o[::-1]], (6, 3, 1)[c.lod]); c.loft('trim', [[(x-.10, .152, z*.93), (x-.004, .138, z), (x, .144, z), (x-.002, .154, z), (x-.03, .162, z*.985), (x-.10, .180, z*.93)] for x, z in o], False, 2, crease=30)
    for z in (.555,): c.exhaust((-2.560, .280, z), .055, .16, (-1, 0, 0), 'chrome', squash=(1.25, .9)); c.lathe('gunmetal', [(.0605, -.14), (.0625, -.13), (.0625, -.02), (.058, -.012)], (-2.560, .280, z), (-1, 0, 0), 28, lod=1, squash=(1.25, .9))
    if far: return
    if near:
        for z in (0, .20, .40): c.extrude('gloss', [(-2.20, .27, z-.004), (-2.50, .235, z-.004), (-2.548, .26, z-.004), (-2.548, .36, z-.004), (-2.50, .42, z-.004), (-2.30, .42, z-.004)], (0, 0, .008), z > 0, lod=0)
    # ---- headlamps: light guide along the lower edge, two square modules, stepped blades outside
    c.tube('drl', [fr(z, y, -.012) for z, y in ((.476, .7935), (.56, .7925), (.64, .7935), (.715, .806), (.785, .824), (.858, .870))], .0068, 8, lod=1)
    for z, y in ((.545, .820), (.630, .824)): c.projector(fr(z, y, -.034), (1, 0, .06), .0165)
    for i in range(3): z = .705+.040*i; c.tube('drl' if i < 2 else 'amber', [fr(z, .822+.33*(z-.705), -.028), fr(z+.012, .855+.33*(z-.705), -.028)], .0045, 6, soft=False)
    c.tube('refl', [fr(z, y, -.020) for z, y in ((.478, .8365), (.60, .8455), (.75, .880), (.85, .915))], .003, 6)
    for i in range(3): y = .600-.060*i; c.tube('drl', [fr(.735, y-.006, -.018), fr(.835, y+.016, -.012)], .006, 8, lod=1, soft=False)
    # ---- tail lamps: tall light guide, brake column, indicator and reversing cells
    cr = lambda y, z, d=.013: rr(z, y)+[d, 0, -.004]
    c.tube('tail', [cr(y, z) for y, z in ((.712, .835), (.712, .878), (.90, .882), (1.10, .878), (1.300, .858), (1.300, .826))], .0065, 8, lod=1, soft=False)
    c.loft('brake', [[cr(y, z, .020) for z in np.linspace(.862, .822, 4)] for y in np.linspace(.86, 1.12, 5)], lod=1, caps=False, closed=False); c.loft('amber', [[cr(y, z, .020) for z in np.linspace(.850, .820, 4)] for y in np.linspace(1.150, 1.270, 3)], lod=1, caps=False, closed=False); c.loft('refl', [[cr(y, z, .020) for z in np.linspace(.862, .822, 4)] for y in np.linspace(.740, .835, 3)], lod=1, caps=False, closed=False)
    # ---- badges, plates, lettering
    for i, ch in enumerate('HALDEN'): z = (2.5-i)*.062; p, n = B.hit((3.2, .814, z), (-1, 0, 0)); T = np.cross(up, n); c.text('plate', ch, p+n*.0006, T, np.cross(n, T), .024, .002, stretch=1.15)
    p = fr(0, .478); c.plate(p+[.004, 0, 0], 'HK 21 SP', 1, .46, .100); p = rr(-.41, .800); c.plate(p-[.004, 0, 0], 'HK 21 SP', -1, .46, .105)
    for tx, z, w, h_ in (('HALDEN', -.41, .044, 1.080), ('KURIER', .37, .044, 1.080)):
        n = len(tx); [c.text('plate', ch, rr(z+(i-(n-1)/2)*.058, h_), (0, 0, 1), up, w*.8, .003) for i, ch in enumerate(tx)]
    c.text('plate', 'SPORT', rr(.37, 1.025), (0, 0, 1), up, .022, .002, style='oblique')
    for s in (1, -1):
        a = 0
        for ch, w in zip('KURIER' if s > 0 else 'REIRUK', (.068, .070, .062, .040, .062, .066) if s > 0 else (.066, .062, .040, .062, .070, .068)): x = -.868+a+w/2; a += w; p, n = B.hit((x, .5775, 2*s), (0, 0, -s)); c.text('gloss', ch, p+n*.0002, (s, 0, 0), up, .070, .0010, style='oblique')
    # ---- doors: pull handles, rear latch, hinges, slider track end
    def pull(cx, cy, w): p, n = B.hit((cx, cy, 2), (0, 0, -1)); c.sdf('gloss', lambda x, y, z: smax((np.sqrt(((x-cx)/w)**4+((y-cy)/.0165)**4)-1)*.012, np.abs(z-p[2]-.014-.012*(1-((x-cx)/w)**2))-.008, .008), (cx-w-.01, cy-.03, p[2]-.01), (cx+w+.01, cy+.03, p[2]+.05), .0045, lod=1, tris=1000)
    pull(-.080, 1.010, .098); pull(-.390, 1.030, .098)
    p = rr(.095, .960); c.sdf('gloss', lambda x, y, z: smax((np.sqrt(((y-.960)/.095)**4+((z-.095)/.018)**4)-1)*.012, np.abs(x-p[0]+.016)-.010, .008), (p[0]-.04, .85, .06), (p[0]+.01, 1.07, .13), .0045, False, 1, 1000)
    for y in (.66, 1.40, 1.72): p, n = B.hit((-2.448, y, 2), (0, 0, -1)); c.sdf('trim', lambda x, Y, z: smax(smax(np.abs(Y-y)-.028, np.abs(x+2.448)-.034, .012), np.abs(z-p[2])-.007, .006), (-2.49, y-.04, p[2]-.02), (-2.41, y+.04, p[2]+.02), .005, True, 0, 500)
    # ---- wipers, washer jets, roof aerial
    W = lambda x, z, d=.010: (lambda q: q[0]+q[1]*d)(B.hit((x, 2.4, z), (0, -1, 0))); xb = lambda z: 1.318-.17*z*z
    for z0, z1, e in ((-.62, .08, .10), (.02, .66, .10)):
        a = W(xb(z0)+.030, z0, .014); f = lambda t: W(xb(z0+(z1-z0)*t)-.014-e*t**1.2, z0+(z1-z0)*t, .015); c.lathe('trim', [(.0005, .012), (.013, .010), (.015, -.014)], a, (.5, 1, 0), 14, False); c.tube('trim', [a, f(.15), f(.55)], [.009, .008, .005], 7, False); c.tube('rubber', [f(t)-up*.004 for t in np.linspace(.08, 1.08, 9)], .0055, 5, False)
    c.sdf('gloss', lambda x, y, z: smax(np.abs(z)-.032*np.clip((1.990-y)/.08, 0, 1)**.7*np.clip(1-((x-.02)/.12)**2, 0, 1)**.5-.0025, y-1.980+3.2*np.maximum(x+.03, 0)**1.6+30*np.maximum(-.045-x, 0)**2, .008), (-.12, 1.86, -.05), (.16, 2.0, .05), .005, False, 1, 700)
META = dict(bot=.17, head=[2.18, .83, .66], tail=[-2.47, 1.0, .87], mirror=[.98, 1.25, 1.10])
if __name__ == '__main__': bake('kurier', make, META)
