// Lisa. Built from her picture in the library: long wavy hair, a cardigan
// over a white blouse, a long plaid skirt, slouched socks, a book under one
// arm. The colours are moved into purples and blues. Her body is rigid boxes
// on joints, the way a 1998 console would have it; her hair, skirt and cloak
// are cloth that trails behind her.

import { THREE, T, mesh, makeMat, Cloth, GLOW } from "./gfx.js";

const SKIN = [0.97, 0.82, 0.74], SOCK = [0.86, 0.84, 0.98], SHOE = [0.22, 0.18, 0.42];
const BOOK = [0.25, 0.36, 0.9], CREAM = [0.95, 0.93, 0.85];
export const ATK_TIME = 0.3;

export function makeLisa(scene) {
  const mat = makeMat(), matD = makeMat({ double: true });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.84; root.add(body);

  mesh(mat, (g) => g.box(-0.15, -0.08, -0.1, 0.15, 0.06, 0.1, { cell: T.plaid }), body);
  const torso = mesh(mat, (g) => {
    g.box(-0.17, 0, -0.1, 0.17, 0.44, 0.1, { cell: T.knit, front: T.torso });
    g.box(-0.05, 0.44, -0.05, 0.05, 0.5, 0.05, { col: SKIN });
  }, body, 0, 0.06, 0);
  const head = mesh(mat, (g) => {
    g.box(-0.14, 0, -0.14, 0.14, 0.3, 0.14, { cell: T.hair, front: T.face });
    g.box(-0.165, 0.2, -0.17, 0.165, 0.35, 0.12, { cell: T.hair });
  }, torso, 0, 0.5, 0);
  head.scale.setScalar(1.18); // a little large, so her face reads at this size

  const arm = (sx) => {
    const up = mesh(mat, (g) => g.box(-0.05, -0.28, -0.05, 0.05, 0, 0.05, { cell: T.knit }), torso, sx * 0.22, 0.42, 0);
    const lo = mesh(mat, (g) => {
      g.box(-0.045, -0.24, -0.045, 0.045, 0, 0.045, { cell: T.knit });
      g.box(-0.04, -0.32, -0.04, 0.04, -0.24, 0.04, { col: SKIN });
    }, up, 0, -0.28, 0);
    return [up, lo];
  };
  const leg = (sx) => {
    const up = mesh(mat, (g) => g.box(-0.06, -0.36, -0.06, 0.06, 0, 0.06, { col: SKIN }), body, sx * 0.08, -0.06, 0);
    const lo = mesh(mat, (g) => {
      g.box(-0.055, -0.36, -0.055, 0.055, 0, 0.055, { col: SOCK });
      g.box(-0.06, -0.43, -0.06, 0.06, -0.36, 0.13, { col: SHOE });
    }, up, 0, -0.36, 0);
    return [up, lo];
  };
  const [armL, elbL] = arm(-1), [armR, elbR] = arm(1);
  const [legL, kneeL] = leg(-1), [legR, kneeR] = leg(1);
  mesh(mat, (g) => {
    g.box(-0.035, -0.15, -0.11, 0.035, 0.13, 0.11, { col: BOOK });
    g.box(-0.022, -0.14, 0, 0.022, 0.12, 0.118, { col: CREAM });
  }, elbR, 0, -0.3, 0.05);

  // The charm of the apocrypha, worn once she has it back.
  const charm = mesh(mat, (g) => {
    g.quad([-0.06, 0.26, 0.106], [0.06, 0.26, 0.106], [0.06, 0.38, 0.106], [-0.06, 0.38, 0.106], T.sigil, [1, 0.15, 0.15], 1);
  }, torso);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.6, 0.6, T.glow, [0.8, 0.3, 1]), root, 0, 1.2, 0.5);

  const skirt = new Cloth({
    cols: 10, rows: 4, ring: true, anchor: body, cell: T.plaid, col: [1, 1, 1], stiff: 0.24, len: 0.22, mat: matD,
    rest: (c, r, o) => { const a = c / 10 * Math.PI * 2, R = 0.16 + r * 0.09; o.set(Math.sin(a) * R, 0.04 - r * 0.2, Math.cos(a) * R * 0.85); },
  });
  const hair = new Cloth({
    cols: 7, rows: 5, ring: false, anchor: head, cell: T.hair, col: [1, 1, 1], stiff: 0.13, len: 0.17, mat: matD,
    rest: (c, r, o) => { const a = (c / 6 - 0.5) * 3.9, R = 0.165 + r * 0.016; o.set(Math.sin(a) * R, 0.27 - r * 0.17, -Math.cos(a) * R); },
  });
  const cloak = new Cloth({
    cols: 5, rows: 5, ring: false, anchor: torso, cell: T.star, col: [0.2, 0.16, 0.44], stiff: 0.11, len: 0.21, mat: matD,
    rest: (c, r, o) => o.set((c / 4 - 0.5) * 0.42 * (1 + r * 0.16), 0.43 - r * 0.21, -0.12 - r * 0.04),
  });
  scene.add(skirt.mesh, hair.mesh, cloak.mesh);

  // Joint angles ease toward their targets so a change of state never snaps.
  const J = { legL: 0, legR: 0, kneeL: 0, kneeR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, lean: 0, spread: 0, twist: 0, drop: 0 };
  const K = { ...J };
  let yaw = 0.95, phase = 0;

  function update(e, has, dt, t, wind) {
    const sp = Math.abs(e.vx);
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

    yaw += ((e.dead ? yaw : e.face * 0.95) - yaw) * Math.min(1, dt * 12);
    root.position.set(e.x, e.y, 0);
    root.rotation.y = yaw;
    body.position.y = 0.84 - J.drop;
    body.rotation.x = J.lean;
    torso.rotation.y = J.twist;
    head.rotation.x = -J.lean * 0.5;
    legL.rotation.x = J.legL; legR.rotation.x = J.legR; kneeL.rotation.x = J.kneeL; kneeR.rotation.x = J.kneeR;
    armL.rotation.x = J.armL; armR.rotation.x = J.armR; elbL.rotation.x = J.elbL; elbR.rotation.x = J.elbR;
    armL.rotation.z = -J.spread; armR.rotation.z = J.spread;

    const shroud = e.cloakT > 0, blink = e.inv > 0 && !shroud && ((t * 22) | 0) % 2 === 0;
    const tint = shroud ? 0.14 + 0.06 * Math.sin(t * 30) : 1;
    mat.uniforms.uTint.value.setRGB(tint, tint * (shroud ? 0.8 : 1), shroud ? tint * 2.2 : 1);
    matD.uniforms.uTint.value.copy(mat.uniforms.uTint.value);
    root.visible = skirt.mesh.visible = hair.mesh.visible = !blink;
    cloak.mesh.visible = has.cloak && !blink;
    charm.visible = has.charm;
    palms.visible = e.castT > 0;

    root.updateMatrixWorld(true);
    skirt.update(dt, wind); hair.update(dt, wind);
    if (has.cloak) cloak.update(dt, wind);
  }

  return { root, update, reset() { skirt.reset(); hair.reset(); cloak.reset(); yaw = 0.95; } };
}
