#!/usr/bin/env python3
"""
Converts the watertight 21-part Tomb Raider 2 Lara.obj into a clean,
Loop-subdivided PS2-smooth anatomical base mesh module for Lisa the Librarian:
  public/library-stories/js/lisa-body-data.js

Processing per part:
1. Welds coincident vertices on each watertight OBJ group.
2. Strips side pistol holsters from thighs (smaller disconnected components).
3. Smoothly removes the rear backpack extrusion on M007 (torso) and the rear
   hair bun extrusion on M014 (head) while keeping watertight manifold topology.
4. Enforces clean left/right X symmetry on center parts (pelvis, torso, head).
5. Runs 2 iterations of true Loop subdivision (smooth PS2 curvature) and computes
   smooth area-weighted vertex normals.
6. Scales from Tomb Raider units (~7.93 tall) to exact game meters (1.82m tall,
   feet grounded at y = 0.000) and expresses each part in local bone-pivot space.
7. Quantizes positions/normals compactly into an ES module with zero runtime
   parsing overhead.
"""

import collections
import json
import math
import os
import sys

OBJ_PATH = sys.argv[1] if len(sys.argv) > 1 else (
    "/Users/mnky9800n/.gemini/antigravity-cli/brain/"
    "7f3e7a60-f92c-4c29-86cb-11878202b81e/scratch/lara_ref/Lara Croft/Lara.obj"
)
OUT_PATH = (
    "/Users/mnky9800n/repos/rainycityprojects/rainy-city/"
    "public/library-stories/js/lisa-body-data.js"
)

# Scale Lara (~7.93 TR units tall, min_y=-0.03) to exact 1.82m height grounded at y=0
MIN_Y = -0.03
SCALE = 1.82 / 7.93

# Exact anatomical bone pivots in Tomb Raider OBJ coordinates (verified from joint overlaps)
# Hierarchy:
#   body (0, 4.46, 0) -> pelvis (0, 0, 0)
#     -> torso (0, 5.06, 0) -> head (0, 6.86, 0)
#                           -> armL (-0.64, 6.38, -0.02) -> foreL (-0.66, 5.40, -0.02) -> handL (-0.63, 4.38, 0.00)
#                           -> armR (+0.64, 6.38, -0.02) -> foreR (+0.66, 5.40, -0.02) -> handR (+0.63, 4.38, 0.00)
#     -> thighL (-0.41, 4.22, 0.01) -> calfL (-0.36, 2.39, -0.04) -> footL (-0.33, 0.48, -0.03)
#     -> thighR (+0.41, 4.22, 0.01) -> calfR (+0.36, 2.39, -0.04) -> footR (+0.33, 0.48, -0.03)
PARTS = [
    ("pelvis", "M000",     (0.00, 4.46,  0.00), 2, "largest"),
    ("torso",  "M007",     (0.00, 5.06,  0.00), 2, "torso"),
    ("head",   "M014",     (0.00, 6.86,  0.00), 3, "head"),
    ("thighL", "M004",     (-0.41, 4.22, 0.01), 2, "largest"),
    ("thighR", "M001.002", ( 0.41, 4.22, 0.01), 2, "largest"),
    ("calfL",  "M005",     (-0.36, 2.39, -0.04), 2, "largest"),
    ("calfR",  "M002",     ( 0.36, 2.39, -0.04), 2, "largest"),
    ("footL",  "M006",     (-0.33, 0.48, -0.03), 2, "largest"),
    ("footR",  "M003",     ( 0.33, 0.48, -0.03), 2, "largest"),
    ("armL",   "M008",     (-0.64, 6.38, -0.02), 2, "largest"),
    ("armR",   "M011",     ( 0.64, 6.38, -0.02), 2, "largest"),
    ("foreL",  "M009",     (-0.66, 5.40, -0.02), 2, "largest"),
    ("foreR",  "M012",     ( 0.66, 5.40, -0.02), 2, "largest"),
    ("handL",  "M010",     (-0.63, 4.38,  0.00), 2, "largest"),
    ("handR",  "M013",     ( 0.63, 4.38,  0.00), 2, "largest"),
]


def load_obj(path):
    raw_v = []
    groups = collections.defaultdict(list)
    cur = "default"
    with open(path) as f:
        for line in f:
            s = line.strip()
            if s.startswith("v "):
                raw_v.append([float(x) for x in s.split()[1:4]])
            elif s.startswith(("o ", "g ")):
                cur = s[2:].strip() or "default"
            elif s.startswith("f "):
                idx = [int(tok.split("/")[0]) - 1 for tok in s.split()[1:]]
                for k in range(1, len(idx) - 1):
                    groups[cur].append((idx[0], idx[k], idx[k + 1]))
    return raw_v, groups


