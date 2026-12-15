// What everything other than Lisa looks like. Each entry builds a model for
// one entity and returns { obj, update, dispose? }. The cult and its demons
// are front-view photographs projected onto low-poly tubes; the entity's plain
// fields (state s, timer t, facing) drive the pose.

import { THREE, T, Geo, mesh, makeMat, GLOW, LIT, SHADOW, part } from "./gfx.js";
import { SPELLS } from "./world.js";

const RED = [0.5, 0.05, 0.07], DARK = [0.2, 0.02, 0.04], YEL = [1, 0.88, 0.2];
const eyes = (g, y, z, dx, s, col) => {
  g.quad([-dx - s, y, z], [-dx + s, y, z], [-dx + s, y + s * 1.4, z], [-dx - s, y + s * 1.4, z], T.white, col, 1);
  g.quad([dx - s, y, z], [dx + s, y, z], [dx + s, y + s * 1.4, z], [dx - s, y + s * 1.4, z], T.white, col, 1);
};
const flashOf = (m, e) => m.uniforms.uAdd.value.setScalar(e.hurt > 0 ? 0.55 : 0);
// White when struck, a red pulse while winding up an attack.
const warnGlow = (m, e, warn) => { const h = e.hurt > 0 ? 0.55 : 0; m.uniforms.uAdd.value.setRGB(h || (warn ? 0.35 : 0), h, h); };
// Eases a model round to its entity's heading by the shorter way.
const turn = (o, e, dt) => { let d = (e.dir - o.rotation.y) % 6.2832; if (d > 3.1416) d -= 6.2832; else if (d < -3.1416) d += 6.2832; o.rotation.y += d * Math.min(1, dt * 12); };

// Geometry shared by every projectile and pickup of a kind, built on first use.
const cache = {}, SHARED = new Set();
const shared = (key, fn) => cache[key] || (cache[key] = (() => { const g = new Geo(); fn(g); const b = g.build(); SHARED.add(b); return b; })());

// Frees what a view owns: its own geometry and any material it made.
export function freeView(v) {
  v.obj.traverse((c) => { if (c.geometry && !SHARED.has(c.geometry)) c.geometry.dispose(); });
  if (v.dispose) v.dispose();
}
// A flat glow. userData.bb asks the game to keep it turned toward the camera.
const glowCard = (key, w, h, cell, col) => { const m = new THREE.Mesh(shared(key, (g) => g.card(0, -h / 2, 0, w, h, cell, col)), GLOW); m.userData.bb = true; return m; };

// Distinct rim light per enemy type so silhouettes always pop against dark rooms.
const RIM = {
  cultist: [0.95, 0.22, 0.16],
  acolyte: [0.82, 0.80, 0.95],
  imp: [1.0, 0.46, 0.14],
  thing: [0.95, 0.88, 0.22],
  brute: [1.05, 0.28, 0.12],
  boss: [1.15, 0.32, 0.16],
};

function enemy(build) {
  return (e) => {
    const rim = RIM[e.type] || [0.85, 0.3, 0.25];
    const m = makeMat({ rim }), o = new THREE.Group(), rig = new THREE.Group(), extra = [];
    const own = (mat) => { extra.push(mat); return mat; };
    o.add(rig);
    const sh = new THREE.Mesh(shared("eshadow", (g) => g.quad([-0.6, 0, 0.6], [0.6, 0, 0.6], [0.6, 0, -0.6], [-0.6, 0, -0.6], T.glow, [0.68, 0.68, 0.68], 1)), SHADOW);
    // Subtle crimson danger halo on the floor so enemies never disappear into dark carpet.
    const aura = new THREE.Mesh(shared("eaura", (g) => g.quad([-0.75, 0, 0.75], [0.75, 0, 0.75], [0.75, 0, -0.75], [-0.75, 0, -0.75], T.glow, [0.55, 0.08, 0.06], 1)), GLOW);
    o.add(sh, aura);
    const upd = build(e, m, rig, own);
    return {
      obj: o,
      update(e, t, dt, G) {
        o.position.set(e.x, e.y, e.z);
        const gy = G && G.groundBelow ? G.groundBelow(e.x, e.y, e.z) : e.y;
        const h = Math.max(0, e.y - gy);
        if (e.dead) {
          // Rewind-safe death collapse driven solely by flat field e.dieT
          const d = Math.min(1, (e.dieT || 0) / 0.52);
          rig.position.set(0, -d * 0.14, 0);
          rig.rotation.x = -d * 1.45;
          const k = 1 - d * 0.7;
          m.uniforms.uTint.value.setScalar(k);
          m.uniforms.uAdd.value.setScalar(0);
          for (const x of extra) { x.uniforms.uTint.value.setScalar(k); x.uniforms.uAdd.value.setScalar(0); }
          sh.visible = d < 0.9; aura.visible = false;
          const s = Math.max(0.15, e.w * (1 - d * 0.8));
          sh.position.set(0, gy - e.y + 0.03, 0); sh.scale.set(s, 1, s);
          return;
        }
        rig.position.set(0, 0, 0);
        rig.rotation.x = 0;
        upd(e, t, dt, G);
        if (e.frz > 0) {
          m.uniforms.uTint.value.setRGB(0.55, 1.0, 1.15);
          m.uniforms.uAdd.value.setRGB(Math.max(m.uniforms.uAdd.value.r, 0.08), Math.max(m.uniforms.uAdd.value.g, 0.25), Math.max(m.uniforms.uAdd.value.b, 0.3));
        } else m.uniforms.uTint.value.setRGB(1.12, 1.1, 1.1);
        for (const x of extra) x.uniforms.uTint.value.copy(m.uniforms.uTint.value);
        sh.visible = aura.visible = h < 12;
        if (sh.visible) {
          const s = Math.max(0.35, e.w * 0.95 * Math.max(0.35, 1 - h * 0.06));
          sh.position.set(0, gy - e.y + 0.03, 0); sh.scale.set(s, 1, s);
          const as = s * (1.25 + Math.sin(t * 4 + e.id) * 0.08);
          aura.position.set(0, gy - e.y + 0.04, 0); aura.scale.set(as, 1, as);
        }
      },
      dispose() { m.dispose(); for (const x of extra) x.dispose(); },
    };
  };
}

