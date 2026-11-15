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
         "a warm, welcoming and cosy public library after hours: pools of warm lamplight, books everywhere, nobody around, rainy night outside.")
KEEP = ("Image 1 is a rough 3D layout render of one camera view in the game. Keep the camera, the perspective, the horizon line, and the "
        "position, size and outline of every wall, ceiling, floor, opening, window, door and object in image 1 exactly as they are. "
        "Keep exactly this framing and zoom: do not step back, zoom out or widen the view, and anything touching the edge of image 1 still touches the same edge. Do not add, remove or move any object, door, window, opening or wall, and plain walls stay plain walls: no new windows, shelves or doorways. You may add surface detail only: book spines, wood grain, "
        "tile texture, rain streaks on glass, wet reflections, glowing light fixtures, small clutter on desks and tables. "
        "Materials: honey oak shelving packed with colourful book spines, warm wooden slatted ceilings, white glass globe pendant lamps, green banker's lamps, "
        "a blue-grey flecked carpet in the lobby, stair hall and reading room, honey wood plank floor in the great hall, cream plaster walls, black window mullions, vertical timber slats outside, wet grey paving outside.")
CONTEXT = {
  "plaza": "This view is OUTDOORS: you are standing in a wide wet paved city plaza at night in the rain. There is no ceiling, no room, no indoor furniture, no bookshelves.",
  "porch": "This view is OUTDOORS under a flat canopy at the top of the library's front steps at night in the rain. No bookshelves or indoor furniture outside.",
  "porch_n": "You are outside under the canopy looking in through the library's glass front doors.",
  "secret": "This is a small hidden room behind a bookcase: dark wood panelling, lit by one brass lamp, no large windows.",
  "office": "This is the librarian's small private office. The camera stands close to the wall: keep exactly this tight framing, with the wall and objects filling the frame at the same size as in image 1. Do not step back, zoom out or widen the view.",
  "hall": "This is the ground-floor stair hall of a public library, open to the lobby.",
  # Close views get a bare context: describing the whole room makes the
  # painter zoom out to show it.
  "stacks_n": "This is inside a public library.",
  "bookcase": "This is inside a public library.",
  "bookcase_open": "This is inside a public library.",
  "lisa": "This is inside a public library.",
  "hall_s": "This is inside a public library, on the ground floor.",
  "reading_w": "This is upstairs in a public library, by a glass wall.",
  "news_n": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "news_e": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "news_s": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "secret_s": "This is inside a small hidden room panelled in dark wood.",
  "lobby": "This is the welcoming lobby of a public library: the circulation desk, bookshelves, and wide openings into the stair hall and the great hall.",
  "stacks": "This is the great hall of a public library: one tall, spacious room open to a long skylight in the roof, its walls shelved with books nearly five metres high, low freestanding book stacks, reading tables with green lamps. The great hall has no windows in its walls at all; its only window is the skylight in the roof.",
  "news": "This is the periodicals end of the great hall of a public library: a tall, spacious room with walls of books up high, a long skylight in the roof, newspapers and magazines on racks. The great hall has no windows in its walls at all; its only window is the skylight in the roof.",
  "reading": "This is the upstairs reading room of a public library in a glass-walled wing: glass on the north, west and south sides, and on the east side a balcony railing looking down into the tall great hall.",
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
  "secret_s": "You look out through the doorway where the bookcase stood. Around the doorway, plain dark wood panelling. Through the doorway, a lit hall of tall bookshelves.",
  "porch_e": "On the left, a tall wall of vertical timber slats with a brass after-hours book return slot set into it at waist height, with a small light above. On the right, the open air: the wet plaza at night under rain. There is no corridor and no ceiling on the right.",
  "hall_s": "Exactly as image 1: a plain cream wall with no windows, no staircase and no shelves. On the left a plain wooden restroom door. In the middle a silver wall-mounted payphone and below it, a little to the right, a stainless steel drinking fountain. On the right a wooden office door with a frosted glass panel.",
  "stacks_n": "You stand in an aisle between two low freestanding bookcases that run along the left and right edges of the frame, close to the camera, exactly as in image 1. At the end of the aisle, centred, a dark antique oak bookcase set into the tall wall of honey oak shelves. No windows, no tables in this view.",
  "stacks_n_open": "You stand in an aisle between two low freestanding bookcases that run along the left and right edges of the frame, close to the camera, exactly as in image 1. At the end of the aisle the dark oak bookcase has swung open like a door, showing a dim doorway into a small panelled room lit by a lamp. No windows, no tables in this view.",
  "stacks_s": "You stand in an aisle between two low freestanding bookcases that run along the left and right edges of the frame, close to the camera, exactly as in image 1. At the end of the aisle, a grey metal book cart in front of a tall wall of bookshelves. No windows, no tables in this view.",
  "bookcase": "A close-up, as in image 1: a tall dark antique oak bookcase full of old leather-bound books fills the middle of the frame from top to bottom. At the left and right edges, honey oak wall shelves full of colourful books continue up out of frame. Nothing else.",
  "bookcase_open": "A close-up, as in image 1: the dark oak bookcase has swung open on hinges like a door, and through the gap is a small dim room panelled in dark wood, with an old lectern lit by a warm brass lamp. No windows in that room.",
  "lisa": "A close-up across the circulation desk, as in image 1: the dark polished wooden top and front of the desk fill the bottom of the frame, and behind it a long wall of honey oak bookshelves full of books, with rain-streaked night glass above the shelves. Nobody in the picture.",
  "reading_n": "As in image 1: across the bottom of the frame, the top of the wooden railing around the stairwell. Beyond it, only the tall glass wall with rain running down it and the night city outside. On the right, a long window seat with a red cushion along the glass. No desks, chairs, lamps or shelves in this view.",
  "reading_w": "As in image 1: on the left a low glass-topped wooden map case, with nothing standing on it. In the middle an old world globe with painted continents on a wooden stand: it is a globe, not a lamp, and it does not glow. On the right the end of the wooden stairwell railing. Behind, the glass wall and the night city. No shelves or lamps in this view.",
  "news_n": "The walls are solid and covered in bookshelves; on the right, more tall bookshelves and the corner of the room.",
  "news_e": "The walls are solid and covered in bookshelves up high.",
  "news_s": "The walls are solid and covered in bookshelves.",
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
