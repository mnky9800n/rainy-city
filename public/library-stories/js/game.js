// The game itself: Lisa, everything that wants her dead, smooth stair/ledge
// movement, combo + spell combat, smarter enemy AI, three-second time rewind,
// and persistent client-side world state.
//
// Every entity remains a flat object of plain values (numbers, strings,
// booleans) so a three-second rewind snapshot is a cheap shallow copy.

import { THREE, RW, RH, shared, Particles, PageParticles, SpellFX } from "./gfx.js";
import { LEVELS, TEXT, SPELLS, DECO, buildLevel, decoMats, isSolid, blockTop, ONEWAY, SPIKE } from "./world.js";
import { makeLisa } from "./lisa.js";
import { VIEWS, freeView } from "./actors.js";
import { sfx } from "./audio.js";
import { tr, fmt } from "./i18n.js";
import { writeSlot, readSlot, latestSave } from "./save.js";

export const DT = 1 / 60, MAXHP = 8, MAXMANA = 8;
const GRAV = 60, RUN = 7.8, JUMP = 17, JUMP2 = 15, MAXFALL = 28, DASH = 21.5, EPS = 1e-4, PI = Math.PI;
const SNAPS = 90; // one every other step = 3 seconds
export const CLOAK_CD = 6, REW_CD = 9;

// 3-hit hardcover book combo + air chop
const COMBO = [
  { dur: 0.25, h0: 0.05, h1: 0.20, dmg: 1, reach: 1.95, cone: 0.1, kb: 6.5, step: 3.4, stop: 2, sfx: "swing1" },
  { dur: 0.27, h0: 0.06, h1: 0.22, dmg: 1, reach: 2.05, cone: 0.0, kb: 7.5, step: 4.4, stop: 2, sfx: "swing2" },
  { dur: 0.36, h0: 0.09, h1: 0.28, dmg: 3, reach: 2.30, cone: -0.1, kb: 12.5, step: 5.5, stop: 4, heavy: 1, sfx: "swing3" },
  { dur: 0.28, h0: 0.05, h1: 0.22, dmg: 2, reach: 2.05, cone: -0.15, kb: 8.5, step: 2.4, stop: 3, sfx: "swingAir" },
];

export const G = {
  li: 0, from: -1, L: null, W: 0, H: 0, D: 0, grid: null, dyn: new Map(), ents: [], views: new Map(), lisa: null,
  tick: 0, time: 0, nid: 0, hitstop: 0, lockE: null,
  flags: new Set(), has: { book: false, charm: false, cloak: false }, treasure: 0,
  worldState: {}, stats: { playSec: 0, kills: 0, secrets: 0 },
  cp: 0, cpx: 0, cpy: 0, cpz: 0, cpDir: PI / 2, camShift: [0, 0, 0], snaps: [], rew: 0, shake: 0, flash: 0, bolt: 6, prompt: null, promptE: null, hint: "",
  boss: null, god: false, sky: false, built: null, scene: null, cam: null, fx: null, pages: null, spellFx: null, lisaView: null,
  cyaw: PI / 2, cpitch: 0.28, cdist: 5.2, camHold: 0, camFresh: true, camClose: false,
  groundBelow: null,
  ui: { dialog() {}, puzzle() {}, toast() {}, ending() {}, level() {} },
};

export const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };

// ---------------------------------------------------------------- setup & persistence

export function initGame() {
  G.scene = new THREE.Scene();
  G.cam = new THREE.PerspectiveCamera(62, RW / RH, 0.25, 150);
  G.fx = new Particles();
  G.scene.add(G.fx.mesh);
  G.pages = new PageParticles(48);
  G.scene.add(G.pages.mesh);
  G.spellFx = new SpellFX(G.scene);
  G.lisaView = makeLisa(G.scene);
  G.groundBelow = groundBelow;
}

function levelBucket(li) {
  if (!G.worldState[li]) G.worldState[li] = { dead: new Set(), taken: new Set() };
  return G.worldState[li];
}

// Commits currently dead/taken map-authored entities into G.worldState for the
// current floor (except on the roof boss arena, so retries restore arena supplies).
function commitLevelState(li = G.li) {
  if (li === LEVELS.length - 1 && !G.flags.has("won")) return;
  const b = levelBucket(li);
  for (const e of G.ents) {
    if (!e.dead || !e.sid) continue;
    if (e.enemy) b.dead.add(e.sid);
    else if (e.type === "drink" || e.type === "tome" || e.type === "treasure") b.taken.add(e.sid);
  }
}

export function canManualSave() {
  const L = G.lisa;
  return !!(L && !L.dead && !L.hang && !G.rew);
}

export function captureSaveState() {
  const L = G.lisa;
  const levels = {};
  for (const k of Object.keys(G.worldState)) {
    const b = G.worldState[k];
    if (b.dead.size || b.taken.size) levels[k] = { d: [...b.dead], t: [...b.taken] };
  }
  // Merge live dead/taken entities on the current floor without mutating G.worldState
  // so 3-second rewind stays intact if the player only inspects/exports a save.
  if (G.li !== LEVELS.length - 1 || G.flags.has("won")) {
    const dead = new Set((levels[G.li] && levels[G.li].d) || []);
    const taken = new Set((levels[G.li] && levels[G.li].t) || []);
    for (const e of G.ents) {
      if (!e.dead || !e.sid) continue;
      if (e.enemy) dead.add(e.sid);
      else if (e.type === "drink" || e.type === "tome" || e.type === "treasure") taken.add(e.sid);
    }
    if (dead.size || taken.size) levels[G.li] = { d: [...dead], t: [...taken] };
  }
  const px = L && L.onGround ? L.x : (L ? L.safeX : G.cpx);
  const py = L && L.onGround ? L.y : (L ? L.safeY : G.cpy);
  const pz = L && L.onGround ? L.z : (L ? L.safeZ : G.cpz);
  return {
    v: 2,
    savedAt: Date.now(),
    level: G.li,
    from: G.from,
    player: L && !L.dead ? { x: px, y: py, z: pz, dir: L.dir, hp: Math.max(1, L.hp), mana: L.mana, spell: L.spell, charges: L.charges } : null,
    cp: { x: G.cpx, y: G.cpy, z: G.cpz, dir: G.cpDir },
    has: { ...G.has },
    flags: [...G.flags],
    treasure: G.treasure,
    levels,
    stats: {
      playSec: Math.floor(G.stats.playSec),
      kills: G.stats.kills,
      secrets: [...G.flags].filter((f) => f.startsWith("sec_")).length,
    },
  };
}

export function save(slot = "auto") {
  return writeSlot(slot, captureSaveState());
}
export function loadSave(slot = null) {
  return slot ? readSlot(slot) : latestSave();
}
export function saveToSlot(slot) {
  if (!canManualSave()) return { ok: false, error: "Cannot save right now." };
  commitLevelState(G.li);
  G.snaps.length = 0;
  const res = writeSlot(slot, captureSaveState());
  if (res.ok) sfx("save");
  return res;
}

export function newGame() {
  G.flags.clear(); G.has.book = G.has.charm = G.has.cloak = false; G.treasure = 0;
  G.worldState = {}; G.stats = { playSec: 0, kills: 0, secrets: 0 }; G.lisa = null;
  loadLevel(0, -1, false);
  save("auto");
}

export function applySaveState(s) {
  if (!s) return false;
  G.flags = new Set(s.flags || []);
  G.has.book = !!(s.has && s.has.book);
  G.has.charm = !!(s.has && s.has.charm);
  G.has.cloak = !!(s.has && s.has.cloak);
  G.treasure = s.treasure || 0;
  G.worldState = {};
  if (s.levels) {
    for (const k of Object.keys(s.levels)) {
      G.worldState[k] = { dead: new Set(s.levels[k].d || []), taken: new Set(s.levels[k].t || []) };
    }
  }
  G.stats = {
    playSec: (s.stats && s.stats.playSec) || 0,
    kills: (s.stats && s.stats.kills) || 0,
    secrets: [...G.flags].filter((f) => f.startsWith("sec_")).length,
  };
  G.lisa = null;
  const li = Math.max(0, Math.min(LEVELS.length - 1, s.level || 0));
  loadLevel(li, s.from === undefined ? -1 : s.from, false);
  const L = G.lisa;
  if (s.cp && !hits(L, s.cp.x, s.cp.y, s.cp.z)) {
    G.cpx = s.cp.x; G.cpy = s.cp.y; G.cpz = s.cp.z; G.cpDir = s.cp.dir;
  }
  if (s.player) {
    const p = s.player;
    L.hp = Math.max(1, Math.min(MAXHP, p.hp));
    L.mana = Math.max(0, Math.min(MAXMANA, p.mana));
    L.spell = p.spell || "";
    L.charges = p.charges || 0;
    if (!hits(L, p.x, p.y, p.z)) {
      L.x = L.px = L.safeX = p.x; L.y = L.gy = L.safeY = p.y; L.z = L.pz = L.safeZ = p.z;
      L.dir = G.cyaw = p.dir; G.camFresh = true;
    }
  }
  return true;
}

export function continueGame(s) {
  return applySaveState(s);
}

// from: the place Lisa has just left, or -1.
export function loadLevel(i, from = -1, doSave = true) {
  if (G.built && G.lisa) commitLevelState(G.li);
  if (G.built) {
    G.scene.remove(G.built.group);
    G.built.group.traverse((c) => c.geometry && c.geometry.dispose());
  }
  G.li = i; G.from = from; G.L = LEVELS[i]();
  const m = G.L.map;
  G.W = m.w; G.H = m.h; G.D = m.d; G.grid = m.g; G.sky = !!m.sky;
  G.built = buildLevel(G.L);
  G.scene.add(G.built.group);
  const th = G.built.theme;
  shared.uAmb.value.setRGB(th.amb[0], th.amb[1], th.amb[2]);
  shared.uFogCol.value.setRGB(th.fog[0], th.fog[1], th.fog[2]);
  shared.uFog.value.set(th.fogD[0], th.fogD[1]);
  G.scene.background = shared.uFogCol.value;
  G.cam.far = Math.max(th.fogD[1] + 18, 175); G.cam.updateProjectionMatrix();
  const st = m.objs.find((o) => o.t === "exit" && o.to === from) || m.objs.find((o) => o.t === "start") || m.objs.find((o) => o.t === "exit");
  G.cp = 0; G.cpDir = st.face === undefined ? PI / 2 : st.face;
  const off = st.t === "exit" ? 1.1 : 0;
  G.cpx = st.x + 0.5 + Math.sin(G.cpDir) * off; G.cpy = st.y; G.cpz = st.z + Math.cos(G.cpDir) * off;
  resetEnts();
  if (doSave) save("auto");
  G.ui.level(G.L.name, i);
}

