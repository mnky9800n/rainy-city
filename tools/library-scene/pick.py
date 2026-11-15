#!/usr/bin/env python3
"""Choose one painted candidate per view.

    WORK=/some/dir python3 tools/library-scene/pick.py view=1 view=0 ...
    WORK=/some/dir python3 tools/library-scene/pick.py --sheet OUT.jpg [view ...]

Copies WORK/cand/<view>_<i>.png to WORK/paint/<view>.png. With --sheet it
instead writes a contact sheet, one row per view: the greybox, then each
candidate, so a candidate that moved a wall or added a window shows up next
to the render it should match.
"""
import glob, os, shutil, sys

S = os.environ["WORK"]
os.makedirs(f"{S}/paint", exist_ok=True)
if sys.argv[1:2] == ["--sheet"]:
    from PIL import Image, ImageDraw
    dst, views = sys.argv[2], sys.argv[3:] or sorted({os.path.basename(p).rsplit("_", 1)[0] for p in glob.glob(f"{S}/cand/*_*.png")})
    W, H = 450, 300
    rows = [[f"{S}/grey/{v}.png"] + sorted(glob.glob(f"{S}/cand/{v}_*.png")) for v in views]
    sheet = Image.new("RGB", (W * max(map(len, rows)), H * len(rows)))
    for r, files in enumerate(rows):
        for c, f in enumerate(files):
            im = Image.open(f).convert("RGB").resize((W, H))
            ImageDraw.Draw(im).text((6, 6), os.path.basename(f), fill=(255, 40, 40))
            sheet.paste(im, (c * W, r * H))
    sheet.save(dst, quality=85)
else:
    for arg in sys.argv[1:]:
        v, i = arg.split("=")
        shutil.copy(f"{S}/cand/{v}_{i}.png", f"{S}/paint/{v}.png")
        print(v, "<-", i)
