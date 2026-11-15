// The Rainy City Public Library as a 3D model, built from the floor plan.
//
// Every still in public/library-walkthrough/ starts here: each camera spot is
// rendered four ways (north, east, south, west, 90 degrees each, so the edges
// of neighbouring views meet), and that render is what the image model paints
// over. Because every view comes from one model, the views agree with each
// other and with the in-game floor directory.
//
// Units are metres. x runs east, z runs south (so north is -z), y is up.
// The building sits on a 0.9 m plinth: ground floor at G, upper floor at U.
//
//   x: 0      6.6       14.4                30
//      | stair | lobby   | great hall:         |      z = 0   (north wall)
//      | hall    (open)  | stacks, tables,     |
//      |-------|         | periodicals, under  |      z = 7.8
//      |office |  rest-  | a long skylight     |
//      |  |WC  |  rooms  |                     |      z = 12  (south facade)
//                 [porch]
//                 [steps]
//                 plaza, fountain at (10.5, 23)
//
// Upstairs, the reading room fills the glass wing and has a balcony over the
// great hall, which is one tall room open to the roof.
// The secret room is behind the stacks' north wall, z -3.4 to 0.

export const G = 0.9;
export const U = G + 3.6;
const EYE = 1.6;

// Camera spots. `face` is the facing used for close-ups, which have one view.
export const SPOTS = {
  plaza:    { at: [10.5, EYE, 28.6] },
  porch:    { at: [10.5, G + EYE, 14.2] },
  lobby:    { at: [10.5, G + EYE, 8.6] },
  lisa:     { at: [10.5, G + 1.5, 6.9], face: "n", hfov: 52 },
  hall:     { at: [3.6, G + EYE, 4.6] },
  office:   { at: [2.3, G + EYE, 9.9] },
  stacks:   { at: [18.3, G + EYE, 6] },
  bookcase: { at: [18.3, G + EYE, 3.3], face: "n", hfov: 64 },
  secret:   { at: [18.3, G + EYE, -1.5], hfov: 96 },
  news:     { at: [26, G + EYE, 6] },
  reading:  { at: [4.0, U + EYE, 3.6] },
};

