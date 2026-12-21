// Real-time 3D PS1 cinematic intro movie rendered in the live Three.js engine.
// Four directed shots across the rainy roof and Main Library with letterbox
// bars, flash cuts, subtitles, dramatic audio cues, and a seamless orbit into
// live gameplay.

import { THREE, shared } from "./gfx.js";
import { G, loadLevel, newGame, groundBelow } from "./game.js";
import { VIEWS, freeView } from "./actors.js";
import { sfx, setMood } from "./audio.js";
import { tr } from "./i18n.js";

const SHOTS = [
  {
    len: 5.2, lvl: 4, mood: 1,
    sub: "Rainy City Public Library, after closing. It is raining, the way it has been since the first day.",
  },
  {
    len: 6.2, lvl: 0, mood: 0,
    sub: "The Followers of Baal came back tonight, and brought what they pray to. They took the three things Lisa was sworn to keep.",
  },
  {
    len: 5.4, lvl: 0, mood: 0,
    sub: "Lisa got one hex off before they reached the vault. Every way out is sealed. Nothing leaves, and that includes her.",
  },
  {
    len: 5.2, lvl: 0, mood: 0,
    sub: "Her white Monsters are locked up behind her puzzles. She has a library book and good shoes. That will have to do.",
  },
];

const TOTAL = SHOTS.reduce((a, s) => a + s.len, 0);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

let active = false, elapsed = 0, curShot = -1, fired = {}, onDone = null;
let cameo = null, cameoEnt = null;
const camPos = new THREE.Vector3(), lookPos = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

function clearCameo() {
  if (cameo) { G.scene.remove(cameo.obj); freeView(cameo); cameo = null; cameoEnt = null; }
}

function enterShot(idx) {
  curShot = idx;
  fired = {};
  clearCameo();
  const s = SHOTS[idx];
  if (G.li !== s.lvl || !G.built) loadLevel(s.lvl, -1, false);
  setMood(s.mood);
  const L = G.lisa;
  if (idx === 0) {
    // Roof establishing shot: tuck Lisa out of view behind the bulkhead, show Mephistopheles in the rain
    L.x = 3; L.y = 3; L.z = 12; L.vx = L.vz = 0; L.dir = Math.PI / 2;
    if (G.boss) { G.boss.x = 40; G.boss.y = 8.8; G.boss.z = 11; G.boss.s = 1; G.boss.dir = -Math.PI / 2; }
  } else if (idx === 1) {
    // Main Library raid: hide Lisa at the far vestibule, stage Mephistopheles hovering over the atrium
    L.x = 46.5; L.y = 6; L.z = 53; L.vx = L.vz = 0; L.dir = Math.PI;
    cameoEnt = { id: 9999, type: "boss", x: 45, y: 10.6, z: 22, w: 1.6, h: 3, dir: 0, s: 6, t: 1, hurt: 0, frz: 0, dead: false, dieT: 0 };
    cameo = VIEWS.boss(cameoEnt, G);
    G.scene.add(cameo.obj);
    sfx("warn");
  } else if (idx === 2) {
    // Lisa's hex at the atrium threshold
    L.x = 46.5; L.y = 6; L.z = 47.5; L.vx = L.vy = L.vz = 0; L.onGround = true; L.dir = Math.PI; L.castT = 0;
    G.lisaView.reset();
  } else if (idx === 3) {
    // Hero orbit around Lisa right at the start of Main Library
    L.x = 46.5; L.y = 6; L.z = 52.5; L.vx = L.vy = L.vz = 0; L.onGround = true; L.dir = Math.PI; L.castT = 0;
    G.lisaView.reset();
  }
}

export function startIntro(doneCb) {
  onDone = doneCb;
  active = true;
  elapsed = 0;
  curShot = -1;
  G.flags.clear(); G.has.book = G.has.charm = G.has.cloak = false; G.treasure = 0;
  enterShot(0);
}

export function finishIntro() {
  if (!active) return;
  active = false;
  clearCameo();
  const cb = onDone; onDone = null;
  newGame();
  if (cb) cb();
}