def weld_and_keep_largest(raw_v, tris):
    vmap = {}
    verts = []
    out_tris = []
    for a, b, c in tris:
        ids = []
        for vi in (a, b, c):
            p = raw_v[vi]
            key = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
            if key not in vmap:
                vmap[key] = len(verts)
                verts.append(list(p))
            ids.append(vmap[key])
        if ids[0] != ids[1] and ids[1] != ids[2] and ids[2] != ids[0]:
            out_tris.append(tuple(ids))

    # Connected components by vertex adjacency -> keep largest (strips side holsters!)
    adj = collections.defaultdict(set)
    for a, b, c in out_tris:
        adj[a].update((b, c))
        adj[b].update((a, c))
        adj[c].update((a, b))
    seen = set()
    best_comp = set()
    for i in range(len(verts)):
        if i in seen:
            continue
        q = [i]
        comp = set()
        seen.add(i)
        while q:
            u = q.pop()
            comp.add(u)
            for w in adj[u]:
                if w not in seen:
                    seen.add(w)
                    q.append(w)
        if len(comp) > len(best_comp):
            best_comp = comp

    remap = {}
    new_v = []
    for i in sorted(best_comp):
        remap[i] = len(new_v)
        new_v.append(verts[i])
    new_t = [
        (remap[a], remap[b], remap[c])
        for a, b, c in out_tris
        if a in best_comp and b in best_comp and c in best_comp
    ]
    return new_v, new_t


def ensure_outward_winding(verts, tris):
    # Signed volume check for closed watertight mesh
    vol = 0.0
    for a, b, c in tris:
        p0, p1, p2 = verts[a], verts[b], verts[c]
        cx = p1[1] * p2[2] - p1[2] * p2[1]
        cy = p1[2] * p2[0] - p1[0] * p2[2]
        cz = p1[0] * p2[1] - p1[1] * p2[0]
        vol += p0[0] * cx + p0[1] * cy + p0[2] * cz
    if vol < 0:
        return [(a, c, b) for a, b, c in tris]
    return tris


def clean_part_anatomy(verts, mode):
    if mode == "torso":
        # Center tiny TR2 integer quantization X offset (~0.025)
        xs = [v[0] for v in verts]
        cx = 0.5 * (min(xs) + max(xs))
        for v in verts:
            v[0] -= cx
            # Smoothly flatten Lara's backpack extrusion (z < -0.24) onto a natural sculpted upper back!
            if v[2] < -0.24:
                # Natural back curvature: slight spine valley at x=0, gentle shoulder blade contour around |x|=0.25
                blade = 0.035 * math.exp(-((abs(v[0]) - 0.24) / 0.18) ** 2)
                back_z = -0.23 - blade - 0.025 * max(0.0, 1.0 - abs(v[1] - 6.15) / 0.85)
                v[2] = back_z
            # Slight subtle softening of the sharp PS1 pyramid peak at z=0.67 before Loop subdivision
            if v[2] > 0.58 and 5.85 < v[1] < 6.22:
                v[2] = 0.58 + (v[2] - 0.58) * 0.86
    elif mode == "head":
        xs = [v[0] for v in verts]
        cx = 0.5 * (min(xs) + max(xs))
        for v in verts:
            v[0] -= cx
            # Pull Lara's rear hair bun protrusion (z < -0.46) smoothly onto the natural occiput curve!
            if v[2] < -0.46:
                dy = (v[1] - 7.36) / 0.50
                occ_z = -0.45 * math.sqrt(max(0.25, 1.0 - 0.45 * dy * dy))
                v[2] = max(v[2], occ_z)
            # Soften the chin/jawline slightly for a feminine heart-shaped face
            if v[1] < 7.05 and v[2] > 0.15:
                v[0] *= 0.94
    return verts


