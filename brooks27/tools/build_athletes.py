#!/usr/bin/env python3
"""Builds assets/athlete-mesh.json + athlete.json: skinned, kitted-up athletes + animation clips.

Inputs (all CC0):
  MH   checkout of makehumancommunity/makehuman (base mesh, targets, rig, weights)
  SYS  unzipped makehuman_system_assets + shirts01 packs (proxy body, shoes, hair, skins)
  UAL  Quaternius Universal Animation Library glb
Usage: build_athletes.py MH SYS UAL OUTDIR
"""
import sys, os, json, struct, glob, base64
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot

MH, SYS, UAL, OUT = sys.argv[1:5]
D = MH + '/makehuman/data/'

# ------------------------------------------------------------ loaders
def load_obj(path):
    v, vt, f, ft, g, fg = [], [], [], [], '', []
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            a = [x.split('/') for x in p[1:]]
            f.append([int(x[0]) - 1 for x in a]); fg.append(g)
            ft.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in a])
    return np.array(v), np.array(vt or [[0, 0]]), f, ft, fg

bv, bvt, bf, bft, bfg = load_obj(D + '3dobjs/base.obj')
NV = len(bv)

_t = {}
def target(name):
    if name not in _t:
        d = np.zeros((NV, 3))
        for l in open(D + 'targets/' + name + '.target'):
            if l[0] == '#' or not l.strip(): continue
            p = l.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
        _t[name] = d
    return _t[name]

skel = json.load(open(D + 'rigs/default.mhskel'))
W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']

# ------------------------------------------------------------ skeleton (UAL naming)
S = ['l', 'r']
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']
for s in S: BONES += [f'clavicle_{s}', f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}', f'middle_01_{s}', f'middle_02_{s}', f'thumb_02_{s}']
for s in S: BONES += [f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'ball_{s}']
BI = {b: i for i, b in enumerate(BONES)}
PAR = {'pelvis': None, 'spine_01': 'pelvis', 'spine_02': 'spine_01', 'spine_03': 'spine_02', 'neck_01': 'spine_03', 'Head': 'neck_01'}
for s in S:
    PAR.update({f'clavicle_{s}': 'spine_03', f'upperarm_{s}': f'clavicle_{s}', f'lowerarm_{s}': f'upperarm_{s}', f'hand_{s}': f'lowerarm_{s}',
                f'middle_01_{s}': f'hand_{s}', f'middle_02_{s}': f'middle_01_{s}', f'thumb_02_{s}': f'hand_{s}',
                f'thigh_{s}': 'pelvis', f'calf_{s}': f'thigh_{s}', f'foot_{s}': f'calf_{s}', f'ball_{s}': f'foot_{s}'})
def mapbone(b):
    side = ''
    if b.endswith('.L'): side = '_l'
    if b.endswith('.R'): side = '_r'
    n = b.split('.')[0]
    if n in ('root', 'pelvis'): return 'pelvis'
    if n in ('spine05', 'spine04'): return 'spine_01'
    if n in ('spine03', ): return 'spine_02'
    if n in ('spine02', 'spine01', 'breast'): return 'spine_03'
    if n in ('neck01', 'neck02'): return 'neck_01'
    if n in ('clavicle', 'shoulder01'): return 'clavicle' + side
    if n.startswith('upperarm'): return 'upperarm' + side
    if n.startswith('lowerarm'): return 'lowerarm' + side
    if n == 'wrist' or n.startswith('metacarpal'): return 'hand' + side
    if n.startswith('finger'):
        if n[6] == '1': return ('hand' if n.endswith('-1') else 'thumb_02') + side
        return ('middle_01' if n.endswith('-1') else 'middle_02') + side
    if n.startswith('upperleg'): return 'thigh' + side
    if n.startswith('lowerleg'): return 'calf' + side
    if n == 'foot': return 'foot' + side
    if n.startswith('toe'): return 'ball' + side
    return 'Head'
WB = np.zeros((NV, len(BONES)))
for b, lst in W.items():
    i = BI[mapbone(b)]
    for vi, w in lst: WB[vi, i] += w
WB /= np.maximum(WB.sum(1, keepdims=True), 1e-9)
HEADJ = {'pelvis': 'root____head', 'spine_01': 'spine05____head', 'spine_02': 'spine03____head', 'spine_03': 'spine02____head', 'neck_01': 'neck01____head', 'Head': 'head____head'}
for s, S_ in (('l', 'L'), ('r', 'R')):
    HEADJ.update({f'clavicle_{s}': f'clavicle.{S_}____head', f'upperarm_{s}': f'upperarm01.{S_}____head', f'lowerarm_{s}': f'lowerarm01.{S_}____head',
                  f'hand_{s}': f'wrist.{S_}____head', f'middle_01_{s}': f'finger3-1.{S_}____head', f'middle_02_{s}': f'finger3-2.{S_}____head',
                  f'thumb_02_{s}': f'finger1-2.{S_}____head', f'thigh_{s}': f'upperleg01.{S_}____head', f'calf_{s}': f'lowerleg01.{S_}____head',
                  f'foot_{s}': f'foot.{S_}____head', f'ball_{s}': f'toe2-1.{S_}____head'})
