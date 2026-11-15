#!/usr/bin/env python3
"""Composite Lisa's photograph into the lobby and her close-up, the way 1990s
CD-ROM games put filmed actors into rendered rooms, cut the close-ups from
their wider paintings, then dither every view into the game.

    WORK=/some/dir python3 tools/library-scene/composite.py public/library-walkthrough/img

Needs WORK/cut/lisa_cut.png: public/characters/lisa.jpg with the background
removed (rembg does it).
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
# Close-ups the painter wouldn't keep framed are cut from the wider painting
# instead, the way the old games reused frames: view -> (source view, box in
# percent of the source). The output is 576 px wide, so a crop a third of the
# source's width loses nothing. Lisa is pasted in after cropping, so she stays
# sharp in her close-up.
CROP = {
    'lisa': ('lobby_n', [34.8, 42.3, 58.8, 66.3]),
    'bookcase': ('stacks_n', [34.4, 35.2, 65.7, 66.4]),
    'bookcase_open': ('stacks_n_open', [34.4, 35.2, 65.7, 66.4]),
}
a = meta['lobby_n']['anchors']['lisa']
LISA = {'head': a['head'][1], 'feet': a['feet'][1], 'x': a['head'][0], 'desk': meta['lobby_n']['hot']['desk']['r'][1]}

def place(im, head, feet, x, desk):
    # Scale her from her anchors (percent of the frame) and cut her off at the
    # top edge of the desk she stands behind.
    im = im.convert('RGBA'); W, H = im.size
    head, feet, desk, cx = head / 100 * H, feet / 100 * H, desk / 100 * H, x / 100 * W
    s = (feet - head) / cut.height
    fig = cut.resize((round(cut.width * s), round(cut.height * s)), Image.LANCZOS)
    fig = fig.crop((0, 0, fig.width, max(0, round(desk - head))))
    im.alpha_composite(fig, (round(cx - fig.width / 2), round(head)))
    return im.convert('RGB')

def save(k, im):
    im.save(f'{S}/final/{k}.png')
    im.resize((576, 384), Image.LANCZOS).quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f'{O}/{k}.png', optimize=True)

os.makedirs(f'{S}/final', exist_ok=True)
for k in meta:
    if k in CROP: continue
    im = Image.open(f'{S}/paint/{k}.png')
    save(k, place(im, **LISA) if k == 'lobby_n' else im.convert('RGB'))
for k, (src, (x0, y0, x1, y1)) in CROP.items():
    im = Image.open(f'{S}/paint/{src}.png'); W, H = im.size
    im = im.crop((round(x0 * W / 100), round(y0 * H / 100), round(x1 * W / 100), round(y1 * H / 100))).resize((W, H), Image.LANCZOS)
    if k == 'lisa':
        X = lambda v: (v - x0) / (x1 - x0) * 100; Y = lambda v: (v - y0) / (y1 - y0) * 100
        im = place(im, Y(LISA['head']), Y(LISA['feet']), X(LISA['x']), Y(LISA['desk']))
    save(k, im.convert('RGB'))
