#!/usr/bin/env python3
"""Paint each greybox render into a finished still with the image model.

    WORK=/some/dir N=2 python3 tools/library-scene/paint.py [view ...]

Reads WORK/grey/<view>.png and views.json from render.py and writes N
candidates per view to WORK/cand/<view>_<i>.png. Pick one per view into
WORK/paint/<view>.png (pick.py) after checking it against the greybox: the
model sometimes reframes a view or adds a window that isn't there.

The prompt is layered:
  KEEP     hold the camera and every object where the render has them
  STYLE    how every still looks: 1994 CD-ROM, specific and lived-in
  CONTEXT  where this view is
  placed   what's visible and roughly where (from the hotspot boxes)
  ART      what makes this view this library: the details to paint
  EXTRA    corrections for views the model tends to get wrong
Existing candidates are kept; delete them to redo a view.

The close-ups (lisa, bookcase, bookcase_open) are crops made in composite.py,
and stacks_n_open is an edit of stacks_n in touchup.py, so they're not
painted here.
"""
import base64, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

S = os.environ["WORK"]
N = int(os.environ.get("N", "2"))
KEY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "openaikey")
grey, out = S + "/grey", S + "/cand"
os.makedirs(out, exist_ok=True)
meta = json.load(open(grey + "/views.json"))
DERIVED = {"lisa", "bookcase", "bookcase_open", "stacks_n_open"}

KEEP = ("Image 1 is a rough 3D layout render of one camera view in the game. Keep the camera, the perspective, the horizon line, and the "
        "position, size and outline of every wall, ceiling, floor, opening, window, door and object in image 1 exactly as they are. "
        "Keep exactly this framing and zoom: do not step back, zoom out or widen the view, and anything touching the edge of image 1 still touches the same edge. "
        "Do not add, remove or move any furniture, door, window, opening or wall, and plain walls stay plain walls: no new windows, shelves or doorways. "
        "Words written on signs and posters in image 1 stay, spelled exactly the same.")
STYLE = ("Paint it as a finished pre-rendered still from a 1994 Macintosh CD-ROM adventure game, rendered in StrataVision 3D and retouched by hand: "
         "ray-traced hard-edged shadows, glossy Phong highlights on varnished wood and brass, scanned photographic textures that visibly tile, "
         "slightly too-clean CG geometry, no lens blur. Night, heavy rain. The light is warm tungsten amber from the lamps against cold blue-teal night "
         "through any glass, with the shadows of rain streaks rippling across nearby walls and floor. "
         "This is one real, lived-in public library in a rainy city in 1994, open late, with nobody in sight. Make it specific, never generic. "
         "Avoid: symmetrical stock-photo staging, glossy modern interior-design polish, people.")
