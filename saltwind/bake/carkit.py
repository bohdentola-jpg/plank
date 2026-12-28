"""Car body kit.  A body starts as one smooth implicit solid (six blended height-field surfaces, like a set of blueprint views);
its skin is meshed, then trimmed by 2-D shapes projected from the side, top, front or rear into panels with real, rounded shut lines,
window apertures, lamp bowls and grille openings.  Loose parts (mirrors, wings, exhausts, badges, lamp internals) are added on top,
ambient occlusion is ray-traced per vertex, and three levels of detail are written to assets/car_<id>.json.
Axes: x forward, y up, z right; metres; ground y=0.  Everything is mirrored in z unless a part says otherwise."""
import base64, gzip, json, math, os, re, sys, time
for _k in ('NUMBA_NUM_THREADS', 'OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'): os.environ.setdefault(_k, '1')   # many small jobs: threads only get in each other's way when several cars bake at once
import numpy as np, fast_simplification
from numba import njit, prange
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, spline_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(ROOT, 'assets')
def hard(id):
    s = open(os.path.join(ROOT, 'js', 'hard.js')).read(); m = re.search(r'^\s*'+id+r': (\{.*\}),\s*$', s, re.M).group(1); return json.loads(re.sub(r'(\w+):', r'"\1":', m).replace(': .', ': 0.').replace(' .', ' 0.').replace('-.', '-0.').replace('[.', '[0.'))

# ------------------------------------------------------------------ smooth maths
def smax(a, b, k):
    """smooth maximum with continuous curvature; k = blend width (edge radius is roughly k/2)"""
    h = np.maximum(k-np.abs(a-b), 0)/k; return np.maximum(a, b)+h*h*h*k/6
def smin(a, b, k): return -smax(-a, -b, k)
def ease(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*t*(t*(6*t-15)+10)
def bump(x, c, w): return np.exp(-((x-c)/w)**2)
def curve(pts):
    """smooth y(x) through [(x, y), ...]"""
    p = np.array(sorted(pts), float); f = PchipInterpolator(p[:, 0], p[:, 1]) if len(p) > 1 else (lambda x: np.full_like(x, p[0, 1])); lo, hi = p[0, 0], p[-1, 0]; X = np.linspace(lo, hi, 600); Y = f(X); return lambda x: np.interp(x, X, Y)
@njit(parallel=True, fastmath=True, cache=True)
def _bsp(C, u, v):
    n, m = C.shape; o = np.empty(len(u), np.float64)
    for q in prange(len(u)):
        a = min(max(u[q], 0.), n-1.0001); b = min(max(v[q], 0.), m-1.0001); i = int(a); j = int(b); s = a-i; t = b-j
        wa = ((1-s)**3/6, (3*s**3-6*s**2+4)/6, (-3*s**3+3*s**2+3*s+1)/6, s**3/6); wb = ((1-t)**3/6, (3*t**3-6*t**2+4)/6, (-3*t**3+3*t**2+3*t+1)/6, t**3/6); r = 0.
        for k in range(4):
            ii = min(max(i+k-1, 0), n-1)
            for l in range(4): r += wa[k]*wb[l]*C[ii, min(max(j+l-1, 0), m-1)]
        o[q] = r
    return o
class Grid:
    """Smooth surface through a table: Grid(us, vs, [[value for each u] for each v]).  Monotone between table points, no overshoot, then softened by `soft` metres."""
    def __init__(s, us, vs, vals, soft=.035, h=.01):
        us = np.array(us, float); vs = np.array(vs, float); A = np.array(vals, float); assert A.shape == (len(vs), len(us)), (A.shape, len(vs), len(us)); o = np.argsort(us); us = us[o]; A = A[:, o]; o = np.argsort(vs); vs = vs[o]; A = A[o]
        s.u0 = us[0]-.12; s.v0 = vs[0]-.12; s.h = h; U = np.arange(s.u0, us[-1]+.12, h); V = np.arange(s.v0, vs[-1]+.12, h)
        def ext(k, a, X):   # slope-continuing extrapolation
            f = PchipInterpolator(k, a, axis=0); y = f(np.clip(X, k[0], k[-1])); d = f.derivative(); y += np.where((X < k[0])[:, None], np.minimum(X-k[0], 0)[:, None]*d(k[0]), 0)+np.where((X > k[-1])[:, None], np.maximum(X-k[-1], 0)[:, None]*d(k[-1]), 0); return y
        B = ext(us, A.T, U) if len(us) > 1 else np.repeat(A.T, len(U), 0); B = ext(vs, B.T, V) if len(vs) > 1 else np.repeat(B.T, len(V), 0)
        s.C = spline_filter(gaussian_filter(B, soft/h, mode='nearest').T, 3, mode='nearest')
    def __call__(s, u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); return _bsp(s.C, ((u-s.u0)/s.h).ravel(), ((v-s.v0)/s.h).ravel()).reshape(u.shape)
def ridge(t, h, up, dn, r=.012):
    """profile of a character line at signed distance t: height h, falling off over `up` above and `dn` below, edge radius r"""
    a = np.sqrt(t*t+r*r)-r; return h*np.exp(-a/np.where(t > 0, up, dn))

# ------------------------------------------------------------------ 2-D shapes: signed distance, negative inside
def smooth_pts(p, n=10, closed=False):
    """Catmull-Rom through points"""
    p = np.array(p, float); m = len(p); q = [p[(i) % m] if closed else p[min(max(i, 0), m-1)] for i in range(-1, m+2)]; o = []
    for i in range(1, m+1 if closed else m):
        a, b, c, d = q[i-1], q[i], q[i+1], q[i+2] if i+2 < len(q) else q[-1]
        if closed: a, b, c, d = p[(i-2) % m], p[(i-1) % m], p[i % m], p[(i+1) % m]
        for t in np.linspace(0, 1, n, endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed: o.append(p[-1])
    return np.array(o)
@njit(parallel=True, fastmath=True, cache=True)
def _segd(u, v, P, closed):
    n = len(P); o = np.empty(len(u))
    for q in prange(len(u)):
        d = 1e18; ins = False; x = u[q]; y = v[q]
        for i in range(n if closed else n-1):
            ax, ay = P[i]; bx, by = P[(i+1) % n]; ex = bx-ax; ey = by-ay; wx = x-ax; wy = y-ay; t = (wx*ex+wy*ey)/(ex*ex+ey*ey+1e-18); t = 0. if t < 0 else 1. if t > 1 else t; dx = wx-ex*t; dy = wy-ey*t; d = min(d, dx*dx+dy*dy)
            if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax: ins = not ins
        d = math.sqrt(d); o[q] = -d if ins and closed else d
    return o
def poly(pts, r=0., soft=False):
    """closed polygon with corners rounded to radius r (soft=True: smooth curve through the points instead)"""
    P = smooth_pts(pts, 12, True) if soft else np.array(pts, float)
    if r and not soft:
        Q = []; n = len(P); 
        for i in range(n):
            a, b, c = P[i-1], P[i], P[(i+1) % n]; e, g = a-b, c-b; le, lg = np.linalg.norm(e), np.linalg.norm(g); e = e/le; g = g/lg; an = math.acos(np.clip(e@g, -1, 1)); L = min(r/max(math.tan(an/2), 1e-6), .48*min(le, lg)); A, C = b+e*L, b+g*L
            for t in np.linspace(0, 1, 8): Q.append((1-t)**2*A+2*t*(1-t)*b+t*t*C)
        P = np.array(Q)
    return lambda u, v: _segd(np.ravel(u).astype(float), np.ravel(v).astype(float), P, True).reshape(np.shape(u))
def stroke(pts, w=0., soft=True):
    """distance to an open curve, minus half of width w"""
    P = smooth_pts(pts, 12) if soft and len(pts) > 2 else np.array(pts, float); return lambda u, v: _segd(np.ravel(u).astype(float), np.ravel(v).astype(float), P, False).reshape(np.shape(u))-w/2
def loop(pts, r=.03, soft=False):
    """distance to the outline of a closed shape: use with gap()"""
    f = poly(pts, r, soft); return lambda u, v: np.abs(f(u, v))
def circle(u0, v0, r): return lambda u, v: np.hypot(u-u0, v-v0)-r
def rrect(u0, v0, w, h, r=.01, a=0.):
    def f(u, v):
        x = (u-u0)*math.cos(a)+(v-v0)*math.sin(a); y = -(u-u0)*math.sin(a)+(v-v0)*math.cos(a); qx = np.abs(x)-w/2+r; qy = np.abs(y)-h/2+r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))+np.minimum(np.maximum(qx, qy), 0)-r
    return f
