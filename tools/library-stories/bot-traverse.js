// Run with ./shoot -e on ?lvl=N&all=1. Walks a maze floor from the start to
// the exit in the real simulation: finds a route over the floor plan, then
// steers Lisa along it, jumping ledges and spike pits and cloaking through fire.
(async () => {
  const h = window.hex, G = h.G, m = G.L.map, W = m.w, D = m.d, PI = Math.PI;
  for (const o of m.objs) if (o.t === "door") G.flags.add(o.flag);
  G.ui.dialog = () => {}; G.ui.puzzle = () => {}; G.ui.toast = () => {}; G.god = true;
  const spike = (i) => G.grid[(i % W) + W * (((i / W) | 0) + D * m.cf[i])] === 4;
  const ex = m.objs.find((o) => o.t === "exit"), goal = Math.floor(ex.x) + Math.floor(ex.z) * W;
  const start = Math.floor(G.lisa.x) + Math.floor(G.lisa.z) * W;
  // Shortest route, with spikes made expensive so they are crossed only where they must be.
  const dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1), open = [start]; dist[start] = 0;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (dist[open[k]] < dist[open[bi]]) bi = k;
    const i = open.splice(bi, 1)[0], x = i % W, z = (i / W) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = x + dx + (z + dz) * W;
      if (m.cf[j] < 0 || m.cf[j] - m.cf[i] > 3 || Math.min(m.cc[i], m.cc[j]) - Math.max(m.cf[i], m.cf[j]) < 2) continue;
      const c = dist[i] + (spike(j) ? 40 : 1);
      if (c < dist[j]) { dist[j] = c; prev[j] = i; open.push(j); }
    }
  }
  const path = []; for (let i = goal; i >= 0; i = prev[i]) path.unshift(i);
  if (path[0] !== start) return JSON.stringify({ lvl: G.li, error: "no route" });
  let k = 1, t = 0, stuck = 0, lx = 0, lz = 0, wasJ = false, done = false; const lvl0 = G.li;
  for (; t < 60 * 240 && !done; t++) {
    const L = G.lisa, here = Math.floor(L.x) + Math.floor(L.z) * W;
    // Take up the route again from wherever she actually is.
    const at = path.indexOf(here, Math.max(0, k - 3)); if (at >= 0) k = Math.max(k, at + 1);
    let aim = Math.min(k, path.length - 1); while (aim < path.length - 1 && spike(path[aim])) aim++;
    const tx = (path[aim] % W) + 0.5, tz = ((path[aim] / W) | 0) + 0.5, dx = tx - L.x, dz = tz - L.z, d = Math.hypot(dx, dz) || 1;
    G.cyaw = PI / 2; G.camHold = 99;
    const I = { mx: dz / d, mz: dx / d, jump: true, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false };
    stuck = Math.hypot(L.x - lx, L.z - lz) < 0.01 ? stuck + 1 : 0; lx = L.x; lz = L.z;
    const pit = spike(path[Math.min(k, path.length - 1)]) || spike(here);
    let want = (L.onGround && (stuck > 2 || (pit && d < 6))) || (!L.onGround && L.air > 0 && L.vy < 1 && (pit || stuck > 1));
    if (want && !wasJ) { I.jumpP = true; wasJ = true; } else wasJ = false;
    if (G.has.cloak && L.cloakCd <= 0 && G.ents.some((e) => e.type === "flame" && Math.hypot(e.x - L.x, e.z - L.z) < 2.2)) I.cloakP = true;
    if (G.prompt === "Go on") { done = true; break; }
    h.tick(I);
    if (G.li !== lvl0) break;
  }
  const L = G.lisa;
  return JSON.stringify({ lvl: lvl0, done, secs: Math.round(t / 60), route: path.length, reached: k, at: [+L.x.toFixed(1), +L.y.toFixed(1), +L.z.toFixed(1)] });
})()
