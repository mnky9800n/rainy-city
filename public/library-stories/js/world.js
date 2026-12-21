// The library. A hub, the Main Library, with three corrupted wings off it
// and the roof above. Each place is built from a floor plan (SC blocks per
// square) with multi-elevation floors, smooth three-riser stairs, sightline
// openings, catwalk bridges, baked corner ambient occlusion, and 3D library
// props (circulation desks, CRTs, card catalogs, neon signs, posters, lamps).

import { THREE, T, Geo, makeMat, rainTex, LIT, rng, tileOf, part } from "./gfx.js";
import { buildExterior, buildRoofLightning } from "./exterior.js";

export const EMPTY = 0, WALL = 1, BOOK = 2, ONEWAY = 3, SPIKE = 4;
const BRICK = 5, STONE = 6, PLASTER = 7, EVIL = 8, METAL = 9, CARPET = 10, PARQUET = 11, CONCRETE = 12, TILES = 13, CEIL = 14, PANEL = 16, FLESH = 17;
export const STEP1 = 18, STEP2 = 19, SLAB = 20, RAIL = 21, TABLE = 22, GLASS = 23, EXT_AIR = 24;
export const isSolid = (c) => c !== EMPTY && c !== ONEWAY && c !== SPIKE;
export const isFullBlock = (c) => isSolid(c) && c !== STEP1 && c !== STEP2 && c !== SLAB && c !== RAIL && c !== TABLE;
export function blockTop(c) {
  if (c === EMPTY || c === SPIKE) return 0;
  if (c === STEP1) return 1 / 3;
  if (c === STEP2) return 2 / 3;
  if (c === SLAB) return 0.5;
  if (c === RAIL) return 0.92;
  if (c === TABLE) return 1.06;
  return 1;
}

// Every square of a plan is this many blocks across, so spaces feel open
// and readable even inside multi-route mazes.
export const SC = 3;

// What a kind of room is lined with: walls, floor, ceiling.
const STY = {
  lib: [BOOK, CARPET, CEIL], hall: [PANEL, PARQUET, CEIL], off: [PLASTER, TILES, PLASTER], vent: [METAL, METAL, METAL],
  crypt: [STONE, CONCRETE, STONE], brick: [BRICK, CONCRETE, BRICK], evil: [EVIL, CARPET, STONE], flesh: [FLESH, CONCRETE, FLESH],
};
// Kinds: [height of the room above its floor, style, extras]. -1 = high ceiling o.sky.
const KIND = {
  ".": [5, "hall"], ",": [4, "off"], ":": [8, "lib"], ";": [-1, "lib"], "=": [3, "vent"],
  "^": [-1, "lib", { spike: 1, drop: 2 }], "~": [8, "lib", { water: 1, drop: 1 }],
  "k": [4, "brick"], "o": [5, "crypt"], "O": [-1, "crypt"], "e": [10, "evil"], "f": [5, "flesh"],
};
// Furniture built from blocks/props inside its square (never reuse letters used by level legends):
// P ornate pillar, B/b bookcases, % archive crates, + reading table,
// $ card catalog cabinet, @ circulation desk with CRT terminal.
const FURN = { P: 1, B: 1, b: 1, "%": 1, "+": 1, $: 1, "@": 1 };
// Shared object legend characters. Levels add their own doors, exits, notes, signs, puzzles.
const OL = {
  S: ["start"], L: ["lamp"], T: ["torch"], c: ["cultist"], a: ["acolyte"], i: ["imp"], t: ["thing"],
  d: ["drink"], g: ["treasure"], r: ["tome", { id: "ray" }], s: ["tome", { id: "storm" }], w: ["tome", { id: "frost" }],
  K: ["check"], W: ["win"], Y: ["banner"], F: ["flame"], "?": ["secret", {}, "."],
  q: ["poster"],
};
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
const NRM = [[0, 1], [0, -1], [1, 0], [-1, 0]];

class MapB {
  constructor(w, h, d, sky) {
    this.w = w; this.h = h; this.d = d;
    this.g = new Uint8Array(w * h * d);
    this.objs = []; this.sky = sky; this.warps = []; this.seq = null;
    this.water = []; this.rails = []; this.grates = []; this.props = [];
  }
  r(x, y, w, h, c, z0 = 0, z1 = this.d) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) {
      for (let k = Math.max(0, z0); k < Math.min(this.d, z1); k++) {
        for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
          this.g[i + this.w * (k + this.d * j)] = c;
        }
      }
    }
    return this;
  }
  plat(x, top, w, z0, z1) { return this.r(x, top - 1, w, 1, ONEWAY, z0, z1); }
  o(t, x, y, extra) { this.objs.push({ t, x, y, z: this.d / 2, n: -1, ...extra }); return this; }
}