def half(f_of_u, above=True):
    """everything above (or below) the curve v = f(u)"""
    return (lambda u, v: f_of_u(u)-v) if above else (lambda u, v: v-f_of_u(u))
def inter(*F): return lambda u, v: np.maximum.reduce([f(u, v) for f in F])
def union(*F): return lambda u, v: np.minimum.reduce([f(u, v) for f in F])
def minus(a, b): return lambda u, v: np.maximum(a(u, v), -b(u, v))
def grow(a, d): return lambda u, v: a(u, v)-d
def band(a, w0, w1): 
    """ring between offsets w0 and w1 from the outline of a (negative = inside)"""
    return lambda u, v: np.maximum(a(u, v)-w1, w0-a(u, v))
def mesh_mat(kind, pitch, wire):
    """woven or punched grille insert drawn in the shader (no triangles): kind 'hex' honeycomb, 'dia' diamond weave, 'sq' square, 'hole' punched holes, 'bar' horizontal bars, 'vbar' vertical bars; sizes in metres"""
    return f'mesh-{{}}-{kind}-{round(pitch*1e4)}-{round(wire*1e4)}'
def slats(p, w, a=0.): return lambda u, v: np.abs(np.mod(v*math.cos(a)-u*math.sin(a), p)-p/2)-w/2

# ------------------------------------------------------------------ trimmed surface
class Sheet:
    def __init__(s, V, F, N, surf=None): s.V = V; s.F = F; s.N = N; s.L = np.zeros(len(F), int); s.surf = surf; s.names = ['paint']
    def lab(s, n):
        if n not in s.names: s.names.append(n)
        return s.names.index(n)
    def _split(s, edge_of, flag, mid):
        """splits flagged edges at given points. edge_of (M,3) edge id of each face side; flag (E,); mid (E,) new vertex ids"""
        k = flag[edge_of]; c = k.sum(1); keep = c == 0; F = [s.F[keep]]; L = [s.L[keep]]; m = mid[edge_of]
        for cnt in (1, 2, 3):
            I = np.where(c == cnt)[0]
            if not len(I): continue
            f = s.F[I]; km = k[I]; mm = m[I]; l = s.L[I]
            rot = (np.argmax(km, 1) if cnt == 1 else np.argmin(km, 1) if cnt == 2 else np.zeros(len(I), int)); ix = (np.arange(3)[None]+rot[:, None]) % 3; r = np.arange(len(I))[:, None]; f = f[r, ix]; mm = mm[r, ix]
            a, b, d = f.T; e0, e1, e2 = mm.T   # side i runs from corner i to i+1
            if cnt == 1: T = [(a, e0, d), (e0, b, d)]
            elif cnt == 2:   # side 0 unsplit: e1 on b-d, e2 on d-a
                T = [(e1, d, e2)]; s1 = np.linalg.norm(s.V[a]-s.V[e1], axis=1) < np.linalg.norm(s.V[b]-s.V[e2], axis=1); T += [(a, b, np.where(s1, e1, e2)), (np.where(s1, a, b), e1, e2)]
            else: T = [(a, e0, e2), (e0, b, e1), (e2, e1, d), (e0, e1, e2)]
            for t in T: F.append(np.stack(t, 1)); L.append(l)
        s.F = np.concatenate(F); s.L = np.concatenate(L); q = s.F; ok = (q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2]); s.F = q[ok]; s.L = s.L[ok]
    def _edges(s):
        e = np.stack([s.F, np.roll(s.F, -1, 1)], 2).reshape(-1, 2); e.sort(1); key = e[:, 0]*(len(s.V)+1)+e[:, 1]; u, i, inv = np.unique(key, return_index=True, return_inverse=True); return e[i], inv.reshape(-1, 3)
    def _add(s, P, N):
        n = len(s.V)
        if s.surf is not None and len(P): P = s.surf.project(P, 2); N = s.surf.normal(P)
        s.V = np.concatenate([s.V, P]); s.N = np.concatenate([s.N, N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]]); return np.arange(n, len(s.V))
    def cut(s, field, label, on=None):
        """faces where field(P) < 0 (and whose label is in `on`, if given) become `label`; the border is cut exactly"""
        s.lab(label); okl = [s.names.index(o) for o in on if o in s.names] if on is not None else None
        for sgn in (1, -1, 1, -1):   # thin shapes (+) and thin bridges between them (-) can cross the middle of an edge without touching its ends: put a vertex there first
            g = sgn*field(s.V); g = np.where(np.abs(g) < 2e-4, 0, g); E, eo = s._edges(); a, b = E.T; L = np.linalg.norm(s.V[a]-s.V[b], axis=1); sel = (g[a] >= 0) & (g[b] >= 0) & (g[a]+g[b] < L*1.1)   # >= : an edge that starts on the border and crosses the whole strip must be split too, or shut lines pinch shut there
            if okl is not None: m = np.zeros(len(E), bool); m[eo[np.isin(s.L, okl)].ravel()] = True; sel &= m
            i = np.where(sel)[0]
            if not len(i): continue
            P, D = s.V[a[i]], s.V[b[i]]-s.V[a[i]]; T = np.linspace(.04, .96, 25); G = np.stack([sgn*field(P+D*t) for t in T], 1); j = G.argmin(1); t = T[j]
            for w in (.018, .009, .004, .002): c3 = np.stack([sgn*field(P+D*q[:, None]) for q in (t-w, t, t+w)], 1); t = t+(c3.argmin(1)-1)*w
            ok = sgn*field(P+D*t[:, None]) < -3e-4; i = i[ok]
            if not len(i): continue
            ids = s._add((P+D*t[:, None])[ok], s.N[a[i]]*(1-t[ok, None])+s.N[b[i]]*t[ok, None]); fl = np.zeros(len(E), bool); fl[i] = True; mid = np.zeros(len(E), int); mid[i] = ids; s._split(eo, fl, mid)
        g = field(s.V); g = np.where(np.abs(g) < 2e-4, 0, g); E, eo = s._edges(); a, b = E.T; sel = g[a]*g[b] < 0
        if on is not None:
            ok = np.isin(s.L, [s.names.index(o) for o in on if o in s.names]); m = np.zeros(len(E), bool); m[eo[ok].ravel()] = True; sel &= m
        if sel.any():
            P, Q = s.V[a[sel]], s.V[b[sel]]; ga = g[a[sel]]; lo = np.zeros(len(P)); hi = np.ones(len(P))
            for _ in range(11): t = (lo+hi)/2; same = np.sign(field(P+(Q-P)*t[:, None])) == np.sign(ga); lo = np.where(same, t, lo); hi = np.where(same, hi, t)
            t = ((lo+hi)/2)[:, None]; ids = s._add(P+(Q-P)*t, s.N[a[sel]]*(1-t)+s.N[b[sel]]*t); mid = np.zeros(len(E), int); mid[sel] = ids; g = np.concatenate([g, np.zeros(len(ids))]); s._split(eo, sel, mid)
        q = g[s.F]; w = q[np.arange(len(q)), np.abs(q).argmax(1)]; z = np.abs(q).max(1) == 0
        if z.any(): w[z] = field(s.V[s.F[z]].mean(1))
        m = w < 0
        if on is not None: m &= np.isin(s.L, [s.names.index(o) for o in on if o in s.names])
        s.L[m] = s.names.index(label); return m.sum()
    def fine(s, label, h):
        """subdivide a label until its edges are shorter than h"""
        for _ in range(8):
            E, eo = s._edges(); ln = np.linalg.norm(s.V[E[:, 0]]-s.V[E[:, 1]], axis=1); m = np.zeros(len(E), bool); m[eo[s.L == s.lab(label)].ravel()] = True; sel = m & (ln > h)
            if not sel.any(): break
            a, b = E[sel].T; ids = s._add((s.V[a]+s.V[b])/2, s.N[a]+s.N[b]); mid = np.zeros(len(E), int); mid[sel] = ids; s._split(eo, sel, mid)
    def refine(s, field, h, label='paint'):
        """smaller triangles (edges below h) where field < 0, e.g. along the edge of a carved duct before cut() follows it"""
        s.cut(field, '_fine', [label]); s.fine('_fine', h); s.L[s.L == s.lab('_fine')] = s.lab(label)
    def snap(s, label, field, it=8):
        """slides the border of `label` onto the line where field = 0 meets the solid: keeps the lip of a carved duct from looking saw-toothed"""
        i = np.unique(s.rim(label)); P = s.V[i]; ok = np.abs(field(P)) < .012; i = i[ok]; P = P[ok]; O = P.copy()
        for _ in range(it):
            g = np.stack([field(P+e)-field(P-e) for e in np.eye(3)*.001], 1)/.002; d = field(P)[:, None]*g/np.maximum((g*g).sum(1), .2)[:, None]; P = P-d*np.minimum(1, .006/np.maximum(np.linalg.norm(d, axis=1), 1e-9))[:, None]; P = s.surf.project(P, 1)
        ok = np.linalg.norm(P-O, axis=1) < .014; s.V[i[ok]] = P[ok]; s.N[i[ok]] = s.surf.normal(P[ok])
    def lip(s, near, base, walls):
        """panels keep the shading normals of `base` (c.base) right up to a carved edge.  near(P) = distance from the hole; walls = labels that line it"""
        s.crisp = (lambda V: (np.abs(base.val(V)) < .005) & (near(V) < .016), walls, base)
    def take(s, label, drop=False):
        m = s.L == s.lab(label); f = s.F[m]; u, inv = np.unique(f, return_inverse=True); q = Sheet(s.V[u].copy(), inv.reshape(-1, 3), s.N[u].copy()); fx = getattr(s, 'crisp', None)
        if fx and label not in fx[1]: m = fx[0](q.V); q.N[m] = fx[2].normal(q.V[m]) if m.any() else q.N[m]
        if drop: s.F = s.F[~m]; s.L = s.L[~m]
        return q
    def rim(s, label):
        """edges where `label` meets anything else (or nothing): directed as in the label's own faces"""
        m = s.L == s.lab(label); f = s.F[m]; e = np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2); n = len(s.V)+1; k = e[:, 0]*n+e[:, 1]; r = e[:, 1]*n+e[:, 0]; return e[~np.isin(k, r)]
