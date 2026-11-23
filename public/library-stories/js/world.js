// The library, floor by floor. Each floor is a maze drawn as a floor plan, one
// character to a square, and raised into unit blocks: x runs across the plan,
// z runs down it, y is up, and the ordinary floor's top is y = 3. A terrain
// character says how high the floor and ceiling are there and what the room
// is made of; any other character is a thing standing on the terrain next to it.

import { THREE, T, Geo, makeMat, rainTex, LIT, rng, tileOf, part } from "./gfx.js";

export const EMPTY = 0, WALL = 1, BOOK = 2, ONEWAY = 3, SPIKE = 4;
const BRICK = 5, STONE = 6, PLASTER = 7, EVIL = 8, METAL = 9, CARPET = 10, PARQUET = 11, CONCRETE = 12, TILES = 13, CEIL = 14, INVIS = 15, PANEL = 16;
export const isSolid = (c) => c !== EMPTY && c !== ONEWAY && c !== SPIKE;

// What a kind of room is lined with: walls, floor, ceiling.
const STY = {
  lib: [BOOK, CARPET, CEIL], hall: [PANEL, PARQUET, CEIL], off: [PLASTER, TILES, PLASTER], vent: [METAL, METAL, METAL],
  crypt: [STONE, CONCRETE, STONE], brick: [BRICK, CONCRETE, BRICK], evil: [EVIL, CARPET, STONE],
};
// Terrain: [floor top, ceiling, style, spikes on the floor].
const TL = {
  ".": [3, 7, "hall"], ",": [3, 6, "off"], ":": [3, 8, "lib"], ";": [3, 12, "lib"], "q": [3, 7, "lib"],
  "=": [5, 7, "vent"], "V": [8, 10, "vent"],
  "1": [4, 12, "lib"], "2": [5, 12, "lib"], "3": [6, 12, "lib"], "b": [7, 12, "lib"],
  "x": [4, 8, "lib"], "y": [5, 9, "lib"], "E": [6, 10, "lib"],
  "4": [4, 8, "hall"], "5": [5, 9, "hall"], "6": [6, 10, "hall"], "7": [7, 11, "hall"], "8": [8, 12, "hall"],
  "^": [2, 7, "hall", 1], "~": [2, 12, "lib", 1],
  "o": [3, 7, "crypt"], "O": [3, 11, "crypt"], "k": [3, 6, "brick"], "e": [3, 10, "evil"], "u": [1, 7, "crypt"],
};
// Things every floor has. A floor adds its own notes, puzzles, doors and signs.
const OL = {
  S: ["start"], L: ["lamp"], T: ["torch"], c: ["cultist"], a: ["acolyte"], i: ["imp"], t: ["thing"],
  d: ["drink"], g: ["treasure"], K: ["check"], W: ["win"], Y: ["banner"], F: ["flame"],
};
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
// Every square of a plan becomes SC by SC blocks, so an aisle one square wide
// leaves room for Lisa and for the camera behind her.
export const SC = 2;

class MapB {
  constructor(w, h, d, sky) { this.w = w; this.h = h; this.d = d; this.g = new Uint8Array(w * h * d); this.objs = []; this.sky = sky; this.warps = []; this.seq = null; }
  r(x, y, w, h, c, z0 = 0, z1 = this.d) {
    for (let j = y; j < y + h; j++) for (let k = z0; k < z1; k++) for (let i = x; i < x + w; i++) this.g[i + this.w * (k + this.d * j)] = c;
    return this;
  }
  plat(x, top, w, z0, z1) { return this.r(x, top - 1, w, 1, ONEWAY, z0, z1); }
  o(t, x, y, extra) { this.objs.push({ t, x, y, z: this.d / 2, n: -1, ...extra }); return this; }
}