const DEF = {
  cultist: { w: 0.7, h: 1.7, hp: 3, dmg: 1, enemy: 1 }, acolyte: { w: 0.7, h: 1.8, hp: 3, dmg: 1, enemy: 1 },
  imp: { w: 0.6, h: 0.7, hp: 2, dmg: 1, enemy: 1 }, thing: { w: 1.2, h: 1.0, hp: 5, dmg: 1, enemy: 1, heavy: 1 },
  brute: { w: 1.5, h: 2.5, hp: 16, dmg: 2, enemy: 1, heavy: 1 }, boss: { w: 1.6, h: 3, hp: 75, dmg: 1, enemy: 1, heavy: 1 },
  drink: { w: 0.7, h: 0.9 }, tome: { w: 0.8, h: 1.1 }, treasure: { w: 0.7, h: 0.9 }, item: { w: 1, h: 2 }, note: { w: 1, h: 1.4 },
  puzzle: { w: 1.2, h: 1.6 }, check: { w: 0.9, h: 1.6 }, exit: { w: 1.6, h: 2.8 }, sw: { w: 0.9, h: 1 },
  door: {}, secret: {}, flame: { w: 1 }, hint: { w: 7, h: 5 },
  missile: { w: 0.7, h: 0.5 }, bolt: { w: 0.45, h: 0.45 }, shock: { w: 0.8, h: 0.8 }, pillar: { w: 1.4, h: 10 },
};

function spawn(o, sid = "") {
  const d = DEF[o.t], z = o.z === undefined ? G.D / 2 : o.z, id = ++G.nid;
  const dir = d.enemy ? (id % 4) * PI / 2 : o.face === undefined ? -PI / 2 : o.face;
  const e = {
    id, sid, type: o.t, x: o.x + 0.5, y: o.y, z, w: d.w || 1, h: d.h || 1, d: 0, vx: 0, vy: 0, vz: 0, dir,
    hp: d.hp || 0, dmg: d.dmg || 0, enemy: !!d.enemy, heavy: !!d.heavy, s: 0, t: 0, c: 0, n: 0, hurt: 0, frz: 0,
    steerDir: dir, steerT: 0,
    dead: false, dieT: 0, deadTick: 0, born: G.tick, onGround: false, hitX: 0, hitZ: 0, hitCeil: false,
    hx: o.x + 0.5, hy: o.y, hz: z, tx: o.x + 0.5, ty: o.y, tz: z, swing: -1,
    lock: o.lock || "", flag: o.flag || "", pid: o.id || "", text: o.text || "", need: o.need || "",
    to: o.to === undefined ? -1 : o.to, tid: "",
  };
  if (o.t === "door" || o.t === "secret") {
    e.x = o.x; e.w = o.w; e.h = o.h; e.z = o.z0; e.d = o.z1 - o.z0;
    for (let j = 0; j < o.h; j++) for (let k = o.z0; k < o.z1; k++) for (let i = 0; i < o.w; i++) G.dyn.set(vi(o.x + i, o.y + j, k), e);
  } else if (o.t === "flame") { e.h = o.h; e.w = o.w; }
  G.ents.push(e);
  return e;
}

function proj(type, x, y, z, vx, vy, vz, life) {
  const e = spawn({ t: type, x: x - 0.5, y, z });
  e.vx = vx; e.vy = vy; e.vz = vz; e.t = life;
  return e;
}

function clearViews() {
  for (const v of G.views.values()) { G.scene.remove(v.obj); freeView(v); }
  G.views.clear();
}

export function resetEnts() {
  clearViews();
  G.ents.length = 0; G.dyn.clear(); G.snaps.length = 0; G.rew = 0; G.hitstop = 0; G.boss = null; G.lockE = null;
  G.fx.clear(); G.pages.clear(); G.spellFx.clear();
  const old = G.lisa;
  const L = G.lisa = {
    spell: old ? old.spell : "", charges: old ? old.charges : 0,
    id: ++G.nid, sid: "", type: "lisa", x: G.cpx, y: G.cpy, z: G.cpz, px: G.cpx, pz: G.cpz,
    safeX: G.cpx, safeY: G.cpy, safeZ: G.cpz,
    w: 0.6, h: 1.7, vx: 0, vy: 0, vz: 0, dir: G.cpDir, hp: MAXHP, mana: MAXMANA, seq: "",
    onGround: false, hitX: 0, hitZ: 0, hitCeil: false, dead: false, deadT: 0, born: 0, deadTick: 0,
    inv: 0, dodge: 0, dodgeRef: 0, stun: 0, lockT: 0,
    atkT: 0, atkDur: 0.25, atkKind: 0, abuf: 0,
    castT: 0, castCd: 0, dashT: 0, dashCd: 0, cloakT: 0, cloakCd: 0, rewCd: 0,
    jbuf: 0, coy: 0, air: 1, cut: false, wall: 0, swing: 0, combo: 0, comboT: 0,
    hang: 0, hangT: 0, hangY: 0, hangX: 0, hangZ: 0, grabCd: 0, gy: G.cpy, flipT: 0,
  };
  G.ents.push(L);
  const bucket = levelBucket(G.li), seenSid = {};
  G.L.map.objs.forEach((o, i) => {
    if (DECO[o.t] || o.t === "start") return;
    const baseSid = `${o.t}:${Math.round(o.x)},${Math.round(o.y)},${Math.round(o.z)}`;
    seenSid[baseSid] = (seenSid[baseSid] || 0) + 1;
    const sid = seenSid[baseSid] > 1 ? `${baseSid}#${seenSid[baseSid]}` : baseSid;
    const tid = "t" + G.li + "_" + i;
    if (o.t === "treasure" && (G.flags.has(tid) || bucket.taken.has(sid))) return;
    if ((o.t === "drink" || o.t === "tome") && bucket.taken.has(sid)) return;
    if (o.t === "item" && G.has[o.id]) return;
    if (DEF[o.t] && DEF[o.t].enemy && (bucket.dead.has(sid) || (o.flag && G.flags.has(o.flag)))) return;
    const e = spawn(o, sid);
    e.tid = tid;
    if (o.t === "boss") { G.boss = e; e.t = 2.5; }
    if (o.t === "check" && Math.abs(e.x - G.cpx) < 0.2 && Math.abs(e.z - G.cpz) < 0.2) G.cp = e.id;
  });
  G.cyaw = G.cpDir; G.cpitch = 0.26; G.camHold = 0; G.camFresh = true;
  G.lisaView.reset();
}

// ---------------------------------------------------------------- blocks & physics

const vi = (x, y, z) => x + G.W * (z + G.D * y);
const inside = (x, y, z) => x >= 0 && x < G.W && y >= 0 && y < G.H && z >= 0 && z < G.D;
const block = (x, y, z) => (inside(x, y, z) ? G.grid[vi(x, y, z)] : 0);

function solidTopV(x, y, z) {
  if (x < 0 || x >= G.W || z < 0 || z >= G.D || y < 0) return y + 1;
  if (y >= G.H) return G.sky ? -1 : y + 1;
  const c = G.grid[vi(x, y, z)];
  if (isSolid(c)) return y + blockTop(c);
  const d = G.dyn.get(vi(x, y, z));
  if (d !== undefined && !G.flags.has(d.flag)) return y + 1;
  return -1;
}
function solidV(x, y, z) { return solidTopV(x, y, z) >= 0; }
function solidAt(x, y, z) {
  const tx = Math.floor(x), ty = Math.floor(y), tz = Math.floor(z);
  const top = solidTopV(tx, ty, tz);
  return top >= 0 && y < top;
}

// Sub-block aware body overlap test.
function hits(e, x, y, z) {
  const hw = e.w / 2, x0 = Math.floor(x - hw + EPS), x1 = Math.floor(x + hw - EPS), z0 = Math.floor(z - hw + EPS), z1 = Math.floor(z + hw - EPS);
  const y0 = Math.floor(y + EPS), y1 = Math.floor(y + e.h - EPS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
    const top = solidTopV(tx, ty, tz);
    if (top >= 0 && y + EPS < top && y + e.h - EPS > ty) return true;
  }
  return false;
}

// Finds the highest blocking surface top within stepCap above e.y.
function stepTarget(e, x, z, stepCap) {
  const hw = e.w / 2, x0 = Math.floor(x - hw + EPS), x1 = Math.floor(x + hw - EPS), z0 = Math.floor(z - hw + EPS), z1 = Math.floor(z + hw - EPS);
  const y0 = Math.floor(e.y + EPS), y1 = Math.floor(e.y + stepCap + EPS);
  let best = e.y;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
    const top = solidTopV(tx, ty, tz);
    if (top > best && top <= e.y + stepCap + EPS) best = top;
  }
  return best > e.y ? best : -1;
}

// Highest walkable surface top at or below (x, y, z), for shadows & stair stick.
export function groundBelow(x, y, z, maxDrop = 14) {
  const tx = Math.floor(x), tz = Math.floor(z);
  const yStart = Math.min(G.H - 1, Math.floor(y + 0.25));
  const yMin = Math.max(0, yStart - maxDrop);
  for (let ty = yStart; ty >= yMin; ty--) {
    const top = solidTopV(tx, ty, tz);
    if (top >= 0 && top <= y + 0.3) return top;
    if (block(tx, ty, tz) === ONEWAY && ty + 1 <= y + 0.3) return ty + 1;
  }
  return Math.max(0, y - maxDrop);
}