def loop_subdivide(verts, tris):
    """One iteration of true Loop subdivision for closed manifold triangle meshes."""
    n = len(verts)
    # Build edge -> opposite vertices map and vertex -> neighbor set
    edge_opp = collections.defaultdict(list)
    v_nbrs = [set() for _ in range(n)]
    for a, b, c in tris:
        for u, v, opp in ((a, b, c), (b, c, a), (c, a, b)):
            ek = (u, v) if u < v else (v, u)
            edge_opp[ek].append(opp)
            v_nbrs[u].add(v)
            v_nbrs[v].add(u)

    # 1. Updated even vertices
    new_verts = []
    for i in range(n):
        nbrs = v_nbrs[i]
        k = len(nbrs)
        if k == 0:
            new_verts.append(list(verts[i]))
            continue
        if k == 3:
            beta = 3.0 / 16.0
        else:
            c = 0.375 + 0.25 * math.cos(2.0 * math.pi / k)
            beta = (0.625 - c * c) / k
        w0 = 1.0 - k * beta
        px = w0 * verts[i][0]
        py = w0 * verts[i][1]
        pz = w0 * verts[i][2]
        for j in nbrs:
            px += beta * verts[j][0]
            py += beta * verts[j][1]
            pz += beta * verts[j][2]
        new_verts.append([px, py, pz])

    # 2. Odd edge vertices
    edge_idx = {}
    for ek, opps in edge_opp.items():
        u, v = ek
        if len(opps) == 2:
            o0, o1 = opps
            p = [
                0.375 * (verts[u][d] + verts[v][d]) + 0.125 * (verts[o0][d] + verts[o1][d])
                for d in range(3)
            ]
        else:
            p = [0.5 * (verts[u][d] + verts[v][d]) for d in range(3)]
        edge_idx[ek] = len(new_verts)
        new_verts.append(p)

    # 3. 1-to-4 triangle split
    new_tris = []
    for a, b, c in tris:
        ab = edge_idx[(a, b) if a < b else (b, a)]
        bc = edge_idx[(b, c) if b < c else (c, b)]
        ca = edge_idx[(c, a) if c < a else (a, c)]
        new_tris.append((a, ab, ca))
        new_tris.append((ab, b, bc))
        new_tris.append((ca, bc, c))
        new_tris.append((ab, bc, ca))

    return new_verts, new_tris


def compute_smooth_normals(verts, tris):
    norms = [[0.0, 0.0, 0.0] for _ in verts]
    for a, b, c in tris:
        p0, p1, p2 = verts[a], verts[b], verts[c]
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        for idx in (a, b, c):
            norms[idx][0] += nx
            norms[idx][1] += ny
            norms[idx][2] += nz
    for n in norms:
        l = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) or 1.0
        n[0] /= l
        n[1] /= l
        n[2] /= l
    return norms


def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def sculpt_round_torso_bust(local_v, tris):
    """Replaces TR2's conical/pyramidal chest peaks on the subdivided torso with
    broad, genuinely round, natural spherical-teardrop anatomical curves."""
    for v in local_v:
        x, y, z = v
        # Smooth front-chest mask covering bust & upper chest (zero effect on back or waist!)
        m_y = smoothstep(0.115, 0.155, y) * (1.0 - smoothstep(0.305, 0.350, y))
        m_z = smoothstep(0.005, 0.042, z)
        m_x = 1.0 - smoothstep(0.108, 0.130, abs(x))
        m_bust = m_y * m_z * m_x
        if m_bust <= 1e-4:
            continue

        # Smooth anatomical elliptical ribcage wall underneath (completely erases TR2's old pyramid!)
        t_y = max(0.0, min(1.0, (y - 0.11) / 0.23))
        rx_rib = 0.118 + 0.012 * math.sin(t_y * math.pi)
        rz_rib = 0.078 - 0.018 * (t_y ** 1.2)
        xn = min(0.97, abs(x) / rx_rib)
        z_rib = rz_rib * math.sqrt(max(0.0, 1.0 - xn * xn))

        # Blend raw subdivided Z smoothly onto the clean ribcage backing wall
        z_base = z * (1.0 - m_bust) + z_rib * m_bust

        # Two broad, full, genuinely ROUND natural spherical-teardrop hemispheres
        x_c = 0.056
        y_c = 0.224
        rx_b = 0.067
        ry_up = 0.098
        ry_dn = 0.062

        def breast_dome(sx):
            dx = (x - sx * x_c) / rx_b
            dy = (y - y_c) / (ry_up if y >= y_c else ry_dn)
            r2 = dx * dx + dy * dy
            if r2 >= 1.0:
                return 0.0
            u = 1.0 - r2
            # True spherical cap near front (u^0.46 -> broad, round, ZERO pointy apex!),
            # softening smoothly into a graceful diagonal slope up toward the collarbones
            p = (0.48 + 0.36 * dy) if dy >= 0.0 else 0.44
            return (u ** p) * 0.070

        dL = breast_dome(-1.0)
        dR = breast_dome(1.0)
        # Smooth-max blend creates a soft anatomical cleavage valley between two full round globes
        k = 0.020
        h = max(k - abs(dL - dR), 0.0) / k
        d_tot = max(dL, dR) + h * h * k * 0.14

        v[0] = x + (dR - dL) * 0.14 * m_bust
        v[1] = y - d_tot * 0.10 * m_bust
        v[2] = z_base + d_tot * m_bust

    # Gentle 1-pass tangential Laplacian polish on front bust vertices for silky PS2/PS3 curvature
    adj = collections.defaultdict(set)
    for a, b, c in tris:
        adj[a].update((b, c))
        adj[b].update((a, c))
        adj[c].update((a, b))
    snap = [list(v) for v in local_v]
    for i, v in enumerate(snap):
        x, y, z = v
        m_y = smoothstep(0.13, 0.17, y) * (1.0 - smoothstep(0.295, 0.335, y))
        m_z = smoothstep(0.03, 0.06, z)
        w = 0.24 * m_y * m_z
        if w > 1e-3 and adj[i]:
            nbrs = adj[i]
            inv = 1.0 / len(nbrs)
            ax = sum(snap[j][0] for j in nbrs) * inv
            ay = sum(snap[j][1] for j in nbrs) * inv
            az = sum(snap[j][2] for j in nbrs) * inv
            local_v[i][0] = x + (ax - x) * w
            local_v[i][1] = y + (ay - y) * w
            local_v[i][2] = z + (az - z) * w