// Raises a floor plan into a map. things: this floor's own object characters,
// each [type, fields, terrain character to stand on if no neighbour will do].
function plan(rows, things, h = 14) {
  const PW = rows[0].length, PD = rows.length, W = PW * SC, D = PD * SC, m = new MapB(W, h, D, false), all = { ...OL, ...things };
  const ter = new Array(PW * PD).fill(null), pend = [];
  rows.forEach((row, z) => {
    if (row.length !== PW) throw new Error(`row ${z} is ${row.length} wide, not ${PW}`);
    for (let x = 0; x < PW; x++) {
      const ch = row[x];
      if (ch === "#") continue;
      if (TL[ch]) ter[x + z * PW] = TL[ch]; else if (all[ch]) pend.push([x, z, ch]); else throw new Error(`unknown '${ch}' at ${x},${z}`);
    }
  });
  const at = (x, z) => (x < 0 || z < 0 || x >= PW || z >= PD ? null : ter[x + z * PW]);
  const NB = [[-1, 0], [0, -1], [1, 0], [0, 1]];
  // A thing stands on the terrain of the square beside it, and not on spikes if it can help it.
  for (const [x, z, ch] of pend) {
    let t = all[ch][2] ? TL[all[ch][2]] : null;
    for (let pass = 0; pass < 2 && !t; pass++) for (const [dx, dz] of NB) { const c = at(x + dx, z + dz); if (c && (pass || !c[3])) { t = c; break; } }
    if (!t) throw new Error(`nothing for '${ch}' to stand on at ${x},${z}`);
    ter[x + z * PW] = t;
  }
  // cf and cc: floor and ceiling of every block column, -1 where it is solid. The test bots read these.
  m.cf = new Int8Array(W * D).fill(-1); m.cc = new Int8Array(W * D);
  for (let z = 0; z < PD; z++) for (let x = 0; x < PW; x++) {
    const t = ter[x + z * PW], X = x * SC, Z = z * SC;
    if (t) {
      const st = STY[t[2]];
      for (let k = 0; k < SC; k++) for (let i = 0; i < SC; i++) { m.cf[X + i + (Z + k) * W] = t[0]; m.cc[X + i + (Z + k) * W] = t[1]; }
      m.r(X, 0, SC, t[0], st[1], Z, Z + SC).r(X, t[1], SC, h - t[1], st[2], Z, Z + SC);
      if (t[3]) m.r(X, t[0], SC, 1, SPIKE, Z, Z + SC);
    } else {
      // Solid rock takes the wall of whatever room it faces.
      let mat = WALL;
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = at(x + dx, z + dz); if (c) { mat = STY[c[2]][0]; break; } }
      m.r(X, 0, SC, h, mat, Z, Z + SC);
    }
  }
  for (const [x, z, ch] of pend) {
    const [type, fields] = all[ch], [f, c] = ter[x + z * PW];
    // Which wall it is against, if any: 0 the wall at lower z, 1 higher z, 2 lower x, 3 higher x.
    let n = -1;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dz], k) => { const t = at(x + dx, z + dz); if (!t || t[0] >= f + 3) { n = k; return true; } return false; });
    const y = type === "lamp" ? Math.min(c - 1, f + 4.6) : type === "acolyte" ? Math.min(f + 2, c - 2.4) : type === "imp" ? Math.min(f + 4, c - 1.2) : type === "sw" ? f + 1.2 : f;
    if (type === "door" || type === "flame") {
      // A seal or a fire fills its whole square, one block column at a time.
      for (let k = 0; k < SC; k++) for (let i = 0; i < SC; i++) {
        const X = x * SC + i, Z = z * SC + k;
        m.objs.push(type === "door" ? { t: type, x: X, y: f, z: Z + 0.5, n, f, c, w: 1, h: c - f, z0: Z, z1: Z + 1, ...fields } : { t: type, x: X, y: f, z: Z + 0.5, n, f, c, h: Math.min(c - f, 5), ...fields });
      }
      continue;
    }
    // Everything else stands in the middle of its square. x is half a block
    // short of the middle, because the game adds that half when it spawns things.
    const o = { t: type, x: x * SC + SC / 2 - 0.5, y, z: z * SC + SC / 2, n, f, c, hs: SC / 2, ...fields };
    if (n >= 0 && o.face === undefined) o.face = YAW[n];
    if (type === "prop") { o.x = x * SC; o.z = z * SC + 0.5; m.r(o.x, f, 1, 2, INVIS, z * SC, z * SC + 1); }
    m.objs.push(o);
  }
  return m;
}