// Raises a floor plan into a 3D map with smooth stairs, sightline openings,
// bridges, balcony railings, and open-sightline entrance orientation.
function plan(rows, things, o) {
  const PW = rows[0].length, PD = rows.length, W = PW * SC, D = PD * SC, H = o.h, m = new MapB(W, H, D, false), all = { ...OL, ...things };
  const kind = new Array(PW * PD).fill(null), lv = new Int16Array(PW * PD).fill(o.base), stairDir = new Array(PW * PD).fill(null), pend = [];
  for (const [x0, z0, x1, z1, L] of o.levels || []) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) lv[x + z * PW] = L;
  for (const [x0, z0, x1, z1, L, dir] of o.stairs || []) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const idx = x + z * PW;
    lv[idx] = L + (dir === "e" ? x - x0 + 1 : dir === "w" ? x1 - x + 1 : dir === "s" ? z - z0 + 1 : z1 - z + 1);
    stairDir[idx] = dir;
  }
  rows.forEach((row, z) => {
    if (row.length !== PW) throw new Error(`${o.id}: row ${z} is ${row.length} wide, not ${PW}`);
    for (let x = 0; x < PW; x++) {
      const ch = row[x];
      if (ch === "#") continue;
      if (KIND[ch]) kind[x + z * PW] = KIND[ch];
      else if (FURN[ch] || all[ch]) pend.push([x, z, ch]);
      else throw new Error(`${o.id}: unknown '${ch}' at ${x},${z}`);
    }
  });
  const at = (x, z) => (x < 0 || z < 0 || x >= PW || z >= PD ? null : kind[x + z * PW]);
  // Furniture and things inherit their room style from a clean neighbor.
  for (const [x, z, ch] of pend) {
    let k = !FURN[ch] && all[ch][2] ? KIND[all[ch][2]] : null;
    for (let pass = 0; pass < 2 && !k; pass++) {
      for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
        const c = at(x + dx, z + dz);
        if (c && (pass || !c[2])) { k = c; break; }
      }
    }
    if (!k) throw new Error(`${o.id}: nothing for '${ch}' to stand on at ${x},${z}`);
    kind[x + z * PW] = k;
  }
  const floorOf = (i) => lv[i] - ((kind[i][2] && kind[i][2].drop) || 0);
  const ceilOf = (i) => Math.min(H - 1, kind[i][0] < 0 ? o.sky : lv[i] + kind[i][0]);

  for (let z = 0; z < PD; z++) for (let x = 0; x < PW; x++) {
    const i = x + z * PW, k = kind[i], X = x * SC, Z = z * SC;
    if (k) {
      const st = STY[k[1]], f = floorOf(i), c = ceilOf(i), ex = k[2] || {}, sd = stairDir[i];
      if (sd) {
        // Three smooth risers across the SC=3 blocks along the climb direction.
        m.r(X, 0, SC, f - 1, st[1], Z, Z + SC).r(X, c, SC, H - c, st[2], Z, Z + SC);
        for (let a = 0; a < SC; a++) {
          const blk = a === 0 ? STEP1 : a === 1 ? STEP2 : st[1];
          if (sd === "e") m.r(X + a, f - 1, 1, 1, blk, Z, Z + SC);
          else if (sd === "w") m.r(X + SC - 1 - a, f - 1, 1, 1, blk, Z, Z + SC);
          else if (sd === "s") m.r(X, f - 1, SC, 1, blk, Z + a, Z + a + 1);
          else m.r(X, f - 1, SC, 1, blk, Z + SC - 1 - a, Z + SC - a);
        }
      } else {
        m.r(X, 0, SC, f, st[1], Z, Z + SC).r(X, c, SC, H - c, st[2], Z, Z + SC);
      }
      if (ex.spike) m.r(X, f, SC, 1, SPIKE, Z, Z + SC);
      if (ex.water) m.water.push([X, Z, f + 0.72]);
    } else {
      let mat = WALL;
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const c = at(x + dx, z + dz);
        if (c) { mat = STY[c[1]][0]; break; }
      }
      m.r(X, 0, SC, H, mat, Z, Z + SC);
    }
  }

  // Interior sightline windows / grates / arches punched through walls (Duke 3D overlooks).
  for (const [x0, z0, x1, z1, y0, y1, style] of o.openings || []) {
    m.r(x0 * SC, y0, (x1 - x0 + 1) * SC, y1 - y0, EMPTY, z0 * SC, (z1 + 1) * SC);
    if (style === "grate") {
      m.grates.push({ x0: x0 * SC, x1: (x1 + 1) * SC, z0: z0 * SC, z1: (z1 + 1) * SC, y0, y1 });
    }
  }

  // Overhead catwalk bridges (room-over-room walkways).
  for (const [x0, z0, x1, z1, topY] of o.bridges || []) {
    m.plat(x0 * SC, topY, (x1 - x0 + 1) * SC, z0 * SC, (z1 + 1) * SC);
    m.props.push({ t: "bridgeRail", x0: x0 * SC, x1: (x1 + 1) * SC, z0: z0 * SC, z1: (z1 + 1) * SC, y: topY });
  }

  // Visual balcony balustrades where an elevated floor overlooks a lower hall (>= 3 blocks drop).
  for (let z = 0; z < PD; z++) for (let x = 0; x < PW; x++) {
    const i = x + z * PW, k = kind[i];
    if (!k || stairDir[i]) continue;
    const f = floorOf(i);
    for (let dir = 0; dir < 4; dir++) {
      const [dx, dz] = NRM[dir], nx = x + dx, nz = z + dz, nk = at(nx, nz);
      if (!nk) continue;
      const ni = nx + nz * PW;
      if (stairDir[ni]) continue;
      if (f - floorOf(ni) >= 3) m.rails.push({ x: x * SC, z: z * SC, y: f, dir });
    }
  }

  // Open sightline helper: how far you can walk/see in cardinal direction (dx, dz).
  const openRun = (x, z, f, dx, dz) => {
    let s = 0;
    for (let k = 1; k <= 7; k++) {
      const nk = at(x + dx * k, z + dz * k);
      if (!nk) break;
      const ni = x + dx * k + (z + dz * k) * PW;
      if (Math.abs(floorOf(ni) - f) > 2) break;
      s++;
    }
    return s;
  };

  let secrets = 0;
  for (const [x, z, ch] of pend) {
    const i = x + z * PW, f = floorOf(i), c = ceilOf(i), X = x * SC, Z = z * SC;
    if (FURN[ch]) {
      if (ch === "P") {
        m.r(X + 1, f, 1, c - f, STY[kind[i][1]][0], Z + 1, Z + 2);
        m.props.push({ t: "pillarTrim", x: X + 1.5, y: f, c, z: Z + 1.5 });
      } else if (ch === "B") {
        m.r(X, f, 3, 3, BOOK, Z + 1, Z + 2);
        m.props.push({ t: "shelfCap", x: X, y: f + 3, z: Z + 1, w: 3, d: 1 });
      } else if (ch === "b") {
        m.r(X + 1, f, 1, 3, BOOK, Z, Z + 3);
        m.props.push({ t: "shelfCap", x: X + 1, y: f + 3, z: Z, w: 1, d: 3 });
      } else if (ch === "%") {
        m.r(X, f, 2, 2, PANEL, Z, Z + 2).r(X + 2, f, 1, 1, PANEL, Z + 1, Z + 2);
      } else if (ch === "+") {
        // Real reading table: solid against horizontal clipping, jumpable on top
        m.r(X, f, 3, 1, TABLE, Z, Z + 3);
        m.props.push({ t: "table", x: X, y: f, z: Z });
      } else if (ch === "$") {
        // Card catalog cabinet (uses T.catalog!)
        m.r(X, f, 3, 2, PANEL, Z + 1, Z + 2);
        m.props.push({ t: "catalog", x: X, y: f, z: Z + 1 });
      } else if (ch === "@") {
        // Circulation desk with 90s CRT terminal (uses T.crt!)
        m.r(X, f, 3, 1, SLAB, Z + 1, Z + 2);
        m.props.push({ t: "desk", x: X, y: f, z: Z + 1 });
      }
      continue;
    }
    const [type, fields] = all[ch];
    // Pick wall normal n: among adjacent walls (or high ledges), prefer the one whose
    // outward facing direction looks down the longest open room sightline.
    const wallDirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    let n = -1, bestScore = -1;
    wallDirs.forEach(([dx, dz], q) => {
      const j = x + dx + (z + dz) * PW, t = at(x + dx, z + dz);
      if (!t || floorOf(j) >= f + 3) {
        const outDir = NRM[q];
        const score = openRun(x, z, f, outDir[0], outDir[1]);
        if (score > bestScore) { bestScore = score; n = q; }
      }
    });
    const y = type === "lamp" ? Math.min(c - 1.2, f + 5.5) : type === "acolyte" ? Math.min(f + 2, c - 2.4) : type === "imp" ? Math.min(f + 4, c - 1.2) : type === "sw" ? f + 1.2 : f;
    const ob = { t: type, x: X + SC / 2 - 0.5, y, z: Z + SC / 2, n, f, c, hs: SC / 2, ...fields };
    if (n >= 0 && ob.face === undefined) ob.face = YAW[n];
    // If start/exit has no adjacent wall, face down the longest open sightline anyway.
    if ((type === "start" || type === "exit") && ob.face === undefined) {
      let bd = 0, bs = -1;
      NRM.forEach(([dx, dz], q) => { const s = openRun(x, z, f, dx, dz); if (s > bs) { bs = s; bd = YAW[q]; } });
      ob.face = bd;
    }
    if (type === "door" || type === "secret") Object.assign(ob, { x: X, z: Z + 0.5, w: SC, h: c - f, z0: Z, z1: Z + SC });
    if (type === "secret") ob.flag = `sec_${o.id}_${secrets++}`;
    if (type === "flame") { ob.w = SC; ob.h = Math.min(c - f, 6); }
    m.objs.push(ob);
  }
  m.secrets = secrets;

  // Detect exterior-facing windows, strip unused outer-wall rock padding into
  // EXT_AIR, and carve solid-collision see-through GLASS apertures.
  const extWins = [];
  for (const ob of m.objs) {
    if (ob.t !== "win" || ob.n < 0) continue;
    const wpx = Math.floor((ob.x + 0.5) / SC), wpz = Math.floor(ob.z / SC);
    const ox = -NRM[ob.n][0], oz = -NRM[ob.n][1];
    let cx = wpx + ox, cz = wpz + oz, clear = true;
    while (cx >= 0 && cx < PW && cz >= 0 && cz < PD) {
      if (at(cx, cz)) { clear = false; break; }
      cx += ox; cz += oz;
    }
    if (clear) extWins.push({ ob, wpx, wpz, ox, oz });
  }
  if (extWins.length) {
    m.hasExt = true;
    const nearRoom = new Uint8Array(W * D);
    for (let pz = 0; pz < PD; pz++) for (let px = 0; px < PW; px++) {
      if (!kind[px + pz * PW]) continue;
      const x0 = Math.max(0, px * SC - 1), x1 = Math.min(W - 1, (px + 1) * SC);
      const z0 = Math.max(0, pz * SC - 1), z1 = Math.min(D - 1, (pz + 1) * SC);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) nearRoom[x + z * W] = 1;
    }
    const extVis = new Uint8Array(W * D), q = [];
    const pushExt = (x, z) => {
      const idx = x + z * W;
      if (!nearRoom[idx] && !extVis[idx]) { extVis[idx] = 1; q.push(idx); }
    };
    for (let x = 0; x < W; x++) { pushExt(x, 0); pushExt(x, D - 1); }
    for (let z = 0; z < D; z++) { pushExt(0, z); pushExt(W - 1, z); }
    for (let qi = 0; qi < q.length; qi++) {
      const idx = q[qi], x = idx % W, z = (idx / W) | 0;
      if (x > 0) pushExt(x - 1, z);
      if (x + 1 < W) pushExt(x + 1, z);
      if (z > 0) pushExt(x, z - 1);
      if (z + 1 < D) pushExt(x, z + 1);
    }
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      if (!extVis[x + z * W]) continue;
      for (let y = 0; y < H; y++) m.g[x + W * (z + D * y)] = EXT_AIR;
    }
    const gAt = (x, y, z) => m.g[x + W * (z + D * y)];
    for (const { ob, wpx, wpz, ox, oz } of extWins) {
      const tx = Math.abs(oz), tz = Math.abs(ox);
      const wx = wpx * SC + 1 + ox * 2, wz = wpz * SC + 1 + oz * 2;
      const tall = (ob.c - ob.f) >= 8;
      const y0 = ob.f + 1, y1 = Math.min(ob.c - 1, ob.f + (tall ? 8 : 4));
      const canSpan = (hw) => {
        for (let s = -hw; s <= hw; s++) {
          const vx = wx + tx * s, vz = wz + tz * s;
          if (vx < 1 || vx >= W - 1 || vz < 1 || vz >= D - 1) return false;
          for (let y = y0; y < y1; y++) {
            const wc = gAt(vx, y, vz);
            if (wc === EMPTY || wc === EXT_AIR) return false;
            if (gAt(vx + ox, y, vz + oz) !== EXT_AIR) return false;
            if (gAt(vx - ox, y, vz - oz) !== EMPTY) return false;
          }
        }
        return true;
      };
      const hw = ((tall || ob.n === 1) && canSpan(2)) ? 2 : canSpan(1) ? 1 : 0;
      if (hw > 0) {
        for (let s = -hw; s <= hw; s++) {
          const vx = wx + tx * s, vz = wz + tz * s;
          for (let y = y0; y < y1; y++) m.g[vx + W * (vz + D * y)] = GLASS;
        }
        ob.win = { wx, wz, ox, oz, tx, tz, hw, y0, y1 };
      }
    }
  }

  // cf and cc: standing height and ceiling per (x, z) column for validator and bots.
  m.cf = new Int8Array(W * D).fill(-1); m.cc = new Int8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = ((x / SC) | 0) + ((z / SC) | 0) * PW;
    if (!kind[i]) continue;
    const c = ceilOf(i);
    let y = floorOf(i);
    if (stairDir[i]) y = Math.max(0, y - 1);
    while (y < c && isFullBlock(m.g[x + W * (z + D * y)])) y++;
    if (y < c) { m.cf[x + z * W] = y; m.cc[x + z * W] = c; }
  }
  return m;
}

