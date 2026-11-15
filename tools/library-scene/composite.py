#!/usr/bin/env python3
"""Composite Lisa's photograph into the lobby and her close-up, the way 1990s
CD-ROM games put filmed actors into rendered rooms, cut the close-ups from
their wider paintings, then dither every view into the game. She appears in
every view that can see her desk, masked by whatever stands in front of her.

    WORK=/some/dir python3 tools/library-scene/composite.py public/library-walkthrough/img

Needs WORK/cut/lisa_cut.png: public/characters/lisa.jpg with the background
removed (rembg does it).
"""
from PIL import Image, ImageChops, ImageEnhance, ImageFilter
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
def place(im, a, mask):
    # Scale her from her anchors (percent of the frame) and show only the part
    # the model says this camera can see (render.py's <view>_lisa.png): the
    # desk, a bookcase or a door frame in front of her hides the rest.
    im = im.convert('RGBA'); W, H = im.size
    head, feet, cx = a['head'][1] / 100 * H, a['feet'][1] / 100 * H, a['head'][0] / 100 * W
    s = (feet - head) / cut.height
    fig = cut.resize((max(1, round(cut.width * s)), max(1, round(cut.height * s))), Image.LANCZOS)
    x0, y0 = round(cx - fig.width / 2), round(head)
    m = mask.resize((W, H)).crop((x0, y0, x0 + fig.width, y0 + fig.height))
    fig.putalpha(ImageChops.multiply(fig.getchannel('A'), m))
    im.alpha_composite(fig, (x0, y0)) if x0 >= 0 and y0 >= 0 else im.paste(fig, (x0, y0), fig)
    return im.convert('RGB')

def mask_of(view):
    m = Image.open(f'{S}/grey/{view}_lisa.png').convert('L').point(lambda v: 255 if v > 128 else 0)
    return m if m.getbbox() else None

def save(k, im):
    im.save(f'{S}/final/{k}.png')
    im.resize((576, 384), Image.LANCZOS).quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f'{O}/{k}.png', optimize=True)

os.makedirs(f'{S}/final', exist_ok=True)
for k in meta:
    if k in CROP: continue
    im, m = Image.open(f'{S}/paint/{k}.png'), mask_of(k)
    save(k, place(im, meta[k]['anchors']['lisa'], m) if m else im.convert('RGB'))
for k, (src, box) in CROP.items():
    im = Image.open(f'{S}/paint/{src}.png'); W, H = im.size
    px = (round(box[0] * W / 100), round(box[1] * H / 100), round(box[2] * W / 100), round(box[3] * H / 100))
    im = im.crop(px).resize((W, H), Image.LANCZOS)
    if k == 'lisa':
        # Her close-up is cut from the lobby view, so carry her anchors and
        # mask through the same crop.
        X = lambda v: (v - box[0]) / (box[2] - box[0]) * 100; Y = lambda v: (v - box[1]) / (box[3] - box[1]) * 100
        a = meta[src]['anchors']['lisa']
        a = {'head': [X(a['head'][0]), Y(a['head'][1])], 'feet': [X(a['feet'][0]), Y(a['feet'][1])]}
        im = place(im, a, mask_of(src).resize((W, H)).crop(px).resize((W, H)))
    save(k, im.convert('RGB'))
