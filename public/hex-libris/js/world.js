// The library, floor by floor. Levels are laid out in code rather than drawn
// as text maps, so every coordinate is a number that can be checked: x runs
// right, y runs up, one unit is one tile, and the ground floor's top is y = 3.

import { THREE, T, Geo, makeMat, rainTex, LIT, rng, tileOf, part } from "./gfx.js";

export const EMPTY = 0, WALL = 1, BOOK = 2, ONEWAY = 3, SPIKE = 4;
export const ZB = -3, ZF = 1; // back wall and front edge of the walkway

class MapB {
  constructor(w, h, sky) { this.w = w; this.h = h; this.g = new Uint8Array(w * h); this.objs = []; this.sky = sky; }
  r(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.g[i + j * this.w] = c; return this; }
  plat(x, top, w) { return this.r(x, top - 1, w, 1, ONEWAY); }
  o(t, x, y, extra) { this.objs.push({ t, x, y, ...extra }); return this; }
  room() {
    this.r(0, 0, this.w, 3, WALL).r(0, 3, 2, this.h - 3, WALL).r(this.w - 2, 3, 2, this.h - 3, WALL);
    if (!this.sky) this.r(0, this.h - 2, this.w, 2, WALL);
    return this;
  }
  // A wall with a doorway at floor level, sealed by a hex until `flag` is set.
  gate(x, flag) { return this.r(x, 7, 2, this.h - 9, WALL).o("door", x, 3, { w: 2, h: 4, flag }); }
}

// solid: the cut face of floors and walls. top: what Lisa walks on. under:
// the underside of anything overhead. back: what the far wall is made of.
const THEMES = {
  lobby: { amb: [0.2, 0.18, 0.26], fog: [0.02, 0.015, 0.05], fogD: [11, 34], solid: T.panel, top: T.carpet, under: T.ceiling, back: "books" },
  hall: { amb: [0.19, 0.18, 0.27], fog: [0.02, 0.015, 0.05], fogD: [11, 34], solid: T.panel, top: T.parquet, under: T.ceiling, back: "books" },
  reading: { amb: [0.17, 0.2, 0.24], fog: [0.015, 0.025, 0.05], fogD: [11, 34], solid: T.panel, top: T.carpet, under: T.ceiling, back: "books" },
  under: { amb: [0.13, 0.17, 0.15], fog: [0.01, 0.03, 0.02], fogD: [9, 28], solid: T.stoneBig, top: T.concrete, under: T.stoneBig, back: "crypt" },
  roof: { amb: [0.26, 0.27, 0.42], fog: [0.07, 0.05, 0.13], fogD: [18, 70], solid: T.roofBig, top: T.roofBig, under: T.roofBig, back: null },
};

function lobby() {
  const m = new MapB(100, 18).room();
  m.o("start", 4, 3).o("win", 6, 6).o("lamp", 7, 7).o("win", 44, 7).o("win", 84, 6).o("lamp", 21, 8).o("lamp", 34, 7).o("lamp", 47, 10).o("lamp", 61, 7).o("lamp", 75, 7).o("lamp", 92, 7);
  m.o("hint", 5, 3, { text: "Arrow keys or A and D to run. Space to jump." });
  m.o("sign", 11, 6, { i: 0, c: 1 }).o("prop", 9, 3, { k: "catalog" }).o("prop", 12, 3, { k: "crt" }).o("prop", 16, 5, { k: "poster" });
  m.o("sign", 27, 6, { i: 1, c: 2 }).o("sign", 69, 6, { i: 3, c: 0 }).o("sign", 88, 6, { i: 5, c: 0 }).o("prop", 86, 3, { k: "catalog" });
  m.r(16, 3, 3, 1, BOOK).r(19, 3, 3, 2, BOOK);
  m.o("torch", 24, 7).o("banner", 26, 14).o("cultist", 29, 3);
  m.o("hint", 23, 3, { text: "X or J: hit them with the book." });
  m.r(36, 1, 4, 2, EMPTY).r(36, 1, 4, 1, SPIKE);
  m.o("hint", 33, 3, { text: "Jump again in the air for a second jump. Shift or L to dash." });
  m.plat(42, 6, 4).plat(48, 8, 4).o("treasure", 43, 6).o("note", 50, 8, { text: "catalogNote" }).o("imp", 52, 11);
  m.o("cultist", 56, 3).o("cultist", 63, 3).o("torch", 59, 7).o("banner", 65, 14);
  m.o("drink", 68, 3, { lock: "catalog" }).o("treasure", 70, 3, { lock: "catalog" }).o("puzzle", 73, 3, { id: "catalog" });
  m.gate(78, "catalog");
  m.o("check", 83, 3).o("exit", 94, 3, { to: 1 });
  return { name: "The Lobby", theme: "lobby", map: m };
}