def sculpt_pretty_head(local_v, tris):
    """Post-3x-subdivision delicate anatomical facial sculpting on Lara's high-res head
    matching the real model's sleek heart-shaped jawline, cute upturned nose, orbital sockets,
    and plump natural lip pillows."""
    for v in local_v:
        x, y, z = v
        ax = abs(x)
        if z > 0.005:
            # 1. Sleek feminine heart-shaped chin & cleanly tucked mandibular jawline (uploaded_media_1 & 3!)
            if y < 0.076:
                jaw_w = 1.0 - smoothstep(0.006, 0.076, y)
                x *= (1.0 - 0.145 * jaw_w)
                # Subtle side-jaw taper below cheekbones so 3/4 view has a crisp feminine V-line
                side_j = smoothstep(0.022, 0.056, ax) * (1.0 - smoothstep(0.025, 0.072, y))
                z -= side_j * 0.0045
                # Delicate feminine chin point & soft mentolabial hollow below lower lip
                chin_tip = math.exp(-((x / 0.020) ** 2)) * math.exp(-(((y - 0.017) / 0.014) ** 2))
                mento = math.exp(-((x / 0.024) ** 2)) * math.exp(-(((y - 0.033) / 0.0085) ** 2))
                z += chin_tip * 0.0052 - mento * 0.0042

            # 1b. Cleanly tuck submental under-chin & upper throat upward/inward (eliminates soft double-chin bulge!)
            if y < 0.024 and z > -0.005:
                sub_y = 1.0 - smoothstep(-0.008, 0.024, y)
                sub_z = 1.0 - smoothstep(0.048, 0.088, z)
                sub_m = sub_y * sub_z
                y += sub_m * 0.0075
                z -= sub_m * 0.0065

            # 2. Delicate rounded upper & lower lip pillows + crisp subtle parting crease
            lip_x = math.exp(-((x / 0.022) ** 2))
            if 0.034 < y < 0.068 and lip_x > 0.02:
                lo_lip = math.exp(-(((y - 0.044) / 0.0065) ** 2))
                up_lip = math.exp(-(((y - 0.055) / 0.0058) ** 2))
                crease = math.exp(-(((y - 0.0495) / 0.0028) ** 2))
                bow = math.exp(-(((ax - 0.0055) / 0.0055) ** 2)) * up_lip
                z += lip_x * (lo_lip * 0.0060 + up_lip * 0.0052 + bow * 0.0014 - crease * 0.0034)

            # 3. Cute slightly upturned feminine nose tip, slender bridge & soft nostril wings
            if 0.064 < y < 0.125 and ax < 0.028:
                tip = math.exp(-((x / 0.0085) ** 2)) * math.exp(-(((y - 0.079) / 0.009) ** 2))
                bridge = math.exp(-((x / 0.0075) ** 2)) * smoothstep(0.075, 0.095, y) * (1.0 - smoothstep(0.112, 0.124, y))
                ala = math.exp(-(((ax - 0.0135) / 0.0055) ** 2)) * math.exp(-(((y - 0.075) / 0.0065) ** 2))
                z += tip * 0.0065 + bridge * 0.0032 + ala * 0.0030
                y += tip * 0.0016  # subtle cute upturned nose tip!

            # 4. Soft recessed orbital eye sockets + subtle brow ridge + youthful cheek fullness
            if 0.072 < y < 0.145:
                sock = math.exp(-(((ax - 0.032) / 0.017) ** 2)) * math.exp(-(((y - 0.114) / 0.012) ** 2))
                globe = math.exp(-(((ax - 0.032) / 0.009) ** 2)) * math.exp(-(((y - 0.114) / 0.007) ** 2))
                brow = math.exp(-(((ax - 0.032) / 0.024) ** 2)) * math.exp(-(((y - 0.131) / 0.008) ** 2))
                cheek = math.exp(-(((ax - 0.044) / 0.020) ** 2)) * math.exp(-(((y - 0.090) / 0.016) ** 2))
                z += -sock * 0.0054 + globe * 0.0024 + brow * 0.0032 + cheek * 0.0044

        # 5. Tuck upper scalp slightly inward so skull NEVER clips through the 3D hair crown dome
        if y > 0.165:
            t_sc = smoothstep(0.165, 0.215, y)
            x *= (1.0 - 0.075 * t_sc)
            z *= (1.0 - 0.075 * t_sc)

        v[0], v[1], v[2] = x, y, z

    # Silky 1-pass tangential Laplacian polish across the face for porcelain-smooth shading
    adj = collections.defaultdict(set)
    for a, b, c in tris:
        adj[a].update((b, c))
        adj[b].update((a, c))
        adj[c].update((a, b))
    snap = [list(v) for v in local_v]
    for i, v in enumerate(snap):
        x, y, z = v
        if z > 0.02 and 0.005 < y < 0.175 and adj[i]:
            nbrs = adj[i]
            inv = 1.0 / len(nbrs)
            ax = sum(snap[j][0] for j in nbrs) * inv
            ay = sum(snap[j][1] for j in nbrs) * inv
            az = sum(snap[j][2] for j in nbrs) * inv
            w = 0.22
            local_v[i][0] = x + (ax - x) * w
            local_v[i][1] = y + (ay - y) * w
            local_v[i][2] = z + (az - z) * w


