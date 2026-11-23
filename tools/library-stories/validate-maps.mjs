// Checks every floor plan without a browser: that the exit can be reached
// once every seal is broken, that it cannot be reached while any one seal
// still holds, and that nothing is walled off from the start.
//
//   node tools/library-stories/validate-maps.mjs
import { LEVELS } from "../../public/library-stories/js/world.js";

for (const make of LEVELS) {
  const L = make(), m = L.map;
  if (!m.cf) { console.log(L.name, "(open arena, not checked)"); continue; }
  const W = m.w, D = m.d, doors = m.objs.filter((o) => o.t === "door"), flags = [...new Set(doors.map((o) => o.flag))];
  const start = m.objs.find((o) => o.t === "start"), exit = m.objs.find((o) => o.t === "exit");
  const reach = (open) => {
    const shut = new Set(doors.filter((o) => !open.has(o.flag)).map((o) => o.x + Math.floor(o.z) * W));
    const seen = new Uint8Array(W * D), q = [start.x + Math.floor(start.z) * W]; seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop(), x = i % W, z = (i / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = x + dx + (z + dz) * W;
        // She can climb three blocks with both jumps and drop any distance.
        if (seen[j] || m.cf[j] < 0 || shut.has(j) || m.cf[j] - m.cf[i] > 3 || Math.min(m.cc[i], m.cc[j]) - Math.max(m.cf[i], m.cf[j]) < 2) continue;
        seen[j] = 1; q.push(j);
      }
    }
    return seen;
  };
  const cell = (o) => o.x + Math.floor(o.z) * W, all = reach(new Set(flags)), out = [];
  if (!all[cell(exit)]) out.push("EXIT UNREACHABLE");
  for (const f of flags) if (reach(new Set(flags.filter((g) => g !== f)))[cell(exit)]) out.push(`exit reachable without '${f}'`);
  for (const o of m.objs) if (!all[cell(o)] && o.t !== "sw") out.push(`${o.t} at ${o.x},${Math.floor(o.z)} cut off`);
  let dead = 0; for (let i = 0; i < W * D; i++) if (m.cf[i] >= 0 && !all[i]) dead++;
  if (dead) out.push(`${dead} open squares cut off`);
  console.log(L.name, `${W}x${D}`, "seals:", flags.join(" "), out.length ? "\n  " + out.join("\n  ") : "ok");
}