// A red cage of sigils around something the cult has locked away.
function cage(o) {
  const c = new THREE.Mesh(shared("cage", (g) => g.box(-0.55, -0.1, -0.5, 0.55, 1.0, 0.5, { cell: T.hex, col: [1, 0.14, 0.1], emi: 1, skip: "td" })), GLOW);
  o.add(c); return c;
}

const HORN = [0.16, 0.14, 0.14], BONE = [0.85, 0.8, 0.7], SOOT = [0.22, 0.2, 0.22];
// The pieces of each front-view photograph.
const C = T.cultist, CP = { head: part(C, 0.2, 0, 0.76, 0.19), robe: part(C, 0.02, 0.18, 0.99, 0.81), feet: part(C, 0.09, 0.8, 0.99, 1), sleeve: part(C, 0.03, 0.2, 0.25, 0.46) };
const A = T.acolyte, AP = { skull: part(A, 0.37, 0.04, 0.68, 0.21), robe: part(A, 0.1, 0.21, 0.9, 0.99), sleeve: part(A, 0.04, 0.3, 0.2, 0.5) };
const B = T.brute, BP = { head: part(B, 0.275, 0.13, 0.61, 0.265), chest: part(B, 0.247, 0.225, 0.745, 0.504), armL: part(B, 0, 0.256, 0.255, 0.643), armR: part(B, 0.745, 0.256, 1, 0.643), legL: part(B, 0.216, 0.49, 0.51, 1), legR: part(B, 0.51, 0.49, 0.8, 1) };
const M = T.meph, MP = { coat: part(M, 0, 0.22, 1, 0.83), sleeve: part(M, 0, 0.25, 0.21, 0.6) };
const I = T.imp, IP = { face: part(I, 0.31, 0.065, 0.77, 0.39), body: part(I, 0.35, 0.41, 0.7, 0.78) };