// Line-of-sight raymarch respecting eye-level sightline grates and low furniture.
function hasLOS(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, dist = Math.hypot(dx, dy, dz);
  if (dist < 0.5) return true;
  const steps = Math.ceil(dist / 0.45);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (solidAt(x0 + dx * f, y0 + dy * f, z0 + dz * f)) return false;
  }
  return true;
}

// Moves a body by velocity with smooth stair step-up and downhill stair sticking.
function moveBody(e) {
  const hw = e.w / 2, wasGround = e.onGround;
  const canStep = wasGround && !e.dead, stepCap = e === G.lisa ? 1.04 : 0.6;
  let stepped = false;
  e.hitX = 0; e.hitZ = 0;
  if (e.vx !== 0) {
    let nx = e.x + e.vx * DT;
    if (hits(e, nx, e.y, e.z)) {
      const up = canStep && !stepped ? stepTarget(e, nx, e.z, stepCap) : -1;
      if (up > 0 && !hits(e, nx, up, e.z) && !hits(e, e.x, up, e.z)) { e.y = up; stepped = true; }
      else { const dir = e.vx > 0 ? 1 : -1, tx = Math.floor(nx + dir * hw); nx = dir > 0 ? tx - hw - EPS : tx + 1 + hw + EPS; e.vx = 0; e.hitX = dir; }
    }
    e.x = nx;
  }
  if (e.vz !== 0) {
    let nz = e.z + e.vz * DT;
    if (hits(e, e.x, e.y, nz)) {
      const up = canStep && !stepped ? stepTarget(e, e.x, nz, stepCap) : -1;
      if (up > 0 && !hits(e, e.x, up, nz) && !hits(e, e.x, up, e.z)) { e.y = up; stepped = true; }
      else { const dir = e.vz > 0 ? 1 : -1, tz = Math.floor(nz + dir * hw); nz = dir > 0 ? tz - hw - EPS : tz + 1 + hw + EPS; e.vz = 0; e.hitZ = dir; }
    }
    e.z = nz;
  }
  let ny = e.y + e.vy * DT;
  e.onGround = false; e.hitCeil = false;
  const x0 = Math.floor(e.x - hw + EPS), x1 = Math.floor(e.x + hw - EPS), z0 = Math.floor(e.z - hw + EPS), z1 = Math.floor(e.z + hw - EPS);
  if (e.vy <= 0) {
    const ty0 = Math.floor(ny - EPS), ty1 = Math.floor(e.y + EPS);
    let landY = -1e9;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
      const top = solidTopV(tx, ty, tz);
      if (top >= 0 && e.y >= top - 0.08 && ny <= top + EPS && top > landY) landY = top;
      else if (block(tx, ty, tz) === ONEWAY && e.y >= ty + 1 - 0.04 && ny <= ty + 1 + EPS && ty + 1 > landY) landY = ty + 1;
    }
    if (landY > -1e8) { ny = landY; e.vy = 0; e.onGround = true; }
    else if (wasGround && !e.dead && e.vy >= -2) {
      // Downhill stair sticking: keep grounded when descending 3-riser steps.
      let snapY = -1e9;
      for (let ty = Math.floor(ny - 0.55); ty <= ty1; ty++) for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
        const top = solidTopV(tx, ty, tz);
        if (top >= 0 && top <= e.y + 0.05 && top >= ny - 0.55 && top > snapY) snapY = top;
        else if (block(tx, ty, tz) === ONEWAY && ty + 1 <= e.y + 0.05 && ty + 1 >= ny - 0.55 && ty + 1 > snapY) snapY = ty + 1;
      }
      if (snapY > -1e8) { ny = snapY; e.vy = 0; e.onGround = true; }
    }
  } else {
    const ty = Math.floor(ny + e.h);
    scan: for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
      if (solidV(tx, ty, tz)) { ny = ty - e.h - EPS; e.vy = 0; e.hitCeil = true; break scan; }
    }
  }
  e.y = ny;
}

const floorAhead = (e, dir = e.dir) => {
  const r = e.w / 2 + 0.45, px = e.x + Math.sin(dir) * r, pz = e.z + Math.cos(dir) * r;
  if (solidAt(px, e.y + 0.65, pz)) return false;
  const g = groundBelow(px, e.y + 0.5, pz, 2);
  return e.y - g < 1.3;
};
const overlap = (a, b) => { const r = (a.w + b.w) / 2; return Math.abs(a.x - b.x) < r && Math.abs(a.z - b.z) < r && a.y < b.y + b.h && b.y < a.y + a.h; };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (e, L, r = 1.6) => flat(e, L) < r && L.y < e.y + e.h + 0.5 && L.y + L.h > e.y;
const locked = (e) => e.lock !== "" && !G.flags.has(e.lock);
const approach = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const kill = (e) => { e.dead = true; e.dieT = 0; e.deadTick = G.tick; };
const aim = (e, L) => { e.dir = Math.atan2(L.x - e.x, L.z - e.z); };

// Obstacle-avoiding steering around bookcases, desks, and pillars.
function steer(e, tx, tz, speed) {
  const want = Math.atan2(tx - e.x, tz - e.z);
  e.steerT = Math.max(0, e.steerT - DT);
  let pick = want;
  if (e.steerT > 0 && floorAhead(e, e.steerDir)) {
    pick = e.steerDir;
  } else if (!floorAhead(e, want)) {
    const offsets = [0.65, -0.65, 1.3, -1.3, 2.0, -2.0];
    for (const o of offsets) {
      const a = wrap(want + o);
      if (floorAhead(e, a)) { pick = a; e.steerDir = a; e.steerT = 0.38; break; }
    }
  }
  e.dir = pick;
  e.vx = Math.sin(pick) * speed;
  e.vz = Math.cos(pick) * speed;
}

// ---------------------------------------------------------------- combat & Lisa

export function hurtLisa(dmg, fromX, fromZ) {
  const L = G.lisa;
  if (L.dead || L.inv > 0 || L.cloakT > 0 || G.god) return false;
  if (L.dodge > 0) {
    // Perfect dodge! Refund focus/mana and give a crisp hitstop flash.
    if (!L.dodgeRef) {
      L.dodgeRef = 1;
      if (G.has.book) L.mana = Math.min(MAXMANA, L.mana + 3);
      G.hitstop = Math.max(G.hitstop, 3);
      G.fx.burst(L.x, L.y + 1, L.z, 12, 7, 0.35, 0.14, 0.65, 1, 0.9);
      sfx("perfect");
    }
    return false;
  }
  L.hp -= dmg; L.inv = 1.1; L.stun = 0.25; L.dashT = 0; L.hang = 0;
  const dx = L.x - fromX, dz = L.z - fromZ, d = Math.hypot(dx, dz) || 1;
  L.vx = dx / d * 7; L.vz = dz / d * 7; L.vy = 8.5;
  G.shake = Math.max(G.shake, 0.35);
  G.hitstop = Math.max(G.hitstop, 3);
  G.fx.burst(L.x, L.y + 1, L.z, 10, 6, 0.4, 0.14, 0.8, 0.4, 1);
  sfx("hurt");
  if (L.hp <= 0) { L.hp = 0; L.dead = true; L.deadT = 0; sfx("die"); }
  return true;
}

function hitEnemy(e, dmg, kx, kz, opts = {}) {
  if (e.type === "boss" && e.s === 8) return;
  const frozen = e.frz > 0 && !opts.noShatter;
  if (frozen) { dmg = Math.ceil(dmg * 2); e.frz = 0; }
  e.hp -= dmg; e.hurt = 0.2;
  const heavy = !!(opts.heavy || frozen);
  G.fx.burst(e.x, e.y + e.h * 0.6, e.z, frozen ? 16 : 8, frozen ? 9 : 7, 0.35, 0.14, frozen ? 0.55 : 1, frozen ? 1 : 0.9, frozen ? 0.95 : 0.4);
  if (opts.pages) G.pages.burst(e.x, e.y + e.h * 0.65, e.z, heavy ? 7 : 4, heavy ? 5.5 : 4);
  sfx(frozen ? "shatter" : heavy ? "hitHeavy" : "hit");
  G.hitstop = Math.max(G.hitstop, frozen ? 5 : (opts.stop || 0));
  G.shake = Math.max(G.shake, heavy ? 0.22 : 0.09);
  const kb = opts.kb || 6.5;
  if (!e.heavy) { e.vx = kx * kb; e.vz = kz * kb; e.s = 9; e.t = heavy ? 0.42 : 0.32; }
  if (e.hp > 0) return;
  G.fx.burst(e.x, e.y + e.h * 0.5, e.z, 22, 9, 0.7, 0.2, 1, 0.14, 0.08, 12);
  G.shake = Math.max(G.shake, 0.28);
  if (opts.stop) G.hitstop = Math.max(G.hitstop, 4);
  if (e.type === "boss") {
    e.s = 8; e.t = 3.2; e.hp = 0; G.snaps.length = 0; sfx("bossdie");
    for (const o of G.ents) if (!o.dead && (FLIES[o.type] || o.type === "imp")) kill(o);
    return;
  }
  kill(e); G.stats.kills++; sfx("kill");
  if (G.has.book && G.lisa && !G.lisa.dead) G.lisa.mana = Math.min(MAXMANA, G.lisa.mana + 1.2);
  if (frozen) {
    // Ice shatter splash damages nearby enemies
    for (const o of G.ents) {
      if (o !== e && o.enemy && !o.dead && flat(o, e) < 3.2 && Math.abs(o.y - e.y) < 2.5) {
        const d = flat(o, e) || 1;
        hitEnemy(o, 1, (o.x - e.x) / d, (o.z - e.z) / d, { noShatter: true, stop: 2 });
      }
    }
  }
  if (e.flag) { G.flags.add(e.flag); G.snaps.length = 0; save("auto"); }
}

