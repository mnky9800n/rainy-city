"""Bakes public/library-stories/img/atlas.webp, the photo half of the game's texture atlas.

    uv run --with pillow --with numpy python tools/library-stories/bake_atlas.py <dir of gen.py output>

Sources are the library walkthrough stills, Lisa's picture, and the images
gen.py makes with SDXL. The atlas is a 16 x 16 grid of 64 px cells; the cell
positions here must match the table T in public/library-stories/js/gfx.js. Cells
left black are painted by the game itself (glows, sigils, neon signs).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[2]
GEN = Path(sys.argv[1])
STILL = ROOT / "public/library-walkthrough/img"
CELL, N = 64, 16
atlas = Image.new("RGB", (CELL * N, CELL * N))
_cache = {}


def smear(im):
    """Replaces the cut-away background with the nearest body colour on the same row,
    so a photo projected onto a body never shows the wall it was taken against."""
    a = np.asarray(im)
    rgb, on = a[..., :3].copy(), a[..., 3] > 128
    w = a.shape[1]
    for y in range(a.shape[0]):
        xs = np.flatnonzero(on[y])
        if len(xs) == 0: continue
        near = xs[np.abs(np.arange(w)[:, None] - xs[None, :]).argmin(axis=1)]
        rgb[y] = rgb[y, near]
    empty = ~on.any(axis=1)
    if (~empty).any(): rgb[empty] = rgb[~empty].reshape(-1, 3).mean(axis=0).astype(np.uint8)
    return Image.fromarray(rgb)


def src(name):
    if name not in _cache:
        if name.startswith("cut:"):  # GEN/cut holds `rembg i` output for the figures
            _cache[name] = smear(Image.open(GEN / "cut" / f"{name[4:]}.png").convert("RGBA"))
            return _cache[name]
        p = {"lisa": ROOT / "public/characters/lisa.jpg"}.get(name)
        if p is None:
            p = STILL / f"{name[2:]}.png" if name.startswith("s:") else GEN / f"{name}.png"
        _cache[name] = Image.open(p).convert("RGB")
    return _cache[name]


def tileable(im):
    """Cross-fades the picture with itself shifted by half, so it repeats without a seam."""
    a = np.asarray(im, dtype=np.float32)
    h, w = a.shape[:2]
    b = np.roll(a, (h // 2, w // 2), axis=(0, 1))
    fx = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w / 4)
    fy = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h / 4)
    m = np.clip(np.minimum.outer(fy, fx), 0, 1)[..., None]
    return Image.fromarray((a * m + b * (1 - m)).astype(np.uint8))


def hue(im, shift, sat=1.0):
    h, s, v = im.convert("HSV").split()
    h = h.point(lambda x: (x + int(shift / 360 * 255)) % 256)
    s = s.point(lambda x: min(255, int(x * sat)))
    return Image.merge("HSV", (h, s, v)).convert("RGB")


def put(cell, name, box, tile=False, bright=1.0, auto=False, grey=False, hshift=0, sat=1.0, scale=1):
    """cell = (x, y, w, h) in cells; box in source pixels times `scale`."""
    cx, cy, cw, chh = (*cell, 1, 1)[:4]
    im = src(name).crop(tuple(int(v * scale) for v in box)).resize((cw * CELL, chh * CELL), Image.LANCZOS)
    if auto: im = ImageOps.autocontrast(im, cutoff=1)
    if grey: im = ImageOps.grayscale(im).convert("RGB")
    if hshift or sat != 1.0: im = hue(im, hshift, sat)
    if bright != 1.0: im = ImageEnhance.Brightness(im).enhance(bright)
    if tile: im = tileable(im)
    atlas.paste(im, (cx * CELL, cy * CELL))


# ---- row 0 and 1: single cells that repeat across tiles
put((1, 0), "stone", (100, 100, 600, 600), tile=True)
put((2, 0), "s:lisa", (60, 262, 180, 382), tile=True, bright=1.5)
put((3, 0), "s:secret_n", (128, 100, 228, 200), tile=True, bright=2.4)
put((4, 0), "s:lisa", (2, 8, 114, 120), bright=1.5)
put((5, 0), "s:lisa", (400, 124, 512, 236), bright=1.5)
put((6, 0), "evilbooks", (40, 180, 500, 640), bright=1.5)
put((7, 0), "s:hall_n", (40, 312, 200, 372), tile=True, bright=1.9)
put((8, 0), "plaster", (200, 200, 800, 800), tile=True, bright=0.85)
put((9, 0), "lisa", (240, 450, 330, 540), hshift=14)
put((10, 0), "lisa", (262, 146, 322, 214), bright=1.12)
put((11, 0), "lisa", (228, 190, 262, 290), bright=1.1)
put((12, 0), "lisa", (328, 330, 364, 420), hshift=250, sat=1.2)
put((13, 0), "lisa", (262, 236, 322, 340), bright=1.05)
put((14, 0), "blackcloth", (0, 0, 1024, 1024), grey=True, bright=2.6, tile=True)
put((15, 0), "demonskin", (100, 100, 700, 700), tile=True, bright=1.3)
put((1, 1), "roof", (100, 100, 800, 800), tile=True, bright=1.6)
put((2, 1), "flesh", (100, 100, 700, 700), tile=True, bright=1.2)
put((3, 1), "eye", (300, 60, 1000, 760))
put((6, 1), "oldpaper", (40, 0, 760, 720))
put((8, 1), "redcloth", (200, 200, 900, 900), bright=1.3)
put((9, 1), "metal", (60, 60, 960, 960))
put((10, 1), "gold", (0, 0, 700, 700), bright=1.3)
put((11, 1), "cut:acolyte", (168, 45, 232, 150), scale=2)
put((12, 1), "spellbook", (60, 90, 660, 960))
put((13, 1), "velvet", (200, 200, 800, 800), tile=True, bright=1.2)
put((14, 1), "brick", (0, 0, 520, 520), tile=True, bright=1.2)
put((15, 1), "concrete", (0, 0, 1024, 1024), tile=True)

# The can: brushed aluminium from the photo, with three claw marks drawn in.
put((0, 1), "can", (120, 180, 260, 320))
d = ImageDraw.Draw(atlas)
for k in range(3):
    x = 0 * CELL + 20 + k * 11
    d.line([(x, CELL + 14), (x - 2, CELL + 30), (x + 2, CELL + 50)], fill=(60, 200, 90), width=4)

# ---- big pieces
put((0, 2, 4, 4), "s:lisa", (0, 6, 228, 232), bright=1.5)
put((4, 2, 4, 4), "evilbooks", (0, 0, 1024, 1024), bright=1.5)
put((8, 2, 2, 3), "s:reading_n", (164, 62, 348, 290), bright=1.7)
put((12, 2, 4, 2), "skyline", (0, 60, 1344, 732), bright=1.3)
put((10, 4, 2, 2), "s:stacks_e", (300, 290, 420, 380), bright=1.4)
put((12, 4, 2, 2), "lisa", (400, 600, 572, 768))
put((14, 4, 2, 2), "s:lobby_n", (190, 4, 400, 60), bright=1.5)
put((8, 5), "s:lobby_n", (60, 55, 112, 107))
put((9, 5), "lisa", (508, 112, 566, 218))

# ---- people and demons, each a front view to be projected onto a low-poly body
put((0, 6, 2, 4), "cut:cultist", (122, 112, 272, 582), scale=2, bright=1.5)
put((2, 6, 2, 4), "cut:acolyte", (90, 20, 300, 645), scale=2, bright=0.9)
put((4, 6, 3, 4), "cut:brute", (65, 5, 320, 650), scale=2, bright=1.9)
put((7, 6, 2, 4), "cut:meph", (100, 20, 290, 660), scale=2, bright=1.3)
put((9, 6, 2, 2), "mephface", (190, 60, 850, 720), bright=1.2)
put((11, 6, 2, 2), "cut:imp", (120, 80, 860, 1000), bright=1.4)
put((13, 6, 2, 2), "wing", (0, 0, 1024, 1024), bright=1.4)
put((9, 8, 2, 2), "eye", (300, 60, 1000, 760))
put((11, 8, 2, 2), "lisa", (225, 440, 355, 600), hshift=14)
put((13, 8, 1, 2), "lisa", (226, 170, 264, 300), bright=1.1)
put((14, 8, 2, 2), "lisa", (388, 236, 470, 338))
put((0, 10, 2, 2), "stonealtar", (0, 0, 1024, 1024), bright=1.8)
put((2, 10, 2, 2), "brick", (0, 0, 1024, 1024), bright=1.2)
put((4, 10, 2, 2), "stone", (0, 0, 1024, 1024))
put((6, 10, 2, 2), "roof", (0, 0, 1024, 1024), bright=1.6)
put((8, 10), "lisa", (240, 646, 276, 694))
put((9, 10), "lisa", (246, 692, 290, 750))
put((10, 10), "lisa", (216, 322, 272, 392))
put((12, 10, 2, 2), "lisa", (458, 304, 562, 384))

out = ROOT / "public/library-stories/img/atlas.webp"
atlas.save(out, quality=90, method=6)
print(out, out.stat().st_size // 1024, "KB")