# Only for views inside: said about an outdoor view, it puts bookshelves in the plaza.
INSIDE = ("Books are irregular, different heights, thicknesses and colours, some leaning, some lying flat, gaps on every shelf, white call-number labels "
         "on the spines, faded cloth bindings mixed with paperbacks. Everything is used: a worn path in the carpet, scuffed skirting, chipped paint on corners, "
         "a water stain, dust on the high shelves, a pencil or a bookmark or a coffee ring left behind. No uniform rainbow rows of books.")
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
  "hall_s": "This is inside a public library, on the ground floor.",
  "reading_w": "This is upstairs in a public library, by a glass wall.",
  "news_n": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "news_e": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "news_s": "This is inside a tall public library hall whose walls are covered in bookshelves.",
  "secret_s": "This is inside a small hidden room panelled in dark wood.",
  "lobby": "This is the lobby of a public library: the circulation desk, bookshelves, and wide openings into the stair hall and the great hall.",
  "stacks": "This is the great hall of a public library: one tall room open to a long skylight in the roof, its walls shelved with books nearly five metres high, low freestanding book stacks, reading tables with green lamps. The great hall has no windows in its walls at all; its only window is the skylight in the roof.",
  "news": "This is the periodicals end of the great hall of a public library. The great hall has no windows in its walls at all; its only window is the skylight in the roof.",
  "reading": "This is the upstairs reading room of a public library in a glass-walled wing: glass on the north, west and south sides, and on the east side a balcony railing looking down into the tall great hall.",
}
ART = {
  "plaza_n": "The library across the wet plaza: the two-storey glass wing glowing amber, its shelves and lamps visible inside; the tall block of vertical timber slats on the right. Over the entrance, a flat dark canopy with RAINY CITY PUBLIC LIBRARY in small brass letters along its edge. The fountain is running and rain dimples its pool; the paving holds long streaked reflections of every lit window.",
  "plaza_e": "Globe lamp posts along the edge of the plaza with rain slanting through their light; an early-1990s sedan parked at the kerb under a lamp, its windows fogged; low city blocks with a few lit windows; benches beaded with water.",
  "plaza_s": "The street back into the city: wet paving shining, low blocks with scattered lit windows, and far off between them the red and white broadcast tower lit up red with a red light blinking on top.",
  "plaza_w": "A glass bus shelter with a printed route 7 timetable and a bench inside; clipped round trees in stone planters; a wooden bench running with water; the lamp light smeared on the wet ground.",
  "porch_n": "The glass double doors with black frames and a small hanging OPEN sign; through the glass, the warm lobby: the card catalog, the circulation desk under its hanging CIRCULATION sign, shelves of books. Rain blows onto the glass and runs down it; wet footprints on the porch floor.",
  "porch_e": "The wall of vertical timber slats, dark with wet at the bottom; a brass after-hours book return slot with a hinged flap at waist height, a small lamp above it and a hand-lettered card that says RETURNS. Water pours off the canopy edge in a curtain.",
  "porch_s": "Looking out from under the canopy: two downlights in its underside, rain falling off its front edge in a ragged curtain, the steps down to the plaza, the fountain, benches, and far off the red and white broadcast tower lit red.",
  "porch_w": "The glass front of the library lit up like a fish tank, shelves and lamps inside, rain streaming down the outside of the glass; the wet paving reflecting it all.",
  "lobby_n": "The wooden circulation desk under the hanging CIRCULATION sign. On the desk: a beige early-1990s computer, a green banker's lamp, a rubber date stamp and ink pad, a wire tray of returned books, a mug; a small QUIET PLEASE plaque on its front. Behind it, honey oak shelves of books, rain on the dark glass above them. In front, a round table of staff picks, each with a little hand-written card.",
  "lobby_e": "Through the wide opening, the great hall: shelves climbing nearly five metres, a rolling ladder, globe lamps on long rods. On the right, the staff terminal: a beige computer with a faint green-text glow on its screen, a sticky note on the monitor, a mug of pens.",
  "lobby_s": "The front doors from inside, rain on the black glass. A steel umbrella stand full of dripping umbrellas, a wet black rubber mat with footprints. On the left, a cork notice board crowded with flyers and index cards held by coloured pins; on the right, the framed floor directory.",
  "lobby_w": "The long run of honey oak card catalog cabinets, dozens of small drawers with brass label holders and pulls, a few drawers pulled out. Above it, two posters: THE STAR CINEMA MIDNIGHT DOUBLE BILL in gold on dark red, and RAINY CITY RADIO 99.7FM in orange on midnight blue. Beyond, the stair hall and the open stairs against rainy glass.",
  "hall_n": "The open timber staircase with open risers climbing along the tall glass wall; rain sheeting down the glass, street lights outside blurred into streaks; the stair shadows thrown long across the carpet.",
  "hall_e": "Back into the lobby: the U-shaped wooden circulation desk under its hanging sign, the staff picks table with books face out, potted plants, the shelves beyond.",
  "hall_s": "A cream wall: on the left a plain wooden restroom door with a small sign; in the middle a framed old black and white photograph of the library, a silver payphone with a phone book on a chain, and a stainless drinking fountain; on the right a wooden STAFF door with a frosted glass panel; a red fire extinguisher. The carpet is worn into a path in front of the payphone.",
  "hall_w": "A low wooden display table against the rainy glass, new hardbacks standing face out in bright jackets, a hand-lettered NEW THIS WEEK card; outside, the dark city in the rain.",
  "office_n": "The door back to the stair hall, frosted glass panel with STAFF on it; a bentwood coat rack with a cardigan and a big black umbrella dripping into a puddle.",
  "office_e": "A big cork board covered in newspaper clippings, photographs, index cards and pins joined by red string; a grey filing cabinet with a handwritten 1994 label; the warm light of a desk lamp.",
  "office_s": "Lisa's desk under the rain-streaked window: a beige early-1990s Macintosh, a small radio, a black manual typewriter with a sheet in it, a mug of cold tea with the tag hanging out, a blotter and a pen; outside, the plaza and the red tower far off.",
  "office_w": "A wooden bookshelf of old books, with a small grey steel safe and its round black combination dial set in at chest height, and a 1970s record player with the lid open on the shelf beside it.",
  "stacks_n": "The aisle between the low stacks to the end wall: an antique dark oak bookcase with a carved crown, older and darker than every other shelf, set into the tall wall of honey oak shelves; a rolling ladder on a brass rail. Call-number signs on the shelf ends. Dust in the lamp light.",
  "stacks_e": "Down the great hall: the call-number sign 550-559 EARTH SCIENCES on the shelf end at left, 700 ARTS at right; reading tables with green banker's lamps; a grey cat curled up asleep on the nearer table; a yellow mop bucket and a CAUTION WET FLOOR sign under the skylight where it drips; the hanging PERIODICALS sign; the long skylight above with rain on it.",
  "stacks_s": "The aisle between the low stacks to a grey metal book cart piled crooked with returns, in front of the tall wall of shelves; call-number signs on the shelf ends.",
  "stacks_w": "Back toward the lobby through the wide opening: the circulation desk and its lamp, the catalog, the stairs beyond. High above the opening, the reading room's wooden balcony railing with lamplight behind it.",
  "news_n": "The microfiche station against the shelves: a bulky beige 1980s microfiche reader with a big dark hooded screen, a short steel cabinet of flat fiche drawers, a box of fiche cards; a rolling ladder; a reading table in front with a newspaper spread open under a green lamp.",
  "news_e": "A wooden rack of newspapers hanging on long wooden poles, the Rainy City Gazette at the front; a slanted wooden display of colourful magazines; a table with a green lamp and an open magazine; a round wall clock high on the wall.",
  "news_s": "A big beige early-1990s photocopier with its lid up, a grey returns cart of magazines, a wire spinner rack of paperbacks, a leafy potted plant, tall shelves above.",
  "news_w": "Back up the great hall: reading tables with green lamps, the cat asleep on one, the yellow bucket under the drip, the low stacks, and high on the far wall the reading room's balcony with lamplight behind it.",
  "reading_n": "The wooden railing around the top of the stairs; the tall glass wall with rain running down it and the city lights beyond; a long window seat with a red cushion and a forgotten paperback on it.",
  "reading_e": "Long reading tables with green banker's lamps and wooden chairs; an open handwritten ledger on the nearest table; a purple cardigan over a chair back; a pile of books left out. Beyond, the balcony railing over the great hall and its high shelves.",
  "reading_s": "The glass wall over the plaza: the fountain below, the red tower far off in the rain. Freestanding shelves, leather armchairs by the glass, potted plants.",
  "reading_w": "A low glass-topped wooden map case with old maps under the glass; an old world globe with painted continents on a wooden stand, not lit; the end of the stair railing; the city in the rain through the glass.",
  "secret_n": "A small hidden room in dark wood panelling: an old wooden lectern with a small glass case on it holding a thick worn leather logbook with a brass five-dial lock; a brass lamp with a warm shade; a tiny skylight with rain on it.",
  "secret_e": "Floor-to-ceiling shelves of identical old cloth-bound ledgers, each with a handwritten paper label on the spine, dates in faded ink; the lamp light falling off into dark.",
  "secret_s": "The doorway where the bookcase stood, open onto the lit great hall of tall shelves.",
  "secret_w": "A small old writing desk against dark panelling: a brass candlestick with a cold burned-down candle and drips of wax, a small framed black and white photograph; a very small window high on the wall.",
}
EXTRA = {
  "office_w": "Keep the steel safe with its round black dial and the record player exactly where image 1 has them. The wall straight ahead is solid and lined by a wooden bookshelf, with no window in it.",
  "secret_e": "The bright opening on the right is the open doorway out of the hidden room into the lit library. It is not a window. This room has no windows on this side.",
  "secret_w": "Keep exactly this tight framing; do not zoom out. High on the wall, only a very small window. No lamp on the desk.",
  "secret_s": "Around the doorway, plain dark wood panelling with no window.",
  "porch_e": "On the right is the open air: the wet plaza at night. There is no corridor and no ceiling on the right.",
  "hall_s": "No windows, no staircase and no shelves on this wall.",
  "stacks_n": "You stand in an aisle between two low bookcases that run along the left and right edges of the frame, close to the camera, exactly as in image 1. No windows, no tables in this view.",
  "stacks_s": "You stand in an aisle between two low bookcases that run along the left and right edges of the frame, close to the camera, exactly as in image 1. No windows, no tables in this view.",
  "reading_n": "No desks, chairs, lamps or shelves in this view.",
  "reading_w": "The globe is a globe, not a lamp, and it does not glow. No desk and no shelves in this view.",
  "news_n": "The walls are solid and covered in bookshelves; no windows or doors.",
  "news_e": "The walls are solid and covered in bookshelves up high; no windows.",
  "news_s": "The walls are solid and covered in bookshelves; no windows or doors.",
  "lobby_e": "No window on the right: the wall above the computer desk is plain cream.",
  "stacks_e": "No window in the far wall at the end of the hall: it is covered in bookshelves.",
}


