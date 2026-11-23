// Run with ./shoot -e on ?lvl=N&all=1. Walks a place in the real simulation:
// in a wing, from the door to the magic item and back out; in the Main
// Library, from the front door to each way out in turn. It finds a route over
// the floor plan, then steers Lisa along it, jumping ledges and hazards and
// cloaking through fire.
(async () => {
  const h = window.hex, G = h.G, m = G.L.map, W = m.w, D = m.d, PI = Math.PI;
  for (const o of m.objs) if (o.t === "door") G.flags.add(o.flag);
  G.ui.dialog = () => {}; G.ui.puzzle = () => {}; G.ui.toast = () => {}; G.god = true;
  G.ents.forEach((e) => { if (e.type === "brute") { e.dead = true; G.flags.add(e.flag); } });
  const hazard = (i) => G.grid[(i % W) + W * (((i / W) | 0) + D * m.cf[i])] === 4;
  const cellOf = (o) => Math.floor(o.x + 0.5) + Math.floor(o.z) * W;
  // Fire cannot be crossed until she has the cloak.
  const fire = new Set(); for (const o of m.objs) if (o.t === "flame") for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) fire.add(Math.round(o.x - 1) + i + (Math.round(o.z - 1.5) + k) * W);
  const route = (from, goal) => {
    // Shortest way, with hazards made expensive so they are crossed only where they must be.
    const dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1), open = [from]; dist[from] = 0;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (dist[open[k]] < dist[open[bi]]) bi = k;
      const i = open.splice(bi, 1)[0], x = i % W, z = (i / W) | 0;
      if (i === goal) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = x + dx + (z + dz) * W;
        if (m.cf[j] < 0 || (!G.has.cloak && fire.has(j)) || m.cf[j] - m.cf[i] > 3 || Math.min(m.cc[i], m.cc[j]) - Math.max(m.cf[i], m.cf[j]) < 2) continue;
        const c = dist[i] + (hazard(j) ? 40 : 1) + (m.cf[j] > m.cf[i] + 1 ? 6 : 0);
        if (c < dist[j]) { dist[j] = c; prev[j] = i; open.push(j); }
      }
    }
    const path = []; for (let i = goal; i >= 0; i = prev[i]) path.unshift(i);
    return path[0] === from ? path : null;
  };
  let t = 0;
  const walk = (goal, done) => {
    let path = route(Math.floor(G.lisa.x) + Math.floor(G.lisa.z) * W, goal), k = 1, stuck = 0, lx = 0, lz = 0, wasJ = false, replans = 0;
    if (!path) return "no route";
    for (const t0 = t; t - t0 < 60 * 240; t++) {
      const L = G.lisa, here = Math.floor(L.x) + Math.floor(L.z) * W;
      if (done(L)) return "ok";
      const at = path.indexOf(here, Math.max(0, k - 4)); if (at >= 0) k = Math.max(k, at + 1);
      // Knocked off the route, or dropped somewhere else: work it out again from here.
      else if (L.onGround && m.cf[here] >= 0 && replans < 40 && !path.includes(here)) { const p = route(here, goal); if (p) { path = p; k = 1; replans++; } }
      let aim = Math.min(k + 1, path.length - 1); while (aim < path.length - 1 && hazard(path[aim])) aim++;
      const tx = (path[aim] % W) + 0.5, tz = ((path[aim] / W) | 0) + 0.5, dx = tx - L.x, dz = tz - L.z, d = Math.hypot(dx, dz) || 1;
      G.cyaw = PI / 2; G.camHold = 99;
      const I = { mx: dz / d, mz: dx / d, jump: true, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false };
      stuck = Math.hypot(L.x - lx, L.z - lz) < 0.01 ? stuck + 1 : 0; lx = L.x; lz = L.z;
      const pit = hazard(path[Math.min(k, path.length - 1)]) || hazard(here);
      const want = (L.onGround && (stuck > 2 || (pit && d < 6))) || (!L.onGround && L.air > 0 && L.vy < 1 && (pit || stuck > 1));
      if (want && !wasJ) { I.jumpP = true; wasJ = true; } else wasJ = false;
      // Fire: wait for the cloak, then go through under it.
      if (G.ents.some((e) => e.type === "flame" && Math.hypot(e.x - L.x, e.z - L.z) < 3.6) && L.cloakT <= 0) { if (L.cloakCd <= 0) I.cloakP = true; else { I.mx = 0; I.mz = 0; } }
      h.tick(I);
    }
    return "timed out at " + [Math.round(G.lisa.x), Math.round(G.lisa.y), Math.round(G.lisa.z)];
  };
  const out = { place: G.L.name, legs: [] }, near = (o) => (L) => Math.hypot(L.x - (o.x + 0.5), L.z - o.z) < 1.6 && Math.abs(L.y - o.f) < 1.5;
  const item = m.objs.find((o) => o.t === "item"), exits = m.objs.filter((o) => o.t === "exit").sort((a, b) => a.to - b.to);
  // She does not have this place's item until she has walked to it.
  if (item) { G.has[item.id] = false; out.legs.push(["item", walk(cellOf(item), near(item))]); G.has[item.id] = true; }
  for (const e of exits) out.legs.push(["exit>" + e.to, walk(cellOf(e), near(e))]);
  out.secs = Math.round(t / 60);
  return JSON.stringify(out);
})()