def walls(V, N, E, r, depth, push=None, steps=3, out=False):
    """Rounded edge plus side wall along directed border edges E of a region (region on the left). Goes from the surface into the region's side by r, then down `depth` along push (default -normal)."""
    u, inv = np.unique(E, return_inverse=True); e = inv.reshape(-1, 2); P = V[u]; n = N[u]; T = np.zeros_like(P); d = P[e[:, 1]]-P[e[:, 0]]; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]
    for k in (0, 1): np.add.at(T, e[:, k], np.cross(n[e[:, k]], d))
    if out: T = -T
    T -= n*(T*n).sum(1)[:, None]; T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]; R = []; M = []
    for i in range(steps+1): a = math.pi/2*i/steps; R.append(P-n*r+r*(n*math.cos(a)+T*math.sin(a))); M.append(n*math.cos(a)+T*math.sin(a))
    dn = -n if push is None else push(P); R.append(R[-1]+dn*max(depth-r, 1e-4)); M.append(T); k = len(P); F = []
    for i in range(len(R)-1): a, b = e.T; A, B, C, D = a+i*k, b+i*k, b+(i+1)*k, a+(i+1)*k; F += [np.stack([A, D, B], 1), np.stack([B, D, C], 1)] if not out else [np.stack([A, B, D], 1), np.stack([B, C, D], 1)]
    F = np.concatenate(F); V2 = np.concatenate(R); N2 = np.concatenate(M); fn = np.cross(V2[F[:, 1]]-V2[F[:, 0]], V2[F[:, 2]]-V2[F[:, 0]]); bad = (fn*N2[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; return V2, N2, F

class Body:
    """f(x, y, |z|) < 0 inside.  See Car.shape for the arguments."""
    def __init__(s, f): s.f = f
    def val(s, P): return s.f(P[:, 0], P[:, 1], np.abs(P[:, 2]))
    def grad(s, P, e=.0015): return np.stack([s.val(P+np.eye(3)[i]*e)-s.val(P-np.eye(3)[i]*e) for i in range(3)], 1)/(2*e)
    def project(s, P, it=4):
        for _ in range(it): g = s.grad(P); d = s.val(P)[:, None]*g/np.maximum((g*g).sum(1), .15)[:, None]; L = np.linalg.norm(d, axis=1)[:, None]; P = P-d*np.minimum(1, .012/np.maximum(L, 1e-9))
        return P
    def normal(s, P): g = s.grad(P, .003); return g/np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    def hit(s, o, d, far=3.):
        """first surface point along a ray from o in direction d"""
        o = np.array(o, float); d = np.array(d, float); d /= np.linalg.norm(d); t = np.arange(0, far, .004); v = s.val(o+d*t[:, None]); i = int(np.argmax(v < 0)); assert v[i] < 0, f'ray misses the body: from {o} along {d}'; a, b = t[max(i-1, 0)], t[i]
        for _ in range(16): m = (a+b)/2; a, b = (m, b) if s.val((o+d*m)[None])[0] > 0 else (a, m)
        p = (o+d*(a+b)/2)[None]; return p[0], s.normal(p)[0]

MIR = np.array([1., 1., -1.])
class Car:
    def __init__(s, id, lod=0): s.id = id; s.h = hard(id); s.lod = lod; s.parts = []; s.post = []; s.t0 = time.time(); s.occ = []
    # ---- base solid
    def shape(s, side, top, nose, tail, gside, roof, bottom, k=dict(), tris=(64000, 9000, 1800), box=None, mod=None, step=.0135):
        """side(x,y)->half width of the lower body; top(x,z)->height of bonnet/deck; nose(y,z)->front x; tail(y,z)->rear x; gside(x,y)->half width of the greenhouse; roof(x,z)->height of windscreen/roof/rear glass; bottom(x,z)->underside y.
        k: blend widths  side_top, nose, tail, bottom, roof (roof edge), join (greenhouse foot).
        mod(d, x, y, z)->d: optional last word on the solid, to carve ducts (smax(d, -hole, k)) or join on struts and buttresses (smin); c.base keeps the solid without it, so region(lambda P: c.base.val(P)+.01, ...) finds the walls of a carved duct.
        step: voxel size at lod 0 (or a tuple for all three); about .009 keeps thin blades and duct edges crisp"""
        K = dict(side_top=.10, nose=.10, tail=.07, bottom=.05, roof=.10, join=.05); K.update(k); g = lambda n, x: K[n](x) if callable(K[n]) else K[n]; h = s.h
        def f(x, y, z):
            b = smax(z-side(x, y), y-top(x, z), g('side_top', x)); b = smax(b, x-nose(y, z), g('nose', x)); b = smax(b, tail(y, z)-x, g('tail', x)); b = smax(b, bottom(x, z)-y, g('bottom', x))
            c = smax(z-gside(x, y), y-roof(x, z), g('roof', x)); c = np.maximum(c, h['belt']-.25-y); c = np.maximum(c, tail(y, z)+.004-x) ; return smin(b, c, g('join', x))
        s.base = Body(f); f0 = f; f = f if mod is None else (lambda x, y, z: mod(f0(x, y, z), x, y, z)); s.body = B = Body(f); st = (step if isinstance(step, tuple) else (step, .024, .045))[s.lod]; bx = box or (h['L'][1]-.15, h['L'][0]+.15, .04, h['H']+.12); xs = np.arange(bx[0], bx[1], st); ys = np.arange(bx[2], bx[3], st); zs = np.arange(0, int(1.15/st))*st
        X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); D = f(X.ravel(), Y.ravel(), Z.ravel()).reshape(X.shape).astype(np.float32); D = np.concatenate([D[:, :, :0:-1], D], 2); v, t, _, _ = marching_cubes(D, 0, spacing=(st,)*3); v = v+[xs[0], ys[0], -zs[-1]]
        v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=max(0., 1-tris[s.lod]/len(t)), agg=2); v = B.project(v.astype(float), 6); n = B.normal(v); fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
        if (fn*n[t[:, 0]]).sum(1).mean() < 0: t = t[:, ::-1]
        s.skin = Sheet(v, t.astype(int), n, B); s.mats = {'paint': 'paint'}; return s
    # ---- projections of a 2-D shape onto the skin.  signed=True uses real z (one side only) instead of |z|
    def side(s, F, zmin=.30, signed=0): return lambda P: np.maximum(F(P[:, 0], P[:, 1]), zmin-(P[:, 2]*signed if signed else np.abs(P[:, 2])))
    def top(s, F, ymin=.45, signed=False): return lambda P: np.maximum(F(P[:, 0], P[:, 2] if signed else np.abs(P[:, 2])), ymin-P[:, 1])
    def front(s, F, xmin=.9, signed=False): return lambda P: np.maximum(F(P[:, 2] if signed else np.abs(P[:, 2]), P[:, 1]), xmin-P[:, 0])
    def rear(s, F, xmax=-.9, signed=False): return lambda P: np.maximum(F(P[:, 2] if signed else np.abs(P[:, 2]), P[:, 1]), P[:, 0]-xmax)
    def _true(s, F, near=.05):
        """how fast a projected shape's distance grows along the skin (1 = square on, small = seen edge-on); keeps line widths constant on sloping panels"""
        def k(P):
            v = F(P); o = np.ones(len(P)); i = np.where(np.abs(v) < near)[0]
            if len(i): Q = P[i]; n = s.body.normal(Q); a = np.cross(n, np.where(np.abs(n[:, 1:2]) < .8, [[0, 1., 0]], [[1., 0, 0]])); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(n, a); e = .0012; v0 = v[i]; g = [np.maximum(np.abs(F(Q+d*e)-v0), np.abs(F(Q-d*e)-v0))/e for d in (a, b)]; o[i] = np.clip(np.hypot(*g), .12, 1)
            return v, o
        return k
    # ---- trimming
    def region(s, F, name, mat, on=None):
        """paint a trimmed area with another material, flush with the skin"""
        s.skin.cut(F, name, on); s.mats[name] = mat; return s
    def gap(s, F, width=.0038, depth=.014, r=.0017, on=None, floor='dark'):
        """shut line along the zero-distance set of an unsigned distance (stroke() or loop() through a projection)"""
        n = f'gap{len(s.post)}'; w = (width/2+r) if s.lod == 0 else .0045 if s.lod == 1 else None
        if w is None: return s
        K = s._true(F, .02); s.skin.cut(lambda P: (lambda v, k: v-w*k)(*K(P)), n, on); s.mats[n] = floor
        if s.lod == 0: s.post.append(('sink', n, depth, r, 'dark', None))
        return s
    def sink(s, F, name, mat, depth, r=.003, wall='gloss', on=None, push=None):
        """recess an area by `depth` with rounded edges.  mat=None leaves it open (an aperture).  push: direction vector for the depth (x,y,z for the right-hand side) instead of the surface normal"""
        s.skin.cut(F, name, on); s.mats[name] = mat; s.post.append(('sink', name, depth, r, wall, push)); return s
    def lift(s, F, name, mat, height=.004, r=.002, on=None):
        """raised strip or pad: trim, cladding, mouldings"""
        s.skin.cut(F, name, on); s.mats[name] = mat; s.post.append(('lift', name, height, r, mat, None)); return s
    def glass(s, F, name, mat='glass', frame=.016, frame_mat='gloss', depth=.004, on=None):
        """window: black frame band around it, then glass set in slightly.  F must be a true distance near its edge"""
        if frame: K = s._true(F, frame*1.6); s.region(lambda P: (lambda v, k: v-frame*k)(*K(P)), name+'_f', frame_mat, on); on = [name+'_f']
        return s.sink(F, name, mat, depth if s.lod == 0 else .001, .0015, 'rubber', on)
    def grille(s, F, name, pattern, view, mat='trim', depth=.05, inset=.018, thick=.006, wall='gloss', on=None, back='dark', cell=.018, r=.004):
        """opening with a dark duct behind and a patterned insert.  pattern: mesh_mat(...) for fine meshes, or a shape such as slats(...) cut out as solid bars. view 'front'|'rear'|'side'|'top' gives the pattern's plane"""
        s.sink(F, name, None, depth, r, wall, on); s.post.append(('grille', name, pattern, view, mat, depth, inset, thick, back, cell)); return s
    def lamp(s, F, name, depth=.07, push=(-1, 0, 0), housing='bezel', lens='lens', seal=.004, on=None, r=.002):
        """lamp unit: clear cover flush with the body over a bowl pushed back along `push`.  Put projectors, light guides and reflectors inside with tube()/projector()/bowl()"""
        if seal: s.region(lambda P: F(P)-seal, name+'_s', 'dark', on); on = [name+'_s']
        s.skin.cut(F, name, on); s.mats[name] = lens; s.post.append(('lamp', name, depth, r, housing, push)); return s
    def arch(s, which, R, inner=None, lip=.05, r=.006, dy=0., trim=None, trim_mat='trim', trim_h=.008, squash=1., low=.62):
        """wheel opening (0 front, 1 rear) of radius R, with a rolled lip and a wheel house.  trim = width of a cladding band around it; low = how far (radians) the wheel house reaches below its centre (0 for bodies that end above the axle)"""
        h = s.h; xw, yw, tz = (h['xf'], h['rf']+dy, h['tz']) if which == 0 else (h['xr'], h['rr']+dy, h['tz']); inner = inner or tz-.21; n = f'arch{which}'; d = lambda P: np.hypot(P[:, 0]-xw, (P[:, 1]-yw)/squash)-R; F = lambda P: np.maximum(d(P), tz-.15-np.abs(P[:, 2]))
        if trim: s.lift(lambda P: np.maximum(d(P)-trim, tz-.15-np.abs(P[:, 2])), n+'t', trim_mat, trim_h if s.lod == 0 else .001)
        s.skin.cut(F, n, None); s.mats[n] = None; s.post.append(('arch', n, lip, r, xw, yw, R, inner, 'paint' if not trim else trim_mat, squash, trim_h if trim else 0, low)); return s
    # ---- loose parts
    def add(s, mat, V, N, F, sym=True, lod=0):
        """mesh part; sym mirrors it in z.  lod = coarsest level that keeps it (0 = close-up only)"""
        if s.lod > lod: return s
        V = np.asarray(V, float); F = np.asarray(F, int); N = np.asarray(N, float); s.parts.append((mat, V, N, F))
        if sym: s.parts.append((mat, V*MIR, N*MIR, F[:, ::-1]))
        return s
    def mesh(s, mat, V, F, sym=True, lod=0, crease=35):
        """like add, but works the normals out: smooth except across edges sharper than `crease` degrees"""
        V = np.asarray(V, float); F = np.asarray(F, int); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-14; F = F[ok]; fn = fn[ok]; un = fn/ar[ok][:, None]; _, w = np.unique(np.round(V, 6), axis=0, return_inverse=True); w = w.ravel(); c = w[F].ravel(); o = np.argsort(c, kind='stable'); b = np.r_[0, np.where(np.diff(c[o]))[0]+1, len(c)]; N = np.zeros((len(c), 3)); th = math.cos(math.radians(crease))
        for i in range(len(b)-1): q = o[b[i]:b[i+1]]; fi = q//3; m = (un[fi]@un[fi].T) > th; N[q] = m@fn[fi]
        N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]; return s.add(mat, V[F].reshape(-1, 3), N, np.arange(len(F)*3).reshape(-1, 3), sym, lod)
    def sdf(s, mat, f, lo, hi, res=.006, sym=True, lod=1, tris=None):
        """free-form part from an implicit function f(x,y,z) < 0 inside the box lo..hi (true z, right-hand side). mat may be a function of (V, N) returning a list of (material, face mask given centroid, normal)"""
        res = res*(1, 2., 3.5)[s.lod]; ax = [np.arange(a-res*2, b+res*3, res) for a, b in zip(lo, hi)]; X = np.meshgrid(*ax, indexing='ij'); D = f(*[q.ravel() for q in X]).reshape(X[0].shape); v, t, _, _ = marching_cubes(D.astype(np.float32), 0, spacing=(res,)*3); v = v+[a[0] for a in ax]; tg = tris or 3000; tg = tg//(1, 5, 20)[s.lod]
        if len(t) > tg: v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=1-tg/len(t), agg=3); v = v.astype(float)
        G = lambda P, e: np.stack([f(*(P+np.eye(3)[i]*e).T)-f(*(P-np.eye(3)[i]*e).T) for i in range(3)], 1)/(2*e)
        for _ in range(4): g = G(v, .0008); d = f(*v.T)[:, None]*g/np.maximum((g*g).sum(1), .2)[:, None]; v = v-d*np.minimum(1, res/np.maximum(np.linalg.norm(d, axis=1)[:, None], 1e-9))
        g = G(v, .0012); n = g/np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); t = t if (fn*n[t[:, 0]]).sum() > 0 else t[:, ::-1]; t = t.astype(int)
        if callable(mat):
            c = v[t].mean(1); cn = n[t].mean(1); left = np.ones(len(t), bool)
            for m, mask in mat(c, cn): k = mask & left; left &= ~k; s.add(m, v, n, t[k], sym, lod) if k.any() else 0
            return s
        return s.add(mat, v, n, t, sym, lod)
    def tube(s, mat, pts, r, n=10, sym=True, lod=0, caps=True, soft=True, flat=1.):
        """round (or flattened) bar through 3-D points; r may be a list per input point"""
        p = smooth_pts(pts, 8) if soft and len(pts) > 2 else np.array(pts, float); R = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(np.atleast_1d(r))), np.atleast_1d(r)); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], [0, 1, 0]); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], [1, 0, 0]); n = max(4, n//(1, 2, 3)[s.lod]); V = []; N = []
        for i in range(len(p)): u = u-T[i]*(u@T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); a = np.arange(n)/n*2*np.pi; d = np.cos(a)[:, None]*u+np.sin(a)[:, None]*w*flat; V.append(p[i]+d*R[i]); d = np.cos(a)[:, None]*u*flat+np.sin(a)[:, None]*w; N.append(d/np.linalg.norm(d, axis=1)[:, None])
        k = len(p); i, j = np.meshgrid(np.arange(k-1), np.arange(n), indexing='ij'); a = i*n+j; b = i*n+(j+1) % n; F = np.concatenate([np.stack([a, a+n, b], -1).reshape(-1, 3), np.stack([b, a+n, b+n], -1).reshape(-1, 3)]); V = np.concatenate(V); N = np.concatenate(N); fn = np.cross(V[F[0, 1]]-V[F[0, 0]], V[F[0, 2]]-V[F[0, 0]]); F = F if fn@N[F[0, 0]] > 0 else F[:, ::-1]; s.add(mat, V, N, F, sym, lod)
        if caps:
            for e, sg in ((0, -1), (k-1, 1)): c = np.r_[V[e*n:e*n+n], [p[e]+T[e]*sg*R[e]*.35]]; ii = np.arange(n); f = np.stack([ii, (ii+1) % n, np.full(n, n)], 1); s.mesh(mat, c, f if sg > 0 else f[:, ::-1], sym, lod, 80) if np.dot(np.cross(c[1]-c[0], c[n]-c[0]), T[e]*sg) > 0 else s.mesh(mat, c, f[:, ::-1] if sg > 0 else f, sym, lod, 80)
        return s
    def lathe(s, mat, prof, pos, axis=(1, 0, 0), n=28, sym=True, lod=0, crease=40, squash=(1, 1)):
        """profile [(radius, distance along axis), ...] spun around axis at pos.  The visible side faces along +axis and outwards; profiles may run from the rim inwards or from the centre outwards"""
        prof = list(prof); prof = prof[::-1] if prof[-1][0] > prof[0][0]+1e-5 else prof; ax = np.array(axis, float); ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 1, 0]); u = u if np.linalg.norm(u) > .1 else np.cross(ax, [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(ax, u); n = max(6, n//(1, 2, 3)[s.lod]); a = np.arange(n)/n*2*np.pi; C = np.cos(a)[:, None]*u*squash[0]+np.sin(a)[:, None]*w*squash[1]; V = np.concatenate([np.array(pos)+ax*z+C*r for r, z in prof]); k = len(prof); i, j = np.meshgrid(np.arange(k-1), np.arange(n), indexing='ij'); A = i*n+j; B = i*n+(j+1) % n; F = np.concatenate([np.stack([A, A+n, B], -1).reshape(-1, 3), np.stack([B, A+n, B+n], -1).reshape(-1, 3)]); seg = np.tile(i.ravel(), 2); P = np.array(prof, float); d = np.diff(P, axis=0); nr = d[seg, 1]; nz = -d[seg, 0]   # visible side: left of travel, i.e. outside when the profile runs along +axis
        g = V[F].mean(1)-np.array(pos); g -= np.outer(g@ax, ax); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; want = g*nr[:, None]+ax*nz[:, None]; fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); bad = (fn*want).sum(1) < 0; F[bad] = F[bad][:, ::-1]; return s.mesh(mat, V, F, sym, lod, crease)
    def extrude(s, mat, pts, path, sym=True, lod=0, bevel=.002, crease=35):
        """solid plate: closed outline pts (list of 3-D points in one plane) pushed along vector `path`, with bevelled edges"""
        import mapbox_earcut as ec
        P = np.array(pts, float); d = np.array(path, float); c = P.mean(0); n = np.zeros(3)
        for i in range(len(P)): n += np.cross(P[i]-c, P[(i+1) % len(P)]-c)
        n /= np.linalg.norm(n); 
        if n@d < 0: P = P[::-1]; n = -n
        u = P[1]-P[0]; u /= np.linalg.norm(u); v = np.cross(n, u); q = np.stack([(P-c)@u, (P-c)@v], 1); tri = ec.triangulate_float64(q, np.array([len(q)], np.uint32)).reshape(-1, 3).astype(int); m = len(P); e = np.roll(P, -1, 0)-P; e /= np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]; o = np.cross(e, n); o2 = o+np.roll(o, 1, 0); o2 /= np.maximum((o2*o).sum(1), .3)[:, None]; I = P-o2*bevel; dn = d/np.linalg.norm(d); rings = [I, P+dn*bevel, P+d-dn*bevel, I+d]; V = np.concatenate(rings); F = [tri[:, ::-1], tri+3*m]; a = np.arange(m); b = (a+1) % m
        for k in range(3): F += [np.stack([a+k*m, b+k*m, a+(k+1)*m], 1), np.stack([b+k*m, b+(k+1)*m, a+(k+1)*m], 1)]
        F = np.concatenate(F); vol = np.einsum('ij,ij->', V[F[:, 0]]-c, np.cross(V[F[:, 1]]-c, V[F[:, 2]]-c)); return s.mesh(mat, V, F if vol > 0 else F[:, ::-1], sym, lod, crease)
    def loft(s, mat, sections, sym=True, lod=0, caps=True, crease=40, closed=True):
        """skin through matching 3-D cross-sections (each a list of points)"""
        S = np.array(sections, float); k, m = S.shape[:2]; V = S.reshape(-1, 3); i, j = np.meshgrid(np.arange(k-1), np.arange(m if closed else m-1), indexing='ij'); a = i*m+j; b = i*m+(j+1) % m; F = [np.stack([a, a+m, b], -1).reshape(-1, 3), np.stack([b, a+m, b+m], -1).reshape(-1, 3)]
        if caps and closed:
            import mapbox_earcut as ec
            for e, fl in ((0, 0), (k-1, 1)): p = S[e]; c = p.mean(0); n = sum(np.cross(p[t]-c, p[(t+1) % m]-c) for t in range(m)); n /= np.linalg.norm(n); u = np.cross(n, [0.3, .5, .8]); u /= np.linalg.norm(u); w = np.cross(n, u); t = ec.triangulate_float64(np.stack([(p-c)@u, (p-c)@w], 1), np.array([m], np.uint32)).reshape(-1, 3).astype(int)+e*m; F.append(t if fl else t[:, ::-1])
        F = np.concatenate(F); c = V.mean(0); vol = np.einsum('ij,ij->', V[F[:, 0]]-c, np.cross(V[F[:, 1]]-c, V[F[:, 2]]-c)); return s.mesh(mat, V, F if vol > 0 or not closed else F[:, ::-1], sym, lod, crease)
    def text(s, mat, txt, pos, right, up, size, depth=.002, sym=False, font='DejaVu Sans', weight='bold', style='normal', stretch=1., space=0., lod=0):
        """raised lettering centred at pos; right/up are its reading directions; size = cap height"""
        from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties; import mapbox_earcut as ec
        if s.lod > lod: return s
        R = np.array(right, float); R /= np.linalg.norm(R); U = np.array(up, float); U = U-R*(U@R); U /= np.linalg.norm(U); n = np.cross(R, U); fp = FontProperties(family=font, weight=weight, style=style); x = 0.; GL = []
        for ch in txt:
            if ch == ' ': x += 34+space*100; continue
            tp = TextPath((0, 0), ch, size=100, prop=fp); adv = TextPath((0, 0), ch+'.', size=100, prop=fp).get_extents().x1-TextPath((0, 0), '.', size=100, prop=fp).get_extents().x1; GL.append((x, [np.array(q[:-1] if np.allclose(q[0], q[-1]) else q) for q in tp.to_polygons(closed_only=True)])); x += adv*1.0+space*100
        cap = TextPath((0, 0), 'H', size=100, prop=fp).get_extents().height; k = size/cap; w = x-space*100; area = lambda q: .5*np.sum(q[:, 0]*np.roll(q[:, 1], -1)-q[:, 1]*np.roll(q[:, 0], -1)); inside = lambda p, q: _segd(p[:1, 0].copy(), p[:1, 1].copy(), q.astype(float).copy(), True)[0] < 0
        for x0, polys in GL:
            polys = [p for p in polys if len(p) > 2 and abs(area(p)) > 1]; outer = [p for p in polys if sum(inside(p, q) for q in polys if q is not p) % 2 == 0]; holes = [p for p in polys if not any(p is o for o in outer)]
            for o in outer:
                rings = [o if area(o) > 0 else o[::-1]]+[(h if area(h) < 0 else h[::-1]) for h in holes if inside(h, o)]; P = np.concatenate(rings); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32); t = ec.triangulate_float64(P.astype(float), ends).reshape(-1, 3).astype(int); q = (P-[w/2-x0, cap/2])*k*[stretch, 1]; W = np.array(pos)+q[:, :1]*R+q[:, 1:]*U; m = len(P); V = np.concatenate([W, W+n*depth]); a = []; st = 0
                for r in rings: i = np.arange(len(r))+st; j = np.roll(i, -1); a += [np.stack([i, j, i+m], 1), np.stack([j, j+m, i+m], 1)]; st += len(r)
                s.mesh(mat, V, np.concatenate([t+m]+a), sym, lod, 30)
        return s
    def projector(s, pos, d=(1, 0, 0), r=.034, lod=0, mat='low', sym=True):
        """headlamp projector: glass ball lens glowing from within, bright ring, dark barrel"""
        s.lathe('gloss', [(r*1.32, -.05), (r*1.36, .006), (r*1.24, .010), (r*1.14, .002)], pos, d, 32, sym, lod); s.lathe('refl', [(r*1.14, .002), (r*1.04, -.006), (r*1.0, -.012)], pos, d, 32, sym, lod); a = np.linspace(0, 1.25, 8)[::-1]; return s.lathe(mat, [(r*math.sin(t)/math.sin(1.25), -.010+r*.62*(math.cos(t)-math.cos(1.25))) for t in a], pos, d, 32, sym, lod, 80)
    def bowl(s, pos, d, r, depth=.06, mat='refl', bulb='low', sym=True, lod=0):
        """round parabolic reflector with a bulb: classic lamps, fog lamps, tail lamps"""
        a = np.linspace(1, .12, 9); s.lathe(mat, [(r*t, -depth*(1-t*t)) for t in a], pos, d, 36, sym, lod, 80); b = r*.17; return s.lathe(bulb, [(b, -depth), (b, -depth*.55), (b*.75, -depth*.42), (0.0005, -depth*.36)], pos, d, 14, sym, lod, 80) if bulb else s
    def exhaust(s, pos, r=.045, length=.14, d=(-1, 0, 0), mat='chrome', sym=True, squash=(1, 1)):
        s.lathe('dark', [(r*.88, -.01), (r*.879, -length)], pos, d, 28, sym, 1, 40, squash); return s.lathe(mat, [(r*.96, -length), (r, -length*.6), (r, -.004), (r*.985, 0), (r*.93, .0005), (r*.90, -.004), (r*.882, -.012), (r*.905, -.03), (r*.905, -length*.8)], pos, d, 32, sym, 1, 50, squash)
    def plate(s, pos, txt, nx=1, w=.44, h=.105, tilt=0.):
        """number plate centred at pos facing +x (nx=1) or -x (nx=-1); tilt leans the top back, radians"""
        c, t = math.cos(tilt), math.sin(tilt); n = np.array([nx*c, t, 0]); up = np.array([-nx*t, c, 0]); R = np.cross(up, n); p = np.array(pos, float); rr = [(a*(w/2-.012)+math.cos(q)*.012, b*(h/2-.012)+math.sin(q)*.012) for a, b, q0 in ((1, 1, 0), (-1, 1, .5), (-1, -1, 1), (1, -1, 1.5)) for q in np.linspace(q0*math.pi, (q0+.5)*math.pi, 5)]; s.extrude('trim', [p-n*.004+R*(u*1.03)+up*(v*1.10) for u, v in rr], n*.006, False, 1); s.extrude('plate', [p+R*u+up*v for u, v in rr], n*.0035, False, 1, .0008); return s.text('gloss', txt, p+n*.0036, R, up, h*.56, .0012, font='DejaVu Sans Mono', weight='bold', stretch=.98)
    # ---- finish
    def _finish_skin(s):
        k = s.skin; out = []
        for op, n, *a in s.post:
            if op in ('sink', 'lift', 'lamp'):
                depth, r, wall, push = a; E = k.rim(n)
                if not len(E): print('  empty area:', n); continue
                if s.lod == 2 and op == 'sink':
                    if not s.mats[n]: s.mats[n] = 'dark'
                    continue
                pf = None if push is None else (lambda P, d=np.array(push, float)/np.linalg.norm(push): d*np.where(P[:, 2:] < 0, MIR, 1.))
                if op == 'lift': V, N, F = walls(k.V+k.N*depth, k.N, E, r, depth+.002, None, 2, True); out.append((wall, V, N, F)); q = k.take(n); out.append((s.mats[n], q.V+q.N*depth, q.N, q.F)); s.mats[n] = None; continue
                if op == 'lamp':
                    if s.lod == 2: continue
                    q = k.take(n); out.append((wall, q.V+(pf(q.V)*depth if pf else -q.N*depth), q.N, q.F)); V, N, F = walls(k.V, k.N, E, r, depth, pf); out.append((wall, V, N, F)); continue
                V, N, F = walls(k.V, k.N, E, r, depth, pf, 3 if s.lod == 0 else 1); out.append((wall, V, N, F))
                if s.mats[n]: q = k.take(n); d = pf(q.V)*depth if pf else -q.N*depth; out.append((s.mats[n], q.V+d, q.N, q.F)); s.mats[n] = None
            elif op == 'grille':
                pat, view, mat, depth, inset, thick, back, cell = a; q = k.take(n)
                if isinstance(pat, str): out.append((pat.format(dict(front='f', rear='f', side='s', top='t')[view]), q.V-q.N*inset, q.N, q.F)); continue
                out.append((back, q.V-q.N*depth, q.N, q.F))
                if s.lod == 2: continue
                g = Sheet(q.V-q.N*inset, q.F, q.N); cell *= (1, 3, 1)[s.lod]; g.fine('paint', cell); ax = dict(front=(2, 1), rear=(2, 1), side=(0, 1), top=(0, 2))[view]; g.cut(lambda P: pat(P[:, ax[0]], P[:, ax[1]]), 'bars'); b = g.take('bars'); out.append((mat, b.V, b.N, b.F))
                if s.lod == 0: E = g.rim('bars'); V, N, F = walls(g.V, g.N, E, .0008, thick, None, 1, True); out.append((mat, V, N, F))
            elif op == 'arch':
                lip, r, xw, yw, R, inner, wall, sq, th, low = a; E = k.rim(n); E = E[np.abs(k.V[E, 2]).max(1) > s.h['tz']-.147]   # no lip along the hidden cut under the floor
                if s.lod == 0 and len(E): V, N, F = walls(k.V+k.N*th, k.N, E, r, lip, lambda P: np.stack([np.zeros(len(P)), np.zeros(len(P)), -np.sign(P[:, 2])], 1)); out.append((wall, V, N, F))
                m = (40, 20, 10)[s.lod]; t = np.linspace(-low, math.pi+low, m); Rw = R+.012; zo = s.h['tz']+.13
                for sg in (1, -1):
                    ring = lambda z, q: np.stack([xw+q*np.cos(t), yw+q*sq*np.sin(t), np.full(m, z*sg)], 1)
                    zz = np.array([s._zat(p) for p in ring(0, Rw)]) if s.lod == 0 else np.full(m, zo); A = ring(0, Rw); A[:, 2] = np.maximum(zz-.02, inner+.02)*sg; V = np.concatenate([A, ring(inner, Rw*.985), [[xw, yw, inner*sg]]]); C = np.array([xw, yw, 0])
                    for _ in range(12):   # keep the wheel house under the bonnet and wing skins
                        o = s.body.val(V) > -.014; o[:m] &= s.body.val(V[:m]*[1, 1, 0]+[0, 0, sg*(inner+.05)]) > -.014
                        if not o.any(): break
                        q = V[o]-C; q[:, :2] *= .97; V[o] = q+C
                    i = np.arange(m-1); F = np.concatenate([np.stack([i, i+1, i+m], 1), np.stack([i+1, i+m+1, i+m], 1), np.stack([i+m, i+m+1, np.full(m-1, 2*m)], 1)]); 
                    c = np.array([xw, yw, (inner+zo)/2*sg]); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); bad = (fn*(c-V[F].mean(1))).sum(1) < 0; F[bad] = F[bad][:, ::-1]; keep = len(s.parts); lod = s.lod; s.mesh('dark', V, F, False, 2, 60)
        for i, n in enumerate(k.names):
            if s.mats.get(n) and (k.L == i).any(): q = k.take(n); out.append((s.mats[n], q.V, q.N, q.F))
        return out
    def _zat(s, p):
        z = np.arange(1.12, .4, -.004); v = s.body.val(np.stack([np.full(len(z), p[0]), np.full(len(z), p[1]), z], 1)); i = np.argmax(v < 0); return z[i] if v[i] < 0 else .5
    def build(s):
        P = s._finish_skin()+s.parts; M = {}
        for m, V, N, F in P:
            if not len(F): continue
            u, i = np.unique(F, return_inverse=True); e = M.setdefault(m, [[], [], [], 0]); e[0].append(V[u]); e[1].append(N[u]); e[2].append(i.reshape(-1, 3)+e[3]); e[3] += len(u)
        s.out = {m: [np.concatenate(e[0]), np.concatenate(e[1]), np.concatenate(e[2])] for m, e in M.items()}
        for m, e in s.out.items():   # weld identical vertices
            k = np.round(np.concatenate([e[0]*20000, e[1]*60], 1)).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); f = inv.ravel()[e[2]]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; s.out[m] = [e[0][i], e[1][i], f]
        if getattr(s, 'budget', None): s._thin(s.budget[s.lod])
        s._ao(); return s
    def _thin(s, budget):
        """c.budget = (None, 29000, 8800): merges triangles with the least visible change until each level fits (None = leave alone)"""
        import meshoptimizer as mo
        for err in (.001, .002, .003, .0045, .0065, .009, .013, .018):
            n = sum(len(e[2]) for e in s.out.values())
            if not budget or n <= budget: return
            for m, e in s.out.items():
                i = np.ascontiguousarray(e[2]).astype(np.uint32).ravel(); o = np.zeros_like(i); k = mo.simplify(o, i, np.ascontiguousarray(e[0]).astype(np.float32), target_index_count=max(12, int(len(e[2])*budget/n*.985))*3, target_error=err, options=mo.SIMPLIFY_ERROR_ABSOLUTE); e[2] = o[:k].reshape(-1, 3).astype(int)
        print('  over budget:', sum(len(e[2]) for e in s.out.values()))
    def _ao(s, rays=(72, 24, 12)):
        from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
        clear = ('glass', 'privacy', 'lens', 'lensR', 'lensA'); T = [e[0][e[2]] for m, e in s.out.items() if m not in clear]; h = s.h
        for xw, r, w in ((h['xf'], h['rf'], h['wf']), (h['xr'], h['rr'], h['wr'])):   # wheels as occluders
            for sg in (1, -1): a = np.linspace(0, 2*np.pi, 25); z = [sg*h['tz']-w/2, sg*h['tz']+w/2]; A, B = [np.stack([xw+r*.97*np.cos(a), r+r*.97*np.sin(a), np.full(25, q)], 1) for q in z]; T += [np.stack([A[:-1], A[1:], B[:-1]], 1), np.stack([B[:-1], A[1:], B[1:]], 1), np.stack([A[:-1], A[1:], np.repeat([[xw, r, z[0]]], 24, 0)], 1), np.stack([B[:-1], B[1:], np.repeat([[xw, r, z[1]]], 24, 0)], 1)]
        T.append(np.array([[[-9, 0, -9], [9, 0, -9], [9, 0, 9]], [[-9, 0, -9], [9, 0, 9], [-9, 0, 9]]], float)); sc = rs.EmbreeScene(); TriangleMesh(sc, np.concatenate(T).astype(np.float32)); n = rays[s.lod]; g = (np.arange(n)+.5)/n; ph = np.arange(n)*2.399963; ct = np.sqrt(1-g); st = np.sqrt(g); D = np.stack([np.cos(ph)*st, np.sin(ph)*st, ct], 1)
        for m, e in s.out.items():
            V, N = e[0], e[1]; u = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]])); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(N, u); o = np.zeros(len(V))
            for d in D: r = d[0]*u+d[1]*w+d[2]*N; t = sc.run((V+N*.0018).astype(np.float32), r.astype(np.float32), query='DISTANCE'); o += np.clip(1-t/.9, 0, 1)**1.6*(t < 1e6)
            a = np.clip(1-o/n*1.12, .02, 1); e.append(a)
