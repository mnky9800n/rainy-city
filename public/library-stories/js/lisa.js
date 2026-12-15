// Lisa. Her picture in the library is projected straight onto a low-poly
// body: the face, the hair, the blouse and cardigan, the long plaid skirt,
// the slouched socks, the book under one arm. The cardigan is pushed toward
// violet so she reads as purple and blue. Her limbs are rigid tubes on
// joints: hips, a spine in two parts, neck, shoulders, elbows, wrists, knees
// and ankles. Her hair, skirt and cloak are cloth that trails behind her.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";

const SKIN = [0.97, 0.8, 0.72], DIM = [0.75, 0.75, 0.75];
export const ATK_TIME = 0.28;

export function makeLisa(scene) {
  const mat = makeMat(), matD = makeMat({ double: true });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.86; root.add(body);

  const pelvis = mesh(mat, (g) => g.tube({ y0: -0.07, y1: 0.08, r0: [0.14, 0.1], r1: [0.115, 0.085], cell: T.plaid }), body);
  const torso = mesh(mat, (g) => g.tube({ y0: 0, y1: 0.27, r0: [0.115, 0.085], r1: [0.15, 0.1], cell: T.torso, back: T.knit, v1: 0.55 }), body, 0, 0.08, 0);
  const chest = mesh(mat, (g) => {
    g.tube({ y0: -0.01, y1: 0.2, r0: [0.15, 0.1], r1: [0.165, 0.085], cell: T.torso, back: T.knit, v0: 0.55, cap: "t" });
    g.tube({ y0: 0.18, y1: 0.3, r0: [0.042, 0.042], col: SKIN });
  }, torso, 0, 0.26, 0);
  const head = mesh(mat, (g) => {
    g.tube({ n: 8, y0: 0, y1: 0.09, r0: [0.05, 0.06], r1: [0.082, 0.09], cell: T.face, back: T.hair, v1: 0.4, cap: "b" });
    g.tube({ n: 8, y0: 0.09, y1: 0.19, r0: [0.082, 0.09], r1: [0.086, 0.096], cell: T.face, back: T.hair, v0: 0.4, v1: 0.85 });
    g.tube({ n: 8, y0: 0.19, y1: 0.25, r0: [0.086, 0.096], r1: [0.05, 0.06], cell: T.face, back: T.hair, v0: 0.85, cap: "t" });
  }, chest, 0, 0.28, 0);
  head.scale.setScalar(1.15);

  const arm = (sx) => {
    const up = mesh(mat, (g) => g.tube({ y0: -0.27, y1: 0, r0: [0.04, 0.04], r1: [0.048, 0.048], cell: T.knit, cap: "t" }), chest, sx * 0.19, 0.17, 0);
    const lo = mesh(mat, (g) => g.tube({ y0: -0.24, y1: 0, r0: [0.034, 0.034], r1: [0.04, 0.04], cell: T.knit }), up, 0, -0.27, 0);
    const hand = mesh(mat, (g) => g.box(-0.03, -0.08, -0.03, 0.03, 0, 0.03, { col: SKIN }), lo, 0, -0.24, 0);
    return [up, lo, hand];
  };
  const leg = (sx) => {
    const up = mesh(mat, (g) => g.tube({ y0: -0.4, y1: 0, r0: [0.05, 0.05], r1: [0.068, 0.068], col: SKIN }), pelvis, sx * 0.075, -0.04, 0);
    const lo = mesh(mat, (g) => g.tube({ y0: -0.36, y1: 0, r0: [0.042, 0.042], r1: [0.05, 0.05], cell: T.sock }), up, 0, -0.4, 0);
    const foot = mesh(mat, (g) => g.box(-0.05, -0.06, -0.06, 0.05, 0.01, 0.14, { cell: T.shoe }), lo, 0, -0.36, 0);
    return [up, lo, foot];
  };
  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);
  mesh(mat, (g) => g.box(-0.03, -0.15, -0.11, 0.03, 0.13, 0.11, { cell: T.book, col: DIM }), handR, 0, -0.06, 0.05);

  // The charm of the apocrypha, worn once she has it back.
  const charm = mesh(mat, (g) => {
    g.quad([-0.05, 0.01, 0.112], [0.05, 0.01, 0.112], [0.05, 0.11, 0.112], [-0.05, 0.11, 0.112], T.sigil, [1, 0.15, 0.15], 1);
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

  // Soft dark blob shadow projected onto the floor below Lisa.
  const shadow = mesh(SHADOW, (g) => g.quad([-0.55, 0, 0.55], [0.55, 0, 0.55], [0.55, 0, -0.55], [-0.55, 0, -0.55], T.glow, [0.72, 0.72, 0.72], 1), scene);

  const skirt = new Cloth({
    cols: 10, rows: 5, ring: true, anchor: pelvis, cell: T.skirt, col: [1, 1, 1], stiff: 0.24, len: 0.17, mat: matD,
    rest: (c, r, o) => { const a = c / 10 * Math.PI * 2, R = 0.125 + r * 0.07; o.set(Math.sin(a) * R, 0.07 - r * 0.155, Math.cos(a) * R * 0.85); },
  });
  const hair = new Cloth({
    cols: 7, rows: 6, ring: false, anchor: head, cell: T.hairLong, col: [1, 1, 1], stiff: 0.14, len: 0.1, mat: matD,
    rest: (c, r, o) => {
      const f = c / 6 - 0.5, taper = 1 - r * 0.09, a = f * 3.5 * taper, R = 0.092 + r * 0.008;
      o.set(Math.sin(a) * R, 0.18 - r * 0.095, -Math.cos(a) * R - r * 0.005);
    },
  });
  const cloak = new Cloth({
    cols: 5, rows: 5, ring: false, anchor: chest, cell: T.star, col: [0.55, 0.5, 0.9], stiff: 0.11, len: 0.24, mat: matD,
    rest: (c, r, o) => o.set((c / 4 - 0.5) * 0.4 * (1 + r * 0.16), 0.19 - r * 0.24, -0.12 - r * 0.04),
  });
  scene.add(skirt.mesh, hair.mesh, cloak.mesh);

  // Joint angles ease toward their targets so a change of state never snaps.
  // spread opens both arms; armLz and armRz open one. twist and spine are
  // shared between the waist and the chest.
  const J = {
    legL: 0, legR: 0, kneeL: 0, kneeR: 0, footL: 0, footR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, handL: 0, handR: 0, armLz: 0, armRz: 0,
    lean: 0, spread: 0, twist: 0, spine: 0, chestR: 0, hipY: 0, hipR: 0, headX: 0, headY: 0, headR: 0, drop: 0, sway: 0, roll: 0,
  };
  const K = { ...J };
  let yaw = Math.PI / 2, phase = 0, idle = 0;

  // What she does when left standing: each is [how long it takes, the pose].
  // p runs 0 to 1 through the fidget and t is the clock.
  const FIDGET = [
    // opens the book and reads a little, turning a page halfway
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.42); f("headY", 0.25); f("spine", 0.1); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    // tucks her hair behind her ear
    [2.2, (p, t, f) => { f("armL", -0.4); f("elbL", -2.45 + Math.sin(t * 9) * 0.08); f("armLz", 0.3); f("headR", -0.14); f("headY", -0.2); }],
    // looks over one shoulder, then the other
    [3.4, (p, t, f) => { const d = p < 0.5 ? 1 : -1; f("twist", 0.5 * d); f("headY", 0.75 * d); f("hipY", -0.1 * d); }],
    // up on her toes for a stretch
    [2.6, (p, t, f) => { f("armL", -2.95); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.2); f("headX", -0.25); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    // a hand on her hip and a tapping foot
    [3.0, (p, t, f) => { f("armL", 0.2); f("armLz", 0.55); f("elbL", -1.35); f("hipR", 0.09); f("sway", 0.03); f("legL", -0.22); f("kneeL", 0.1); f("footL", -0.12 - Math.max(0, Math.sin(t * 10)) * 0.4); }],
  ];
  const REST = 3.5, EVERY = 6.5;

  function update(e, has, dt, t, wind, camQ, hide, groundY = e.y) {
    const sp = Math.hypot(e.vx, e.vz);
    // Turn to the heading by the shorter way round.
    let turn = e.dead ? 0 : (e.dir - yaw) % 6.2832;
    if (turn > 3.1416) turn -= 6.2832; else if (turn < -3.1416) turn += 6.2832;
    yaw += turn * Math.min(1, dt * 14);

    for (const k in K) K[k] = 0;
    let still = false;
    if (e.dead) {
      K.lean = -1.45; K.drop = 0.6; K.spread = 1.1; K.kneeL = 0.5; K.headX = -0.3; K.footL = K.footR = 0.5;
    } else if (e.hang === 1) {
      // hanging from a ledge by both hands, legs swinging a little
      const sw = Math.sin(t * 2.3) * 0.08;
      K.armL = K.armR = -3.05; K.armLz = K.armRz = 0.06; K.elbL = K.elbR = -0.08; K.handL = K.handR = -0.5;
      K.legL = 0.1 + sw; K.legR = 0.02 - sw; K.kneeL = 0.25; K.kneeR = 0.4; K.footL = K.footR = 0.5; K.headX = -0.35; K.spine = -0.06;
    } else if (e.hang === 2) {
      // pulling up: the arms come down past her sides and a knee goes over the edge
      const p = Math.min(1, e.hangT / 0.5);
      K.armL = K.armR = -3.05 + p * 3.3; K.elbL = K.elbR = -1.5 * Math.sin(p * Math.PI); K.armLz = K.armRz = 0.2;
      K.legL = -1.5 * Math.sin(p * Math.PI); K.kneeL = 1.7 * Math.sin(p * Math.PI); K.legR = 0.3 * (1 - p); K.kneeR = 0.3;
      K.lean = 0.5 * Math.sin(p * Math.PI); K.headX = -0.2;
    } else if (e.dashT > 0) {
      K.lean = 0.95; K.legL = -1.0; K.legR = 0.7; K.kneeR = 0.9; K.armL = 1.2; K.armR = 1.2; K.footL = K.footR = 0.6; K.headX = -0.4;
    } else if (!e.onGround) {
      if (e.vy > 0) { K.legL = -1.2; K.kneeL = 1.5; K.legR = 0.25; K.kneeR = 0.5; K.armL = -2.5; K.armR = -0.6; K.lean = 0.12; K.footL = K.footR = 0.5; K.spine = -0.1; }
      else { K.legL = -0.35; K.legR = 0.3; K.kneeL = 0.3; K.kneeR = 0.6; K.spread = 1.25; K.lean = -0.08; K.footL = K.footR = 0.3; K.headX = 0.2; K.elbL = K.elbR = -0.5; }
    } else if (sp > 0.6) {
      // A stride: the hips turn with the leading leg and the chest turns
      // against them, the knee folds as the leg comes through, the foot
      // peels off the floor behind her, and the head stays level.
      const a = Math.min(1, sp / 7), s = Math.sin(phase += sp * dt * 1.55), c = Math.cos(phase), c2 = Math.cos(phase * 2);
      K.legL = -s * 0.9 * a; K.legR = s * 0.9 * a;
      K.kneeL = (0.12 + Math.max(0, c) * 1.25) * a; K.kneeR = (0.12 + Math.max(0, -c) * 1.25) * a;
      K.footL = -(K.legL + K.kneeL) * 0.45 + Math.max(0, c) * 0.5 * a; K.footR = -(K.legR + K.kneeR) * 0.45 + Math.max(0, -c) * 0.5 * a;
      K.hipY = s * 0.2 * a; K.hipR = c * 0.07 * a; K.twist = -s * 0.32 * a; K.sway = s * 0.02 * a;
      K.armL = s * 0.85 * a; K.elbL = -0.5 - Math.max(0, -s) * 0.75 * a; K.handL = -0.25; K.armLz = 0.08;
      K.armR = -s * 0.35 * a; K.elbR = -1.0 + s * 0.15; K.armRz = 0.1;
      K.lean = 0.06 + 0.1 * a; K.spine = 0.05 * a + c2 * 0.03; K.headY = s * 0.2 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.045 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      // Standing: she breathes, shifts her weight from one leg to the other and looks about.
      still = true;
      const br = Math.sin(t * 1.7), w = Math.sin(t * 0.45), wl = Math.max(0, w), wr = Math.max(0, -w);
      K.spine = br * 0.025; K.drop = 0.008 + br * 0.006; K.armLz = 0.05 + br * 0.015; K.armRz = 0.05;
      K.hipR = w * 0.07; K.sway = w * 0.025; K.chestR = -w * 0.06; K.headR = w * 0.03;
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
        // Hit 1: quick forehand book swipe right-to-left
        K.armR = -1.6 + q * 0.3; K.armRz = 1.2 - q * 2.1; K.elbR = -0.35; K.handR = -0.3 + q * 0.6;
        K.twist = 0.55 - q * 1.15; K.hipY = -0.18 + q * 0.36; K.lean += 0.16;
      } else if (kind === 1) {
        // Hit 2: wide backhand cross-swing left-to-right
        K.armR = -1.45 - q * 0.2; K.armRz = -0.9 + q * 2.2; K.elbR = -0.25; K.handR = 0.3 - q * 0.6;
        K.twist = -0.65 + q * 1.3; K.hipY = 0.22 - q * 0.44; K.lean += 0.2;
      } else if (kind === 2) {
        // Hit 3: heavy overhead hardcover slam
        K.armR = -3.1 + q * 3.9; K.armL = -2.4 + q * 2.6; K.elbR = -0.15; K.handR = -0.5 + q * 1.1;
        K.spine = -0.28 + q * 0.55; K.lean += 0.26 * q; K.drop += 0.08 * q;
      } else {
        // Air chop: diagonal spin slash
        K.armR = -2.5 + q * 3.1; K.armRz = 0.7 - q * 1.3; K.elbR = -0.2;
        K.twist = 0.7 - q * 1.5; K.lean += 0.22;
      }
    }
    still = still && e.atkT <= 0 && e.castT <= 0 && e.stun <= 0;
    idle = still ? idle + dt : 0;
    if (idle > REST) {
      const u = idle - REST, f = FIDGET[Math.floor(u / EVERY) % FIDGET.length], q = u % EVERY;
      if (q < f[0]) {
        // eased in and out over a third of a second
        let w = Math.min(1, q / 0.35, (f[0] - q) / 0.35); w = w * w * (3 - 2 * w);
        f[1](q / f[0], t, (k, v) => { K[k] += (v - K[k]) * w; });
      }
    }
    const rate = Math.min(1, dt * (e.atkT > 0 || e.hang ? 40 : 18));
    for (const k in J) J[k] += (K[k] - J[k]) * rate;

    root.position.set(e.x, e.y, e.z);
    root.rotation.y = yaw;
    body.position.set(J.sway, 0.86 - J.drop, 0);
    body.rotation.x = J.lean; body.rotation.z = J.roll;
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

    // 3D slash crescent during active attack frames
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

    // Ground drop shadow shrinks and softens with jump height
    const h = Math.max(0, e.y - groundY);
    shadow.visible = !e.dead && h < 10;
    if (shadow.visible) {
      shadow.position.set(e.x, groundY + 0.03, e.z);
      const s = Math.max(0.35, 1.05 - h * 0.08);
      shadow.scale.set(s, 1, s);
    }

    root.updateMatrixWorld(true);
    if (palms.visible) palms.quaternion.copy(root.quaternion).invert().multiply(camQ);
    skirt.update(dt, wind); hair.update(dt, wind);
    if (has.cloak) cloak.update(dt, wind);
  }

  return { root, update, reset() { skirt.reset(); hair.reset(); cloak.reset(); yaw = Math.PI / 2; idle = 0; },
    shift(dx, dy, dz) { skirt.shift(dx, dy, dz); hair.shift(dx, dy, dz); cloak.shift(dx, dy, dz); } };
}