function swingHits(L) {
  const c = COMBO[L.atkKind] || COMBO[0];
  const fx = Math.sin(L.dir), fz = Math.cos(L.dir), ents = G.ents;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead || !(e.enemy || e.type === "bolt")) continue;
    const dx = e.x - L.x, dz = e.z - L.z, d = Math.hypot(dx, dz);
    if (d > c.reach + e.w / 2 || e.y > L.y + 2.3 || e.y + e.h < L.y - 0.3) continue;
    if (d > 0.85 && (dx * fx + dz * fz) / d < c.cone) continue;
    if (e.type === "bolt") {
      // Deflecting an enemy bolt gives a spark and refunds 1 mana
      kill(e); G.fx.burst(e.x, e.y, e.z, 8, 6, 0.3, 0.13, 1, 0.7, 0.25); sfx("hit");
      if (G.has.book) L.mana = Math.min(MAXMANA, L.mana + 1);
      continue;
    }
    if (e.swing === L.swing) continue;
    e.swing = L.swing;
    hitEnemy(e, c.dmg, d ? dx / d : fx, d ? dz / d : fz, { heavy: c.heavy, kb: c.kb, stop: c.stop, pages: 1 });
  }
}

function target(L, range, cone, sw, needLos = false) {
  const fx = Math.sin(L.dir), fz = Math.cos(L.dir), ents = G.ents;
  let best = null, bd = range;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead || !(e.enemy || (sw && e.type === "sw" && !G.flags.has(e.flag)))) continue;
    if (e.type === "boss" && e.s === 8) continue;
    const dx = e.x - L.x, dz = e.z - L.z, d = Math.hypot(dx, dz);
    if (d >= bd || Math.abs(e.y - L.y) > 9 || (d > 0.5 && (dx * fx + dz * fz) / d < cone)) continue;
    if (needLos && !hasLOS(L.x, L.y + 1.2, L.z, e.x, e.y + e.h * 0.5, e.z)) continue;
    best = e; bd = d;
  }
  return best;
}

function startAttack(L) {
  const e = target(L, 3.2, -0.35, false, true) || target(L, 2.8, -0.35, false, false);
  if (e) aim(L, e);
  const air = !L.onGround;
  const kind = air ? 3 : (L.comboT > 0 ? (L.combo + 1) % 3 : 0);
  const c = COMBO[kind];
  L.atkKind = kind; L.atkDur = c.dur; L.atkT = c.dur;
  L.swing++; L.abuf = 0;
  if (!air) { L.combo = kind; L.comboT = kind === 2 ? 0.25 : 0.65; }
  // Forward combat lunge on swings
  L.vx += Math.sin(L.dir) * c.step; L.vz += Math.cos(L.dir) * c.step;
  if (kind === 2) G.pages.burst(L.x + Math.sin(L.dir) * 0.8, L.y + 1.1, L.z + Math.cos(L.dir) * 0.8, 3, 3);
  sfx(c.sfx);
}

function tickLisa(L, I) {
  const dt = DT;
  if (L.inv > 0) L.inv -= dt; if (L.dodge > 0) L.dodge -= dt; if (L.stun > 0) L.stun -= dt; if (L.lockT > 0) L.lockT -= dt;
  if (L.atkT > 0) L.atkT -= dt; if (L.castT > 0) L.castT -= dt; if (L.castCd > 0) L.castCd -= dt; if (L.dashCd > 0) L.dashCd -= dt;
  if (L.cloakT > 0) L.cloakT -= dt; if (L.cloakCd > 0) L.cloakCd -= dt; if (L.rewCd > 0) L.rewCd -= dt;
  if (L.jbuf > 0) L.jbuf -= dt; if (L.abuf > 0) L.abuf -= dt; if (L.coy > 0) L.coy -= dt;
  if (L.comboT > 0) L.comboT -= dt; if (L.grabCd > 0) L.grabCd -= dt; if (L.flipT > 0) L.flipT = Math.max(0, L.flipT - dt);
  if (L.dead) { L.deadT += dt; L.flipT = 0; L.vx *= 0.9; L.vz *= 0.9; L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt); moveBody(L); return; }
  L.px = L.x; L.pz = L.z;
  if (L.hang) { hang(L, I); return; }

  const cf = Math.sin(G.cyaw), cz = Math.cos(G.cyaw);
  let wx = cf * I.mz - cz * I.mx, wz = cz * I.mz + cf * I.mx;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const moving = wl > 0.1, free = L.stun <= 0 && L.lockT <= 0;

  if (L.dashT > 0) { L.dashT -= dt; L.vx = Math.sin(L.dir) * DASH; L.vz = Math.cos(L.dir) * DASH; L.vy = 0; }
  else {
    if (free) {
      const acc = (L.onGround ? 95 : 62) * dt;
      const spd = L.atkT > 0 ? RUN * 0.45 : RUN;
      L.vx = approach(L.vx, wx * spd, acc); L.vz = approach(L.vz, wz * spd, acc);
      if (moving && L.atkT <= 0) L.dir = Math.atan2(wx, wz);
    }
    L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt);
  }

  if (I.jumpP) L.jbuf = 0.13;
  if (I.atkP) L.abuf = 0.14;
  if (L.onGround) {
    L.coy = 0.1; L.air = 1; L.gy = L.y; L.flipT = 0;
    if (block(Math.floor(L.x), Math.floor(L.y + 0.25), Math.floor(L.z)) !== SPIKE) {
      L.safeX = L.x; L.safeY = L.y; L.safeZ = L.z;
    }
  }
  if (L.jbuf > 0 && L.stun <= 0) {
    if (L.coy > 0) { L.vy = JUMP; L.coy = 0; L.jbuf = 0; L.cut = false; L.dashT = 0; sfx("jump"); }
    else if (L.air > 0) {
      L.air = 0; L.vy = JUMP2; L.jbuf = 0; L.cut = false; L.dashT = 0; L.flipT = 0.52;
      G.fx.burst(L.x, L.y + 0.3, L.z, 9, 4, 0.38, 0.13, 0.8, 0.55, 1); sfx("jump2");
    }
  }
  if (!I.jump && L.vy > 5 && !L.cut) { L.vy *= 0.5; L.cut = true; }

  if (I.dashP && L.dashCd <= 0 && L.stun <= 0) {
    L.dashT = 0.17; L.dashCd = 0.52; L.dodge = 0.22; L.dodgeRef = 0; L.atkT = 0;
    if (moving) L.dir = Math.atan2(wx, wz);
    sfx("dash");
  }
  if (L.abuf > 0 && L.atkT <= 0 && L.stun <= 0) startAttack(L);
  if (L.atkT > 0) {
    const c = COMBO[L.atkKind] || COMBO[0], el = L.atkDur - L.atkT;
    if (el >= c.h0 && el <= c.h1) swingHits(L);
  }
  if (I.castP && L.charges > 0 && L.castCd <= 0 && L.stun <= 0) castTome(L);
  else if (I.castP && G.has.book && L.castCd <= 0 && L.stun <= 0) {
    if (L.mana >= 2) {
      L.mana -= 2; L.castCd = 0.32; L.castT = 0.22;
      const e = target(L, 18, 0.65, true, true) || target(L, 16, 0.78, true, false);
      let vx = Math.sin(L.dir), vy = 0, vz = Math.cos(L.dir);
      if (e) {
        aim(L, e);
        vx = e.x - L.x; vy = e.y + e.h / 2 - (L.y + 1.1); vz = e.z - L.z;
        const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d;
      }
      proj("missile", L.x + vx * 0.6, L.y + 0.85, L.z + vz * 0.6, vx * 28, vy * 28, vz * 28, 0.65);
      sfx("missile");
    } else { L.castCd = 0.3; sfx("fizz"); }
  }
  if (I.cloakP && G.has.cloak && L.cloakCd <= 0) { L.cloakT = 1.9; L.cloakCd = CLOAK_CD; sfx("cloak"); }
  if (G.has.book && L.mana < MAXMANA) L.mana = Math.min(MAXMANA, L.mana + 1.15 * dt);

  const fall = L.vy;
  moveBody(L);
  if (!L.onGround && L.vy < 3 && (L.hitX || L.hitZ) && L.grabCd <= 0 && L.stun <= 0 && L.dashT <= 0) grab(L);
  if (L.onGround && fall < -14) { G.fx.burst(L.x, L.y, L.z, 5, 3, 0.3, 0.1, 0.5, 0.5, 0.6); sfx("land"); }
  if (block(Math.floor(L.x), Math.floor(L.y + 0.25), Math.floor(L.z)) === SPIKE && hurtLisa(1, L.x - Math.sin(L.dir), L.z - Math.cos(L.dir))) L.vy = 13;
  warp(L);
}

const REACH = 1.9, CLIMB = 0.5;
function grab(L) {
  const dx = L.hitX, dz = dx ? 0 : L.hitZ, bx = Math.floor(L.x + dx * (L.w / 2 + 0.3)), bz = Math.floor(L.z + dz * (L.w / 2 + 0.3));
  for (let ty = Math.floor(L.y + 1.1); ty <= Math.floor(L.y + 2.15); ty++) {
    if (!solidV(bx, ty, bz) || solidV(bx, ty + 1, bz)) continue;
    const top = ty + 1;
    if (top - L.gy > 4.4 || hits(L, L.x + dx * 0.8, top, L.z + dz * 0.8) || hits(L, L.x, top - REACH, L.z)) return;
    L.hang = 1; L.hangT = 0; L.hangY = top; L.hangX = L.x; L.hangZ = L.z; L.y = top - REACH; L.flipT = 0;
    L.vx = L.vy = L.vz = 0; L.dir = Math.atan2(dx, dz); L.air = 1; L.atkT = 0; L.onGround = false; sfx("land");
    return;
  }
}
function hang(L, I) {
  const fx = Math.round(Math.sin(L.dir)), fz = Math.round(Math.cos(L.dir));
  L.vx = L.vy = L.vz = 0; L.hangT += DT;
  if (L.hang === 1) {
    if (!solidAt(L.hangX + fx * 0.8, L.hangY - 0.5, L.hangZ + fz * 0.8)) { L.hang = 0; return; }
    const cf = Math.sin(G.cyaw), cz = Math.cos(G.cyaw), push = (cf * I.mz - cz * I.mx) * fx + (cz * I.mz + cf * I.mx) * fz;
    if (I.jumpP || (push > 0.5 && L.hangT > 0.25)) { L.hang = 2; L.hangT = 0; sfx("jump"); }
    else if (I.dashP || (push < -0.5 && L.hangT > 0.15)) { L.hang = 0; L.grabCd = 0.45; }
    return;
  }
  const k = Math.min(1, L.hangT / CLIMB), up = Math.min(1, k / 0.65), on = Math.max(0, (k - 0.65) / 0.35);
  L.y = L.hangY - REACH * (1 - up); L.x = L.hangX + fx * 0.8 * on; L.z = L.hangZ + fz * 0.8 * on;
  if (k >= 1) { L.hang = 0; L.onGround = true; L.gy = L.y; L.coy = 0.1; }
}