const hint = (text, need) => ["hint", need ? { text, need } : { text }];
const sign = (i, c) => ["sign", { i, c }];
const door = (flag) => ["door", { flag }];

const THEMES = {
  lobby: { amb: [0.17, 0.15, 0.22], fog: [0.02, 0.015, 0.05], fogD: [9, 40], solid: T.panel, top: T.carpet, under: T.ceiling },
  hall: { amb: [0.16, 0.15, 0.23], fog: [0.02, 0.015, 0.05], fogD: [9, 40], solid: T.panel, top: T.parquet, under: T.ceiling },
  reading: { amb: [0.15, 0.17, 0.21], fog: [0.015, 0.025, 0.05], fogD: [9, 40], solid: T.panel, top: T.carpet, under: T.ceiling },
  under: { amb: [0.12, 0.16, 0.14], fog: [0.01, 0.03, 0.02], fogD: [8, 34], solid: T.stoneBig, top: T.concrete, under: T.stoneBig },
  roof: { amb: [0.26, 0.27, 0.42], fog: [0.07, 0.05, 0.13], fogD: [22, 90], solid: T.roofBig, top: T.roofBig, under: T.roofBig },
};

function lobby() {
  const m = plan([
    "############################################",
    "#,,,,,,,#Q..........#####.....#;;;;;;;;W;;;#",
    "#,S,h,,,#....j...u..#####.....#;;;;;;;;;;;;#",
    "#,,,,,,,......c......^^.......L;;;L;;i;;;;;#",
    "#,,,L,,,#............^^.......#;;;;;;;;;;;;#",
    "#,P,,M,,#.....L.....#####.....#;;1223bbbbbb#",
    "###.#####R..........#####.....#;;;;;bbbngbb#",
    "###.######.##############.#####.############",
    "#...#g====.##,,,,,,,,,,,#.#####.....T......#",
    "#.###d####.##,,,,d,,,,,,#.############.###.#",
    "#.########.##,,,,,,,,,,,..#...L......#.#g#.#",
    "#.#....T...##############.#.########.#.#.#.#",
    "#.#.######.#....c..L..c...#.#......#.#...#.#",
    "#...#....#...###########.##.#.####.#.#####.#",
    "#####.##.#####;;;;;;;;;;.##....d.#.#.......#",
    "#.....##..L...;;;p;;;;;;####################",
    "#.#########.##;;;;;L;;;;A.L.K.......N.....X#",
    "#.#g......#.##;;D;;G;;;;####################",
    "#.#######...##;;;;O;;;;;####################",
    "############################################",
  ], {
    h: hint("WASD or the arrows to run. Space to jump. Click the picture and move the mouse to look around."),
    j: hint("X or J: hit them with the book."),
    u: hint("Jump again in the air for a second jump. Shift or L to dash."),
    Q: sign(0, 1), R: sign(1, 2), O: sign(3, 0), N: sign(5, 0), P: ["prop", { k: "catalog" }], M: ["prop", { k: "crt" }],
    n: ["note", { text: "catalogNote" }], p: ["puzzle", { id: "catalog" }], D: ["drink", { lock: "catalog" }], G: ["treasure", { lock: "catalog" }],
    A: door("catalog"), X: ["exit", { to: 1 }],
  });
  return { name: "The Lobby", theme: "lobby", map: m };
}

