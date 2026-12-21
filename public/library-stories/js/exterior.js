// Decorative rainy night exterior seen through the library windows (and
// distant storm lightning for the rooftop): wet streets and sidewalks, animated
// cars with sweeping headlights and red taillights, boulevard and courtyard
// trees that bend in intermittent wind gusts, lit Rainy City buildings, falling
// rain outside the glass, and occasional forked lightning bolts in the sky.

import { THREE, T, Geo, makeMat, rng, part } from "./gfx.js";

let mats = null;
function extMats() {
  if (!mats) {
    mats = {
      lit: makeMat({ fogScale: 0.34 }),
      litDouble: makeMat({ fogScale: 0.34, double: true }),
      sky: makeMat({ fogScale: 0.0, double: true }),
      glow: makeMat({ unlit: true, fogScale: 0.08 }),
      bolt: makeMat({ unlit: true, fogScale: 0.0 }),
      rain: makeMat({ unlit: true, fall: [22, 32, 0.14], fogScale: 0.28 }),
    };
  }
  return mats;
}

// Builds a stylized PS1-era sedan/cab/coupe facing +X (length ~4.4, width ~1.9, height ~1.65).
function makeCarMesh(bodyCol, isTaxi, m) {
  const g = new Geo(), f = new Geo();
  const dark = [0.08, 0.09, 0.12], glass = [0.16, 0.22, 0.30];
  const hi = [bodyCol[0] * 1.15, bodyCol[1] * 1.15, bodyCol[2] * 1.15];
  // Lower body chassis (hood + doors + trunk)
  g.box(-2.2, 0.32, -0.92, 2.2, 0.96, 0.92, { cell: T.white, col: bodyCol, emi: 0.48 });
  // Hood highlight stripe & bumpers
  g.box(-2.32, 0.28, -0.96, -2.14, 0.56, 0.96, { col: [0.22, 0.24, 0.28], emi: 0.38 });
  g.box(2.14, 0.28, -0.96, 2.32, 0.56, 0.96, { col: [0.22, 0.24, 0.28], emi: 0.38 });
  // Cabin / greenhouse
  g.box(-1.05, 0.96, -0.80, 0.85, 1.56, 0.80, { col: glass, top: T.white, emi: 0.45, taper: 0.84 });
  g.box(-0.92, 1.50, -0.68, 0.72, 1.60, 0.68, { col: hi, emi: 0.45 });
  if (isTaxi) {
    // Glowing yellow cab roof sign
    g.box(-0.22, 1.60, -0.26, 0.22, 1.84, 0.26, { col: [1.0, 0.84, 0.22], emi: 0.95 });
    f.card(0, 1.75, 0, 1.3, 1.3, T.glow, [0.95, 0.75, 0.18], 1);
  }
  // Four wheels
  for (const wx of [-1.35, 1.32]) for (const wz of [-0.96, 0.76]) {
    g.box(wx - 0.36, 0.0, wz, wx + 0.36, 0.64, wz + 0.22, { col: dark, emi: 0.2 });
  }
  // Headlight housings (+X front) and taillight bars (-X rear)
  for (const lz of [-0.66, 0.66]) {
    g.box(2.18, 0.56, lz - 0.18, 2.30, 0.82, lz + 0.18, { col: [1.0, 0.97, 0.84], emi: 1.0 });
    g.box(-2.30, 0.58, lz - 0.20, -2.18, 0.82, lz + 0.20, { col: [1.0, 0.12, 0.08], emi: 1.0 });
    // Headlight glow flare + forward beam cone over the wet asphalt
    f.card(2.38, 0.68, lz, 1.45, 1.15, T.glow, [1.0, 0.94, 0.78], 1);
    f.quad([2.35, 0.55, lz - 0.18], [2.35, 0.55, lz + 0.18], [10.5, 0.14, lz + 1.45], [10.5, 0.14, lz - 1.45], T.glow, [0.46, 0.44, 0.36], 1);
    // Ground-level sweeping headlight pool on wet road
    f.quad([2.2, 0.09, lz - 0.35], [11.5, 0.09, lz - 1.6], [11.5, 0.09, lz + 1.6], [2.2, 0.09, lz + 0.35], T.glow, [0.42, 0.40, 0.34], 1);
    // Red taillight bloom + wet red road streak behind car
    f.card(-2.38, 0.68, lz, 1.35, 1.05, T.glow, [1.0, 0.16, 0.10], 1);
    f.quad([-6.4, 0.09, lz - 0.75], [-2.2, 0.09, lz - 0.26], [-2.2, 0.09, lz + 0.26], [-6.4, 0.09, lz + 0.75], T.glow, [0.45, 0.07, 0.05], 1);
  }
  const root = new THREE.Group();
  root.add(new THREE.Mesh(g.build(), m.lit));
  const glowMesh = new THREE.Mesh(f.build(), m.glow);
  glowMesh.renderOrder = 2;
  root.add(glowMesh);
  return root;
}