function trip(o) {
  if (G.flags.has(o.flag)) return;
  G.flags.add(o.flag); G.snaps.length = 0; save("auto"); sfx("unlock"); G.ui.toast("A seal breaks somewhere close.");
}

function streak(x0, y0, z0, x1, y1, z1, jit, size, r, g, b) {
  const n = Math.min(26, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.7));
  for (let i = 1; i <= n; i++) {
    const k = i / n, j = () => (Math.random() - 0.5) * jit;
    G.fx.spawn(x0 + (x1 - x0) * k + j(), y0 + (y1 - y0) * k + j(), z0 + (z1 - z0) * k + j(), 0, 0, 0, 0.3 + k * 0.15, size, r, g, b);
  }
}

function castTome(L) {
  const sp = SPELLS[L.spell], ents = G.ents, hy = L.y + 1.1;
  let done = false;
  if (L.spell === "ray") {
    const e = target(L, 24, 0.75, true, true) || target(L, 22, 0.8, true, false);
    let vx = Math.sin(L.dir), vy = 0, vz = Math.cos(L.dir);
    if (e) { aim(L, e); vx = e.x - L.x; vy = e.y + e.h / 2 - hy; vz = e.z - L.z; const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d; }
    let len = 0.5;
    while (len < 24 && !solidAt(L.x + vx * len, hy + vy * len, L.z + vz * len)) len += 0.5;
    const ex = L.x + vx * len, ey = hy + vy * len, ez = L.z + vz * len;
    for (let i = 1; i < ents.length; i++) {
      const o = ents[i];
      if (o.dead || !(o.enemy || o.type === "sw")) continue;
      const dx = o.x - L.x, dy = o.y + o.h / 2 - hy, dz = o.z - L.z, along = dx * vx + dy * vy + dz * vz;
      if (along < 0 || along > len + 0.5) continue;
      const r = 0.65 + o.w / 2, px = dx - vx * along, py = dy - vy * along, pz = dz - vz * along;
      if (px * px + pz * pz > r * r || Math.abs(py) > o.h / 2 + 0.65) continue;
      if (o.enemy) hitEnemy(o, 6, vx, vz, { heavy: 1, kb: 9 }); else trip(o);
    }
    G.spellFx.beam(L.x + vx * 0.4, hy, L.z + vz * 0.4, ex, ey, ez);
    streak(L.x, hy, L.z, ex, ey, ez, 0.15, 0.25, 0.85, 0.35, 1);
    G.fx.burst(ex, ey, ez, 12, 6, 0.35, 0.16, 0.9, 0.4, 1);
    G.shake = Math.max(G.shake, 0.24); sfx("ray"); done = true;
  } else if (L.spell === "storm") {
    // True enemy-to-enemy chain lightning
    const pool = [];
    for (let i = 1; i < ents.length; i++) {
      const o = ents[i];
      if (o.enemy && !o.dead && Math.abs(o.y - L.y) < 9 && flat(o, L) < 15 && !(o.type === "boss" && o.s === 8)) pool.push(o);
    }
    const chain = [];
    let cx = L.x, cy = hy, cz = L.z, maxR = 14;
    const pts = [[cx, cy, cz]];
    while (chain.length < 4 && pool.length) {
      let bi = -1, bd = maxR;
      for (let i = 0; i < pool.length; i++) {
        const o = pool[i], d = Math.hypot(o.x - cx, o.z - cz);
        if (d < bd) { bd = d; bi = i; }
      }
      if (bi < 0) break;
      const o = pool.splice(bi, 1)[0];
      chain.push(o);
      pts.push([o.x, o.y + o.h * 0.55, o.z]);
      cx = o.x; cy = o.y + o.h * 0.55; cz = o.z; maxR = 13.5;
    }
    if (chain.length) {
      G.spellFx.bolts(pts);
      for (const o of chain) {
        const d = flat(o, L) || 1;
        hitEnemy(o, 4, (o.x - L.x) / d, (o.z - L.z) / d, { kb: 7 });
      }
      G.flash = Math.max(G.flash, 0.45); sfx("storm"); done = true;
    }
  } else {
    // Hoarfrost: expanding ring freezes everything nearby; hitting them shatters for 2x!
    const list = [];
    for (let i = 1; i < ents.length; i++) {
      const o = ents[i];
      if (o.enemy && !o.dead && Math.abs(o.y - L.y) < 9 && flat(o, L) < 11.5 && !(o.type === "boss" && o.s === 8)) list.push(o);
    }
    if (list.length) {
      G.spellFx.ring(L.x, L.y + 0.16, L.z, 11.5);
      for (const o of list) { o.frz = o.heavy ? 3.2 : 6; o.vx = o.vz = 0; G.fx.burst(o.x, o.y + o.h / 2, o.z, 10, 3.5, 0.6, 0.15, 0.55, 1, 0.92); }
      G.fx.burst(L.x, L.y + 0.4, L.z, 24, 11, 0.5, 0.16, 0.55, 1, 0.92); sfx("frost"); done = true;
    }
  }
  if (!done) { L.castCd = 0.3; sfx("fizz"); return; }
  L.castCd = 0.45; L.castT = 0.28;
  if (--L.charges <= 0) { L.spell = ""; G.ui.toast(fmt("{0}: the last page goes blank.", tr(sp.name))); }
}

function warp(L) {
  const m = G.L.map;
  if (!m.seq || G.flags.has(m.seq.flag)) return;
  for (const w of m.warps) {
    if (L.x < w.x0 || L.x >= w.x1 || L.z < w.z0 || L.z >= w.z1) continue;
    const was = w.ax === "x" ? L.px : L.pz, now = w.ax === "x" ? L.x : L.z;
    if (w.s < 0 ? !(was >= w.p && now < w.p) : !(was < w.p && now >= w.p)) continue;
    L.x += w.d[0]; L.y += w.d[1]; L.z += w.d[2]; L.px = L.x; L.pz = L.z;
    for (let k = 0; k < 3; k++) G.camShift[k] += w.d[k];
    const want = m.seq.order, next = L.seq + w.name;
    if (next === want) {
      L.seq = ""; G.flags.add(m.seq.flag); G.snaps.length = 0; save("auto"); sfx("unlock");
      G.ui.toast("The stacks let go. A seal breaks in the middle room.");
    } else if (want.startsWith(next)) { L.seq = next; sfx("check"); G.ui.toast(fmt("The shelves shift. {0} of {1}.", next.length, want.length)); }
    else { if (L.seq) { sfx("fizz"); G.ui.toast("The shelves slide back to where they were."); } L.seq = want[0] === w.name ? w.name : ""; }
    return;
  }
}

// ---------------------------------------------------------------- enemies & objects

const FLIES = { missile: 1, bolt: 1, shock: 1, pillar: 1 };
const sees = (L) => !L.dead && L.cloakT <= 0;
const PATS = [["fan", "pil", "dive", "fan", "sum"], ["fan", "pil", "dive", "sum", "pil", "fan"], ["hell", "fan", "dive", "pil", "sum", "fan"]];

function bossRest(e, ph) {
  e.s = 0; e.t = [1.5, 1.15, 0.85][ph - 1];
  e.tx = 10 + Math.random() * (G.W - 20); e.ty = 7.6 + Math.random() * 2; e.tz = 5 + Math.random() * (G.D - 10);
}