function hall() {
  const m = plan([
    "############################################",
    "#;;;;;;W;;;;#qqqqqqqqqqq#qqq#bgbbbbbDbbb321#",
    "#;S;;;;;;;;;#q#q#######q#q#q#;;;;;;;;;;;;;;#",
    "#;;;;h;;;;;;qqqq#qqgqq#q#q#q#;;;L;;;;a;;;L;#",
    "#;;;L;;t;;;;#q###q###q#qqq#qq;;;;;;;;;;;;;W#",
    "#;;;;;;;;;;;#qqqqq#tqq#q###q#;;;;;;i;;;;;;;#",
    "#;;T;;;;;;;;#q#####q###qqq#q#;;;;p;;;;;;;;;#",
    "#;;;;;;;;;;;#qqqcqqqqqq#q#q##;;;;;;;;;;;;;;#",
    "####.###########q#####q#q#qq#########A######",
    "#....#g=====..#qqq#n#qqqq#q##,,,,,,#...#.K.#",
    "#.####.#####.##q###q#q####q##,,I,,,..j.B...#",
    "#.#....#...#.#qqqqqqq#qqqqq##,,,,,,#.z.#.X.#",
    "#.#.####.#.#.###q#####q#####################",
    "#.#......#.#...........c.........d##########",
    "#.########.#####################.###########",
    "#..........T.....................###########",
    "############################################",
  ], {
    h: hint("The stacks ahead are a maze. Some aisles end in something worth the walk."),
    j: hint("C or K: magic missile. It spends focus, and the sigil in this room is listening.", "book"),
    n: ["note", { text: "moonNote" }], p: ["puzzle", { id: "moons" }], D: ["drink", { lock: "moons" }],
    A: door("moons"), B: door("sw2"), I: ["item", { id: "book" }], z: ["sw", { flag: "sw2" }], X: ["exit", { to: 2 }],
  });
  return { name: "The Great Hall", theme: "hall", map: m };
}

// The stacks that fold over on themselves. Each way out of the middle room
// runs round a corner and is joined, without a seam, to the way in on the
// opposite side: leave by the east stairs and you come back in from the west,
// one flight higher than you can possibly be. The second half of each
// corridor is built twice, once at each end, so the join cannot be seen.
const STACKS = [
  "##q###############",
  "##qqqqLqqq######EE",
  "#########q######E#",
  "#########q######E#",
  "#########q######E#",
  "######;;;;;;;###L#",
  "VVVVVV;;;;;;;###E#",
  "######;;;;;;;###E#",
  "##qqqq;;;L;;;xyEE#",
  "##q###;;;;;;;#####",
  "##q###;;n;;;;Zqqqq",
  "##q###;;;;;;;#####",
  "##L######q########",
  "##q######q########",
  "##q######q########",
  "#qq######qqqqLqqq#",
  "################q#",
];

function reading() {
  const left = (i) => (i < 6 ? "#" + "5678"[Math.min(i, 3)] + "###########" : i === 6 ? "#8VVVVVVVVVVV" : "#############");
  const right = (i) => (i === 8 ? "#,,,,,,,#####" : i === 9 ? "#,,d,,,,#####" : i === 10 ? "..K....L...X#" : "#############");
  const bx = 13, bz = 11;
  const m = plan([
    "############################################",
    "#:::::#~~~~~~~~~~#####,,,,,,#;;;;;;;;;;;;W;#",
    "#:S:::#~;;;~~;;;~#####,,p,,,#;;;;;;;;;;;;;;#",
    "#::h:::;;~;~~;~;;A...j,,,,,,C;;;;;U;;;;;I;;#",
    "#:::::#~~~;~~;~~~#####,D,G,,#;;;;;;;;;;;;;;#",
    "#::L::#~~~;;;;~z~#####,,,,,,#;;;L;;;;;;L;;;#",
    "#:::::#~~~;~~~~~~############;;;;;;;;;;;;;;#",
    "#:::::#~~~g~~~i~~############;;;;;;;;;;;;;;#",
    "########################################H###",
    "#.T.......c.......a........L.....c...K..L..#",
    "#4##########################################",
    ...STACKS.map((row, i) => left(i) + row + right(i)),
    "############################################",
  ], {
    h: hint("Keep to the carpet. The floor between the walkways has grown teeth."),
    j: hint("The sigil out on the spikes only answers to magic."),
    p: ["puzzle", { id: "candles" }], D: ["drink", { lock: "candles" }], G: ["treasure", { lock: "candles" }],
    A: door("sw3"), z: ["sw", { flag: "sw3" }, ";"], C: door("candles"), U: ["brute", { flag: "brute3" }],
    I: ["item", { id: "charm", lock: "brute3" }], H: door("has_charm"), n: ["note", { text: "stacksNote" }], Z: door("stacks"), X: ["exit", { to: 3 }],
  });
  // Where each corridor is joined to its twin: crossing the plane `p` on axis
  // `ax` in direction `s`, inside the box, moves Lisa by d.
  const J = (name, ax, p, s, x0, x1, z0, z1, d) => ({ name, ax, p: p * SC, s, x0: x0 * SC, x1: x1 * SC, z0: z0 * SC, z1: z1 * SC, d: [d[0] * SC, d[1], d[2] * SC] });
  m.warps = [
    J("E", "z", bz + 5, -1, bx + 16, bx + 17, bz + 4, bz + 6, [-14, -3, 7]),
    J("W", "z", bz + 12, 1, bx + 2, bx + 3, bz + 11, bz + 13, [14, 3, -7]),
    J("N", "x", bx + 6, -1, bx + 5, bx + 7, bz + 1, bz + 2, [7, 0, 14]),
    J("S", "x", bx + 13, 1, bx + 12, bx + 14, bz + 15, bz + 16, [-7, 0, -14]),
  ];
  m.seq = { order: "EENW", flag: "stacks" };
  return { name: "The Reading Room", theme: "reading", map: m };
}