function hall() {
  const m = new MapB(120, 26).room();
  m.o("start", 4, 3).o("win", 6, 12).o("win", 28, 14).o("win", 50, 14).o("win", 96, 8);
  m.o("lamp", 11, 8).o("lamp", 46, 16).o("lamp", 60, 16).o("lamp", 43, 7).o("lamp", 71, 7).o("lamp", 84, 8).o("lamp", 103, 8).o("lamp", 112, 7);
  m.o("sign", 9, 6, { i: 2, c: 1 }).o("sign", 55, 6, { i: 4, c: 0 }).o("sign", 97, 6, { i: 6, c: 2 }).o("prop", 79, 3, { k: "catalog" }).o("prop", 44, 5, { k: "poster" });
  m.o("hint", 6, 3, { text: "Hold toward a wall while falling, then jump, to kick off it." });
  m.plat(9, 6, 3).r(14, 3, 4, 5, BOOK).r(22, 3, 4, 5, BOOK).r(30, 3, 4, 7, BOOK).r(38, 3, 5, 5, BOOK);
  m.plat(18, 6, 4).plat(26, 6, 4).plat(34, 6, 4);
  m.o("thing", 19, 3).o("treasure", 21, 3).o("thing", 28, 3).o("drink", 26, 3).o("cultist", 35, 3);
  m.o("imp", 20, 12).o("imp", 35, 14).o("torch", 20, 9).o("torch", 36, 9);
  m.o("cultist", 48, 3).o("cultist", 62, 3).o("torch", 58, 7).o("banner", 52, 13).o("banner", 68, 13);
  m.plat(46, 7, 3).plat(53, 7, 4).o("acolyte", 55, 8).plat(50, 10, 3).plat(56, 13, 5).o("treasure", 58, 13).plat(64, 10, 3).o("drink", 65, 10, { lock: "moons" });
  m.o("note", 45, 3, { text: "moonNote" }).o("puzzle", 69, 3, { id: "moons" });
  m.gate(74, "moons");
  m.o("item", 82, 3, { id: "book" }).o("sw", 88, 6, { flag: "sw2" });
  m.o("hint", 84, 3, { text: "C or K: magic missile. It spends focus, and the sigil on the wall is listening.", need: "book" });
  m.gate(90, "sw2");
  m.o("check", 94, 3).o("cultist", 99, 3).o("acolyte", 105, 6).o("thing", 109, 3).o("torch", 102, 7).o("exit", 115, 3, { to: 2 });
  return { name: "The Great Hall", theme: "hall", map: m };
}

