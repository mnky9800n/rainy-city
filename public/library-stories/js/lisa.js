// Lisa. Her photograph is cleanly projected forward onto a sculpted head,
// framed by flowing pink-streaked hair. Stylized PS1 heroine silhouette with
// cinched waist, flared pleated plaid skirt with dynamic leg-collision so her
// legs never clip through the dress, a 360-degree double-jump somersault with
// skirt flare, 3-hit hardcover combo animations, slash crescent, and drop shadow.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";

const SKIN = [0.97, 0.8, 0.72], DIM = [0.78, 0.78, 0.8], LACE = [0.95, 0.92, 0.98];
export const ATK_TIME = 0.28;

// Computes atlas UV rect [u0, u1, v0, v1] for a cell in the 1024x1024 atlas.
function cellUV(cell) {
  const w = (cell[2] || 1) * 64, h = (cell[3] || 1) * 64, x = cell[0] * 64, y = cell[1] * 64;
  return [(x + 0.5) / 1024, (x + w - 0.5) / 1024, 1 - (y + h - 0.5) / 1024, 1 - (y + 0.5) / 1024];
}

// Sculpted 12-sided oval head: projects T.face cleanly onto the front +/-52 deg
// face sector (centered upright, no cheek wrap distortion) and T.hair around the sides/back.
function buildHead(g) {
  const N = 12, fr = cellUV(T.face), hr = cellUV(T.hair);
  const rings = [
    [0.00, 0.048, 0.056, 0.02],
    [0.06, 0.082, 0.092, 0.28],
    [0.14, 0.090, 0.100, 0.62],
    [0.21, 0.085, 0.094, 0.88],
    [0.26, 0.048, 0.056, 1.00],
  ];
  const FACE_SPAN = 0.92; // radians from +Z center (+/-53 deg)
  for (let r = 0; r < rings.length - 1; r++) {
    const [y0, rx0, rz0, v0] = rings[r], [y1, rx1, rz1, v1] = rings[r + 1];
    for (let k = 0; k < N; k++) {
      // Center segment seams symmetrically around +Z (angle = 0)
      const a0 = (k / N) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / N) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      const p0 = [Math.sin(a0) * rx0, y0, Math.cos(a0) * rz0];
      const p1 = [Math.sin(a1) * rx0, y0, Math.cos(a1) * rz0];
      const p2 = [Math.sin(a1) * rx1, y1, Math.cos(a1) * rz1];
      const p3 = [Math.sin(a0) * rx1, y1, Math.cos(a0) * rz1];
      const isFace = Math.abs(mid) < FACE_SPAN && r < 3;
      if (isFace) {
        // Map front sector symmetrically onto the centered face region of T.face
        const fu0 = Math.max(0, Math.min(1, 0.50 + (a0 / FACE_SPAN) * 0.45));
        const fu1 = Math.max(0, Math.min(1, 0.50 + (a1 / FACE_SPAN) * 0.45));
        const u0 = fr[0] + (fr[1] - fr[0]) * fu0, u1 = fr[0] + (fr[1] - fr[0]) * fu1;
        const tv0 = fr[2] + (fr[3] - fr[2]) * (0.04 + v0 * 0.94);
        const tv1 = fr[2] + (fr[3] - fr[2]) * (0.04 + v1 * 0.94);
        g.quad(p0, p1, p2, p3, null, [1.08, 1.05, 1.05], 0.22, [u0, u1, tv0, tv1]);
      } else {
        const u0 = hr[0] + (hr[1] - hr[0]) * (k / N), u1 = hr[0] + (hr[1] - hr[0]) * ((k + 1) / N);
        const tv0 = hr[2] + (hr[3] - hr[2]) * v0, tv1 = hr[2] + (hr[3] - hr[2]) * v1;
        g.quad(p0, p1, p2, p3, null, [1, 1, 1], 0.05, [u0, u1, tv0, tv1]);
      }
    }
  }
  // Crown & chin caps
  g.quad([-0.04, 0.26, 0.04], [0.04, 0.26, 0.04], [0.04, 0.26, -0.04], [-0.04, 0.26, -0.04], T.hair);
  g.quad([-0.04, 0.0, -0.04], [0.04, 0.0, -0.04], [0.04, 0.0, 0.04], [-0.04, 0.0, 0.04], T.white, SKIN);
  // Soft pink-streaked side bangs framing her cheeks
  for (const s of [-1, 1]) {
    g.quad([s * 0.075, 0.03, 0.055], [s * 0.105, 0.03, 0.015], [s * 0.095, 0.23, 0.02], [s * 0.065, 0.23, 0.065], T.hair, [1.05, 1, 1], 0.06);
  }
}

