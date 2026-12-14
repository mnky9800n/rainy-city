# Rainy City

A Create React App single-page app that renders an isometric rainy city on 2D
canvas layers, with Mac OS 9 chrome over the top. Deployed to rainy-city.com
from `main` by `.github/workflows/deploy.yml`.

## Things that will bite you

- **Tailwind does not work here.** `tailwindcss` is present in `node_modules`
  (pulled in transitively), but there is no `tailwind.config.js`, so CRA never
  enables its PostCSS plugin. Any `@tailwind` directive ships verbatim as an
  invalid at-rule and every Tailwind utility class is dead. Style with `os9-`
  classes and inline `style={{}}` objects.
- **There is no router.** Screens are conditional renders off `App.jsx` state.
  A page that needs its own URL goes in `public/` as static HTML (see
  `public/publishing/`), which CRA copies to `build/` verbatim.
- **`public/` is not reachable from `src/`, and vice versa.** Static pages under
  `public/` can't use the webpack-bundled `src/index.css` or `src/fonts/` —
  that's why the fonts are mirrored into `public/fonts/`.
- **`"homepage": "."`**, so code in `src/` references assets relatively
  (`"./rain.mp3"`). `buildings.js` is the exception: it uses root-absolute
  `/textures/...`, which only works because the site is served at a domain root.
- **Never read, print, or commit `openaikey` or `.apikey`.** Both are
  gitignored. `.apikey` is a `name=value` line, not a bare key. `./tools-server`
  serves `tools/`, `src/` and `public/` and nothing else, specifically so it
  cannot hand them out; don't replace it with a server on the repo root.
- **`tools/` is deliberately outside `public/`.** CRA only copies `public/`, so
  dev tools there can never ship to rainy-city.com — and unlike `public/`, they
  can import from `src/` and share real code instead of copying it.

## Rainy City Library Stories (`public/library-stories/`)

A static third-person 3D action platformer at rainy-city.com/library-stories/,
linked from the library's popup. Plain ES modules, no build step; three.js is
vendored in `vendor/` because `public/` cannot import from `node_modules`. If
you bump `three` in `package.json`, copy the two `three.*.min.js` files again.

- It is 3D with PS1 rendering (384x216, snapped vertices, affine textures,
  per-vertex light) and Neyasnoe's look: photographs on low-poly bodies, dark
  rooms, neon. Both were asked for by name; don't drift back to a side view
  or to painted pixel art.
- `img/atlas.webp` holds every photo texture and is baked by
  `tools/library-stories/bake_atlas.py` from the walkthrough stills, Lisa's picture
  and SDXL images made by `tools/library-stories/gen.py` (run on lambda-scalar,
  output kept in `~/scratch/hexlibris/out` there; the figures are then cut out
  with `rembg i` into a `cut/` folder beside them). Cell positions in the bake
  script must match the table `T` in `js/gfx.js`.
- People and demons are front-view photos projected through tubes (`Geo.tube`).
- The game is a hub and wings, the way John asked for it: the Main Library
  (level 0) with sealed doors to the Burnt Wing (1, the book), the Drowned
  Wing (2, the charm) and the Overgrown Archive (3, the cloak), then the roof
  (4). Each wing is the library corrupted one way, and its theme in
  `THEMES` (tint, fog, lamp colour) carries the palette. He wants big rooms
  with many floor heights, furniture, hidden rooms and wide passages, like a
  Duke Nukem 3D map; narrow mazes "make the game feel small".
- Every place is a floor plan in `js/world.js`, one character to a square, and
  every square is `SC` (3) blocks across. A kind character says what room a
  square belongs to; floor heights come from the `levels` rectangles and
  `stairs` flights beside the plan; other characters are furniture (pillar,
  bookcase, crates, table) or things. x runs across the plan, z down it, y up.
  A heading `dir` points along (sin dir, cos dir) in x and z.
  After editing a plan run `node tools/library-stories/validate-maps.mjs`: it
  checks that everything is reachable, shows what each seal guards, and that
  nothing needed sits behind a hidden door. Lisa can climb three blocks with
  both jumps; a drop of five or more is one-way.
- The Drowned Wing holds the folded stacks: four corridors out of one room,
  each joined without a seam to the one opposite (`map.warps`), so the east
  stairs climb forever. Leaving in the order `map.seq.order` breaks the seal.
  Both ends of a join must be built identically or the seam shows.
- Every entity is a flat object of plain values. The three-second rewind
  depends on that: a snapshot is a shallow copy. Do not hang arrays, objects or
  meshes off an entity; models live in `G.views`.
- Test hooks: `?lvl=0..4` starts on a floor, `&all=1` grants the three items,
  `&god=1` stops damage. `window.hex` exposes the game state and `tick`, so a
  `./shoot -e` script can drive the simulation faster than real time:
  `tools/library-stories/bot-traverse.js` walks each wing to its item and back out, and the hub to every exit, and
  `bot-mechanics.js` checks combat, rewind, gates, switches and the boss.
  Run both on every floor after touching `game.js` or `world.js`.
