// The library. A hub, the Main Library, with three corrupted wings off it
// and the roof above. Each place is drawn as a floor plan, one character to
// a square, and raised into blocks: every square is SC blocks across, x runs
// across the plan, z runs down it, and y is up. A kind character says what
// sort of room a square belongs to; how high its floor stands comes from a
// separate list of levels and stairs; any other character is furniture or a
// thing standing there.

import { THREE, T, Geo, makeMat, rainTex, LIT, rng, tileOf, part } from "./gfx.js";

export const EMPTY = 0, WALL = 1, BOOK = 2, ONEWAY = 3, SPIKE = 4;
const BRICK = 5, STONE = 6, PLASTER = 7, EVIL = 8, METAL = 9, CARPET = 10, PARQUET = 11, CONCRETE = 12, TILES = 13, CEIL = 14, PANEL = 16, FLESH = 17;
export const isSolid = (c) => c !== EMPTY && c !== ONEWAY && c !== SPIKE;
// Every square of a plan is this many blocks across, so even a passage one
// square wide has room for Lisa, a fight and the camera.
export const SC = 3;

// What a kind of room is lined with: walls, floor, ceiling.
const STY = {
  lib: [BOOK, CARPET, CEIL], hall: [PANEL, PARQUET, CEIL], off: [PLASTER, TILES, PLASTER], vent: [METAL, METAL, METAL],
  crypt: [STONE, CONCRETE, STONE], brick: [BRICK, CONCRETE, BRICK], evil: [EVIL, CARPET, STONE], flesh: [FLESH, CONCRETE, FLESH],
};
// Kinds: [height of the room above its floor, style, extras]. A height of -1
// means the ceiling is the map's high ceiling wherever the floor is, which
// is what lets a balcony and the hall below it share one space.
const KIND = {
  ".": [5, "hall"], ",": [4, "off"], ":": [8, "lib"], ";": [-1, "lib"], "=": [2, "vent"],
  "^": [-1, "lib", { spike: 1, drop: 2 }], "~": [8, "lib", { water: 1, drop: 1 }],
  "k": [4, "brick"], "o": [5, "crypt"], "O": [-1, "crypt"], "e": [10, "evil"], "f": [5, "flesh"],
};
// Furniture, built from blocks inside its square: a pillar, a bookcase lying
// either way, a pile of crates, a table.
const FURN = { P: 1, B: 1, b: 1, "%": 1, "+": 1 };
// Things every place has. A place adds its own notes, puzzles, doors and signs.
const OL = {
  S: ["start"], L: ["lamp"], T: ["torch"], c: ["cultist"], a: ["acolyte"], i: ["imp"], t: ["thing"],
  d: ["drink"], g: ["treasure"], r: ["tome", { id: "ray" }], s: ["tome", { id: "storm" }], w: ["tome", { id: "frost" }], K: ["check"], W: ["win"], Y: ["banner"], F: ["flame"], "?": ["secret", {}, "."],
};
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2];

class MapB {
  constructor(w, h, d, sky) { this.w = w; this.h = h; this.d = d; this.g = new Uint8Array(w * h * d); this.objs = []; this.sky = sky; this.warps = []; this.seq = null; this.water = []; }
  r(x, y, w, h, c, z0 = 0, z1 = this.d) {
    for (let j = y; j < y + h; j++) for (let k = z0; k < z1; k++) for (let i = x; i < x + w; i++) this.g[i + this.w * (k + this.d * j)] = c;
    return this;
  }
  plat(x, top, w, z0, z1) { return this.r(x, top - 1, w, 1, ONEWAY, z0, z1); }
  o(t, x, y, extra) { this.objs.push({ t, x, y, z: this.d / 2, n: -1, ...extra }); return this; }
}

