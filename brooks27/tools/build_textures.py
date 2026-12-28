#!/usr/bin/env python3
"""Skins, hair, shoes, eyes -> small webp textures. Usage: build_textures.py SYS ASSETS"""
import sys, json, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SYS, OUT = sys.argv[1:3]
meta = json.load(open(OUT + '/athlete.json')); blob = b''.join(map(__import__('base64').b64decode, json.load(open(OUT + '/athlete-mesh.json'))))
N = 1024
mask = Image.new('L', (N, N), 0); d = ImageDraw.Draw(mask)
for nm in ('bodyLo', 'bodyHi'):
    p = meta['parts'][nm]
    uv = np.frombuffer(blob, np.uint16, p['n'] * 2, p['uv']).reshape(-1, 2) / 65535; ix = np.frombuffer(blob, np.uint16, p['i'], p['idx']).reshape(-1, 3)
    for t in ix: d.polygon([(uv[a][0] * N, (1 - uv[a][1]) * N) for a in t], fill=255)
mask = mask.filter(ImageFilter.MaxFilter(9))
def img(p): return Image.open(glob.glob(SYS + '/' + p)[0])
skins = {'c1': 'young_caucasian_male', 'c2': 'young_caucasian_male2', 'c3': 'middleage_caucasian_male', 'a1': 'young_african_male', 'a2': 'middleage_african_male', 'n1': 'young_asian_male', 'n2': 'middleage_asian_male'}
for k, f in skins.items():
    im = img(f'skins/{f}/*.png').convert('RGB').resize((N, N), Image.LANCZOS)
    a = np.asarray(im).astype(float); m = np.asarray(mask) > 0
    fill = Image.new('RGB', (N, N), tuple(int(x) for x in np.median(a[m], 0)))
    Image.composite(im, fill, mask).save(f'{OUT}/skin_{k}.webp', quality=86, method=6)
for k, f in {'hShort1': 'short01', 'hShort2': 'short02', 'hShort3': 'short03', 'hShort4': 'short04', 'hAfro': 'afro01', 'hPony': 'ponytail01', 'hBob': 'bob01'}.items():
    im = img(f'hair/{f}/*diffuse.png').convert('RGBA').resize((512, 512), Image.LANCZOS); a = np.asarray(im).astype(float).copy()
    g = a[..., :3] @ [.3, .59, .11]; op = a[..., 3] > 128
    lo, hi = np.percentile(g[op], [2, 98]); g = np.clip((g - lo) / (hi - lo + 1e-6), 0, 1) * 200 + 55
    a[..., :3] = g[..., None]; Image.fromarray(a.astype(np.uint8)).save(f'{OUT}/{k}.webp', quality=84, method=6)
im = img('eyebrows/eyebrow001/*.png').convert('RGBA').resize((256, 256), Image.LANCZOS); im.save(f'{OUT}/brow.webp', quality=88)
for k in ('brown', 'blue', 'green'): img(f'eyes/materials/{k}_eye.png').convert('RGB').resize((256, 256), Image.LANCZOS).save(f'{OUT}/eye_{k}.webp', quality=88)
sh = img('clothes/shoes05/shoes05_diffuse.png').convert('RGB').resize((512, 512), Image.LANCZOS)
ImageDraw.Draw(sh).rectangle([136, 60, 172, 96], fill=(34, 38, 42)); ImageDraw.Draw(sh).ellipse([226, 254, 272, 286], fill=(205, 203, 200))
sh.convert('L').convert('RGB').save(f'{OUT}/shoes.webp', quality=86)