const U = {
  cultist(e, L) {
    const d = flat(e, L), los = sees(L) && d < 12 && Math.abs(L.y - e.y) < 3.5 && hasLOS(e.x, e.y + 1.2, e.z, L.x, L.y + 1.0, L.z);
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      if (los && d > 2.8) {
        steer(e, L.x, L.z, 3.6);
      } else {
        if (e.hitX || e.hitZ || (e.onGround && !floorAhead(e))) e.dir = wrap(e.dir + PI * 0.75);
        e.vx = Math.sin(e.dir) * 1.9; e.vz = Math.cos(e.dir) * 1.9;
      }
      if (los && d < 5.5 && Math.abs(L.y - e.y) < 2 && e.t <= 0) { aim(e, L); e.s = 1; e.t = 0.42; e.vx = e.vz = 0; sfx("warn"); }
    } else if (e.s === 1) { aim(e, L); e.vx = e.vz = 0; if (e.t <= 0) { e.s = 2; e.t = 0.34; } }
    else if (e.s === 2) {
      const v = e.onGround && !floorAhead(e) ? 0 : 10.5;
      e.vx = Math.sin(e.dir) * v; e.vz = Math.cos(e.dir) * v;
      if (e.t <= 0) { e.s = 3; e.t = 0.65; }
    } else { e.vx *= 0.82; e.vz *= 0.82; if (e.t <= 0) { e.s = 0; e.t = 0.3; } }
    moveBody(e);
  },

  acolyte(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 1.3), dz = L.z - e.z, hd = Math.hypot(dx, dz);
    const see = sees(L) && hd < 15 && Math.abs(dy) < 8 && hasLOS(e.x, e.y + 1.3, e.z, L.x, L.y + 1.0, L.z);
    if (e.s === 9) { e.vx *= 0.88; e.vz *= 0.88; if (e.t <= 0) { e.s = 0; e.t = 0.7; } }
    else if (e.s === 0) {
      if (see) aim(e, L);
      const back = see && hd < 3.6 ? -2.4 : 0;
      e.vx = Math.sin(e.dir) * back; e.vz = Math.cos(e.dir) * back;
      if (see && e.t <= 0) { e.s = 1; e.t = 0.58; sfx("warn"); }
    } else {
      aim(e, L); e.vx = e.vz = 0;
      if (e.t <= 0) {
        const d = Math.hypot(dx, dy, dz) || 1;
        proj("bolt", e.x + Math.sin(e.dir) * 0.4, e.y + 1.3, e.z + Math.cos(e.dir) * 0.4, dx / d * 8.6, dy / d * 8.6, dz / d * 8.6, 3.2);
        e.s = 0; e.t = 2.0; sfx("bolt");
      }
    }
    e.vy = 0; moveBody(e);
  },

  imp(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 0.3), dz = L.z - e.z, d = Math.hypot(dx, dy, dz) || 1;
    const drift = () => {
      const nx = e.x + e.vx * DT, ny = e.y + e.vy * DT, nz = e.z + e.vz * DT;
      if (solidAt(nx, ny + 0.3, nz)) { e.vx *= -0.4; e.vz *= -0.4; e.s = 3; e.t = 1.0; return; }
      e.x = nx; e.y = ny; e.z = nz;
    };
    const home = (k, ox, oy, oz) => { e.x += (e.hx + ox - e.x) * k * DT; e.y += (e.hy + oy - e.y) * k * DT; e.z += (e.hz + oz - e.z) * k * DT; };
    if (e.s === 9) { e.vy = 0; drift(); e.vx *= 0.9; e.vz *= 0.9; if (e.t <= 0) { e.s = 3; e.t = 1.1; } }
    else if (e.s === 0) {
      const ph = G.tick * DT;
      home(3, Math.sin(ph * 1.3 + e.id) * 1.2, Math.cos(ph * 2.1 + e.id) * 0.5, Math.cos(ph * 1.1 + e.id) * 1.2);
      aim(e, L);
      if (d < 9.5 && e.t <= 0 && sees(L) && hasLOS(e.x, e.y + 0.3, e.z, L.x, L.y + 1.0, L.z)) { e.s = 1; e.t = 0.44; sfx("warn"); }
    } else if (e.s === 1) { aim(e, L); if (e.t <= 0) { e.s = 2; e.t = 0.72; e.vx = dx / d * 12; e.vy = dy / d * 12; e.vz = dz / d * 12; } }
    else if (e.s === 2) { drift(); if (e.t <= 0) { e.s = 3; e.t = 1.3; } }
    else { home(2.5, 0, 0, 0); if (e.t <= 0) { e.s = 0; e.t = 0.6; } }
  },

  thing(e, L) {
    const d = flat(e, L), level = Math.abs(L.y - e.y) < 2.2;
    const los = d < 9.5 && sees(L) && hasLOS(e.x, e.y + 0.7, e.z, L.x, L.y + 0.9, L.z);
    if (e.s === 0) {
      if (los) e.dir += wrap(Math.atan2(L.x - e.x, L.z - e.z) - e.dir) * Math.min(1, 4.5 * DT);
      if (d < 3.6 && level && e.t <= 0 && los) { e.s = 1; e.t = 0.48; aim(e, L); sfx("warn"); }
    } else if (e.s === 1) { if (e.t <= 0) { e.s = 2; e.t = 0.22; sfx("lash"); } }
    else {
      const fx = Math.sin(e.dir), fz = Math.cos(e.dir), dx = L.x - e.x, dz = L.z - e.z, along = dx * fx + dz * fz;
      if (along > 0 && along < 3.9 && Math.abs(dx * fz - dz * fx) < 0.9 && L.y < e.y + 1.4 && L.y + L.h > e.y + 0.2) hurtLisa(1, e.x, e.z);
      if (e.t <= 0) { e.s = 0; e.t = 1.25; }
    }
  },

  brute(e, L) {
    const dx = L.x - e.x, dz = L.z - e.z, d = Math.hypot(dx, dz), act = d < 18 && sees(L);
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      if (act && d > 1.4) steer(e, L.x, L.z, 2.7);
      else { aim(e, L); e.vx = e.vz = 0; }
      if (act && e.t <= 0 && hasLOS(e.x, e.y + 1.5, e.z, L.x, L.y + 1.0, L.z)) {
        e.vx = e.vz = 0;
        if (d > 4.5) { e.s = 1; e.t = 0.5; } else { e.s = 4; e.t = 0.45; }
        sfx("warn");
      }
    } else if (e.s === 1) {
      aim(e, L); e.vx = e.vz = 0;
      if (e.t <= 0) {
        const v = Math.min(13, d / 0.57);
        e.s = 2; e.t = 0.1; e.vy = 17; e.vx = d ? dx / d * v : 0; e.vz = d ? dz / d * v : 0;
      }
    } else if (e.s === 2) {
      if (e.onGround && e.t <= 0) {
        e.vx = e.vz = 0; e.s = 3; e.t = 0.8; G.shake = 0.5; sfx("slam");
        for (let k = 0; k < 8; k++) { const a = k * PI / 4; proj("shock", e.x + Math.sin(a), e.y, e.z + Math.cos(a), Math.sin(a) * 9, 0, Math.cos(a) * 9, 1.3); }
      }
    } else if (e.s === 3) { e.vx = e.vz = 0; if (e.t <= 0) { e.s = 0; e.t = 1.5; } }
    else if (e.s === 4) { aim(e, L); if (e.t <= 0) { e.s = 5; e.t = 0.18; sfx("lash"); } }
    else {
      if (d < 3.1 && dx * Math.sin(e.dir) + dz * Math.cos(e.dir) > 0 && L.y < e.y + 2.6 && L.y + L.h > e.y) hurtLisa(2, e.x, e.z);
      if (e.t <= 0) { e.s = 3; e.t = 0.6; }
    }
    moveBody(e);
  },

  boss(e, L) {
    const ph = e.hp > 50 ? 1 : e.hp > 25 ? 2 : 3;
    if (e.s !== 4) { const k = Math.min(1, 2.4 * DT); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.z += (e.tz - e.z) * k; }
    if (e.s !== 4) aim(e, L);
    switch (e.s) {
      case 0: {
        if (e.t > 0) break;
        const pat = PATS[ph - 1], a = pat[e.c % pat.length]; e.c++;
        if (a === "fan") { e.s = 1; e.t = 0.55; e.n = ph >= 2 ? 3 : 2; }
        else if (a === "pil") { e.s = 2; e.t = 0.6; }
        else if (a === "dive") {
          e.s = 3; e.t = 1.0; e.tx = L.x < G.W / 2 ? G.W - 6 : 6; e.ty = 3.6; e.tz = Math.max(4, Math.min(G.D - 4, L.z));
        } else if (a === "sum") { e.s = 5; e.t = 0.8; }
        else { e.s = 6; e.t = 1.8; G.ui.toast("The sky is catching fire. Shroud yourself."); }
        sfx("warn");
        break;
      }
      case 1:
        if (e.t > 0) break;
        {
          const n = ph >= 2 ? 7 : 5, dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 1.8), dz = L.z - e.z;
          const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz)), h = Math.cos(pitch) * 9.2;
          for (let i = 0; i < n; i++) { const a = yaw + (i - (n - 1) / 2) * 0.2; proj("bolt", e.x, e.y + 1.8, e.z, Math.sin(a) * h, Math.sin(pitch) * 9.2, Math.cos(a) * h, 3.5); }
          sfx("bolt");
          if (--e.n > 0) e.t = 0.5; else bossRest(e, ph);
        }
        break;
      case 2:
        if (e.t > 0) break;
        for (let i = 0, n = ph >= 2 ? 7 : 5; i < n; i++) {
          const a = Math.random() * 2 * PI, r = i ? 2.4 + Math.random() * 4 : 0;
          const p = proj("pillar", Math.max(2.5, Math.min(G.W - 2.5, L.x + Math.sin(a) * r)), 3, Math.max(2.5, Math.min(G.D - 2.5, L.z + Math.cos(a) * r)), 0, 0, 0, 0.9);
          p.s = 0;
        }
        bossRest(e, ph);
        break;
      case 3: if (e.t <= 0) { e.s = 4; e.t = 2.2; e.vx = Math.sin(e.dir) * 25; e.vz = Math.cos(e.dir) * 25; sfx("dash"); } break;
      case 4:
        e.x += e.vx * DT; e.z += e.vz * DT;
        if (e.t <= 0 || e.x < 4 || e.x > G.W - 4 || e.z < 2.5 || e.z > G.D - 2.5) bossRest(e, ph);
        break;
      case 5:
        if (e.t > 0) break;
        {
          let imps = 0; for (const o of G.ents) if (o.type === "imp" && !o.dead) imps++;
          for (let i = 0; i < 2 && imps + i < 3; i++) {
            const m = spawn({ t: "imp", x: e.x + (i ? 3 : -3), y: 7, z: e.z + (i ? -3 : 3) });
            m.x = e.x; m.y = e.y + 1; m.z = e.z;
          }
          bossRest(e, ph);
        }
        break;
      case 6: if (e.t <= 0) { e.s = 7; e.t = 0.9; e.n = 0; G.flash = 0.7; G.shake = 0.6; sfx("slam"); } break;
      case 7:
        if (!e.n && sees(L) && hurtLisa(3, e.x, e.z)) e.n = 1;
        if (e.t <= 0) bossRest(e, ph);
        break;
      case 8:
        if (G.tick % 6 === 0) G.fx.burst(e.x + (Math.random() - 0.5) * 2, e.y + Math.random() * 3, e.z, 10, 8, 0.6, 0.22, 1, 0.5, 0.1);
        if (e.t <= 0) { kill(e); G.flags.add("won"); save("auto"); G.ui.ending(); }
        break;
    }
  },

  missile(e) {
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (G.tick % 2 === 0) G.fx.spawn(e.x, e.y + 0.25, e.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.3, 0.1, 0.6, 1, 0.2);
    let hit = e.t <= 0 || solidAt(e.x, e.y + 0.25, e.z);
    const ents = G.ents;
    for (let i = 1; i < ents.length && !hit; i++) {
      const o = ents[i];
      if (o.dead || !(o.enemy || o.type === "sw") || !overlap(e, o)) continue;
      const v = Math.hypot(e.vx, e.vz) || 1;
      if (o.enemy) hitEnemy(o, 2, e.vx / v, e.vz / v, { stop: 2 }); else trip(o);
      hit = true;
    }
    if (hit) { kill(e); G.fx.burst(e.x, e.y + 0.25, e.z, 8, 6, 0.35, 0.14, 0.7, 1, 0.3); }
  },
  bolt(e, L) {
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (e.t <= 0 || solidAt(e.x, e.y + 0.2, e.z) || (overlap(e, L) && hurtLisa(1, e.x, e.z))) { kill(e); G.fx.burst(e.x, e.y + 0.2, e.z, 5, 4, 0.3, 0.12, 1, 0.3, 0.1); }
  },
  shock(e, L) {
    e.x += e.vx * DT; e.z += e.vz * DT;
    if (overlap(e, L)) hurtLisa(1, e.x, e.z);
    if (e.t <= 0 || solidAt(e.x, e.y + 0.3, e.z) || !solidAt(e.x, e.y - 0.5, e.z)) kill(e);
  },
  pillar(e, L) {
    if (e.s === 0) { if (e.t <= 0) { e.s = 1; e.t = 0.55; sfx("fire"); } }
    else { if (overlap(e, L)) hurtLisa(2, e.x, e.z); if (e.t <= 0) kill(e); }
  },
  flame(e, L) {
    const r = e.w / 2 + L.w / 2;
    if (Math.abs(L.x - e.x) >= r || Math.abs(L.z - e.z) >= r || L.y >= e.y + e.h || L.y + L.h <= e.y || L.cloakT > 0 || L.dead) return;
    const dx = L.px - e.x, dz = L.pz - e.z, d = Math.hypot(dx, dz) || 1;
    L.x = L.px; L.z = L.pz; L.dashT = 0;
    if (!hurtLisa(2, e.x, e.z)) { L.vx = dx / d * 5; L.vz = dz / d * 5; }
  },

  drink(e, L) {
    if (locked(e) || !overlap(e, L) || (L.hp >= MAXHP && L.mana >= MAXMANA)) return;
    L.hp = Math.min(MAXHP, L.hp + 4); L.mana = MAXMANA; kill(e);
    G.fx.burst(e.x, e.y + 0.5, e.z, 12, 5, 0.5, 0.14, 0.8, 1, 1); sfx("drink"); G.ui.toast("A white Monster. Cold, somehow.");
  },
  tome(e, L) {
    if (!overlap(e, L) || L.dead) return;
    if (L.charges > 0 && L.spell !== e.pid) { G.prompt = fmt("Swap for {0}", tr(SPELLS[e.pid].name)); G.promptE = e; return; }
    if (L.charges >= 9) return;
    takeTome(e, L);
  },
  treasure(e, L) {
    if (locked(e) || !overlap(e, L) || G.flags.has(e.tid)) return;
    G.treasure++; G.flags.add(e.tid); kill(e); G.snaps.length = 0; save("auto");
    G.fx.burst(e.x, e.y + 0.5, e.z, 12, 5, 0.5, 0.14, 1, 0.85, 0.3); sfx("coin");
  },
  item(e, L) {
    if (locked(e) || !overlap(e, L) || L.dead) return;
    G.has[e.pid] = true; G.flags.add("has_" + e.pid); kill(e); G.snaps.length = 0;
    L.hp = MAXHP; L.mana = MAXMANA;
    G.fx.burst(e.x, e.y + 1.3, e.z, 30, 8, 0.9, 0.2, 0.7, 1, 0.3); sfx("item"); save("auto");
    G.ui.dialog(TEXT["got_" + e.pid]);
  },
  note(e, L) { if (near(e, L)) { G.prompt = "Read"; G.promptE = e; } },
  puzzle(e, L) { if (near(e, L, 1.9) && !G.flags.has(e.pid)) { G.prompt = "Examine"; G.promptE = e; } },
  exit(e, L) { if (near(e, L, 2)) { G.prompt = e.to ? "Go in" : "Back to the Main Library"; G.promptE = e; } },
  secret(e, L) {
    if (G.flags.has(e.flag) || L.y >= e.y + e.h || L.y + L.h <= e.y) return;
    const dx = Math.max(e.x - L.x, 0, L.x - (e.x + e.w)), dz = Math.max(e.z - L.z, 0, L.z - (e.z + e.d));
    if (Math.hypot(dx, dz) < 0.95) { G.prompt = "Push"; G.promptE = e; }
  },
  check(e, L) {
    if (near(e, L, 1.5)) {
      if (G.cp !== e.id) {
        G.cp = e.id; G.cpx = e.x; G.cpy = e.y; G.cpz = e.z; G.cpDir = L.dir;
        L.hp = Math.min(MAXHP, L.hp + 2);
        save("auto"); sfx("check"); G.ui.toast("Reading lamp lit. Progress saved.");
      } else {
        G.prompt = "Save at lamp"; G.promptE = e;
      }
    }
  },
  hint(e, L) { if (flat(e, L) < 5 && L.y < e.y + e.h && L.y + L.h > e.y && (e.need === "" || G.has[e.need])) G.hint = e.text; },
};