const hint = (text, need) => ["hint", need ? { text, need } : { text }];
const sign = (i, c) => ["sign", { i, c }];
const door = (flag) => ["door", { flag }];
const exit = (to) => ["exit", { to }, "."];

// Each place has its own light palette.
const THEMES = {
  hub: { amb: [0.30, 0.27, 0.36], fog: [0.025, 0.02, 0.06], fogD: [14, 58], tint: [1, 1, 1], lamp: [1.1, 0.72, 0.30] },
  burnt: { amb: [0.27, 0.12, 0.08], fog: [0.075, 0.018, 0.005], fogD: [10, 48], tint: [0.68, 0.40, 0.30], lamp: [1.35, 0.46, 0.12], ember: 1 },
  drowned: { amb: [0.10, 0.20, 0.28], fog: [0.005, 0.04, 0.07], fogD: [10, 48], tint: [0.55, 0.85, 1.0], lamp: [0.48, 0.88, 1.15], rain: 1, water: [0.12, 0.36, 0.46] },
  grown: { amb: [0.12, 0.22, 0.11], fog: [0.012, 0.05, 0.015], fogD: [10, 46], tint: [0.66, 1.0, 0.54], lamp: [0.78, 1.08, 0.28] },
  roof: { amb: [0.28, 0.29, 0.44], fog: [0.07, 0.05, 0.13], fogD: [24, 96], tint: [1, 1, 1], lamp: [1, 0.66, 0.26], solid: T.roofBig, top: T.roofBig, under: T.roofBig },
};

// The Main Library: a two-story atrium with a central circulation desk (CRT),
// card catalog banks, reading tables, twin stairs to a U-shaped mezzanine, an
// overhead catwalk bridge, Lisa's windowed staff office, neon wing landmarks,
// and two hidden rooms.
function hub() {
  const m = plan([
    "##############################",
    "#;;;x;;W;c;;W;;a;;W;;i;W;;yH4#",
    "#W;;L;;;;;;;;;;;;;;;L;;;;;;;##",
    "#;;;;;;;;;;;;;;;;;;;;;c;;;r;;#",
    "#####;;;P;;;;;L;;;;;P;;;;;;;W#",
    "#,n,#;;;;;t;;;;;;;;;;;;;P;;L;#",
    "#,d,.q;;;;;;;%%s;;i;;;;;;;;;;#",
    "#?###;;;L;;;;;p;;$;;;L;;;;;;W#",
    "#g###;;;c;;;;;;;;c;;;;;;;;a;;#",
    "#####;;;b;BBB;;;;BBB;b;;;;;;;#",
    "#1A..u;;;;L;;;;K;;;L;;;;;;%#?#",
    "#.A..;;;;;BBB;;@;BBB;;;;;;;#g#",
    "#####;;;;L;;;;;;c;;;;;L;;;;w##",
    "#3E..v;;P;;+;;;;;;+;;P;;;zD.2#",
    "#.E..;;;c;;;;;;;;;;;c;;;;.D..#",
    "#####;W;;;W;;+;;;+;;W;;;W#####",
    "############......############",
    "############Wq.hSW############",
    "############..W...############",
    "##############################",
  ], {
    S: ["start", { face: Math.PI }],
    h: hint("WASD or arrows to run. Space to jump. Click picture for mouse look. X/J swings the book."),
    n: ["note", { text: "catalogNote" }], p: ["puzzle", { id: "catalog" }], g: ["treasure", {}, ","],
    A: door("catalog"), D: door("has_book"), E: door("has_charm"), H: door("has_cloak"),
    1: exit(1), 2: exit(2), 3: exit(3), 4: exit(4),
    // Neon landmark signs for each wing & gallery
    u: sign(3, 0), // OCCULT 133 -> Burnt Wing
    z: sign(6, 2), // PERIODICALS -> Drowned Wing
    v: sign(2, 1), // REFERENCE -> Overgrown Archive
    y: sign(5, 0), // NO EXIT -> Roof
    x: sign(0, 1), // QUIET PLEASE on north mezzanine
  }, {
    id: "hub", base: 6, h: 24, sky: 21,
    levels: [[1, 1, 28, 3, 10], [25, 4, 28, 12, 10], [1, 13, 2, 14, 3]],
    stairs: [[5, 4, 6, 7, 6, "n"], [22, 4, 23, 7, 6, "n"], [3, 13, 4, 14, 3, "e"]],
    // Eye-level barred sightline window from Lisa's office out into the atrium
    openings: [[4, 5, 4, 5, 8, 9, "grate"]],
    // Elevated wooden catwalk spanning across the atrium at mezzanine height
    bridges: [[9, 4, 19, 4, 10]],
  });
  return { name: "The Main Library", theme: "hub", map: m };
}

// The Burnt Wing: a multi-route charred nave and upper gallery. You enter
// looking straight across the smoldering floor toward the vaulted balcony,
// with wide loops around the embers, an elevated charred bridge, a sightline
// grate into the Moon Vault, neon signs, and two hidden rooms.
function burnt() {
  const m = plan([
    "##############################",
    "#::::#;;c;;W;i;;;P;;W;;L;;r;;#",
    "#:I:.;;;;L;;;;a;;;;;;P;;;;;;;#",
    "#:j:#;^^^^^^^^^^^####;;;a;;;;#",
    "##:##;^;;w;;^^^^^####;;;;;;;;#",
    "##.##;^;;n;;^g^^i####;;;+;;;;#",
    "##.##;^;;;;;^^^^^####;;;;;;;;#",
    "##.##;^^^;;^^^^^^####;;;;c;;;#",
    "#0...u;;;;;^^^^^^;###MMM######",
    "#....c;;;;;^^i^^^;###,,,a,,,##",
    "#.#L.#^^^;;^^^^^^;t;.,,q,D,,##",
    "####^#^^^;;;;c;;;c;;;###?#####",
    "####^#^^^^^^^^^^^^;;;###g#####",
    "####^#^^^^^i^^^^^;p;;?gd######",
    "####^#^^^^^^^^^^^;L;;#########",
    "####^#^^^^^^^^^^^;;t;#########",
    "##############################",
  ], {
    0: exit(0), M: door("moons"), p: ["puzzle", { id: "moons" }], n: ["note", { text: "moonNote" }], D: ["drink", { lock: "moons" }],
    I: ["item", { id: "book" }], g: ["treasure", {}, ";"], d: ["drink", {}, ","],
    j: hint("C or K: magic missile. It bends toward whatever is in front of you.", "book"),
    u: sign(1, 0), // RETURNS neon over the charred entry
  }, {
    id: "burnt", base: 6, h: 22, sky: 19,
    levels: [[6, 1, 28, 2, 11], [1, 1, 5, 3, 11], [21, 3, 28, 7, 6]],
    stairs: [[21, 3, 23, 7, 6, "n"]],
    // Eye-level barred sightline window into the charred east gallery
    openings: [[20, 5, 20, 5, 8, 9, "grate"]],
    // Charred wooden catwalk bridging across the center embers
    bridges: [[12, 8, 17, 9, 8]],
  });
  return { name: "The Burnt Wing", theme: "burnt", map: m };
}

// The folded stacks in the Drowned Wing (exact non-Euclidean loop).
const FOLD = [
  "##.###############",
  "##....L...######..",
  "#########.######.#",
  "#########.######.#",
  "#########.######.#",
  "######t::::::###L#",
  "======:::::::###.#",
  "######:::::::###.#",
  "##....:::L:::....#",
  "##.###:::i:::#####",
  "##.###::n::::Z....",
  "##.###:::::::#####",
  "##L######.########",
  "##.######.########",
  "##.######.########",
  "#..######....L...#",
  "################.#",
];

