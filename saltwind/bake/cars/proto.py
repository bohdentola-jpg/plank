"""Miravel Prototipo 9: closed-cockpit endurance prototype.  python3 bake/cars/proto.py"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carkit import *
from dunefang import solid, glyphs
def make(c):
    h = c.h; xf, xr, tz = h['xf'], h['xr'], h['tz']; q0 = lambda z: 0*z
    # ---- the body is a union of flowing volumes: a low nose, four wheel pods, side pods hollowed by an air channel, a bubble canopy running out into a spine
    nT = curve([(2.62, .225), (2.45, .300), (2.2, .385), (1.9, .465), (1.58, .545), (1.25, .625), (.98, .688), (.6, .73), (0, .74)]); nW = curve([(2.62, .27), (2.3, .34), (1.9, .385), (1.5, .42), (1.1, .50), (.7, .60), (.2, .66)])
    def nose(x, y, z): return smax(np.maximum(-.4-x, smax(z-nW(x)-.10*np.clip(.45-y, 0, .3), y-nT(x)+.16*z*z, .11)), x-2.555+.62*z*z+2.2*np.clip(y-.15, 0, 1)**2+.9*np.clip(.15-y, 0, 1), .05)
    vT = curve([(2.5, .150), (2.2, .185), (1.9, .235), (1.5, .330), (1.1, .430), (.7, .520), (.3, .56)]); vW = curve([(2.5, .90), (1.35, .90), (1.05, .74), (.8, .60), (.5, .50)]); valley = lambda x, y, z: smax(smax(z-vW(x), y-vT(x), .04), np.maximum(x-2.36+.10*z, .2-x), .04)
    fo = curve([(2.5, .905), (2.3, .950), (2.0, .985), (1.6, 1.0), (1.2, 1.0), (.95, .985), (.7, .955)]); fi = curve([(2.5, .675), (2.2, .630), (1.9, .605), (1.58, .592), (1.25, .605), (.95, .655), (.7, .72)]); fT = curve([(2.55, .36), (2.42, .47), (2.25, .595), (2.0, .715), (1.75, .785), (1.52, .803), (1.25, .772), (1.0, .690), (.8, .590), (.62, .47)])
    def pf(x, y, z):
        zc = (fo(x)+fi(x))/2; w = (fo(x)-fi(x))/2; a = smax(np.abs(z-zc)-w-.02*np.clip(.6-y, 0, .3), y-fT(x)+1.3*(z-zc-.02)**2, .09); a = smax(a, x-2.44+.9*np.clip(y-.32, 0, 1)**1.6+.55*np.clip(z-.84, 0, 1)**1.5+.35*np.clip(.28-y, 0, 1), .06); return smax(a, .78+.35*np.clip(y-.2, 0, 1)-x, .05)
    sW = curve([(1.05, .60), (.75, .70), (.40, .845), (0, .935), (-.4, .975), (-.9, .99), (-1.6, .99)]); sT = curve([(1.0, .56), (.6, .615), (.2, .640), (-.3, .645), (-.8, .660), (-1.4, .66)])
    def pod(x, y, z):
        ch = .27*ease(.535, .435, y)*ease(.112, .175, y)*ease(-.98, .25, x); return smax(smax(z-sW(x)+ch+.10*np.clip(y-.55, 0, 1), y-sT(x)+.10*np.clip(z-.6, 0, 1), .06), np.maximum(x-1.0, -1.3-x), .05)
    ro = curve([(-.6, .985), (-1.0, .998), (-1.52, 1.0), (-2.0, .985), (-2.5, .95)]); ri = curve([(-.6, .72), (-1.0, .63), (-1.52, .585), (-2.0, .600), (-2.5, .64)]); rT = curve([(-.5, .60), (-.8, .665), (-1.1, .760), (-1.4, .812), (-1.65, .815), (-1.95, .775), (-2.25, .705), (-2.5, .650)])
    def pr(x, y, z):
        zc = (ro(x)+ri(x))/2; w = (ro(x)-ri(x))/2; a = smax(np.abs(z-zc)-w, y-rT(x)+1.2*(z-zc-.02)**2, .09); a = smax(a, -2.40-x-.35*np.clip(z-.8, 0, 1)-.25*np.clip(.6-y, 0, 1), .04); return smax(a, x+.62, .06)
    dT = curve([(-.5, .585), (-.8, .640), (-1.05, .625), (-1.5, .585), (-2.0, .560), (-2.5, .555)]); deck = lambda x, y, z: smax(smax(z-.92, y-dT(x), .04), np.maximum(-2.385-x, x+.5), .04)
    cW = curve([(1.25, .28), (1.0, .455), (.75, .632), (.45, .672), (.1, .680), (-.3, .672), (-.7, .642), (-1.1, .452), (-1.6, .260), (-2.1, .165), (-2.5, .12)]); cH = curve([(1.25, .54), (1.05, .655), (.90, .735), (.65, .868), (.42, .968), (.2, 1.026), (-.05, 1.048), (-.35, 1.028), (-.7, .955), (-1.1, .855), (-1.6, .745), (-2.1, .665), (-2.5, .62)])
    def dome(x, y, z):
        a = cW(x); b = cH(x)-.46; p = 2.5; q = (z/a)**p+(np.maximum(y-.46, 0)/b)**p+1e-9; return smax((q**(1/p)-1)*a*b/np.sqrt((a*a+b*b)/2), np.maximum(-2.40-x, x-1.2), .03)
    under = lambda x, z: .072+.36*np.clip((-x-1.62)/.78, 0, 1)**1.35+.030*np.clip((x-1.75)/.7, 0, 1)
    def f(x, y, z):
        b = smin(nose(x, y, z), valley(x, y, z), .07); b = smin(b, pf(x, y, z), .06); b = smin(b, pod(x, y, z), .05); b = smin(b, deck(x, y, z), .05); b = smin(b, pr(x, y, z), .06); b = smin(b, dome(x, y, z), .05); return smax(b, under(x, z)-y, .03)
    solid(c, f, (52000, 7000, 3000), (-2.52, 2.62, .03, 1.12)); B = c.body
    # ---- canopy glass
    def pane(F, n, m='glass', frame=.018):
        if c.lod == 0: return c.glass(F, n, m, frame=frame)
        if c.lod == 1: c.region(lambda P: F(P)-frame, n+'_f', 'gloss')
        c.region(F, n, m)
    lo = curve([(1.2, .690), (1.0, .690), (.75, .712), (.4, .738)]); pil = lambda P: ((P[:, 0]-.60)*.545+(P[:, 1]-.755)*.838)   # signed distance ahead of the leaning pillar
    pane(lambda P: np.maximum.reduce([lo(P[:, 0])-P[:, 1], .215-.25*P[:, 2]**2-P[:, 0], -pil(P), np.abs(P[:, 2])-.585, P[:, 0]-1.3]), 'ws', frame=.020)
    dw = poly([(.470, .760), (.115, .958), (-.20, .962), (-.44, .885), (-.53, .775)], .03); pane(c.side(dw, .3), 'dw', frame=.016)
    c.arch(0, .385, inner=.645, lip=.03); c.arch(1, .397, inner=.635, lip=.03)
    side_ = lambda F, sg=0, z=.62: c.side(F, z, signed=sg); PA = ['paint', 'st0', 'st1', 'st2', 'st3']
    # ---- livery: sand flashes over the black
    sh = curve([(1.0, .600), (.4, .592), (-.4, .590), (-.9, .605), (-1.3, .655), (-1.8, .680), (-2.5, .630)])
    c.region(side_(lambda u, v: np.maximum.reduce([np.abs(v-sh(u))-.020-.012*np.clip(-u-.6, 0, 2), u-.50, -2.5-u]), 0, .70), 'st0', 'paint2', ['paint'])
    c.region(lambda P: np.maximum.reduce([np.minimum(np.abs(P[:, 0]-2.135)-.034, np.abs(P[:, 0]-2.075)-.007 if c.lod < 2 else 9), .60-np.abs(P[:, 2]), .11-P[:, 1]]), 'st1', 'paint2', ['paint'])
    c.region(c.top(lambda x, z: np.maximum.reduce([z-.050-.020*(x-1.2), 1.13-x, x-2.7]), .1), 'st2', 'paint2', ['paint'])
    if c.lod < 2:
        disc = circle(1.72, 0, .185); c.region(c.top(disc, .3), 'disc', 'paint2', PA); c.skin.fine('disc', .05) if c.lod else 0; c.region(c.top(lambda x, z: band(disc, -.018, -.008)(x, z), .3), 'ring', 'gloss', ['disc']); g9 = glyphs('9', 0, -1.72, .215); c.region(c.top(lambda x, z: g9(-z, -x), .3, True), 'n9', 'gloss', ['disc'])
    if c.lod == 0:
        c.region(side_(rrect(-.12, .59, .40, .036, .002)), 'tag', 'paint2', ['st0']); c.skin.fine('tag', .011)
        for sg in (1, -1): c.region(side_(glyphs('PROTOTIPO', -.12, .5895, .0235, sg, 0, 1.15, .25), sg), f'name{sg}', 'gloss', ['tag'])
    # ---- lamp clusters set into the pod fronts
    hl = poly([(.672, .395), (.660, .505), (.715, .600), (.900, .595), (.950, .505), (.930, .400)], .022)
    if c.lod < 2: c.region(c.front(grow(hl, .011), 1.9), 'head_b', 'gloss', PA)
    c.lamp(c.front(hl, 1.9), 'head', .075, (-1, 0, 0), lens='lens' if c.lod < 2 else 'gloss', seal=0, on=PA+['head_b'])
    tl = poly([(.665, .505), (.665, .600), (.720, .640), (.900, .630), (.945, .580), (.935, .515)], .014); c.region(c.rear(grow(tl, .010), -2.2), 'tail_b', 'gloss', PA); c.lamp(c.rear(tl, -2.2), 'tail', .045, (1, 0, 0), lens='lensR', seal=0, on=['tail_b'])
    # ---- louvres, outlets, radiator mouths
    lv = lambda p, w, a=0.: (lambda u, v: np.abs(np.mod(u+a*v, p)-p/2)-w/2) if c.lod == 0 else mesh_mat('vbar', p, w)
    c.grille(c.top(poly([(1.375, .700), (1.375, .915), (1.755, .905), (1.800, .700)], .02), .6), 'louF', lv(.052, .022), 'top', 'gloss', depth=.045, inset=.002, thick=.010, r=.004, on=PA, cell=.05)
    c.grille(c.top(poly([(-1.325, .700), (-1.325, .915), (-1.735, .905), (-1.735, .690)], .02), .6), 'louR', lv(.052, .022), 'top', 'gloss', depth=.045, inset=.002, thick=.010, r=.004, on=PA, cell=.05)
    c.grille(side_(poly([(1.125, .575), (1.050, .620), (.940, .600), (.905, .215), (1.045, .185), (1.100, .300)], .02), 0, .70), 'outF', lv(.050, .018, .25) if c.lod == 0 else mesh_mat('vbar', .05, .018), 'side', 'gloss', depth=.07, inset=.004, thick=.012, r=.005, on=PA, cell=.05)
    c.grille(side_(poly([(.18, .425), (-.42, .425), (-.62, .355), (-.62, .200), (-.05, .165), (.12, .185)], .03), 0, .45), 'rad', mesh_mat('hex', .020, .0036), 'side', depth=.09, inset=.035, r=.008, on=PA)
    c.grille((lambda q: lambda P: np.maximum(q(np.abs(P[:, 2]), P[:, 1]), np.abs(P[:, 0]+.60)-.13))(poly([(.745, .395), (.930, .395), (.945, .165), (.760, .165)], .02)), 'duct', mesh_mat('hex', .020, .0036), 'front', depth=.10, inset=.04, r=.008, on=PA)
    c.grille(c.rear(poly([(-.1, .538), (.560, .538), (.560, .452), (-.1, .452)], .015), -2.2), 'mesh', mesh_mat('hex', .022, .004), 'rear', depth=.10, inset=.02, r=.005, on=PA)
    if c.lod < 2: c.grille(c.top(poly([(-1.02, .085), (-1.02, .245), (-1.42, .185), (-1.42, .075)], .02), .6), 'eng', lv(.045, .020), 'top', 'gloss', depth=.05, inset=.002, thick=.010, r=.004, on=PA, cell=.05)
    c.region(lambda P: np.maximum(P[:, 1]-.105, 2.0-P[:, 0]), 'chin', 'carbon', PA); c.region(lambda P: P[:, 1]-under(P[:, 0], P[:, 2])-.018, 'floor', 'carbon', PA)
    # ---- shut lines
    c.gap(c.side(loop([(.600, .738), (.560, .553), (-.550, .553), (-.600, .80), (-.47, .912), (-.24, .994), (.100, .998), (.50, .800)], .03), .3))
    c.gap(c.top(stroke([(1.125, -.1), (1.115, .20), (1.06, .42), (1.00, .56)]), .3)); c.gap(side_(stroke([(-.88, 1.0), (-.84, .64), (-.90, .08)], 0, False), 0, .2))
    if c.lod == 0:
        c.gap(c.top(stroke([(2.06, -.1), (2.045, .20), (1.99, .40)]), .2)); c.gap(side_(stroke([(2.04, .85), (2.04, .05)], 0, False)), on=PA); c.gap(side_(stroke([(-1.98, .85), (-1.99, .10)], 0, False)), on=PA)
        c.gap(c.top(lambda u, v: np.abs(circle(-.74, .43, .042)(u, v)), .5, signed=True), .003)
    # ================================================================ loose parts
    ao = c._ao
    def lit():
        for e in c.out.values(): n = np.linalg.norm(e[1], axis=1); e[1][~(n > .5)] = [0, 1, 0]
        ao()
    c._ao = lit; up = np.array([0, 1., 0])
    def fr(z, y, d=0.): p, n = B.hit((3, y, z), (-1, 0, 0)); return p+n*d
    def rr(z, y, d=0.): p, n = B.hit((-3, y, z), (1, 0, 0)); return p+n*d
    def tp(x, z, d=0.): p, n = B.hit((x, 1.6, z), (0, -1, 0)); return p+n*d
    def sd(x, y, d=0.): p, n = B.hit((x, y, 2), (0, 0, -1)); return p+n*d
    def slab(mat, b, sym=True, lod=0, bevel=.003): x0, x1, y0, y1, z0, z1 = b; return c.extrude(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, y1-y0, 0), sym, lod, bevel)
    foil = lambda x, y, ch, t, a, n=18: [(x+ch*(.5-u)*math.cos(a)-w*math.sin(a), y+w*math.cos(a)-ch*(.5-u)*math.sin(a)*-1) for u, w in [(q, t*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.10*ch*q*(1-q)*1.5) for q in np.linspace(0, 1, n)]+[(q, -t*.55*(1.48*math.sqrt(q)-.63*q-1.76*q*q+1.42*q**3-.51*q**4)*1.6-.10*ch*q*(1-q)*1.5) for q in np.linspace(1, 0, n)[1:-1]]]
    nf = (18, 9, 5)[c.lod]
    # ---- lamp internals
    if c.lod < 2:
        for z, y, q in ((.722, .545, .0225), (.806, .550, .0225), (.888, .545, .0225)): c.projector(fr(z, y, -.040), (1, .1, .05), q) if c.lod == 0 else c.lathe('low', [(q, 0), (q*.7, .008), (.0005, .012)], fr(z, y, -.03), (1, 0, 0), 16, lod=1)
        for y0, q in ((.492, .0075),): c.tube('drl', [fr(z, y0-dy, -.012) for z, dy in ((.683, 0), (.745, .036), (.808, .066), (.868, .036), (.932, 0))], q, 8, lod=1 if q > .005 else 0, soft=False)
        c.tube('amber', [fr(z, y, -.03) for z, y in ((.70, .425), (.755, .415))], .006, 6); c.tube('refl', [fr(z, .588, -.03) for z in (.735, .81, .885)], .004, 6)
        for d, m, q in ((0, 'tail', .0058), (.030, 'brake', .0075), (.060, 'tail', .0050)): c.tube(m, [rr(z, y, -.014) for z, y in ((.685+d, .600), (.735+d, .572), (.685+d, .528))], q, 8, lod=1, soft=False)
        c.tube('tail', [rr(z, y, -.012) for z, y in ((.80, .612), (.89, .606), (.925, .575), (.918, .530), (.80, .526))], .0050, 7, lod=1); c.tube('amber', [rr(z, .570, -.02) for z in (.82, .895)], .008, 7)
    # ---- shark fin, rear wing on end plates and the fin
    top_ = [(-.66, 1.030), (-.95, 1.050), (-1.5, 1.060), (-2.15, 1.068), (-2.335, 1.062), (-2.415, 1.02), (-2.425, .90), (-2.395, .64)]; bot = [(x, float(cH(x))-.03) for x in np.linspace(-2.38, -.66, 14 if c.lod == 0 else 5)]
    c.extrude('paint2', [(x, y, -.0065) for x, y in top_+bot], (0, 0, .013), False, 2, .003)
    for sg in (1, -1): c.text('gloss', '9', (-1.84, .895, sg*.0066), (sg, 0, 0), up, .175, .0012, lod=1); c.text('gloss', 'MIRAVEL', (-1.24, .965, sg*.0066), (sg, 0, 0), up, .048, .0012, space=.18)
    zs = np.linspace(-.945, .945, (17, 7, 3)[c.lod]); c.loft('carbon', [[(a, b, z) for a, b in foil(-2.300, .985-.012*(z/.945)**2, .31, .044, .10, nf)] for z in zs], False, 2, crease=50); c.loft('carbon', [[(a, b, z) for a, b in foil(-2.475, 1.040-.010*(z/.945)**2, .125, .016, .42, nf)] for z in zs], False, 1, crease=50)
    ep = smooth_pts([(-2.08, .700), (-2.10, .90), (-2.16, 1.045), (-2.26, 1.075), (-2.50, 1.090), (-2.555, 1.07), (-2.550, .92), (-2.500, .76), (-2.42, .655), (-2.25, .640)], (6, 2, 1)[c.lod], True); c.extrude('paint', [(x, y, .945) for x, y in ep], (0, 0, .013), lod=2, bevel=.003)
    c.extrude('paint2', [(x, y, .9583) for x, y in ((-2.20, .985), (-2.545, 1.025), (-2.546, .985), (-2.20, .945))], (0, 0, .0008), lod=1, bevel=.0002)
    if c.lod == 0: [c.text('plate', 'P9', (-2.33, .84, sg*.9585), (sg, 0, 0), up, .060, .0010, space=.04) for sg in (1, -1)]
    # ---- splitter, front wing blades, floor edge, dive planes, diffuser
    o = smooth_pts([(2.02, 1.005), (2.22, 1.000), (2.40, .960), (2.475, .80), (2.50, .55), (2.555, .32), (2.585, 0)], (6, 3, 1)[c.lod]); c.extrude('carbon', [(x, .056, z) for x, z in o]+[(x, .056, -z) for x, z in o[::-1][1:]], (0, .014, 0), False, 2, .003)
    c.loft('carbon', [[(a, b, z) for a, b in foil(2.375-.05*(z-.3), .205+.05*(z-.3), .16, .018, -.12, nf)] for z in np.linspace(.27, .70, (7, 3, 2)[c.lod])], lod=1, crease=50)
    c.extrude('carbon', [(1.19, .056, .62), (1.17, .056, .97), (1.06, .056, 1.000), (-1.02, .056, 1.005), (-1.115, .056, .98), (-1.12, .056, .62)], (0, .014, 0), lod=2, bevel=.003)
    c.extrude('carbon', [(.86, .070, .988), (-.95, .070, .992), (-.95, .110, .992), (.55, .110, .988), (.80, .085, .988)], (0, 0, .008), lod=1)
    for y0, l in ((.300, .30), (.430, .24)):
        S = []
        for t in np.linspace(0, 1, 9 if c.lod == 0 else 3): x = 2.36-t*l; y = y0+.075*t*t; q = sd(x, y, -.012); w = .012+.058*math.sin(math.pi*min(1, t*1.25+.08)*.5); S.append([q, q+[0, .006, w], q+[0, .012, w], q+[0, .006, 0]])
        c.loft('carbon', S, lod=1, crease=40)
    for z in (.10, .31, .52): c.extrude('carbon', [(-1.72, .090, z), (-2.10, .110, z), (-2.42, .190, z), (-2.445, .240, z), (-2.40, .435, z), (-2.05, .260, z), (-1.75, .115, z)], (0, 0, .008), lod=1)
    c.extrude('carbon', [(-1.95, .100, .640), (-2.42, .150, .640), (-2.46, .20, .640), (-2.43, .47, .640), (-2.0, .30, .640)], (0, 0, .010), lod=1); slab('carbon', (-2.425, -2.375, .425, .445, -.66, .66), False, 1)
    # ---- crash structure with rain light, exhausts, jack point, tow eyes
    slab('trim', (-2.455, -2.05, .300, .400, -.075, .075), False, 1, .008); slab('gloss', (-2.466, -2.450, .300, .400, -.052, .052), False, 1); [c.lathe('brake', [(.0095, 0), (.008, .005), (.0005, .007)], (-2.4665, y, z), (-1, 0, 0), 10, z > 0, 1) for y in (.322, .350, .378) for z in (0, .028)]
    for z in (.160,): c.exhaust((-2.425, .495, z), .040, .12, mat='alu', squash=(1.35, .85))
    c.tube('reflR', [(-2.38, .47, .34), (-2.445, .47, .335), (-2.470, .47, .36), (-2.445, .47, .385), (-2.38, .47, .38)], .007, 8, False); c.tube('reflR', [(2.46, .150, .245), (2.525, .150, .245), (2.560, .150, .27), (2.525, .150, .295), (2.44, .150, .295)], .008, 8, False)
    # ---- roof snorkel feeding the engine, camera, aerials
    def sn(x, y, z): t = np.clip((-.08-x)/.75, 0, 1); hi = 1.118-.075*t**1.7; w = .098-.075*t; f = smax(np.abs(z)-w, y-hi, .035); return smax(smax(f, x+.10-.35*(y-1.05), .010), -.86-x, .02)
    def sn_(x, y, z): m = smax(smax(np.abs(z)-.082+.075*np.clip((-.08-x)/.75, 0, 1), y-1.104, .03), 1.052-y, .015); return smax(sn(x, y, z), -np.maximum(m, -.24-x), .006)
    c.sdf(lambda V, N: [('dark', sn(V[:, 0], V[:, 1], V[:, 2]) < -.010), ('paint', V[:, 0] > -9)], sn_, (-.88, .90, -.12), (-.04, 1.14, .12), .006, False, 2, 5000)
    p = tp(.16, 0); c.sdf('gloss', lambda x, y, z: (np.sqrt(((x-p[0])/.050)**2+((y-p[1]-.004)/.024)**2+(z/.026)**2)-1)*.024, (.09, p[1]-.03, -.04), (.23, p[1]+.04, .04), .004, False, 0, 700)
    for x, z, l in ((-.30, .27, .20), (-.42, -.27, .16)): p = tp(x, z); c.lathe('rubber', [(.0005, .018), (.006, .017), (.011, .003), (.012, -.003)], p, (0, 1, 0), 12, False); c.tube('trim', [p, p+[-.03, l*.5, 0], p+[-.08, l, 0]], [.003, .002, .001], 5, False, 0)
    # ---- mirrors on blades above the front pods
    def mir(x, y, z): return smax((np.abs((x-.835)/.075)**2.6+np.abs((y-.862)/.046)**2.6+np.abs((z-.800)/.092)**2.8)**(1/2.65)*.046-.046, (.805+.2*(z-.8))-x, .008)
    c.sdf(lambda V, N: [('gloss', N[:, 0] < -.75), ('paint2', V[:, 0] > -9)], mir, (.74, .80, .69), (.93, .93, .91), .005, tris=2200)
    c.loft('refl', [[(.8015+.2*(z-.8), .862+.034*k*(1-(abs(z-.8)/.082)**4)**.5, z) for k in (-1, 1)] for z in np.linspace(.722, .878, 11)], caps=False, closed=False)
    c.extrude('carbon', [(.985, .640, .775), (.900, .610, .775), (.810, .835, .775), (.865, .840, .775)], (0, 0, .010), lod=1)
    if c.lod: return
    # ---- wiper, fasteners, filler, badge, name
    ow = lambda x, z: tp(x, z, .014); c.tube('trim', [ow(1.04, 0), ow(.90, .012), ow(.76, .020)], [.009, .007, .005], 6, False); c.tube('rubber', [ow(.97, .016)-up*.006, ow(.76, .024)-up*.006, ow(.52, .034)-up*.006], .0045, 5, False)
    for x, z in ((1.155, .16), (1.15, .30), (2.085, .14), (2.03, .33), (-.70, .74), (-.99, .33)): p, n = B.hit((x, 1.6, z), (0, -1, 0)); c.lathe('alu', [(.0005, .0025), (.008, .002), (.011, .0003), (.0115, -.002)], p, n, 14)
    p, n = B.hit((-.74, 1.6, .43), (0, -1, 0)); c.lathe('alu', [(.0005, .004), (.026, .004), (.030, .002), (.040, .0015), (.041, -.002)], p, n, 28, False); c.lathe('reflR', [(.0005, .010), (.013, .009), (.015, .004)], p, n, 18, False)
    p, n = B.hit((2.36, 1.2, 0), (0, -1, 0)); c.lathe('silver', [(.034, .0005), (.033, .003), (.030, .003), (.029, .001)], p, n, 32, False); c.lathe('gloss', [(.0295, .0012), (.0005, .0018)], p, n, 28, False); [c.tube('silver', [p+n*.0025+[a*.016, 0, b*.012] for a, b in q], .0016, 5, False, soft=False) for q in ([(-1, -1), (1, -1), (-.2, 0), (1, 1), (-1, 1)],)]
if __name__ == '__main__': bake('proto', make, dict(bot=.07, head=[2.30, .47, .79], tail=[-2.40, .60, .80], mirror=[.80, .88, .80]))