function under() {
  const m = plan([
    "############################################",
    "#ooooo#kkkkkTkkkk#eeeeeeeee#kkkkkckkkk#OOOO#",
    "#oSooo#k########k#eeceeeaee#k########k#OOOO#",
    "#ooooook#uuuuuu#kkeeeepeeeeAk#,,,,,,#kkOOIO#",
    "#oooTo#k#uunutu#k#eeeeLeeee#k#,,d,,,#k#OOOO#",
    "#ooooo#k#uuuugu#k#eeeYeeeee#k#,,,L,,kk#OOOO#",
    "###o###kkkkkTkkkk###########kkkkkTkkkk##H###",
    "###o####################################h###",
    "#ooi###kkkkkkkkkkkkkkKkkkFkkkFkkkFkkkkkkk###",
    "#odo###k####################################",
    "#####OOOOOOOOOOOOOO#########################",
    "#####OOOOOOOTOOOOOO#########################",
    "#####OOOOOOOOOOOOOO#########################",
    "#####OOOOOOBOOOOOOOoooooKoooX###############",
    "#####OOOOOOOOOOOOOO#########################",
    "#####OOTOOOOOOOGOOO#########################",
    "############################################",
  ], {
    h: hint("V or I: the cloak of darkness. While it holds, nothing can touch you.", "cloak"),
    n: ["note", { text: "ringNote" }], p: ["puzzle", { id: "rings" }], A: door("rings"), I: ["item", { id: "cloak" }], H: door("has_cloak"),
    B: ["brute", { flag: "brute4" }], G: ["treasure", { lock: "brute4" }], X: ["exit", { to: 4 }],
  });
  return { name: "The Undercroft", theme: "under", map: m };
}

function roof() {
  const m = new MapB(60, 24, 24, true);
  m.r(0, 0, 60, 3, WALL).r(0, 3, 60, 1, WALL, 0, 1).r(0, 3, 60, 1, WALL, 23, 24).r(0, 3, 1, 1, WALL).r(59, 3, 1, 1, WALL);
  m.o("start", 6, 3).plat(11, 6, 6, 9, 15).plat(43, 6, 6, 9, 15).plat(22, 8, 16, 9, 15).plat(27, 6, 6, 3, 7).plat(27, 6, 6, 17, 21);
  m.o("drink", 29, 8).o("drink", 54, 3, { z: 5 }).o("drink", 8, 3, { z: 19 }).o("boss", 44, 9);
  return { name: "The Roof", theme: "roof", map: m };
}

export const LEVELS = [lobby, hall, reading, under, roof];

