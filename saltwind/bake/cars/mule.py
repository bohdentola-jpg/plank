"""Nordhavn Mule 2.0: compact single-cab working pickup, 1988.  python3 bake/cars/mule.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from carkit import *
XF, XR, R = 1.36, -1.40, .368
RAIL, FLOOR, BZ, BX0, BX1 = 1.000, .640, .718, -.812, -2.205    # bed: rail height, floor height, inner half width, front and rear inner ends
def form(c):
    X = [-2.34, -1.95, -1.4, -.8, 0, .7, 1.36, 1.80, 2.16]
    side0 = Grid(X, [.30, .45, .65, .82, .96, 1.08, 1.20], [
        [.735, .75, .755, .755, .755, .755, .755, .735, .69],
        [.77, .785, .79, .79, .79, .79, .79, .77, .72],
        [.795, .81, .815, .815, .815, .815, .815, .795, .743],
        [.80, .815, .82, .82, .82, .82, .82, .80, .748],
        [.795, .808, .812, .812, .812, .812, .807, .787, .735],
        [.785, .797, .80, .80, .80, .797, .787, .765, .712],
        [.77, .78, .785, .785, .785, .78, .765, .74, .68]], .03)
    def side(x, y):
        s = side0(x, y)+ridge(y-.858, .011, .05, .10, .007)
        for xw in (XF, XR): r = np.hypot(x-xw, y-.32); s = s+(.030*ease(R+.085, R+.028, r) if c.lod < 2 else .024*ease(R+.17, R, r))
        return s-.012*ease(.56, .53, y)*ease(R+.02, R+.10, np.minimum(np.hypot(x-XF, y-.32), np.hypot(x-XR, y-.32)))
    tx = [-2.34, -1.6, -.82, -.68, .2, .70, .88, 1.05, 1.36, 1.70, 1.95, 2.08, 2.16]; t0 = np.array([RAIL, RAIL, RAIL, 1.045, 1.05, 1.10, 1.108, 1.095, 1.070, 1.035, 1.000, .970, .93]); hm = np.array([0]*4+[.3, .8]+[1]*7)
    top0 = Grid(tx, [0, .35, .60, .74, .84], [t0, t0-.004*hm, t0-.013*hm, t0-.030*hm, t0-.055*hm], .022)
    top = lambda x, z: top0(x, z)+.013*ease(.505, .455, np.abs(z)+.05*(x-1.4))*ease(.90, 1.06, x)*ease(2.03, 1.86, x)
    ny = [.30, .45, .62, .75, .88, .96, 1.10]; n0 = np.array([2.03, 2.065, 2.082, 2.094, 2.090, 2.070, 1.99]); nose = Grid(ny, [0, .50, .68, .82], [n0, n0-.014, n0-.038, n0-.095], .028)
    ty = [.30, .45, .65, .85, 1.0, 1.15]; q0 = np.array([-2.255, -2.272, -2.28, -2.28, -2.277, -2.27]); tail = Grid(ty, [0, .50, .72, .84], [q0, q0+.003, q0+.010, q0+.045], .02)
    gb = np.array([.768, .772, .772, .763, .735]); gside = Grid([-.8, -.4, .2, .6, .9], [1.0, 1.15, 1.35, 1.52, 1.62], [gb, gb-.020, gb-.066, gb-.112, gb-.142], .03)
    rx = [-1.0, -.80, -.745, -.70, -.655, -.57, -.30, 0, .26, .385, .62, .86, 1.05, 1.3]; r0 = np.array([.40, .74, 1.00, 1.28, 1.500, 1.572, 1.603, 1.606, 1.594, 1.545, 1.345, 1.118, .93, .72])
    roof = Grid(rx, [0, .30, .50, .66], [r0, r0-.006, r0-.022, r0-.050], .024)
    bottom = lambda x, z: .365+.075*ease(-.70, -.80, x)+.04*ease(1.7, 2.0, x)
    c.shape(side, top, nose, tail, gside, roof, bottom, tris=(42000, 4000, 1500), k=dict(side_top=lambda x: .035+.045*ease(-.72, -.2, x), nose=.055, tail=.035, bottom=.03, roof=.085, join=.03))
def make(c):
    form(c); B = c.body; near = c.lod == 0; far = c.lod == 2; on = ['paint']; up = np.array([0, 1., 0])
    def sd(x, y, d=0., s=1): p, n = B.hit((x, y, 2*s), (0, 0, -s)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 2.2, z), (0, -1, 0)); return p+n*d
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    def box(x, y, z, b, r):
        q = [np.abs(a-(lo+hi)/2)-(hi-lo)/2+r for a, lo, hi in zip((x, y, z), b[::2], b[1::2])]; return np.sqrt(sum(np.maximum(a, 0)**2 for a in q))+np.minimum(np.maximum.reduce(q), 0)-r
    def slab(mat, b, sym=True, lod=0, bevel=.004): x0, x1, y0, y1, z0, z1 = b; return c.extrude(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, y1-y0, 0), sym, lod, bevel)
    lift = lambda F, n, m, h=.006, r=.002, on=on: c.lift(F, n, m, h, r, on=on) if near else c.region(F, n, m, on)
    arc = lambda x0, k, z0, z1, n=9: [(x0-k*z*z, z) for z in np.linspace(z0, z1, n)]
    # ---- the load bed: a real hole with its own floor and walls
    bed = rrect((BX0+BX1)/2, 0, BX0-BX1, 2*BZ, .035); bt = c.top(bed, .9)
    if far:
        c.region(bt, 'bed', None); cs = [(BX0, BZ), (BX1, BZ), (BX1, -BZ), (BX0, -BZ)]; c.loft('paint', [[(x, y, z) for x, z in cs] for y in (RAIL, FLOOR)][::-1], False, 2, False); c.mesh('paint', [(x, FLOOR, z) for x, z in cs], [(0, 1, 2), (0, 2, 3)], False, 2)
    else: c.sink(bt, 'bed', 'paint', RAIL-FLOOR, .010, 'paint', push=(0, -1, 0)); near and c.skin.fine('bed', .07)
    # ---- glass
    ws = poly(arc(.848, .13, -.2, .672)+arc(.402, .13, .582, -.2), .035); c.glass(c.top(ws, 1.11), 'ws', frame=.020, frame_mat='rubber')
    dw = poly([(.672, 1.088), (.262, 1.462), (-.430, 1.468), (-.470, 1.088)], .030); vp = stroke([(.405, 1.5), (.405, 1.05)], .020, False)
    c.region(c.side(grow(dw, .016), .45), 'dw_f', 'rubber', on=on); c.sink(c.side(minus(dw, vp), .45), 'dw', 'glass', .004 if near else .001, .0015, 'rubber', on=['dw_f'])
    rw = poly([(-.2, 1.115), (.565, 1.115), (.520, 1.468), (-.2, 1.478)], .045); c.glass(c.rear(rw, -.50), 'rw', frame=.018, frame_mat='rubber')
    # ---- openings
    if near:   # denser skin where the shape turns quickly
        for n, F, h in (('af', lambda P: np.maximum(np.minimum(np.hypot(P[:, 0]-XF, P[:, 1]-.32), np.hypot(P[:, 0]-XR, P[:, 1]-.32))-R-.10, .72-np.abs(P[:, 2])), .026), ('sh', lambda P: np.maximum.reduce([np.abs(P[:, 1]-.985)-.085, .66-np.abs(P[:, 2]), -.70-P[:, 0]]), .034), ('ti', c.rear(rrect(0, .770, 1.10, .16, .02), -2.1), .024)): c.region(F, n, 'paint', on=on); c.skin.fine(n, h); on.append(n)
    for i in (0, 1): c.arch(i, R, inner=.45, lip=.04, low=.0)
    c.region(lambda P: np.maximum(P[:, 1]-.385-.075*ease(-.70, -.80, P[:, 0]), .0*P[:, 0]-1), 'floor', 'dark', on=on)
    # ---- face: black panel, bars, square lamps, corner indicators
    y0, y1 = .700, .872; pan = poly([(-.2, y1), (.9, y1), (.9, y0), (-.2, y0)], .004); c.region(c.front(pan, 1.965), 'face', 'grey', on=on)
    gr = poly([(-.2, y1-.016), (.462, y1-.016), (.462, y0+.016), (-.2, y0+.016)], .008); c.grille(c.front(gr, 1.8), 'grille', slats(.0285, .0085) if near else mesh_mat('bar', .0285, .010), 'front', 'trim', depth=.09, inset=.004, thick=.016, wall='grey', r=.003, on=['face'], cell=.05)
    hl = rrect(.587, .786, .196, .138, .014); c.lamp(c.front(hl, 1.8), 'head', .060, (-1, 0, 0), housing='trim', lens='lens' if not far else 'refl', seal=0, on=['face'])
    il = lambda P: np.maximum.reduce([.702-P[:, 2]*np.sign(P[:, 2]), np.abs(P[:, 1]-.786)-.069, 1.985-P[:, 0]]); c.lamp(il, 'ind', .016, (-1, 0, -.3), housing='amber', lens='lens' if not far else 'amber', seal=0, on=['face'])
    # ---- tail lamps
    tl = lambda P: np.maximum.reduce([.690-np.abs(P[:, 2]), np.abs(P[:, 1]-.735)-.128, P[:, 0]+2.205]); c.region(lambda P: tl(P)-.006, 'tl_b', 'trim', on=on); c.lamp(tl, 'tail', .026, (1, 0, -.3), housing='reflR', lens='lensR', seal=0, on=['tl_b'])
    # ---- shut lines
    c.gap(c.side(loop([(.795, .432), (.795, 1.040), (.735, 1.092), (.283, 1.506), (-.478, 1.510), (-.530, 1.06), (-.530, .432)], .035), .4), on=on)
    c.gap(lambda P: np.maximum(np.abs(P[:, 0]+.757), P[:, 1]-1.03), .022, .06, .004, on=on)
    c.gap(c.top(stroke(arc(.893, .11, -.1, .70)+[(.858, .712), (.92, .722), (1.36, .722), (1.80, .706), (1.96, .694), (2.2, .682)]), .884), on=on); c.gap(c.front(stroke([(-.1, .884), (.9, .884)], 0, False), 1.965), on=on); c.gap(lambda P: np.maximum(np.abs(P[:, 0]-1.965), np.abs(P[:, 1]-.70)-.30+.12*0), on=on)
    c.gap(lambda P: np.maximum.reduce([np.abs(np.abs(P[:, 2])-.668), P[:, 0]+2.17, .545-P[:, 1]]), .005, on=on); c.gap(c.rear(stroke([(-.1, .545), (.668, .545)], 0, False), -2.1), .005, on=on)
    fl = rrect(-1.03, .775, .135, .135, .02); near and c.gap(c.side(lambda u, v: np.abs(fl(u, v)), .5, signed=-1), .003, on=on)
    vent = poly([(-.575, 1.40), (-.640, 1.40), (-.665, 1.13), (-.575, 1.13)], .010); c.lod < 2 and c.grille(c.side(vent, .45), 'cvent', slats(.026, .013) if near else mesh_mat('bar', .026, .012), 'side', 'grey', depth=.03, inset=.003, thick=.010, wall='grey', r=.003, on=on, cell=.05)
    cw = poly(arc(.884, .11, -.1, .69)+arc(.9, .11, .62, -.1), .004); near and c.sink(c.top(lambda u, v: np.maximum(np.abs(u-.938+.11*v*v)-.012, np.maximum(np.abs(np.mod(np.abs(v), .24)-.12)-.092, np.abs(v)-.59)), .9), 'cowl', 'dark', .012, .003, 'paint', on=on)
    # raised panel in the tailgate, tape stripes
    if near: tp_ = rrect(0, .770, 1.16, .270, .03); c.gap(c.rear(lambda u, v: np.abs(tp_(u, v)), -2.1), .010, .005, .004, on=on, floor='paint')
    for i, (y, w) in enumerate(((.838, .012), (.818, .005))): c.lod < 2 and c.region(c.side(lambda u, v: np.maximum(np.abs(v-y)-w/2, np.maximum(-1.965-u, u+.77)), .5), f'tape{i}', 'trim', on=on)
    # ---- bumpers: folded steel blades with a rubber strip
    def blade(pts, sec, mat, lod=2):   # section (out, up) swept along a plan-view line
        P = np.array(pts, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([T[:, 1], -T[:, 0]], 1); N *= np.sign((N*(P-[0, 0])).sum(1))[:, None]; c.loft(mat, [[(x+n[0]*o, y, z+n[1]*o) for o, y in sec] for (x, z), n in zip(P, N)], False, lod, crease=28)
    fp = [(1.93, .855), (2.03, .845), (2.085, .812), (2.118, .755), (2.130, .66), (2.138, .45), (2.141, .2)]; fp = fp+[(2.142, 0)]+[(x, -z) for x, z in fp[::-1]]; q = lambda P: smooth_pts(P, (4, 2, 1)[c.lod])
    blade(q(fp), [(-.004, .490), (.004, .484), (.018, .490), (.022, .500), (.022, .528), (.010, .534), (.010, .572), (.022, .578), (.022, .604), (.018, .614), (.004, .620), (-.004, .614)], 'silver'); blade(q(fp), [(.008, .537), (.022, .539), (.026, .545), (.026, .561), (.022, .567), (.008, .569)], 'rubber', 1)
    rp = [(-2.19, .80), (-2.27, .795), (-2.312, .765), (-2.322, .70), (-2.325, .40)]; rp = rp+[(-2.326, 0)]+[(x, -z) for x, z in rp[::-1]]
    blade(q(rp), [(-.004, .425), (.004, .420), (.014, .426), (.016, .436), (.016, .500), (.012, .510), (0, .514), (-.045, .514), (-.045, .508), (-.004, .504)], 'silver')
    for z in (.42, .70): slab('trim', (1.98, 2.14, .515, .59, z-.02, z+.02)) if z < .5 else 0; slab('trim', (-2.32, -2.20, .43, .50, .40, .44), lod=0) if z < .5 else 0
    c.extrude('rubber', [(-2.322, .5145, .30), (-2.285, .5145, .30), (-2.285, .5145, .70), (-2.322, .5145, .70)], (0, .004, 0)); c.extrude('rubber', [(-2.322, .5145, -.25), (-2.285, .5145, -.25), (-2.285, .5145, .25), (-2.322, .5145, .25)], (0, .004, 0), False)
    # ---- roll hoop behind the cab with two spot lamps
    hx = -.905; tube = lambda P, r, lod=2, sym=False: c.tube('black', smooth_pts(P, (6, 3, 2)[c.lod]), r, 14, sym, lod, soft=False)
    tube([(hx, RAIL-.01, .752), (hx, 1.25, .728), (hx, 1.52, .688), (hx, 1.62, .655), (hx, 1.665, .59), (hx, 1.672, .50), (hx, 1.672, 0), (hx, 1.672, -.50), (hx, 1.665, -.59), (hx, 1.62, -.655), (hx, 1.52, -.688), (hx, 1.25, -.728), (hx, RAIL-.01, -.752)], .029)
    c.tube('black', [(hx-.015, 1.50, .690), (-1.52, RAIL+.012, .752)], .024, 12, True, 2, soft=False); c.tube('black', [(hx, 1.14, .738), (hx, 1.14, -.738)], .020, 10, False, 1, soft=False)
    for x in (hx, -1.52): slab('black', (x-.055, x+.055, RAIL-.004, RAIL+.008, .722, .790), lod=1); [c.lathe('iron', [(.0005, .008), (.008, .008), (.009, .005), (.009, -.002)], (x+a, RAIL+.008, .756), (0, 1, 0), 6) for a in (-.04, .04)]
    for z in (.30,):   # spots
        L = np.array([hx+.030, 1.752, z]); c.lathe('black', [(.074, .008), (.079, .004), (.080, -.012), (.074, -.034), (.050, -.066), (.020, -.080), (.0005, -.082)], L, (1, -.03, 0), 36, lod=2); c.lathe('chrome', [(.068, .006), (.071, .011), (.076, .010), (.080, .002)], L, (1, -.03, 0), 36, lod=1)
        c.bowl(L-[.004, 0, 0], (1, -.03, 0), .068, .045, lod=1); c.lathe('lens', [(t*.069, .006+.010*(1-t*t)) for t in np.linspace(.01, 1, 6)], L, (1, -.03, 0), 32, crease=80); [c.tube('black', [L+[.010+.012*(1-abs(a)/.05), a, -math.sqrt(.074**2-a*a)], L+[.026, a, 0], L+[.010+.012*(1-abs(a)/.05), a, math.sqrt(.074**2-a*a)]], .0022, 5) for a in (-.036, 0, .036)]; c.tube('black', [L+[.010, -.074, 0], L+[.030, 0, 0], L+[.010, .074, 0]], .0022, 5)
        c.tube('black', [(hx, 1.69, z), L+[-.035, -.055, 0]], .013, 8, lod=1, soft=False)
    # ---- inside the bed: wheel boxes, floor ribs, wall ribs, rope hooks, seams
    c.sdf('paint', lambda x, y, z: smax(box(x, y, z, (XR-.41, XR+.41, .50, .785, .465, .90), .045), z-BZ-.012, .01), (XR-.43, .60, .44), (XR+.43, .80, .74), .008, True, 2, 2000)
    if near:
        for i in range(-7, 8):
            z = i*.090
            for x0, x1 in (((BX1+.05, BX0-.05),) if abs(z) < .45 else ((BX1+.05, XR-.43), (XR+.43, BX0-.05))): c.loft('paint', [[(x+a, FLOOR+b, z+w) for w, b in ((-.026, -.004), (-.018, .010), (.018, .010), (.026, -.004))] for x, a in ((x0, 0), (x1, 0))], False, 1, crease=20)
        for x in np.arange(-.98, -2.1, -.17): c.loft('paint', [[(x+a, y, BZ-b+.001) for a, b in ((-.020, -.004), (-.013, .009), (.013, .009), (.020, -.004))] for y in (.665 if abs(x-XR) > .44 else .79, .955)], lod=0, crease=20)
    if near:
        for x in (-1.05, -1.72, -2.08): p = sd(x, .905); c.tube('black', [p+[-.030, 0, -.004], p+[-.030, 0, .014], p+[-.024, -.004, .022], p+[.024, -.004, .022], p+[.030, 0, .014], p+[.030, 0, -.004]], .0055, 8)
        for z in (.46,): c.tube('chrome', [(-2.17, .985, .700), (-2.17, .80, .712)], .004, 5)
    # ---- mirrors, drip rails, exhaust, mud flaps
    M = lambda x, y, z: smax(box(x, y, z, (.575, .655, 1.115, 1.275, .872, 1.012), .020), .590+.10*(z-.94)-x, .006); c.sdf('grey', M, (.56, 1.10, .86), (.67, 1.29, 1.02), .006, True, 2, 2000); c.extrude('refl', [(.588+.10*(z-.94), y, z) for y, z in ((1.128, .885), (1.262, .885), (1.262, 1.000), (1.128, 1.000))], (-.002, 0, 0), lod=1, bevel=.0008)
    for y in (1.150, 1.238): c.tube('trim', [(.625, y, .885), (.640, y-.004, .82), (.640, y-.012, .745)], .008, 8, lod=1)
    gp = [(.720, 1.135), (.52, 1.330), (.355, 1.488), (.285, 1.538), (.20, 1.552), (-.20, 1.557), (-.50, 1.552), (-.585, 1.528), (-.640, 1.44)]; gq = smooth_pts(gp, (5, 2, 1)[c.lod]); c.tube('paint', [sd(x, y, .003) for x, y in gq], .0085, 8, lod=1, soft=False)
    c.lathe('iron', [(.021, -.14), (.0215, -.004), (.023, 0), (.0245, -.004), (.0245, -.30)], (-2.10, .345, -.46), (-1, -.12, -.25), 20, False, 1); c.lathe('dark', [(.0005, -.08), (.0212, -.08)], (-2.10, .345, -.46), (-1, -.12, -.25), 12, False, 1)
    for x, w0, w1 in ((.940, .600, .835), (-1.835, .600, .835)):
        c.extrude('rubber', [(x, .120, w0+.01), (x, .115, w1-.01), (x-.002, .20, w1), (x+.01, .50, w1-.03), (x+.01, .50, w0)], (-.007, 0, 0), lod=2, bevel=.002)
    # ---- chassis, axles, leaf springs
    rail = [(1.95, .455), (1.60, .455), (1.36, .465), (1.05, .400), (.80, .345), (-.75, .345), (-1.02, .40), (-1.38, .47), (-1.75, .455), (-2.22, .435)]; rq = smooth_pts(rail, (4, 2, 1)[c.lod]); c.loft('trim', [[(x, y+a*.048, .36+b*.030) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))] for x, y in rq], lod=1)
    for xw in (XF, XR): c.tube('trim', [(xw, .32, -.60), (xw, .32, .60)], .036, 12, False, 1); c.lathe('trim', [(.0005, .11), (.06, .105), (.10, .07), (.115, 0), (.10, -.07), (.06, -.105), (.0005, -.11)], (xw, .32, 0), (1, 0, 0), 20, False, 1)
    for x, y in ((.62, .345), (-.30, .345), (-.95, .38), (-2.0, .45)): c.tube('trim', [(x, y, -.34), (x, y, .34)], .028, 8, False)
    for i in range(3): L = .56-.14*i; c.loft('iron', [[(XR+t*L, .372-.013*i+.055*(t*L/.56)**2+b, .50+a) for a, b in ((-.028, -.005), (.028, -.005), (.028, .005), (-.028, .005))] for t in np.linspace(-1, 1, 9)], lod=0, crease=40)
    c.tube('iron', [(XR-.05, .33, .43), (XR-.12, .62, .40)], .022, 10); c.tube('trim', [(XR+.1, .33, 0), (0, .35, 0), (.6, .38, 0)], .030, 10, False, 1); slab('trim', (-1.0, -.35, .24, .34, -.32, .20), False, 1, .02); slab('dark', (.55, 1.75, .30, .50, -.28, .28), False, 1, .04)
    c.tube('iron', [(.6, .32, -.27), (-.9, .29, -.42), (-1.15, .33, -.43), (-1.5, .44, -.43), (-1.85, .39, -.43), (-2.02, .355, -.44)], .021, 10, False)
    if far: return
    # ---- lamps
    X0 = fr(.587, .786)[0]; k, m = (15, 11) if near else (5, 5); zz, yy = np.meshgrid(np.linspace(.4925, .6815, k), np.linspace(.7195, .8525, m), indexing='ij'); d2 = ((zz-.587)**2+(yy-.786)**2)/.108**2; V = np.stack([X0-.056+.040*np.minimum(d2, 1)-.0*d2, yy, zz], -1); c.loft('refl', V[::-1], lod=1, caps=False, closed=False, crease=80)
    c.lathe('chrome', [(.0005, .010), (.013, .008), (.016, 0), (.016, -.020)], (X0-.040, .786, .587), (1, 0, 0), 20); c.lathe('low', [(.0165, -.004), (.021, -.010), (.022, -.018)], (X0-.040, .786, .587), (1, 0, 0), 20, lod=1)
    for i in range(-4, 5): z = .587+.0205*i; c.tube('lens', [fr(z, y, -.004) for y in (.722, .786, .850)], .003, 5, caps=False, soft=False)
    for y0, y1, m in ((.790, .855, 'brake'), (.735, .783, 'amber'), (.682, .728, 'refl'), (.612, .675, 'tail')): c.loft(m, [[rr(z, y, -.010) for z in np.linspace(.785, .698, 6)] for y in np.linspace(y0, y1, 3)], lod=1, caps=False, closed=False, crease=60)
    for y in (.6785, .7315, .7865): c.tube('reflR', [rr(z, y, -.002) for z in (.694, .75, .79)]+[sd(-2.215, y, -.002)], .0028, 5)
    # ---- names and plates
    for i, ch in enumerate('NORDHAVN'): z = (i-3.5)*.128; p, n = B.hit((-3, .775, z), (1, 0, 0)); c.text('trim', ch, p+n*.0002, (0, 0, 1), up, .074, .0025)
    for i, ch in enumerate('NORDHAVN'): z = (3.5-i)*.058; p = fr(z, .786); c.text('silver', ch, p+[-.0035, 0, 0], (0, 0, -1), up, .030, .006)
    for s in (1, -1): p, n = B.hit((.665, .800, 2*s), (0, 0, -s)); c.text('chrome', 'MULE 2.0', p+n*.0003, (s, 0, 0), up, .030, .0025, style='oblique')
    c.plate((2.166, .553, 0), 'NM 88 LD', 1, .40, .098); c.plate((-2.345, .463, 0), 'NM 88 LD', -1, .40, .080)
    # ---- handles, locks, tailgate latch, fuel cap, wipers, aerial
    p = sd(-.415, .955); c.sdf('trim', lambda x, y, z: smax(box(x, y, z, (p[0]-.075, p[0]+.075, .935, .977, p[2]-.02, p[2]+.012), .008), -box(x, y, z, (p[0]-.045, p[0]+.060, .928, .957, p[2]-.004, p[2]+.03), .006), .003), (p[0]-.08, .93, p[2]-.02), (p[0]+.08, .98, p[2]+.02), .004, True, 1, 1500); c.lathe('silver', [(.0005, .003), (.008, .003), (.010, 0), (.010, -.003)], sd(-.460, .905), (0, 0, 1), 14)
    c.sdf('trim', lambda x, y, z: smax(box(x, y, z, (-2.296, -2.26, .925, .965, -.085, .085), .008), -box(x, y, z, (-2.31, -2.288, .918, .948, -.055, .055), .005), .003), (-2.30, .915, -.09), (-2.265, .97, .09), .004, False, 1, 1300)
    W = lambda x, z, d=.010: (lambda q: q[0]+q[1]*d)(B.hit((x, 1.95, z), (0, -1, 0))); xb = lambda z: .858-.13*z*z
    for z0, z1 in ((-.46, .02), (.06, .54)):
        a = W(xb(z0)+.028, z0, .012); f = lambda t: W(xb(z0+(z1-z0)*t)-.022-.075*t, z0+(z1-z0)*t, .013); c.lathe('trim', [(.0005, .010), (.010, .008), (.012, -.012)], a, (.3, 1, 0), 14, False); c.tube('trim', [a, f(.15), f(.55)], [.0065, .006, .004], 7, False); c.tube('rubber', [f(t)-up*.004 for t in np.linspace(.05, 1.05, 8)], .0045, 5, False)
    p = tp(.965, .690); c.lathe('rubber', [(.0005, .024), (.007, .022), (.012, .006), (.016, 0), (.016, -.004)], p, (0, 1, .15), 14, False); c.tube('trim', [p, p+[-.22, .66, .03]], [.0028, .0014], 6, False, 1, soft=False)
META = dict(bot=.36, head=[2.07, .786, .587], tail=[-2.24, .735, .74], mirror=[.64, 1.18, .95])
if __name__ == '__main__': bake('mule', make, META)