// The Drowned Wing: flooded reading hall with islands, CRT desk, neon signs,
// sightline window into the Candle Room, the non-Euclidean Folded Stacks, and
// the Brute's sunken hall.
function drowned() {
  const bx = 8, bz = 11;
  const left = (i) => (i < 6 ? "#..#####" : i === 6 ? "#..=====" : "########");
  const hall = ["#;;;;a;#", "#;L;;;;#", "#;;;;P;#", ".;;U;;;#", "#w;;;;;#", "#;P;;I;#", "#;;;;L;#", "#;;d;;;#", "#####?##", "#####g##"];
  const right = (i) => (i < 6 ? "####.###" : i === 6 ? "####H###" : hall[i - 7]);
  const m = plan([
    "##################################",
    "####~~~~B~~~a~~###################",
    "#gd?~::~~~~~:z~####,,,,,,,########",
    "####~::~~+~~t:~####,,p,,q,########",
    "#0..u::::::~~~~A...,,,,,,,C..#####",
    "#...::c::@~~~~~A...,D,G,,,C..#####",
    "#.#L~~~~~~~i~~~####,s,L,,,#..#####",
    "####~B~~~:c~~~~####,,,c,,,#..#####",
    "##########################..######",
    "#.....L.....c...Li..a...K...v..###",
    "#..###########################.###",
    ...FOLD.map((row, i) => left(i) + row + right(i)),
    "##################################",
  ], {
    0: exit(0), A: door("sw3"), z: ["sw", { flag: "sw3" }, ":"], C: door("candles"), p: ["puzzle", { id: "candles" }],
    D: ["drink", { lock: "candles" }], G: ["treasure", { lock: "candles" }], g: ["treasure", {}, ","], d: ["drink", {}, ","],
    U: ["brute", { flag: "brute3" }], I: ["item", { id: "charm", lock: "brute3" }], H: door("has_charm"),
    n: ["note", { text: "stacksNote" }], Z: door("stacks"),
    u: sign(6, 2), // PERIODICALS neon in flooded hall
    v: sign(7, 2), // SILENCE neon entering the folded stacks
  }, {
    id: "drowned", base: 6, h: 22, sky: 18,
    levels: [
      [1, 16, 2, 17, 11], [3, 17, 7, 17, 11], [bx, bz + 6, bx + 5, bz + 6, 11],
      [bx + 13, bz + 8, bx + 13, bz + 8, 7], [bx + 14, bz + 8, bx + 14, bz + 8, 8], [bx + 15, bz + 8, bx + 16, bz + 8, 9],
      [bx + 16, bz + 1, bx + 16, bz + 7, 9], [bx + 17, bz + 1, bx + 17, bz + 1, 9],
    ],
    stairs: [[1, 11, 2, 15, 6, "s"]],
    // Eye-level barred sightline grate between flooded hall and Candle Room
    openings: [[18, 3, 18, 3, 8, 9, "grate"]],
  });
  const J = (name, ax, p, s, x0, x1, z0, z1, d) => ({ name, ax, p: p * SC, s, x0: x0 * SC, x1: x1 * SC, z0: z0 * SC, z1: z1 * SC, d: [d[0] * SC, d[1], d[2] * SC] });
  m.warps = [
    J("E", "z", bz + 5, -1, bx + 16, bx + 17, bz + 4, bz + 6, [-14, -3, 7]),
    J("W", "z", bz + 12, 1, bx + 2, bx + 3, bz + 11, bz + 13, [14, 3, -7]),
    J("N", "x", bx + 6, -1, bx + 5, bx + 7, bz + 1, bz + 2, [7, 0, 14]),
    J("S", "x", bx + 13, 1, bx + 12, bx + 14, bz + 15, bz + 16, [-7, 0, -14]),
  ];
  m.seq = { order: "EENW", flag: "stacks" };
  return { name: "The Drowned Wing", theme: "drowned", map: m };
}

// The Overgrown Archive: subterranean terraced cavern with overhead catwalk,
// stone pillars, cult chapel (sightline overlook), brute pit, blazing furnace
// return gallery, and two hidden rooms.
function grown() {
  const m = plan([
    "############################",
    "#######OOOcOOOOOiOOO########",
    "#######OOOOPOOOOtOOO#eeeae##",
    "#0..ukkOOOOOOOOOOOOO.eepee##",
    "#...kkkOOtOOOOPOOOOO#eeLee##",
    "#.##?##OOOOOOOcOOOiO#eYece##",
    "#.#gd##OPOOOOnOOOOOO###R####",
    "#.#####OOOOOcOOOaOOO#OsOOO##",
    "#.#####OOOOLOOrOOOcO#OOTOO##",
    "#.###################OOUOO##",
    "#c?g#################OOOOO##",
    "#.###################OGOOt##",
    "#.###################OOdOO##",
    "#.#####################.####",
    "#.kkFkkFkkFkikkkkkkkH,,I,,##",
    "#####################,,h,,##",
    "############################",
  ], {
    0: ["exit", { to: 0, face: Math.PI / 2 }, "."], n: ["note", { text: "ringNote" }], p: ["puzzle", { id: "rings" }], R: door("rings"), I: ["item", { id: "cloak" }], H: door("has_cloak"),
    U: ["brute", { flag: "brute4" }], G: ["treasure", { lock: "brute4" }], g: ["treasure", {}, "k"], d: ["drink", {}, "k"],
    h: hint("V or I: the cloak of darkness. While it holds, nothing can touch you, fire included.", "cloak"),
    u: sign(4, 2), // HAIL neon overlooking the terraced archive
  }, {
    id: "grown", base: 9, h: 20, sky: 16,
    levels: [[9, 1, 10, 8, 8], [11, 1, 12, 8, 7], [13, 1, 14, 8, 6], [15, 1, 16, 8, 5], [17, 1, 18, 8, 4], [19, 1, 25, 15, 3], [1, 5, 12, 14, 9], [3, 6, 4, 6, 9], [2, 10, 4, 10, 9]],
    stairs: [[13, 14, 18, 14, 3, "w"]],
    // Eye-level barred sightline grate from terraced hall into the Chapel
    openings: [[20, 4, 20, 4, 6, 7, "grate"]],
    // High wooden walkway spanning the top of the cavern terraces
    bridges: [[9, 2, 17, 2, 10]],
  });
  return { name: "The Overgrown Archive", theme: "grown", map: m };
}

// The Roof: real library rooftop arena with brick parapet, pitched emissive
// skylights, HVAC chiller units for cover, stepped perimeter catwalks, roof
// access bulkhead, and a seamless cylindrical skyline with the radio tower.
function roof() {
  const m = new MapB(60, 24, 24, true);
  // Roof slab + parapet walls
  m.r(0, 0, 60, 3, WALL)
    .r(0, 3, 60, 1, WALL, 0, 1).r(0, 3, 60, 1, WALL, 23, 24)
    .r(0, 3, 1, 1, WALL).r(59, 3, 1, 1, WALL);
  // Corner brick piers along the parapet
  for (const x of [0, 20, 40, 58]) for (const z of [0, 22]) m.r(x, 3, 2, 2, BRICK, z, z + 2);
  // Roof access bulkhead behind Lisa's start
  m.r(1, 3, 4, 4, BRICK, 9, 15);
  // Two rooftop HVAC mechanical units (solid cover + jump pads)
  m.r(14, 3, 4, 2, METAL, 3, 6).r(42, 3, 4, 2, METAL, 18, 21);
  // Central raised skylight dais with smooth steps on east and west
  m.r(25, 3, 10, 1, STONE, 9, 15);
  m.r(24, 3, 1, 1, STEP2, 9, 15).r(23, 3, 1, 1, STEP1, 9, 15);
  m.r(35, 3, 1, 1, STEP2, 9, 15).r(36, 3, 1, 1, STEP1, 9, 15);
  // Elevated catwalk platforms around the arena
  m.plat(11, 6, 6, 9, 15).plat(43, 6, 6, 9, 15).plat(22, 8, 16, 9, 15)
    .plat(27, 6, 6, 3, 7).plat(27, 6, 6, 17, 21);
  // Rooftop props: glowing skylights and HVAC vents
  m.props.push({ t: "skylight", x: 16, y: 3, z: 16, w: 6, d: 4 }, { t: "skylight", x: 38, y: 3, z: 4, w: 6, d: 4 });
  m.o("start", 9, 3, { face: Math.PI / 2 });
  m.o("tome", 14, 6, { id: "storm" }).o("tome", 46, 6, { id: "frost" }).o("tome", 30, 4, { id: "ray", z: 12 });
  m.o("drink", 29, 8).o("drink", 54, 3, { z: 5 }).o("drink", 8, 3, { z: 19 }).o("boss", 44, 9);
  return { name: "The Roof", theme: "roof", map: m };
}

// 0 is the hub; 1, 2 and 3 are the wings; 4 is the roof.
export const LEVELS = [hub, burnt, drowned, grown, roof];