export function build(THREE, opts = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2030);
  const ids = [];            // every mesh that has an id, for the hotspot pass
  const portals = [];        // invisible boxes you click to walk somewhere

  // ---- Textures, drawn on canvases so there is nothing to download --------
  const tex = (w, h, draw, rx = 1, ry = 1) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[(rnd() * a.length) | 0];

  const T = {
    tiles: () => tex(256, 256, (g) => {
      const C = ["#c0702c", "#7a4320", "#d79a55", "#5d3418"];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = C[(i + j * 3 + ((i * j) % 2)) % 4]; g.fillRect(i * 64, j * 64, 64, 64); }
      g.strokeStyle = "rgba(0,0,0,.25)"; for (let i = 0; i <= 4; i++) { g.strokeRect(0, i * 64, 256, 0); g.strokeRect(i * 64, 0, 0, 256); }
    }),
    paving: () => tex(128, 128, (g) => { g.fillStyle = "#5a5f66"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#3b3f45"; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); }),
    plaster: () => tex(64, 64, (g) => { g.fillStyle = "#cbbfa8"; g.fillRect(0, 0, 64, 64); }),
    ceiling: () => tex(128, 128, (g) => { g.fillStyle = "#e4dfd2"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#a9a393"; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); }),
    slats: () => tex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#a8661e" : "#c98a35"; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = "#3a2410"; for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 2, 64); }),
    panel: () => tex(128, 128, (g) => { g.fillStyle = "#3d2614"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#24160b"; g.lineWidth = 4; for (let i = 0; i < 4; i++) g.strokeRect(i * 32 + 2, 2, 28, 124); }),
    wood: () => tex(128, 32, (g) => { g.fillStyle = "#7a4a22"; g.fillRect(0, 0, 128, 32); g.strokeStyle = "rgba(40,20,5,.35)"; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 4 + rnd() * 3); g.lineTo(128, i * 4 + rnd() * 3); g.stroke(); } }),
    books: () => tex(512, 256, (g) => {
      g.fillStyle = "#c9c2ae"; g.fillRect(0, 0, 512, 256);
      const C = ["#7c2b25", "#2c4a6e", "#3c6b3a", "#c49a3a", "#5c3a6b", "#a8532a", "#25303d", "#8a8a7a", "#b33a3a", "#2f6b6b"];
      for (let row = 0; row < 5; row++) {
        let x = 4; const y0 = row * 51 + 4;
        while (x < 508) { const w = 6 + rnd() * 10, h = 34 + rnd() * 12; g.fillStyle = pick(C); g.fillRect(x, y0 + 46 - h, w, h); x += w + 1; }
        g.fillStyle = "#a59f8c"; g.fillRect(0, y0 + 46, 512, 5);
      }
    }),
    oldbooks: () => tex(512, 256, (g) => {
      g.fillStyle = "#2a170a"; g.fillRect(0, 0, 512, 256);
      const C = ["#5b2c1a", "#3b2a1a", "#6b4a24", "#2a3a4a", "#4a1e1e", "#6e5a2e"];
      for (let row = 0; row < 5; row++) {
        let x = 4; const y0 = row * 51 + 4;
        while (x < 508) { const w = 9 + rnd() * 9, h = 36 + rnd() * 8; g.fillStyle = pick(C); g.fillRect(x, y0 + 46 - h, w, h); g.fillStyle = "#c9a54a"; g.fillRect(x + 2, y0 + 50 - h, w - 4, 2); x += w + 1; }
        g.fillStyle = "#4a2a12"; g.fillRect(0, y0 + 46, 512, 5);
      }
    }),
    drawers: () => tex(256, 256, (g) => {
      g.fillStyle = "#8a5424"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
        const x = i * 42 + 3, y = j * 32 + 3; g.fillStyle = "#c7843e"; g.fillRect(x, y, 38, 28);
        g.fillStyle = "#f1e6c8"; g.fillRect(x + 12, y + 5, 14, 7); g.fillStyle = "#d9b04a"; g.beginPath(); g.arc(x + 19, y + 19, 3, 0, 7); g.fill();
      }
    }),
    city: () => tex(128, 256, (g) => { g.fillStyle = "#23252c"; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { g.fillStyle = rnd() < 0.3 ? "#e9c46a" : "#30333b"; g.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); } }),
    directory: () => tex(512, 360, (g) => {
      // The floor directory sign in the lobby is the plan itself.
      g.fillStyle = "#f3efe2"; g.fillRect(0, 0, 512, 360); g.strokeStyle = "#2c3e50"; g.lineWidth = 4;
      const R = [[0, 0, 22, 26], [0, 26, 11, 14], [22, 0, 26, 40], [48, 0, 52, 40]];
      for (const [x, y, w, h] of R) g.strokeRect(20 + x * 4.7, 60 + y * 5.6, w * 4.7, h * 5.6);
      g.fillStyle = "#2c3e50"; g.font = "bold 26px Georgia"; g.fillText("FLOOR DIRECTORY", 140, 40);
      g.fillStyle = "#c8443a"; g.beginPath(); g.arc(20 + 35 * 4.7, 60 + 30 * 5.6, 8, 0, 7); g.fill();
    }),
    cork: () => tex(256, 192, (g) => {
      g.fillStyle = "#b5884f"; g.fillRect(0, 0, 256, 192);
      for (let i = 0; i < 9; i++) { g.fillStyle = pick(["#fbf6e6", "#ffffff", "#f2e27a", "#e8e8e8"]); g.save(); g.translate(20 + (i % 3) * 80 + rnd() * 10, 18 + ((i / 3) | 0) * 60); g.rotate((rnd() - 0.5) * 0.2); g.fillRect(0, 0, 56, 44); g.restore(); }
    }),
    clippings: () => tex(256, 192, (g) => {
      g.fillStyle = "#b5884f"; g.fillRect(0, 0, 256, 192);
      for (let i = 0; i < 14; i++) { g.fillStyle = pick(["#efe7d0", "#d8d0b8", "#333", "#f6f0dc"]); g.fillRect(rnd() * 220, rnd() * 160, 30 + rnd() * 20, 24 + rnd() * 16); }
      g.strokeStyle = "#b00"; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(rnd() * 256, rnd() * 192); g.stroke();
    }),
  };
  const M = {};
  const std = (o) => new THREE.MeshLambertMaterial(o);
  M.plaster = std({ map: T.plaster() });
  M.plasterDark = std({ color: 0x8f8574 });
  M.ceiling = std({ map: T.ceiling() });
  M.wood = std({ map: T.wood() });
  M.darkwood = std({ color: 0x3d2614 });
  M.metal = std({ color: 0xc9c2ae });
  M.steel = std({ color: 0x8a8f96 });
  M.black = std({ color: 0x15161a });
  M.beige = std({ color: 0xd6cfba });
  M.brass = std({ color: 0xc9a54a, emissive: 0x2a1e00 });
  M.green = std({ color: 0x2f6b3a, emissive: 0x0b2a12 });
  M.shrub = std({ color: 0x2f4a2a });
  M.water = std({ color: 0x2a4a6a, emissive: 0x0a1624 });
  M.stone = std({ color: 0x7c7f84 });
  M.road = std({ color: 0x2c2f35 });
  M.glass = new THREE.MeshLambertMaterial({ color: 0x324560, transparent: true, opacity: 0.28, depthWrite: false });
  M.frosted = std({ color: 0xaab4bd, transparent: true, opacity: 0.85 });
  M.screen = std({ color: 0x1d2420, emissive: 0x0a120c });
  M.paper = std({ color: 0xefe7d0 });
  M.red = std({ color: 0x8a2a22 });
  M.lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
  M.tube = new THREE.MeshBasicMaterial({ color: 0xf6f6ee });
  M.redLight = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  const tiled = (factory, rx, ry) => { const t = factory(); t.repeat.set(rx, ry); return std({ map: t }); };

  // ---- Builders --------------------------------------------------------------
  const add = (mesh, id, desc) => {
    if (id || desc) { mesh.userData.id = id || "d:" + desc; mesh.userData.desc = desc; ids.push(mesh); }
    scene.add(mesh); return mesh;
  };
  // box from min corner to max corner
  const box = (a, b, mat, id, desc) => {
    const g = new THREE.BoxGeometry(Math.abs(b[0] - a[0]) || 0.01, Math.abs(b[1] - a[1]) || 0.01, Math.abs(b[2] - a[2]) || 0.01);
    const m = new THREE.Mesh(g, mat);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    return add(m, id, desc);
  };
  const cyl = (x, y0, z, r, h, mat, id, desc, r2 = r, seg = 24) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat);
    m.position.set(x, y0 + h / 2, z); return add(m, id, desc);
  };
  const sphere = (x, y, z, r, mat, id, desc) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); return add(m, id, desc); };
  const light = (x, y, z, color = 0xfff1d6, intensity = 2.2, dist = 9) => { const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); scene.add(l); };
  // A doorway you can click. `from` is the spot it's clicked from, because the
  // same opening leads somewhere different depending on which side you stand.
  const portal = (a, b, go, from) => { const m = box(a, b, new THREE.MeshBasicMaterial({ visible: false }), "go:" + go); m.userData.portal = from; portals.push(m); return m; };

  // A wall along x (z fixed) or along z (x fixed), with rectangular holes.
  // holes: [from, to, y0, y1] along the wall.
  const wallX = (z, x0, x1, y0, y1, mat, holes = [], t = 0.2) => wallRun("x", z, x0, x1, y0, y1, mat, holes, t);
  const wallZ = (x, z0, z1, y0, y1, mat, holes = [], t = 0.2) => wallRun("z", x, z0, z1, y0, y1, mat, holes, t);
  function wallRun(axis, c, a0, a1, y0, y1, mat, holes, t) {
    const pieces = [];
    const hs = holes.slice().sort((p, q) => p[0] - q[0]);
    let a = a0;
    for (const [h0, h1, hy0, hy1] of hs) {
      if (h0 > a) pieces.push([a, h0, y0, y1]);
      if (hy0 > y0) pieces.push([h0, h1, y0, hy0]);
      if (hy1 < y1) pieces.push([h0, h1, hy1, y1]);
      a = h1;
    }
    if (a < a1) pieces.push([a, a1, y0, y1]);
    for (const [p0, p1, q0, q1] of pieces) {
      if (axis === "x") box([p0, q0, c - t / 2], [p1, q1, c + t / 2], mat);
      else box([c - t / 2, q0, p0], [c + t / 2, q1, p1], mat);
    }
  }
  // A glass curtain wall with black mullions every `step` metres.
  function curtain(axis, c, a0, a1, y0, y1, step = 1.2, transoms = [], holes = []) {
    const glassPieces = [];
    let a = a0;
    for (const [h0, h1] of holes.slice().sort((p, q) => p[0] - q[0])) { if (h0 > a) glassPieces.push([a, h0]); a = h1; }
    if (a < a1) glassPieces.push([a, a1]);
    for (const [p0, p1] of glassPieces) {
      if (axis === "x") box([p0, y0, c - 0.02], [p1, y1, c + 0.02], M.glass);
      else box([c - 0.02, y0, p0], [c + 0.02, y1, p1], M.glass);
    }
    for (let s = a0; s <= a1 + 1e-6; s += step) {
      if (axis === "x") box([s - 0.04, y0, c - 0.06], [s + 0.04, y1, c + 0.06], M.black);
      else box([c - 0.06, y0, s - 0.04], [c + 0.06, y1, s + 0.04], M.black);
    }
    for (const y of [y0, y1, ...transoms]) {
      if (axis === "x") box([a0, y - 0.05, c - 0.06], [a1, y + 0.05, c + 0.06], M.black);
      else box([c - 0.06, y - 0.05, a0], [c + 0.06, y + 0.05, a1], M.black);
    }
  }
  // A shelving unit running along z, books on both long faces.
  function shelfZ(x, z0, z1, h = 2.2, d = 0.45, books = T.books, y = G, id = "shelves", desc = "honey oak library shelving packed with colourful books") {
    const t = books(); t.repeat.set((z1 - z0) / 1.6, h / 2.2);
    const bm = std({ map: t });
    const g = new THREE.BoxGeometry(d, h, z1 - z0);
    const m = new THREE.Mesh(g, [bm, bm, M.wood, M.wood, M.wood, M.wood]);
    m.position.set(x, y + h / 2, (z0 + z1) / 2);
    return add(m, id, desc);
  }
  // A table with legs, and wooden chairs pulled up to its long sides.
  function table(x0, z0, x1, z1, y, id, desc, chairs = true) {
    box([x0, y + 0.72, z0], [x1, y + 0.77, z1], M.wood, id, desc);
    for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1]]) box([x - 0.04, y, z - 0.04], [x + 0.04, y + 0.72, z + 0.04], M.wood, id);
    if (!chairs) return;
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.0) { chair(x, z0 - 0.35, y, -1); chair(x, z1 + 0.35, y, 1); }
  }
  function chair(x, z, y, side) {
    box([x - 0.22, y + 0.44, z - 0.22], [x + 0.22, y + 0.48, z + 0.22], M.wood, "d:chairs", "wooden library chairs");
    box([x - 0.22, y + 0.48, z + side * 0.2 - 0.03], [x + 0.22, y + 0.95, z + side * 0.2 + 0.03], M.wood, "d:chairs");
    for (const dx of [-0.19, 0.19]) for (const dz of [-0.19, 0.19]) box([x + dx - 0.02, y, z + dz - 0.02], [x + dx + 0.02, y + 0.44, z + dz + 0.02], M.darkwood, "d:chairs");
  }
  // A white glass globe hanging on a rod from the ceiling at `top`.
  function pendant(x, z, top, y) {
    box([x - 0.01, y, z - 0.01], [x + 0.01, top, z + 0.01], M.black);
    sphere(x, y - 0.2, z, 0.2, M.globe, "d:pendants", "white glass globe pendant lamps glowing warm");
    light(x, y - 0.5, z, 0xffe2b0, 2.4, 9);
  }
  function plant(x, z, y = G, s = 1) {
    cyl(x, y, z, 0.28 * s, 0.5 * s, M.pot, "d:plant", "big leafy potted plant", 0.34 * s);
    sphere(x, y + 1.0 * s, z, 0.6 * s, M.leaf, "d:plant");
    sphere(x + 0.2 * s, y + 1.5 * s, z - 0.1, 0.42 * s, M.leaf, "d:plant");
  }
  function shelfX(z, x0, x1, h = 2.2, d = 0.4, books = T.books, id = "shelves", desc = "bookshelf packed with books", y = G) {
    const t = books(); t.repeat.set((x1 - x0) / 1.6, 1);
    const bm = std({ map: t });
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, d), [M.darkwood, M.darkwood, M.darkwood, M.darkwood, bm, bm]);
    m.position.set((x0 + x1) / 2, y + h / 2, z);
    return add(m, id, desc);
  }
  const floor = (x0, z0, x1, z1, y, mat) => box([x0, y - 0.15, z0], [x1, y, z1], mat);
  const lamppost = (x, z, id = "lamppost") => {
    cyl(x, 0, z, 0.08, 3.6, M.black, id, "black lamp post");
    sphere(x, 3.85, z, 0.28, M.lampGlow, id, "glowing globe lamp");
    light(x, 3.6, z, 0xffd9a0, 8, 14);
  };
  const bench = (x, z, rot = 0, id = "bench") => {
    const grp = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), M.wood); seat.position.set(0, 0.45, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.06), M.wood); back.position.set(0, 0.75, 0.24);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.5), M.black); l1.position.set(-0.8, 0.22, 0);
    const l2 = l1.clone(); l2.position.x = 0.8;
    grp.add(seat, back, l1, l2); grp.position.set(x, 0, z); grp.rotation.y = rot;
    grp.traverse((o) => { if (o.isMesh) { o.userData.id = id; o.userData.desc = "wooden slatted bench"; ids.push(o); } });
    scene.add(grp);
  };
  const tree = (x, z, y = 0) => {
    box([x - 0.9, y, z - 0.9], [x + 0.9, y + 0.5, z + 0.9], M.stone, "d:planter", "square stone planter");
    cyl(x, y + 0.5, z, 0.12, 1.4, M.darkwood);
    sphere(x, y + 2.6, z, 1.25, M.shrub, "tree", "round clipped tree");
  };

  // ---- The ground: plaza, plinth, streets, the city -------------------------
  floor(-40, 14.4, 60, 37, 0.0, (() => { const t = T.paving(); t.repeat.set(50, 12); return std({ map: t }); })());
  floor(-40, 37, 60, 46, -0.02, M.road);
  floor(32, -20, 46, 37, -0.02, M.road);
  floor(-40, -20, 32, 14.4, 0.0, M.stone);
  box([-0.3, 0, -4.8], [30.3, G - 0.02, 14.4], M.stone);   // plinth, a hair below the floors so they don't flicker
  // Steps from the plaza up to the porch.
  for (let i = 0; i < 5; i++) box([8.0, 0, 14.4 + i * 0.48], [13.0, G - i * 0.18, 14.4 + (i + 1) * 0.48], M.stone, "d:steps", "wide stone steps");
  // Fountain.
  cyl(10.5, 0, 23, 2.5, 0.55, M.stone, "fountain", "round stone fountain basin", 2.5, 40);
  cyl(10.5, 0.4, 23, 2.25, 0.17, M.water, "fountain", "water in the fountain", 2.25, 40);
  cyl(10.5, 0.55, 23, 0.25, 0.9, M.stone, "fountain");
  for (const [dx, h] of [[0, 1.8], [0.5, 1.2], [-0.5, 1.2], [0, 1.2]]) cyl(10.5 + dx, 0.6, 23 + (dx === 0 && h < 1.5 ? 0.5 : 0), 0.06, h, std({ color: 0xcfe3f0, transparent: true, opacity: 0.6 }), "fountain", "fountain jets of water");
  for (const [x, z] of [[2, 19], [19, 19], [2, 29], [19, 29], [-6, 22], [27, 22]]) lamppost(x, z);
  bench(5.5, 23, Math.PI / 2); bench(15.5, 23, -Math.PI / 2); bench(24, 27, -Math.PI / 2); bench(-3, 27, Math.PI / 2);
  tree(-1, 16.5); tree(22, 16.5); tree(-8, 31); tree(29, 31);
  // Bus shelter on the west side.
  box([-12, 0, 24], [-8.5, 0.05, 26], M.stone, "busstop");
  box([-12, 2.4, 24], [-8.5, 2.5, 26], M.black, "busstop", "glass bus shelter");
  box([-12, 0, 25.95], [-8.5, 2.4, 26], M.glass, "busstop");
  for (const x of [-12, -8.5]) box([x - 0.04, 0, 24], [x + 0.04, 2.4, 26], M.black, "busstop");
  box([-11.6, 0.45, 25.4], [-8.9, 0.5, 25.85], M.wood, "busstop");
  // Parked car on the east street.
  box([38, 0.2, 24], [40, 1.0, 28.6], std({ color: 0x8c8f96 }), "car", "parked early-1990s sedan");
  box([38.2, 1.0, 25.2], [39.8, 1.5, 27.4], std({ color: 0x4a5160 }), "car");
  // The city: low blocks south and east, with lit windows.
  const cityMat = () => { const t = T.city(); return std({ map: t, emissive: 0x222222, emissiveMap: t }); };
  // A gap in the south blocks so the radio tower shows between them.
  for (let i = 0; i < 9; i++) { const x = -40 + i * 11, h = 7 + rnd() * 7; if (x > 2 && x < 20) continue; box([x, 0, 48], [x + 9, h, 60], cityMat(), "d:city", "low city buildings with a few lit windows"); }
  for (let i = 0; i < 6; i++) { const z = -18 + i * 9, h = 7 + rnd() * 12; box([48, 0, z], [58, h, z + 7.5], cityMat(), "d:city", "low city buildings with a few lit windows"); }
  for (let i = 0; i < 5; i++) { const z = -18 + i * 10, h = 6 + rnd() * 8; box([-34, 0, z], [-24, h, z + 8], cityMat(), "d:city"); }
  // The radio tower, far off to the south.
  // Red and white, lit up at night, in the shape of the city sprite
  // (textures/buildings/radio_tower.png): four splayed legs, a big white
  // observation deck, a smaller one higher up, then the spire.
  {
    const red = std({ color: 0xd8401c, emissive: 0x6a1808 }), white = std({ color: 0xe8e8e8, emissive: 0x3a3a3a });
    const desc = "tall red and white lattice broadcast tower, lit up red";
    const frustum = (y0, h, r0, r1, mat) => { const m = cyl(14, y0, 170, r0, h, mat, "tower", desc, r1, 4); m.rotation.y = Math.PI / 4; };
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = box([0, 0, 0], [1.6, 30, 1.6], red, "tower", desc);
      leg.position.set(14 + dx * 5.5, 13, 170 + dz * 5.5);
      leg.rotation.set(-dz * 0.24, 0, dx * 0.24);
    }
    frustum(8, 18, 6.0, 4.4, std({ color: 0x8a2410, emissive: 0x3a0c04, transparent: true, opacity: 0.6 }));
    frustum(26, 3, 6.5, 6.5, white);
    frustum(29, 19, 3.6, 2.0, red);
    frustum(48, 2.2, 3.0, 3.0, white);
    frustum(50.2, 12, 1.4, 0.8, red);
    frustum(62.2, 2, 0.8, 0.7, white);
    frustum(64.2, 12, 0.7, 0.08, red);
    sphere(14, 76.5, 170, 0.9, M.redLight, "tower", "red light on top of the tower");
    light(14, 30, 160, 0xff5a30, 30, 60);
  }

  // ---- The building shell ----------------------------------------------------
  // Glass block, x 0..14.4, two floors, glazed on north, west and south.
  curtain("x", 0, 0, 14.4, G, U + 3.3, 1.2, [U]);
  curtain("z", 0, 0, 7.8, G, U + 3.3, 1.2, [U]);
  wallZ(0, 7.8, 12, G, U, M.plaster);                    // office and WC west wall (solid inside)
  curtain("z", -0.12, 7.8, 12, U, U + 3.3, 1.2);
  curtain("x", 12, 0, 6.6, U, U + 3.3, 1.2);
  curtain("x", 12, 6.6, 14.4, U, U + 3.3, 1.2);
  // South facade, ground floor: office window, WC frosted, lobby glass with doors.
  curtain("x", 12.1, 0, 4.6, G + 0.9, U, 1.15);
  wallX(12, 0, 4.6, G, G + 0.9, M.plasterDark);
  box([4.6, G, 11.98], [6.6, U, 12.02], M.frosted);
  curtain("x", 12, 6.6, 14.4, G, U, 1.2, [G + 2.6], [[9.6, 11.4]]);
  box([6.8, G, 11.7], [8.9, G + 2.6, 11.95], M.plasterDark);          // panel for the floor directory
  box([12.1, G, 11.7], [14.2, G + 2.6, 11.95], M.plasterDark);        // panel for the notice board
  // Front doors: two glass leaves, OPEN sign.
  for (const [x0, x1] of [[9.6, 10.5], [10.5, 11.4]]) {
    box([x0, G, 11.97], [x1, G + 2.5, 12.03], M.glass, "door", "glass double entrance doors");
    box([x0, G, 11.94], [x0 + 0.06, G + 2.5, 12.06], M.black, "door"); box([x1 - 0.06, G, 11.94], [x1, G + 2.5, 12.06], M.black, "door");
    box([x0, G + 1.0, 11.94], [x1, G + 1.08, 12.06], M.black, "door");
  }
  box([10.65, G + 1.5, 12.07], [11.15, G + 1.8, 12.09], std({ map: tex(200, 120, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 200, 120); g.fillStyle = "#b02020"; g.font = "bold 64px Arial"; g.fillText("OPEN", 18, 84); }) }), "opensign", "small white hanging sign that reads OPEN in red letters");
  box([9.6, G + 2.5, 11.9], [11.4, G + 3.6, 12.1], M.black);
  // Upper floor slab and the stair hole.
  box([0, U - 0.25, 1.9], [14.4, U, 12], M.plasterDark);
  box([5.8, U - 0.25, 0], [14.4, U, 1.9], M.plasterDark);
  // Materials added here, after the city, so the city's random heights stay
  // the same as in the stills already painted.
  M.carpet = (rx, ry) => { const t = tex(128, 128, (g) => {
    g.fillStyle = "#3e4a5a"; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) { g.fillStyle = pick(["#566478", "#2f3846", "#7a5a3a", "#4a5868"]); g.fillRect(rnd() * 128, rnd() * 128, 3 + rnd() * 6, 1.5); }
  }); t.repeat.set(rx, ry); return std({ map: t }); };
  M.planks = (rx, ry) => { const t = tex(256, 128, (g) => {
    for (let j = 0; j < 8; j++) { let x = -rnd() * 128; while (x < 256) { const w = 80 + rnd() * 90; g.fillStyle = pick(["#b07a42", "#a06c38", "#c08a4e", "#9a6634"]); g.fillRect(x, j * 16, w, 16); g.fillStyle = "rgba(40,20,5,.4)"; g.fillRect(x, j * 16, 1.5, 16); x += w; } g.fillRect(0, j * 16, 256, 1); }
  }); t.repeat.set(rx, ry); return std({ map: t }); };
  M.ceilwood = (rx, ry) => { const t = tex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#a8702e" : "#b98040"; g.fillRect(i * 16, 0, 13, 64); g.fillStyle = "#2a1a0c"; g.fillRect(i * 16 + 13, 0, 3, 64); } }); t.repeat.set(rx, ry); return std({ map: t }); };
  M.cream = std({ color: 0xe6dcc4 });
  M.globe = new THREE.MeshBasicMaterial({ color: 0xfff0d0 });
  M.leaf = std({ color: 0x3f6a34 });
  M.pot = std({ color: 0x9a5a3a });

  // Roof over the glass block, solar panels on top as in the city sprite.
  box([0, U + 3.3, 0], [14.4, U + 3.5, 12], M.plasterDark);
  for (let x = 1; x < 7; x += 1.5) box([x, U + 3.5, 2], [x + 1.3, U + 3.6, 10], M.black);

  // Timber block, x 14.4..30: the great hall, one tall room open to the roof,
  // with a long skylight down the middle as in the city sprite.
  const HT = 8.95;
  const slatsOut = (rx) => { const t = T.slats(); t.repeat.set(rx, 1); return std({ map: t }); };
  box([14.4, 0, 11.9], [30, 9, 12.2], slatsOut(20), "d:timber", "tall wall of vertical timber slats");
  box([30, 0, -4.8], [30.3, 9, 12.2], slatsOut(20));
  box([14.4, 0, -5.0], [30.3, 9, -4.8], slatsOut(20));
  box([12.6, 0, 12], [14.4, 9, 14.4], slatsOut(3), "d:timber", "tall wall of vertical timber slats");      // the corner that comes forward at the porch
  box([14.4, HT, -5.0], [30.3, 9.2, 4.2], M.ceilwood(16, 6));
  box([14.4, HT, 7.8], [30.3, 9.2, 12.2], M.ceilwood(16, 4));
  box([14.4, HT, 4.2], [15.6, 9.2, 7.8], M.ceilwood(1, 2)); box([28.8, HT, 4.2], [30.3, 9.2, 7.8], M.ceilwood(1, 2));
  box([15.6, 9.1, 4.2], [28.8, 9.14, 7.8], M.glass, "skylight", "long glass skylight running the length of the ceiling, rain running down it");
  for (let x = 15.6; x <= 28.81; x += 1.2) box([x - 0.04, 8.9, 4.2], [x + 0.04, 9.2, 7.8], M.black, "skylight");
  // The after-hours book return, in the timber corner beside the doors.
  box([12.55, G + 0.95, 12.9], [12.6, G + 1.25, 13.7], M.brass, "returnslot", "brass after-hours book return slot with a hinged flap");
  box([12.5, G + 1.5, 13.2], [12.6, G + 1.6, 13.4], M.lampGlow, "returnslot");
  // The wall between the wings: a wide opening from the lobby, and above it the
  // reading room's balcony looking down into the great hall.
  wallZ(14.4, 0, 12, G, U, M.cream, [[2.0, 9.4, G, G + 3.2]]);
  wallZ(14.4, 0, 12, U, HT, M.cream, [[2.0, 10.0, U, U + 3.3]]);
  wallX(0, 14.4, 30, G, HT, M.cream, [[17.4, 19.2, G, G + 2.4]]);   // north wall, the secret door behind the oak bookcase
  wallX(12, 14.4, 30, G, HT, M.cream);
  wallZ(29.95, 0, 12, G, HT, M.cream, [], 0.1);
  floor(14.4, 0, 30, 12, G, M.planks(10, 16));

  // ---- Lobby -------------------------------------------------------------------
  floor(6.6, 0, 14.4, 12, G, M.carpet(10, 14));
  floor(0, 0, 6.6, 7.8, G, M.carpet(8, 9));
  // Warm slatted timber ceiling, open over the stairs.
  box([5.8, U - 0.3, 0], [14.4, U - 0.25, 12], M.ceilwood(12, 6));
  box([0, U - 0.3, 1.9], [5.8, U - 0.25, 12], M.ceilwood(8, 5));
  for (const [x, z] of [[8.4, 2.6], [12.6, 2.6], [8.4, 5.6], [12.6, 5.6], [1.6, 4.0], [1.6, 6.6]]) pendant(x, z, U - 0.3, U - 0.7);
  // West side opens wide onto the stair hall. The card catalog stands against
  // the stretch of wall that backs onto the office and restrooms.
  wallZ(6.6, 0, 7.8, G, U - 0.3, M.cream, [[1.0, 7.6, G, G + 3.0]]);
  wallZ(6.6, 7.8, 12, G, U - 0.3, M.cream);
  // Bookshelves along the glass behind the desk, rain on the glass above them.
  shelfX(0.35, 6.8, 14.2, 2.4, 0.45, T.books, "d:deskshelves", "tall honey oak bookshelves packed with books along the wall behind the desk", G);
  plant(13.75, 1.4); plant(7.2, 1.3, G, 0.9);
  // A round table of staff picks, face out, in front of the desk.
  cyl(8.3, G, 6.4, 0.6, 0.75, M.wood, "d:picks", "round wooden display table of staff-pick books standing face out");
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box([8.3 + Math.cos(a) * 0.38 - 0.1, G + 0.75, 6.4 + Math.sin(a) * 0.38 - 0.1], [8.3 + Math.cos(a) * 0.38 + 0.1, G + 1.03, 6.4 + Math.sin(a) * 0.38 + 0.1], std({ color: pick([0xb33a3a, 0x2c4a6e, 0xc49a3a, 0x3c6b3a, 0xe8e0c8]) }), "d:picks"); }
  box([12.9, G, 3.4], [13.8, G + 1.0, 4.0], M.wood, "d:returns", "wooden book trolley of returned books");
  { const t = T.drawers(); t.repeat.set(3, 1); const dm = std({ map: t });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 3.6), [dm, M.wood, M.wood, M.wood, M.wood, M.wood]);
    m.position.set(7.0, G + 0.7, 9.8); add(m, "catalog", "a long run of honey-coloured wooden card catalog cabinets with dozens of small brass-handled drawers"); }
  // Circulation desk, Lisa's computer on it.
  box([8.4, G, 4.2], [12.6, G + 1.05, 5.2], M.wood, "desk", "long wooden circulation desk");
  box([8.3, G + 1.05, 4.15], [12.7, G + 1.1, 5.25], M.darkwood, "desk");
  // Short returns at both ends make it a U, so Lisa stands inside the desk
  // and it hides her from the side as well as from the front.
  for (const [x0, x1] of [[8.4, 9.0], [12.0, 12.6]]) {
    box([x0, G, 3.0], [x1, G + 1.05, 4.2], M.wood, "desk");
    box([x0 - 0.1, G + 1.05, 2.95], [x1 + 0.1, G + 1.1, 4.2], M.darkwood, "desk");
  }
  box([11.5, G + 1.1, 4.4], [11.95, G + 1.5, 4.85], M.beige, "deskmac", "beige early-1990s all-in-one computer");
  box([9.0, G + 1.1, 4.7], [9.15, G + 1.25, 4.85], M.black, "stamp", "date stamp");
  // Staff terminal desk on the east wall, beside the opening to the great hall.
  box([13.3, G, 9.8], [14.3, G + 0.75, 11.4], M.wood, "terminal", "wooden staff desk");
  box([13.55, G + 0.75, 10.35], [14.05, G + 1.2, 10.85], M.beige, "terminal", "beige compact early-1990s computer facing into the room, dark screen");
  box([13.52, G + 0.83, 10.42], [13.54, G + 1.13, 10.78], M.screen, "terminal");
  box([13.0, G + 0.75, 10.25], [13.25, G + 0.78, 10.95], M.beige, "terminal");
  // South wall panels: the floor directory and the notice board.
  { const m = box([7.2, G + 1.0, 11.66], [8.5, G + 1.95, 11.69], std({ map: T.directory() }), "directory", "framed floor directory plan of the library");
    m.rotation.y = Math.PI; }
  box([12.4, G + 1.0, 11.66], [13.9, G + 2.0, 11.69], std({ map: T.cork() }), "notice", "cork notice board covered in pinned paper flyers");
  portal([9.6, G, 11.6], [11.4, G + 2.5, 11.9], "porch:s", "lobby");
  portal([9.6, G, 12.05], [11.4, G + 2.5, 12.3], "lobby:n", "porch");
  portal([7.6, 0, 14.5], [13.4, G + 0.2, 17.0], "plaza:s", "porch");
  portal([7.6, 0, 11.0], [13.4, G + 3.6, 17.0], "porch:n", "plaza");
  portal([6.5, G, 3.4], [6.7, G + 2.7, 7.4], "hall:w", "lobby");
  portal([14.3, G, 4.6], [14.5, G + 2.8, 8.6], "stacks:e", "lobby");

  // ---- Stair hall ------------------------------------------------------------
  // Stairs along the north glass, rising to the west.
  for (let i = 0; i < 18; i++) {
    const x1 = 5.8 - i * 0.29;
    box([x1 - 0.29, G + (i + 1) * 0.2 - 0.06, 0.35], [x1, G + (i + 1) * 0.2, 1.85], M.wood, "stairs", "open timber staircase rising along the glass, open risers");
  }
  for (const z of [0.35, 1.85]) { const s = box([0, 0, 0], [6.4, 0.14, 0.06], M.wood, "stairs"); s.position.set(3.2, G + 1.6, z); s.rotation.z = -Math.atan2(3.6, 5.22); }
  box([0.3, U - 0.25, 0.35], [0.6, U, 1.85], M.wood, "stairs");
  box([0.6, G + 0.9, 1.85], [5.8, G + 1.0, 1.9], M.wood, "stairs");
  // West glass: the new books display in front of it.
  box([0.5, G, 2.6], [1.2, G + 0.8, 6.0], M.wood, "newbooks", "low wooden display table of new hardback books standing face-out");
  for (let z = 2.8; z < 5.9; z += 0.45) box([0.7, G + 0.8, z], [0.9, G + 1.15, z + 0.32], std({ color: pick([0xb33a3a, 0x2c4a6e, 0xc49a3a, 0x3c6b3a, 0xe8e0c8]) }), "newbooks");
  // South wall: office door, restroom doors, payphone, drinking fountain.
  wallX(7.8, 0, 6.6, G, U - 0.3, M.plaster, [[0.6, 1.6, G, G + 2.1], [5.2, 6.1, G, G + 2.1]]);
  box([0.6, G, 7.72], [1.6, G + 2.1, 7.78], M.darkwood, "officedoor", "wooden office door with a frosted glass panel marked STAFF");
  box([0.85, G + 1.2, 7.7], [1.35, G + 1.8, 7.72], M.frosted, "officedoor");
  box([5.2, G, 7.72], [6.1, G + 2.1, 7.78], M.darkwood, "wc", "wooden restroom door");
  box([2.2, G + 1.2, 7.55], [2.6, G + 1.8, 7.7], std({ color: 0xa0a4aa }), "payphone", "silver wall-mounted public payphone");
  box([3.05, G + 0.5, 7.45], [3.55, G + 1.0, 7.7], std({ color: 0xb8bcc0 }), "drink", "stainless steel drinking fountain");
  portal([0.6, G, 7.5], [1.6, G + 2.1, 7.7], "office:s", "hall");
  portal([0.5, G + 0.5, 0.3], [5.9, U, 1.9], "reading:e", "hall");
  portal([6.5, G, 2.4], [6.7, G + 2.7, 7.4], "lobby:e", "hall");

  // ---- Lisa's office -----------------------------------------------------------
  floor(0, 7.8, 4.6, 12, G, tiled(T.tiles, 8, 7));
  wallZ(4.6, 7.8, 12, G, U - 0.3, M.plaster);
  box([0.3, G, 10.9], [3.0, G + 0.76, 11.7], M.wood, "officedesk", "wooden desk under the window");
  box([0.5, G + 0.76, 11.1], [0.95, G + 1.15, 11.5], M.beige, "lisamac", "beige early-1990s Macintosh computer");
  box([1.2, G + 0.76, 11.2], [1.55, G + 0.95, 11.45], M.black, "radio", "small portable radio");
  box([1.85, G + 0.76, 11.05], [2.45, G + 0.92, 11.45], std({ color: 0x2a2a2a }), "typewriter", "black manual typewriter");
  box([2.6, G + 0.76, 11.2], [2.72, G + 0.88, 11.32], std({ color: 0xe8e0d0 }), "mug");
  box([4.46, G + 0.9, 8.4], [4.5, G + 2.2, 10.8], std({ map: T.clippings() }), "corkboard", "big cork board covered in newspaper clippings, photographs and red string");
  box([3.9, G, 11.2], [4.5, G + 1.4, 11.8], M.steel, "filing", "grey four-drawer filing cabinet");
  { const t = T.oldbooks(); t.repeat.set(2, 1); const bm = std({ map: t });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.1, 3.0), [bm, M.darkwood, M.darkwood, M.darkwood, M.darkwood, M.darkwood]);
    m.position.set(0.28, G + 1.05, 9.5); add(m, "d:officeshelf", "wooden bookshelf"); }
  // The safe sits proud of the shelf so it reads as a safe, dial and handle facing the room.
  box([0.45, G + 0.9, 8.95], [0.75, G + 1.45, 9.5], M.steel, "safe", "small square steel wall safe with a round combination dial");
  { const d = cyl(0.77, G + 1.17, 9.22, 0.09, 0.04, M.black, "safe"); d.rotation.z = Math.PI / 2; d.position.set(0.77, G + 1.2, 9.22); }
  box([0.75, G + 1.0, 9.38], [0.8, G + 1.08, 9.46], M.brass, "safe");
  box([0.45, G + 1.05, 9.7], [0.8, G + 1.17, 10.25], std({ color: 0x5a3a20 }), "record", "1970s record player with the lid open");
  cyl(0.62, G + 1.17, 9.97, 0.15, 0.02, M.black, "record");
  { const lid = box([0.45, G + 1.17, 10.22], [0.8, G + 1.5, 10.25], std({ color: 0x9aa3ad, transparent: true, opacity: 0.5 }), "record"); }
  box([4.2, G, 8.0], [4.4, G + 1.8, 8.2], M.darkwood, "coatrack", "bentwood coat rack with a wet umbrella and a cardigan");
  portal([0.6, G, 7.7], [1.6, G + 2.1, 7.9], "hall:n", "office");
  light(2.3, U - 0.6, 9.9, 0xffe8c0, 2, 7);

  // ---- Stacks -----------------------------------------------------------------
  // Shelves line the north and south walls nearly five metres up, with a
  // rolling ladder. The freestanding stacks are kept low so the room stays open.
  const tall = (z, x0, x1, y = G, h = 4.8) => shelfX(z, x0, x1, h, 0.4, T.books, "shelves", "very tall honey oak wall shelving packed with books, nearly five metres high", y);
  tall(0.3, 14.6, 17.3); tall(0.3, 19.3, 24.2); tall(0.3, 27.8, 29.8);
  tall(0.3, 17.3, 19.3, G + 2.9, 1.9); tall(0.3, 24.2, 27.8, G + 2.0, 2.8);
  tall(11.7, 14.6, 22.6); tall(11.7, 25.0, 29.8);
  shelfZ(29.7, 0.5, 11.5, 2.6, 0.4, T.books, G + 2.2, "shelves", "high wall shelving packed with books");
  box([14.6, G + 4.55, 0.55], [24.2, G + 4.6, 0.6], M.brass, "d:ladder", "brass rail for a rolling library ladder");
  for (const x of [21.9, 22.4]) box([x - 0.03, G, 0.75], [x + 0.03, G + 4.6, 0.81], M.darkwood, "d:ladder", "tall rolling wooden library ladder against the shelves");
  for (let y = G + 0.35; y < G + 4.5; y += 0.35) box([21.9, y, 0.76], [22.4, y + 0.04, 0.8], M.darkwood, "d:ladder");
  for (const x of [15.2, 16.6, 20.0, 21.4]) { shelfZ(x, 1.3, 4.4, 1.9); shelfZ(x, 7.4, 10.9, 1.9); }
  for (const x of [17.0, 20.6, 24.2, 27.6]) for (const z of [3.0, 9.0]) pendant(x, z, HT, G + 4.6);
  // The oak bookcase on the north wall, and the room behind it.
  {
    const grp = new THREE.Group();
    const t = T.oldbooks(); t.repeat.set(1, 1); const bm = std({ map: t });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.4), [M.darkwood, M.darkwood, M.darkwood, M.darkwood, bm, M.darkwood]);
    body.position.set(0.9, 1.3, 0.2);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.5), M.darkwood); crown.position.set(0.9, 2.7, 0.2);
    grp.add(body, crown);
    grp.position.set(17.4, G, 0);
    if (opts.bookcaseOpen) grp.rotation.y = -1.2;
    grp.traverse((o) => { if (o.isMesh) { o.userData.id = "oakcase"; o.userData.desc = "tall antique dark oak bookcase full of old leather books, set into the wall"; ids.push(o); } });
    scene.add(grp);
  }
  portal([17.6, G, -0.3], [19.0, G + 2.4, 0.1], "secret:n", "bookcase");
  portal([16.9, G, 0.2], [19.7, G + 2.8, 1.0], "bookcase", "stacks");
  portal([14.5, G, 5], [14.7, G + 2.6, 7], "lobby:w", "stacks");
  portal([23.6, G, 4.6], [23.8, G + 2.4, 7.4], "news:e", "stacks");
  // Long reading tables down the middle of the hall, under the skylight.
  for (const z0 of [2.4, 8.6]) {
    table(22.4, z0, 25.6, z0 + 1.0, G, "d:halltables", "long wooden reading tables with green-shaded banker's lamps");
    for (const x of [23.2, 24.8]) { cyl(x, G + 0.77, z0 + 0.5, 0.04, 0.3, M.brass); box([x - 0.22, G + 1.04, z0 + 0.37], [x + 0.22, G + 1.14, z0 + 0.63], M.green, "d:halltables"); light(x, G + 1.0, z0 + 0.5, 0xffe2a0, 1.2, 4); }
  }
  box([17.8, G, 10.6], [18.8, G + 1.0, 11.4], std({ color: 0x8a8f96 }), "cart", "grey metal library book cart loaded with returned books");

  // ---- The room behind the bookcase ---------------------------------------------
  floor(16.4, -4.6, 20.2, 0, G, std({ map: (() => { const t = T.wood(); t.repeat.set(4, 10); return t; })() }));
  const pm = () => { const t = T.panel(); t.repeat.set(2, 1); return std({ map: t }); };
  wallZ(16.4, -4.6, 0, G, G + 3, pm()); wallZ(20.2, -4.6, 0, G, G + 3, pm()); wallX(-4.6, 16.4, 20.2, G, G + 3, pm());
  box([16.4, G + 3, -4.6], [17.5, G + 3.1, 0], M.darkwood); box([19.1, G + 3, -4.6], [20.2, G + 3.1, 0], M.darkwood);
  box([17.5, G + 3, -4.6], [19.1, G + 3.1, -3.6], M.darkwood); box([17.5, G + 3, -1.0], [19.1, G + 3.1, 0], M.darkwood);
  box([17.5, G + 3.05, -3.6], [19.1, G + 3.08, -1.0], M.glass, "d:skylight", "skylight with rain running down it");
  cyl(18.3, G, -3.4, 0.18, 1.0, M.darkwood, "lectern", "old wooden lectern");
  box([17.8, G + 1.0, -3.8], [18.8, G + 1.1, -3.0], M.darkwood, "lectern");
  box([17.95, G + 1.1, -3.7], [18.65, G + 1.4, -3.1], M.glass, "lectern", "small glass display case holding a thick worn leather logbook, brass five-dial lock on the front");
  box([18.05, G + 1.1, -3.55], [18.55, G + 1.22, -3.2], std({ color: 0x5b3a1e }), "lectern");
  { const t = T.oldbooks(); t.repeat.set(2, 1); const bm = std({ map: t });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 3.6), [M.darkwood, bm, M.darkwood, M.darkwood, M.darkwood, M.darkwood]);
    m.position.set(19.95, G + 1.4, -2.4); add(m, "ledgers", "floor-to-ceiling shelves of identical old cloth-bound ledgers with handwritten labels"); }
  box([19.2, G + 1.0, -4.4], [19.75, G + 1.05, -3.9], M.darkwood);
  cyl(19.45, G + 1.05, -4.15, 0.08, 0.35, M.brass, "seclamp", "brass lamp with a warm shade");
  sphere(19.45, G + 1.5, -4.15, 0.12, M.lampGlow, "seclamp");
  light(19.2, G + 1.6, -3.8, 0xffc070, 2.5, 6);
  light(18.3, G + 2.6, -1.5, 0xffd9a0, 1.2, 6);
  box([16.45, G, -2.6], [17.15, G + 0.8, -0.6], M.darkwood, "d:writingdesk", "small old writing desk");
  cyl(16.8, G + 0.8, -2.2, 0.05, 0.3, M.brass, "candle", "brass candlestick with a burned-down candle");
  box([16.6, G + 0.8, -1.4], [16.65, G + 1.1, -1.1], std({ color: 0xd8d0b8 }), "photo", "small framed black and white photograph standing on the desk");
  box([16.42, G + 2.0, -2.0], [16.46, G + 2.6, -1.2], M.glass, "d:window", "tiny rain-streaked window");
  portal([17.6, G, -0.2], [19.0, G + 2.4, 0.05], "stacks:s", "secret");

  // ---- Periodicals ---------------------------------------------------------------
  for (const [x, z] of [[26.4, 7.4], [28.4, 7.4]]) chair(x, z, G, -1);
  plant(29.3, 11.0);
  for (let z = 2.0; z < 6.0; z += 0.5) { box([29.3, G + 0.6, z], [29.32, G + 1.7, z + 0.42], M.paper, "gazette", "wooden rack of newspapers hanging on long wooden poles"); box([29.2, G + 1.7, z], [29.6, G + 1.74, z + 0.42], M.wood, "gazette"); }
  box([29.5, G, 1.8], [29.9, G + 1.9, 6.2], M.wood, "gazette");
  box([29.2, G, 7.0], [29.9, G + 1.6, 10.6], M.wood, "magazines", "slanted wooden magazine display shelf full of colourful magazines");
  box([26.8, G, 7.6], [28.4, G + 0.76, 8.6], M.wood, "magazines", "reading table with a green-shaded lamp and an open magazine");
  cyl(27.6, G + 0.76, 8.1, 0.05, 0.35, M.brass); box([27.4, G + 1.1, 7.95], [27.8, G + 1.2, 8.25], M.green);
  box([24.4, G, 0.3], [27.6, G + 0.76, 1.2], M.wood, "fiche", "wooden desk");
  box([25.0, G + 0.76, 0.4], [25.9, G + 1.5, 1.1], M.beige, "fiche", "bulky beige 1980s microfiche reader with a large dark screen");
  box([25.08, G + 0.95, 1.1], [25.82, G + 1.42, 1.12], M.screen, "fiche");
  box([26.2, G + 0.76, 0.4], [27.0, G + 1.1, 1.0], M.steel, "fiche", "short grey steel cabinet of small flat microfiche drawers");
  box([23.0, G, 10.8], [24.3, G + 1.1, 11.8], M.beige, "copier", "big beige early-1990s office photocopier");
  box([25.2, G, 10.6], [26.4, G + 0.9, 11.3], M.steel, "magcart", "grey metal returns cart of magazines");
  cyl(27.8, G, 10.9, 0.35, 1.7, std({ color: 0x9aa0a6 }), "spinner", "wire spinner rack of paperbacks");
  cyl(29.85, G + 5.4, 6.0, 0.35, 0.06, std({ color: 0xf2efe6 }), "newsclock", "round wall clock").rotation.z = Math.PI / 2;
  portal([21.7, G, 4.6], [21.9, G + 2.4, 7.4], "stacks:w", "news");

  // ---- Reading room ----------------------------------------------------------------
  floor(0, 1.9, 14.4, 12, U, M.carpet(10, 8));
  floor(5.8, 0, 14.4, 1.9, U, M.carpet(6, 2));
  box([0, U + 3.25, 0], [14.4, U + 3.3, 12], M.ceilwood(14, 8));
  box([0.3, U, 1.85], [5.8, U + 1.0, 1.95], M.wood, "railing", "wooden railing around the top of the stairs");
  box([5.75, U, 0.35], [5.85, U + 1.0, 1.95], M.wood, "railing");
  // The balcony over the great hall, along the east side.
  box([14.25, U + 0.95, 2.0], [14.45, U + 1.05, 10.0], M.wood, "d:balcony", "wooden balcony railing looking down into the tall great hall");
  for (let z = 2.0; z <= 10.01; z += 0.25) box([14.33, U, z - 0.02], [14.37, U + 0.95, z + 0.02], M.wood, "d:balcony");
  for (const [x0, z0] of [[6.2, 2.8], [10.0, 2.8], [6.2, 6.2], [10.0, 6.2]]) {
    table(x0, z0, x0 + 3.2, z0 + 1.1, U, "d:tables", "long wooden reading tables");
    for (const dx of [0.8, 2.4]) { cyl(x0 + dx, U + 0.77, z0 + 0.55, 0.04, 0.32, M.brass); box([x0 + dx - 0.22, U + 1.05, z0 + 0.42], [x0 + dx + 0.22, U + 1.15, z0 + 0.68], M.green, "lamps", "green-shaded brass banker's lamps glowing"); light(x0 + dx, U + 1.0, z0 + 0.55, 0xffe2a0, 1.2, 4); }
  }
  box([6.8, U + 0.77, 3.0], [7.5, U + 0.81, 3.4], M.paper, "ledger", "an open handwritten ledger lying on the table");
  // Freestanding shelves at the south end, and shelves on the east wall either side of the balcony.
  for (const x of [7.0, 9.4, 11.8]) shelfZ(x, 8.8, 11.4, 2.1, 0.45, T.books, U, "d:upshelves", "freestanding honey oak bookshelves full of books");
  shelfZ(14.1, 0.2, 1.9, 2.2, 0.4, T.books, U, "d:upshelves"); shelfZ(14.1, 10.1, 11.8, 2.2, 0.4, T.books, U, "d:upshelves");
  cyl(14.25, U + 2.65, 1.05, 0.35, 0.06, std({ color: 0xf2efe6 }), "clock", "large round wall clock").rotation.z = Math.PI / 2;
  box([14.24, U + 2.35, 10.3], [14.28, U + 3.1, 11.6], std({ color: 0xd8cfb4 }), "framedmap", "framed old map of the city");
  cyl(0.9, U, 3.0, 0.25, 0.8, M.darkwood); sphere(0.9, U + 1.2, 3.0, 0.45, std({ color: 0xc9b98a }), "globe", "large old globe on a wooden stand");
  box([0.4, U, 4.2], [1.3, U + 0.9, 6.0], M.wood, "mapcase", "glass-topped wooden map case");
  box([2.8, U, 10.6], [3.8, U + 0.9, 11.6], std({ color: 0x4a2a20 }), "armchair", "leather armchair by the glass");
  box([0.8, U, 8.4], [1.8, U + 0.9, 9.4], std({ color: 0x4a2a20 }), "armchair");
  plant(1.0, 11.2, U); plant(5.9, 8.4, U, 0.8);
  for (const [x, z] of [[8.0, 4.6], [12.0, 4.6], [2.0, 7.8], [9.6, 10.0]]) pendant(x, z, U + 3.25, U + 2.6);
  box([6.0, U, 0.2], [9.6, U + 0.45, 0.8], std({ color: 0x7a3a2a }), "d:windowseat", "long cushioned window seat along the glass");
  portal([0.3, U - 0.5, 0.3], [5.8, U + 0.2, 1.9], "hall:e", "reading");

  // ---- The things that make it this library and not any library -------------
  // Signs are drawn with their words, so the paintings keep them.
  const sign = (text, w, h, bg, fg, font) => std({ map: tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    const lines = text.split("\n"), lh = parseInt(font.match(/(\d+)px/)[1], 10) * 1.2;
    lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh));
  }) });
  // A sign readable from one side only: the other faces are plain dark.
  const FACE = { "+x": 0, "-x": 1, "+z": 4, "-z": 5 };
  const oneSide = (face, m) => { const f = Array(6).fill(M.black); f[FACE[face]] = m.material; m.material = f; return m; };
  // The entrance canopy from the city sprite, with the library's name on it.
  box([8.0, G + 2.9, 12.0], [12.6, G + 3.1, 14.6], M.black, "d:canopy", "flat dark entrance canopy over the doors");
  oneSide("+z", box([8.0, G + 2.62, 14.55], [12.6, G + 2.9, 14.62], sign("RAINY CITY PUBLIC LIBRARY", 1024, 64, "#1b1b1f", "#e2c46e", "bold 44px Georgia"), "d:namesign", "the words RAINY CITY PUBLIC LIBRARY in brass letters along the edge of the canopy"));
  for (const x of [9.2, 11.8]) { cyl(x, G + 2.86, 13.4, 0.12, 0.04, M.lampGlow); light(x, G + 2.6, 13.4, 0xffd9a0, 3, 6); }
  // Inside the doors: a wet mat and an umbrella stand nobody empties.
  box([9.4, G, 10.6], [11.6, G + 0.02, 11.7], std({ color: 0x26282c }), "d:mat", "black rubber entrance mat, wet, with footprints");
  cyl(12.0, G, 11.2, 0.2, 0.55, M.steel, "umbrellas", "steel umbrella stand full of dripping umbrellas");
  for (const [dx, dz, c] of [[-0.06, 0, 0x1a1a1a], [0.07, 0.05, 0x7a1e1e], [0, -0.07, 0x1e3a5a], [0.05, -0.04, 0x2a4a2a]]) cyl(12.0 + dx, G + 0.3, 11.2 + dz, 0.035, 0.75, std({ color: c }), "umbrellas");
  // Over the desk, and on it.
  box([9.6, U - 1.0, 4.68], [11.4, U - 0.7, 4.72], sign("CIRCULATION", 512, 86, "#2a1a0e", "#e2c46e", "bold 52px Georgia"), "d:circsign", "hanging wooden sign over the desk reading CIRCULATION in gold letters");
  box([9.9, G + 0.9, 5.2], [10.9, G + 0.98, 5.22], sign("QUIET PLEASE", 400, 32, "#f3efe2", "#2a2a2a", "bold 24px Georgia"), "d:quiet", "small QUIET PLEASE plaque on the front of the desk");
  // Posters above the card catalog.
  box([6.72, G + 1.75, 8.3], [6.75, G + 2.85, 9.1], sign("RAINY CITY\nRADIO\n99.7FM\n\nJennifer\nweeknights\ntill late", 240, 330, "#14142a", "#ff8a3a", "bold 30px Arial"), "radioposter", "poster for Rainy City Radio 99.7FM, orange on midnight blue");
  box([6.72, G + 1.75, 10.3], [6.75, G + 2.85, 11.1], sign("THE STAR\nCINEMA\n\nMIDNIGHT\nDOUBLE\nBILL", 240, 330, "#2a0e0e", "#f2d36b", "bold 32px Georgia"), "cinemaposter", "poster for The Star Cinema, gold on dark red");
  // Call numbers on the ends of the stacks, facing the aisle. 551.57 is the
  // Record of the Rain, so 550-559 is the range nearest the oak bookcase.
  for (const [x, z, t] of [[15.2, 4.42, "000-299"], [16.6, 4.42, "300-549"], [20.0, 4.42, "550-559\nEARTH\nSCIENCES"], [21.4, 4.42, "560-599"],
                           [15.2, 7.38, "900\nHISTORY"], [16.6, 7.38, "800\nFICTION"], [20.0, 7.38, "700\nARTS"], [21.4, 7.38, "600\nTECHNOLOGY"]])
    box([x - 0.18, G + 1.45, z - 0.01], [x + 0.18, G + 1.8, z + 0.01], sign(t, 160, 150, "#f3efe2", "#1a1a1a", "bold 26px Arial"), "d:labels", "small white call-number signs on the ends of the shelves");
  box([26.0, G + 3.5, 4.8], [26.04, G + 3.9, 7.2], sign("PERIODICALS", 600, 100, "#2a1a0e", "#e2c46e", "bold 60px Georgia"), "d:periodsign", "hanging wooden sign reading PERIODICALS in gold letters");
  for (const z of [5.0, 7.0]) box([26.01, G + 3.9, z - 0.01], [26.03, HT, z + 0.01], M.black);
  // The skylight leaks. There's a bucket under the drip.
  cyl(25.9, G, 4.3, 0.24, 0.36, std({ color: 0xd8b020 }), "bucket", "yellow plastic mop bucket catching a drip from the skylight", 0.28);
  cyl(25.9, G + 0.3, 4.3, 0.24, 0.02, M.water, "bucket");
  box([26.5, G, 4.0], [26.55, G + 0.65, 4.45], std({ color: 0xf2c418 }), "d:wetsign", "yellow folding CAUTION WET FLOOR sign");
  // Dewey, the lost cat from the notice board, asleep on a reading table.
  box([23.6, G + 0.77, 2.75], [24.1, G + 0.95, 3.05], std({ color: 0x8a8a8e }), "cat", "a grey cat curled up asleep on the reading table");
  sphere(23.55, G + 0.92, 2.9, 0.11, std({ color: 0x8a8a8e }), "cat");
  // Stair hall: an old photograph of the library, and the fire extinguisher.
  box([3.9, G + 1.3, 7.68], [4.9, G + 2.0, 7.7], std({ color: 0xcfc6ae }), "oldphoto", "framed old black and white photograph of the library");
  cyl(6.3, G + 0.3, 7.55, 0.08, 0.5, M.red, "d:extinguisher", "red fire extinguisher on the wall");
  // Reading room: somebody's cardigan on a chair, books left out.
  box([7.6, U + 0.48, 4.15], [8.1, U + 0.95, 4.25], std({ color: 0x6a4a6a }), "d:cardigan", "a purple cardigan hung over the back of a chair");
  box([11.0, U + 0.77, 3.1], [11.35, U + 0.95, 3.35], std({ color: 0x7c2b25 }), "d:pile", "a pile of books left on the table");

  // Lisa isn't modelled: her photograph is composited in afterwards, standing
  // here behind the desk. These are her feet and the top of her head.
  scene.add(new THREE.HemisphereLight(0xc8cedc, 0x3a2a1a, 0.9));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const anchors = { lisa: { feet: [10.2, G, 3.9], head: [10.2, G + 1.66, 3.9] } };
  return { scene, ids, portals, anchors };
}
