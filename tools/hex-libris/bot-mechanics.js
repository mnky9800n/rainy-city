(async () => {
  const h = window.hex, G = h.G, out = {}, PI = Math.PI;
  G.ui.dialog = () => {}; G.ui.puzzle = (id) => { out.puzzleOpened = id; }; G.ui.toast = () => {};
  const mk = (o = {}) => Object.assign({ mx: 0, mz: 0, jump: false, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false }, o);
  const run = (n, f) => { for (let i = 0; i < n; i++) { G.cyaw = PI / 2; G.camHold = 99; h.tick(mk(f ? f(i) : {})); } };
  const put = (x, y, z = 6) => { const L = G.lisa; L.x = x; L.y = y; L.z = z; L.vx = L.vy = L.vz = 0; L.dir = PI / 2; return L; };
  const lvl = G.li;
  if (lvl === 0) {
    let L = put(70, 3); run(240, () => ({ mz: 1 })); out.gateX = +G.lisa.x.toFixed(2);
    put(73.5, 3, 5); run(2); out.prompt = G.prompt; h.tick(mk({ useP: true }));
    // sideways movement and walls
    L = put(8, 3); run(120, () => ({ mx: 1 })); out.strafe = [+L.x.toFixed(2), +L.z.toFixed(2)];
    run(120, () => ({ mx: -1 })); out.strafeBack = +L.z.toFixed(2);
    // combat: enemy off to one side, she should turn to it
    L = put(27.5, 3);
    const c = G.ents.find((e) => e.type === "cultist"); c.x = 28.2; c.z = 7; c.s = 3; c.t = 5;
    run(90, (i) => ({ atkP: i % 20 === 0 })); out.cultistDead = c.dead; out.hpAfterFight = G.lisa.hp;
    // rewind
    put(8, 3); L.hp = 8; L.inv = 0; G.snaps.length = 0;
    run(100); const x0 = L.x; run(120, () => ({ mz: 1 })); const x1 = L.x; L.hp = 3;
    h.tick(mk({ rewP: true })); let n = 0; while (G.rew && n++ < 200) h.tick(mk());
    out.rewind = { x0: +x0.toFixed(2), x1: +x1.toFixed(2), after: +L.x.toFixed(2), hp: L.hp, cd: +L.rewCd.toFixed(1), ticks: n };
    // spikes, death, respawn
    put(37.5, 3, 9); L.hp = 1; L.inv = 0; run(60); out.deadOnSpikes = L.dead;
    run(200); out.respawn = { x: G.lisa.x, z: G.lisa.z, hp: G.lisa.hp, dead: G.lisa.dead };
    // shelf holds, and is only down the middle
    L = put(43.5, 6.2); run(20); out.onShelf = L.onGround && Math.abs(L.y - 6) < 0.01;
    L = put(43.5, 6.2, 1.5); run(30); out.besideShelfY = +L.y.toFixed(2);
    // drink lock
    const d = G.ents.find((e) => e.type === "drink"); put(d.x, 3, d.z); L.hp = 4; run(5); out.drinkLocked = !d.dead; G.flags.add("catalog"); run(5); out.drinkTaken = d.dead && L.hp === 8;
  }
  if (lvl === 1) {
    const L = G.lisa; G.flags.add("moons"); put(84.5, 3);
    run(5); h.tick(mk({ castP: true })); run(40); out.sw2 = G.flags.has("sw2"); out.mana = +L.mana.toFixed(1);
    const c = G.ents.find((e) => e.type === "cultist" && e.x > 95); put(c.x - 6, 3, c.z + 2); c.s = 3; c.t = 9; c.vx = c.vz = 0;
    run(120, (i) => ({ castP: i % 30 === 0 })); out.missileKill = c.dead;
    // wall kick: jump at the tall case at x=14 and kick
    put(12.5, 3, 1.5); let top = 0; let wasJ = false;
    for (let i = 0; i < 240; i++) { const I = mk({ mz: 1, jump: true }); const want = L.onGround || L.wall; if (want && !wasJ) { I.jumpP = true; wasJ = true; } else wasJ = false; G.cyaw = PI / 2; G.camHold = 99; h.tick(I); top = Math.max(top, L.y); }
    out.kickTop = +top.toFixed(1);
  }
  if (lvl === 2) {
    // the sigil through the hole: stand on the high shelf and cast
    const L = put(43, 9.2); run(20); h.tick(mk({ castP: true })); run(40); out.sw3 = G.flags.has("sw3"); out.y = +L.y.toFixed(1);
  }
  if (lvl === 3) {
    put(76, 3); run(200, () => ({ mz: 1 })); out.flameBlock = { x: +G.lisa.x.toFixed(2), hp: G.lisa.hp, dead: G.lisa.dead };
  }
  if (lvl === 4) {
    G.god = true; const b = G.boss; let t = 0, wasJ = false;
    for (; t < 60 * 300 && !G.flags.has("won"); t++) {
      const L = G.lisa, dx = b.x - L.x, dz = b.z - L.z;
      G.cyaw = PI / 2; G.camHold = 99;
      const I = mk({ mz: dx > 0.8 ? 1 : dx < -0.8 ? -1 : 0, mx: dz > 0.8 ? 1 : dz < -0.8 ? -1 : 0, jump: true, atkP: t % 19 === 0, castP: t % 23 === 0 });
      const want = (L.onGround || (L.air > 0 && L.vy < 1)) && b.y > L.y + 1.5;
      if (want && !wasJ) { I.jumpP = true; wasJ = true; } else wasJ = false;
      h.tick(I);
    }
    out.boss = { ticks: t, secs: Math.round(t / 60), hp: b.hp, won: G.flags.has("won"), ents: G.ents.length, views: G.views.size };
    await new Promise((r) => setTimeout(r, 1800)); out.state = h.state();
  }
  return JSON.stringify(out);
})()