export function makeLisa(scene) {
  const mat = makeMat({ rim: [0.55, 0.42, 0.72] }), matD = makeMat({ double: true, rim: [0.45, 0.35, 0.62] });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.88; root.add(body);

  // Stylized hips + tasteful white lace undershorts visible during aerial flips
  const pelvis = mesh(mat, (g) => {
    g.tube({ n: 8, y0: -0.09, y1: 0.09, r0: [0.155, 0.115], r1: [0.105, 0.082], cell: T.white, col: LACE, cap: "b" });
    g.tube({ n: 8, y0: 0.02, y1: 0.1, r0: [0.135, 0.1], r1: [0.105, 0.082], cell: T.plaid });
  }, body);
  // Cinched waist + curved bust/cardigan torso
  const torso = mesh(mat, (g) => g.tube({ n: 8, y0: 0, y1: 0.25, r0: [0.095, 0.075], r1: [0.145, 0.105], cell: T.torso, back: T.knit, v1: 0.52 }), body, 0, 0.08, 0);
  const chest = mesh(mat, (g) => {
    g.tube({ n: 8, y0: -0.01, y1: 0.21, r0: [0.145, 0.105], r1: [0.165, 0.112], cell: T.torso, back: T.knit, v0: 0.52, cap: "t" });
    g.tube({ y0: 0.19, y1: 0.31, r0: [0.038, 0.038], col: SKIN });
  }, torso, 0, 0.24, 0);
  const head = mesh(mat, buildHead, chest, 0, 0.28, 0);
  head.scale.setScalar(1.12);

  const arm = (sx) => {
    const up = mesh(mat, (g) => g.tube({ y0: -0.26, y1: 0, r0: [0.036, 0.036], r1: [0.044, 0.044], cell: T.knit, cap: "t" }), chest, sx * 0.185, 0.17, 0);
    const lo = mesh(mat, (g) => g.tube({ y0: -0.24, y1: 0, r0: [0.03, 0.03], r1: [0.036, 0.036], cell: T.knit }), up, 0, -0.26, 0);
    const hand = mesh(mat, (g) => g.box(-0.028, -0.075, -0.028, 0.028, 0, 0.028, { col: SKIN }), lo, 0, -0.24, 0);
    return [up, lo, hand];
  };
  const leg = (sx) => {
    const up = mesh(mat, (g) => g.tube({ n: 8, y0: -0.41, y1: 0, r0: [0.048, 0.05], r1: [0.072, 0.074], col: SKIN }), pelvis, sx * 0.082, -0.04, 0);
    const lo = mesh(mat, (g) => g.tube({ n: 8, y0: -0.37, y1: 0, r0: [0.04, 0.042], r1: [0.048, 0.05], cell: T.sock }), up, 0, -0.41, 0);
    const foot = mesh(mat, (g) => g.box(-0.048, -0.06, -0.06, 0.048, 0.01, 0.14, { cell: T.shoe }), lo, 0, -0.37, 0);
    return [up, lo, foot];
  };
  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);
  mesh(mat, (g) => g.box(-0.03, -0.15, -0.11, 0.03, 0.13, 0.11, { cell: T.book, col: DIM }), handR, 0, -0.06, 0.05);

  const charm = mesh(mat, (g) => {
    g.quad([-0.05, 0.01, 0.122], [0.05, 0.01, 0.122], [0.05, 0.11, 0.122], [-0.05, 0.11, 0.122], T.sigil, [1, 0.15, 0.15], 1);
  }, chest);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.6, 0.6, T.glow, [0.8, 0.3, 1]), root, 0, 1.2, 0.5);

  // Curved 3D slash ribbon for melee book swings, tilted per combo hit.
  const slashMat = makeMat({ unlit: true });
  const slash = mesh(slashMat, (g) => {
    const N = 8, r0 = 0.65, r1 = 1.65;
    for (let i = 0; i < N; i++) {
      const a0 = -1.15 + i / N * 2.3, a1 = -1.15 + (i + 1) / N * 2.3;
      const w0 = Math.sin(i / N * Math.PI), w1 = Math.sin((i + 1) / N * Math.PI);
      const R0a = r0 + (r1 - r0) * (1 - w0) * 0.45, R0b = r0 + (r1 - r0) * (1 - w1) * 0.45;
      g.quad(
        [Math.sin(a0) * R0a, 0, Math.cos(a0) * R0a],
        [Math.sin(a1) * R0b, 0, Math.cos(a1) * R0b],
        [Math.sin(a1) * r1, 0, Math.cos(a1) * r1],
        [Math.sin(a0) * r1, 0, Math.cos(a0) * r1],
        T.white, [1, 1, 1], 1
      );
    }
  }, root, 0, 1.05, 0.15);
  slash.visible = false;

  const shadow = mesh(SHADOW, (g) => g.quad([-0.55, 0, 0.55], [0.55, 0, 0.55], [0.55, 0, -0.55], [-0.55, 0, -0.55], T.glow, [0.72, 0.72, 0.72], 1), scene);

  // Flared pleated plaid skirt (natural A-line drape + dynamic leg collision so legs never poke through).
  const skirt = new Cloth({
    cols: 12, rows: 5, ring: true, anchor: pelvis, cell: T.skirt, col: [1, 1, 1], stiff: 0.30, len: 0.13, mat: matD,
    rest: (c, r, o) => {
      const a = c / 12 * Math.PI * 2, pleat = (c & 1 ? 0.012 : -0.008) * (r / 4);
      const R = 0.145 + r * 0.062 + pleat;
      o.set(Math.sin(a) * R, 0.065 - r * 0.112, Math.cos(a) * R * 0.94);
    },
  });
  const hair = new Cloth({
    cols: 7, rows: 6, ring: false, anchor: head, cell: T.hairLong, col: [1, 1, 1], stiff: 0.15, len: 0.1, mat: matD,
    rest: (c, r, o) => {
      const f = c / 6 - 0.5, taper = 1 - r * 0.09, a = f * 3.4 * taper, R = 0.096 + r * 0.01;
      o.set(Math.sin(a) * R, 0.20 - r * 0.095, -Math.cos(a) * R - r * 0.008);
    },
  });
  const cloak = new Cloth({
    cols: 5, rows: 5, ring: false, anchor: chest, cell: T.star, col: [0.55, 0.5, 0.9], stiff: 0.12, len: 0.24, mat: matD,
    rest: (c, r, o) => o.set((c / 4 - 0.5) * 0.4 * (1 + r * 0.16), 0.19 - r * 0.24, -0.13 - r * 0.04),
  });
  scene.add(skirt.mesh, hair.mesh, cloak.mesh);

  // Scratch vectors & leg capsule buffers (zero allocation per frame)
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  const legCaps = [new Float32Array(7), new Float32Array(7), new Float32Array(7), new Float32Array(7)];
  function writeCap(arr, a, b, rad) { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; arr[6] = rad; }

  const J = {
    legL: 0, legR: 0, kneeL: 0, kneeR: 0, footL: 0, footR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, handL: 0, handR: 0, armLz: 0, armRz: 0,
    lean: 0, spread: 0, twist: 0, spine: 0, chestR: 0, hipY: 0, hipR: 0, headX: 0, headY: 0, headR: 0, drop: 0, sway: 0, roll: 0,
  };
  const K = { ...J };
  let yaw = Math.PI / 2, phase = 0, idle = 0;

  const FIDGET = [
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.42); f("headY", 0.25); f("spine", 0.1); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    [2.2, (p, t, f) => { f("armL", -0.4); f("elbL", -2.45 + Math.sin(t * 9) * 0.08); f("armLz", 0.3); f("headR", -0.14); f("headY", -0.2); }],
    [3.4, (p, t, f) => { const d = p < 0.5 ? 1 : -1; f("twist", 0.5 * d); f("headY", 0.75 * d); f("hipY", -0.1 * d); }],
    [2.6, (p, t, f) => { f("armL", -2.95); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.2); f("headX", -0.25); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    [3.0, (p, t, f) => { f("armL", 0.2); f("armLz", 0.55); f("elbL", -1.35); f("hipR", 0.09); f("sway", 0.03); f("legL", -0.22); f("kneeL", 0.1); f("footL", -0.12 - Math.max(0, Math.sin(t * 10)) * 0.4); }],
  ];
  const REST = 3.5, EVERY = 6.5;

  function update(e, has, dt, t, wind, camQ, hide, groundY = e.y) {
    const sp = Math.hypot(e.vx, e.vz);
    let turn = e.dead ? 0 : (e.dir - yaw) % 6.2832;
    if (turn > 3.1416) turn -= 6.2832; else if (turn < -3.1416) turn += 6.2832;
    yaw += turn * Math.min(1, dt * 14);

    for (const k in K) K[k] = 0;
    let still = false, flipAngle = 0, skirtFlare = 0;
    if (e.dead) {
      K.lean = -1.45; K.drop = 0.6; K.spread = 1.1; K.kneeL = 0.5; K.headX = -0.3; K.footL = K.footR = 0.5;
    } else if (e.hang === 1) {
      const sw = Math.sin(t * 2.3) * 0.08;
      K.armL = K.armR = -3.05; K.armLz = K.armRz = 0.06; K.elbL = K.elbR = -0.08; K.handL = K.handR = -0.5;
      K.legL = 0.1 + sw; K.legR = 0.02 - sw; K.kneeL = 0.25; K.kneeR = 0.4; K.footL = K.footR = 0.5; K.headX = -0.35; K.spine = -0.06;
    } else if (e.hang === 2) {
      const p = Math.min(1, e.hangT / 0.5);
      K.armL = K.armR = -3.05 + p * 3.3; K.elbL = K.elbR = -1.5 * Math.sin(p * Math.PI); K.armLz = K.armRz = 0.2;
      K.legL = -1.5 * Math.sin(p * Math.PI); K.kneeL = 1.7 * Math.sin(p * Math.PI); K.legR = 0.3 * (1 - p); K.kneeR = 0.3;
      K.lean = 0.5 * Math.sin(p * Math.PI); K.headX = -0.2;
    } else if (e.dashT > 0) {
      K.lean = 0.95; K.legL = -1.0; K.legR = 0.7; K.kneeR = 0.9; K.armL = 1.2; K.armR = 1.2; K.footL = K.footR = 0.6; K.headX = -0.4;
      skirtFlare = 0.22;
    } else if (e.flipT > 0 && !e.onGround) {
      // Double-jump stylized 360 front-flip with tucked knees and billowing skirt flare
      const p = 1 - e.flipT / 0.52;
      flipAngle = p * Math.PI * 2;
      skirtFlare = Math.sin(p * Math.PI) * 1.15;
      K.legL = -1.35; K.legR = -1.05; K.kneeL = 1.75; K.kneeR = 1.55;
      K.armL = -1.4; K.armR = -1.2; K.spread = 0.7; K.elbL = K.elbR = -0.9;
      K.footL = K.footR = 0.7; K.spine = 0.35; K.headX = 0.25;
    } else if (!e.onGround) {
      if (e.vy > 0) { K.legL = -1.1; K.kneeL = 1.4; K.legR = 0.25; K.kneeR = 0.5; K.armL = -2.5; K.armR = -0.6; K.lean = 0.12; K.footL = K.footR = 0.5; K.spine = -0.1; }
      else { K.legL = -0.35; K.legR = 0.3; K.kneeL = 0.3; K.kneeR = 0.6; K.spread = 1.25; K.lean = -0.08; K.footL = K.footR = 0.3; K.headX = 0.2; K.elbL = K.elbR = -0.5; skirtFlare = 0.1; }
    } else if (sp > 0.6) {
      const a = Math.min(1, sp / 7), s = Math.sin(phase += sp * dt * 1.55), c = Math.cos(phase), c2 = Math.cos(phase * 2);
      K.legL = -s * 0.85 * a; K.legR = s * 0.85 * a;
      K.kneeL = (0.12 + Math.max(0, c) * 1.15) * a; K.kneeR = (0.12 + Math.max(0, -c) * 1.15) * a;
      K.footL = -(K.legL + K.kneeL) * 0.45 + Math.max(0, c) * 0.5 * a; K.footR = -(K.legR + K.kneeR) * 0.45 + Math.max(0, -c) * 0.5 * a;
      K.hipY = s * 0.24 * a; K.hipR = c * 0.1 * a; K.twist = -s * 0.34 * a; K.sway = s * 0.025 * a;
      K.armL = s * 0.85 * a; K.elbL = -0.5 - Math.max(0, -s) * 0.75 * a; K.handL = -0.25; K.armLz = 0.08;
      K.armR = -s * 0.35 * a; K.elbR = -1.0 + s * 0.15; K.armRz = 0.1;
      K.lean = 0.06 + 0.1 * a; K.spine = 0.05 * a + c2 * 0.03; K.headY = s * 0.2 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.045 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      still = true;
      const br = Math.sin(t * 1.7), w = Math.sin(t * 0.45), wl = Math.max(0, w), wr = Math.max(0, -w);
      K.spine = br * 0.025; K.drop = 0.008 + br * 0.006; K.armLz = 0.05 + br * 0.015; K.armRz = 0.05;
      K.hipR = w * 0.09; K.sway = w * 0.028; K.chestR = -w * 0.07; K.headR = w * 0.03;
      K.legL = -wl * 0.16; K.kneeL = wl * 0.3; K.footL = wl * 0.12; K.legR = -wr * 0.16; K.kneeR = wr * 0.3; K.footR = wr * 0.12;
      K.elbR = -1.1; K.armR = 0.1; K.elbL = -0.15 - br * 0.03;
      K.headY = Math.sin(t * 0.31) * 0.22 + Math.sin(t * 0.83 + 1) * 0.08; K.headX = Math.sin(t * 0.5) * 0.04;
    }
    if (e.stun > 0 && !e.dead) { K.lean = -0.4; K.spread = 0.9; K.headX = -0.3; }
    if (e.castT > 0) { K.armL = -1.55; K.armR = -1.55; K.elbL = 0; K.elbR = 0; K.spread = 0; K.armLz = K.armRz = 0; K.spine = -0.08; }
    if (e.atkT > 0) {
      const dur = e.atkDur || ATK_TIME, p = Math.max(0, Math.min(1, 1 - e.atkT / dur)), q = p < 0.45 ? p / 0.45 : 1;
      const kind = e.atkKind || 0;
      if (kind === 0) {
        K.armR = -1.6 + q * 0.3; K.armRz = 1.2 - q * 2.1; K.elbR = -0.35; K.handR = -0.3 + q * 0.6;
        K.twist = 0.55 - q * 1.15; K.hipY = -0.18 + q * 0.36; K.lean += 0.16;
      } else if (kind === 1) {
        K.armR = -1.45 - q * 0.2; K.armRz = -0.9 + q * 2.2; K.elbR = -0.25; K.handR = 0.3 - q * 0.6;
        K.twist = -0.65 + q * 1.3; K.hipY = 0.22 - q * 0.44; K.lean += 0.2;
      } else if (kind === 2) {
        K.armR = -3.1 + q * 3.9; K.armL = -2.4 + q * 2.6; K.elbR = -0.15; K.handR = -0.5 + q * 1.1;
        K.spine = -0.28 + q * 0.55; K.lean += 0.26 * q; K.drop += 0.08 * q;
      } else {
        K.armR = -2.5 + q * 3.1; K.armRz = 0.7 - q * 1.3; K.elbR = -0.2;
        K.twist = 0.7 - q * 1.5; K.lean += 0.22;
      }
    }
    still = still && e.atkT <= 0 && e.castT <= 0 && e.stun <= 0;
    idle = still ? idle + dt : 0;
    if (idle > REST) {
      const u = idle - REST, f = FIDGET[Math.floor(u / EVERY) % FIDGET.length], q = u % EVERY;
      if (q < f[0]) {
        let w = Math.min(1, q / 0.35, (f[0] - q) / 0.35); w = w * w * (3 - 2 * w);
        f[1](q / f[0], t, (k, v) => { K[k] += (v - K[k]) * w; });
      }
    }
    const rate = Math.min(1, dt * (e.atkT > 0 || e.hang || e.flipT > 0 ? 40 : 18));
    for (const k in J) J[k] += (K[k] - J[k]) * rate;

    root.position.set(e.x, e.y, e.z);
    root.rotation.y = yaw;
    body.position.set(J.sway, 0.88 - J.drop, 0);
    body.rotation.x = J.lean + flipAngle; body.rotation.z = J.roll;
    pelvis.rotation.y = J.hipY; pelvis.rotation.z = J.hipR;
    torso.rotation.y = J.twist * 0.5; torso.rotation.x = J.spine * 0.5; torso.rotation.z = -J.hipR * 0.5;
    chest.rotation.y = J.twist * 0.5; chest.rotation.x = J.spine * 0.5; chest.rotation.z = J.chestR;
    head.rotation.set(J.headX - (J.lean + J.spine) * 0.5, J.headY, J.headR - J.roll * 0.6);
    legL.rotation.x = J.legL; legR.rotation.x = J.legR; kneeL.rotation.x = J.kneeL; kneeR.rotation.x = J.kneeR; footL.rotation.x = J.footL; footR.rotation.x = J.footR;
    armL.rotation.x = J.armL; armR.rotation.x = J.armR; elbL.rotation.x = J.elbL; elbR.rotation.x = J.elbR; handL.rotation.x = J.handL; handR.rotation.x = J.handR;
    armL.rotation.z = -J.spread - J.armLz; armR.rotation.z = J.spread + J.armRz;

    const shroud = e.cloakT > 0, blink = hide || (e.inv > 0 && !shroud && ((t * 22) | 0) % 2 === 0);
    const tint = shroud ? 0.14 + 0.06 * Math.sin(t * 30) : 1;
    mat.uniforms.uTint.value.setRGB(tint, tint * (shroud ? 0.8 : 1), shroud ? tint * 2.2 : 1);
    matD.uniforms.uTint.value.copy(mat.uniforms.uTint.value);
    root.visible = skirt.mesh.visible = hair.mesh.visible = !blink;
    cloak.mesh.visible = has.cloak && !blink;
    charm.visible = has.charm;
    palms.visible = e.castT > 0;

    const dur = e.atkDur || ATK_TIME, ap = e.atkT > 0 ? 1 - e.atkT / dur : -1;
    if (!blink && ap >= 0.14 && ap <= 0.82) {
      const kind = e.atkKind || 0, fade = 1 - Math.abs((ap - 0.44) / 0.38);
      const sc = kind === 2 ? 1.28 : kind === 1 ? 1.1 : 1.0;
      slash.visible = true;
      slash.position.set(0, kind === 2 ? 1.15 : 1.02, 0.15);
      slash.scale.set(kind === 1 ? -sc : sc, sc, sc);
      slash.rotation.set(kind === 2 ? (ap - 0.45) * 1.6 : 0.1, (ap - 0.45) * (kind === 1 ? 1.2 : -1.2), kind === 2 ? Math.PI / 2 : kind === 3 ? 0.65 : kind === 1 ? -0.18 : 0.15);
      const b = Math.max(0.15, fade);
      if (kind === 2) slashMat.uniforms.uTint.value.setRGB(1.0 * b, 0.82 * b, 0.35 * b);
      else if (kind === 3) slashMat.uniforms.uTint.value.setRGB(0.55 * b, 0.92 * b, 1.0 * b);
      else slashMat.uniforms.uTint.value.setRGB(0.88 * b, 0.55 * b, 1.0 * b);
    } else slash.visible = false;

    const h = Math.max(0, e.y - groundY);
    shadow.visible = !e.dead && h < 10;
    if (shadow.visible) {
      shadow.position.set(e.x, groundY + 0.03, e.z);
      const s = Math.max(0.35, 1.05 - h * 0.08);
      shadow.scale.set(s, 1, s);
    }

    root.updateMatrixWorld(true);
    if (palms.visible) palms.quaternion.copy(root.quaternion).invert().multiply(camQ);

    // Build world-space leg capsules sized tightly to her legs so skirt drapes naturally with zero leg clipping.
    legL.getWorldPosition(_p0); kneeL.getWorldPosition(_p1); footL.getWorldPosition(_p2);
    writeCap(legCaps[0], _p0, _p1, 0.092); writeCap(legCaps[1], _p1, _p2, 0.078);
    legR.getWorldPosition(_p0); kneeR.getWorldPosition(_p1); footR.getWorldPosition(_p2);
    writeCap(legCaps[2], _p0, _p1, 0.092); writeCap(legCaps[3], _p1, _p2, 0.078);

    skirt.update(dt, wind, legCaps, skirtFlare);
    hair.update(dt, wind);
    if (has.cloak) cloak.update(dt, wind);
  }

  return {
    root, update,
    reset() { skirt.reset(); hair.reset(); cloak.reset(); yaw = Math.PI / 2; idle = 0; },
    shift(dx, dy, dz) { skirt.shift(dx, dy, dz); hair.shift(dx, dy, dz); cloak.shift(dx, dy, dz); },
  };
}