// Raises a floor plan into a map.
//   things: this place's own object characters, each [type, fields, kind to stand on if no neighbour will do]
//   o.id: a short name, used to tell this place's hidden rooms from another's
//   o.base: the floor level of any square not mentioned below; o.h: how tall the map is; o.sky: its high ceiling
//   o.levels: [x0, z0, x1, z1, level] rectangles of squares at another floor level
//   o.stairs: [x0, z0, x1, z1, level, dir] a flight climbing one block a square from `level`, toward n, s, e or w
function plan(rows, things, o) {
  const PW = rows[0].length, PD = rows.length, W = PW * SC, D = PD * SC, H = o.h, m = new MapB(W, H, D, false), all = { ...OL, ...things };
  const kind = new Array(PW * PD).fill(null), lv = new Int16Array(PW * PD).fill(o.base), pend = [];
  for (const [x0, z0, x1, z1, L] of o.levels || []) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) lv[x + z * PW] = L;
  for (const [x0, z0, x1, z1, L, dir] of o.stairs || []) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    lv[x + z * PW] = L + (dir === "e" ? x - x0 + 1 : dir === "w" ? x1 - x + 1 : dir === "s" ? z - z0 + 1 : z1 - z + 1);
  }
  rows.forEach((row, z) => {
    if (row.length !== PW) throw new Error(`${o.id}: row ${z} is ${row.length} wide, not ${PW}`);
    for (let x = 0; x < PW; x++) {
      const ch = row[x];
      if (ch === "#") continue;
      if (KIND[ch]) kind[x + z * PW] = KIND[ch]; else if (FURN[ch] || all[ch]) pend.push([x, z, ch]); else throw new Error(`${o.id}: unknown '${ch}' at ${x},${z}`);
    }
  });
  const at = (x, z) => (x < 0 || z < 0 || x >= PW || z >= PD ? null : kind[x + z * PW]);
  // Furniture and things belong to the room of the square beside them, and keep off hazards if they can.
  for (const [x, z, ch] of pend) {
    let k = !FURN[ch] && all[ch][2] ? KIND[all[ch][2]] : null;
    for (let pass = 0; pass < 2 && !k; pass++) for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) { const c = at(x + dx, z + dz); if (c && (pass || !c[2])) { k = c; break; } }
    if (!k) throw new Error(`${o.id}: nothing for '${ch}' to stand on at ${x},${z}`);
    kind[x + z * PW] = k;
  }
  const floorOf = (i) => lv[i] - ((kind[i][2] && kind[i][2].drop) || 0), ceilOf = (i) => Math.min(H - 1, kind[i][0] < 0 ? o.sky : lv[i] + kind[i][0]);
  for (let z = 0; z < PD; z++) for (let x = 0; x < PW; x++) {
    const i = x + z * PW, k = kind[i], X = x * SC, Z = z * SC;
    if (k) {
      const st = STY[k[1]], f = floorOf(i), c = ceilOf(i), ex = k[2] || {};
      m.r(X, 0, SC, f, st[1], Z, Z + SC).r(X, c, SC, H - c, st[2], Z, Z + SC);
      if (ex.spike) m.r(X, f, SC, 1, SPIKE, Z, Z + SC);
      if (ex.water) m.water.push([X, Z, f + 0.72]);
    } else {
      // Solid rock takes the wall of whatever room it faces.
      let mat = WALL;
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = at(x + dx, z + dz); if (c) { mat = STY[c[1]][0]; break; } }
      m.r(X, 0, SC, H, mat, Z, Z + SC);
    }
  }
  let secrets = 0;
  for (const [x, z, ch] of pend) {
    const i = x + z * PW, f = floorOf(i), c = ceilOf(i), X = x * SC, Z = z * SC;
    if (FURN[ch]) {
      if (ch === "P") m.r(X + 1, f, 1, c - f, STY[kind[i][1]][0], Z + 1, Z + 2);
      else if (ch === "B") m.r(X, f, 3, 3, BOOK, Z + 1, Z + 2);
      else if (ch === "b") m.r(X + 1, f, 1, 3, BOOK, Z, Z + 3);
      else if (ch === "%") m.r(X, f, 2, 2, PANEL, Z, Z + 2).r(X + 2, f, 1, 1, PANEL, Z + 1, Z + 2);
      else m.r(X, f + 1, 3, 1, ONEWAY, Z, Z + 3);
      continue;
    }
    const [type, fields] = all[ch];
    // Which wall it is against, if any: 0 the wall at lower z, 1 higher z, 2 lower x, 3 higher x.
    let n = -1;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dz], q) => { const j = x + dx + (z + dz) * PW, t = at(x + dx, z + dz); if (!t || floorOf(j) >= f + 3) { n = q; return true; } return false; });
    const y = type === "lamp" ? Math.min(c - 1.2, f + 5.5) : type === "acolyte" ? Math.min(f + 2, c - 2.4) : type === "imp" ? Math.min(f + 4, c - 1.2) : type === "sw" ? f + 1.2 : f;
    // Most things stand in the middle of their square. x is half a block short
    // of the middle, because the game adds that half when it spawns them.
    const ob = { t: type, x: X + SC / 2 - 0.5, y, z: Z + SC / 2, n, f, c, hs: SC / 2, ...fields };
    if (n >= 0 && ob.face === undefined) ob.face = YAW[n];
    // A seal, a hidden door or a fire fills its whole square.
    if (type === "door" || type === "secret") Object.assign(ob, { x: X, z: Z + 0.5, w: SC, h: c - f, z0: Z, z1: Z + SC });
    if (type === "secret") ob.flag = `sec_${o.id}_${secrets++}`;
    if (type === "flame") { ob.w = SC; ob.h = Math.min(c - f, 6); }
    m.objs.push(ob);
  }
  m.secrets = secrets;
  // cf and cc: the standing height and the ceiling of every block column, -1
  // where nothing can stand. Read off the blocks, so furniture counts. The test bots use these.
  m.cf = new Int8Array(W * D).fill(-1); m.cc = new Int8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = ((x / SC) | 0) + ((z / SC) | 0) * PW;
    if (!kind[i]) continue;
    const c = ceilOf(i);
    let y = floorOf(i);
    while (y < c && isSolid(m.g[x + W * (z + D * y)])) y++;
    if (y < c) { m.cf[x + z * W] = y; m.cc[x + z * W] = c; }
  }
  return m;
}