export const VIEWS = {
  cultist: enemy((e, m, o) => {
    mesh(m, (g) => {
      g.tube({ y0: 0, y1: 0.16, r0: [0.2, 0.16], r1: [0.24, 0.17], cell: CP.feet, cap: "b" });
      g.tube({ y0: 0.14, y1: 1.42, r0: [0.31, 0.22], r1: [0.23, 0.15], cell: CP.robe, back: T.robe, cap: "t" });
    }, o);
    mesh(m, (g) => {
      g.tube({ n: 8, y0: 0, y1: 0.2, r0: [0.12, 0.12], r1: [0.16, 0.16], cell: CP.head, back: T.robe, v1: 0.55 });
      g.tube({ n: 8, y0: 0.2, y1: 0.36, r0: [0.16, 0.16], r1: [0.05, 0.08], cell: CP.head, back: T.robe, v0: 0.55, cap: "t" });
      eyes(g, 0.13, 0.16, 0.048, 0.022, [1, 0.22, 0.12]);
    }, o, 0, 1.38, 0);
    const arm = mesh(m, (g) => {
      g.tube({ y0: -0.55, y1: 0, r0: [0.09, 0.09], r1: [0.07, 0.07], cell: CP.sleeve, cap: "t" });
      g.box(-0.015, -1.0, -0.01, 0.015, -0.5, 0.05, { col: [0.85, 0.85, 0.9], emi: 0.5, taper: 1 });
    }, o, 0.27, 1.34, 0.06);
    return (e, t, dt) => {
      o.position.set(0, e.s === 0 ? Math.abs(Math.sin(t * 6 + e.id)) * 0.04 : 0, 0);
      turn(o, e, dt);
      arm.rotation.x = e.s === 1 ? -2.7 + Math.sin(t * 50) * 0.08 : e.s === 2 ? -1.5 : -0.3 + Math.sin(t * 6 + e.id) * 0.2;
      o.scale.y = e.s === 1 ? 0.9 : 1;
      o.rotation.x = e.s === 9 ? -0.3 : 0;
      warnGlow(m, e, e.s === 1);
    };
  }),

  acolyte: enemy((e, m, o) => {
    mesh(m, (g) => g.tube({ y0: 0, y1: 1.44, r0: [0.33, 0.22], r1: [0.2, 0.13], cell: AP.robe, back: T.cloth, col: [0.5, 0.42, 0.46], backCol: SOOT, cap: "tb" }), o);
    mesh(m, (g) => {
      g.tube({ n: 8, y0: 0, y1: 0.34, r0: [0.06, 0.07], r1: [0.11, 0.12], cell: AP.skull, back: T.cloth, backCol: SOOT, cap: "tb" });
      eyes(g, 0.18, 0.12, 0.036, 0.018, [1, 0.2, 0.15]);
      for (const s of [-1, 1]) {
        g.box(s * 0.16 - 0.035, 0.26, -0.03, s * 0.16 + 0.035, 0.44, 0.03, { col: BONE });
        g.box(s * 0.25 - 0.03, 0.4, -0.03, s * 0.25 + 0.03, 0.62, 0.03, { col: BONE, taper: 0 });
      }
    }, o, 0, 1.42, 0);
    const arms = [-1, 1].map((s) => mesh(m, (g) => g.tube({ y0: -0.6, y1: 0, r0: [0.1, 0.1], r1: [0.07, 0.07], cell: AP.sleeve, col: [0.5, 0.42, 0.46], cap: "t" }), o, s * 0.25, 1.36, 0.05));
    const orb = glowCard("orb", 1, 1, T.glow, [1, 0.2, 0.1]); orb.position.set(0, 1.5, 0.6); o.add(orb);
    return (e, t, dt) => {
      o.position.set(0, Math.sin(t * 2 + e.id) * 0.12, 0);
      turn(o, e, dt);
      const ch = e.s === 1 ? 1 - e.t / 0.6 : 0;
      arms[0].rotation.x = arms[1].rotation.x = -0.2 - ch * 1.6;
      orb.visible = ch > 0; orb.scale.setScalar(0.3 + ch);
      warnGlow(m, e, e.s === 1);
    };
  }),

  imp: enemy((e, m, o, own) => {
    mesh(m, (g) => {
      g.tube({ y0: 0.1, y1: 0.4, r0: [0.08, 0.07], r1: [0.12, 0.09], cell: IP.body, back: T.demon, cap: "b" });
      g.tube({ n: 8, y0: 0.38, y1: 0.56, r0: [0.1, 0.1], r1: [0.17, 0.15], cell: IP.face, back: T.demon, v1: 0.55 });
      g.tube({ n: 8, y0: 0.56, y1: 0.7, r0: [0.17, 0.15], r1: [0.1, 0.1], cell: IP.face, back: T.demon, v0: 0.55, cap: "t" });
      for (const s of [-1, 1]) {
        g.quad([s * 0.15, 0.5, 0], [s * 0.42, 0.66, -0.03], [s * 0.36, 0.72, -0.03], [s * 0.15, 0.62, 0], T.demon);
        g.quad([s * 0.15, 0.62, 0], [s * 0.36, 0.72, -0.03], [s * 0.42, 0.66, -0.03], [s * 0.15, 0.5, 0], T.demon);
        g.tube({ n: 4, y0: -0.12, y1: 0.14, r0: [0.025, 0.025], r1: [0.04, 0.04], c0: [s * 0.1, 0.03], c1: [s * 0.06, 0], cell: T.demon });
        g.tube({ n: 4, y0: 0.08, y1: 0.36, r0: [0.022, 0.022], r1: [0.035, 0.035], c0: [s * 0.24, 0.08], c1: [s * 0.12, 0], cell: T.demon });
      }
    }, o);
    const md = own(makeMat({ double: true, rim: RIM.imp }));
    const wings = [-1, 1].map((s) => mesh(md, (g) => g.quad([0, 0, 0], [s * 0.75, 0.25, 0], [s * 0.8, 0.7, 0], [0, 0.35, 0], T.wing, [0.75, 0.6, 0.6]), o, s * 0.1, 0.18, -0.1));
    return (e, t, dt) => {
      const shake = e.s === 1 ? Math.sin(t * 60) * 0.06 : 0;
      o.position.set(shake, 0, 0);
      turn(o, e, dt);
      const f = Math.sin(t * (e.s === 2 ? 30 : 16) + e.id) * 0.7;
      wings[0].rotation.y = f; wings[1].rotation.y = -f;
      warnGlow(m, e, e.s === 1);
      md.uniforms.uAdd.value.copy(m.uniforms.uAdd.value);
    };
  }),

  // A heap of books that has grown an eye and learned to reach.
  thing: enemy((e, m, o) => {
    mesh(m, (g) => {
      g.box(-0.65, 0, -0.5, 0.65, 0.5, 0.5, { cell: T.booksEvil, taper: 0.85 });
      g.box(-0.5, 0.5, -0.42, 0.5, 0.95, 0.42, { cell: T.booksEvil, taper: 0.8 });
      g.quad([-0.38, 0.22, 0.5], [0.38, 0.22, 0.5], [0.38, 0.86, 0.46], [-0.38, 0.86, 0.46], T.eyeBig, [1, 1, 1], 0.7);
    }, o);
    const tents = [-1, 0, 1].map((k) => {
      const segs = []; let parent = o;
      for (let i = 0; i < 4; i++) {
        const w = 0.1 - i * 0.02;
        const s = mesh(m, (g) => g.tube({ y0: 0, y1: 0.46, r0: [w, w], r1: [w * 0.75, w * 0.75], cell: T.flesh }), parent, i ? 0 : k * 0.3, i ? 0.44 : 0.85, i ? 0 : -0.1);
        segs.push(s); parent = s;
      }
      return segs;
    });
    return (e, t, dt) => {
      o.position.set(0, 0, 0);
      turn(o, e, dt);
      tents.forEach((segs, k) => {
        const lash = k === 1 && e.s === 2, warn = e.s === 1;
        segs.forEach((s, i) => {
          s.rotation.z = lash ? 0 : (i ? 0.35 : (k - 1) * 0.5) * Math.sin(t * (warn ? 22 : 2.2) + i * 1.3 + k * 2 + e.id);
          // The lash goes straight out the way the eye is looking.
          s.rotation.x = lash ? (i ? 0 : 1.45) : Math.cos(t * 1.7 + i + k) * 0.25;
          s.scale.y = lash ? 1.95 : 1;
        });
      });
      warnGlow(m, e, e.s === 1);
    };
  }),

  brute: enemy((e, m, o) => {
    const b = new THREE.Group(); o.add(b);
    mesh(m, (g) => {
      g.tube({ n: 8, y0: 0.9, y1: 2.02, r0: [0.36, 0.28], r1: [0.6, 0.34], cell: BP.chest, back: T.demon, cap: "tb" });
      g.tube({ n: 8, y0: 1.98, y1: 2.5, r0: [0.2, 0.22], r1: [0.25, 0.25], cell: BP.head, back: T.demon, cap: "t" });
      for (const s of [-1, 1]) {
        g.box(s * 0.36 - 0.09, 2.3, -0.08, s * 0.36 + 0.09, 2.7, 0.08, { col: HORN, taper: 0.7 });
        g.box(s * 0.5 - 0.07, 2.62, -0.07, s * 0.5 + 0.07, 3.05, 0.07, { col: HORN, taper: 0 });
      }
    }, b);
    const legs = [-1, 1].map((s) => mesh(m, (g) => g.tube({ y0: -0.95, y1: 0, r0: [0.2, 0.22], r1: [0.24, 0.24], cell: s < 0 ? BP.legL : BP.legR, back: T.demon, backCol: [0.5, 0.5, 0.5] }), b, s * 0.26, 0.95, 0));
    const arms = [-1, 1].map((s) => mesh(m, (g) => g.tube({ y0: -1.5, y1: 0, r0: [0.2, 0.2], r1: [0.22, 0.22], cell: s < 0 ? BP.armL : BP.armR, back: T.demon, cap: "tb" }), b, s * 0.8, 1.95, 0));
    return (e, t, dt) => {
      o.position.set(0, 0, 0);
      turn(o, e, dt);
      const walk = e.s === 0 && Math.hypot(e.vx, e.vz) > 0.1 ? Math.sin(t * 7) : 0;
      legs[0].rotation.x = walk * 0.6; legs[1].rotation.x = -walk * 0.6;
      const a = e.s === 4 ? -2.7 : e.s === 5 ? -1.2 : e.s === 2 ? -2.9 : e.s === 1 ? 0.6 : 0;
      arms[0].rotation.x = a - walk * 0.4; arms[1].rotation.x = a + walk * 0.4;
      b.scale.y = e.s === 1 ? 0.82 : e.s === 3 ? 0.9 : 1;
      warnGlow(m, e, e.s === 1 || e.s === 4);
    };
  }),

  // Mephistopheles: a gaunt figure in a long coat, with the face underneath showing.
  boss: enemy((e, m, o, own) => {
    const md = own(makeMat({ double: true, rim: RIM.boss }));
    mesh(m, (g) => {
      g.tube({ n: 8, y0: 0, y1: 2.3, r0: [0.6, 0.4], r1: [0.5, 0.28], cell: MP.coat, back: T.cloth, backCol: SOOT, cap: "tb" });
      g.tube({ n: 8, y0: 2.25, y1: 2.6, r0: [0.2, 0.22], r1: [0.36, 0.34], cell: T.mephFace, back: T.demon, v1: 0.4 });
      g.tube({ n: 8, y0: 2.6, y1: 3.05, r0: [0.36, 0.34], r1: [0.3, 0.3], cell: T.mephFace, back: T.demon, v0: 0.4, cap: "t" });
      for (const s of [-1, 1]) {
        g.box(s * 0.36 - 0.1, 2.85, -0.1, s * 0.36 + 0.1, 3.35, 0.1, { col: HORN, taper: 0.7 });
        g.box(s * 0.56 - 0.08, 3.3, -0.08, s * 0.56 + 0.08, 3.9, 0.08, { col: HORN, taper: 0 });
      }
      g.quad([-0.2, 1.6, 0.36], [0.2, 1.6, 0.36], [0.2, 2.0, 0.34], [-0.2, 2.0, 0.34], T.sigil, [1, 0.8, 0.1], 1);
    }, o);
    const wings = [-1, 1].map((s) => mesh(md, (g) => {
      g.quad([0, 0, 0], [s * 1.5, -0.9, 0], [s * 2.9, 1.5, 0], [s * 0.6, 1.3, 0], T.wing, [0.8, 0.5, 0.5]);
      g.quad([s * 1.5, -0.9, 0], [s * 3.0, -0.3, 0], [s * 2.9, 1.5, 0], [s * 2.0, 0.4, 0], T.wing, [0.55, 0.35, 0.35]);
    }, o, s * 0.4, 1.9, -0.35));
    const arms = [-1, 1].map((s) => {
      const a = mesh(m, (g) => g.tube({ y0: -1.1, y1: 0, r0: [0.11, 0.11], r1: [0.14, 0.14], cell: MP.sleeve, cap: "t" }), o, s * 0.64, 2.15, 0.05);
      const f = glowCard("bossfire", 0.9, 1.2, T.flame, [1, 0.35, 0.1]); f.position.set(0, -0.9, 0.2); a.add(f);
      return a;
    });
    return (e, t, dt) => {
      const die = e.s === 8;
      o.position.set(die ? Math.sin(t * 70) * 0.15 : 0, Math.sin(t * 1.8) * 0.2, 0);
      turn(o, e, dt);
      const f = Math.sin(t * (e.s === 4 ? 14 : 4)) * 0.35;
      wings[0].rotation.y = 0.3 + f; wings[1].rotation.y = -0.3 - f;
      const up = e.s === 1 || e.s === 2 || e.s === 5 ? -2.6 : e.s === 6 || e.s === 7 ? -3.1 : e.s === 3 || e.s === 4 ? -1.5 : -0.3 + Math.sin(t * 2) * 0.15;
      arms[0].rotation.x += (up - arms[0].rotation.x) * Math.min(1, dt * 10); arms[1].rotation.x = arms[0].rotation.x;
      arms[0].rotation.z = -0.25; arms[1].rotation.z = 0.25;
      const glow = e.hurt > 0 ? 0.55 : die ? 0.4 + 0.4 * Math.sin(t * 40) : e.s === 6 ? 0.3 : e.s === 3 ? 0.2 : 0;
      m.uniforms.uAdd.value.setRGB(glow, glow * (die ? 1 : 0.5), glow * (die ? 1 : 0.4));
      md.uniforms.uAdd.value.copy(m.uniforms.uAdd.value);
    };
  }),

  // ---- projectiles: shared geometry, the shared glow material, nothing to free

  missile: () => {
    const o = new THREE.Group();
    o.add(glowCard("ray", 1.5, 1.5, T.glow, [0.75, 0.25, 1]), glowCard("rayCore", 0.6, 0.6, T.glow, [0.9, 1, 0.5]));
    return { obj: o, update: (e) => o.position.set(e.x, e.y + 0.25, e.z) };
  },
  bolt: () => {
    const o = new THREE.Group();
    o.add(glowCard("bolt", 1.0, 1.0, T.glow, [1, 0.16, 0.08]), glowCard("boltCore", 0.4, 0.4, T.glow, [1, 0.8, 0.5]));
    return { obj: o, update: (e, t) => { o.position.set(e.x, e.y + 0.2, e.z); o.scale.setScalar(0.85 + Math.sin(t * 40 + e.id) * 0.15); } };
  },
  shock: () => {
    const o = glowCard("shock", 1.1, 1.5, T.flame, [1, 0.25, 0.1]);
    return { obj: o, update: (e, t) => { o.position.set(e.x, e.y + 0.7 + Math.sin(t * 50) * 0.05, e.z); } };
  },
  pillar: () => {
    const o = glowCard("pillar", 1, 1, T.flame, [1, 0.3, 0.1]);
    return { obj: o, update: (e, t) => {
      const on = e.s === 1;
      o.scale.set(on ? 2.1 + Math.sin(t * 60) * 0.3 : 0.18, on ? 10 : 9, 1);
      o.position.set(e.x, e.y + (on ? 5 : 4.5), e.z);
      o.visible = on || ((t * 16) | 0) % 2 === 0;
    } };
  },
  flame: (e) => {
    const o = new THREE.Group();
    // A sheet of fire across the whole square: a column of cards over each block.
    const n = Math.round(e.w), off = (n - 1) / 2;
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < e.h; i++) { const c = glowCard("fl" + (i & 1), 1.6, 1.7, T.flame, i & 1 ? [1, 0.3, 0.08] : [1, 0.15, 0.1]); c.position.set(j - off, i + 0.8, k - off); o.add(c); }
    o.position.set(e.x, e.y, e.z);
    return { obj: o, update: (e, t) => { for (let i = 0; i < o.children.length; i++) { const c = o.children[i]; c.scale.set(0.85 + Math.sin(t * 19 + i * 2 + e.id) * 0.2, 1 + Math.sin(t * 13 + i) * 0.15, 1); } } };
  },

  // ---- things to find

  drink: (e) => {
    const o = new THREE.Group();
    const can = new THREE.Mesh(shared("can", (g) => g.tube({ n: 8, y0: 0, y1: 0.78, r0: [0.17, 0.17], cell: T.can, back: T.can, backCol: [0.92, 0.92, 0.95], cap: "tb", emi: 0.45 })), LIT);
    const halo = glowCard("canHalo", 1.5, 1.5, T.glow, [0.16, 0.2, 0.24]); halo.position.set(0, 0.3, 0);
    o.add(can, halo); const c = cage(o);
    return { obj: o, update: (e, t, dt, G) => {
      const locked = e.lock !== "" && !G.flags.has(e.lock);
      o.position.set(e.x, e.y + 0.25 + (locked ? 0 : Math.sin(t * 3 + e.id) * 0.1), e.z);
      can.rotation.y = t * 1.5; c.visible = locked; halo.visible = !locked;
    } };
  },
  // A spell book: open, turning slowly in the air, lit the colour of its spell.
  tome: (e, G) => {
    const o = new THREE.Group(), col = SPELLS[e.pid].col, m = makeMat({ double: true });
    const b = mesh(m, (g) => {
      for (const s of [-1, 1]) {
        g.quad([0, 0, 0], [s * 0.3, 0.1, 0], [s * 0.3, 0.1, 0.42], [0, 0, 0.42], T.cover, col, 0.5);
        g.quad([0, 0.02, 0.02], [s * 0.27, 0.12, 0.02], [s * 0.27, 0.12, 0.4], [0, 0.02, 0.4], T.paper, [1, 1, 1], 0.7);
      }
    }, o, 0, 0, -0.21);
    b.rotation.x = -0.5;
    const spin = new THREE.Group(); spin.add(b); o.add(spin);
    const halo = glowCard("tome" + e.pid, 1.7, 1.7, T.glow, col.map((v) => v * 0.45)); halo.position.set(0, 0.25, 0); o.add(halo);
    return { obj: o, update: (e, t) => {
      o.position.set(e.x, e.y + 0.75 + Math.sin(t * 2.4 + e.id) * 0.1, e.z);
      spin.rotation.y = t * 1.3 + e.id; halo.scale.setScalar(1 + Math.sin(t * 3 + e.id) * 0.12);
    }, dispose() { m.dispose(); } };
  },
  treasure: (e) => {
    const o = new THREE.Group();
    const b = new THREE.Mesh(shared("gold", (g) => g.box(-0.22, 0, -0.07, 0.22, 0.5, 0.07, { cell: T.gold, emi: 0.5 })), LIT);
    o.add(b); const c = cage(o);
    return { obj: o, update: (e, t, dt, G) => {
      const locked = e.lock !== "" && !G.flags.has(e.lock);
      o.position.set(e.x, e.y + 0.3 + (locked ? 0 : Math.sin(t * 3 + e.id) * 0.1), e.z);
      b.rotation.y = t * 2.5 + e.id; c.visible = locked;
    } };
  },
  item: (e) => {
    const o = new THREE.Group(), spin = new THREE.Group();
    const m = makeMat({ double: true });
    mesh(LIT, (g) => { g.box(-0.3, 0, -0.3, 0.3, 0.12, 0.3, { cell: T.wood }); g.box(-0.08, 0.12, -0.08, 0.08, 0.8, 0.08, { cell: T.wood }); g.box(-0.36, 0.8, -0.3, 0.36, 0.9, 0.3, { cell: T.wood }); }, o);
    mesh(m, (g) => {
      if (e.pid === "book") { g.box(-0.3, 0, -0.08, 0.3, 0.72, 0.08, { cell: T.cover, emi: 0.5 }); g.box(-0.26, 0.03, -0.06, 0.3, 0.69, 0.06, { cell: T.paper, emi: 0.5, skip: "fb" }); }
      else if (e.pid === "charm") { g.quad([-0.38, 0, 0], [0.38, 0, 0], [0.38, 0.76, 0], [-0.38, 0.76, 0], T.sigil, [1, 0.12, 0.12], 1); g.quad([-0.42, -0.04, -0.02], [0.42, -0.04, -0.02], [0.42, 0.8, -0.02], [-0.42, 0.8, -0.02], T.sigil, [0.85, 0.85, 0.95], 1); }
      else g.box(-0.34, 0, -0.1, 0.34, 0.85, 0.1, { cell: T.star, col: [0.7, 0.6, 1], taper: 0.55, emi: 0.35 });
    }, spin);
    spin.position.y = 1.15; o.add(spin);
    const halo = glowCard("itemHalo", 2.6, 2.6, T.glow, [0.55, 0.75, 0.16]); halo.position.set(0, 1.5, 0); o.add(halo);
    o.position.set(e.x, e.y, e.z);
    return { obj: o, update: (e, t, dt, G) => {
      o.visible = e.lock === "" || G.flags.has(e.lock);
      spin.rotation.y = t * 1.2; spin.position.y = 1.15 + Math.sin(t * 2.2) * 0.08;
      halo.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
    }, dispose() { m.dispose(); } };
  },
  note: (e) => {
    const o = new THREE.Mesh(shared("note", (g) => {
      g.box(-0.05, 0, -0.05, 0.05, 0.9, 0.05, { cell: T.wood });
      g.quad([-0.3, 0.75, 0.1], [0.3, 0.75, 0.1], [0.3, 1.45, -0.05], [-0.3, 1.45, -0.05], T.paper, [1, 1, 1], 0.7);
    }), LIT);
    o.position.set(e.x, e.y, e.z); o.rotation.y = e.dir;
    return { obj: o, update() {} };
  },
  puzzle: (e) => {
    const o = new THREE.Group(), m = makeMat({ unlit: true });
    mesh(LIT, (g) => { g.box(-0.5, 0, -0.45, 0.5, 0.2, 0.45, { cell: T.altar }); g.box(-0.35, 0.2, -0.3, 0.35, 1.0, 0.3, { cell: T.altar, taper: 0.8 }); }, o);
    const s = mesh(m, (g) => g.quad([-0.55, 0, 0], [0.55, 0, 0], [0.55, 1.1, 0], [-0.55, 1.1, 0], T.sigil, [1, 1, 1], 1), o, 0, 1.25, 0);
    const halo = glowCard("pzHalo", 2.2, 2.2, T.glow, [0.5, 0.5, 0.5]); halo.material = m; halo.position.set(0, 1.8, 0); o.add(halo);
    o.position.set(e.x, e.y, e.z); o.rotation.y = e.dir;
    return { obj: o, update: (e, t, dt, G) => {
      const done = G.flags.has(e.pid);
      m.uniforms.uTint.value.setRGB(done ? 0.55 : 1, done ? 1 : 0.1, done ? 0.2 : 0.06);
      s.rotation.y = done ? 0 : t * 1.6; s.position.y = 1.25 + Math.sin(t * 2) * 0.08;
    }, dispose() { m.dispose(); } };
  },
  // The hex across a doorway: a block of sigils filling the gap.
  door: (e) => {
    const m = makeMat({ unlit: true });
    const o = mesh(m, (g) => g.box(e.x - 0.02, e.y, e.z - 0.02, e.x + e.w + 0.02, e.y + e.h, e.z + e.d + 0.02, { cell: T.hex, emi: 1, skip: "td" }));
    return { obj: o, update: (e, t, dt, G) => {
      o.visible = !G.flags.has(e.flag);
      const p = 0.7 + Math.sin(t * 5) * 0.2; m.uniforms.uTint.value.setRGB(p, p * 0.13, p * 0.08);
    }, dispose() { m.dispose(); } };
  },
  // A hidden door looks like the bookcase it pretends to be, a shade off.
  secret: (e) => {
    const o = mesh(LIT, (g) => g.box(e.x, e.y, e.z, e.x + e.w, e.y + e.h, e.z + e.d, { cell: T.booksB, col: [0.62, 0.6, 0.55], skip: "td" }));
    return { obj: o, update: (e, t, dt, G) => { o.visible = !G.flags.has(e.flag); } };
  },
  sw: (e) => {
    const o = new THREE.Group(), m = makeMat({ unlit: true });
    mesh(LIT, (g) => g.box(-0.45, 0, -0.3, 0.45, 1, 0.3, { cell: T.altar }), o);
    // The sigil shows on the front and the back, so it can be found from either side.
    mesh(m, (g) => { g.quad([-0.4, 0.1, 0.32], [0.4, 0.1, 0.32], [0.4, 0.9, 0.32], [-0.4, 0.9, 0.32], T.sigil, [1, 1, 1], 1); g.quad([0.4, 0.1, -0.32], [-0.4, 0.1, -0.32], [-0.4, 0.9, -0.32], [0.4, 0.9, -0.32], T.sigil, [1, 1, 1], 1); }, o);
    o.position.set(e.x, e.y, e.z); o.rotation.y = e.dir;
    return { obj: o, update: (e, t, dt, G) => {
      const on = G.flags.has(e.flag), p = 0.75 + Math.sin(t * 6) * 0.25;
      m.uniforms.uTint.value.setRGB(on ? 0.5 : p, on ? 1 : p * 0.1, on ? 0.2 : p * 0.06);
    }, dispose() { m.dispose(); } };
  },
  exit: (e) => {
    const o = new THREE.Group();
    mesh(LIT, (g) => {
      g.box(-0.95, 0, 0, -0.75, 2.8, 0.3, { cell: T.wood }); g.box(0.75, 0, 0, 0.95, 2.8, 0.3, { cell: T.wood }); g.box(-0.95, 2.8, 0, 0.95, 3.0, 0.3, { cell: T.wood });
      g.quad([-0.75, 0, 0.05], [0.75, 0, 0.05], [0.75, 2.8, 0.05], [-0.75, 2.8, 0.05], T.white, [0.01, 0.01, 0.03], 1);
    }, o);
    const gl = glowCard("exitGlow", 1.5, 2.8, T.hex, [0.3, 0.6, 0.12]); gl.userData.bb = false; gl.position.set(0, 1.4, 0.12); o.add(gl);
    // Stood against its wall, facing out into the room.
    o.position.set(e.x - Math.sin(e.dir) * 1.42, e.y, e.z - Math.cos(e.dir) * 1.42); o.rotation.y = e.dir; o.scale.set(1.3, 1.25, 1);
    return { obj: o, update: (e, t) => { gl.scale.y = 0.94 + Math.sin(t * 3) * 0.05; } };
  },
  check: (e) => {
    const o = new THREE.Group();
    mesh(LIT, (g) => { g.box(-0.2, 0, -0.2, 0.2, 0.08, 0.2, { col: [0.5, 0.4, 0.15] }); g.box(-0.035, 0.08, -0.035, 0.035, 1.25, 0.035, { col: [0.5, 0.4, 0.15] }); }, o);
    const shade = mesh(makeMat(), (g) => g.box(-0.3, 1.2, -0.2, 0.3, 1.5, 0.2, { taper: 0.6, col: [0.2, 0.75, 0.35], emi: 1 }), o);
    const halo = glowCard("ckHalo", 2.4, 2.4, T.glow, [0.3, 0.6, 0.25]); halo.position.set(0, 1.3, 0); o.add(halo);
    o.position.set(e.x, e.y, e.z);
    return { obj: o, update: (e, t, dt, G) => {
      const on = G.cp === e.id; halo.visible = on;
      shade.material.uniforms.uTint.value.setScalar(on ? 1 : 0.3);
    }, dispose() { shade.material.dispose(); } };
  },
};