function takeTome(e, L) {
  const sp = SPELLS[e.pid];
  L.charges = L.spell === e.pid ? Math.min(9, L.charges + sp.n) : sp.n; L.spell = e.pid; kill(e);
  G.fx.burst(e.x, e.y + 0.6, e.z, 14, 5, 0.5, 0.14, sp.col[0], sp.col[1], sp.col[2]); sfx("item");
  G.ui.toast(fmt("{0} C or K to cast.", tr(sp.text)));
}

function use(e) {
  if (e.type === "note") G.ui.dialog(TEXT[e.text]);
  else if (e.type === "tome") takeTome(e, G.lisa);
  else if (e.type === "puzzle") G.ui.puzzle(e.pid);
  else if (e.type === "exit") { sfx("door"); loadLevel(e.to, G.li); }
  else if (e.type === "check") {
    const res = saveToSlot("auto");
    if (res.ok) G.ui.toast("Progress saved.");
  } else if (e.type === "secret") {
    G.flags.add(e.flag); G.snaps.length = 0; save("auto"); sfx("unlock");
    let n = 0; for (const f of G.flags) if (f.startsWith("sec_")) n++;
    G.stats.secrets = n;
    G.ui.toast(fmt("The wall swings in. A hidden room. ({0} found)", n));
  }
}

export function solved(id) {
  G.flags.add(id); G.snaps.length = 0; save("auto");
  sfx("unlock");
}

// ---------------------------------------------------------------- time & tick

function snapshot() {
  const L = G.lisa, list = [];
  for (const e of G.ents) {
    if (e === L || (Math.abs(e.x - L.x) < 30 && Math.abs(e.y - L.y) < 20) || e.type === "boss") list.push(e, { ...e });
  }
  G.snaps.push({ tick: G.tick, list });
  if (G.snaps.length > SNAPS) G.snaps.shift();
}

export const canRewind = () => G.has.charm && G.lisa.rewCd <= 0 && G.snaps.length > 15;

function stepRewind() {
  let s = null;
  for (let k = 0; k < 3 && G.snaps.length; k++) s = G.snaps.pop();
  if (s) {
    for (let i = 0; i < s.list.length; i += 2) Object.assign(s.list[i], s.list[i + 1]);
    for (const e of G.ents) if (e.born > s.tick) { e.dead = true; e.dieT = 9; e.deadTick = -1e9; }
    const L = G.lisa;
    G.fx.spawn(L.x, L.y + 1, L.z, 0, 0, 0, 0.4, 0.5, 0.5, 0.9, 0.2);
  }
  if (!G.snaps.length) {
    G.rew = 0;
    const L = G.lisa;
    L.rewCd = REW_CD; L.inv = Math.max(L.inv, 0.8);
  }
}

export function tick(I) {
  if (G.rew) { stepRewind(); return; }
  const L = G.lisa, ents = G.ents;
  if (I.rewP && canRewind()) { G.rew = 1; sfx("rewind"); return; }
  // Hitstop freezes simulation briefly on heavy hits while still buffering inputs
  if (G.hitstop > 0) {
    G.hitstop--;
    if (I.jumpP) L.jbuf = 0.13;
    if (I.atkP) L.abuf = 0.14;
    return;
  }
  G.tick++;
  if (!L.dead) G.stats.playSec += DT;
  G.prompt = null; G.promptE = null; G.hint = "";
  tickLisa(L, I);
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead) {
      if (e.enemy && e.dieT < 1) e.dieT += DT;
      continue;
    }
    if (!G.sky && !FLIES[e.type] && (Math.abs(e.x - L.x) > 24 || Math.abs(e.z - L.z) > 24 || Math.abs(e.y - L.y) > 18)) continue;
    const u = U[e.type];
    if (!u) continue;
    if (e.hurt > 0) e.hurt -= DT;
    if (e.frz > 0) {
      e.frz -= DT;
      if (G.tick % 10 === 0) G.fx.spawn(e.x + (Math.random() - 0.5) * e.w, e.y + Math.random() * e.h, e.z + (Math.random() - 0.5) * e.w, 0, 0.6, 0, 0.5, 0.1, 0.55, 1, 0.9);
      continue;
    }
    e.t -= DT;
    u(e, L);
    if (e.enemy && !e.dead && e.s !== 8 && overlap(e, L)) hurtLisa(e.dmg, e.x, e.z);
  }
  G.lockE = !L.dead ? target(L, 10, 0.35, false, true) : null;
  if (I.useP && G.promptE && !L.dead) { use(G.promptE); return; }
  if (G.tick % 2 === 0) snapshot();
  if (G.tick % 120 === 0) compact();
  if (L.dead && L.deadT > (canRewind() ? 2.8 : 1.5)) { resetEnts(); sfx("check"); }
}