const hint = (text, need) => ["hint", need ? { text, need } : { text }];
const sign = (i, c) => ["sign", { i, c }];
const door = (flag) => ["door", { flag }];
const exit = (to) => ["exit", { to }, "."];

// Each place has its own light. tint colours every wall, floor and ceiling,
// which is most of what makes a wing look burnt, drowned or overgrown; lamp
// is the colour its lamps burn.
const THEMES = {
  hub: { amb: [0.27, 0.24, 0.32], fog: [0.02, 0.015, 0.05], fogD: [12, 52], tint: [1, 1, 1], lamp: [1.05, 0.66, 0.26] },
  burnt: { amb: [0.24, 0.1, 0.07], fog: [0.07, 0.015, 0.0], fogD: [9, 44], tint: [0.62, 0.36, 0.28], lamp: [1.3, 0.42, 0.1], ember: 1 },
  drowned: { amb: [0.08, 0.17, 0.24], fog: [0.0, 0.035, 0.06], fogD: [9, 44], tint: [0.5, 0.82, 1], lamp: [0.45, 0.85, 1.1], rain: 1, water: [0.1, 0.32, 0.4] },
  grown: { amb: [0.1, 0.2, 0.09], fog: [0.01, 0.045, 0.01], fogD: [8, 40], tint: [0.62, 1, 0.5], lamp: [0.75, 1.05, 0.25] },
  roof: { amb: [0.26, 0.27, 0.42], fog: [0.07, 0.05, 0.13], fogD: [22, 90], tint: [1, 1, 1], lamp: [1, 0.66, 0.26], solid: T.roofBig, top: T.roofBig, under: T.roofBig },
};

// The Main Library: a tall atrium with a mezzanine round two sides, an office
// with something behind its wall, and four sealed ways out.
function hub() {
  const m = plan([
    "##############################",
    "#;;;;;;;;c;;;;;a;;;;;i;;;;;H4#",
    "#;;;L;;;;;;;;;;;;;;;;;;L;;;;##",
    "#;;;;;;;;;;;;;;;;;;;;;c;;;;r;#",
    "#####;;;P;;;;;L;;;;;P;;;;;;;;#",
    "#,n,#;;;;;t;;;;;;;;;;;;;;;;L;#",
    "#,d,.;;;;;;;;;%%s;;i;;;;;;;;;#",
    "#?###;;;L;;;;;p;;;;;;L;;;;;;;#",
    "#g###;;;c;;;;;;;;c;;;;;;;;a;;#",
    "#####;;;;;BBB;;;;BBB;;;;;;;;;#",
    "#1A..;;;;;L;;;;K;;;L;;;;;;;;;#",
    "#.A..;;;;;BBB;;;;BBB;;;;;;;;;#",
    "#####;;;;L;;;;;;c;;;;;L;;;;w;#",
    "#3E..;;;P;;+;;;;;;+;;P;;;.D.2#",
    "#.E..;;;c;;;;;;;;;;;c;;;;.D..#",
    "#####;W;;;W;;;;;;;W;;;W;;#####",
    "#############....#############",
    "#############.hS.#############",
    "#############....#############",
    "##############################",
  ], {
    S: ["start", { face: Math.PI }],
    h: hint("WASD or the arrows to run. Space to jump. Click the picture and move the mouse to look around."),
    n: ["note", { text: "catalogNote" }], p: ["puzzle", { id: "catalog" }], g: ["treasure", {}, ","],
    A: door("catalog"), D: door("has_book"), E: door("has_charm"), H: door("has_cloak"),
    1: exit(1), 2: exit(2), 3: exit(3), 4: exit(4),
  }, {
    id: "hub", base: 6, h: 24, sky: 21,
    levels: [[1, 1, 28, 3, 10], [25, 4, 28, 12, 10], [1, 13, 2, 14, 3]],
    stairs: [[5, 4, 6, 7, 6, "n"], [3, 13, 4, 14, 3, "e"]],
  });
  return { name: "The Main Library", theme: "hub", map: m };
}

