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
    // The Main Library. Positions are in blocks; a plan square is three across.
    let L = put(13.5, 6, 31.5); go(3, 31.5, 160); out.sealHolds = r1(L.x);
    const p = find("puzzle"); put(p.x - 1.8, 6, p.z); run(2); out.prompt = G.prompt; step({ useP: true });
    // the stairs carry her up to the mezzanine without a jump
    put(17, 6, 25.5); go(17, 9, 300); out.stairsY = r1(L.y);
    // the office wall gives when pushed, and the closet behind it has something in it
    put(4.5, 6, 19.5); go(4.5, 20.4, 60); run(2); out.push = G.prompt; step({ useP: true }); const tr = G.treasure; go(4.5, 25.5, 200); out.hidden = G.treasure - tr;
    // one jump at the mezzanine wall: she catches the edge four blocks up, hangs, and climbs
    L = put(31.5, 6, 13.5); step({ mx: -1, jumpP: true, jump: true }); run(50, () => ({ mx: -1, jump: true }));
    const hung = [L.hang, r1(L.y)]; run(30); step({ jumpP: true }); run(40);
    out.ledge = { hung, still: L.hang, y: r1(L.y), z: r1(L.z), ground: L.onGround };
    // and lets go when she pulls back
    put(31.5, 6, 13.5); step({ mx: -1, jumpP: true, jump: true }); run(50, () => ({ mx: -1, jump: true })); run(20, () => ({ mx: 1 })); run(40); out.letGo = [L.hang, r1(L.y)];
    // combat: 3-hit combo turns to nearby enemy and finishes it
    put(40, 6, 40); const c = find("cultist"); c.x = 40.8; c.z = 40.9; c.y = 6; c.s = 3; c.t = 5;
    run(90, (i) => ({ atkP: i % 18 === 0 })); out.cultistHp = c.hp;
    // client-side save slot + portable RCLS2 save code roundtrip + dead enemy persistence
    const sv = h.save.saveToSlot("1");
    const code = h.save.encodeSaveCode(sv.data);
    const dec = h.save.decodeSaveCode(code);
    h.save.applySaveState(dec.data);
    out.saveRoundtrip = { ok: sv.ok && dec.ok, codePrefix: code.startsWith("RCLS2:"), deadKept: !G.ents.some((e) => e.sid === c.sid && !e.dead) };
    h.save.deleteSlot("1"); h.save.deleteSlot("auto");
    L = G.lisa;
    // rewind
    put(45, 6, 52); L.hp = 8; L.inv = 0; G.snaps.length = 0;
    run(100); const z0 = L.z; run(60, () => ({ mx: -1 })); const z1 = L.z; L.hp = 3;
    h.tick(mk({ rewP: true })); let n = 0; while (G.rew && n++ < 200) h.tick(mk());
    out.rewind = { z0: r1(z0), z1: r1(z1), after: r1(L.z), hp: L.hp, cd: r1(L.rewCd) };
    // through a door to a wing, and back through the same door
    G.flags.add("catalog"); const e1 = find("exit", (e) => e.to === 1); put(e1.x + 1, 6, e1.z); run(2); out.door = G.prompt; step({ useP: true });
    out.inWing = [G.li, G.L.name]; run(2); out.back = G.prompt; step({ useP: true }); L = G.lisa;
    out.home = [G.li, r1(L.x), r1(L.z)];
  }
  if (lvl === 1) {
    // embers, death, and waking at the door she came in by
    let L = put(25.5, 6, 37.5); L.hp = 1; L.inv = 0; run(90); out.deadInEmbers = L.dead;
    run(200); L = G.lisa; out.respawn = { x: r1(L.x), z: r1(L.z), hp: L.hp };
    const dm = find("door");
    put(dm.x + 1.5, 6, dm.z + 4.5); go(dm.x + 1.5, dm.z - 2, 160); out.sealHolds = r1(L.z) >= dm.z + dm.d - 0.5;
    // Spell books. Walking over one takes it; a different one has to be asked for.
    const cs = G.ents.filter((e) => e.type === "cultist"), far = (e, x, z) => { e.x = x; e.z = z; e.y = 6; e.s = 3; e.t = 99; e.vx = e.vz = 0; e.hp = 3; e.dead = false; e.frz = 0; };
    const tr = find("tome", (e) => e.pid === "ray"), tf = find("tome", (e) => e.pid === "frost");
    L = put(tr.x, tr.y, tr.z); run(2); out.took = [L.spell, L.charges];
    put(tf.x, tf.y, tf.z); run(2); out.swap = G.prompt; step({ useP: true }); out.swapped = [L.spell, L.charges];
    // hoarfrost: everyone near stops, and stays stopped; melee shatters frozen enemy for 2x
    put(52, 6, 34); cs.forEach((c, i) => far(c, 52 + (i - 1.5) * 3, 39)); cs[0].s = 0; cs[0].t = 0;
    step({ castP: true }); const x0 = cs[0].x, z0 = cs[0].z; run(60);
    out.frost = { frozen: cs.filter((c) => c.frz > 0).length, moved: r1(Math.hypot(cs[0].x - x0, cs[0].z - z0)), hp: L.hp, left: L.charges };
    // the purple ray goes through two in a line
    L.spell = "ray"; L.charges = 3; L.castCd = 0; put(52, 6, 34); L.dir = 0; far(cs[0], 52, 38); far(cs[1], 52, 41); far(cs[2], 46, 34); far(cs[3], 58, 34);
    step({ castP: true }); out.ray = { hit: [cs[0].dead, cs[1].dead], missed: [cs[2].hp, cs[3].hp], left: L.charges };
    // chain lightning arcs through nearby enemies
    L.spell = "storm"; L.charges = 1; L.castCd = 0; L.dir = PI;
    step({ castP: true }); out.storm = { hp: [cs[2].hp, cs[3].hp], spell: L.spell, left: L.charges };
    // with no book in hand the cast key goes back to the missile
    run(40); const mana = L.mana; step({ castP: true }); out.missile = !!find("missile") && L.mana < mana;
  }
  if (lvl === 2) {
    // The folded stacks: the middle of the room, and the corners of each way out.
    const L = G.lisa, C = [52.5, 58.5], log = [];
    const loop = (pts, jumped) => { for (const p of pts) go(p[0], p[1], 500); go(...jumped.to, 500, jumped.when); for (const p of jumped.then) go(p[0], p[1], 500); log.push([L.seq, r1(L.x), r1(L.y), r1(L.z)]); };
    const east = () => loop([[73.5, 58.5], [73.5, 49.8]], { to: [73.5, 36], when: (l) => l.x < 45, then: [[31.5, 58.5], C] });
    const north = () => loop([[52.5, 37.5], [43.8, 37.5]], { to: [30, 37.5], when: (l) => l.z > 60, then: [[52.5, 79.5], C] });
    const west = () => loop([[31.5, 58.5], [31.5, 67.2]], { to: [31.5, 81], when: (l) => l.x > 60, then: [[73.5, 58.5], C] });
    put(C[0], 6, C[1]); run(5);
    east(); north();            // a wrong turn: the count goes back to nothing
    east(); east(); north(); west();
    out.stacks = { log, solved: G.flags.has("stacks") };
    // the thing beside the sigil would draw the missile to itself; it is not what is being tested
    G.ents.forEach((e) => { if (e.type === "thing") e.dead = true; });
    const z = find("sw"); put(z.x - 6, 6, z.z + 5); L.dir = Math.atan2(6, -5); run(5); step({ castP: true }); run(40); out.sw3 = G.flags.has("sw3");
  }
  if (lvl === 3) {
    const f = find("flame"); const L = put(f.x + 5, f.y, f.z); G.has.cloak = true;
    go(f.x - 5, f.z, 200); out.flameBlock = { x: r1(L.x), flameX: f.x, hp: L.hp };
    put(f.x + 2.5, f.y, f.z); L.inv = 0; step({ cloakP: true }); go(f.x - 5, f.z, 200); out.cloakedThrough = L.x < f.x - 1.5;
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