function reading() {
  const m = new MapB(124, 22).room();
  m.o("start", 4, 3).o("win", 4, 8).o("win", 22, 10).o("win", 72, 8).o("win", 108, 8);
  m.o("lamp", 9, 7).o("lamp", 24, 10).o("lamp", 44, 8).o("lamp", 65, 7).o("lamp", 80, 8).o("lamp", 93, 7).o("lamp", 101, 7).o("lamp", 116, 8);
  m.o("sign", 13, 6, { i: 0, c: 1 }).o("sign", 57, 6, { i: 7, c: 0 }).o("sign", 99, 6, { i: 5, c: 0 }).o("prop", 69, 3, { k: "crt" });
  m.r(12, 3, 26, 1, SPIKE);
  m.plat(13, 6, 4).plat(20, 7, 4).plat(27, 6, 4).plat(33, 8, 4);
  m.o("imp", 18, 11).o("imp", 30, 12).o("treasure", 34, 8).o("acolyte", 43, 5);
  m.o("check", 39, 3).plat(37, 6, 3).plat(41, 9, 4);
  m.o("hint", 39, 3, { text: "The sigil behind the wall only answers to magic. Find a line to it." });
  m.gate(47, "sw3").r(47, 10, 2, 1, EMPTY).o("sw", 52, 10, { flag: "sw3" });
  m.o("cultist", 54, 3).o("thing", 58, 3).o("cultist", 61, 3).o("torch", 56, 7).o("banner", 60, 13);
  m.o("puzzle", 64, 3, { id: "candles" }).o("drink", 51, 3, { lock: "candles" }).o("treasure", 50, 3, { lock: "candles" });
  m.gate(67, "candles");
  m.o("torch", 73, 8).o("torch", 91, 8).o("banner", 78, 14).o("banner", 86, 14);
  m.o("brute", 87, 3, { flag: "brute3" }).o("item", 82, 3, { id: "charm", lock: "brute3" });
  m.gate(96, "has_charm");
  m.o("hint", 100, 3, { text: "R or U: the charm turns back three seconds. It can take back a death.", need: "charm" });
  m.o("check", 99, 3).r(103, 3, 8, 1, SPIKE).plat(104, 6, 2).plat(108, 7, 2);
  m.o("imp", 106, 11).o("acolyte", 114, 5).o("exit", 119, 3, { to: 3 });
  return { name: "The Reading Room", theme: "reading", map: m };
}

function under() {
  const m = new MapB(128, 22).room();
  m.o("start", 4, 3).o("torch", 7, 7).o("torch", 34, 10).o("torch", 48, 7).o("torch", 92, 7).o("torch", 112, 8);
  m.o("lamp", 25, 11).o("lamp", 60, 7).o("lamp", 96, 7).o("lamp", 120, 7).o("banner", 42, 14).o("banner", 106, 14);
  m.o("sign", 40, 6, { i: 4, c: 0 }).o("sign", 58, 6, { i: 7, c: 0 }).o("sign", 114, 6, { i: 5, c: 0 });
  m.r(10, 3, 4, 2, WALL).r(14, 3, 6, 4, WALL).r(31, 3, 5, 4, WALL);
  m.plat(22, 8, 3).plat(27, 8, 3).plat(20, 5, 2).plat(29, 5, 2);
  m.o("thing", 23, 3).o("thing", 27, 3).o("treasure", 25, 3).o("imp", 25, 12).o("imp", 17, 12);
  m.o("check", 38, 3).o("cultist", 41, 3).o("acolyte", 45, 6).o("cultist", 47, 3);
  m.o("note", 37, 3, { text: "ringNote" }).o("puzzle", 52, 3, { id: "rings" });
  m.gate(55, "rings");
  m.o("drink", 59, 3).o("acolyte", 62, 6).o("cultist", 65, 3).o("acolyte", 68, 7).o("item", 70, 3, { id: "cloak" });
  m.gate(73, "has_cloak");
  m.o("hint", 74, 3, { text: "V or I: the cloak of darkness. While it holds, nothing can touch you.", need: "cloak" });
  m.r(75, 7, 14, 13, WALL).o("flame", 79, 3, { h: 4 }).o("flame", 82, 3, { h: 4 }).o("flame", 85, 3, { h: 4 });
  m.o("check", 91, 3).o("drink", 94, 3).o("thing", 98, 3).o("acolyte", 102, 7).o("brute", 110, 3, { flag: "brute4" });
  m.o("treasure", 118, 3, { lock: "brute4" }).o("exit", 123, 3, { to: 4 });
  return { name: "The Undercroft", theme: "under", map: m };
}

function roof() {
  const m = new MapB(60, 24, true).room();
  m.o("start", 6, 3).plat(11, 6, 6).plat(43, 6, 6).plat(22, 8, 16);
  m.o("drink", 29, 8).o("drink", 54, 3).o("boss", 44, 9);
  return { name: "The Roof", theme: "roof", map: m };
}

export const LEVELS = [lobby, hall, reading, under, roof];