export const TEXT = {
  catalogNote: "One of your own index cards, pinned where you left it:\n\n\"Occult and the unexplained: 133. If the numbers ever go strange, count the corners.\"",
  moonNote: "Your handwriting, on the end of a shelf:\n\n\"The oak case. Shelve them as the moon grows: dark first, full last.\"",
  ringNote: "A staff memo, signed L.:\n\n\"The vault wheel has three rings and they drag on each other. Bring every mark to the top. Start from the inside.\"",
  stacksNote: "Your own shelving note, in pencil, from the last time this happened:\n\n\"When the 800s fold over on themselves, do not trust the doors. Take the stairs up, twice. Then the north aisle. Then leave by the west, and the stacks will let go.\"",
  got_book: "The Book of Magic Spells.\n\nOne page is still warm. You read it once and it stays read: magic missile, a purple ray from the palms.\n\nPress C or K to cast. It spends focus, and focus comes back on its own.",
  got_charm: "The Charm of the Apocrypha.\n\nA silver and red pentagram on a chain. Worn, it turns back the last three seconds, for you and for everything near you.\n\nPress R or U. It will even take back a death, if you are quick.",
  got_cloak: "The Cloak of Darkness.\n\nIt shrouds the wearer from harm. Fire and claws pass through you while it holds, and the things hunting you lose sight of you.\n\nPress V or I.",
};

export const SPELLS = {
  ray: { name: "Purple Ray", n: 3, col: [0.8, 0.3, 1], text: "A purple ray. It goes through everything in a line." },
  storm: { name: "Chain Lightning", n: 3, col: [1, 0.95, 0.35], text: "Chain lightning. It arcs through up to four of them." },
  frost: { name: "Hoarfrost", n: 2, col: [0.55, 1, 0.9], text: "Hoarfrost. Everything near you freezes solid and shatters on impact." },
};

export const DECO = { win: 1, torch: 1, lamp: 1, banner: 1, sign: 1, poster: 1 };
const SIGN_COL = [[1, 0.14, 0.08], [1, 0.85, 0.45], [0.32, 1, 0.52]];

const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

let rainMat, flameMat, fallMat;
export function decoMats() {
  if (!rainMat) {
    rainMat = makeMat({ unlit: true, map: rainTex, scroll: [0.03, 0.85] });
    flameMat = makeMat({ unlit: true });
    fallMat = makeMat({ unlit: true, fall: [19, 26, 0.1] });
  }
  return { rainMat, flameMat, fallMat };
}

function rainOver(group, W, D, n, fallMat) {
  const r = rng(9), rg = new Geo();
  for (let i = 0; i < n; i++) {
    const x = -6 + r() * (W + 12), y = r() * 26, z = -6 + r() * (D + 12), c = [0.3, 0.36, 0.55];
    if (i & 1) rg.quad([x, y, z], [x + 0.04, y, z], [x + 0.04, y + 0.7, z], [x, y + 0.7, z], T.white, c, 1);
    else rg.quad([x, y, z], [x, y, z + 0.04], [x, y + 0.7, z + 0.04], [x, y + 0.7, z], T.white, c, 1);
  }
  const rm = new THREE.Mesh(rg.build(), fallMat); rm.frustumCulled = false; group.add(rm);
}

// Per-vertex ambient occlusion brightness table for 0..3 solid neighbors.
const AO = [1.0, 0.80, 0.62, 0.44];