export function advanceIntro() {
  if (!active) return;
  let acc = 0;
  for (let i = 0; i < SHOTS.length; i++) {
    acc += SHOTS[i].len;
    if (elapsed < acc - 0.1) {
      if (i === SHOTS.length - 1) finishIntro();
      else { elapsed = acc; enterShot(i + 1); }
      return;
    }
  }
  finishIntro();
}

// Allows deterministic inspection of any timestamp in seconds (e.g. for screenshots).
export function seekIntro(sec) {
  if (!active) return;
  elapsed = Math.max(0, Math.min(TOTAL - 0.05, sec));
  let acc = 0, idx = 0;
  for (let i = 0; i < SHOTS.length; i++) {
    if (elapsed < acc + SHOTS[i].len) { idx = i; break; }
    acc += SHOTS[i].len;
  }
  if (idx !== curShot) enterShot(idx);
  stepIntro(0.016);
}

export function stepIntro(dt) {
  if (!active) return null;
  elapsed += dt;
  if (elapsed >= TOTAL) { finishIntro(); return null; }

  let acc = 0, idx = 0;
  for (let i = 0; i < SHOTS.length; i++) {
    if (elapsed < acc + SHOTS[i].len) { idx = i; break; }
    acc += SHOTS[i].len;
  }
  if (idx !== curShot) enterShot(idx);

  const s = SHOTS[idx], st = elapsed - acc, p = Math.min(1, st / s.len), sm = smooth(p);
  const t = (G.time += dt), L = G.lisa, cam = G.cam;
  shared.uTime.value = t;
  G.flash = Math.max(0, G.flash - dt * 2.1);
  G.shake = Math.max(0, G.shake - dt);
  shared.uFlash.value = G.flash * (0.6 + 0.4 * Math.sin(t * 50));

  let boltNow = false;
  if (idx === 0) {
    // Shot 0: Rainy City Rooftop & Radio Tower establishing sweep
    camPos.set(lerp(14, 30, sm), lerp(12.2, 8.6, sm), lerp(21.5, 16.5, sm));
    lookPos.set(lerp(42, 44, sm), lerp(9.5, 11.2, sm), lerp(-4, 6, sm));
    if (st > 1.3 && !fired.bolt) { fired.bolt = 1; G.flash = 1.0; sfx("thunder"); boltNow = true; }
    if (G.boss) { G.boss.y = 8.6 + Math.sin(t * 2) * 0.35; }
  } else if (idx === 1) {
    // Shot 1: Main Library intrusion — low sweep past reading tables toward Mephistopheles & cultists
    camPos.set(lerp(24, 52, sm), lerp(8.8, 9.6, sm), lerp(43, 33, sm));
    lookPos.set(lerp(45, 45, sm), lerp(9.2, 11.2, sm), lerp(24, 21, sm));
    if (cameoEnt) {
      cameoEnt.y = 10.4 + Math.sin(t * 2.2) * 0.3;
      cameoEnt.dir = Math.atan2(camPos.x - cameoEnt.x, camPos.z - cameoEnt.z);
    }
    if (st > 1.8 && !fired.raid) {
      fired.raid = 1;
      G.flash = 0.7; G.shake = 0.25; sfx("slam");
      G.fx.burst(45, 11.5, 22, 26, 9, 0.9, 0.22, 1, 0.2, 0.12);
      G.pages.burst(45, 11.0, 22, 14, 6.5);
    }
  } else if (idx === 2) {
    // Shot 2: Dramatic low push-in on Lisa casting the sealing hex
    camPos.set(lerp(43.2, 45.2, sm), lerp(7.4, 7.6, sm), lerp(43.2, 45.1, sm));
    lookPos.set(L.x, L.y + 1.35, L.z);
    if (st > 1.4 && st < 3.4) L.castT = 0.3; else L.castT = 0;
    if (st > 1.5 && !fired.hex) {
      fired.hex = 1;
      G.flash = 0.85; G.shake = 0.35; sfx("cloak"); sfx("unlock");
      G.spellFx.ring(L.x, L.y + 0.16, L.z, 14);
      G.fx.burst(L.x, L.y + 1.2, L.z, 24, 8, 0.7, 0.18, 0.75, 0.35, 1);
      G.pages.burst(L.x, L.y + 1.2, L.z, 10, 5);
    }
  } else {
    // Shot 3: Brief front hero close-up of Lisa, then smooth orbit behind her into live play
    const orb = smooth(Math.max(0, (p - 0.25) / 0.75));
    const a = lerp(Math.PI + 0.18, 0.0, orb); // Math.PI = directly in front of North-facing Lisa; 0 = behind
    const dist = lerp(2.05, 5.4, orb);
    const py = lerp(7.46, 7.5 + Math.sin(0.26) * 5.4, orb);
    camPos.set(L.x + Math.sin(a) * dist, py, L.z + Math.cos(a) * dist);
    lookPos.set(L.x, lerp(7.38, 7.45, orb), L.z + lerp(0, -1.2, orb));
  }

  const sh = G.shake * 0.28;
  cam.position.set(camPos.x + (Math.random() - 0.5) * sh, camPos.y + (Math.random() - 0.5) * sh, camPos.z + (Math.random() - 0.5) * sh);
  cam.lookAt(lookPos);
  cam.updateMatrixWorld();
  if (G.built && G.built.exterior) G.built.exterior.update(dt, t, G.flash, boltNow, cam);

  // Light selection around camera/focus
  const P = shared.uLPos.value, C = shared.uLCol.value, R = shared.uLRad.value;
  P[0].set(lookPos.x, lookPos.y + 2.4, lookPos.z + 1.4); C[0].set(0.85, 0.78, 0.92); R[0] = 11;
  let li = 1;
  for (const l of G.built.lights) {
    if (li >= P.length) break;
    const d = Math.hypot(l.x - lookPos.x, l.z - lookPos.z);
    if (d > 26) continue;
    P[li].set(l.x, l.y, l.z); C[li].set(l.r, l.g, l.b); R[li] = l.rad; li++;
  }
  for (; li < P.length; li++) { C[li].set(0, 0, 0); R[li] = 1; }

  // Update visible level actors + cameo
  for (let i = 1; i < G.ents.length; i++) {
    const e = G.ents[i];
    if (e.dead) continue;
    let v = G.views.get(e);
    if (!v) {
      const make = VIEWS[e.type];
      if (!make) continue;
      v = make(e, G); G.views.set(e, v); G.scene.add(v.obj);
      v.bb = []; v.obj.traverse((c) => { if (c.userData.bb) v.bb.push(c); });
    }
    v.obj.visible = true;
    v.update(e, t, dt, G);
    for (const c of v.bb) c.quaternion.copy(c.parent.getWorldQuaternion(tmpQ).invert()).multiply(cam.quaternion);
  }
  if (cameo && cameoEnt) {
    cameo.update(cameoEnt, t, dt, G);
  }

  // Ensure Lisa always remains grounded during intro shots so she holds standing/casting poses cleanly.
  L.onGround = true; L.vy = 0;
  const hideLisa = idx === 0 || idx === 1;
  G.lisaView.update(L, G.has, dt, t, idx === 0 ? 2.2 : 0.15, cam.quaternion, hideLisa, groundBelow(L.x, L.y, L.z));
  G.fx.update(dt, cam);
  G.pages.update(dt);
  G.spellFx.update(dt, cam);
  if (G.built.blink) G.built.blink.visible = (t % 2) < 1;

  // Compute smooth black fade between shots and letterbox bar retract at end of Shot 3
  const fadeIn = Math.max(0, 1 - st / 0.45);
  const fadeOut = idx < SHOTS.length - 1 ? Math.max(0, (st - (s.len - 0.35)) / 0.35) : 0;
  const bars = idx === SHOTS.length - 1 && st > s.len - 0.7 ? Math.max(0, (s.len - st) / 0.7) : 1;
  return { sub: tr(s.sub), fade: Math.max(fadeIn, fadeOut), bars };
}