def flat(c, k): return c
def pack(V, N, F, A):
    """one mesh as compressible bytes: triangles ordered so neighbours sit together, vertices numbered by first use, then every stream stored as differences in byte planes (js/car.js decode() reads this)"""
    import meshoptimizer as mo
    idx = np.asarray(F, np.uint32).ravel(); o = np.zeros_like(idx); mo.optimize_vertex_cache(o, idx, len(idx), len(V)); u, first = np.unique(o, return_index=True); order = u[np.argsort(first)]; new = np.zeros(len(V), np.int64); new[order] = np.arange(len(order)); i = new[o]; V, N, A = V[order], N[order], np.asarray(A)[order]; n = len(order)
    zz = lambda d: ((d << 1) ^ (d >> 31)).astype(np.uint32); planes = lambda a, k: b''.join(((a >> (8*j)) & 255).astype(np.uint8).tobytes() for j in range(k))
    q = np.round(V/3*16383).astype(np.int32); out = b''.join(planes(zz(np.diff(q[:, c], prepend=0)), 2) for c in range(3))
    m = N/np.maximum(np.abs(N).sum(1), 1e-9)[:, None]; s = np.where(m[:, :2] >= 0, 1, -1); e = np.where(m[:, 2:] < 0, (1-np.abs(m[:, [1, 0]]))*s, m[:, :2]); e = np.round(e*127).astype(np.int32); out += b''.join(planes((np.diff(e[:, c], prepend=0) & 255).astype(np.uint32), 1) for c in (0, 1))
    out += planes((np.diff(np.round(A*127).astype(np.int32), prepend=0) & 255).astype(np.uint32), 1)
    top = np.maximum.accumulate(np.concatenate([[-1], i]))[:-1]+1; return out+planes((top-i).astype(np.uint32), 3), n, len(i)//3