// Builds a wind-animated tree with a rooted lower trunk, bending upper trunk +
// branches, and layered nocturnal leafy crown clusters that whip harder at the top.
function makeTree(x, y, z, scale, style, seed, m) {
  const r = rng(seed);
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const bark = [0.22, 0.17, 0.14];
  const leafA = style === 0 ? [0.11, 0.22, 0.16] : [0.09, 0.19, 0.15];
  const leafB = style === 0 ? [0.16, 0.30, 0.22] : [0.13, 0.26, 0.19];
  const leafHi = [0.22, 0.36, 0.29];

  // Static rooted trunk base
  const baseH = 2.1 * scale;
  const bg = new Geo();
  bg.tube({ n: 6, y0: 0, y1: baseH, r0: [0.34 * scale, 0.34 * scale], r1: [0.23 * scale, 0.23 * scale], cell: T.wood, col: bark, emi: 0.35 });
  // Small sidewalk tree grate / planter curb around base
  bg.box(-0.75, 0, -0.75, 0.75, 0.16, 0.75, { cell: T.stone, col: [0.26, 0.27, 0.32], emi: 0.35 });
  root.add(new THREE.Mesh(bg.build(), m.lit));

  // Mid trunk + lower canopy pivot (bends smoothly with wind gusts)
  const mid = new THREE.Group();
  mid.position.set(0, baseH - 0.1, 0);
  const mg = new Geo();
  const midH = (style === 0 ? 3.2 : 3.8) * scale;
  mg.tube({ n: 6, y0: 0, y1: midH, r0: [0.23 * scale, 0.23 * scale], r1: [0.11 * scale, 0.11 * scale], cell: T.wood, col: bark, emi: 0.35 });
  if (style === 0) {
    // Broadleaf boulevard maple/elm: angled boughs + lower foliage puffs
    for (let b = 0; b < 4; b++) {
      const a = b * (Math.PI / 2) + r() * 0.5;
      const bx = Math.cos(a) * 1.45 * scale, bz = Math.sin(a) * 1.45 * scale;
      const by = (1.5 + r() * 0.9) * scale;
      mg.tube({ n: 5, y0: by - 0.7 * scale, y1: by + 0.4 * scale, r0: [0.12 * scale, 0.12 * scale], r1: [0.06 * scale, 0.06 * scale], c0: [0, 0], c1: [bx * 0.7, bz * 0.7], cell: T.wood, col: bark, emi: 0.35 });
      const rad = (1.35 + r() * 0.55) * scale;
      mg.tube({ n: 7, y0: by - 0.2 * scale, y1: by + rad * 0.8, r0: [rad * 0.85, rad * 0.85], r1: [rad, rad], c0: [bx, bz], cell: T.stone, col: leafA, emi: 0.44, cap: "b" });
      mg.tube({ n: 7, y0: by + rad * 0.8, y1: by + rad * 1.45, r0: [rad, rad], r1: [rad * 0.35, rad * 0.35], c0: [bx, bz], cell: T.stone, col: leafB, emi: 0.48, cap: "t" });
    }
  } else {
    // Layered stormy conifer / cypress silhouette
    for (let k = 0; k < 2; k++) {
      const y0 = (0.6 + k * 1.5) * scale, rad = (2.1 - k * 0.35) * scale;
      mg.tube({ n: 7, y0, y1: y0 + 2.2 * scale, r0: [rad, rad], r1: [rad * 0.28, rad * 0.28], cell: T.stone, col: k ? leafB : leafA, emi: 0.44, cap: "b" });
    }
  }
  mid.add(new THREE.Mesh(mg.build(), m.lit));
  root.add(mid);

  // Upper crown pivot (whips more strongly during gusts + leaf rustle)
  const top = new THREE.Group();
  top.position.set(0, midH * 0.82, 0);
  const tg = new Geo();
  if (style === 0) {
    const cr = 2.05 * scale;
    tg.tube({ n: 8, y0: -0.2 * scale, y1: cr * 0.75, r0: [cr * 0.9, cr * 0.9], r1: [cr * 1.05, cr * 1.05], cell: T.stone, col: leafB, emi: 0.48, cap: "b" });
    tg.tube({ n: 8, y0: cr * 0.75, y1: cr * 1.65, r0: [cr * 1.05, cr * 1.05], r1: [cr * 0.32, cr * 0.32], cell: T.stone, col: leafHi, emi: 0.52, cap: "t" });
    for (let s = 0; s < 3; s++) {
      const a = s * 2.1 + r() * 0.6;
      const sx = Math.cos(a) * 1.15 * scale, sz = Math.sin(a) * 1.15 * scale, sr = 1.15 * scale;
      tg.tube({ n: 6, y0: 0.2 * scale, y1: 1.55 * scale, r0: [sr, sr], r1: [sr * 0.3, sr * 0.3], c0: [sx, sz], cell: T.stone, col: leafHi, emi: 0.5, cap: "tb" });
    }
  } else {
    for (let k = 0; k < 2; k++) {
      const y0 = k * 1.5 * scale, rad = (1.55 - k * 0.45) * scale;
      tg.tube({ n: 7, y0, y1: y0 + 2.3 * scale, r0: [rad, rad], r1: [0.08 * scale, 0.08 * scale], cell: T.stone, col: k ? leafHi : leafB, emi: 0.48, cap: "b" });
    }
  }
  top.add(new THREE.Mesh(tg.build(), m.lit));
  mid.add(top);

  return { root, mid, top, x, z, phase: r() * Math.PI * 2, flex: (0.85 + r() * 0.35) / Math.max(0.75, scale * 0.85) };
}