// The Burnt Wing. The floor of the reading hall has gone through into
// embers; what is left of it winds across to the stairs, and the gallery
// above leads to the vault where the book is.
function burnt() {
  const m = plan([
    "############################",
    "############################",
    "#:::#;;c;;;;i;;;;;;;########",
    "#:I:.;;;;L;;;;a;;L;r########",
    "#:j:#^^^^^^^^^^^#;a;########",
    "##:##^^;w;^^^^^^#;;;########",
    "##.##^^;n;^g^^^i#;;;########",
    "##.##^^;;;^^^^^^#;;;########",
    "##.##^^^;^^^^^^^#;;;########",
    "#0...;;;;^^^^^^^^MMM#,,,,,##",
    "#.L.c;;;;^^i^^^^^;;;.,,a,,##",
    "####^^^;^^^^^^^^^;t;#,,D,,##",
    "####^^^;;;;c;;;c;;;;########",
    "####^^^^^^^^^^^^^;;;########",
    "####^^^^^^i^^^^^^;p;?gd#####",
    "####^^^^^^^^^^^^^;L;########",
    "####^^^^^^^^^^^^^;;t########",
    "############################",
  ], {
    0: exit(0), M: door("moons"), p: ["puzzle", { id: "moons" }], n: ["note", { text: "moonNote" }], D: ["drink", { lock: "moons" }],
    I: ["item", { id: "book" }], g: ["treasure", {}, ";"], d: ["drink", {}, ","],
    j: hint("C or K: magic missile. It bends toward whatever is in front of you.", "book"),
  }, {
    id: "burnt", base: 6, h: 22, sky: 19,
    levels: [[5, 2, 19, 3, 11], [1, 2, 4, 4, 11]],
    stairs: [[17, 4, 19, 8, 6, "n"]],
  });
  return { name: "The Burnt Wing", theme: "burnt", map: m };
}

// The stacks that fold over on themselves, in the Drowned Wing. Each way out
// of the middle room runs round a corner and is joined, without a seam, to
// the way in on the opposite side: leave by the east stairs and you come
// back in from the west, one flight higher than you can possibly be. The
// second half of each corridor is built twice, once at each end, so the join
// cannot be seen.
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

