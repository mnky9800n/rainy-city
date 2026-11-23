// Run with ./shoot -e on ?lvl=N&all=1. Checks the rules of each floor in the
// real simulation and returns what it measured.
(async () => {
  const h = window.hex, G = h.G, out = {}, PI = Math.PI;
  G.ui.dialog = () => {}; G.ui.puzzle = (id) => { out.puzzleOpened = id; }; G.ui.toast = () => {};
  const mk = (o = {}) => Object.assign({ mx: 0, mz: 0, jump: false, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false }, o);
  const step = (I) => { G.cyaw = PI / 2; G.camHold = 99; h.tick(mk(I)); };
  const run = (n, f) => { for (let i = 0; i < n; i++) step(f ? f(i) : {}); };
  const put = (x, y, z) => { const L = G.lisa; L.x = L.px = x; L.y = y; L.z = L.pz = z; L.vx = L.vy = L.vz = 0; L.dir = PI / 2; return L; };
  // Walks toward a point; stops when there, or when `until` says so.
  const go = (x, z, max = 400, until) => {
    for (let i = 0; i < max; i++) {
      const L = G.lisa, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
      if (until ? until(L) : d < 0.15) return true;
      step({ mx: dz / (d || 1), mz: dx / (d || 1) });
    }
    return false;
  };
  const find = (t, f) => G.ents.find((e) => e.type === t && !e.dead && (!f || f(e)));
  const r1 = (v) => +v.toFixed(1), lvl = G.li;
  G.ents.forEach((e) => { if (e.enemy) e.t = 99; }); // keep everyone asleep unless a test wakes them

  if (lvl === 0) {
    let L = put(45, 3, 33); go(53, 33, 160); out.sealHolds = r1(L.x);
    const p = find("puzzle"); put(p.x - 1.5, 3, p.z); run(2); out.prompt = G.prompt; step({ useP: true });
    // stairs: walking east along the steps carries her up to the balcony
    put(65, 3, 11); go(81, 11, 300); out.stairsY = r1(L.y);
    // a vent two blocks up, entered with a jump
    put(21, 3, 17); step({ jumpP: true, jump: true, mz: -1 }); run(40, () => ({ jump: true, mz: -1 })); out.vent = [r1(L.x), r1(L.y)];
    // combat: the enemy is off to one side and she turns to it
    put(29, 3, 7); const c = find("cultist"); c.x = 29.8; c.z = 7.9; c.s = 3; c.t = 5;
    run(90, (i) => ({ atkP: i % 20 === 0 })); out.cultistHp = c.hp;
    // rewind
    put(5, 3, 5); L.hp = 8; L.inv = 0; G.snaps.length = 0;
    run(100); const x0 = L.x; run(60, () => ({ mz: 1 })); const x1 = L.x; L.hp = 3;
    h.tick(mk({ rewP: true })); let n = 0; while (G.rew && n++ < 200) h.tick(mk());
    out.rewind = { x0: r1(x0), x1: r1(x1), after: r1(L.x), hp: L.hp, cd: r1(L.rewCd) };
    // spikes, death, respawn
    put(43, 3, 7); L.hp = 1; L.inv = 0; run(60); out.deadOnSpikes = L.dead;
    run(200); L = G.lisa; out.respawn = { x: r1(L.x), z: r1(L.z), hp: L.hp };
    const d = find("drink", (e) => e.lock); put(d.x, 3, d.z); L.hp = 4; run(5); out.drinkLocked = !d.dead; G.flags.add("catalog"); run(5); out.drinkTaken = d.dead && L.hp === 8;
  }
  if (lvl === 1) {
    const L = G.lisa; G.flags.add("moons"); const z = find("sw"); put(z.x, 3, z.z - 4); L.dir = 0; // facing the sigil
    run(5); step({ castP: true }); run(40); out.sw2 = G.flags.has("sw2");
    go(83, 21, 300); out.pastSeal = r1(L.x);
  }
  if (lvl === 2) {
    // The folded stacks, in block coordinates: the middle of the room, and the corners of each way out.
    const L = G.lisa, C = [45, 39], log = [];
    const loop = (pts, jumped) => { for (const p of pts) go(p[0], p[1], 400); go(...jumped.to, 400, jumped.when); for (const p of jumped.then) go(p[0], p[1], 400); log.push([L.seq, r1(L.x), r1(L.y), r1(L.z)]); };
    const east = () => loop([[59, 39], [59, 33.2]], { to: [59, 24], when: (l) => l.x < 40, then: [[31, 39], C] });
    const north = () => loop([[45, 25], [39.2, 25]], { to: [30, 25], when: (l) => l.z > 40, then: [[45, 53], C] });
    const west = () => loop([[31, 39], [31, 44.8]], { to: [31, 54], when: (l) => l.x > 50, then: [[59, 39], C] });
    put(C[0], 3, C[1]); run(5);
    east(); north();            // a wrong turn: the count goes back to nothing
    east(); east(); north(); west();
    out.stacks = { log, solved: G.flags.has("stacks") };
    const z = find("sw"); put(z.x - 6, 3, z.z); run(5); step({ castP: true }); run(40); out.sw3 = G.flags.has("sw3");
  }
  if (lvl === 3) {
    const f = find("flame", (e) => e.x > 33); const L = put(f.x + 3, 3, f.z); G.has.cloak = true;
    go(f.x - 3, f.z, 200); out.flameBlock = { x: r1(L.x), hp: L.hp };
    put(f.x + 1.5, 3, f.z); L.inv = 0; step({ cloakP: true }); go(f.x - 3, f.z, 200); out.cloakedThrough = r1(L.x) < f.x;
  }
  if (lvl === 4) {
    G.god = true; const b = G.boss; b.t = 2; let t = 0, wasJ = false;
    for (; t < 60 * 300 && !G.flags.has("won"); t++) {
      const L = G.lisa, dx = b.x - L.x, dz = b.z - L.z;
      const I = { mz: dx > 0.8 ? 1 : dx < -0.8 ? -1 : 0, mx: dz > 0.8 ? 1 : dz < -0.8 ? -1 : 0, jump: true, atkP: t % 19 === 0, castP: t % 23 === 0 };
      const want = (L.onGround || (L.air > 0 && L.vy < 1)) && b.y > L.y + 1.5;
      if (want && !wasJ) { I.jumpP = true; wasJ = true; } else wasJ = false;
      step(I);
    }
    out.boss = { secs: Math.round(t / 60), hp: b.hp, won: G.flags.has("won") };
    await new Promise((r) => setTimeout(r, 1800)); out.state = h.state();
  }
  return JSON.stringify(out);
})()
