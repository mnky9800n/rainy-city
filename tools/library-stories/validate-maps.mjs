// Checks every floor plan without a browser. With every seal broken, every
// thing in the place must be reachable from where Lisa comes in. Then each
// seal is closed in turn, to show what it really guards, and all the hidden
// doors are closed together, to show nothing needed lies behind one.
//
//   node tools/library-stories/validate-maps.mjs
import { LEVELS, SC, DECO } from "../../public/library-stories/js/world.js";

let bad = 0;
for (const make of LEVELS) {
  const L = make(), m = L.map;
  if (!m.cf) { console.log(L.name, "(open arena, not checked)"); continue; }
  const W = m.w, D = m.d, cell = (o) => Math.floor(o.x + (o.w ? 0 : 0.5)) + Math.floor(o.z) * W;
  // The block columns a seal, a hidden door or a fire stands in.
  const cols = (o) => { const X = o.t === "flame" ? Math.round(o.x - 1) : o.x, Z = o.t === "flame" ? Math.round(o.z - 1.5) : o.z0, out = []; for (let k = 0; k < SC; k++) for (let i = 0; i < SC; i++) out.push(X + i + (Z + k) * W); return out; };
  const blocks = m.objs.filter((o) => o.t === "door" || o.t === "secret" || o.t === "flame").map((o) => ({ flag: o.t === "flame" ? "has_cloak" : o.flag, secret: o.t === "secret", cols: cols(o) }));
  const flags = [...new Set(blocks.map((b) => b.flag))], seals = [...new Set(blocks.filter((b) => !b.secret).map((b) => b.flag))];
  const start = m.objs.find((o) => o.t === "start") || m.objs.find((o) => o.t === "exit");
  const reach = (open) => {
    const shut = new Set(); for (const b of blocks) if (!open.has(b.flag)) for (const c of b.cols) shut.add(c);
    const seen = new Uint8Array(W * D), q = [cell(start)]; seen[q[0]] = 1;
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
  const things = m.objs.filter((o) => !DECO[o.t] && o.t !== "door" && o.t !== "secret" && o.t !== "flame" && o.t !== "hint");
  const name = (o) => `${o.t}${o.id ? ":" + o.id : o.to !== undefined ? ">" + o.to : ""}`;
  const lost = (seen) => things.filter((o) => !seen[cell(o)]);
  const out = [], all = reach(new Set(flags));
  for (const o of lost(all)) { out.push(`  CUT OFF even with everything open: ${name(o)} at ${Math.floor(o.x / SC)},${Math.floor(o.z / SC)}`); bad++; }
  // A seal that opens to an item found in this very place is shut until she
  // has it, so it stays shut while the other seals are tested, and the item
  // must be reachable without it.
  const own = new Set(m.objs.filter((o) => o.t === "item").map((o) => "has_" + o.id));
  if (own.size && lost(reach(new Set(flags.filter((g) => !own.has(g))))).some((o) => o.t === "item")) { out.push("  the item here is behind its own seal"); bad++; }
  for (const f of seals) {
    if (own.has(f)) continue;
    const l = lost(reach(new Set(flags.filter((g) => g !== f && !own.has(g))))).filter((o) => o.t === "item" || o.t === "exit" || o.t === "puzzle" || o.t === "brute");
    if (!l.length) { out.push(`  seal '${f}' guards nothing`); bad++; } else out.push(`  '${f}' guards ${l.map(name).join(" ")}`);
  }
  const hidden = lost(reach(new Set(seals)));
  if (hidden.some((o) => o.t === "item" || o.t === "exit" || o.t === "puzzle" || o.t === "note" || o.t === "check")) { out.push("  something needed is behind a hidden door"); bad++; }
  out.push(`  hidden rooms: ${m.secrets}, holding ${hidden.map(name).join(" ") || "nothing"}`);
  console.log(`${L.name} ${W}x${D}\n${out.join("\n")}`);
}
console.log(bad ? `${bad} PROBLEMS` : "all good");
process.exit(bad ? 1 : 0);