def joint(v, n): return v[skel['joints'][n]].mean(0)

# ------------------------------------------------------------ UAL glb
raw = open(UAL, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]
G = json.loads(raw[20:20 + n]); BIN = raw[20 + n + 8:]
def acc(i):
    a = G['accessors'][i]; bvw = G['bufferViews'][a['bufferView']]
    nc = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16, 'VEC2': 2}[a['type']]
    off = bvw.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(BIN, np.float32, a['count'] * nc, off).reshape(a['count'], nc)
nodes = G['nodes']; nidx = {nd['name']: i for i, nd in enumerate(nodes)}
sk = G['skins'][0]; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
bind = {nodes[j]['name']: np.linalg.inv(ibm[k]) for k, j in enumerate(sk['joints'])}
UR = {b: bind[b][:3, :3] / np.linalg.norm(bind[b][:3, :3], axis=0) for b in BONES}
UP = {b: bind[b][:3, 3] for b in BONES}
print('UAL hand_l', UP['hand_l'], 'ball_l', UP['ball_l'], 'pelvis', UP['pelvis'])

# ------------------------------------------------------------ morph recipes
def macro(race, muscle, weight, height, ideal):
    """race: dict; muscle 0..1 (0.5 avg), weight, height same; ideal 0..1"""
    v = bv.copy()
    for r, w in race.items(): v += w * target(f'macrodetails/{r}-male-young')
    def split(x, lo, mid, hi):
        return {mid: 1 - (x - .5) * 2, hi: (x - .5) * 2} if x >= .5 else {lo: 1 - x * 2, mid: x * 2}
    m = split(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'); w = split(weight, 'minweight', 'averageweight', 'maxweight')
    for mk, mv in m.items():
        for wk, wv in w.items():
            c = mv * wv
            if c < 1e-4: continue
            v += c * target(f'macrodetails/universal-male-young-{mk}-{wk}')
            hk = 'maxheight' if height > .5 else 'minheight'
            v += c * abs(height - .5) * 2 * target(f'macrodetails/height/male-young-{mk}-{wk}-{hk}')
            v += c * ideal * target(f'macrodetails/proportions/male-young-{mk}-{wk}-idealproportions')
    return v
C, A, N = 'caucasian', 'african', 'asian'
VARS = [
 dict(id='c1', race={C: 1}, m=.72, w=.45, h=.55, face={'head/head-oval': .5, 'nose/nose-scale-vert-incr': .3, 'chin/chin-prominent-incr': .4}),
 dict(id='c2', race={C: 1}, m=.80, w=.50, h=.60, face={'head/head-square': .6, 'chin/chin-width-incr': .5, 'nose/nose-hump-incr': .4, 'forehead/forehead-scale-vert-decr': .3}),
 dict(id='c3', race={C: 1}, m=.62, w=.38, h=.62, face={'head/head-triangular': .4, 'chin/chin-height-incr': .4, 'nose/nose-point-up': .4, 'nose/nose-scale-horiz-decr': .4}),
 dict(id='c4', race={C: .85, N: .15}, m=.70, w=.42, h=.52, face={'head/head-round': .5, 'nose/nose-curve-concave': .4, 'cheek/cheek-bones-incr': .4}),
 dict(id='m1', race={C: .55, A: .45}, m=.78, w=.45, h=.60, face={'head/head-oval': .4, 'mouth/mouth-lowerlip-volume-incr': .3}),
 dict(id='m2', race={C: .5, N: .5}, m=.70, w=.42, h=.52, face={'head/head-diamond': .4, 'nose/nose-scale-vert-decr': .2}),
 dict(id='a1', race={A: 1}, m=.80, w=.45, h=.60, face={'head/head-rectangular': .4, 'chin/chin-jaw-drop-incr': .3}),
 dict(id='a2', race={A: 1}, m=.70, w=.40, h=.66, face={'head/head-oval': .6, 'cheek/cheek-bones-incr': .5}),
 dict(id='n1', race={N: 1}, m=.72, w=.42, h=.50, face={'head/head-square': .3, 'chin/chin-prominent-incr': .3}),
 dict(id='n2', race={N: 1}, m=.66, w=.40, h=.55, face={'head/head-oval': .5, 'nose/nose-scale-depth-incr': .3}),
]
def make_variant(r):
    v = macro(r['race'], r['m'], r['w'], r['h'], .7)
    for t, a in r['face'].items():
        if t.startswith('cheek/'): v += a * (target('cheek/l-' + t[6:]) + target('cheek/r-' + t[6:]))
        else: v += a * target(t)
    return v
VV = [make_variant(r) for r in VARS]

# ------------------------------------------------------------ proxies
def load_proxy(objp, clo):
    pv, puv, pf, pft, _ = load_obj(objp)
    rows, sc, on = [], {}, False
    for l in open(clo, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p or p[0].startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): sc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'verts': on = True
        elif on and (p[0][0].isdigit() or p[0][0] == '-') and len(rows) < len(pv): rows.append([float(x) for x in p])
    ix = np.array([[int(r[0])] * 3 if len(r) < 9 else [int(x) for x in r[:3]] for r in rows])
    w = np.array([[1, 0, 0] if len(r) < 9 else r[3:6] for r in rows])
    d = np.array([[0, 0, 0] if len(r) < 9 else r[6:9] for r in rows])
    assert len(ix) == len(pv), (objp, len(ix), len(pv))
    def fit(v):
        s = np.array([abs(v[sc[a][0]][k] - v[sc[a][1]][k]) / sc[a][2] if a in sc else 1 for k, a in enumerate('xyz')])
        return (v[ix] * w[:, :, None]).sum(1) + d * s
    pw = (WB[ix] * w[:, :, None]).sum(1); pw = np.clip(pw, 0, None); pw /= pw.sum(1, keepdims=True)
    return dict(fit=fit, w=pw, uv=puv, f=pf, ft=pft, n=len(pv))
def one(p): g = glob.glob(SYS + '/' + p); assert g, p; return g[0]
def px(d): return load_proxy(one(d + '/*.obj'), (glob.glob(SYS + '/' + d + '/*.mhclo') + glob.glob(SYS + '/' + d + '/*.proxy'))[0])

# ------------------------------------------------------------ re-pose to the UAL T-pose
def basis(d, u):
    d = d / np.linalg.norm(d); u = u - d * (u @ d); u /= np.linalg.norm(u)
    return np.stack([d, u, np.cross(d, u)], 1)
def swing(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    c = np.cross(a, b); s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-8 else Rot.from_rotvec(c / s * np.arctan2(s, a @ b)).as_matrix()
CHILD = {'clavicle': 'upperarm', 'upperarm': 'lowerarm', 'lowerarm': 'hand', 'thigh': 'calf', 'calf': 'foot', 'foot': 'ball', 'middle_01': 'middle_02'}
def repose(v):
    v = v / 10.0
    J = {b: joint(v, HEADJ[b]) for b in BONES}
    R = {b: np.eye(3) for b in BONES}
    for s, S_ in (('l', 'L'), ('r', 'R')):
        for k in ('clavicle', 'upperarm', 'lowerarm', 'thigh', 'calf'):
            a, b = f'{k}_{s}', f'{CHILD[k]}_{s}'
            R[a] = swing(J[b] - J[a], UP[b] - UP[a])
        # hands: palm frame (wrist->middle knuckle, pinky->index)
        k = joint(v, f'finger2-1.{S_}____head') - joint(v, f'finger5-1.{S_}____head')
        ku = bind[f'index_01_{s}'][:3, 3] - bind[f'pinky_01_{s}'][:3, 3]
        R[f'hand_{s}'] = basis(UP[f'middle_01_{s}'] - UP[f'hand_{s}'], ku) @ basis(J[f'middle_01_{s}'] - J[f'hand_{s}'], k).T
        # forearm shares the twist with the hand
        full = R[f'hand_{s}'] @ R[f'lowerarm_{s}'].T
        ax = (UP[f'hand_{s}'] - UP[f'lowerarm_{s}']); ax /= np.linalg.norm(ax)
        q = Rot.from_matrix(full).as_quat(); tw = 2 * np.arctan2(q[:3] @ ax, q[3]); tw = (tw + np.pi) % (2 * np.pi) - np.pi
        R[f'lowerarm_{s}'] = Rot.from_rotvec(ax * tw * .5).as_matrix() @ R[f'lowerarm_{s}']
        R[f'upperarm_{s}'] = Rot.from_rotvec(ax * tw * .15).as_matrix() @ R[f'upperarm_{s}']
        for q_ in ('middle_01', 'middle_02', 'thumb_02'): R[f'{q_}_{s}'] = R[f'hand_{s}']
        tail = joint(v, f'finger3-3.{S_}____head')
        R[f'middle_01_{s}'] = swing(R[f'hand_{s}'] @ (J[f'middle_02_{s}'] - J[f'middle_01_{s}']), UP[f'middle_02_{s}'] - UP[f'middle_01_{s}']) @ R[f'hand_{s}']
        R[f'middle_02_{s}'] = swing(R[f'hand_{s}'] @ (tail - J[f'middle_02_{s}']), bind[f'middle_03_{s}'][:3, 3] - UP[f'middle_02_{s}']) @ R[f'hand_{s}']
        # yaw feet to match (stay flat)
        a = J[f'ball_{s}'] - J[f'foot_{s}']; b = UP[f'ball_{s}'] - UP[f'foot_{s}']
        yaw = np.arctan2(b[0], b[2]) - np.arctan2(a[0], a[2])
        R[f'foot_{s}'] = R[f'ball_{s}'] = Rot.from_euler('y', yaw).as_matrix()
    J2 = {}
    for b in BONES:
        p = PAR[b]; J2[b] = J[b] if p is None else J2[p] + R[p] @ (J[b] - J[p])
    Rm = np.stack([R[b] for b in BONES]); J0 = np.stack([J[b] for b in BONES]); J1 = np.stack([J2[b] for b in BONES])
    def pose(x, w):
        x = x / 10.0
        q = np.einsum('bij,vbj->vbi', Rm, x[:, None] - J0[None]) + J1[None]
        return (q * w[:, :, None]).sum(1)
    return pose, J1
poses = [repose(v) for v in VV]

# ------------------------------------------------------------ geometry helpers
def tris(faces, ft):
    o, t = [], []
    for a, b in zip(faces, ft):
        for i in range(1, len(a) - 1): o.append([a[0], a[i], a[i + 1]]); t.append([b[0], b[i], b[i + 1]])
    return np.array(o), np.array(t)
def vnormals(p, tri):
    fn = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    n = np.zeros_like(p)
    for k in range(3): np.add.at(n, tri[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def ray_hits(o, d, p, tri, maxd):
    hit = np.zeros(len(o), bool)
    a, e1, e2 = p[tri[:, 0]], p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]
    for i in range(len(o)):
        h = np.cross(d[i], e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-12; inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        s = o[i] - a; u = (s * h).sum(1) * inv; q = np.cross(s, e1); w = (q @ d[i]) * inv; t = (e2 * q).sum(1) * inv
        hit[i] = np.any(ok & (u >= 0) & (w >= 0) & (u + w <= 1) & (t > -.012) & (t < maxd))
    return hit

parts = {}
def add_part(name, P, w, tri, tuv, uv):
    """P: list of per-variant posed positions. Splits verts by uv, packs."""
    nor = [vnormals(p, tri) for p in P]
    key = {}; vi, ui, idx = [], [], []
    for a, b in zip(tri.reshape(-1), tuv.reshape(-1)):
        k = (int(a), int(b))
        if k not in key: key[k] = len(vi); vi.append(a); ui.append(b)
        idx.append(key[k])
    vi, ui = np.array(vi), np.array(ui)
    ww = w[vi]; o = np.argsort(-ww, 1)[:, :4]; wv = np.take_along_axis(ww, o, 1); wv /= wv.sum(1, keepdims=True)
    wq = np.round(wv * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    parts[name] = dict(idx=np.array(idx, np.uint16), uv=np.round(np.clip(uv[ui], 0, 1) * 65535).astype(np.uint16),
                       ji=o.astype(np.uint8), jw=wq.astype(np.uint8),
                       pos=[np.round(p[vi] * 16000).astype(np.int16) for p in P], nor=[np.round(q[vi] * 127).astype(np.int8) for q in nor])
    assert len(vi) < 65536
    print(f'{name:10s} verts {len(vi):6d} tris {len(tri):6d}')

# ---- jersey (crew neck), hem extended and draped outside the shorts
sh = px('clothes/toigo_basic_tucked_t-shirt'); sT, _ = tris(sh['f'], sh['ft'])
bodyg0 = np.unique([i for f, g in zip(bf, bfg) if g == 'body' for i in f])
shW = sh['w'].copy(); shP = []
for vi_, (v, (pose, J1)) in enumerate(zip(VV, poses)):
    p = pose(sh['fit'](v), sh['w']); nn = vnormals(p, sT); body = pose(v, WB)[bodyg0]
    chest = J1[BI['spine_03']][1] + .02; hem = J1[BI['thigh_l']][1] - .035; lo_ = p[np.abs(p[:, 0]) < .2][:, 1].min()
    y = p[:, 1].copy(); tor = np.clip((.27 - np.abs(p[:, 0])) / .06, 0, 1) * (y < chest)
    p = p + nn * (.004 + .008 * np.clip((np.abs(p[:, 0]) - .20) / .14, 0, 1))[:, None]
    yn = np.where(y < chest, chest - (chest - y) * (chest - hem) / (chest - lo_), y); p[:, 1] = y + (yn - y) * tor
    tb = body[np.abs(body[:, 0]) < .27]
    for i in np.where(tor > .02)[0]:
        sl = tb[np.abs(tb[:, 1] - p[i, 1]) < .022][:, [0, 2]]
        if len(sl) < 6: continue
        c = np.array([0, (sl[:, 1].max() + sl[:, 1].min()) / 2]); q = p[i, [0, 2]] - c; r = np.linalg.norm(q); d_ = q / r
        k = np.clip((chest - p[i, 1]) / (chest - hem), 0, 1); sup = ((sl - c) @ d_).max()
        want = sup + .014 + .036 * k; r2 = max(r, want) if k > .15 else r + (max(r, want) - r) * k / .15
        p[i, [0, 2]] = c + d_ * (r + (r2 - r) * tor[i])
    shP.append(p)
    if vi_ == 0:   # skirt of the jersey hangs from the hips, softly follows the thighs
        kd0 = cKDTree(body); _, ii0 = kd0.query(p, k=6); near = WB[bodyg0][ii0].mean(1); k = (tor * np.clip((chest - p[:, 1]) / .2, 0, 1))[:, None]
        shW = shW * (1 - k) + near * k
        for s_ in S:
            t_ = shW[:, BI[f'thigh_{s_}']].copy(); shW[:, BI[f'thigh_{s_}']] = t_ * .45; shW[:, BI['pelvis']] += t_ * .55
        shW /= shW.sum(1, keepdims=True)
sh['w'] = shW
p0 = shP[0]; armw = sum(sh['w'][:, BI[f'upperarm_{s}']] + sh['w'][:, BI[f'lowerarm_{s}']] for s in S)
fn = np.cross(p0[sT[:, 1]] - p0[sT[:, 0]], p0[sT[:, 2]] - p0[sT[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
suv, sidx = [], []
ymin, ymax = p0[:, 1].min(), p0[:, 1].max()
for t, nrm in zip(sT, fn):
    slv = np.abs(p0[t, 0]).mean() > .215
    row = []
    for a in t:
        x, y, z = p0[a]
        if slv:   # sleeves: bottom strip, u around the arm, v along it
            cy = poses[0][1][BI['upperarm_l']][1]; cz = poses[0][1][BI['upperarm_l']][2]
            side = 0 if x > 0 else .5
            u = side + .25 + np.clip((z - cz) / .28, -.5, .5) * .48 * (1 if nrm[1] >= 0 else -1) * .5 + (0 if nrm[1] >= 0 else 0)
            suv.append([np.clip(u, side + .005, side + .495), 1 - (.76 + .23 * np.clip((abs(x) - .2) / .22, 0, 1))])
        else:
            front = nrm[2] >= 0
            u = .25 + x / .56 * .5 if front else .75 - x / .56 * .5
            suv.append([np.clip(u, .003 if front else .503, .497 if front else .997), 1 - .74 * np.clip((ymax - y) / (ymax - ymin), 0, 1)])
        row.append(len(suv) - 1)
    sidx.append(row)
suv = np.array(suv); uq, inv = np.unique(np.round(suv, 5), axis=0, return_inverse=True)
add_part('jersey', shP, sh['w'], sT, inv.reshape(-1)[np.array(sidx)], uq)

# ---- shorts: lofted from the body's cross-sections
bodyg = [i for i, g in enumerate(bfg) if g == 'body']
bT, bTU = tris([bf[i] for i in bodyg], [bft[i] for i in bodyg])
bodyverts = np.unique(bT)
def shorts(body, J1):
    NR = 32; out = []
    hipY = J1[BI['thigh_l']][1]; crotch = hipY - .085; waist = hipY + .13
    tors = body[(np.abs(body[:, 0]) < .30)]
    ang = np.arange(NR) / NR * 2 * np.pi   # 0 = front centre, increasing toward +x (left)
    dirs = np.stack([np.sin(ang), np.cos(ang)], 1)
    rows = []
    KT = 5
    for k in range(KT):
        y = waist + (crotch + .02 - waist) * k / (KT - 1)
        sl = tors[np.abs(tors[:, 1] - y) < .02][:, [0, 2]]
        c = np.array([0, (sl[:, 1].max() + sl[:, 1].min()) / 2])
        r = np.array([((sl - c) @ d).max() for d in dirs])            # convex support
        rel = np.array([(1 / max(1e-3, max((dirs[j] @ dirs[i]) / r[j] for j in range(NR)))) for i in range(NR)])
        ease = .006 + .016 * k / (KT - 1)
        pts = c + dirs * (rel + ease)[:, None]
        rows.append(np.stack([pts[:, 0], np.full(NR, y), pts[:, 1]], 1))
    verts = [np.concatenate(rows)]
    legs = []
    KL = 6
    for sgn, s in ((1, 'l'), (-1, 'r')):
        hip, knee = J1[BI[f'thigh_{s}']], J1[BI[f'calf_{s}']]
        half = [i % NR for i in (range(0, NR // 2 + 1) if sgn > 0 else range(NR, NR // 2 - 1, -1))]
        base = rows[-1][half]                                          # front centre -> side -> back centre
        a, b = base[-1], base[0]
        seam = np.array([a + (b - a) * t + np.array([0, -.022 * np.sin(t * np.pi), 0]) for t in (.25, .5, .75)])
        ring0 = np.concatenate([base, seam]); m = len(ring0)
        lb = body[(body[:, 0] * sgn > .0)]
        pr = ring0
        for k in range(1, KL + 1):
            t = k / KL; y = crotch - .005 + (knee[1] + .125 - crotch) * t
            ax = hip + (knee - hip) * np.clip((hip[1] - y) / (hip[1] - knee[1]), 0, 1)
            sl = lb[np.abs(lb[:, 1] - y) < .02][:, [0, 2]]; c = np.array([ax[0], ax[2]]) if len(sl) < 4 else (sl.max(0) + sl.min(0)) / 2
            dv = ring0[:, [0, 2]] - np.array([c[0], ring0[:, 2].mean()])
            th = np.arctan2(dv[:, 0], dv[:, 1])
            # evenly unwrap towards a circle further down
            q = np.stack([np.sin(th), np.cos(th)], 1)
            rad = np.array([((sl - c) @ d).max() if len(sl) else .08 for d in q])
            rr = rad + .018 + .026 * t
            pts = c + q * rr[:, None]
            blend = min(1, t * 1.8)
            tgt = np.stack([pts[:, 0], np.full(m, y), pts[:, 1]], 1)
            flat = ring0.copy(); flat[:, 1] = y
            pr = flat * (1 - blend) + tgt * blend
            pr[:, 0] = np.where(pr[:, 0] * sgn < .006, .006 * sgn, pr[:, 0])
            legs.append(pr)
        if sgn > 0: legs_l = legs; legs = []; seam_l = seam
        else: legs_r = legs; seam_r = seam
    P = np.concatenate([np.concatenate(rows), seam_l, np.concatenate(legs_l), np.concatenate(legs_r)])
    return P, (NR, KT, KL, m)
def shorts_topo(NR, KT, KL, m):
    f = []
    for k in range(KT - 1):
        for i in range(NR):
            j = (i + 1) % NR; f.append([k * NR + i, (k + 1) * NR + i, (k + 1) * NR + j, k * NR + j])
    s0 = KT * NR; top = (KT - 1) * NR
    for li, sgn in enumerate((1, -1)):
        half = [i % NR for i in (range(0, NR // 2 + 1) if sgn > 0 else range(NR, NR // 2 - 1, -1))]
        r0 = [top + i for i in half] + [s0, s0 + 1, s0 + 2]
        off = s0 + 3 + li * KL * m
        prev = r0
        for k in range(KL):
            cur = [off + k * m + i for i in range(m)]
            for i in range(m):
                j = (i + 1) % m
                q = [prev[i], cur[i], cur[j], prev[j]]
                f.append(q if sgn > 0 else q[::-1])
            prev = cur
    return f
soP = []; bodyW = WB
for v, (pose, J1) in zip(VV, poses):
    body = pose(v, WB)[bodyverts]
    P, topo = shorts(body, J1); soP.append(P)
soF = shorts_topo(*topo); soT, _ = tris(soF, soF)
body0 = poses[0][0](VV[0], WB)[bodyverts]; kd = cKDTree(body0)
dd, ii = kd.query(soP[0], k=8); wt = 1 / (dd + .01); wt /= wt.sum(1, keepdims=True)
soW = (WB[bodyverts][ii] * wt[:, :, None]).sum(1)
# drape: keep legs of the shorts mostly on the thigh, damp calf influence
for s in S:
    soW[:, BI[f'thigh_{s}']] += soW[:, BI[f'calf_{s}']]; soW[:, BI[f'calf_{s}']] = 0
x = soP[0][:, 0]; y = soP[0][:, 1]
for sgn, s, o in ((1, 'l', 'r'), (-1, 'r', 'l')):
    m = (x * sgn > .003) ; soW[m, BI[f'thigh_{s}']] += soW[m, BI[f'thigh_{o}']]; soW[m, BI[f'thigh_{o}']] = 0
soW /= soW.sum(1, keepdims=True)
p0 = soP[0]; uvs = np.stack([np.where(p0[:, 2] >= p0[:, 2].mean(), .25 + p0[:, 0] / .60 * .5, .75 - p0[:, 0] / .60 * .5), 1 - (p0[:, 1].max() - p0[:, 1]) / np.ptp(p0[:, 1])], 1)
fn = p0[soT].mean(1)[:, 2] >= p0[:, 2].mean()
zc = p0[:, 2].mean()
def souv(f): return np.stack([(.25 + p0[:, 0] / .60 * .5) if f else (.75 - p0[:, 0] / .60 * .5), 1 - (p0[:, 1].max() - p0[:, 1]) / np.ptp(p0[:, 1])], 1)
uvs = np.clip(np.concatenate([souv(True), souv(False)]), 0, 1); tu = soT + np.where(fn, 0, len(p0))[:, None]
c0 = p0[soT]; nrm = np.cross(c0[:, 1] - c0[:, 0], c0[:, 2] - c0[:, 0])
if (nrm[:, [0, 2]] * (c0.mean(1)[:, [0, 2]])).sum() < 0: soT = soT[:, ::-1]; tu = tu[:, ::-1]
add_part('shorts', soP, soW, soT, tu, uvs)

# ---- shoes + socks
so = px('clothes/shoes05'); tT, tU = tris(so['f'], so['ft'])
shoeP = [pose(so['fit'](v), so['w']) for v, (pose, _) in zip(VV, poses)]
add_part('shoes', shoeP, so['w'], tT, tU, so['uv'])

# ---- bodies (low + high), hiding everything the kit covers
clothV = np.concatenate([shP[0], soP[0], shoeP[0]]); clothT = np.concatenate([sT, soT + len(shP[0]), tT + len(shP[0]) + len(soP[0])])
def add_body(name, P, w, T, TU, uv):
    p = P[0]; used = np.unique(T); nn = vnormals(p, T)
    hidden = np.zeros(len(p), bool); hidden[used] = ray_hits(p[used] - nn[used] * .001, nn[used], clothV, clothT, .10)
    # erode one ring so cuffs never show gaps
    keepf = ~hidden[T].all(1); nb = np.zeros(len(p), bool); nb[np.unique(T[keepf])] = True
    keepf = nb[T].any(1) if name == 'bodyLo' else keepf
    T, TU = T[keepf], TU[keepf]
    # shrink anything under cloth so it cannot poke through
    P = [q - vnormals(q, T) * (hidden * .012)[:, None] for q in P]
    add_part(name, P, w, T, TU, uv)
lo = px('proxymeshes/male1591'); lT, lU = tris(lo['f'], lo['ft'])
add_body('bodyLo', [pose(lo['fit'](v), lo['w']) for v, (pose, _) in zip(VV, poses)], lo['w'], lT, lU, lo['uv'])
add_body('bodyHi', [pose(v, WB) for v, (pose, _) in zip(VV, poses)], WB, bT, bTU, bvt)
# ---- eyes, brows, hair, beard
for nm, d in [('eyes', 'eyes/low-poly'), ('brow', 'eyebrows/eyebrow001'), ('hShort1', 'hair/short01'), ('hShort2', 'hair/short02'), ('hShort3', 'hair/short03'), ('hShort4', 'hair/short04'), ('hAfro', 'hair/afro01'), ('hPony', 'hair/ponytail01'), ('hBob', 'hair/bob01')]:
    q = px(d); T, TU = tris(q['f'], q['ft'])
    w = q['w']
    if nm[0] == 'h':
        w = w * 0; w[:, BI['Head']] = 1
    add_part(nm, [pose(q['fit'](v), q['w']) for v, (pose, _) in zip(VV, poses)], w, T, TU, q['uv'])

# ------------------------------------------------------------ animation
CLIPS = {  # game name: (source, loop)
 'idle': ('Idle_Loop', 1), 'walk': ('Walk_Loop', 1), 'walkB': ('Walk_Bwd_Loop', 1), 'jog': ('Jog_Fwd_Loop', 1), 'jogB': ('Jog_Bwd_Loop', 1), 'jogL': ('Jog_Left_Loop', 1), 'jogR': ('Jog_Right_Loop', 1),
 'sprint': ('Sprint_Loop', 1), 'crouch': ('Crouch_Idle_Loop', 1), 'crL': ('Crouch_Left_Loop', 1), 'crR': ('Crouch_Right_Loop', 1), 'crF': ('Crouch_Fwd_Loop', 1), 'crB': ('Crouch_Bwd_Loop', 1),
 'jumpS': ('Jump_Start', 0), 'jumpL': ('Jump_Loop', 1), 'jumpE': ('Jump_Land', 0), 'roll': ('Roll', 0), 'pickup': ('PickUp_Kneeling', 0), 'dance': ('Dance_Loop', 1), 'yes': ('Yes', 0), 'no': ('Idle_No_Loop', 1),
 'fold': ('Idle_FoldArms_Loop', 1), 'talk': ('Idle_Talking_Loop', 1), 'surprise': ('Surprise', 0), 'knock': ('Hit_Knockback', 0), 'fall': ('Death01', 0), 'slam': ('Sword_Attack', 0), 'swim': ('Swim_Fwd_Loop', 1),
}
anims = {a['name']: a for a in G['animations']}
def local(nd): return np.array(nd.get('translation', [0, 0, 0]), float), np.array(nd.get('rotation', [0, 0, 0, 1]), float)
frames, clipmeta = [], {}
for g, (src, loop) in CLIPS.items():
    if src not in anims: print('missing', src); continue
    a = anims[src]; tr = {}
    dur = 0
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; t = acc(s['input'])[:, 0]; tr[(nodes[c['target']['node']]['name'], c['target']['path'])] = (t, acc(s['output'])); dur = max(dur, t[-1])
    F = max(2, int(round(dur * 30)) + 1); start = len(frames)
    for f in range(F):
        t = dur * f / (F - 1)
        def samp(name, path):
            nd = nodes[nidx[name]]; dflt = local(nd)[0 if path == 'translation' else 1]
            if (name, path) not in tr: return dflt
            tt, o = tr[(name, path)]; k = np.clip(np.searchsorted(tt, t), 1, len(tt) - 1) if len(tt) > 1 else 0
            if len(tt) == 1: return o[0]
            u = np.clip((t - tt[k - 1]) / (tt[k] - tt[k - 1]), 0, 1); x, y = o[k - 1], o[k]
            if path == 'rotation' and x @ y < 0: y = -y
            r = x + (y - x) * u; return r / np.linalg.norm(r) if path == 'rotation' else r
        rR = Rot.from_quat(samp('root', 'rotation')); rT = samp('root', 'translation')
        pT = rT + rR.apply(samp('pelvis', 'translation')); pQ = (rR * Rot.from_quat(samp('pelvis', 'rotation'))).as_quat()
        row = list(pT); row += list(pQ)
        for b in BONES[1:]: row += list(samp(b, 'rotation'))
        frames.append(row)
    clipmeta[g] = dict(s=start, n=F, d=round(float(dur), 4), loop=loop)
frames = np.array(frames); frames[:, 3:] = frames[:, 3:]
restHip = UP['pelvis'][1]
print('frames', frames.shape)

# ------------------------------------------------------------ pack
blob = bytearray(); meta = dict(bones=BONES, parents=[BONES.index(PAR[b]) if PAR[b] else -1 for b in BONES], clips=clipmeta, hip=float(restHip), parts={}, variants=[r['id'] for r in VARS], joints=[], bindRot=[[round(float(x), 6) for x in Rot.from_matrix(UR[b]).as_quat()] for b in BONES])
def put(arr):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(arr.tobytes()); return o
for nme, p in parts.items():
    meta['parts'][nme] = dict(n=len(p['uv']), i=len(p['idx']), idx=put(p['idx']), uv=put(p['uv']), ji=put(p['ji']), jw=put(p['jw']), pos=[put(q) for q in p['pos']], nor=[put(q) for q in p['nor']])
floors = [min(P[:, 1].min() for P in (shoeP[k],)) for k in range(len(VV))]
for k, (pose, J1) in enumerate(poses): meta['joints'].append([[round(float(x), 5) for x in j] for j in J1])
meta['floor'] = [round(float(f), 5) for f in floors]
meta['ual'] = dict(pelvis=[float(x) for x in UP['pelvis']], thighY=float(UP['thigh_l'][1]))
meta['frames'] = dict(off=put(np.concatenate([np.round(frames[:, :3] * 8000), np.round(frames[:, 3:] * 32767)], 1).astype(np.int16)), n=len(frames), w=frames.shape[1])
json.dump([base64.b64encode(blob[i:i + 49152]).decode() for i in range(0, len(blob), 49152)], open(OUT + '/athlete-mesh.json', 'w'), indent=0); json.dump(meta, open(OUT + '/athlete.json', 'w'), separators=(',', ':'))
print('bin', len(blob) / 1e6, 'MB', 'heights', [round(float(P[:, 1].max() - f), 2) for P, f in zip([pose(v, WB)[bodyverts] for v, (pose, _) in zip(VV, poses)], floors)])
