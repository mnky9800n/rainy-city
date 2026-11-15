#!/usr/bin/env python3
"""Paint each greybox render into a finished still with the image model.

    WORK=/some/dir python3 tools/library-scene/paint.py [view ...]

Reads WORK/grey/<view>.png and views.json from render.py and writes
WORK/paint/<view>.png. Each prompt tells the model to keep the camera and
every object where the render has them, says where the view is (CONTEXT),
lists what's visible and roughly where (from the hotspot boxes), and adds
any per-view correction (EXTRA). Existing paintings are kept; delete one to
redo it. Check the result against the hotspots before using it: the model
sometimes reframes a view, worst where the camera is close to a wall.
"""
import json, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
# WORK holds grey/ (from render.py) and receives paint/.
S = os.environ["WORK"]
KEY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "openaikey")
grey, out = S + "/grey", S + "/paint"
os.makedirs(out, exist_ok=True)
meta = json.load(open(grey + "/views.json"))
STYLE = ("Repaint image 1 as a finished pre-rendered still from a 1993 Macintosh CD-ROM adventure game rendered in StrataVision 3D: "
         "raytraced, scanned photographic textures with visible tiling, hard raytraced shadows, glossy Phong highlights, light fog, "
         "a quiet and deserted mood, rainy night outside.")
KEEP = ("Image 1 is a rough 3D layout render of one camera view in the game. Keep the camera, the perspective, the horizon line, and the "
        "position, size and outline of every wall, ceiling, floor, opening, window, door and object in image 1 exactly as they are. "
        "Do not add, remove or move any object, door, window, opening or wall, and plain walls stay plain walls: no new windows, shelves or doorways. You may add surface detail only: book spines, wood grain, "
        "tile texture, rain streaks on glass, wet reflections, glowing light fixtures, small clutter on desks and tables. "
        "Materials: warm honey and dark oak wood, beige metal shelving, a checkered orange, brown and tan tile floor, white fluorescent ceiling panels, black window mullions, vertical timber slats, wet grey paving outside.")
CONTEXT = {
  "plaza": "This view is OUTDOORS: you are standing in a wide wet paved city plaza at night in the rain. There is no ceiling, no room, no indoor furniture, no bookshelves.",
  "porch": "This view is OUTDOORS under a flat canopy at the top of the library's front steps at night in the rain. No bookshelves or indoor furniture outside.",
  "porch_n": "You are outside under the canopy looking in through the library's glass front doors.",
  "secret": "This is a small hidden room behind a bookcase: dark wood panelling, lit by one brass lamp, no large windows.",
  "office": "This is the librarian's small private office. The camera stands close to the wall: keep exactly this tight framing, with the wall and objects filling the frame at the same size as in image 1. Do not step back, zoom out or widen the view.",
  "hall": "This is the ground-floor stair hall of the library.",
  "lobby": "This is the library lobby.",
  "stacks": "These are the library stacks: a windowless room of tall shelving.",
  "news": "This is the periodicals room of the library.",
  "reading": "This is the upstairs reading room, glazed on three sides, with a skylight.",
}
def placed(k):
    # Say roughly where each visible thing is, from its screen box.
    out = []
    import re
    for id_, v in sorted(meta[k]["hot"].items(), key=lambda kv: kv[1]["r"][0]):
        desc = v.get("desc")
        if not desc: continue
        cx = (v["r"][0] + v["r"][2]) / 2
        where = "on the left" if cx < 33 else "on the right" if cx > 67 else "in the middle"
        out.append(f"{desc} {where}")
    seen, uniq = set(), []
    for o in out:
        if o not in seen: seen.add(o); uniq.append(o)
    return "; ".join(uniq) or "plain walls"
EXTRA = {
  "office_w": "Keep the steel safe with its round black dial and the record player exactly where image 1 has them. The wall straight ahead is solid and lined by a wooden bookshelf, with no window in it. Set into the bookshelf, at chest height, is a small grey steel safe with a round black combination dial, clearly visible. On the shelf beside it sits an open 1970s record player.",
  "secret_e": "The bright opening on the right is the open doorway out of the hidden room into the lit library stacks. It is not a window. This room has no windows on this side.",
  "secret_w": "Keep exactly this tight framing; do not zoom out. A small old writing desk against dark wood panelling. On it, a brass candlestick with a cold burned-down candle and a small framed black and white photograph. High on the wall, only a very small window. No lamp on the desk.",
  "porch_e": "On the left, a tall wall of vertical timber slats with a brass after-hours book return slot set into it at waist height, with a small light above. On the right, the open air: the wet plaza at night under rain. There is no corridor and no ceiling on the right.",
  "hall_s": "This wall has two restroom doors, a payphone, a stainless drinking fountain and a wooden office door. No bookshelves on this wall.",
}
def job(k):
    dst = f"{out}/{k}.png"
    if os.path.exists(dst): return k + " cached"
    spot = k.split("_")[0]
    descs = placed(k)
    prompt = f"{KEEP} {CONTEXT.get(k, CONTEXT.get(spot, ''))} {STYLE} Visible in this view: {descs}. {EXTRA.get(k, '')} No people anywhere. No text or lettering except where described above."
    cmd = ["curl", "-s", "-X", "POST", "https://api.openai.com/v1/images/edits",
           "-H", "Authorization: Bearer " + open(KEY).read().strip(),
           "-F", "model=gpt-image-1.5", "-F", "quality=high", "-F", "size=1536x1024", "-F", "input_fidelity=high",
           "-F", f"image[]=@{grey}/{k}.png", "-F", "prompt=" + prompt]
    for attempt in range(3):
        res = subprocess.run(cmd, capture_output=True, text=True)
        try:
            d = json.loads(res.stdout)
            import base64
            open(dst, "wb").write(base64.b64decode(d["data"][0]["b64_json"]))
            return k + " ok"
        except Exception:
            err = res.stdout[:300]
    return k + " FAIL " + err
keys = sys.argv[1:] or list(meta)
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(job, keys): print(r, flush=True)