- Serve it with `python3 -m http.server --directory public` or `npm start`.
  It reads `/rain.mp3`, `/thunder.mp3`, `/fonts/` and the walkthrough stills
  by root-absolute path.

- Lisa's head is her photo on a tube (John preferred it to a modelled face).
  Her rig in `js/lisa.js` has hips, a two-part spine, neck, wrists and ankles;
  standing still she cycles through the `FIDGET` list.
- Spell books (`tome` entities, `SPELLS` in `js/world.js`, plan characters
  `r`, `s`, `w`) give a few castings of one spell on the cast key; she holds
  one at a time. Hoarfrost sets `frz` on an enemy, and `tick` skips it while
  that runs.
- English and Russian. `js/i18n.js` holds the Russian table, keyed by the
  English line; `tr()` and `fmt()` translate where text reaches the screen,
  and fixed lines in `index.html` carry `data-t`. A new line of text needs a
  Russian entry there. Russian is set in Tiny5 (`fonts/`), since neither city
  font has Cyrillic. `?lang=ru` forces it.
- In a plan, a furniture character wins over a legend entry with the same
  letter, so a place must not reuse `P B b % +` for its own things.

## Adding a landmark building

A landmark is a named, one-of-a-kind building with a popup and a catalog entry.
**Adding one is never just dropping in a sprite** — a sprite with nothing else
wired up will silently fail to appear, or appear with no name. Every step below
is required.

### 1. Generate the sprite

```bash
./create-sprite "<what the building looks like>"
```

`create-sprite` bakes in the conventions: transparent background, PNG,
1024x1024, and the isometric style shared by the other landmarks. Pass only the
subject. Output lands in the repo root as `YYYYMMDD-HHMMSS-out.png`, which is
gitignored.

`./create` and `./edit` are the raw wrappers; use `./edit <file> "<change>"` to
iterate on a generation you nearly like.

The art has to satisfy the slicer (`loadAndSliceSpritesheet`, `buildings.js`),
which finds the alpha bounding box, scales it to fit, centres it horizontally
and **bottom-aligns** it:

- The background must be genuinely transparent, not painted white or grey.
- The building's base must be the lowest opaque pixel. Anything below it —
  a cast shadow, a stray plinth — lifts the building off its tiles.
- The base must be as wide as the widest part of the sprite. If a tree or a
  canopy overhangs the footprint, the building lands undersized.
- If the design includes a plaza or ground slab, that slab **is** the footprint:
  draw it as an isometric diamond spanning the full width.

Move the accepted PNG to `public/textures/buildings/<key>.png`.

### 1b. Give it a glow map, if it has lit windows

```bash
./make-glow-map public/textures/buildings/<key>.png \
    public/textures/buildings/<key>_glow.png <spriteWidth> <spriteHeight>
```

This finds the pixels that read as lit glass, blurs them into a bloom, and
writes it in the layout the sprite ends up in after slicing, so `BeaconLayer`
can draw it straight into the sprite's rect. Register it in `GLOW_MAPS` in
`BeaconLayer.jsx`.

**Regenerate the glow map whenever you regenerate the sprite.** It is derived
from the sprite's pixels; if the two drift apart the glow lands on the wrong
windows.

Check the output before trusting it. The detection separates lit glass from
warm-but-unlit material on three bounds, and a different building may need them
retuned — sunlit timber slats in particular are as bright as glass and are only
separable on the blue channel. Small point lights like lamp globes are better
handled as entries in a positions array drawn with `drawLight`, not baked into
the bloom, so they can flicker independently.

### 2. Register the type — `src/city/buildings.js`

```js
<key>: {
  singleton: true,          // one per city; canPlaceBuilding reads this flag
  footprint: [w, h],        // in tiles
  spriteWidth: w * 64,      // MUST be footprint width x tileWidth (64)
  spriteHeight: <px>,       // footprint height x 32, plus the building's height
  fullSpriteHitTest: true,  // click anywhere on the sprite, not just its tiles
  groundInset: 0,           // see below; only needed if the art has a ground slab
  popupContent: { title, description, linkUrl, linkText },
},
```

`spriteWidth` is not a free choice. A footprint `[4,4]` is 256px wide in
isometric, so the sprite must be 256 wide or the building won't line up with its
tiles. Keep `spriteHeight` close to the sprite's actual content height —
`fullSpriteHitTest` makes the whole rectangle clickable, so slack becomes dead
clickable space above the roof.

`groundInset` fixes buildings that float. The slicer bottom-aligns on the
lowest opaque pixel, which is correct when the art ends at the building's base.
Art that includes a ground slab has thickness *below* the walkable surface, so
bottom-aligning plants the slab's underside on the ground and lifts everything
by that thickness. Measure it: a true 2:1 isometric diamond of width `W` has
half-height `W/4`, so compare where the slab's side corners sit against where
its south corner actually is, and convert the difference to sprite pixels. The
library's plaza is 26.2 source px thick, which is 6.6 sprite px.