export const TEXT = {
  catalogNote: "One of your own index cards, pinned where you left it:\n\n\"Occult and the unexplained: 133. If the numbers ever go strange, count the corners.\"",
  moonNote: "Your handwriting, on the end of a shelf:\n\n\"The oak case. Shelve them as the moon grows: dark first, full last.\"",
  ringNote: "A staff memo, signed L.:\n\n\"The vault wheel has three rings and they drag on each other. Bring every mark to the top. Start from the inside.\"",
  got_book: "The Book of Magic Spells.\n\nOne page is still warm. You read it once and it stays read: magic missile, a purple ray from the palms.\n\nPress C or K to cast. It spends focus, and focus comes back on its own.",
  got_charm: "The Charm of the Apocrypha.\n\nA silver and red pentagram on a chain. Worn, it turns back the last three seconds, for you and for everything near you.\n\nPress R or U. It will even take back a death, if you are quick.",
  got_cloak: "The Cloak of Darkness.\n\nIt shrouds the wearer from harm. Fire and claws pass through you while it holds, and the things hunting you lose sight of you.\n\nPress V or I.",
};

export const DECO = { win: 1, torch: 1, lamp: 1, banner: 1, sign: 1, prop: 1 };
const SIGN_COL = [[1, 0.1, 0.06], [1, 0.85, 0.5], [0.3, 1, 0.45]];
const PROPS = { catalog: [T.catalog, 2, 2.2, 0], crt: [T.crt, 1.5, 1.2, 0.9], poster: [T.poster, 1.1, 1.9, 0] };

const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

let rainMat, flameMat, fallMat;
export function decoMats() {
  if (!rainMat) {
    rainMat = makeMat({ unlit: true, map: rainTex, scroll: [0.03, 0.85] });
    flameMat = makeMat({ unlit: true });
    fallMat = makeMat({ unlit: true, fall: [19, 24, 0.14] });
  }
  return { rainMat, flameMat, fallMat };
}