export const TEXT = {
  catalogNote: "One of your own index cards, pinned where you left it:\n\n\"Occult and the unexplained: 133. If the numbers ever go strange, count the corners.\"",
  moonNote: "Your handwriting, on the end of a shelf:\n\n\"The oak case. Shelve them as the moon grows: dark first, full last.\"",
  ringNote: "A staff memo, signed L.:\n\n\"The vault wheel has three rings and they drag on each other. Bring every mark to the top. Start from the inside.\"",
  stacksNote: "Your own shelving note, in pencil, from the last time this happened:\n\n\"When the 800s fold over on themselves, do not trust the doors. Take the stairs up, twice. Then the north aisle. Then leave by the west, and the stacks will let go.\"",
  got_book: "The Book of Magic Spells.\n\nOne page is still warm. You read it once and it stays read: magic missile, a purple ray from the palms.\n\nPress C or K to cast. It spends focus, and focus comes back on its own.",
  got_charm: "The Charm of the Apocrypha.\n\nA silver and red pentagram on a chain. Worn, it turns back the last three seconds, for you and for everything near you.\n\nPress R or U. It will even take back a death, if you are quick.",
  got_cloak: "The Cloak of Darkness.\n\nIt shrouds the wearer from harm. Fire and claws pass through you while it holds, and the things hunting you lose sight of you.\n\nPress V or I.",
};

export const DECO = { win: 1, torch: 1, lamp: 1, banner: 1, sign: 1, prop: 1 };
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