`popupContent` is the **single source of truth** for the name and description.
Do not retype either anywhere else; the Buildings explorer derives them.

### 3. Load the sprite — nothing to do

`loadBuildingSpritesheets()` loops over `buildingTypes` and derives the filename
from the key, so **name the PNG after the key and this step is free**. Only add
a `sheet: "..."` field if the filename has to differ (four older types do, e.g.
`apartment` → `midsizebuildings.png`).

### 4. Place it in the city — same file, `autoFillBuildings()`

```js
placeLandmarkNearCenter("<key>", offsetX, offsetY);
```

Landmarks are placed before the seeded fill, so they always win their spot.
Offsets spread them out; the existing four sit at the centre and on three
diagonals. Adding one shifts the surrounding houses and shops, which is
expected.

### 5. Offer it in the build menu — `src/App.jsx`

Add an `<option value="<key>">Name (WxH)</option>` to the `os9-select` under
Debug Tools → Place Buildings.

### 6. Add it to the Buildings explorer — `src/data/buildingCatalog.js`

Append `{ key: "<key>", image: "/textures/buildings/<key>.png" }` to `ENTRIES`.
Nothing else: the title, description and link come from `popupContent`. Use the
root-absolute `/textures/...` form so the browser reuses the sprite the city has
already downloaded.

### 7. Verify before you call it done

Look at it in a browser. `./shoot` drives headless Chrome over the DevTools
Protocol and screenshots the result:

```bash
npm start
./shoot http://localhost:3000 -o /tmp/city.png
./shoot http://localhost:3000 -o /tmp/x.png -e /tmp/interact.js   # click, zoom, measure
```

The `-e` script runs in the page and its return value is printed, so it can
open a window, wheel-zoom, scroll a list, or read back computed styles. Page
console errors are always printed -- worth reading even when the screenshot
looks right, since this project's worst bugs have all been silent ones.

Reasoning about CSS is not verification. A scrollbar that had been styled for
weeks turned out to be taking zero layout width, and only a measurement in a
real browser caught it.

Then check:

- It appears on load, on its tiles, with the plaza or base aligned.
- Debug Tools → Place Buildings draws it **every** time, not intermittently.
  Intermittent means the variant bug is back (see below).
- Placing a second one is refused.
- Clicking it opens the popup with the right name and a working link.
- It appears as a row in the Buildings explorer with a sensible thumbnail.

### Optional: night lights

`BeaconLayer.jsx` opts types in by name; a type it doesn't know is skipped
harmlessly. To add lights:

```bash
npm run tools     # then open the URL it prints
```

`tools/beacon-tool.html?type=<key>` takes its sprite dimensions, sheet name and
cell count straight from `buildingTypes`, so there is nothing to configure.
Click the lit points, right-click to undo, copy the JSON into `BeaconLayer.jsx`
as a new constant, and add a branch beside the existing ones. Add
`&kinds=neon,bulb,accent` for a building whose lights behave differently from
each other (the cinema), and `&scale=` to override the zoom.

Point lights are for things that flicker independently. Broad glows -- lit
windows -- belong in a glow map instead (§1b).

## Adding a character

Characters are simpler — they exist only in the explorer, not in the city.

1. Put the image in `public/characters/`. Downscale it first
   (`sips -Z 512 in.jpg --out public/characters/name.jpg`); these render at
   64px and full-size photos are megabytes each.
2. Add an entry to `src/data/characterCatalog.js`.
3. **Set `objectPosition` by looking at the image.** Thumbnails are square and
   `object-fit: cover`, so a centred crop cuts the heads off full-body shots.
   Full-body portraits generally want `"50% 0%"`; landscape images crop
   horizontally instead.

## Bugs worth not reintroducing

- **Landmark sprite sheets hold one building, not nine.** `CityContext`'s
  `placeBuilding` rolls a random variant 0-8 for ordinary buildings; landmarks
  must get variant 0, keyed off `singleton`. Getting this wrong makes a building
  occupy its tiles, stay clickable, and draw nothing.
- **Don't let one missing asset kill everything.** `loadAndSliceSpritesheet`
  resolves empty on error rather than rejecting, because `Promise.all` turned a
  single 404 into a blank city. Whale loading learned the same lesson: an
  external asset with no `onError` handler failed silently for months.
- **Don't hotlink assets.** Fonts and the whale model were both loaded from
  third-party CDNs and both broke when the files moved. Self-host in `public/`.
- **UI over water swallows clicks.** `WhaleLayer` listens on `window`, so
  anything rendered above the city must stop click propagation.
  `DraggableWindow` does this already — build on it rather than hand-rolling a
  window.
