#!/usr/bin/env python3
"""Composite Lisa's photograph into the two desk views, the way 1990s CD-ROM
games put filmed actors into rendered rooms, then dither every view into the
game.

    WORK=/some/dir python3 tools/library-scene/composite.py public/library-walkthrough/img

Needs WORK/cut/lisa_cut.png: public/characters/lisa.jpg with the background
removed (rembg does it). She's scaled from her anchors in views.json and cut
off at the top edge of the desk she stands behind.
"""
from PIL import Image, ImageEnhance, ImageFilter
import json, os, sys
S = os.environ['WORK']   # holds grey/, paint/, cut/lisa_cut.png; writes final/
O = sys.argv[1]
meta = json.load(open(f'{S}/grey/views.json'))
cut = Image.open(f'{S}/cut/lisa_cut.png').convert('RGBA')
cut = cut.crop(cut.getbbox())
rgb = ImageEnhance.Brightness(cut.convert('RGB')).enhance(0.8)
r, g, b = rgb.split(); b = b.point(lambda v: int(v * 0.9)); rgb = Image.merge('RGB', (r, g, b)).filter(ImageFilter.GaussianBlur(0.6))
cut = Image.merge('RGBA', (*rgb.split(), cut.getchannel('A')))
# Where the painter reframed a view, map greybox percentages onto the painting:
# x' = x0 + x * scale, and y measured from the desk's far edge.
FIX = {'lisa': {'desk': 60.4, 'scale': 0.77, 'x0': 12}}
def place(view):
    im = Image.open(f'{S}/paint/{view}.png').convert('RGBA')
    W, H = im.size
    a = meta[view]['anchors']['lisa']; desk = meta[view]['hot']['desk']['r'][1]
    head, feet, x = a['head'][1], a['feet'][1], a['head'][0]
    if view in FIX:
        f = FIX[view]
        head, feet = f['desk'] - (desk - head) * f['scale'], f['desk'] - (desk - head) * f['scale'] + (feet - head) * f['scale']
        x, desk = f['x0'] + x * f['scale'], f['desk']
    head, feet, desk, cx = head / 100 * H, feet / 100 * H, desk / 100 * H, x / 100 * W
    s = (feet - head) / cut.height
    fig = cut.resize((round(cut.width * s), round(cut.height * s)), Image.LANCZOS)
    fig = fig.crop((0, 0, fig.width, max(0, round(desk - head))))
    im.alpha_composite(fig, (round(cx - fig.width / 2), round(head)))
    return im.convert('RGB')
os.makedirs(f'{S}/final', exist_ok=True)
for k in meta:
    im = place(k) if k in ('lobby_n', 'lisa') else Image.open(f'{S}/paint/{k}.png').convert('RGB')
    im.save(f'{S}/final/{k}.png')
    im.resize((576, 384), Image.LANCZOS).quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f'{O}/{k}.png', optimize=True)
a = Image.open(f'{S}/final/lisa.png').resize((768, 512)); b = Image.open(f'{S}/final/lobby_n.png').resize((768, 512))
s = Image.new('RGB', (1536, 512)); s.paste(b, (0, 0)); s.paste(a, (768, 0)); s.save(f'{S}/lisa_check.jpg', quality=85)
