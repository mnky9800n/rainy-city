#!/usr/bin/env python3
"""Fix single things in finished paintings with a targeted edit.

    WORK=/some/dir python3 tools/library-scene/touchup.py [view ...]

Repainting a whole view to remove one stray window tends to move something
else, but an edit of the finished painting that names the one change keeps
the rest. Each entry reads WORK/<source> and writes WORK/paint/<view>.png.
Keep the source out of paint/ (paint_pre/ here) so a rerun starts from the
same picture. Entries run in order, so one can start from an earlier one.
"""
import base64, json, os, subprocess, sys

S = os.environ["WORK"]
KEY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "openaikey")
SAME = " Change nothing else: keep the camera, framing, lighting and every other object exactly as they are."
TOUCH = [
    ("stacks_n", "paint_pre/stacks_n.png",
     "Remove the two reading tables with their chairs, lamps, cups and books from the foreground; show the wood plank floor, the carpet and the low bookshelves behind where they stood. "
     "Make the bookcase at the far end of the aisle, under the high shelves, clearly an antique dark oak bookcase with a carved crown, older and darker than every other shelf in the room."),
    ("stacks_n_open", "paint/stacks_n.png",
     "The antique dark oak bookcase at the far end of the aisle has swung open on hidden hinges like a door, angled out toward the camera, and through the gap is a small dim room panelled in dark wood, lit warm by a brass lamp."),
    ("reading_w", "paint_pre/reading_w.png",
     "Turn the glowing sphere on the wooden stand into an old world globe with painted continents and oceans; it is not a lamp and does not glow. "
     "Replace the desk, chair and lamp on the left with a low glass-topped wooden map case."),
    ("reading_w", "paint/reading_w.png",
     "Replace the wooden desk with the open book, mug and green lamp on the left with a low wooden map case: a wide flat cabinet of shallow drawers with a glass top showing old maps."),
    ("news_n", "paint_pre/news_n.png", "Replace the tall window on the left, behind the ladder, with more tall bookshelves full of books."),
    ("news_e", "paint_pre/news_e.png", "Replace the window on the left with a solid cream wall lined with tall bookshelves full of books."),
    ("news_s", "paint_pre/news_s.png", "Replace the window on the right with a solid wall of tall bookshelves full of books."),
    ("secret_s", "paint_pre/secret_s.png", "Replace the rain-streaked window on the left with plain dark wood panelling."),
    ("lobby_e", "paint_pre/lobby_e.png", "Replace the dark window on the right, above the computer desk, with plain cream wall."),
    # The radio tower, red and white like the city sprite. TOWER is filled in below.
    ("plaza_s", "paint_pre/plaza_s.png", "TOWER"),
    ("porch_s", "paint_pre/porch_s.png", "TOWER"),
    ("office_s", "paint_pre/office_s.png", "TOWER Only the view through the window changes."),
    ("reading_s", "paint_pre/reading_s.png", "TOWER Only the view through the glass changes."),
    ("stacks_e", "paint_pre/stacks_e.png", "Replace the window in the far wall, at the end of the hall, with more tall bookshelves full of books."),
]

TOWER = ("Replace the distant radio tower on the skyline, in the middle of the view, with a tall lattice broadcast tower shaped like Tokyo Tower, "
         "painted red-orange and white and lit up red against the rainy night: four legs splayed wide at the base, a big white observation deck about "
         "a third of the way up, a smaller white deck higher up, then a thin red and white spire with a red light on top. Keep it far away, at the same "
         "height and in the same place as the old tower.")
TOUCH = [(v, src, p.replace("TOWER", TOWER)) for v, src, p in TOUCH]

def edit(src, dst, prompt):
    cmd = ["curl", "-s", "-X", "POST", "https://api.openai.com/v1/images/edits",
           "-H", "Authorization: Bearer " + open(KEY).read().strip(),
           "-F", "model=gpt-image-1.5", "-F", "quality=high", "-F", "size=1536x1024", "-F", "input_fidelity=high",
           "-F", f"image[]=@{src}", "-F", "prompt=" + prompt + SAME]
    for _ in range(3):
        out = subprocess.run(cmd, capture_output=True, text=True).stdout
        try:
            open(dst, "wb").write(base64.b64decode(json.loads(out)["data"][0]["b64_json"]))
            return "ok"
        except Exception:
            err = out[:300]
    return "FAIL " + err


want = sys.argv[1:]
for view, src, prompt in TOUCH:
    if want and view not in want:
        continue
    print(view, edit(f"{S}/{src}", f"{S}/paint/{view}.png", prompt), flush=True)
