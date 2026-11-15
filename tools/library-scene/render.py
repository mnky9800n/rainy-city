#!/usr/bin/env python3
"""Render every view of the library model to greybox PNGs plus hotspot JSON.

    npm run tools &                     # serves tools/ on :5050
    python3 tools/library-scene/render.py OUT_DIR [view ...]

Drives tools/library-scene/index.html through ./shoot (headless Chrome), a few
views per call, and writes OUT_DIR/<view>.png and OUT_DIR/views.json. The JSON
holds, per view, the screen box of every clickable thing (percent of the
frame), the descriptions of what's visible (for the paint prompt), and where
Lisa's feet and head are. OUT_DIR/<view>_lisa.png masks the part of her the
camera can see.
"""
import base64, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
URL = "http://127.0.0.1:5050/tools/library-scene/index.html"

SPOTS = ["plaza", "porch", "lobby", "hall", "office", "stacks", "secret", "news", "reading"]
ALL = [f"{s}_{f}" for s in SPOTS for f in "nesw"] + ["lisa", "bookcase", "bookcase_open", "stacks_n_open"]


def render(keys):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write("(async () => { while (!window.ready) await new Promise(r => setTimeout(r, 100)); "
                f"return window.renderViews({json.dumps(keys)}); }})()")
        script = f.name
    out = subprocess.run([os.path.join(REPO, "shoot"), URL, "-o", os.devnull, "-w", "1500", "-e", script, "-s", "800x600"],
                         capture_output=True, text=True, cwd=REPO, timeout=600)
    os.unlink(script)
    line = next((l for l in out.stdout.splitlines() if l.startswith("eval: ")), None)
    if not line:
        sys.exit("render failed:\n" + out.stdout + out.stderr)
    return json.loads(json.loads(line[6:]))


def main():
    out_dir = sys.argv[1]
    keys = sys.argv[2:] or ALL
    os.makedirs(out_dir, exist_ok=True)
    meta_path = os.path.join(out_dir, "views.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for i in range(0, len(keys), 4):
        batch = keys[i:i + 4]
        for k, v in render(batch).items():
            with open(os.path.join(out_dir, k + ".png"), "wb") as f:
                f.write(base64.b64decode(v.pop("png").split(",", 1)[1]))
            with open(os.path.join(out_dir, k + "_lisa.png"), "wb") as f:
                f.write(base64.b64decode(v.pop("lisa").split(",", 1)[1]))
            meta[k] = v
            print(k, len(v["hot"]), "hotspots")
    json.dump(meta, open(meta_path, "w"), indent=1)


if __name__ == "__main__":
    main()