// Builds a jagged, branching 3D lightning bolt ribbon + electric storm-cloud glow
// centered around local X=0, Z=0 (facing +/-Z, rotatable to face +/-X) descending
// from topY down to botY.
function makeLightningBolt(topY, botY, seed) {
  const r = rng(seed);
  const g = new Geo();

  const addRibbon = (pts, wCore, wHalo, coreCol, haloCol) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const w0 = wCore * (1 - i / pts.length * 0.45), w1 = wCore * (1 - (i + 1) / pts.length * 0.45);
      const h0 = wHalo * (1 - i / pts.length * 0.35), h1 = wHalo * (1 - (i + 1) / pts.length * 0.35);
      g.quad([a[0] - h0, a[1], 0], [a[0] + h0, a[1], 0], [b[0] + h1, b[1], 0], [b[0] - h1, b[1], 0], T.white, haloCol, 1);
      g.quad([a[0] - w0, a[1], 0.08], [a[0] + w0, a[1], 0.08], [b[0] + w1, b[1], 0.08], [b[0] - w1, b[1], 0.08], T.white, coreCol, 1);
    }
  };

  const segs = 9;
  const mainPts = [];
  let ox = 0;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const py = topY + (botY - topY) * f;
    if (i > 0) ox += (r() - 0.5) * 4.8;
    mainPts.push([ox, py]);
  }
  addRibbon(mainPts, 0.36, 1.55, [1.0, 1.0, 1.0], [0.36, 0.60, 1.0]);

  // 3 jagged forks branching downward off the main bolt
  for (let b = 0; b < 3; b++) {
    const si = 2 + b * 2;
    if (si >= mainPts.length - 1) break;
    const start = mainPts[si];
    const side = b & 1 ? 1 : -1;
    const fPts = [start];
    let fx = start[0], fy = start[1];
    for (let k = 1; k <= 4; k++) {
      fx += side * (1.8 + r() * 2.4);
      fy -= 2.8 + r() * 2.2;
      fPts.push([fx, fy]);
    }
    addRibbon(fPts, 0.20, 0.85, [0.94, 0.98, 1.0], [0.28, 0.48, 0.96]);
  }

  // Soft storm-cloud flash glow high in the cloud deck
  const topP = mainPts[1];
  const cw = 36, ch = 26;
  g.quad([topP[0] - cw, topP[1] - ch * 0.6, -0.2], [topP[0] + cw, topP[1] - ch * 0.6, -0.2], [topP[0] + cw, topP[1] + ch * 0.5, -0.2], [topP[0] - cw, topP[1] + ch * 0.5, -0.2], T.glow, [0.48, 0.66, 1.0], 1);

  const boltMat = makeMat({ unlit: true, fogScale: 0.0 });
  const mesh = new THREE.Mesh(g.build(), boltMat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, mat: boltMat, life: 0, dur: 0.5 };
}

// Adds distant storm lightning bolts around the open Roof arena too.
export function buildRoofLightning(parentGroup, W, D) {
  const group = new THREE.Group();
  const bolts = [801, 802, 803, 804].map((sd) => {
    const b = makeLightningBolt(46, 9, sd);
    group.add(b.mesh);
    return b;
  });
  parentGroup.add(group);
  return makeExteriorUpdater([], [], bolts, null, null, group, W, D, true);
}

