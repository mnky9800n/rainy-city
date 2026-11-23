// Lisa. Her picture in the library is projected straight onto a low-poly
// body: the hair, the blouse and cardigan, the long plaid skirt,
// the slouched socks, the book under one arm. The cardigan is pushed toward
// violet so she reads as purple and blue. Her limbs are rigid tubes on joints;
// her hair, skirt and cloak are cloth that trails behind her.

import { THREE, T, mesh, makeMat, Cloth, GLOW } from "./gfx.js";

const SKIN = [0.97, 0.8, 0.72], DIM = [0.75, 0.75, 0.75], WHITE = [1, 1, 1];
const EYE = [0.95, 0.95, 1], IRIS = [0.3, 0.45, 0.85], DARK = [0.08, 0.05, 0.1], BROW = [0.55, 0.35, 0.45], BLUSH = [1, 0.62, 0.62], NOSE = [0.9, 0.72, 0.65], LIP = [0.8, 0.32, 0.4];
export const ATK_TIME = 0.3;

export function makeLisa(scene) {
  const mat = makeMat(), matD = makeMat({ double: true });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.86; root.add(body);

  mesh(mat, (g) => g.tube({ y0: -0.07, y1: 0.08, r0: [0.14, 0.1], r1: [0.115, 0.085], cell: T.plaid }), body);
  const torso = mesh(mat, (g) => {
    g.tube({ y0: 0, y1: 0.26, r0: [0.115, 0.085], r1: [0.15, 0.1], cell: T.torso, back: T.knit, v1: 0.55 });
    g.tube({ y0: 0.26, y1: 0.46, r0: [0.15, 0.1], r1: [0.165, 0.085], cell: T.torso, back: T.knit, v0: 0.55, cap: "t" });
    g.tube({ y0: 0.44, y1: 0.56, r0: [0.042, 0.042], col: SKIN });
  }, body, 0, 0.08, 0);
  // Her face is modelled, not photographed: a skin-coloured head with eyes,
  // brows, a nose and lips as shapes of their own, and hair built round it.
  const head = mesh(mat, (g) => {
    g.tube({ n: 8, y0: 0, y1: 0.09, r0: [0.048, 0.058], r1: [0.08, 0.088], col: SKIN, back: T.hair, backCol: WHITE, cap: "b" });
    g.tube({ n: 8, y0: 0.09, y1: 0.19, r0: [0.08, 0.088], r1: [0.085, 0.094], col: SKIN, back: T.hair, backCol: WHITE });
    g.tube({ n: 8, y0: 0.19, y1: 0.25, r0: [0.088, 0.098], r1: [0.05, 0.06], cell: T.hair, cap: "t" });
    for (const s of [-1, 1]) {
      const x = s * 0.034;
      // eye: white, iris, pupil, a lash line above and a brow above that
      g.quad([x - 0.017, 0.126, 0.0885], [x + 0.017, 0.126, 0.0885], [x + 0.017, 0.146, 0.0895], [x - 0.017, 0.146, 0.0895], T.white, EYE);
      g.quad([x - 0.008, 0.127, 0.0895], [x + 0.008, 0.127, 0.0895], [x + 0.008, 0.145, 0.0905], [x - 0.008, 0.145, 0.0905], T.white, IRIS);
      g.quad([x - 0.004, 0.131, 0.0905], [x + 0.004, 0.131, 0.0905], [x + 0.004, 0.141, 0.091], [x - 0.004, 0.141, 0.091], T.white, DARK);
      g.box(x - 0.02, 0.145, 0.082, x + 0.02, 0.151, 0.093, { col: DARK });
      g.box(x - 0.022, 0.16, 0.08, x + 0.02, 0.167, 0.094, { cell: T.hair, col: BROW });
      // a little colour high on the cheek
      g.quad([x - 0.014 + s * 0.012, 0.094, 0.0845], [x + 0.014 + s * 0.012, 0.094, 0.0845], [x + 0.014 + s * 0.012, 0.112, 0.086], [x - 0.014 + s * 0.012, 0.112, 0.086], T.white, BLUSH);
      // locks of hair framing the face
      g.box(s * 0.1 - 0.022, 0.0, 0.0, s * 0.1 + 0.022, 0.2, 0.082, { cell: T.hair });
    }
    g.box(-0.012, 0.094, 0.08, 0.012, 0.136, 0.108, { col: NOSE, taper: 0.45 });
    g.box(-0.02, 0.064, 0.074, 0.02, 0.071, 0.091, { col: LIP });
    g.box(-0.016, 0.071, 0.074, 0.016, 0.077, 0.092, { col: LIP });
    // the fringe across her forehead
    g.box(-0.09, 0.182, 0.05, 0.09, 0.215, 0.1, { cell: T.hair });
  }, torso, 0, 0.54, 0);
  head.scale.setScalar(1.15);

  const arm = (sx) => {
    const up = mesh(mat, (g) => g.tube({ y0: -0.27, y1: 0, r0: [0.04, 0.04], r1: [0.048, 0.048], cell: T.knit, cap: "t" }), torso, sx * 0.19, 0.43, 0);
    const lo = mesh(mat, (g) => {
      g.tube({ y0: -0.24, y1: 0, r0: [0.034, 0.034], r1: [0.04, 0.04], cell: T.knit });
      g.box(-0.03, -0.32, -0.03, 0.03, -0.24, 0.03, { col: SKIN });
    }, up, 0, -0.27, 0);
    return [up, lo];
  };
  const leg = (sx) => {
    const up = mesh(mat, (g) => g.tube({ y0: -0.4, y1: 0, r0: [0.05, 0.05], r1: [0.068, 0.068], col: SKIN }), body, sx * 0.075, -0.04, 0);
    const lo = mesh(mat, (g) => {
      g.tube({ y0: -0.36, y1: 0, r0: [0.042, 0.042], r1: [0.05, 0.05], cell: T.sock });
      g.box(-0.05, -0.42, -0.06, 0.05, -0.35, 0.14, { cell: T.shoe });
    }, up, 0, -0.4, 0);
    return [up, lo];
  };
  const [armL, elbL] = arm(-1), [armR, elbR] = arm(1);
  const [legL, kneeL] = leg(-1), [legR, kneeR] = leg(1);
  mesh(mat, (g) => g.box(-0.03, -0.15, -0.11, 0.03, 0.13, 0.11, { cell: T.book, col: DIM }), elbR, 0, -0.3, 0.05);

  // The charm of the apocrypha, worn once she has it back.
  const charm = mesh(mat, (g) => {
    g.quad([-0.05, 0.27, 0.112], [0.05, 0.27, 0.112], [0.05, 0.37, 0.112], [-0.05, 0.37, 0.112], T.sigil, [1, 0.15, 0.15], 1);
  }, torso);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.6, 0.6, T.glow, [0.8, 0.3, 1]), root, 0, 1.2, 0.5);

  const skirt = new Cloth({
    cols: 10, rows: 5, ring: true, anchor: body, cell: T.skirt, col: [1, 1, 1], stiff: 0.24, len: 0.17, mat: matD,
    rest: (c, r, o) => { const a = c / 10 * Math.PI * 2, R = 0.125 + r * 0.07; o.set(Math.sin(a) * R, 0.07 - r * 0.155, Math.cos(a) * R * 0.85); },
  });
  const hair = new Cloth({
    cols: 7, rows: 6, ring: false, anchor: head, cell: T.hairLong, col: [1, 1, 1], stiff: 0.13, len: 0.11, mat: matD,
    rest: (c, r, o) => { const a = (c / 6 - 0.5) * 4.2, R = 0.1 + r * 0.012; o.set(Math.sin(a) * R, 0.2 - r * 0.1, -Math.cos(a) * R); },
  });
  const cloak = new Cloth({
    cols: 5, rows: 5, ring: false, anchor: torso, cell: T.star, col: [0.55, 0.5, 0.9], stiff: 0.11, len: 0.24, mat: matD,
    rest: (c, r, o) => o.set((c / 4 - 0.5) * 0.4 * (1 + r * 0.16), 0.45 - r * 0.24, -0.12 - r * 0.04),
  });
  scene.add(skirt.mesh, hair.mesh, cloak.mesh);

  // Joint angles ease toward their targets so a change of state never snaps.
  const J = { legL: 0, legR: 0, kneeL: 0, kneeR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, lean: 0, spread: 0, twist: 0, drop: 0 };
  const K = { ...J };
  let yaw = Math.PI / 2, phase = 0;

  function update(e, has, dt, t, wind, camQ, hide) {
    const sp = Math.hypot(e.vx, e.vz);
    for (const k in K) K[k] = 0;
    if (e.dead) {
      K.lean = -1.45; K.drop = 0.6; K.spread = 1.1; K.kneeL = 0.5;
    } else if (e.dashT > 0) {
      K.lean = 0.95; K.legL = -1.0; K.legR = 0.7; K.kneeR = 0.9; K.armL = 1.2; K.armR = 1.2;
    } else if (!e.onGround) {
      if (e.wall) { K.lean = -0.25; K.legL = -0.8; K.kneeL = 1.2; K.legR = -0.2; K.kneeR = 0.6; K.armL = -2.2; K.armR = -1.6; }
      else if (e.vy > 0) { K.legL = -1.2; K.kneeL = 1.5; K.legR = 0.25; K.kneeR = 0.5; K.armL = -2.5; K.armR = -0.6; K.lean = 0.12; }
      else { K.legL = -0.35; K.legR = 0.3; K.kneeL = 0.3; K.kneeR = 0.6; K.spread = 1.25; K.lean = -0.08; }
    } else if (sp > 0.6) {
      phase += sp * dt * 1.55;
      const s = Math.sin(phase), c = Math.cos(phase);
      K.legL = -s * 0.95; K.legR = s * 0.95; K.kneeL = Math.max(0, c) * 1.1; K.kneeR = Math.max(0, -c) * 1.1;
      K.armL = s * 0.8; K.armR = -s * 0.5; K.elbL = -0.6; K.elbR = -0.9; K.lean = 0.16;
      K.drop = Math.abs(c) * 0.035;
    } else {
      K.elbR = -1.1; K.armR = 0.1; K.drop = Math.sin(t * 2.2) * 0.008 + 0.008;
    }
    if (e.stun > 0 && !e.dead) { K.lean = -0.4; K.spread = 0.9; }
    if (e.castT > 0) { K.armL = -1.55; K.armR = -1.55; K.elbL = 0; K.elbR = 0; K.spread = 0; }
    if (e.atkT > 0) {
      const p = 1 - e.atkT / ATK_TIME, q = p < 0.5 ? p * 2 : 1;
      K.armR = -2.9 + q * 3.5; K.elbR = -0.2; K.twist = 0.5 - q * 1.0; K.lean += 0.15;
    }
    const rate = Math.min(1, dt * (e.atkT > 0 ? 40 : 18));
    for (const k in J) J[k] += (K[k] - J[k]) * rate;

    // Turn to the heading by the shorter way round.
    let turn = e.dead ? 0 : (e.dir - yaw) % 6.2832;
    if (turn > 3.1416) turn -= 6.2832; else if (turn < -3.1416) turn += 6.2832;
    yaw += turn * Math.min(1, dt * 14);
    root.position.set(e.x, e.y, e.z);
    root.rotation.y = yaw;
    body.position.y = 0.86 - J.drop;
    body.rotation.x = J.lean;
    torso.rotation.y = J.twist;
    head.rotation.x = -J.lean * 0.5;
    legL.rotation.x = J.legL; legR.rotation.x = J.legR; kneeL.rotation.x = J.kneeL; kneeR.rotation.x = J.kneeR;
    armL.rotation.x = J.armL; armR.rotation.x = J.armR; elbL.rotation.x = J.elbL; elbR.rotation.x = J.elbR;
    armL.rotation.z = -J.spread; armR.rotation.z = J.spread;

    const shroud = e.cloakT > 0, blink = hide || (e.inv > 0 && !shroud && ((t * 22) | 0) % 2 === 0);
    const tint = shroud ? 0.14 + 0.06 * Math.sin(t * 30) : 1;
    mat.uniforms.uTint.value.setRGB(tint, tint * (shroud ? 0.8 : 1), shroud ? tint * 2.2 : 1);
    matD.uniforms.uTint.value.copy(mat.uniforms.uTint.value);
    root.visible = skirt.mesh.visible = hair.mesh.visible = !blink;
    cloak.mesh.visible = has.cloak && !blink;
    charm.visible = has.charm;
    palms.visible = e.castT > 0;

    root.updateMatrixWorld(true);
    if (palms.visible) palms.quaternion.copy(root.quaternion).invert().multiply(camQ);
    skirt.update(dt, wind); hair.update(dt, wind);
    if (has.cloak) cloak.update(dt, wind);
  }

  return { root, update, reset() { skirt.reset(); hair.reset(); cloak.reset(); yaw = Math.PI / 2; },
    shift(dx, dy, dz) { skirt.shift(dx, dy, dz); hair.shift(dx, dy, dz); cloak.shift(dx, dy, dz); } };
}
