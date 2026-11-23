(async () => {
  const h = window.hex, G = h.G;
  for (const f of ["catalog", "moons", "sw2", "candles", "sw3", "brute3", "rings", "brute4"]) G.flags.add(f);
  G.ui.dialog = () => {}; G.ui.puzzle = () => {}; G.ui.toast = () => {};
  const lvl0 = G.li;
  let maxX = 0, stuck = 0, lastX = 0, log = [], wasJump = false, done = false, t = 0;
  for (; t < 60 * 150 && !done; t++) {
    const L = G.lisa;
    G.cyaw = Math.PI / 2; G.camHold = 99;
    const I = { mx: Math.max(-1, Math.min(1, (G.D / 2 - L.z) * 2)), mz: 1, jump: true, jumpP: false, atkP: t % 20 === 0, castP: false, dashP: false, cloakP: false, rewP: false, useP: false };
    stuck = Math.abs(L.x - lastX) < 0.01 ? stuck + 1 : 0; lastX = L.x;
    let want = false;
    if (L.onGround && (stuck > 2)) want = true;
    else if (!L.onGround && L.vy < 2 && (L.air > 0 || L.wall) && stuck > 1) want = true;
    else if (L.wall) want = true;
    if (want && !wasJump) { I.jumpP = true; wasJump = true; } else wasJump = false;
    if (G.has.cloak && L.cloakCd <= 0 && G.li === 3 && L.x > 77.3 && L.x < 86) I.cloakP = true;
    if (G.prompt === "Go on") { done = true; break; }
    h.tick(I);
    if (G.li !== lvl0) { log.push("level changed"); break; }
    if (L.x > maxX) maxX = L.x;
    if (t % 600 === 0) log.push([t, +L.x.toFixed(1), +L.y.toFixed(1), +L.z.toFixed(1)]);
  }
  return JSON.stringify({ lvl: lvl0, W: G.W, done, ticks: t, maxX: +maxX.toFixed(1), at: [+G.lisa.x.toFixed(1), +G.lisa.y.toFixed(1), +G.lisa.z.toFixed(1)], hp: G.lisa.hp, log });
})()