// Builds the full Rainy City exterior streetscape surrounding a windowed library
// floor: wet avenues, curbs, sidewalks, streetlamps, city buildings with lit
// windows, animated cars, wind-blown trees, falling rain, and distant lightning.
export function buildExterior(parentGroup, map, themeName) {
  const { w: W, d: D } = map;
  const m = extMats();
  const group = new THREE.Group();
  const r = rng(themeName === "burnt" ? 319 : 142);
  const burnt = themeName === "burnt";

  const streetY = 5.15;
  const walkY = 5.45;
  const pad = 74;

  // Static exterior geometry batches: lit world, glowing lights/windows, distant sky
  const gLit = new Geo();
  const gGlow = new Geo();
  const gSky = new Geo();

  // 1. Smooth dark stormy night sky dome + distant Rainy City skyscraper silhouettes
  const cx = W / 2, cz = D / 2, skyR = Math.max(W, D) * 0.95 + 62, segs = 24;
  const botSky = burnt ? [0.24, 0.10, 0.08] : [0.11, 0.14, 0.28];
  const midSky = burnt ? [0.14, 0.06, 0.06] : [0.06, 0.09, 0.20];
  const topSky = burnt ? [0.07, 0.03, 0.04] : [0.03, 0.04, 0.11];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const p0 = [cx + Math.sin(a0) * skyR, cz + Math.cos(a0) * skyR];
    const p1 = [cx + Math.sin(a1) * skyR, cz + Math.cos(a1) * skyR];
    gSky.quadAO([p1[0], 0, p1[1]], [p0[0], 0, p0[1]], [p0[0], 24, p0[1]], [p1[0], 24, p1[1]], T.white, [botSky, botSky, midSky, midSky], 1);
    gSky.quadAO([p1[0], 24, p1[1]], [p0[0], 24, p0[1]], [p0[0], 78, p0[1]], [p1[0], 78, p1[1]], T.white, [midSky, midSky, topSky, topSky], 1);
  }
  const skyMat = makeMat({ fogScale: 0.0, double: true });
  const skyMesh = new THREE.Mesh(gSky.build(), skyMat);
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // Distant skyscraper silhouette ring outside the street blocks (below cloud line)
  const gDist = new Geo();
  const dr = rng(burnt ? 611 : 409);
  const towerR = Math.max(W, D) * 0.65 + 42;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + (dr() - 0.5) * 0.09;
    const dist = towerR + dr() * 14;
    const tx = cx + Math.sin(a) * dist, tz = cz + Math.cos(a) * dist;
    const tw = 7 + dr() * 7, th = 14 + dr() * 20;
    const tc = burnt ? [0.11, 0.07, 0.07] : [0.06, 0.08, 0.14];
    gDist.box(tx - tw / 2, 4, tz - tw / 2, tx + tw / 2, 4 + th, tz + tw / 2, { col: tc, emi: 0.85, skip: "d" });
    // Tiny distant lit office specks + occasional red roof aviation beacon
    if (dr() < 0.45) gGlow.card(tx, 4.6 + th, tz, 1.8, 1.8, T.glow, [1.0, 0.14, 0.10], 1);
  }
  const distMesh = new THREE.Mesh(gDist.build(), makeMat({ fogScale: 0.14 }));
  distMesh.frustumCulled = false;
  group.add(distMesh);

  // 2. Ground plane / wet asphalt base extending beyond the library perimeter
  const roadCol = burnt ? [0.18, 0.15, 0.15] : [0.16, 0.19, 0.26];
  const walkCol = burnt ? [0.26, 0.22, 0.21] : [0.25, 0.28, 0.34];
  const lawnCol = burnt ? [0.12, 0.13, 0.10] : [0.10, 0.17, 0.13];

  // Broad asphalt ground sheet below streetY
  gLit.quad([-pad, streetY, D + pad], [W + pad, streetY, D + pad], [W + pad, streetY, -pad], [-pad, streetY, -pad], T.concrete, roadCol, 0.38);

  // Library perimeter sidewalks + front/side courtyards (slightly elevated at walkY)
  const hubFront = themeName === "hub";
  const sWalk0 = hubFront ? D - 12 : D - 2;
  const sWalk1 = D + 3;
  const sRoadC = D + 9.5;
  const sFar0 = D + 16;
  const sFar1 = D + 36;
  // South courtyard & sidewalk
  gLit.box(-10, streetY, sWalk0, W + 10, walkY, sWalk1, { cell: T.stone, col: walkCol, emi: 0.42, skip: "d" });
  if (hubFront) {
    // Courtyard planted grass strips flanking the vestibule on the south side
    gLit.box(10, walkY + 0.02, sWalk0 + 1, 34, walkY + 0.09, D - 1, { cell: T.concrete, col: lawnCol, emi: 0.38, skip: "d" });
    gLit.box(56, walkY + 0.02, sWalk0 + 1, 80, walkY + 0.09, D - 1, { cell: T.concrete, col: lawnCol, emi: 0.38, skip: "d" });
  }
  // North sidewalk (z = -11..2)
  gLit.box(-10, streetY, -11, W + 10, walkY, 2, { cell: T.stone, col: walkCol, emi: 0.42, skip: "d" });
  // West sidewalk (x = -11..2)
  gLit.box(-11, streetY, -11, 2, walkY, D + 4, { cell: T.stone, col: walkCol, emi: 0.42, skip: "d" });
  // East sidewalk (x = W-2..W+11)
  gLit.box(W - 2, streetY, -11, W + 11, walkY, D + 4, { cell: T.stone, col: walkCol, emi: 0.42, skip: "d" });

  // Far-side sidewalks across the four avenues
  gLit.box(-pad, streetY, sFar0, W + pad, walkY, sFar1, { cell: T.stone, col: walkCol, emi: 0.38, skip: "d" });
  gLit.box(-pad, streetY, -44, W + pad, walkY, -24, { cell: T.stone, col: walkCol, emi: 0.38, skip: "d" });
  gLit.box(-44, streetY, -pad, -24, walkY, D + pad, { cell: T.stone, col: walkCol, emi: 0.38, skip: "d" });
  gLit.box(W + 24, streetY, -pad, W + 44, walkY, D + pad, { cell: T.stone, col: walkCol, emi: 0.38, skip: "d" });

  // Dashed amber road centerlines on all four streets (adds unmistakable street read!)
  const stripe = [0.76, 0.62, 0.24];
  for (let sx = -32; sx < W + 32; sx += 7) {
    gLit.quad([sx, streetY + 0.04, sRoadC + 0.2], [sx + 3.4, streetY + 0.04, sRoadC + 0.2], [sx + 3.4, streetY + 0.04, sRoadC - 0.2], [sx, streetY + 0.04, sRoadC - 0.2], T.white, stripe, 0.72);
    gLit.quad([sx, streetY + 0.04, -17.3], [sx + 3.4, streetY + 0.04, -17.3], [sx + 3.4, streetY + 0.04, -17.7], [sx, streetY + 0.04, -17.7], T.white, stripe, 0.72);
  }
  for (let sz = -26; sz < D + 26; sz += 7) {
    gLit.quad([-17.7, streetY + 0.04, sz + 3.4], [-17.3, streetY + 0.04, sz + 3.4], [-17.3, streetY + 0.04, sz], [-17.7, streetY + 0.04, sz], T.white, stripe, 0.72);
    gLit.quad([W + 17.3, streetY + 0.04, sz + 3.4], [W + 17.7, streetY + 0.04, sz + 3.4], [W + 17.7, streetY + 0.04, sz], [W + 17.3, streetY + 0.04, sz], T.white, stripe, 0.72);
  }

  // 3. Vintage curved iron streetlamps along the sidewalks (warm sodium glow + wet puddles)
  const addLamp = (lx, lz, armDx, armDz) => {
    const poleCol = [0.16, 0.18, 0.22];
    const lampH = 5.6;
    gLit.box(lx - 0.16, walkY, lz - 0.16, lx + 0.16, walkY + 0.7, lz + 0.16, { cell: T.tower, col: poleCol, emi: 0.35 });
    gLit.box(lx - 0.08, walkY + 0.7, lz - 0.08, lx + 0.08, walkY + lampH, lz + 0.08, { cell: T.tower, col: poleCol, emi: 0.35 });
    const hx = lx + armDx * 1.15, hz = lz + armDz * 1.15;
    gLit.box(Math.min(lx, hx) - 0.06, walkY + lampH - 0.1, Math.min(lz, hz) - 0.06, Math.max(lx, hx) + 0.06, walkY + lampH + 0.06, Math.max(lz, hz) + 0.06, { cell: T.tower, col: poleCol, emi: 0.35 });
    // Glowing sodium lantern
    const lc = burnt ? [1.0, 0.56, 0.26] : [1.0, 0.80, 0.44];
    gLit.box(hx - 0.22, walkY + lampH - 0.48, hz - 0.22, hx + 0.22, walkY + lampH - 0.06, hz + 0.22, { col: lc, emi: 1.0 });
    gGlow.card(hx, walkY + lampH - 0.3, hz, 3.0, 3.0, T.glow, [lc[0] * 0.75, lc[1] * 0.72, lc[2] * 0.65], 1);
    // Soft wet light reflection pool on the street below
    gGlow.quad([hx - 2.8, streetY + 0.06, hz + 2.8], [hx + 2.8, streetY + 0.06, hz + 2.8], [hx + 2.8, streetY + 0.06, hz - 2.8], [hx - 2.8, streetY + 0.06, hz - 2.8], T.glow, [lc[0] * 0.28, lc[1] * 0.24, lc[2] * 0.16], 1);
  };
  for (let lx = 8; lx <= W - 8; lx += 16) {
    addLamp(lx, sWalk1 - 0.8, 0, 1);
    addLamp(lx + 6, sFar0 + 0.8, 0, -1);
    addLamp(lx, -10.2, 0, -1);
    addLamp(lx + 6, -24.8, 0, 1);
  }
  for (let lz = 6; lz <= D - 6; lz += 16) {
    addLamp(-10.2, lz, -1, 0);
    addLamp(W + 10.2, lz, 1, 0);
  }

  // 4. Across-the-street Rainy City townhouses & storefronts (low enough to reveal
  // the stormy sky and distant forked lightning bolts above their rooftops!)
  const addBuilding = (x0, z0, bw, bd, bh, faceSide) => {
    const shade = 0.22 + r() * 0.12;
    const col = burnt ? [shade * 1.15, shade * 0.85, shade * 0.82] : [shade * 0.90, shade * 0.96, shade * 1.18];
    const tex = r() < 0.55 ? T.brickBig : T.stoneBig;
    gLit.box(x0, walkY, z0, x0 + bw, walkY + bh, z0 + bd, { cell: tex, top: T.concrete, col, emi: 0.42, skip: "d" });
    // Roof parapet trim
    gLit.box(x0 - 0.15, walkY + bh, z0 - 0.15, x0 + bw + 0.15, walkY + bh + 0.4, z0 + bd + 0.15, { cell: T.concrete, col: [col[0] * 0.85, col[1] * 0.85, col[2] * 0.92], emi: 0.38 });
    // Warm lit storefront + apartment windows on the side facing the library
    const floors = Math.max(1, Math.floor((bh - 1.4) / 2.9));
    const cols = Math.max(2, Math.floor(((faceSide === "N" || faceSide === "S") ? bw : bd) / 2.7));
    for (let fl = 0; fl < floors; fl++) {
      const wy = walkY + 1.3 + fl * 2.85;
      for (let c = 0; c < cols; c++) {
        if (fl > 0 && r() > 0.58) continue;
        if (fl === 0 && r() > 0.72) continue;
        const warm = fl === 0 || r() < 0.74;
        const wc = warm ? [1.0, 0.80, 0.44] : [0.58, 0.80, 1.0];
        const dim = 0.65 + r() * 0.35;
        const colW = [wc[0] * dim, wc[1] * dim, wc[2] * dim];
        const wh = fl === 0 ? 1.75 : 1.35;
        if (faceSide === "N") {
          const wx = x0 + 1.1 + c * ((bw - 2.2) / Math.max(1, cols - 1 || 1));
          gLit.quad([wx - 0.58, wy, z0 - 0.08], [wx + 0.58, wy, z0 - 0.08], [wx + 0.58, wy + wh, z0 - 0.08], [wx - 0.58, wy + wh, z0 - 0.08], T.white, colW, 0.98);
          if (r() < 0.45) gGlow.quad([wx - 1.2, wy - 0.4, z0 - 0.14], [wx + 1.2, wy - 0.4, z0 - 0.14], [wx + 1.2, wy + wh + 0.4, z0 - 0.14], [wx - 1.2, wy + wh + 0.4, z0 - 0.14], T.glow, [colW[0] * 0.32, colW[1] * 0.28, colW[2] * 0.22], 1);
        } else if (faceSide === "S") {
          const wx = x0 + 1.1 + c * ((bw - 2.2) / Math.max(1, cols - 1 || 1));
          gLit.quad([wx + 0.58, wy, z0 + bd + 0.08], [wx - 0.58, wy, z0 + bd + 0.08], [wx - 0.58, wy + wh, z0 + bd + 0.08], [wx + 0.58, wy + wh, z0 + bd + 0.08], T.white, colW, 0.98);
          if (r() < 0.45) gGlow.quad([wx + 1.2, wy - 0.4, z0 + bd + 0.14], [wx - 1.2, wy - 0.4, z0 + bd + 0.14], [wx - 1.2, wy + wh + 0.4, z0 + bd + 0.14], [wx + 1.2, wy + wh + 0.4, z0 + bd + 0.14], T.glow, [colW[0] * 0.32, colW[1] * 0.28, colW[2] * 0.22], 1);
        } else if (faceSide === "W") {
          const wz = z0 + 1.1 + c * ((bd - 2.2) / Math.max(1, cols - 1 || 1));
          gLit.quad([x0 - 0.08, wy, wz + 0.58], [x0 - 0.08, wy, wz - 0.58], [x0 - 0.08, wy + wh, wz - 0.58], [x0 - 0.08, wy + wh, wz + 0.58], T.white, colW, 0.98);
        } else if (faceSide === "E") {
          const wz = z0 + 1.1 + c * ((bd - 2.2) / Math.max(1, cols - 1 || 1));
          gLit.quad([x0 + bw + 0.08, wy, wz - 0.58], [x0 + bw + 0.08, wy, wz + 0.58], [x0 + bw + 0.08, wy + wh, wz + 0.58], [x0 + bw + 0.08, wy + wh, wz - 0.58], T.white, colW, 0.98);
        }
      }
    }
  };

  // South row of low townhouses/shops across South Avenue (open storm sky above!)
  for (let bx = -18; bx < W + 16; ) {
    const bw = 8 + Math.floor(r() * 6), bd = 9 + Math.floor(r() * 5), bh = 6 + Math.floor(r() * 6);
    addBuilding(bx, sFar0 + 4 + Math.floor(r() * 3), bw, bd, bh, "N");
    bx += bw + 4 + Math.floor(r() * 5);
  }
  // North row of buildings across North Avenue (low-to-mid height so sky & lightning dominate upper panes)
  for (let bx = -18; bx < W + 16; ) {
    const bw = 8 + Math.floor(r() * 7), bd = 9 + Math.floor(r() * 5), bh = 7 + Math.floor(r() * 7);
    addBuilding(bx, -39 - Math.floor(r() * 3), bw, bd, bh, "S");
    bx += bw + 4 + Math.floor(r() * 5);
  }
  // West row of buildings
  for (let bz = -14; bz < D + 14; ) {
    const bd = 8 + Math.floor(r() * 6), bw = 9 + Math.floor(r() * 5), bh = 7 + Math.floor(r() * 6);
    addBuilding(-39 - Math.floor(r() * 3), bz, bw, bd, bh, "E");
    bz += bd + 4 + Math.floor(r() * 5);
  }
  // East row of buildings
  for (let bz = -14; bz < D + 14; ) {
    const bd = 8 + Math.floor(r() * 6), bw = 9 + Math.floor(r() * 5), bh = 7 + Math.floor(r() * 6);
    addBuilding(W + 27 + Math.floor(r() * 3), bz, bw, bd, bh, "W");
    bz += bd + 4 + Math.floor(r() * 5);
  }

  group.add(new THREE.Mesh(gLit.build(), m.lit));
  const staticGlow = new THREE.Mesh(gGlow.build(), m.glow);
  staticGlow.renderOrder = 1;
  group.add(staticGlow);

  // 5. Wind-blown courtyard & boulevard trees positioned to FRAME each window
  // without blocking the view of the passing cars or distant lightning sky!
  const trees = [];
  const treeSpots = [
    ...(hubFront ? [
      // South atrium windows are at x=19.5, 31.5, 61.5, 73.5; vestibule at x=43.5
      [13.5, D - 4.5, 1.15, 0], [25.5, D - 5.2, 1.22, 0], [34.5, D - 0.8, 1.02, 1],
      [37.8, D + 1.4, 1.05, 0], [49.2, D + 1.2, 1.08, 0], [56.2, D - 1.5, 1.05, 1],
      [67.5, D - 5.0, 1.24, 0], [79.5, D - 4.2, 1.18, 0],
    ] : []),
    // Across South Avenue sidewalk trees
    [15, sFar0 + 1.6, 1.15, 0], [40, sFar0 + 1.8, 1.10, 1], [67, sFar0 + 1.6, 1.20, 0],
    // North avenue tall boulevard trees (framing north windows at x=22, 37, 55, 70)
    [15.5, -7.2, 1.42, 0], [29.5, -7.6, 1.38, 1], [45.5, -7.0, 1.48, 0],
    [62.5, -7.5, 1.42, 0], [77.5, -7.2, 1.38, 1],
    [25, -25.8, 1.30, 0], [56, -26.0, 1.35, 0],
    // West sidewalk trees
    [-7.4, 13, 1.32, 0], [-7.8, 28, 1.28, 1], [-7.4, 44, 1.22, 0],
    // East sidewalk trees (framing east windows at z=13.5, 22.5)
    [W + 7.4, 7.5, 1.38, 0], [W + 7.8, 18.0, 1.34, 0], [W + 7.4, 29.0, 1.32, 1], [W + 7.2, 43, 1.25, 0],
  ];
  treeSpots.forEach(([tx, tz, sc, st], idx) => {
    const tr = makeTree(tx, walkY, tz, sc, st, 500 + idx * 17, m);
    group.add(tr.root);
    trees.push(tr);
  });

  // 6. Animated cars driving along all 4 streets in both directions
  const carPalette = [
    [0.24, 0.34, 0.56], // midnight navy
    [0.68, 0.18, 0.20], // ruby burgundy
    [0.95, 0.76, 0.18], // rainy city yellow cab
    [0.34, 0.36, 0.42], // slate silver
    [0.20, 0.44, 0.30], // dark emerald
    [0.72, 0.70, 0.66], // pearl sedan
  ];
  const cars = [];
  const spawnLane = (axis, fixedCoord, dir, count, minP, maxP) => {
    const span = maxP - minP;
    for (let i = 0; i < count; i++) {
      const ci = (cars.length) % carPalette.length;
      const isTaxi = ci === 2;
      const mesh = makeCarMesh(carPalette[ci], isTaxi, m);
      // Orient car facing travel direction (car mesh faces +X by default)
      if (axis === "x") mesh.rotation.y = dir > 0 ? 0 : Math.PI;
      else mesh.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(mesh);
      const pos = minP + ((i + 0.18 + r() * 0.55) / count) * span;
      const speed = (10.5 + r() * 5.2) * dir;
      cars.push({ mesh, axis, fixed: fixedCoord, pos, minP, maxP, speed, baseY: streetY + 0.02, phase: r() * Math.PI * 2 });
    }
  };
  // South Avenue (two-way traffic right outside front & atrium windows!)
  spawnLane("x", sRoadC - 2.7, 1, 5, -36, W + 36);
  spawnLane("x", sRoadC + 3.1, -1, 5, -36, W + 36);
  // North Avenue (two-way traffic visible below north mezzanine windows!)
  spawnLane("x", -14.8, -1, 4, -36, W + 36);
  spawnLane("x", -20.6, 1, 4, -36, W + 36);
  // West Street
  spawnLane("z", -14.8, 1, 3, -32, D + 32);
  spawnLane("z", -20.6, -1, 2, -32, D + 32);
  // East Street
  spawnLane("z", W + 14.8, -1, 3, -32, D + 32);
  spawnLane("z", W + 20.6, 1, 2, -32, D + 32);

  // 7. Pool of 4 distinct branching lightning bolts positioned dynamically on the
  // distant stormy horizon in front of the player whenever a strike fires!
  const bolts = [901, 902, 903, 904].map((sd) => {
    const b = makeLightningBolt(48, 10, sd);
    group.add(b.mesh);
    return b;
  });

  // 8. Exterior falling rain (two tiled 18-unit scrolling sheets -> zero wrap-seam stretching!)
  const rg = new Geo();
  const rr = rng(713);
  const rainCol = burnt ? [0.36, 0.26, 0.24] : [0.28, 0.40, 0.66];
  const rainSpanY = 18;
  const addRainBand = (x0, x1, z0, z1, count) => {
    for (let i = 0; i < count; i++) {
      const rx = x0 + rr() * (x1 - x0), ry = rr() * rainSpanY, rz = z0 + rr() * (z1 - z0);
      for (let tile = 0; tile < 2; tile++) {
        const y = ry + tile * rainSpanY;
        const sl = 0.08;
        if (i & 1) rg.quad([rx, y, rz], [rx + 0.035, y, rz], [rx + 0.035 + sl, y + 0.85, rz], [rx + sl, y + 0.85, rz], T.white, rainCol, 1);
        else rg.quad([rx, y, rz], [rx, y, rz + 0.035], [rx + sl, y + 0.85, rz + 0.035], [rx + sl, y + 0.85, rz], T.white, rainCol, 1);
      }
    }
  };
  if (hubFront) {
    // Strictly outside vestibule (x=35..54, z=48..57)
    addRainBand(-4, 32, D - 10, D + 1, 110);
    addRainBand(57, W + 4, D - 10, D + 1, 110);
  }
  addRainBand(-8, W + 8, D + 2, sFar0 + 4, 280); // south avenue
  addRainBand(-8, W + 8, -26, -3, 240);         // north avenue
  addRainBand(-24, -4, -6, D + 6, 120);         // west street
  addRainBand(W + 4, W + 24, -6, D + 6, 120);   // east street
  const rainMesh = new THREE.Mesh(rg.build(), makeMat({ unlit: true, fogScale: 0.24 }));
  rainMesh.frustumCulled = false;
  group.add(rainMesh);

  parentGroup.add(group);
  return makeExteriorUpdater(cars, trees, bolts, skyMat, rainMesh, group, W, D, false);
}