// Turns a level into meshes, sixteen columns to a chunk so the renderer can
// drop the chunks that are off screen.
export function buildLevel(L) {
  const { map } = L, { w: W, h: H, g: G } = map, th = THEMES[L.theme], sky = !!map.sky;
  const { rainMat, flameMat, fallMat } = decoMats();
  const group = new THREE.Group(), lights = [];
  const solid = (x, y) => {
    if (x < 0 || x >= W || y < 0) return true;
    if (y >= H) return !sky;
    const c = G[x + y * W]; return c === WALL || c === BOOK;
  };
  const nChunks = Math.ceil(W / 16);
  const lit = [], glow = [], rain = [];
  for (let i = 0; i < nChunks; i++) { lit.push(new Geo()); glow.push(new Geo()); rain.push(new Geo()); }
  const ch = (x) => Math.max(0, Math.min(nChunks - 1, x >> 4));

  // Windows replace the back wall behind them.
  const hole = new Uint8Array(W * H);
  for (const o of map.objs) if (o.t === "win") for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) hole[o.x + i + (o.y + j) * W] = 1;

  // A big photograph is spread over several tiles; a one-cell texture repeats.
  const at = (cell, x, y) => (cell[2] > 1 ? tileOf(cell, x, y) : cell);
  const blockHash = (x, y) => hash(x >> 2, y >> 2);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = G[x + y * W], g = lit[ch(x)], hs = hash(x, y);
    if (c === WALL || c === BOOK) {
      const inside = solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1);
      const s = inside ? 0.4 : 0.95, col = [s, s, s];
      const cell = c === BOOK ? at(blockHash(x + 2, y) % 5 === 0 ? T.shelfEvil : T.shelf, x, y - 3) : at(th.solid, x, y);
      g.quad([x, y, ZF], [x + 1, y, ZF], [x + 1, y + 1, ZF], [x, y + 1, ZF], cell, col);
      const up = !solid(x, y + 1), dn = !solid(x, y - 1), lf = !solid(x - 1, y), rt = !solid(x + 1, y);
      for (let z = ZB; z < ZF; z++) {
        if (up) g.quad([x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z], c === BOOK ? T.wood : at(th.top, x, z - ZB));
        if (dn) g.quad([x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1], at(th.under, x, z - ZB), [0.8, 0.8, 0.8]);
        if (lf) g.quad([x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z], c === BOOK ? T.wood : at(th.solid, z - ZB, y), [0.8, 0.8, 0.8]);
        if (rt) g.quad([x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], c === BOOK ? T.wood : at(th.solid, z - ZB, y), [0.8, 0.8, 0.8]);
      }
      continue;
    }
    if (th.back && !hole[x + y * W]) {
      let cell, s = 0.75;
      const bh = blockHash(x, y);
      if (th.back === "crypt") cell = bh % 5 === 0 ? tileOf(T.shelfEvil, x, y) : bh % 7 === 1 ? tileOf(T.brickBig, x, y) : hs % 23 === 0 ? T.flesh : tileOf(T.stoneBig, x, y);
      else if (y < 5) cell = T.panel;
      else if ((x >> 2) % 3 !== 2) cell = tileOf(blockHash(x, y - 5) % 9 === 0 ? T.shelfEvil : T.shelf, x, y - 5);
      else { cell = T.wall; s = 0.8; }
      g.quad([x, y, ZB], [x + 1, y, ZB], [x + 1, y + 1, ZB], [x, y + 1, ZB], cell, [s, s, s]);
    }
    if (c === ONEWAY) {
      const skip = "b" + (x > 0 && G[x - 1 + y * W] === ONEWAY ? "l" : "") + (x < W - 1 && G[x + 1 + y * W] === ONEWAY ? "r" : "");
      g.box(x, y + 0.78, ZB, x + 1, y + 1, ZF, { cell: T.wood, skip });
    } else if (c === SPIKE) {
      for (let k = 0; k < 3; k++) {
        const x0 = x + 0.03 + k * 0.33, z0 = -0.55 + (k & 1) * 0.5;
        g.box(x0, y, z0, x0 + 0.3, y + 0.8, z0 + 0.5, { taper: 0, cell: T.tower, col: [0.9, 0.3, 0.3], skip: "d" });
      }
    }
  }

  for (const o of map.objs) {
    const g = lit[ch(o.x)], f = glow[ch(o.x)], { x, y } = o;
    if (o.t === "win") {
      g.quad([x, y, ZB + 0.02], [x + 4, y, ZB + 0.02], [x + 4, y + 6, ZB + 0.02], [x, y + 6, ZB + 0.02], T.window, [0.9, 0.9, 1], 0.85);
      rain[ch(x)].quad([x, y, ZB + 0.06], [x + 4, y, ZB + 0.06], [x + 4, y + 6, ZB + 0.06], [x, y + 6, ZB + 0.06], T.white, [0.5, 0.6, 0.9], 1, [x / 4, x / 4 + 1, y / 4, y / 4 + 1.5]);
      lights.push({ x: x + 2, y: y + 3, z: -1.5, r: 0.1, g: 0.14, b: 0.34, rad: 8, flick: 0 });
    } else if (o.t === "torch") {
      g.box(x + 0.4, y - 0.5, ZB, x + 0.6, y + 0.1, ZB + 0.35, { cell: T.tower, col: [0.4, 0.35, 0.35] });
      f.card(x + 0.5, y, ZB + 0.4, 0.8, 1.2, T.flame, [1, 0.3, 0.16]);
      lights.push({ x: x + 0.5, y: y + 0.6, z: -1.2, r: 1.25, g: 0.2, b: 0.1, rad: 8, flick: 1 });
    } else if (o.t === "lamp") {
      // A globe on a cord, the sodium colour of the library's own lamps.
      g.box(x + 0.48, y + 0.4, -1.52, x + 0.52, H - 2, -1.48, { col: [0.05, 0.05, 0.05], skip: "td" });
      g.tube({ n: 8, y0: y - 0.12, y1: y + 0.16, r0: [0.14, 0.14], r1: [0.3, 0.3], c0: [x + 0.5, -1.5], cell: T.globe, v1: 0.5, emi: 1, cap: "b" });
      g.tube({ n: 8, y0: y + 0.16, y1: y + 0.44, r0: [0.3, 0.3], r1: [0.14, 0.14], c0: [x + 0.5, -1.5], cell: T.globe, v0: 0.5, emi: 1, cap: "t" });
      f.card(x + 0.5, y - 0.75, -1.15, 1.9, 1.9, T.glow, [0.5, 0.3, 0.1]);
      lights.push({ x: x + 0.5, y, z: -0.6, r: 1.0, g: 0.62, b: 0.24, rad: 9, flick: 0 });
    } else if (o.t === "banner") {
      g.box(x, y - 4, ZB + 0.02, x + 1.6, y, ZB + 0.1, { cell: T.robe, col: [0.9, 0.5, 0.5], skip: "b" });
      g.quad([x + 0.15, y - 2.2, ZB + 0.12], [x + 1.45, y - 2.2, ZB + 0.12], [x + 1.45, y - 0.9, ZB + 0.12], [x + 0.15, y - 0.9, ZB + 0.12], T.sigil, [0.02, 0, 0], 1);
    } else if (o.t === "sign") {
      // Neon lettering on the far wall, and the light it throws.
      const c = SIGN_COL[o.c], z = ZB + 0.12;
      f.quad([x, y, z], [x + 4, y, z], [x + 4, y + 1, z], [x, y + 1, z], T["sign" + o.i], c, 1);
      f.card(x + 2, y - 1, z + 0.02, 6, 3, T.glow, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3]);
      lights.push({ x: x + 2, y: y + 0.5, z: -1.6, r: c[0] * 0.9, g: c[1] * 0.9, b: c[2] * 0.9, rad: 7.5, flick: o.c === 0 ? 1 : 0 });
    } else if (o.t === "prop") {
      const [cell, w, h, up] = PROPS[o.k], z = ZB + 0.5;
      if (up) g.box(x - 0.1, y, ZB, x + w + 0.1, y + up, z + 0.3, { cell: T.wood, skip: "bd" });
      g.quad([x, y + up, z], [x + w, y + up, z], [x + w, y + up + h, z], [x, y + up + h, z], cell, [0.85, 0.85, 0.85]);
    }
  }

  for (let i = 0; i < nChunks; i++) {
    if (!lit[i].empty) group.add(new THREE.Mesh(lit[i].build(), LIT));
    if (!rain[i].empty) group.add(new THREE.Mesh(rain[i].build(), rainMat));
    if (!glow[i].empty) group.add(new THREE.Mesh(glow[i].build(), flameMat));
  }

  let blink = null;
  if (sky) {
    // The city behind the roof: dark blocks with lit windows, and the radio
    // tower with its red light.
    const r = rng(9), g = new Geo();
    // The city behind the roof is one photograph, repeated. Its top row of
    // pixels is stretched upward so the sky has no edge.
    const sky = part(T.skyline, 0, 0, 1, 0.03);
    for (let b = -2; b < 5; b++) {
      g.quad([b * 26, -4, -24], [b * 26 + 26, -4, -24], [b * 26 + 26, 9, -24], [b * 26, 9, -24], T.skyline, [0.75, 0.75, 0.85], 1);
      g.quad([b * 26, 9, -24], [b * 26 + 26, 9, -24], [b * 26 + 26, 40, -24], [b * 26, 40, -24], sky, [0.75, 0.75, 0.85], 1);
    }
    g.quad([-60, -30, -24], [130, -30, -24], [130, -4, -24], [-60, -4, -24], T.white, [0.01, 0.01, 0.02], 1);
    for (let s = 0; s < 7; s++) {
      const w0 = 1.6 - s * 0.2, w1 = 1.6 - (s + 1) * 0.2, y0 = -8 + s * 4.6;
      g.box(46 - w0 / 2, y0, -20 - w0 / 2, 46 + w0 / 2, y0 + 4.6, -20 + w0 / 2, { taper: w1 / w0, cell: T.tower, col: s & 1 ? [0.75, 0.75, 0.78] : [0.8, 0.12, 0.1], emi: 0.5, skip: "bd" });
    }
    group.add(new THREE.Mesh(g.build(), LIT));
    const bg = new Geo(); bg.card(46, 23.6, -19, 3.4, 3.4, T.glow, [1, 0.1, 0.06]);
    blink = new THREE.Mesh(bg.build(), flameMat); group.add(blink);
    const rg = new Geo();
    for (let i = 0; i < 420; i++) {
      const x = -4 + r() * (W + 8), y = r() * 24, z = -6 + r() * 8;
      rg.quad([x, y, z], [x + 0.035, y, z], [x + 0.035, y + 0.7, z], [x, y + 0.7, z], T.white, [0.3, 0.36, 0.55], 1);
    }
    const rm = new THREE.Mesh(rg.build(), fallMat); rm.frustumCulled = false; group.add(rm);
  }
  return { group, lights, blink, theme: th };
}
