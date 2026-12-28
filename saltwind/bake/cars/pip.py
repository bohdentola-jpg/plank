"""Aurel Pip 1.1: tiny three-door city hatchback, 1997, one careful owner and several careless ones.  python3 bake/cars/pip.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
G = 'grey'   # unpainted plastic: bumpers, strips, mirrors, handles
def form(c):
    X = [-1.70, -1.45, -1.15, -.70, -.20, .30, .75, 1.16, 1.45, 1.76]
    side0 = Grid(X, [.14, .28, .44, .60, .76, .90, 1.04], [
        [.60, .665, .70, .70, .70, .70, .70, .70, .65, .54],
        [.655, .725, .755, .75, .75, .75, .75, .755, .715, .60],
        [.68, .75, .782, .774, .772, .772, .774, .782, .745, .635],
        [.683, .755, .786, .782, .78, .78, .781, .786, .748, .64],
        [.668, .742, .770, .770, .770, .770, .768, .766, .728, .62],
        [.642, .716, .744, .745, .745, .745, .741, .732, .692, .585],
        [.60, .675, .70, .70, .70, .70, .695, .68, .635, .53]], .05)
    sh = curve([(-1.75, .835), (-.8, .825), (.2, .805), (1.0, .775), (1.75, .70)])
    def side(x, y):
        s = side0(x, y)+ridge(y-sh(x), .010, .12, .10, .014)*ease(1.62, 1.2, x)*ease(-1.66, -1.3, x)
        for xw in (1.16, -1.15): s = s+.016*ease(.405, .325, np.hypot(x-xw, y-.28))*ease(.10, .30, y)
        return s+.012*ease(.545, .530, y)*(ease(1.42, 1.45, x)+ease(-1.40, -1.43, x))
    tx = [-1.70, -1.4, -1.0, -.4, .2, .60, .82, 1.0, 1.16, 1.35, 1.52, 1.65, 1.76]; t0 = np.array([.94, .96, .965, .965, .965, .975, .968, .945, .918, .875, .82, .755, .66])
    top0 = Grid(tx, [0, .30, .50, .64, .78], [t0, t0-.006, t0-.018, t0-.045-np.array([0]*8+[.0, .005, .01, .02, .03]), t0-.115-np.array([0]*8+[.0, .01, .03, .05, .07])], .045)
    hl = curve([(.75, .50), (1.2, .455), (1.7, .36)]); top = lambda x, z: top0(x, z)+ridge(z-hl(x), .009, .16, .10, .016)*ease(.82, 1.1, x)*ease(1.70, 1.45, x)
    ny = [.12, .22, .36, .48, .60, .70, .80, .95]; n0 = np.array([1.655, 1.715, 1.742, 1.742, 1.728, 1.695, 1.62, 1.42])
    nose0 = Grid(ny, [0, .28, .46, .60, .74], [n0, n0-.016, n0-.058, n0-.128, n0-.27], .035); nose = lambda y, z: nose0(y, z)+.018*ease(.545, .530, y)
    ty = [.14, .26, .40, .52, .68, .84, .96, 1.08, 1.25]; q0 = np.array([-1.60, -1.66, -1.682, -1.682, -1.672, -1.65, -1.625, -1.60, -1.56])
    tail0 = Grid(ty, [0, .30, .48, .62, .76], [q0, q0+.012, q0+.045, q0+.108, q0+.24], .03); tail = lambda y, z: tail0(y, z)-.018*ease(.530, .515, y)
    gb = np.array([.605, .66, .70, .718, .722, .715, .692, .64]); gside = Grid([-1.7, -1.5, -1.2, -.7, -.2, .3, .6, .9], [.90, 1.04, 1.18, 1.30, 1.42], [gb, gb-.032, gb-.072, gb-.118, gb-.172], .04)
    rx = [-1.82, -1.68, -1.60, -1.50, -1.39, -1.15, -.7, -.25, .08, .28, .55, .80, 1.0, 1.25]; r0 = np.array([.60, .85, 1.015, 1.20, 1.318, 1.372, 1.402, 1.403, 1.372, 1.300, 1.142, .985, .86, .70])
    roof = Grid(rx, [0, .28, .46, .62], [r0, r0-.010, r0-.034-np.array([.03]*4+[0]*6+[.01]*4), r0-.075-np.array([.07]*4+[.01]+[0]*5+[.03]*4)], .035)
    bottom = lambda x, z: .150+.08*np.clip((-x-1.35)/.35, 0, 1)**1.5+.05*np.clip((x-1.45)/.3, 0, 1)
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(56000, 6500, 1700), k=dict(side_top=lambda x: .10+.06*ease(.7, 1.5, x), nose=.10, tail=.09, bottom=.05, roof=lambda x: .13, join=.05))
def make(c):
    form(c); B = c.body; near = c.lod == 0; on = ['paint']; up = np.array([0, 1., 0])
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2, z), (0, -1, 0)); return p+n*d
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    lift = lambda F, n, m, h=.006, r=.002, on=on: c.lift(F, n, m, h, r, on=on) if near else c.region(F, n, m, on)
    # ---- glass in fat black rubbers
    ws = poly([(.805, -.2), (.80, .22), (.772, .42), (.715, .565), (.665, .582), (.240, .470), (.205, .40), (.182, .22), (.178, -.2)], .035); c.glass(c.top(ws, .85), 'ws', frame=.020, frame_mat='rubber')
    dg = poly([(.585, .978), (.185, 1.268), (.02, 1.306), (-.405, 1.312), (-.425, .966), (.45, .966)], .032); c.glass(c.side(dg, .4), 'dg', frame=.015, frame_mat='rubber')
    qg = poly([(-.505, .967), (-.488, 1.311), (-.85, 1.292), (-1.12, 1.235), (-1.235, 1.135), (-1.215, 1.040), (-1.08, .985), (-.80, .967)], .055); c.glass(c.side(qg, .4), 'qg', frame=.015, frame_mat='rubber')
    rg = poly([(-.2, 1.262), (.37, 1.250), (.435, 1.215), (.475, 1.035), (.44, .995), (-.2, .985)], .045); c.glass(c.rear(rg, -1.3), 'rg', frame=.018, frame_mat='rubber')
    # ---- openings, bumpers, strips
    c.arch(0, .318, lip=.035); c.arch(1, .318, lip=.035); c.post = [(*e[:8], 'trim', *e[9:]) if e[0] == 'arch' else e for e in c.post]   # black plastic arch liners
    c.region(lambda P: np.maximum(P[:, 1]-.537, 1.435-P[:, 0]), 'fb', G, on=on); c.region(lambda P: np.maximum(P[:, 1]-.522, 1.415+P[:, 0]), 'rb', G, on=on)
    c.region(lambda P: P[:, 1]-.168, 'floor', 'dark')
    # ---- face
    lp = [(.352, .640), (.375, .700), (.445, .735), (.535, .735), (.598, .700), (.612, .640), (.585, .588), (.505, .566), (.415, .572), (.366, .600)]; lamp = poly(lp, soft=True); cutl = lambda u, v: u-.545-.10*(v-.65)
    c.region(lambda P: c.front(lamp, 1.2)(P)-.007, 'lamp_b', 'rubber', on=on)
    c.lamp(c.front(inter(lamp, cutl), 1.2), 'head', .07, (-1, 0, 0), housing='refl', lens='lens', seal=.0, on=['lamp_b']); c.lamp(c.front(inter(lamp, lambda u, v: .006-cutl(u, v)), 1.2), 'ind', .022, (-1, 0, 0), housing='amber', lens='lensA' if c.lod == 2 else 'lens', seal=0, on=['lamp_b'])
    sm = poly([(-.2, .642), (0, .640), (.16, .646), (.262, .664), (.278, .650), (.262, .622), (.16, .600), (0, .593), (-.2, .595)], .012); c.region(lambda P: c.front(sm, 1.4)(P)-.009, 'sm_f', G, on=on); c.grille(c.front(sm, 1.4), 'smile', mesh_mat('bar', .0165, .007), 'front', depth=.05, inset=.012, r=.003, wall=G, on=['sm_f'])
    mo = poly([(-.2, .330), (.33, .330), (.375, .300), (.35, .245), (-.2, .238)], .02); c.grille(c.front(mo, 1.4), 'mouth', slats(.030, .010) if near else 'mesh-{}-bar-300-100', 'front', G, depth=.09, inset=.012, thick=.012, r=.006, wall=G, on=['fb'], cell=.03)
    # ---- rear lamps
    tl = poly([(.518, .680), (.512, .765), (.528, .845), (.575, .882), (.640, .858), (.72, .78), (.73, .66), (.64, .580), (.555, .592)], soft=True); c.region(lambda P: c.rear(tl, -1.2)(P)-.006, 'tl_b', 'rubber', on=on)
    c.lamp(c.rear(tl, -1.44), 'tail', .035, (1, 0, 0), housing='reflR', lens='lensR', seal=0, on=['tl_b'])
    # ---- shut lines
    c.gap(c.side(stroke([(.655, .985), (.708, .93), (.722, .82), (.728, .60), (.722, .34), (.700, .262), (.63, .238), (0, .235), (-.36, .238), (-.425, .262), (-.448, .34), (-.452, .60), (-.452, .95), (-.449, 1.345)]), .4), on=on)
    c.gap(c.side(stroke([(-.449, 1.345), (-.05, 1.340), (.10, 1.325), (.235, 1.270)]), .4), on=on)
    bz = curve([(.70, .640), (.80, .632), (1.0, .612), (1.25, .580), (1.42, .545), (1.56, .50), (1.64, .44), (1.70, .425)]); c.gap(c.top(stroke([(.765, .625), (.80, .632), (1.0, .612), (1.25, .580), (1.42, .545), (1.50, .521)]), .7), on=on); q = tp(1.50, .521); c.gap(c.front(stroke([(.521, q[1]), (.500, q[1]-.022), (.465, .757), (.40, .748), (.345, .725), (.32, .695), (.27, .688), (0, .684), (-.1, .684)]), 1.3), on=on)
    c.gap(c.rear(stroke([(.492, 1.36), (.525, 1.24), (.545, 1.06), (.535, .92), (.505, .84), (.495, .74), (.503, .64), (.51, .50)]), -1.2), on=on); c.gap(lambda P: np.maximum(np.abs(P[:, 0]+1.335+.03*(P[:, 2]/.5)**2), 1.25-P[:, 1]), on=on)
    c.gap(lambda P: np.maximum(np.abs(P[:, 1]-.537), 1.435-P[:, 0]), on=on+['fb']); c.gap(lambda P: np.maximum(np.abs(P[:, 1]-.522), 1.415+P[:, 0]), on=on+['rb'])
    c.gap(c.front(stroke([(.425, .575), (.425, .537)], 0, False), 1.4), on=on)
    near and c.gap(lambda P: np.maximum(np.abs(P[:, 1]-.468-.0*P[:, 0]), 1.47-P[:, 0]), .005, .006, .003, on=['fb'], floor=G); near and c.gap(lambda P: np.maximum(np.abs(P[:, 1]-.455), 1.45+P[:, 0]), .005, .006, .003, on=['rb'], floor=G)
    c.gap(c.top(stroke([(.16, .478), (-.10, .492), (-.60, .492), (-1.05, .478), (-1.325, .455)]), 1.2), .009, .006, .002, on=on, floor='rubber')
    ds = lambda x0, x1: poly([(x0, .474), (x0, .524), (x1, .524), (x1, .474)], .007)
    for i, (a, b) in enumerate(((-.835, -.459), (-.445, .720), (.735, .845))): lift(c.side(ds(a, b), .5), f'st{i}', G, .009, .004)
    fl = circle(-1.13, .775, .062); near and c.gap(c.side(lambda u, v: np.abs(fl(u, v)), .5, signed=1), .003, on=on)
    # the replaced wing from the scrapyard
    c.region(lambda P: np.maximum.reduce([.722-P[:, 0], bz(P[:, 0])-P[:, 2], np.where(P[:, 0] < .80, P[:, 1]-.97, -1)]), 'wing2', 'paint2', on=on)
    # ---- shapes that stay at every distance: mirrors, exhaust, aerial
    def egg(x, y, z): return ((np.abs((x-.545-.12*(z-.80))/.052)**2.4+np.abs((y-1.020-.05*(z-.80))/(.056-.10*np.clip(.80-z, 0, .1)))**2.6+np.abs((z-.812)/.082)**2.8)**(1/2.6)-1)*.05
    c.sdf(G, lambda x, y, z: smin(smax(egg(x, y, z), .517+.12*(z-.80)-x, .010), np.hypot((x-.560-.2*(z-.72))/2.2, y-.985-.25*(z-.72))-.014+1.*np.maximum(np.abs(z-.72)-.05, 0), .02), (.45, .93, .64), (.64, 1.11, .92), .0055, True, 2, 2600)
    c.extrude('refl', [(.5160+.12*(u+.012), 1.020+.05*u+v, .812+u) for u, v in [(.066*math.copysign(abs(math.cos(t))**.75, math.cos(t)), .043*math.copysign(abs(math.sin(t))**.75, math.sin(t))) for t in np.linspace(0, 2*math.pi, 28, endpoint=False)]], (-.0025, 0, 0), lod=1, bevel=.0008)
    p, n = B.hit((.10, 2, 0), (0, -1, 0)); c.lathe('rubber', [(.0005, .030), (.006, .028), (.009, .020), (.017, .006), (.020, .001), (.020, -.004)], p, n, 20, False, 1); a = p+n*.024; c.tube('trim', [a, a+[-.20, .16, 0], a+[-.42, .315, 0]], [.0028, .0024, .0016], 6, False, 2, soft=False); c.lathe('trim', [(.0005, .006), (.0035, .003), (.0035, -.003), (.0005, -.006)], a+[-.42, .315, 0], (-.8, .6, 0), 8, False)
    c.lathe('iron', [(.0150, -.10), (.0152, -.004), (.0165, 0), (.0178, -.003), (.0180, -.30)], (-1.700, .178, .36), (-1, -.10, 0), 18, False, 1); c.lathe('dark', [(.0005, -.06), (.0152, -.06)], (-1.700, .178, .36), (-1, -.10, 0), 12, False, 1); c.lathe('iron', [(.0005, .20), (.055, .19), (.066, .17), (.066, -.17), (.055, -.19), (.0005, -.20)], (-1.44, .215, .10), (0, 0, 1), 22, False, 1, squash=(1.25, .8))
    if c.lod > 1: return
    # ---- lamps: plain reflector bowls and bulbs behind fluted glass
    p = fr(.462, .650)-[.012, 0, 0]; c.lathe('chrome', [(.074, -.004), (.071, .001), (.067, -.002)], p-[.012, 0, 0], (1, 0, .05), 40); c.bowl(p-[.014, 0, 0], (1, 0, .05), .069, .050, lod=1); c.lathe('chrome', [(.0005, .004), (.012, .002), (.0145, -.004), (.0145, -.012)], p-[.024, 0, 0], (1, 0, .05), 20)
    for i in range(-5, 5): z = .462+.0145*(i+.5); e = .066*math.sqrt(max(0, 1-((z-.462)/.078)**2)); c.tube('lens', [fr(z, y, -.004) for y in np.linspace(.650-e, .650+e, 7)], .0022, 5, caps=False, soft=False)
    p, n = B.hit((3, .652, .575), (-1, 0, 0)); c.lathe('low', [(.0005, .004), (.007, 0), (.008, -.012)], p-[.016, 0, 0], (1, 0, .4), 12)
    zz = np.linspace(.49, .75, 261)
    for y0, y1, m in ((.800, .870, 'amber'), (.722, .791, 'brake'), (.660, .712, 'refl'), (.592, .650, 'tail')):   # coloured chambers that fill the outline
        S = []
        for y in np.linspace(y0, y1, 6): k = zz[tl(zz, 0*zz+y) < -.009]; S.append([rr(z, y, -.012) for z in np.linspace(k[-1], k[0], 9)])
        c.loft(m, S, lod=1, caps=False, closed=False, crease=60)
    c.tube('reflR', [rr(z, .796, -.004) for z in (.53, .60, .68, .715)], .003, 6); c.tube('reflR', [rr(z, .717, -.004) for z in (.53, .60, .68, .725)], .003, 6)
    # ---- plates, badges
    p = fr(0, .405); c.plate(p+[.004, 0, 0], 'PP 97 OK', 1, .42, .098); p = rr(0, .630); t = .10
    c.plate(rr(0, .605)-[.004, 0, 0], 'PP 97 OK', -1, .42, .098, tilt=.03); c.sdf(G, lambda x, y, z: smax(smax(np.abs(y-.682)-.017, np.abs(z)-.235, .02), np.abs(x-p[0]+.004)-.020, .012), (p[0]-.03, .66, -.26), (p[0]+.03, .705, .26), .005, False, 1, 1500)
    for i, ch in enumerate('AUREL'): z = (2-i)*.036; p, n = B.hit((3, .716, z), (-1, 0, 0)); T = np.cross(up, n); c.text('chrome', ch, p+n*.0004, T, np.cross(n, T), .0165, .003, stretch=1.2)
    for tx, z, y, w in (('P', .3315, .795, .040), ('i', .359, .795, .040), ('p', .3885, .795, .040), ('1.1', -.385, .795, .028)): q, n = B.hit((-3, y, z), (1, 0, 0)); r = np.array([0, 0, 1.]); c.text('chrome', tx, q+n*.0004, r-n*n[2], up, w, .004)
    # ---- door handles, locks, hatch lock, indicators on the wings
    p, n = B.hit((-.345, .800, 2), (0, 0, -1)); c.sdf(G, lambda x, y, z: smax(smax((np.sqrt((np.abs(x-p[0])/.075)**4+(np.abs(y-p[1])/.022)**4)**.5-1)*.02, np.abs(z-p[2])-.016, .008), -(smax((np.sqrt((np.abs(x-p[0]+.008)/.045)**4+(np.abs(y-p[1]+.012)/.012)**4)**.5-1)*.012, p[2]+.002-z, .003)), .004), (p[0]-.09, .765, p[2]-.02), (p[0]+.09, .835, p[2]+.025), .0035, lod=1, tris=2000)
    q, n = B.hit((-.345-.058, .755, 2), (0, 0, -1)); c.lathe('silver', [(.0005, .003), (.0075, .003), (.009, .0015), (.0095, -.002)], q, n, 16)
    q, n = B.hit((-3, .735, 0), (1, 0, 0)); c.lathe('trim', [(.0005, .006), (.010, .006), (.012, .004), (.0125, -.002)], q, n, 18, False)
    q, n = B.hit((.835, .640, 2), (0, 0, -1)); c.lathe('amber', [(.0005, .010), (.010, .008), (.0135, .003), (.0135, -.003)], q, n, 20, lod=1, squash=(1.5, 1), crease=60)
    # ---- wipers, washer jets
    W = lambda x, z, d=.010: (lambda q: q[0]+q[1]*d)(B.hit((x, 1.7, z), (0, -1, 0))); xb = curve([(-.6, .735), (-.4, .775), (0, .800), (.4, .775), (.6, .735)])
    for z0, z1, e in ((-.42, .02, .115), (.06, .47, .150)):
        a = W(float(xb(np.array([z0]))[0])+.030, z0, .014); f = lambda t: W(float(xb(np.array([z0+(z1-z0)*t]))[0])-.012-e*t**1.3, z0+(z1-z0)*t, .013); c.lathe('trim', [(.0005, .010), (.010, .008), (.012, -.012)], a, (.3, 1, 0), 14, False); c.tube('trim', [a, f(.18), f(.62)], [.0065, .006, .004], 7, False); c.tube('rubber', [f(t)-up*.004 for t in np.linspace(.12, 1.12, 8)], .0042, 5, False)
    q, n = B.hit((-3, .965, 0), (1, 0, 0)); c.lathe('trim', [(.0005, .022), (.011, .020), (.014, .010), (.016, -.002)], q, n, 16, False); V = lambda z, y, d=.012: rr(z, y, d); c.tube('trim', [q+n*.018, V(.06, 1.010, .016), V(.22, 1.020, .014)], [.008, .006, .004], 7, False); c.tube('rubber', [V(z, 1.012+.0*z, .009) for z in np.linspace(.04, .38, 6)], .0045, 5, False)
    for z in (.20,): q, n = B.hit((.99, 2, z), (0, -1, 0)); c.lathe('trim', [(.0005, .008), (.007, .007), (.010, .002), (.011, -.002)], q, n, 12)
    # ---- under the back: towing eye cover, fog lamp, wheel-arch liners, mud
    q = rr(-.40, .300); c.sdf('gloss', lambda x, y, z: smax(smax(np.abs(y-.300)-.028, np.abs(z+.40)-.052, .015), np.abs(x-q[0])-.010, .006), (q[0]-.02, .26, -.47), (q[0]+.02, .34, -.33), .005, False, 1, 700); c.extrude('reflR', [(q[0]-.0105, .300+v, -.40+u) for u, v in ((-.045, -.021), (.045, -.021), (.045, .021), (-.045, .021))], (-.003, 0, 0), False, 1)
META = dict(bot=.17, head=[1.67, .65, .47], tail=[-1.62, .73, .60], mirror=[.55, 1.0, .82])
if __name__ == '__main__': bake('pip', make, META)