def placed(k):
    # Say roughly where each visible thing is, from its screen box.
    seen, out = set(), []
    for _, v in sorted(meta[k]["hot"].items(), key=lambda kv: kv[1]["r"][0]):
        desc = v.get("desc")
        if not desc:
            continue
        cx = (v["r"][0] + v["r"][2]) / 2
        where = "on the left" if cx < 33 else "on the right" if cx > 67 else "in the middle"
        o = f"{desc} {where}"
        if o not in seen:
            seen.add(o); out.append(o)
    return "; ".join(out) or "plain walls"


def job(k):
    dsts = [f"{out}/{k}_{i}.png" for i in range(N)]
    if all(os.path.exists(d) for d in dsts):
        return k + " cached"
    spot = k.split("_")[0]
    inside = "" if spot in ("plaza", "porch") else INSIDE
    prompt = (f"{KEEP} {CONTEXT.get(k, CONTEXT.get(spot, ''))} {STYLE} {inside} Visible in this view: {placed(k)}. "
              f"{ART.get(k, '')} {EXTRA.get(k, '')} No people anywhere. No text or lettering except where described above.")
    cmd = ["curl", "-s", "-X", "POST", "https://api.openai.com/v1/images/edits",
           "-H", "Authorization: Bearer " + open(KEY).read().strip(),
           "-F", "model=gpt-image-1.5", "-F", "quality=high", "-F", "size=1536x1024", "-F", "input_fidelity=high", "-F", f"n={N}",
           "-F", f"image[]=@{grey}/{k}.png", "-F", "prompt=" + prompt]
    err = ""
    for _ in range(3):
        res = subprocess.run(cmd, capture_output=True, text=True)
        try:
            for d, img in zip(dsts, json.loads(res.stdout)["data"]):
                open(d, "wb").write(base64.b64decode(img["b64_json"]))
            return k + " ok"
        except Exception:
            err = res.stdout[:300]
    return k + " FAIL " + err


keys = sys.argv[1:] or [k for k in meta if k not in DERIVED]
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(job, keys):
        print(r, flush=True)