// Turns a level into 16x16 chunks with baked corner AO, smooth stair risers,
// architectural railings/grates, and rich 3D library props.
export function buildLevel(L) {
  const { map } = L, { w: W, h: H, d: D, g: G } = map, th = THEMES[L.theme], sky = !!map.sky, tint = th.tint;
  const { rainMat, flameMat, fallMat } = decoMats();
  const group = new THREE.Group(), lights = [];
  const vox = (x, y, z) => G[x + W * (z + D * y)];
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  const isOpaque = (c) => isFullBlock(c) && c !== GLASS && c !== EXT_AIR;
  const occ = (x, y, z) => (inside(x, y, z) ? (isOpaque(vox(x, y, z)) ? 1 : 0) : (!sky || y < 0 ? 1 : 0));
  const open = (x, y, z) => (inside(x, y, z) ? !isOpaque(vox(x, y, z)) : sky && y >= H);
  const nx = Math.ceil(W / 16), nChunks = nx * Math.ceil(D / 16);
  const lit = [], glow = [], rain = [];
  for (let i = 0; i < nChunks; i++) { lit.push(new Geo()); glow.push(new Geo()); rain.push(new Geo()); }
  const ch = (x, z) => Math.max(0, Math.min(nx - 1, x >> 4)) + nx * Math.max(0, Math.min(nChunks / nx - 1, z >> 4));
  const MAT = {
    [WALL]: [th.solid || T.panel, th.top || T.carpet, th.under || T.ceiling], [BOOK]: [T.shelf, T.wood, T.wood], [BRICK]: [T.brickBig, T.concrete, T.brickBig],
    [STONE]: [T.stoneBig, T.concrete, T.stoneBig], [PLASTER]: [T.wall, T.wall, T.wall], [EVIL]: [T.shelfEvil, T.wood, T.wood],
    [METAL]: [T.tower, T.tower, T.tower], [CARPET]: [T.panel, T.carpet, T.panel], [PARQUET]: [T.panel, T.parquet, T.ceiling],
    [CONCRETE]: [T.stoneBig, T.concrete, T.stone], [TILES]: [T.wall, T.tiles, T.wall], [CEIL]: [T.panel, T.wood, T.ceiling], [PANEL]: [T.panel, T.wood, T.ceiling],
    [FLESH]: [T.flesh, T.flesh, T.flesh],
  };
  const at = (cell, u, v) => (cell[2] > 1 ? tileOf(cell, u, v) : cell);
  const shade = (k) => [tint[0] * k, tint[1] * k, tint[2] * k];
  const aoCol = (k, s1, s2, cn) => {
    const v = AO[(s1 && s2) ? 3 : s1 + s2 + cn] * k;
    return [tint[0] * v, tint[1] * v, tint[2] * v];
  };

  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = vox(x, y, z);
    if (c === EMPTY || c === GLASS || c === EXT_AIR) continue;
    const g = lit[ch(x, z)];
    if (c === ONEWAY) {
      const same = (dx, dz) => inside(x + dx, y, z + dz) && vox(x + dx, y, z + dz) === ONEWAY;
      g.box(x, y + 0.8, z, x + 1, y + 1, z + 1, { cell: T.wood, col: shade(1), skip: (same(-1, 0) ? "l" : "") + (same(1, 0) ? "r" : "") + (same(0, 1) ? "f" : "") + (same(0, -1) ? "b" : "") });
    } else if (c === TABLE) {
      // Tabletop slab drawn cleanly while legs + books + lamp are baked by the table prop.
      const same = (dx, dz) => inside(x + dx, y, z + dz) && vox(x + dx, y, z + dz) === TABLE;
      g.box(x, y + 0.86, z, x + 1, y + 1.06, z + 1, { cell: T.wood, col: shade(1), skip: (same(-1, 0) ? "l" : "") + (same(1, 0) ? "r" : "") + (same(0, 1) ? "f" : "") + (same(0, -1) ? "b" : "") });
    } else if (c === STEP1 || c === STEP2 || c === SLAB) {
      const top = y + blockTop(c);
      const cell = c === SLAB ? T.wood : (L.theme === "drowned" || L.theme === "grown" || L.theme === "roof" ? T.stone : T.parquet);
      g.box(x, y, z, x + 1, top, z + 1, { cell, top: cell, col: shade(0.95), skip: "d" });
    } else if (c === SPIKE) {
      if (th.ember) {
        const f = glow[ch(x, z)], h = 0.5 + (hash(x, z) % 5) * 0.12, a = x + 0.5, b = z + 0.5;
        f.quad([a - 0.4, y, b], [a + 0.4, y, b], [a + 0.4, y + h, b], [a - 0.4, y + h, b], T.flame, [1, 0.32, 0.08], 1);
        f.quad([a, y, b - 0.4], [a, y, b + 0.4], [a, y + h, b + 0.4], [a, y + h, b - 0.4], T.flame, [1, 0.2, 0.06], 1);
        g.quad([x, y + 0.04, z + 1], [x + 1, y + 0.04, z + 1], [x + 1, y + 0.04, z], [x, y + 0.04, z], T.glow, [0.9, 0.22, 0.04], 1);
      } else for (let k = 0; k < 2; k++) g.tube({ n: 4, y0: y, y1: y + 0.8, r0: [0.2, 0.2], r1: [0.01, 0.01], c0: [x + 0.28 + k * 0.44, z + 0.3 + k * 0.4], cell: T.tower, col: [0.9, 0.3, 0.3] });
    } else {
      const m = MAT[c] || MAT[WALL], k = c === METAL ? 0.65 : 0.94, X = x + 1, Y = y + 1, Z = z + 1;
      const side = (u, nc) => at(nc === EXT_AIR ? T.brickBig : nc === GLASS ? T.wood : m[0], u, y);
      const faceK = (nc) => (nc === EXT_AIR ? k * 0.62 : nc === GLASS ? k * 0.78 : k);
      // +Z face
      if (open(x, y, z + 1)) {
        const zf = z + 1, nc = inside(x, y, zf) ? vox(x, y, zf) : EMPTY, fk = faceK(nc);
        g.quadAO([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], side(x, nc), [
          aoCol(fk, occ(x - 1, y, zf), occ(x, y - 1, zf), occ(x - 1, y - 1, zf)),
          aoCol(fk, occ(x + 1, y, zf), occ(x, y - 1, zf), occ(x + 1, y - 1, zf)),
          aoCol(fk, occ(x + 1, y, zf), occ(x, y + 1, zf), occ(x + 1, y + 1, zf)),
          aoCol(fk, occ(x - 1, y, zf), occ(x, y + 1, zf), occ(x - 1, y + 1, zf)),
        ]);
      }
      // -Z face
      if (open(x, y, z - 1)) {
        const zb = z - 1, nc = inside(x, y, zb) ? vox(x, y, zb) : EMPTY, fk = faceK(nc);
        g.quadAO([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], side(-x - 1, nc), [
          aoCol(fk, occ(x + 1, y, zb), occ(x, y - 1, zb), occ(x + 1, y - 1, zb)),
          aoCol(fk, occ(x - 1, y, zb), occ(x, y - 1, zb), occ(x - 1, y - 1, zb)),
          aoCol(fk, occ(x - 1, y, zb), occ(x, y + 1, zb), occ(x - 1, y + 1, zb)),
          aoCol(fk, occ(x + 1, y, zb), occ(x, y + 1, zb), occ(x + 1, y + 1, zb)),
        ]);
      }
      // +X face
      if (open(x + 1, y, z)) {
        const xr = x + 1, nc = inside(xr, y, z) ? vox(xr, y, z) : EMPTY, fk = faceK(nc);
        g.quadAO([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], side(-z - 1, nc), [
          aoCol(fk, occ(xr, y, z + 1), occ(xr, y - 1, z), occ(xr, y - 1, z + 1)),
          aoCol(fk, occ(xr, y, z - 1), occ(xr, y - 1, z), occ(xr, y - 1, z - 1)),
          aoCol(fk, occ(xr, y, z - 1), occ(xr, y + 1, z), occ(xr, y + 1, z - 1)),
          aoCol(fk, occ(xr, y, z + 1), occ(xr, y + 1, z), occ(xr, y + 1, z + 1)),
        ]);
      }
      // -X face
      if (open(x - 1, y, z)) {
        const xl = x - 1, nc = inside(xl, y, z) ? vox(xl, y, z) : EMPTY, fk = faceK(nc);
        g.quadAO([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], side(z, nc), [
          aoCol(fk, occ(xl, y, z - 1), occ(xl, y - 1, z), occ(xl, y - 1, z - 1)),
          aoCol(fk, occ(xl, y, z + 1), occ(xl, y - 1, z), occ(xl, y - 1, z + 1)),
          aoCol(fk, occ(xl, y, z + 1), occ(xl, y + 1, z), occ(xl, y + 1, z + 1)),
          aoCol(fk, occ(xl, y, z - 1), occ(xl, y + 1, z), occ(xl, y + 1, z - 1)),
        ]);
      }
      // +Y floor face
      if (open(x, y + 1, z)) {
        const yt = y + 1, nc = inside(x, yt, z) ? vox(x, yt, z) : EMPTY, fk = (nc === GLASS ? k * 0.85 : k / 0.94);
        g.quadAO([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], at(nc === GLASS ? T.wood : m[1], x, z), [
          aoCol(fk, occ(x - 1, yt, z), occ(x, yt, z + 1), occ(x - 1, yt, z + 1)),
          aoCol(fk, occ(x + 1, yt, z), occ(x, yt, z + 1), occ(x + 1, yt, z + 1)),
          aoCol(fk, occ(x + 1, yt, z), occ(x, yt, z - 1), occ(x + 1, yt, z - 1)),
          aoCol(fk, occ(x - 1, yt, z), occ(x, yt, z - 1), occ(x - 1, yt, z - 1)),
        ]);
      }
      // -Y ceiling face
      if (open(x, y - 1, z)) {
        const yb = y - 1, nc = inside(x, yb, z) ? vox(x, yb, z) : EMPTY, ck = k * 0.88;
        g.quadAO([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], at(nc === GLASS ? T.wood : m[2], x, z), [
          aoCol(ck, occ(x - 1, yb, z), occ(x, yb, z - 1), occ(x - 1, yb, z - 1)),
          aoCol(ck, occ(x + 1, yb, z), occ(x, yb, z - 1), occ(x + 1, yb, z - 1)),
          aoCol(ck, occ(x + 1, yb, z), occ(x, yb, z + 1), occ(x + 1, yb, z + 1)),
          aoCol(ck, occ(x - 1, yb, z), occ(x, yb, z + 1), occ(x - 1, yb, z + 1)),
        ]);
      }
    }
  }

  // Balcony balustrades (low wood/iron posts & top rail; purely visual so jumps stay free).
  for (const r of map.rails) {
    const g = lit[ch(r.x, r.z)], c = shade(0.75);
    const [dx, dz] = NRM[r.dir];
    const ex = dx > 0 ? r.x + SC - 0.14 : dx < 0 ? r.x + 0.04 : r.x;
    const ez = dz > 0 ? r.z + SC - 0.14 : dz < 0 ? r.z + 0.04 : r.z;
    if (dx !== 0) {
      g.box(ex, r.y + 0.72, r.z, ex + 0.1, r.y + 0.84, r.z + SC, { cell: T.wood, col: c });
      for (let p = 0.2; p < SC; p += 0.9) g.box(ex + 0.02, r.y, r.z + p, ex + 0.08, r.y + 0.72, r.z + p + 0.08, { cell: T.tower, col: c });
    } else {
      g.box(r.x, r.y + 0.72, ez, r.x + SC, r.y + 0.84, ez + 0.1, { cell: T.wood, col: c });
      for (let p = 0.2; p < SC; p += 0.9) g.box(r.x + p, r.y, ez + 0.02, r.x + p + 0.08, r.y + 0.72, ez + 0.08, { cell: T.tower, col: c });
    }
  }

  // Interior sightline iron grates (Duke 3D peek windows).
  for (const gr of map.grates) {
    const g = lit[ch(gr.x0, gr.z0)], c = shade(0.55);
    const cx = (gr.x0 + gr.x1) / 2, cz = (gr.z0 + gr.z1) / 2;
    const alongX = (gr.x1 - gr.x0) >= (gr.z1 - gr.z0);
    if (alongX) {
      g.box(gr.x0, gr.y0, cz - 0.1, gr.x1, gr.y0 + 0.12, cz + 0.1, { cell: T.tower, col: c });
      g.box(gr.x0, gr.y1 - 0.12, cz - 0.1, gr.x1, gr.y1, cz + 0.1, { cell: T.tower, col: c });
      for (let x = gr.x0 + 0.4; x < gr.x1 - 0.2; x += 0.65) g.box(x, gr.y0, cz - 0.04, x + 0.08, gr.y1, cz + 0.04, { cell: T.tower, col: c });
    } else {
      g.box(cx - 0.1, gr.y0, gr.z0, cx + 0.1, gr.y0 + 0.12, gr.z1, { cell: T.tower, col: c });
      g.box(cx - 0.1, gr.y1 - 0.12, gr.z0, cx + 0.1, gr.y1, gr.z1, { cell: T.tower, col: c });
      for (let z = gr.z0 + 0.4; z < gr.z1 - 0.2; z += 0.65) g.box(cx - 0.04, gr.y0, z, cx + 0.04, gr.y1, z + 0.08, { cell: T.tower, col: c });
    }
  }

  // Rich 3D library props baked into static chunk meshes (zero runtime overhead).
  for (const pr of map.props) {
    const px = pr.x !== undefined ? pr.x : pr.x0, pz = pr.z !== undefined ? pr.z : pr.z0;
    const k = ch(px, pz), g = lit[k], f = glow[k];
    if (pr.t === "pillarTrim") {
      g.box(pr.x - 0.68, pr.y, pr.z - 0.68, pr.x + 0.68, pr.y + 0.35, pr.z + 0.68, { cell: T.wood, col: shade(0.85) });
      g.box(pr.x - 0.68, pr.c - 0.4, pr.z - 0.68, pr.x + 0.68, pr.c, pr.z + 0.68, { cell: T.wood, col: shade(0.85) });
    } else if (pr.t === "shelfCap") {
      g.box(pr.x - 0.08, pr.y, pr.z - 0.08, pr.x + pr.w + 0.08, pr.y + 0.16, pr.z + pr.d + 0.08, { cell: T.wood, col: shade(0.9) });
    } else if (pr.t === "table") {
      // Four legs + open books + green banker's lamp sitting flush on the 1.06 tabletop
      const y = pr.y;
      for (const lx of [0.15, 2.7]) for (const lz of [0.15, 2.7]) g.box(pr.x + lx, y, pr.z + lz, pr.x + lx + 0.15, y + 0.88, pr.z + lz + 0.15, { cell: T.wood, col: shade(0.8) });
      g.box(pr.x + 0.5, y + 1.06, pr.z + 0.6, pr.x + 1.0, y + 1.2, pr.z + 1.25, { cell: T.book, col: shade(1) });
      g.box(pr.x + 2.0, y + 1.06, pr.z + 1.7, pr.x + 2.45, y + 1.18, pr.z + 2.25, { cell: T.paper, col: shade(0.95) });
      g.box(pr.x + 1.4, y + 1.06, pr.z + 1.4, pr.x + 1.6, y + 1.44, pr.z + 1.6, { col: [0.55, 0.45, 0.18] });
      g.box(pr.x + 1.25, y + 1.41, pr.z + 1.32, pr.x + 1.75, y + 1.62, pr.z + 1.68, { col: [0.22, 0.85, 0.38], emi: 0.9, taper: 0.7 });
      f.card(pr.x + 1.5, y + 1.12, pr.z + 1.5, 1.4, 1.4, T.glow, [0.18, 0.55, 0.22], 1);
    } else if (pr.t === "catalog") {
      // Card catalog cabinet with front/back drawer grids from T.catalog
      g.box(pr.x - 0.04, pr.y, pr.z - 0.04, pr.x + 3.04, pr.y + 0.2, pr.z + 1.04, { cell: T.wood, col: shade(0.75) });
      g.quad([pr.x, pr.y + 0.2, pr.z + 1.02], [pr.x + 3, pr.y + 0.2, pr.z + 1.02], [pr.x + 3, pr.y + 2.0, pr.z + 1.02], [pr.x, pr.y + 2.0, pr.z + 1.02], T.catalog, shade(1.05));
      g.quad([pr.x + 3, pr.y + 0.2, pr.z - 0.02], [pr.x, pr.y + 0.2, pr.z - 0.02], [pr.x, pr.y + 2.0, pr.z - 0.02], [pr.x + 3, pr.y + 2.0, pr.z - 0.02], T.catalog, shade(1.05));
      g.box(pr.x - 0.08, pr.y + 2.0, pr.z - 0.08, pr.x + 3.08, pr.y + 2.16, pr.z + 1.08, { cell: T.wood, col: shade(0.9) });
    } else if (pr.t === "desk") {
      // Circulation desk counter + CRT computer terminal + keyboard
      g.box(pr.x - 0.08, pr.y + 0.5, pr.z - 0.08, pr.x + 3.08, pr.y + 0.95, pr.z + 1.08, { cell: T.panel, top: T.wood, col: shade(0.95) });
      // CRT monitor (uses T.crt!) facing +Z toward the entrance
      g.box(pr.x + 1.1, pr.y + 0.95, pr.z + 0.18, pr.x + 1.9, pr.y + 1.65, pr.z + 0.85, { cell: T.wall, front: T.crt, col: [0.9, 0.9, 0.85], emi: 0.35 });
      g.box(pr.x + 1.05, pr.y + 0.95, pr.z + 0.88, pr.x + 1.95, pr.y + 1.04, pr.z + 1.08, { cell: T.wall, col: [0.8, 0.8, 0.76] });
      f.card(pr.x + 1.5, pr.y + 0.95, pr.z + 0.95, 1.5, 1.5, T.glow, [0.22, 0.45, 0.32], 1);
      lights.push({ x: pr.x + 1.5, y: pr.y + 1.8, z: pr.z + 1.2, r: 0.35, g: 0.75, b: 0.52, rad: 8, flick: 0 });
    } else if (pr.t === "bridgeRail") {
      const c = shade(0.75);
      for (const ez of [pr.z0 + 0.06, pr.z1 - 0.14]) {
        g.box(pr.x0, pr.y + 0.7, ez, pr.x1, pr.y + 0.82, ez + 0.08, { cell: T.wood, col: c });
        for (let x = pr.x0 + 0.4; x < pr.x1; x += 2.2) g.box(x, pr.y, ez, x + 0.08, pr.y + 0.7, ez + 0.08, { cell: T.tower, col: c });
      }
    } else if (pr.t === "skylight") {
      // Glowing roof skylight frame letting warm library light bleed into the rainy night
      g.box(pr.x, pr.y, pr.z, pr.x + pr.w, pr.y + 0.45, pr.z + pr.d, { cell: T.tower, col: [0.45, 0.45, 0.5] });
      g.box(pr.x + 0.2, pr.y + 0.45, pr.z + 0.2, pr.x + pr.w - 0.2, pr.y + 1.05, pr.z + pr.d - 0.2, { cell: T.window, top: T.window, col: [1.0, 0.85, 0.55], emi: 0.85, taper: 0.55 });
      lights.push({ x: pr.x + pr.w / 2, y: pr.y + 1.8, z: pr.z + pr.d / 2, r: 0.95, g: 0.65, b: 0.32, rad: 14, flick: 0 });
    }
  }

  // Standing water: rippling sheet slightly below the dry floor around it.
  for (const [X, Z, y] of map.water) {
    rain[ch(X, Z)].quad([X, y, Z + SC], [X + SC, y, Z + SC], [X + SC, y, Z], [X, y, Z], T.white, th.water || [0.1, 0.3, 0.4], 1, [X / 6, X / 6 + 0.5, Z / 6, Z / 6 + 0.5]);
  }

  const out = (o, d) => { const n = NRM[o.n], k = d - o.hs; return [o.x + 0.5 + n[0] * k, o.z + n[1] * k]; };
  const wq = (g, o, y0, w, h, off, cell, col, emi, uv) => {
    const [cx, cz] = out(o, off), n = NRM[o.n], r = w / 2, a = [cx - n[1] * r, cz + n[0] * r], b = [cx + n[1] * r, cz - n[0] * r];
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], cell, col, emi, uv);
  };

  for (const o of map.objs) {
    if (!DECO[o.t]) continue;
    const k = ch(o.x, o.z), g = lit[k], f = glow[k], x = o.x, tall = o.c - o.f >= 8;
    if (o.t === "lamp") {
      const y = o.y, z = o.z, l = th.lamp, m = Math.max(l[0], l[1], l[2]);
      g.box(x + 0.48, y + 0.4, z - 0.02, x + 0.52, o.c, z + 0.02, { col: [0.05, 0.05, 0.05], skip: "td" });
      g.tube({ n: 8, y0: y - 0.15, y1: y + 0.2, r0: [0.18, 0.18], r1: [0.38, 0.38], c0: [x + 0.5, z], cell: T.globe, v1: 0.5, emi: 1, col: [l[0] / m, l[1] / m, l[2] / m], cap: "b" });
      g.tube({ n: 8, y0: y + 0.2, y1: y + 0.55, r0: [0.38, 0.38], r1: [0.18, 0.18], c0: [x + 0.5, z], cell: T.globe, v0: 0.5, emi: 1, col: [l[0] / m, l[1] / m, l[2] / m], cap: "t" });
      lights.push({ x: x + 0.5, y: y - 0.4, z, r: l[0], g: l[1], b: l[2], rad: 17, flick: 0 });
    } else if (o.t === "torch" && o.n < 0) {
      g.box(x + 0.44, o.f, o.z - 0.06, x + 0.56, o.f + 1.5, o.z + 0.06, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      f.quad([x + 0.1, o.f + 1.5, o.z], [x + 0.9, o.f + 1.5, o.z], [x + 0.9, o.f + 2.7, o.z], [x + 0.1, o.f + 2.7, o.z], T.flame, [1, 0.3, 0.16], 1);
      f.quad([x + 0.5, o.f + 1.5, o.z - 0.4], [x + 0.5, o.f + 1.5, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: x + 0.5, y: o.f + 2.2, z: o.z, r: 1.25, g: 0.2, b: 0.1, rad: 12, flick: 1 });
    } else if (o.n < 0) continue;
    else if (o.t === "win") {
      if (o.win) {
        // Real see-through exterior library window: recessed wood sill, lintel,
        // jamb trim, dark mullions, and subtle rain-streaked glass pane.
        const w = o.win, span = w.hw * 2 + 1, wh = w.y1 - w.y0, p = out(o, 1.5);
        const frameCol = shade(0.52), sillCol = shade(0.72), mulCol = shade(0.42);
        const xMin = w.tx ? w.wx - w.hw : w.wx, xMax = w.tx ? w.wx + w.hw + 1 : w.wx + 1;
        const zMin = w.tz ? w.wz - w.hw : w.wz, zMax = w.tz ? w.wz + w.hw + 1 : w.wz + 1;
        // Protruding carved wooden sill & top lintel
        const sx0 = w.tx ? xMin - 0.14 : xMin - 0.16, sx1 = w.tx ? xMax + 0.14 : xMax + 0.16;
        const sz0 = w.tz ? zMin - 0.14 : zMin - 0.16, sz1 = w.tz ? zMax + 0.14 : zMax + 0.16;
        g.box(sx0, w.y0 - 0.06, sz0, sx1, w.y0 + 0.14, sz1, { cell: T.wood, col: sillCol });
        g.box(sx0, w.y1 - 0.16, sz0, sx1, w.y1 + 0.06, sz1, { cell: T.wood, col: frameCol });
        // Side frame trim + centered gothic mullions
        const midX = (xMin + xMax) / 2, midZ = (zMin + zMax) / 2;
        const mThick = 0.09, mDepth = 0.14;
        if (w.tx) {
          g.box(xMin, w.y0 + 0.14, midZ - mDepth, xMin + 0.16, w.y1 - 0.16, midZ + mDepth, { cell: T.wood, col: frameCol });
          g.box(xMax - 0.16, w.y0 + 0.14, midZ - mDepth, xMax, w.y1 - 0.16, midZ + mDepth, { cell: T.wood, col: frameCol });
          const vBars = span >= 5 ? [xMin + span / 3, xMin + (span * 2) / 3] : [midX];
          for (const bx of vBars) g.box(bx - mThick * 0.6, w.y0 + 0.14, midZ - mDepth * 0.7, bx + mThick * 0.6, w.y1 - 0.16, midZ + mDepth * 0.7, { cell: T.wood, col: mulCol });
          const hBars = wh >= 6 ? [w.y0 + wh * 0.42, w.y0 + wh * 0.76] : [w.y0 + wh * 0.56];
          for (const by of hBars) g.box(xMin + 0.14, by - mThick * 0.6, midZ - mDepth * 0.7, xMax - 0.14, by + mThick * 0.6, midZ + mDepth * 0.7, { cell: T.wood, col: mulCol });
          rain[k].quad([xMin + 0.14, w.y0 + 0.14, midZ], [xMax - 0.14, w.y0 + 0.14, midZ], [xMax - 0.14, w.y1 - 0.14, midZ], [xMin + 0.14, w.y1 - 0.14, midZ], T.white, [0.11, 0.16, 0.30], 1, [xMin / 2.2, xMax / 2.2, w.y0 / 2.2, w.y1 / 2.2]);
        } else {
          g.box(midX - mDepth, w.y0 + 0.14, zMin, midX + mDepth, w.y1 - 0.16, zMin + 0.16, { cell: T.wood, col: frameCol });
          g.box(midX - mDepth, w.y0 + 0.14, zMax - 0.16, midX + mDepth, w.y1 - 0.16, zMax, { cell: T.wood, col: frameCol });
          const vBars = span >= 5 ? [zMin + span / 3, zMin + (span * 2) / 3] : [midZ];
          for (const bz of vBars) g.box(midX - mDepth * 0.7, w.y0 + 0.14, bz - mThick * 0.6, midX + mDepth * 0.7, w.y1 - 0.16, bz + mThick * 0.6, { cell: T.wood, col: mulCol });
          const hBars = wh >= 6 ? [w.y0 + wh * 0.42, w.y0 + wh * 0.76] : [w.y0 + wh * 0.56];
          for (const by of hBars) g.box(midX - mDepth * 0.7, by - mThick * 0.6, zMin + 0.14, midX + mDepth * 0.7, by + mThick * 0.6, zMax - 0.14, { cell: T.wood, col: mulCol });
          rain[k].quad([midX, w.y0 + 0.14, zMin + 0.14], [midX, w.y0 + 0.14, zMax - 0.14], [midX, w.y1 - 0.14, zMax - 0.14], [midX, w.y1 - 0.14, zMin + 0.14], T.white, [0.11, 0.16, 0.30], 1, [zMin / 2.2, zMax / 2.2, w.y0 / 2.2, w.y1 / 2.2]);
        }
        lights.push({ x: p[0], y: (w.y0 + w.y1) / 2, z: p[1], r: 0.16, g: 0.22, b: 0.48, rad: 12, flick: 0 });
      } else {
        const w = tall ? 3.4 : 2.4, h = tall ? 5.1 : 2.6, y = o.f + (tall ? 1.6 : 1.1), p = out(o, 1.5);
        wq(g, o, y, w, h, 0.02, T.window, [0.9, 0.9, 1], 0.85);
        wq(rain[k], o, y, w, h, 0.06, T.white, [0.5, 0.6, 0.9], 1, [x / 4, x / 4 + 1, y / 4, y / 4 + 1.5]);
        lights.push({ x: p[0], y: y + h / 2, z: p[1], r: 0.14, g: 0.18, b: 0.42, rad: 11, flick: 0 });
      }
    } else if (o.t === "poster") {
      // Framed Dewey Decimal poster (uses T.poster!)
      wq(g, o, o.f + 1.35, 1.3, 1.75, 0.04, T.wood, shade(0.55));
      wq(g, o, o.f + 1.43, 1.14, 1.58, 0.07, T.poster, [0.95, 0.92, 0.88], 0.2);
    } else if (o.t === "torch") {
      const p = out(o, 0.3), q = out(o, 1.2), y = o.f + 2;
      g.box(p[0] - 0.1, y - 0.5, p[1] - 0.1, p[0] + 0.1, y + 0.1, p[1] + 0.1, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      f.quad([p[0] - 0.4, y, p[1]], [p[0] + 0.4, y, p[1]], [p[0] + 0.4, y + 1.2, p[1]], [p[0] - 0.4, y + 1.2, p[1]], T.flame, [1, 0.3, 0.16], 1);
      f.quad([p[0], y, p[1] - 0.4], [p[0], y, p[1] + 0.4], [p[0], y + 1.2, p[1] + 0.4], [p[0], y + 1.2, p[1] - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: q[0], y: y + 0.6, z: q[1], r: 1.25, g: 0.2, b: 0.1, rad: 12, flick: 1 });
    } else if (o.t === "banner") {
      const h = Math.min(4, o.c - o.f - 1.2);
      wq(g, o, o.f + 1, 1.6, h, 0.06, T.robe, [0.9, 0.5, 0.5]);
      wq(g, o, o.f + 1 + h * 0.45, 1.3, 1.3, 0.1, T.sigil, [0.02, 0, 0], 1);
    } else if (o.t === "sign") {
      const c = SIGN_COL[o.c], p = out(o, 1.5);
      wq(f, o, o.f + 2.5, 3.2, 0.8, 0.12, T["sign" + o.i], c, 1);
      wq(f, o, o.f + 1.7, 5, 2.4, 0.14, T.glow, [c[0] * 0.32, c[1] * 0.32, c[2] * 0.32], 1);
      lights.push({ x: p[0], y: o.f + 2.9, z: p[1], r: c[0] * 0.95, g: c[1] * 0.95, b: c[2] * 0.95, rad: 11, flick: o.c === 0 ? 1 : 0 });
    }
  }

  for (let i = 0; i < nChunks; i++) {
    if (!lit[i].empty) group.add(new THREE.Mesh(lit[i].build(), LIT));
    if (!rain[i].empty) group.add(new THREE.Mesh(rain[i].build(), rainMat));
    if (!glow[i].empty) group.add(new THREE.Mesh(glow[i].build(), flameMat));
  }
  if (th.rain) rainOver(group, W, D, 1400, fallMat);

  let blink = null, exterior = null;
  if (sky) {
    // Seamless 16-sided skyline cylinder around the roof (no harsh box corners).
    const g = new Geo(), up = part(T.skyline, 0, 0, 1, 0.03), C = [0.78, 0.78, 0.88];
    const cx = W / 2, cz = D / 2, R = 64, segs = 16;
    for (let i = 0; i < segs; i++) {
      const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
      const p0 = [cx + Math.sin(a0) * R, cz + Math.cos(a0) * R], p1 = [cx + Math.sin(a1) * R, cz + Math.cos(a1) * R];
      const p = (q, y) => [q[0], y, q[1]];
      g.quad(p(p1, -6), p(p0, -6), p(p0, 10), p(p1, 10), T.skyline, C, 1);
      g.quad(p(p1, 10), p(p0, 10), p(p0, 52), p(p1, 52), up, C, 1);
      g.quad(p(p1, -40), p(p0, -40), p(p0, -6), p(p1, -6), T.white, [0.01, 0.01, 0.02], 1);
    }
    // The Rainy City red-and-white radio tower with its blinking beacon.
    for (let s = 0; s < 7; s++) {
      const w0 = 1.6 - s * 0.2, w1 = 1.6 - (s + 1) * 0.2, y0 = -8 + s * 4.6;
      g.box(46 - w0 / 2, y0, -14 - w0 / 2, 46 + w0 / 2, y0 + 4.6, -14 + w0 / 2, { taper: w1 / w0, cell: T.tower, col: s & 1 ? [0.75, 0.75, 0.78] : [0.8, 0.12, 0.1], emi: 0.5, skip: "d" });
    }
    group.add(new THREE.Mesh(g.build(), LIT));
    const bg = new Geo();
    bg.quad([44.3, 23.6, -14], [47.7, 23.6, -14], [47.7, 27, -14], [44.3, 27, -14], T.glow, [1, 0.1, 0.06], 1);
    bg.quad([46, 23.6, -15.7], [46, 23.6, -12.3], [46, 27, -12.3], [46, 27, -15.7], T.glow, [1, 0.1, 0.06], 1);
    blink = new THREE.Mesh(bg.build(), flameMat); group.add(blink);
    rainOver(group, W, D, 900, fallMat);
    exterior = buildRoofLightning(group, W, D);
  } else if (map.hasExt) {
    exterior = buildExterior(group, map, L.theme);
  }
  return { group, lights, blink, exterior, theme: th };
}