// Permanently commits dead/taken entities once past the 3-second rewind horizon.
function compact() {
  const ents = G.ents, b = levelBucket(G.li), commit = G.li !== LEVELS.length - 1 || G.flags.has("won");
  let n = 0;
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead && e !== G.lisa && G.tick - e.deadTick > 200) {
      if (commit && e.sid) {
        if (e.enemy) b.dead.add(e.sid);
        else if (e.type === "drink" || e.type === "tome" || e.type === "treasure") b.taken.add(e.sid);
      }
      const v = G.views.get(e);
      if (v) { G.scene.remove(v.obj); freeView(v); G.views.delete(e); }
    } else ents[n++] = e;
  }
  ents.length = n;
}

// ---------------------------------------------------------------- drawing

const NL = 6, pick = new Array(NL - 1), pickD = new Float32Array(NL - 1);
const DYN = { missile: [0.5, 1, 0.3, 6], bolt: [1, 0.2, 0.1, 5], pillar: [1, 0.3, 0.1, 7], flame: [1, 0.3, 0.1, 7], boss: [0.9, 0.15, 0.1, 10], item: [0.5, 0.7, 0.15, 7], shock: [1, 0.25, 0.1, 5] };

function offer(d, x, y, z, r, g, b, rad) {
  let k = NL - 2;
  if (d >= pickD[k]) return;
  while (k > 0 && pickD[k - 1] > d) { pickD[k] = pickD[k - 1]; const a = pick[k], c = pick[k - 1]; a[0] = c[0]; a[1] = c[1]; a[2] = c[2]; a[3] = c[3]; a[4] = c[4]; a[5] = c[5]; a[6] = c[6]; k--; }
  pickD[k] = d; const p = pick[k]; p[0] = x; p[1] = y; p[2] = z; p[3] = r; p[4] = g; p[5] = b; p[6] = rad;
}
for (let i = 0; i < NL - 1; i++) pick[i] = new Float32Array(7);

const pivot = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), lead = [0, 0];

function moveCamera(dt) {
  const L = G.lisa, cam = G.cam;
  G.camHold = Math.max(0, G.camHold - dt);
  const run = L.dead ? 0 : Math.hypot(L.vx, L.vz);
  if (G.camHold <= 0 && run > 3) {
    const diff = wrap(L.dir - G.cyaw);
    if (Math.abs(diff) < 2.5) G.cyaw += diff * Math.min(1, dt * 2.1);
    G.cpitch += (0.26 - G.cpitch) * Math.min(1, dt * 1.5);
  }
  G.cyaw = wrap(G.cyaw);
  G.cpitch = Math.max(-0.55, Math.min(1.25, G.cpitch));

  pivot.x += G.camShift[0]; pivot.y += G.camShift[1]; pivot.z += G.camShift[2];
  if (G.camShift[0] || G.camShift[2]) G.lisaView.shift(G.camShift[0], G.camShift[1], G.camShift[2]);
  G.camShift[0] = G.camShift[1] = G.camShift[2] = 0;
  const want = G.sky ? 6.4 : 4.55, ty = L.y + 1.56;
  if (G.camFresh) { pivot.set(L.x, ty, L.z); lead[0] = lead[1] = 0; G.cdist = want; G.camFresh = false; }
  else {
    const kx = Math.min(1, dt * 14), kl = Math.min(1, dt * 3);
    const ok = !solidAt(L.x + L.vx * 0.12, ty, L.z + L.vz * 0.12) && L.dashT <= 0 ? 0.12 : 0;
    lead[0] += (L.vx * ok - lead[0]) * kl; lead[1] += (L.vz * ok - lead[1]) * kl;
    pivot.x += (L.x + lead[0] - pivot.x) * kx; pivot.z += (L.z + lead[1] - pivot.z) * kx; pivot.y += (ty - pivot.y) * Math.min(1, dt * 10);
  }

  const cp = Math.cos(G.cpitch), bx = -Math.sin(G.cyaw) * cp, by = Math.sin(G.cpitch), bz = -Math.cos(G.cyaw) * cp;
  const rx = -Math.cos(G.cyaw) * 0.28, rz = Math.sin(G.cyaw) * 0.28;
  let free = want;
  for (let d = 0.3; d <= want; d += 0.2) {
    const x = pivot.x + bx * d, y = pivot.y + by * d, z = pivot.z + bz * d;
    if (solidAt(x, y, z) || solidAt(x + rx, y, z + rz) || solidAt(x - rx, y, z - rz) || solidAt(x, y + 0.3, z)) { free = Math.max(0.15, d - 0.5); break; }
  }
  G.cdist = free < G.cdist ? free : G.cdist + (free - G.cdist) * Math.min(1, dt * 3.8);
  G.camClose = G.cdist < 1.1;
  G.shake = Math.max(0, G.shake - dt);
  const sh = G.shake * 0.3;
  cam.position.set(pivot.x + bx * G.cdist + (Math.random() - 0.5) * sh, pivot.y + by * G.cdist + (Math.random() - 0.5) * sh, pivot.z + bz * G.cdist + (Math.random() - 0.5) * sh);
  cam.lookAt(pivot.x - bx, pivot.y - by + 0.2, pivot.z - bz);
  cam.updateMatrixWorld();
}

export function frame(dt) {
  const L = G.lisa, t = (G.time += dt), cam = G.cam;
  shared.uTime.value = t;

  let boltFired = false;
  G.bolt -= dt;
  if (G.bolt <= 0) { G.bolt = 7 + Math.random() * 14; G.flash = Math.max(G.flash, 1); sfx("thunder"); boltFired = true; }
  G.flash = Math.max(0, G.flash - dt * 2.2);
  shared.uFlash.value = G.flash * (0.6 + 0.4 * Math.sin(t * 50));

  moveCamera(dt);

  for (let i = 0; i < NL - 1; i++) pickD[i] = 1e9;
  for (const l of G.built.lights) {
    const d = Math.abs(l.x - L.x) + Math.abs(l.y - L.y) * 0.5 + Math.abs(l.z - L.z) * 0.5;
    if (d > 28) continue;
    const f = l.flick ? 0.82 + 0.18 * Math.sin(t * 17 + l.x * 3) * Math.sin(t * 7.3 + l.x) : 1;
    offer(d, l.x, l.y, l.z, l.r * f, l.g * f, l.b * f, l.rad);
  }

  const ents = G.ents, views = G.views;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    let v = views.get(e);
    const dying = e.dead && e.enemy && e.dieT < 0.72;
    if (e.dead && !dying) { if (v) v.obj.visible = false; continue; }
    const dx = Math.max(Math.abs(e.x - L.x), Math.abs(e.z - L.z));
    if (dx > 42) { if (v) v.obj.visible = false; continue; }
    if (!v) {
      const make = VIEWS[e.type];
      if (!make) continue;
      v = make(e, G); views.set(e, v); G.scene.add(v.obj);
      v.bb = []; v.obj.traverse((c) => { if (c.userData.bb) v.bb.push(c); });
    }
    v.obj.visible = true;
    v.update(e, t, dt, G);
    for (const c of v.bb) c.quaternion.copy(c.parent.getWorldQuaternion(tmpQ).invert()).multiply(cam.quaternion);
    const dl = DYN[e.type];
    if (dl && v.obj.visible && !e.dead) offer(dx * 0.6, e.x, e.y + 1, e.z, dl[0], dl[1], dl[2], dl[3]);
  }

  const P = shared.uLPos.value, C = shared.uLCol.value, R = shared.uLRad.value;
  const lk = L.cloakT > 0 ? 0.25 : 1;
  P[0].set(L.x - Math.sin(G.cyaw) * 1.5, L.y + 2, L.z - Math.cos(G.cyaw) * 1.5); C[0].set(0.74 * lk, 0.68 * lk, 0.8 * lk); R[0] = 8;
  for (let i = 0; i < NL - 1; i++) {
    const p = pick[i];
    if (pickD[i] > 1e8) { C[i + 1].set(0, 0, 0); R[i + 1] = 1; continue; }
    P[i + 1].set(p[0], p[1], p[2]); C[i + 1].set(p[3], p[4], p[5]); R[i + 1] = p[6];
  }

  const lgy = groundBelow(L.x, L.y, L.z);
  G.lisaView.update(L, G.has, dt, t, G.sky ? 2.2 + Math.sin(t * 1.3) * 1.2 : 0, cam.quaternion, G.camClose, lgy);
  if (L.cloakT > 0 && Math.random() < 0.5) G.fx.spawn(L.x + (Math.random() - 0.5) * 0.6, L.y + Math.random() * 1.7, L.z + (Math.random() - 0.5) * 0.6, 0, 1, 0, 0.4, 0.12, 0.3, 0.2, 0.7);
  G.fx.update(dt, cam);
  G.pages.update(dt);
  G.spellFx.setLock(G.lockE && !G.lockE.dead ? G.lockE : null, G.lockE ? groundBelow(G.lockE.x, G.lockE.y, G.lockE.z) : 0, t);
  G.spellFx.update(dt, cam);
  const f = 0.85 + Math.sin(t * 23) * 0.1 + Math.sin(t * 7.1) * 0.05;
  decoMats().flameMat.uniforms.uTint.value.setScalar(f);
  if (G.built.blink) G.built.blink.visible = (t % 2) < 1;
  if (G.built.exterior) G.built.exterior.update(dt, t, G.flash, boltFired, cam);
}