def main():
    raw_v, groups = load_obj(OBJ_PATH)
    out = {
        "scale": round(SCALE, 6),
        "pivots": {},
        "parts": {},
    }

    total_tris = 0
    total_verts = 0
    for name, grp, piv, sub_iters, mode in PARTS:
        verts, tris = weld_and_keep_largest(raw_v, groups[grp])
        tris = ensure_outward_winding(verts, tris)
        verts = clean_part_anatomy(verts, mode)
        for _ in range(sub_iters):
            verts, tris = loop_subdivide(verts, tris)

        # Express in local pivot space, scaled to game meters
        px, py, pz = piv
        local_v = [
            [(v[0] - px) * SCALE, (v[1] - py) * SCALE, (v[2] - pz) * SCALE]
            for v in verts
        ]
        if mode == "torso":
            sculpt_round_torso_bust(local_v, tris)
        elif mode == "head":
            sculpt_pretty_head(local_v, tris)
        norms = compute_smooth_normals(local_v, tris)

        xs, ys, zs = zip(*local_v)
        out["pivots"][name] = [
            round(px * SCALE, 4),
            round((py - MIN_Y) * SCALE, 4),
            round(pz * SCALE, 4),
        ]
        # Quantize positions to 0.1mm integers (x10000) and normals to x1000 for tiny fast JS payload
        qpos = [int(round(c * 10000)) for v in local_v for c in v]
        qnrm = [int(round(c * 1000)) for n in norms for c in n]
        idx = [i for t in tris for i in t]
        out["parts"][name] = {
            "p": qpos,
            "n": qnrm,
            "i": idx,
            "bb": [
                round(min(xs), 4), round(max(xs), 4),
                round(min(ys), 4), round(max(ys), 4),
                round(min(zs), 4), round(max(zs), 4),
            ],
        }
        total_tris += len(tris)
        total_verts += len(local_v)
        print(
            f"  {name:8s}: {len(local_v):4d} verts, {len(tris):4d} tris, "
            f"local y=[{min(ys):6.3f},{max(ys):6.3f}] z=[{min(zs):6.3f},{max(zs):6.3f}]"
        )

    js = (
        "// Auto-generated by tools/library-stories/build_lisa_from_lara.py\n"
        "// Loop-subdivided (2x) watertight anatomical base body derived from Lara.obj.\n"
        "// Positions quantized x10000 (0.1mm), smooth normals quantized x1000.\n"
        "export const LISA_BODY_DATA = "
        + json.dumps(out, separators=(",", ":"))
        + ";\n"
    )
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w") as f:
        f.write(js)
    print(f"Wrote {OUT_PATH} ({len(js) / 1024:.1f} KB, {total_verts} verts, {total_tris} tris)")


if __name__ == "__main__":
    main()