function drowned() {
  const bx = 8, bz = 11;
  const left = (i) => (i < 6 ? "#..#####" : i === 6 ? "#..=====" : "########");
  const hall = ["#;;;;a;#", "#;L;;;;#", "#;;;;P;#", ".;;U;;;#", "#w;;;;;#", "#;P;;I;#", "#;;;;L;#", "#;;d;;;#", "#####?##", "#####g##"];
  const right = (i) => (i < 6 ? "####.###" : i === 6 ? "####H###" : hall[i - 7]);
  const m = plan([
    "##################################",
    "####~~~~B~~~a~~###################",
    "#gd?~::~~~~~:z~####,,,,,,#########",
    "####~::~~+~~t:~####,,p,,,#########",
    "#0..:::::::~~~:A...,,,,,,C..######",
    "#.L.::c::~~~~~:A...,D,G,,C..######",
    "####~~~~~~~i~~~####,s,L,,#..######",
    "####~B~~~:c~~~~####,,,c,,#..######",
    "##########################..######",
    "#.....L.....c...Li..a...K......###",
    "#..###########################.###",
    ...FOLD.map((row, i) => left(i) + row + right(i)),
    "##################################",
  ], {
    0: exit(0), A: door("sw3"), z: ["sw", { flag: "sw3" }, ":"], C: door("candles"), p: ["puzzle", { id: "candles" }],
    D: ["drink", { lock: "candles" }], G: ["treasure", { lock: "candles" }], g: ["treasure", {}, ","], d: ["drink", {}, ","],
    U: ["brute", { flag: "brute3" }], I: ["item", { id: "charm", lock: "brute3" }], H: door("has_charm"),
    n: ["note", { text: "stacksNote" }], Z: door("stacks"),
  }, {
    id: "drowned", base: 6, h: 22, sky: 18,
    levels: [
      [1, 16, 2, 17, 11], [3, 17, 7, 17, 11], [bx, bz + 6, bx + 5, bz + 6, 11],
      [bx + 13, bz + 8, bx + 13, bz + 8, 7], [bx + 14, bz + 8, bx + 14, bz + 8, 8], [bx + 15, bz + 8, bx + 16, bz + 8, 9],
      [bx + 16, bz + 1, bx + 16, bz + 7, 9], [bx + 17, bz + 1, bx + 17, bz + 1, 9],
    ],
    stairs: [[1, 11, 2, 15, 6, "s"]],
  });
  // Where each corridor is joined to its twin: crossing the plane `p` on axis
  // `ax` in direction `s`, inside the box, moves Lisa by d. Given in plan
  // squares and turned into blocks here.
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

// The Overgrown Archive, under the library. A cavern of terraces goes down
// to a chapel and a pit; the way back up is a passage full of fire.
function grown() {
  const m = plan([
    "############################",
    "#######OOOcOOOOOiOOO########",
    "#######OOOOPOOOOtOOO#eeeae##",
    "#0..kkkOOOOOOOOOOOOO.eepee##",
    "#.T.kkkOOtOOOOPOOOOO#eeLee##",
    "#.##?##OOOOOOOcOOOiO#eYece##",
    "#.#gd##OPOOOOnOOOOOO###R####",
    "#.#####OOOOOcOOOaOOO#OsOOO##",
    "#.#####OOOOLOOrOOOcO#OOTOO##",
    "#.###################OOUOO##",
    "#c###################OOOOO##",
    "#.###################OGOOt##",
    "#.###################OOdOO##",
    "#.#####################.####",
    "#.kkFkkFkkFkikkkkkkkH,,I,,##",
    "#####################,,h,,##",
    "############################",
  ], {
    0: exit(0), n: ["note", { text: "ringNote" }], p: ["puzzle", { id: "rings" }], R: door("rings"), I: ["item", { id: "cloak" }], H: door("has_cloak"),
    U: ["brute", { flag: "brute4" }], G: ["treasure", { lock: "brute4" }], g: ["treasure", {}, "k"], d: ["drink", {}, "k"],
    h: hint("V or I: the cloak of darkness. While it holds, nothing can touch you, fire included.", "cloak"),
  }, {
    id: "grown", base: 9, h: 20, sky: 16,
    levels: [[9, 1, 10, 8, 8], [11, 1, 12, 8, 7], [13, 1, 14, 8, 6], [15, 1, 16, 8, 5], [17, 1, 18, 8, 4], [19, 1, 25, 15, 3], [1, 5, 12, 14, 9], [3, 6, 4, 6, 9]],
    stairs: [[13, 14, 18, 14, 3, "w"]],
  });
  return { name: "The Overgrown Archive", theme: "grown", map: m };
}

function roof() {
  const m = new MapB(60, 24, 24, true);
  m.r(0, 0, 60, 3, WALL).r(0, 3, 60, 1, WALL, 0, 1).r(0, 3, 60, 1, WALL, 23, 24).r(0, 3, 1, 1, WALL).r(59, 3, 1, 1, WALL);
  m.o("start", 6, 3).plat(11, 6, 6, 9, 15).plat(43, 6, 6, 9, 15).plat(22, 8, 16, 9, 15).plat(27, 6, 6, 3, 7).plat(27, 6, 6, 17, 21);
  m.o("tome", 14, 6, { id: "storm" }).o("tome", 46, 6, { id: "frost" }).o("tome", 30, 3, { id: "ray", z: 19 });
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

// The loose books lying about the library. Each holds one spell and a few
// castings of it; she carries one at a time and it goes off on the cast key.
export const SPELLS = {
  ray: { name: "Purple Ray", n: 3, col: [0.8, 0.3, 1], text: "A purple ray. It goes through everything in a line." },
  storm: { name: "Chain Lightning", n: 3, col: [1, 0.95, 0.35], text: "Chain lightning. It finds up to four of them at once." },
  frost: { name: "Hoarfrost", n: 2, col: [0.55, 1, 0.9], text: "Hoarfrost. Everything near you stops where it stands." },
};

export const DECO = { win: 1, torch: 1, lamp: 1, banner: 1, sign: 1 };
const SIGN_COL = [[1, 0.1, 0.06], [1, 0.85, 0.5], [0.3, 1, 0.45]];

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

// Rain, as a volume of falling streaks over the whole map. Used on the roof,
// and indoors in the wing where the weather has come through.
function rainOver(group, W, D, n, fallMat) {
  const r = rng(9), rg = new Geo();
  for (let i = 0; i < n; i++) {
    const x = -6 + r() * (W + 12), y = r() * 26, z = -6 + r() * (D + 12), c = [0.3, 0.36, 0.55];
    if (i & 1) rg.quad([x, y, z], [x + 0.04, y, z], [x + 0.04, y + 0.7, z], [x, y + 0.7, z], T.white, c, 1);
    else rg.quad([x, y, z], [x, y, z + 0.04], [x, y + 0.7, z + 0.04], [x, y + 0.7, z], T.white, c, 1);
  }
  const rm = new THREE.Mesh(rg.build(), fallMat); rm.frustumCulled = false; group.add(rm);
}

// Turns a level into meshes, cut into chunks sixteen blocks square so the
// renderer can drop the ones that are out of sight.
export function buildLevel(L) {
  const { map } = L, { w: W, h: H, d: D, g: G } = map, th = THEMES[L.theme], sky = !!map.sky, tint = th.tint;
  const { rainMat, flameMat, fallMat } = decoMats();
  const group = new THREE.Group(), lights = [];
  const vox = (x, y, z) => G[x + W * (z + D * y)];
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  // A face is drawn only where it meets air that Lisa could be standing in.
  const open = (x, y, z) => (inside(x, y, z) ? !isSolid(vox(x, y, z)) : sky && y >= H);
  const nx = Math.ceil(W / 16), nChunks = nx * Math.ceil(D / 16);
  const lit = [], glow = [], rain = [];
  for (let i = 0; i < nChunks; i++) { lit.push(new Geo()); glow.push(new Geo()); rain.push(new Geo()); }
  const ch = (x, z) => Math.max(0, Math.min(nx - 1, x >> 4)) + nx * Math.max(0, Math.min(nChunks / nx - 1, z >> 4));
  // What each kind of block shows on its sides, top and underside.
  const MAT = {
    [WALL]: [th.solid || T.panel, th.top || T.carpet, th.under || T.ceiling], [BOOK]: [T.shelf, T.wood, T.wood], [BRICK]: [T.brickBig, T.concrete, T.brickBig],
    [STONE]: [T.stoneBig, T.concrete, T.stoneBig], [PLASTER]: [T.wall, T.wall, T.wall], [EVIL]: [T.shelfEvil, T.wood, T.wood],
    [METAL]: [T.tower, T.tower, T.tower], [CARPET]: [T.panel, T.carpet, T.panel], [PARQUET]: [T.panel, T.parquet, T.ceiling],
    [CONCRETE]: [T.stoneBig, T.concrete, T.stone], [TILES]: [T.wall, T.tiles, T.wall], [CEIL]: [T.panel, T.wood, T.ceiling], [PANEL]: [T.panel, T.wood, T.ceiling],
    [FLESH]: [T.flesh, T.flesh, T.flesh],
  };
  // A big photograph is spread over several tiles; a one-cell texture repeats.
  const at = (cell, u, v) => (cell[2] > 1 ? tileOf(cell, u, v) : cell);
  const shade = (k) => [tint[0] * k, tint[1] * k, tint[2] * k];

  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = vox(x, y, z);
    if (c === EMPTY) continue;
    const g = lit[ch(x, z)];
    if (c === ONEWAY) {
      const same = (dx, dz) => inside(x + dx, y, z + dz) && vox(x + dx, y, z + dz) === ONEWAY;
      g.box(x, y + 0.78, z, x + 1, y + 1, z + 1, { cell: T.wood, col: shade(1), skip: (same(-1, 0) ? "l" : "") + (same(1, 0) ? "r" : "") + (same(0, 1) ? "f" : "") + (same(0, -1) ? "b" : "") });
    } else if (c === SPIKE) {
      if (th.ember) {
        // In the Burnt Wing the hazard is the floor itself, still alight.
        const f = glow[ch(x, z)], h = 0.5 + (hash(x, z) % 5) * 0.12, a = x + 0.5, b = z + 0.5;
        f.quad([a - 0.4, y, b], [a + 0.4, y, b], [a + 0.4, y + h, b], [a - 0.4, y + h, b], T.flame, [1, 0.32, 0.08], 1);
        f.quad([a, y, b - 0.4], [a, y, b + 0.4], [a, y + h, b + 0.4], [a, y + h, b - 0.4], T.flame, [1, 0.2, 0.06], 1);
        g.quad([x, y + 0.04, z + 1], [x + 1, y + 0.04, z + 1], [x + 1, y + 0.04, z], [x, y + 0.04, z], T.glow, [0.9, 0.22, 0.04], 1);
      } else for (let k = 0; k < 2; k++) g.tube({ n: 4, y0: y, y1: y + 0.8, r0: [0.2, 0.2], r1: [0.01, 0.01], c0: [x + 0.28 + k * 0.44, z + 0.3 + k * 0.4], cell: T.tower, col: [0.9, 0.3, 0.3] });
    } else {
      const m = MAT[c], k = c === METAL ? 0.6 : 0.9, S = shade(k), X = x + 1, Y = y + 1, Z = z + 1;
      // u is the coordinate that runs left to right across the face as seen from outside.
      const side = (u) => at(m[0], u, y);
      if (open(x, y, z + 1)) g.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], side(x), S);
      if (open(x, y, z - 1)) g.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], side(-x - 1), S);
      if (open(x + 1, y, z)) g.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], side(-z - 1), S);
      if (open(x - 1, y, z)) g.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], side(z), S);
      if (open(x, y + 1, z)) g.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], at(m[1], x, z), shade(k / 0.9));
      if (open(x, y - 1, z)) g.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], at(m[2], x, z), shade(k * 0.88));
    }
  }

  // Standing water: a rippling sheet a little below the dry floor round it.
  for (const [X, Z, y] of map.water) {
    rain[ch(X, Z)].quad([X, y, Z + SC], [X + SC, y, Z + SC], [X + SC, y, Z], [X, y, Z], T.white, th.water || [0.1, 0.3, 0.4], 1, [X / 6, X / 6 + 0.5, Z / 6, Z / 6 + 0.5]);
  }

  // The middle of the wall an object is against, moved `d` out into the room.
  const NRM = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const out = (o, d) => { const n = NRM[o.n], k = d - o.hs; return [o.x + 0.5 + n[0] * k, o.z + n[1] * k]; };
  // A rectangle on that wall: w wide, centred, `off` out from it, wound to face the room.
  const wq = (g, o, y0, w, h, off, cell, col, emi, uv) => {
    const [cx, cz] = out(o, off), n = NRM[o.n], r = w / 2, a = [cx - n[1] * r, cz + n[0] * r], b = [cx + n[1] * r, cz - n[0] * r];
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], cell, col, emi, uv);
  };

  for (const o of map.objs) {
    if (!DECO[o.t]) continue;
    const k = ch(o.x, o.z), g = lit[k], f = glow[k], x = o.x, tall = o.c - o.f >= 8;
    if (o.t === "lamp") {
      // A globe on a cord. Its colour belongs to the place.
      const y = o.y, z = o.z, l = th.lamp, m = Math.max(l[0], l[1], l[2]);
      g.box(x + 0.48, y + 0.4, z - 0.02, x + 0.52, o.c, z + 0.02, { col: [0.05, 0.05, 0.05], skip: "td" });
      g.tube({ n: 8, y0: y - 0.15, y1: y + 0.2, r0: [0.18, 0.18], r1: [0.38, 0.38], c0: [x + 0.5, z], cell: T.globe, v1: 0.5, emi: 1, col: [l[0] / m, l[1] / m, l[2] / m], cap: "b" });
      g.tube({ n: 8, y0: y + 0.2, y1: y + 0.55, r0: [0.38, 0.38], r1: [0.18, 0.18], c0: [x + 0.5, z], cell: T.globe, v0: 0.5, emi: 1, col: [l[0] / m, l[1] / m, l[2] / m], cap: "t" });
      lights.push({ x: x + 0.5, y: y - 0.4, z, r: l[0], g: l[1], b: l[2], rad: 16, flick: 0 });
    } else if (o.t === "torch" && o.n < 0) {
      // Away from any wall a torch is a brazier on a pole.
      g.box(x + 0.44, o.f, o.z - 0.06, x + 0.56, o.f + 1.5, o.z + 0.06, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      f.quad([x + 0.1, o.f + 1.5, o.z], [x + 0.9, o.f + 1.5, o.z], [x + 0.9, o.f + 2.7, o.z], [x + 0.1, o.f + 2.7, o.z], T.flame, [1, 0.3, 0.16], 1);
      f.quad([x + 0.5, o.f + 1.5, o.z - 0.4], [x + 0.5, o.f + 1.5, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: x + 0.5, y: o.f + 2.2, z: o.z, r: 1.25, g: 0.2, b: 0.1, rad: 12, flick: 1 });
    } else if (o.n < 0) continue;
    else if (o.t === "win") {
      const w = tall ? 3.4 : 2.4, h = tall ? 5.1 : 2.6, y = o.f + (tall ? 1.6 : 1.1), p = out(o, 1.5);
      wq(g, o, y, w, h, 0.02, T.window, [0.9, 0.9, 1], 0.85);
      wq(rain[k], o, y, w, h, 0.06, T.white, [0.5, 0.6, 0.9], 1, [x / 4, x / 4 + 1, y / 4, y / 4 + 1.5]);
      lights.push({ x: p[0], y: y + h / 2, z: p[1], r: 0.1, g: 0.14, b: 0.34, rad: 10, flick: 0 });
    } else if (o.t === "torch") {
      const p = out(o, 0.3), q = out(o, 1.2), y = o.f + 2;
      g.box(p[0] - 0.1, y - 0.5, p[1] - 0.1, p[0] + 0.1, y + 0.1, p[1] + 0.1, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      // Two crossed cards, so the flame has a shape from any side.
      f.quad([p[0] - 0.4, y, p[1]], [p[0] + 0.4, y, p[1]], [p[0] + 0.4, y + 1.2, p[1]], [p[0] - 0.4, y + 1.2, p[1]], T.flame, [1, 0.3, 0.16], 1);
      f.quad([p[0], y, p[1] - 0.4], [p[0], y, p[1] + 0.4], [p[0], y + 1.2, p[1] + 0.4], [p[0], y + 1.2, p[1] - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: q[0], y: y + 0.6, z: q[1], r: 1.25, g: 0.2, b: 0.1, rad: 12, flick: 1 });
    } else if (o.t === "banner") {
      const h = Math.min(4, o.c - o.f - 1.2);
      wq(g, o, o.f + 1, 1.6, h, 0.06, T.robe, [0.9, 0.5, 0.5]);
      wq(g, o, o.f + 1 + h * 0.45, 1.3, 1.3, 0.1, T.sigil, [0.02, 0, 0], 1);
    } else if (o.t === "sign") {
      // Neon lettering on the wall, and the light it throws.
      const c = SIGN_COL[o.c], p = out(o, 1.5);
      wq(f, o, o.f + 2.3, 3.2, 0.8, 0.12, T["sign" + o.i], c, 1);
      wq(f, o, o.f + 1.5, 5, 2.4, 0.14, T.glow, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 1);
      lights.push({ x: p[0], y: o.f + 2.7, z: p[1], r: c[0] * 0.9, g: c[1] * 0.9, b: c[2] * 0.9, rad: 9, flick: o.c === 0 ? 1 : 0 });
    }
  }

  for (let i = 0; i < nChunks; i++) {
    if (!lit[i].empty) group.add(new THREE.Mesh(lit[i].build(), LIT));
    if (!rain[i].empty) group.add(new THREE.Mesh(rain[i].build(), rainMat));
    if (!glow[i].empty) group.add(new THREE.Mesh(glow[i].build(), flameMat));
  }
  if (th.rain) rainOver(group, W, D, 1400, fallMat);

  let blink = null;
  if (sky) {
    // The city round the roof is one photograph on four far walls. Its top row
    // of pixels is stretched upward so the sky has no edge.
    const g = new Geo(), up = part(T.skyline, 0, 0, 1, 0.03), C = [0.75, 0.75, 0.85], R = 34;
    const far = (a, b) => {
      const p = (q, y) => [q[0], y, q[1]];
      g.quad(p(a, -6), p(b, -6), p(b, 9), p(a, 9), T.skyline, C, 1);
      g.quad(p(a, 9), p(b, 9), p(b, 50), p(a, 50), up, C, 1);
      g.quad(p(a, -40), p(b, -40), p(b, -6), p(a, -6), T.white, [0.01, 0.01, 0.02], 1);
    };
    const x0 = -R, x1 = W + R, z0 = -R, z1 = D + R, n = 4;
    for (let i = 0; i < n; i++) {
      const u = (k) => x0 + (x1 - x0) * k / n, v = (k) => z0 + (z1 - z0) * k / n;
      far([u(i), z0], [u(i + 1), z0]); far([u(i + 1), z1], [u(i), z1]);
      far([x0, v(i + 1)], [x0, v(i)]); far([x1, v(i)], [x1, v(i + 1)]);
    }
    // The radio tower, with its red light.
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
  }
  return { group, lights, blink, theme: th };
}