// Turns a level into meshes, sixteen columns to a chunk so the renderer can
// drop the chunks that are off screen.
export function buildLevel(L) {
  const { map } = L, { w: W, h: H, d: D, g: G } = map, th = THEMES[L.theme], sky = !!map.sky;
  const { rainMat, flameMat, fallMat } = decoMats();
  const group = new THREE.Group(), lights = [];
  const vox = (x, y, z) => G[x + W * (z + D * y)];
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  // A face is drawn only where it meets air that Lisa could be standing in.
  const open = (x, y, z) => { if (!inside(x, y, z)) return sky && y >= H; const c = vox(x, y, z); return !isSolid(c) || c === INVIS; };
  const nChunks = Math.ceil(W / 16);
  const lit = [], glow = [], rain = [];
  for (let i = 0; i < nChunks; i++) { lit.push(new Geo()); glow.push(new Geo()); rain.push(new Geo()); }
  const ch = (x) => Math.max(0, Math.min(nChunks - 1, x >> 4));
  // What each kind of block shows on its sides, top and underside.
  const MAT = {
    [WALL]: [th.solid, th.top, th.under], [BOOK]: [T.shelf, T.wood, T.wood], [BRICK]: [T.brickBig, T.concrete, T.brickBig],
    [STONE]: [T.stoneBig, T.concrete, T.stoneBig], [PLASTER]: [T.wall, T.wall, T.wall], [EVIL]: [T.shelfEvil, T.wood, T.wood],
    [METAL]: [T.tower, T.tower, T.tower], [CARPET]: [T.panel, T.carpet, T.panel], [PARQUET]: [T.panel, T.parquet, T.ceiling],
    [CONCRETE]: [T.stoneBig, T.concrete, T.stone], [TILES]: [T.wall, T.tiles, T.wall], [CEIL]: [T.panel, T.wood, T.ceiling], [PANEL]: [T.panel, T.wood, T.ceiling],
  };
  // A big photograph is spread over several tiles; a one-cell texture repeats.
  const at = (cell, u, v) => (cell[2] > 1 ? tileOf(cell, u, v) : cell);

  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = vox(x, y, z), g = lit[ch(x)];
    if (c === ONEWAY) {
      const same = (dx, dz) => inside(x + dx, y, z + dz) && vox(x + dx, y, z + dz) === ONEWAY;
      g.box(x, y + 0.78, z, x + 1, y + 1, z + 1, { cell: T.wood, skip: (same(-1, 0) ? "l" : "") + (same(1, 0) ? "r" : "") + (same(0, 1) ? "f" : "") + (same(0, -1) ? "b" : "") });
    } else if (c === SPIKE) {
      for (let k = 0; k < 2; k++) g.tube({ n: 4, y0: y, y1: y + 0.8, r0: [0.2, 0.2], r1: [0.01, 0.01], c0: [x + 0.28 + k * 0.44, z + 0.3 + k * 0.4], cell: T.tower, col: [0.9, 0.3, 0.3] });
    } else if (c !== EMPTY && c !== INVIS) {
      const m = MAT[c], k = c === METAL ? 0.6 : 0.9, S = [k, k, k * (c === METAL ? 1.15 : 1)], X = x + 1, Y = y + 1, Z = z + 1;
      // u is the coordinate that runs left to right across the face as seen from outside.
      const side = (u) => at(m[0], u, y - 3);
      if (open(x, y, z + 1)) g.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], side(x), S);
      if (open(x, y, z - 1)) g.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], side(-x - 1), S);
      if (open(x + 1, y, z)) g.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], side(-z - 1), S);
      if (open(x - 1, y, z)) g.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], side(z), S);
      if (open(x, y + 1, z)) g.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], at(m[1], x, z), c === METAL ? S : undefined);
      if (open(x, y - 1, z)) g.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], at(m[2], x, z), [0.8 * k / 0.9, 0.8 * k / 0.9, 0.8 * k / 0.9]);
    }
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
    const g = lit[ch(o.x)], f = glow[ch(o.x)], x = o.x, tall = o.c - o.f >= 8;
    if (o.t === "lamp") {
      // A globe on a cord, the sodium colour of the library's own lamps.
      const y = o.y, z = o.z;
      g.box(x + 0.48, y + 0.4, z - 0.02, x + 0.52, o.c, z + 0.02, { col: [0.05, 0.05, 0.05], skip: "td" });
      g.tube({ n: 8, y0: y - 0.12, y1: y + 0.16, r0: [0.14, 0.14], r1: [0.3, 0.3], c0: [x + 0.5, z], cell: T.globe, v1: 0.5, emi: 1, cap: "b" });
      g.tube({ n: 8, y0: y + 0.16, y1: y + 0.44, r0: [0.3, 0.3], r1: [0.14, 0.14], c0: [x + 0.5, z], cell: T.globe, v0: 0.5, emi: 1, cap: "t" });
      lights.push({ x: x + 0.5, y: y - 0.4, z, r: 1.05, g: 0.66, b: 0.26, rad: 13, flick: 0 });
    } else if (o.t === "prop") {
      // Furniture: a box with the photograph on every side.
      if (o.k === "catalog") g.box(x + 0.05, o.f, o.z - 0.45, x + 0.95, o.f + 2, o.z + 0.45, { cell: T.catalog, top: T.tower });
      else { g.box(x, o.f, o.z - 0.5, x + 1, o.f + 0.9, o.z + 0.5, { cell: T.wood }); g.box(x + 0.1, o.f + 0.9, o.z - 0.4, x + 0.9, o.f + 1.7, o.z + 0.4, { cell: T.crt, top: T.tower }); }
    } else if (o.t === "torch" && o.n < 0) {
      // Away from any wall a torch is a brazier on a pole.
      g.box(x + 0.44, o.f, o.z - 0.06, x + 0.56, o.f + 1.5, o.z + 0.06, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      f.quad([x + 0.1, o.f + 1.5, o.z], [x + 0.9, o.f + 1.5, o.z], [x + 0.9, o.f + 2.7, o.z], [x + 0.1, o.f + 2.7, o.z], T.flame, [1, 0.3, 0.16], 1);
      f.quad([x + 0.5, o.f + 1.5, o.z - 0.4], [x + 0.5, o.f + 1.5, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z + 0.4], [x + 0.5, o.f + 2.7, o.z - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: x + 0.5, y: o.f + 2.2, z: o.z, r: 1.25, g: 0.2, b: 0.1, rad: 11, flick: 1 });
    } else if (o.n < 0) continue;
    else if (o.t === "win") {
      const w = tall ? 3.4 : 2.4, h = tall ? 5.1 : 2.6, y = o.f + (tall ? 1.6 : 1.1), p = out(o, 1.5);
      wq(g, o, y, w, h, 0.02, T.window, [0.9, 0.9, 1], 0.85);
      wq(rain[ch(x)], o, y, w, h, 0.06, T.white, [0.5, 0.6, 0.9], 1, [x / 4, x / 4 + 1, y / 4, y / 4 + 1.5]);
      lights.push({ x: p[0], y: y + h / 2, z: p[1], r: 0.1, g: 0.14, b: 0.34, rad: 9, flick: 0 });
    } else if (o.t === "torch") {
      const p = out(o, 0.3), q = out(o, 1.2), y = o.f + 2;
      g.box(p[0] - 0.1, y - 0.5, p[1] - 0.1, p[0] + 0.1, y + 0.1, p[1] + 0.1, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      // Two crossed cards, so the flame has a shape from any side.
      f.quad([p[0] - 0.4, y, p[1]], [p[0] + 0.4, y, p[1]], [p[0] + 0.4, y + 1.2, p[1]], [p[0] - 0.4, y + 1.2, p[1]], T.flame, [1, 0.3, 0.16], 1);
      f.quad([p[0], y, p[1] - 0.4], [p[0], y, p[1] + 0.4], [p[0], y + 1.2, p[1] + 0.4], [p[0], y + 1.2, p[1] - 0.4], T.flame, [1, 0.3, 0.16], 1);
      lights.push({ x: q[0], y: y + 0.6, z: q[1], r: 1.25, g: 0.2, b: 0.1, rad: 11, flick: 1 });
    } else if (o.t === "banner") {
      const h = Math.min(4, o.c - o.f - 1.2);
      wq(g, o, o.f + 1, 1.6, h, 0.06, T.robe, [0.9, 0.5, 0.5]);
      wq(g, o, o.f + 1 + h * 0.45, 1.3, 1.3, 0.1, T.sigil, [0.02, 0, 0], 1);
    } else if (o.t === "sign") {
      // Neon lettering on the wall, and the light it throws.
      const c = SIGN_COL[o.c], p = out(o, 1.5);
      wq(f, o, o.f + 2.3, 3.2, 0.8, 0.12, T["sign" + o.i], c, 1);
      wq(f, o, o.f + 1.5, 5, 2.4, 0.14, T.glow, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 1);
      lights.push({ x: p[0], y: o.f + 2.7, z: p[1], r: c[0] * 0.9, g: c[1] * 0.9, b: c[2] * 0.9, rad: 8.5, flick: o.c === 0 ? 1 : 0 });
    }
  }

  for (let i = 0; i < nChunks; i++) {
    if (!lit[i].empty) group.add(new THREE.Mesh(lit[i].build(), LIT));
    if (!rain[i].empty) group.add(new THREE.Mesh(rain[i].build(), rainMat));
    if (!glow[i].empty) group.add(new THREE.Mesh(glow[i].build(), flameMat));
  }

  let blink = null;
  if (sky) {
    // The city round the roof is one photograph on four far walls. Its top row
    // of pixels is stretched upward so the sky has no edge.
    const r = rng(9), g = new Geo(), up = part(T.skyline, 0, 0, 1, 0.03), C = [0.75, 0.75, 0.85], R = 34;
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
    const rg = new Geo();
    for (let i = 0; i < 900; i++) {
      const x = -6 + r() * (W + 12), y = r() * 26, z = -6 + r() * (D + 12), c = [0.3, 0.36, 0.55];
      if (i & 1) rg.quad([x, y, z], [x + 0.04, y, z], [x + 0.04, y + 0.7, z], [x, y + 0.7, z], T.white, c, 1);
      else rg.quad([x, y, z], [x, y, z + 0.04], [x, y + 0.7, z + 0.04], [x, y + 0.7, z], T.white, c, 1);
    }
    const rm = new THREE.Mesh(rg.build(), fallMat); rm.frustumCulled = false; group.add(rm);
  }
  return { group, lights, blink, theme: th };
}