// Per-frame animator for cars, intermittent wind gusts on trees, exterior rain
// sheets, and occasional distant lightning strikes synced with thunder.
function makeExteriorUpdater(cars, trees, bolts, skyMat, rainMesh, group, W, D, isRoof) {
  let windGust = 0.15;
  let windTarget = 0.15;
  let gustTimer = 2.8;
  let silentBoltTimer = 4.2;
  let nextBolt = 0;
  const fwd = new THREE.Vector3();

  const triggerBolt = (cam, dur = 0.56) => {
    if (!bolts.length) return;
    const b = bolts[nextBolt++ % bolts.length];
    let bx = W / 2, bz = D + 44, rotY = 0;
    if (cam) {
      cam.getWorldDirection(fwd);
      const hLen = Math.hypot(fwd.x, fwd.z) || 1;
      const fx = fwd.x / hLen, fz = fwd.z / hLen;
      const dist = isRoof ? 52 : 44;
      // Place bolt in the distant sky along the camera's look direction, guaranteed outside the building!
      const jitter = (Math.random() - 0.5) * 9;
      const px = cam.position.x + fx * (dist + 18) - fz * jitter;
      const pz = cam.position.z + fz * (dist + 18) + fx * jitter;
      if (Math.abs(fz) >= Math.abs(fx)) {
        bz = fz > 0 ? Math.max(D + 38, pz) : Math.min(-38, pz);
        bx = px;
        rotY = 0;
      } else {
        bx = fx > 0 ? Math.max(W + 38, px) : Math.min(-38, px);
        bz = pz;
        rotY = Math.PI / 2;
      }
    }
    b.mesh.position.set(bx, 0, bz);
    b.mesh.rotation.y = rotY;
    b.mesh.scale.x = Math.random() < 0.5 ? 1 : -1;
    b.life = dur;
    b.dur = dur;
    b.mesh.visible = true;
    b.mat.uniforms.uTint.value.setScalar(1.0);
    return b;
  };

  // Exposed helper so tests/debug scripts can fire a bolt or gust deterministically.
  const api = {
    triggerBolt,
    setGust(val) { windGust = windTarget = val; gustTimer = 4; },
    update(dt, t, flash, boltFired, cam) {
      // 1. Move cars along their lanes with subtle suspension bounce
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        c.pos += c.speed * dt;
        const span = c.maxP - c.minP;
        if (c.pos > c.maxP) c.pos -= span;
        else if (c.pos < c.minP) c.pos += span;
        const bob = Math.sin(t * 15 + c.phase) * 0.025;
        if (c.axis === "x") c.mesh.position.set(c.pos, c.baseY + bob, c.fixed);
        else c.mesh.position.set(c.fixed, c.baseY + bob, c.pos);
      }

      // 2. Intermittent wind gusts sweeping across the boulevard trees
      gustTimer -= dt;
      if (gustTimer <= 0) {
        if (windTarget > 0.45) {
          // Ease back to calm rainy breeze between gusts
          windTarget = 0.10 + Math.random() * 0.14;
          gustTimer = 4.0 + Math.random() * 5.0;
        } else {
          // Roll in a strong gust that visibly bends the trees!
          windTarget = 0.78 + Math.random() * 0.55;
          gustTimer = 2.4 + Math.random() * 2.2;
        }
      }
      const windLerp = Math.min(1, dt * (windTarget > windGust ? 2.1 : 1.1));
      windGust += (windTarget - windGust) * windLerp;

      if (rainMesh) {
        // Scroll the two-tile exterior rain sheet seamlessly downward (zero wrap-seam stretching)
        rainMesh.position.y = -((t * 21) % 18);
      }

      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        // Traveling wind-front wave across the city so trees bend sequentially
        const wave = 0.72 + 0.28 * Math.sin(t * 1.4 - tr.x * 0.055 - tr.z * 0.035);
        const g = windGust * wave;
        const sway = Math.sin(t * (1.7 + g * 1.6) + tr.phase) * (0.025 + g * 0.055);
        const flutter = Math.sin(t * 5.6 + tr.phase * 2.3) * g * 0.042;
        const lean = (g * 0.15 + sway) * tr.flex;
        const cross = (g * 0.06 + Math.cos(t * 1.45 + tr.phase) * (0.018 + g * 0.03)) * tr.flex;
        tr.mid.rotation.z = -lean;
        tr.mid.rotation.x = cross;
        tr.top.rotation.z = -(lean * 1.15 + flutter);
        tr.top.rotation.x = cross * 1.1 + Math.sin(t * 4.9 + tr.phase) * g * 0.028;
      }

      // 3. Distant lightning strikes (synced to game thunder + occasional distant heat-lightning)
      if (boltFired) {
        triggerBolt(cam, 0.56);
        silentBoltTimer = 4.5 + Math.random() * 5.5;
      } else {
        silentBoltTimer -= dt;
        if (silentBoltTimer <= 0) {
          silentBoltTimer = 5.5 + Math.random() * 6.5;
          triggerBolt(cam, 0.36);
        }
      }

      let maxBoltGlow = 0;
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        if (b.life > 0) {
          b.life = Math.max(0, b.life - dt);
          const p = 1 - b.life / b.dur;
          // Realistic double-stroke lightning flicker envelope
          let k = 0;
          if (p < 0.14) k = 1.0;
          else if (p < 0.24) k = 0.28;
          else if (p < 0.44) k = 0.95;
          else k = Math.max(0, 1 - (p - 0.44) / 0.56) * 0.85;
          b.mesh.visible = k > 0.04;
          b.mat.uniforms.uTint.value.setScalar(k);
          if (k > maxBoltGlow) maxBoltGlow = k;
        } else {
          b.mesh.visible = false;
        }
      }

      if (skyMat) {
        // Storm clouds briefly illuminate electric blue-white during distant strikes
        const glow = Math.max(flash * 0.85, maxBoltGlow * 0.95);
        skyMat.uniforms.uAdd.value.setRGB(glow * 0.22, glow * 0.28, glow * 0.52);
      }
    },
  };
  return api;
}