def write(id, meta, lods):
    """lods: per level a list of (material, V, N, F, ao)"""
    H, D = [], []
    for L in lods:
        h, b = [], b''
        for m, V, N, F, A in L: d, v, t = pack(V, N, F, A); h.append([m, v, t]); b += d
        H.append(h); D.append(base64.b64encode(gzip.compress(b, 9, mtime=0)).decode())
    p = f'{OUT}/car_{id}.json'; json.dump(dict(meta=meta, fmt=2, lods=H, data=D), open(p, 'w'), separators=(',', ':')); print(id, os.path.getsize(p)//1024, 'KB', flush=True)
def bake(id, make, meta=None):
    """make(car) builds one level of detail; called for lod 0, 1, 2"""
    lods = []; t0 = time.time(); h = hard(id)
    for l in (0, 1, 2):
        c = Car(id, l); make(c); c.build(); P = [(m, *e) for m, e in sorted(c.out.items())]; T = {e[0]: len(e[3]) for e in P}
        lods.append(P); print(id, 'lod', l, 'triangles', sum(T.values()), T if l == 0 or os.environ.get('V') else '', f'{time.time()-t0:.1f}s', flush=True)
    M = {k: h[k] for k in ('xf', 'xr', 'tz', 'rf', 'rr', 'L', 'belt', 'H')}; M.update(dict(well=max(h['rf'], h['rr'])+.055, bot=.14, mirror=[h['cowl'][0]-.25, h['belt']+.08, .93], head=[h['L'][0]-.3, .65, .65], tail=[h['L'][1], .8, .65])); M.update(meta or {}); write(id, M, lods)
