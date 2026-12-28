"""Tessaro Zenit: hybrid twelve-cylinder hypercar with a far-forward teardrop cabin and floating buttresses.  python3 bake/cars/zenit.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
def slab(u, v, w, t, r):
    """rounded bar cross-section: half width w, half thickness t"""
    a = np.abs(u)-w+r; b = np.abs(v)-t+r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0))+np.minimum(np.maximum(a, b), 0)-r
def make(c):
    c.budget = (None, 29000, 8800)
    X = [-2.32, -1.95, -1.36, -.85, -.35, .25, .80, 1.40, 1.90, 2.28]
    side0 = Grid(X, [.12, .28, .46, .64, .80, 1.0], [
        [.80, .90, .97, .97, .955, .945, .93, .92, .88, .74],
        [.90, .985, 1.025, .955, .860, .835, .885, .975, .945, .83],
        [.95, 1.015, 1.045, .950, .825, .800, .870, .995, .955, .85],
        [.965, 1.02, 1.045, .960, .860, .845, .885, .995, .945, .83],
        [.935, .985, 1.005, .945, .870, .845, .860, .945, .890, .77],
        [.83, .87, .88, .83, .75, .73, .74, .80, .75, .65]], .06)
    sh = curve([(-2.3, .86), (-1.6, .80), (-.9, .745), (0, .715), (.8, .70), (1.5, .69), (2.0, .60), (2.3, .50)])
    side = lambda x, y: side0(x, y)+ridge(y-sh(x), .016, .09, .15, .010)*ease(2.2, 1.8, x)
    top0 = Grid([-2.32, -2.0, -1.7, -1.36, -.95, -.45, .30, .80, 1.12, 1.40, 1.75, 2.05, 2.28], [0, .30, .55, .78, .96], [
        [.81, .785, .755, .72, .70, .73, .76, .76, .752, .682, .565, .455, .365],
        [.81, .785, .745, .705, .685, .72, .76, .76, .746, .670, .555, .448, .360],
        [.825, .815, .780, .745, .710, .745, .775, .77, .740, .700, .605, .480, .365],
        [.880, .915, .935, .930, .840, .79, .780, .78, .790, .825, .755, .585, .390],
        [.840, .875, .905, .905, .820, .765, .755, .755, .775, .805, .730, .555, .370]], .045)
    fl = curve([(1.0, .60), (1.4, .60), (1.8, .60), (2.1, .55), (2.3, .45)]); top = lambda x, z: top0(x, z)+ridge(z-fl(x), .010, .10, .14, .012)*ease(1.05, 1.35, x)*ease(2.2, 1.95, x)
    nose = Grid([.10, .18, .26, .34, .44, .58, .80], [0, .35, .62, .85, 1.0], [
        [2.21, 2.265, 2.285, 2.265, 2.16, 1.98, 1.70], [2.19, 2.245, 2.265, 2.245, 2.14, 1.96, 1.68], [2.12, 2.175, 2.195, 2.175, 2.08, 1.90, 1.62], [2.0, 2.04, 2.05, 2.03, 1.94, 1.78, 1.52], [1.86, 1.885, 1.89, 1.87, 1.79, 1.64, 1.38]], .03)
    tail = Grid([.12, .30, .46, .60, .74, .84, .92, 1.10], [0, .40, .70, .90, 1.04], [
        [-1.80, -2.02, -2.12, -2.17, -2.22, -2.265, -2.29, -2.28], [-1.80, -2.02, -2.12, -2.17, -2.22, -2.265, -2.29, -2.28], [-1.80, -2.00, -2.09, -2.14, -2.19, -2.235, -2.255, -2.25], [-1.76, -1.93, -2.01, -2.055, -2.10, -2.135, -2.15, -2.14], [-1.68, -1.82, -1.88, -1.92, -1.95, -1.975, -1.985, -1.98]], .022)
    gside = Grid([-1.7, -1.25, -.88, -.62, -.35, 0, .4, .8, 1.15], [.70, .80, .95, 1.06], [
        [.16, .30, .49, .665, .725, .758, .765, .725, .62], [.12, .24, .43, .630, .695, .732, .742, .695, .575], [.06, .16, .32, .47, .565, .618, .628, .570, .44], [.03, .10, .22, .35, .445, .505, .515, .445, .31]], .05)
    roof = Grid([-1.9, -1.5, -1.1, -.8, -.5, -.2, .1, .4, .7, .95, 1.12, 1.4], [0, .30, .52, .72], [
        [.66, .745, .850, .945, 1.030, 1.083, 1.098, 1.058, .955, .838, .752, .36], [.64, .725, .830, .927, 1.015, 1.071, 1.086, 1.044, .937, .815, .726, .33],
        [.60, .68, .785, .880, .970, 1.026, 1.040, .994, .882, .752, .66, .27], [.52, .60, .705, .80, .888, .943, .955, .905, .785, .65, .555, .18]], .05)
    bottom = lambda x, z: .105+.30*np.clip((-x-1.35)/.95, 0, 1)**1.35*ease(1.05, .55, z)+.03*np.clip((x-1.7)/.5, 0, 1)
    # ---- the floating buttresses: a flattened, leaning blade from the roof rail to the haunch
    by = curve([(.45, .94), (.1, .984), (-.2, 1.008), (-.4, 1.004), (-.7, .980), (-1.1, .945), (-1.5, .912), (-1.75, .875), (-2.0, .80)]); bz = curve([(.45, .45), (.1, .500), (-.2, .540), (-.4, .575), (-.7, .645), (-1.1, .715), (-1.5, .775), (-2.0, .800)])
    ba = curve([(.45, 40), (-.3, 42), (-.9, 38), (-1.5, 20), (-1.9, 8)]); bw = curve([(.45, .04), (0, .055), (-.35, .092), (-.7, .112), (-1.3, .125), (-1.9, .13)])
    def blade(x, y, z): a = np.radians(ba(x)); u = (z-bz(x))*np.cos(a)-(y-by(x))*np.sin(a); v = (z-bz(x))*np.sin(a)+(y-by(x))*np.cos(a)+.22*u*u; return np.maximum(slab(u, v, bw(x), .021, .018), np.maximum(x-.42, -1.98-x))
    # ---- air passages: nose to bonnet, front corners, behind the front wheels, side intakes, hollow tail
    ty = curve([(2.4, .225), (2.2, .235), (2.0, .285), (1.8, .40), (1.62, .56), (1.45, .74), (1.3, .92)]); tw = curve([(2.3, .50), (1.95, .46), (1.45, .40)])
    sy = curve([(-1.3, .72), (-1.1, .815), (-.85, .945), (-.6, 1.040), (-.35, 1.092), (-.1, 1.098)]); sw = curve([(-1.3, .05), (-1.0, .09), (-.6, .13), (-.3, .145)])
    vlo = curve([(0, .41), (.50, .41), (.68, .50), (.80, .655), (1.2, .675)]); vhi = curve([(0, .765), (.5, .770), (.8, .805), (1.0, .812)])
    wt = curve([(.40, .600), (.62, .640), (1.0, .670)]); wb = curve([(.40, .575), (.62, .430), (.80, .335), (1.0, .300)]); it = curve([(-.95, .700), (-.60, .675), (-.10, .615)]); ib = curve([(-.95, .370), (-.62, .420), (-.35, .515), (-.10, .598)])
    izf = curve([(-.95, .735), (-.65, .750), (-.42, .785), (-.20, .83), (.0, .90)]); wzf = curve([(.35, .92), (.55, .835), (.75, .815), (1.0, .815)])
    def holes(x, y, z):
        x1 = x+.30*z*z; s = slab(z, (y-ty(x1)-(top(x, z)-top(x, 0*z))*ease(2.05, 1.75, x))/np.sqrt(1+(ty(x+.01)-ty(x-.01))**2*2500), tw(x), .062, .050); s = np.maximum(s, 1.30-x)
        q = smax(smax(.655+.12*(y-.2)-z, np.maximum(.178-y, y-.375-.16*(z-.65)), .05), 1.875-x, .03)
        w = smax(smax(x-.950, wzf(x)-z, .03), smax(y-wt(x), wb(x)-y, .03), .03)
        i = smax(smax(smax(y-it(x), ib(x)-y, .04), izf(x)-z, .04), np.maximum(-.88-x, x-.1), .03)
        t = smax(smax(vlo(z)-y, y-vhi(z), .05), x+2.035, .03)
        m = np.maximum(slab(z, y-sy(x)-.002, sw(x)-.022, .026, .022), np.maximum(-.62-x, x+.14))
        return np.minimum.reduce([s, q, w, i, t]), m
    def mod(d, x, y, z):
        d = smin(d, blade(x, y, z), .045+.05*ease(-1.2, -1.5, x))
        d = smin(d, np.maximum(slab(z, y-sy(x), sw(x)+.25*np.clip(sy(x)-y, 0, .2), .048, .042), np.maximum(-1.25-x, x+.32+.35*(y-1.09))), .05); h, m = holes(x, y, z)
        return smax(smax(d, -h, .014), -m, .008)
    c.shape(side, top, nose, tail, gside, roof, bottom, k=dict(side_top=lambda x: .09+.05*ease(.7, 1.5, x), nose=.09, tail=.035, bottom=.05, roof=.10, join=.05), mod=mod, tris=(56000, 7200, 1900), step=(.0095, .014, .021))
    B = c.body; up = np.array([0, 1., 0]); az = lambda P: np.abs(P[:, 2]); inh = lambda P: np.minimum(*holes(P[:, 0], P[:, 1], az(P)))   # > 0 away from passages
    bl = lambda P: blade(P[:, 0], P[:, 1], az(P)); off = lambda F, d=.014: (lambda P: np.maximum(F(P), d-bl(P)))   # keeps a trim off the buttress
    out = lambda F, d=.012: (lambda P: np.maximum(F(P), d-inh(P))); fine = c.lod < 2
    # ---- materials of the passages, engine bay cover
    chan = poly([(-.40, -.2), (-.40, .60), (-.60, .60), (-1.0, .575), (-1.45, .53), (-1.72, .40), (-1.78, .20), (-1.78, -.2)], .06); c.region(off(c.top(chan, .6), .010), 'chan', 'carbon', on=['paint'])
    if c.lod == 0: c.skin.refine(lambda P: np.maximum(np.abs(c.base.val(P)+inh(P))-.014, inh(P)-.03), .020)
    void = lambda P: np.maximum(c.base.val(P)+inh(P), inh(P)-.03); c.region(lambda P: np.maximum(void(P), P[:, 1]-.98), 'ductw', 'carbon' if fine else 'dark'); c.skin.snap('ductw', lambda P: c.base.val(P)+inh(P)); c.skin.lip(inh, c.base, ('ductw', 'scoopw', 'tailback', 'intback', 'cornb')); c.region(lambda P: np.maximum(holes(P[:, 0], P[:, 1], az(P))[1]-.004, .98-P[:, 1]), 'scoopw', 'dark')   # the border lies exactly on the crease
    if fine:
        c.region(lambda P: np.maximum(np.maximum(void(P), -2.045-P[:, 0]), P[:, 0]+1.9), 'tailback', mesh_mat('hex', .026, .0045).format('f'), on=['ductw']); c.region(lambda P: np.maximum(np.maximum(void(P), -.90-P[:, 0]), P[:, 0]+.855), 'intback', mesh_mat('hex', .020, .0036).format('f'), on=['ductw'])
        c.region(lambda P: np.maximum(np.maximum(void(P), P[:, 0]-1.895), .5-az(P)), 'cornb', mesh_mat('hex', .020, .0036).format('f'), on=['ductw'])
    # ---- glass canopy
    ws = poly([(1.085, -.2), (1.075, .22), (1.02, .44), (.915, .585), (.26, .425), (.215, .30), (.20, -.2)], .035); c.glass(off(c.top(ws, .70)), 'ws', frame=.020)
    dlo = poly([(.77, .835), (.60, .915), (.35, .972), (.05, 1.000), (-.25, 1.000), (-.66, .945), (-.76, .865), (-.66, .822), (-.3, .812), (.3, .815)], .035); bp = stroke([(-.40, 1.2), (-.33, .75)], .04, False)
    c.region(off(c.side(lambda u, v: dlo(u, v)-.014, .30), .008), 'dlo_f', 'gloss'); c.sink(off(c.side(minus(dlo, bp), .30), .018), 'dlo', 'glass', .003 if c.lod == 0 else .001, .0012, 'rubber', on=['dlo_f'])
    crown = poly([(.17, -.2), (.165, .395), (-.10, .392), (-.34, .46), (-.60, .60), (-.60, -.2)], .04); c.region(off(c.top(crown, .85), .008), 'crown', 'gloss', on=['paint'])
    # ---- openings and lower carbon
    c.arch(0, .388, lip=.055); c.arch(1, .403, lip=.055)
    cl = curve([(-2.4, .47), (-1.9, .45), (-1.72, .41), (-1.0, .345), (-.62, .400), (-.35, .480), (-.10, .515), (.30, .46), (.62, .375), (.95, .285), (1.7, .205), (2.0, .190), (2.4, .186)])
    c.region(lambda P: P[:, 1]-cl(P[:, 0]), 'lower', 'carbon', on=['paint']); c.region(lambda P: P[:, 1]-.128, 'floor', 'dark', on=['lower', 'paint'])
    rv = poly([(.66, .285), (.93, .315), (.945, .50), (.80, .515), (.69, .43)], .03); c.grille(out(c.rear(rv, -1.6)), 'rearv', mesh_mat('hex', .020, .0036), 'rear', depth=.06, inset=.02, r=.005)
    if fine: c.grille(off(c.top(poly([(-1.08, .30), (-1.08, .50), (-1.40, .50), (-1.60, .43), (-1.60, .24), (-1.40, .25)], .03), .55), .03), 'deckv', (lambda u, v: np.abs(np.mod(u, .064)-.032)-.014), 'top', 'gloss', depth=.06, inset=.010, r=.004)
    # ---- lamps: one long slit along each front wing
    lp = [(2.050, .500), (1.93, .690), (1.78, .840), (1.58, .930)]; ls = stroke(lp); lw = lambda u: .010+.012*ease(1.56, 1.80, u)*ease(2.07, 1.93, u); c.lamp(c.top(lambda u, v: ls(u, v)-lw(u), .4), 'head', .05, (-.45, -.90, -.1), lens='lens', seal=.003)
    # ---- shut lines
    if fine:
        dr = lambda p: c.gap(out(off(c.side(stroke(p), .4)))); dr([(.93, .80), (.915, .70), (.86, .665)]); dr([(-.50, .81), (-.475, .74), (-.46, .665)]); c.gap(lambda P: np.maximum(np.maximum(np.abs(P[:, 1]-cl(P[:, 0])), .5-az(P)), .010-inh(P)), on=['lower', 'paint'] if c.lod == 0 else None)
        c.gap(out(c.top(stroke([(1.115, -.1), (1.10, .28), (1.03, .52), (.95, .66), (.93, .90)]), .5))); c.gap(out(c.top(stroke([(1.09, .45), (1.35, .53), (1.75, .54), (2.03, .505)]), .3)))
        c.gap(out(off(c.side(stroke([(-1.72, .42), (-1.80, .58), (-1.86, .72), (-1.98, .80)]), .5)))); c.gap(out(off(c.top(stroke([(-1.78, .30), (-1.90, .45), (-2.0, .70), (-1.98, .82)]), .6))))
    if c.lod == 0: c.gap(out(c.side(loop([(-1.38, .90), (-1.23, .90), (-1.23, .825), (-1.38, .825)], .03), .5, signed=-1)), .003); c.gap(out(c.side(lambda u, v: np.abs(rrect(-.36, .755, .13, .022, .011)(u, v)), .4)), .003)
    # ---- hollow lamp blades hanging free in the tail
    lb = [(-2.225, .690, .29), (-2.215, .690, .58), (-2.145, .705, .84), (-2.04, .730, .965), (-1.955, .765, 1.000), (-2.04, .787, .985), (-2.155, .785, .865), (-2.235, .768, .60), (-2.250, .735, .33)]
    cp = smooth_pts(lb, (8, 4, 2)[c.lod], True); cp = np.concatenate([cp, cp[:1]]); c.tube('gloss', cp, .0125, 12, lod=1, caps=False, soft=False); n = np.gradient(cp, axis=0); d = np.array([-.75, 0, .66])*np.array([1, 1, 1]); d = np.stack([-np.interp(cp[:, 2], [.3, .7, 1.0], [1, .9, .35]), 0*cp[:, 0], np.interp(cp[:, 2], [.3, .7, 1.0], [0, .4, .94])], 1); c.tube('tail', cp+d*.0085, .0098, (8, 8, 12)[c.lod], lod=2, caps=False, soft=False)
    # ---- wing on two rams, splitter, side blades, diffuser fins
    foil = lambda x, y, ch, t, a: [(x+ch*(.5-u)*math.cos(a)-w*math.sin(a), y+w*math.cos(a)-ch*(.5-u)*math.sin(a)) for u, w in [(q, t*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.16*ch*q*(1-q)) for q in np.linspace(0, 1, (16, 8, 4)[c.lod])]+[(q, -t*.55*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.16*ch*q*(1-q)) for q in np.linspace(1, 0, (16, 8, 4)[c.lod])[1:-1]]]
    wz = np.linspace(-.80, .80, (33, 13, 7)[c.lod]); c.loft('carbon', [[(a, b, z) for a, b in foil(-2.13+.10*(abs(z)/.8)**2.5, 1.022-.070*(abs(z)/.8)**3, .29-.13*(abs(z)/.8)**2.5, .032-.012*(abs(z)/.8)**3, -.13)] for z in wz], False, 2, crease=50)
    o = smooth_pts([(1.80, .965), (1.95, .950), (2.12, .82), (2.25, .55), (2.315, .22), (2.325, 0)], (8, 4, 2)[c.lod]).tolist(); c.extrude('carbon', [(x, .092, z) for x, z in o]+[(x, .092, -z) for x, z in o[::-1][1:]], (0, .012, 0), False, 2, .003)
    c.extrude('carbon', [(.88, .105, .88), (.90, .105, .985), (.70, .105, 1.005), (-.70, .105, 1.015), (-.92, .105, 1.03), (-.92, .105, .88)], (0, .012, 0), lod=2)
    if c.lod > 1: return
    c.extrude('carbon', [(-.915, .112, 1.018), (-.60, .112, 1.008), (-.80, .20, 1.012), (-.915, .235, 1.018)], (0, 0, .010), lod=1)
    for z in (.15, .34, .53, .70): c.extrude('carbon', [(-1.50, .115, z), (-2.0, .125, z), (-2.10, .19, z), (-2.095, .36, z), (-1.95, .34, z), (-1.5, .16, z)], (0, 0, .008), lod=1)
    c.tube('chrome', [(-2.055, .79, .36), (-2.105, 1.008, .36)], .013, 12, lod=1, soft=False); c.tube('gunmetal', [(-2.050, .74, .36), (-2.079, .885, .36)], .022, 14, lod=1, soft=False); c.lathe('gloss', [(.042, -.02), (.042, .010), (.036, .016), (.022, .018)], (-2.058, .805, .36), (-.12, 1, 0), 28, lod=0)
    c.extrude('carbon', [(1.62, .505, -.006), (1.80, .335, -.006), (2.0, .215, -.006), (2.20, .165, -.006), (2.235, .235, -.006), (2.20, .30, -.006), (2.0, .355, -.006), (1.80, .47, -.006), (1.70, .57, -.006)], (0, 0, .012), False, 1)
    # ---- front lamp internals and corner vanes
    def on_top(x, z, d=0.): p, n = B.hit((x, 1.3, z), (0, -1, 0)); return p-n*d
    P = smooth_pts(lp, 6); c.tube('drl', [on_top(x+.006, z+.007, .012) for x, z in P[1:-1]], .0048, 8, lod=1, soft=False)
    if c.lod == 0:
        for x, z in ((1.955, .640), (1.905, .708), (1.850, .770)): c.projector(on_top(x-.004, z-.005, .034), (.93, .30, .10), .0125)
        c.tube('amber', [on_top(x-.005, z-.004, .016) for x, z in P[-6:-1]], .0035, 6, soft=False)
    for z in (.75, .86): c.extrude('carbon', [(1.88, .18, z), (2.13-.9*(z-.70)**1.2, .18, z), (2.14-.9*(z-.70)**1.2, .27, z), (1.99, .395, z), (1.88, .395, z)], (0, .0, .007), lod=1)
    c.tube('brake', [(-2.205, .728, .34), (-2.20, .731, .55), (-2.15, .742, .76), (-2.06, .757, .91)], [.006, .010, .010, .005], 10, lod=1, flat=.6)
    for q in ((-2.02, .725, .52), (-2.0, .74, .80)): c.tube('gloss', [q, (q[0]-.20, q[1]-.005, q[2]+.01)], .008, 8, soft=False)
    # ---- exhausts, plate, badges, handles, wiper, mirrors
    for z, r in ((0, .062), (.138, .050)): c.exhaust((-2.235, .635, z), r, .26, mat='alu', sym=z > 0); c.lathe('alu', [(r*1.005, -.03), (r*1.02, -.002), (r*.99, .002), (r*.93, .001)], (-2.235, .635, z), (-1, 0, 0), 36, z > 0, 0)
    for z, q in ((0, .062), (.138, .050)): c.lathe('dark', [(q*.875, -.13), (.0005, -.13)], (-2.235, .635, z), (-1, 0, 0), 24, z > 0, 1)
    c.extrude('gunmetal', [(-2.060, y, z) for z, y in smooth_pts([(-.24, .635), (-.20, .705), (0, .725), (.20, .705), (.24, .635), (.20, .570), (0, .548), (-.20, .570)], 6, True)], (-.012, 0, 0), False, 1, .004)
    c.plate((-2.10, .468, 0), 'ZE 27 TS', -1, tilt=-.06)
    if c.lod == 0:
        p, n = B.hit((-3, .372, 0), (1, 0, 0)); c.text('chrome', 'TESSARO', p+n*.001, (0, 0, 1), up, .022, .003, space=.8, font='DejaVu Sans', weight='normal')
        p, n = B.hit((2.10, 1.2, 0), (0, -1, 0)); c.lathe('chrome', [(.0005, .0045), (.018, .004), (.024, .002), (.025, -.002)], p, n, 28, False, 0); c.lathe('gloss', [(.0005, .0052), (.015, .0047)], p, n, 24, False, 0)
        def on_ws(x, z): p, n = B.hit((x, 1.6, z), (0, -1, 0)); return p+n*.012
        c.tube('trim', [on_ws(1.075, -.02), on_ws(.95, -.035), on_ws(.75, -.05), on_ws(.58, -.06)], [.008, .007, .0045, .003], 6, False, 0); c.tube('rubber', [on_ws(1.0, -.045)-up*.006, on_ws(.80, -.06)-up*.006, on_ws(.52, -.075)-up*.006], .004, 5, False, 0)
    def mir(x, y, z): u = x-.60; v = y-.945-.12*(z-.95); w = z-.955; b = (np.abs(u/.085)**2.4+np.abs(v/.046)**2.4+np.abs(w/.105)**2.8)**(1/2.6)-1; return smax(b*.045, (.565+.2*w)-x, .010)
    c.sdf(lambda V, N: [('gloss', (N[:, 0] < -.75)), ('carbon', V[:, 1] < .935), ('paint', V[:, 0] > -9)], mir, (.48, .88, .83), (.71, 1.02, 1.08), .005, tris=3400)
    c.loft('refl', [[(.567+.2*(z-.955)-.005, .945+.12*(z-.95)+.029*k*(1-(abs(z-.955)/.092)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.866, 1.044, 13)], caps=False, closed=False)
    c.sdf('carbon', lambda x, y, z: np.maximum(np.maximum(np.hypot((x-.68+.35*(z-.74))/2.2, y-.845-.45*(z-.74))-.0085, .70-z), z-.92), (.52, .78, .68), (.80, .97, .94), .0045, tris=700)
if __name__ == '__main__': bake('zenit', make, dict(bot=.11, head=[1.92, .60, .72], tail=[-2.18, .76, .72], mirror=[.80, .93, .92]))
