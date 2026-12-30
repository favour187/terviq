"""Generates the four body figures used by the 3D map: male/female x fair/dark.
Units are millimetres, height about 1750, feet at y=0, front at +z. The app scales by 0.001 and taps are
mapped by shared/anatomy.ts regionAt(). Output: public/models/body_<sex>_<tone>.glb
Run: python3 scripts/models/generate_bodies.py"""
import math, os
import numpy as np
import trimesh

N = 40  # segments around each loft
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "models")

def loft(profile, fn=None):
    """profile: list of (y, cx, cz, a, b). Rings are ellipses in the xz plane at each height."""
    rings = []
    for y, cx, cz, a, b in profile:
        th = np.linspace(0, 2 * math.pi, N, endpoint=False)
        rings.append(np.stack([cx + a * np.cos(th), np.full(N, y), cz + b * np.sin(th)], axis=1))
    verts = np.concatenate(rings, axis=0)
    faces = []
    for r in range(len(rings) - 1):
        for i in range(N):
            a0 = r * N + i; a1 = r * N + (i + 1) % N
            b0 = (r + 1) * N + i; b1 = (r + 1) * N + (i + 1) % N
            faces.append([a0, b0, a1]); faces.append([a1, b0, b1])
    return trimesh.Trimesh(vertices=verts, faces=np.array(faces), process=False)

def ellipsoid(cy, ry, cx, cz, rx, rz, steps=18):
    prof = []
    for k in range(steps + 1):
        t = -1 + 2 * k / steps
        s = math.sqrt(max(0.0, 1 - t * t))
        prof.append((cy + ry * t, cx, cz, rx * s, rz * s))
    return loft(prof)

def figure(sex):
    f = sex == "female"
    parts = []
    # Torso: profile of width (a) and depth (b) by height.
    if f:
        torso = [(880, 0, 0, 100, 105), (940, 0, 0, 185, 130), (1010, 0, 0, 165, 120), (1090, 0, 0, 125, 95),
                 (1200, 0, 0, 165, 120), (1260, 0, 0, 170, 125), (1340, 0, 0, 190, 110), (1400, 0, 0, 180, 95), (1440, 0, 0, 80, 65)]
        parts.append(ellipsoid(1230, 62, 80, 112, 68, 68))
        parts.append(ellipsoid(1230, 62, -80, 112, 68, 68))
        arm_r, thigh_r = 44, 88
    else:
        torso = [(880, 0, 0, 95, 100), (930, 0, 0, 175, 115), (1000, 0, 0, 160, 110), (1080, 0, 0, 140, 100),
                 (1180, 0, 0, 165, 110), (1260, 0, 0, 185, 118), (1340, 0, 0, 200, 112), (1400, 0, 0, 195, 100), (1440, 0, 0, 90, 70)]
        arm_r, thigh_r = 50, 84
    parts.append(loft(torso))
    # Neck and head (head ellipsoid sits above the neck)
    parts.append(loft([(1420, 0, 0, 58, 50), (1470, 0, 0, 52, 46), (1530, 0, 0, 50, 46)]))
    parts.append(ellipsoid(1625, 122, 0, 6, 90, 108))
    # Arms: left = +x, right = -x. Upper arm, forearm, hand.
    for s in (1, -1):
        parts.append(loft([(1400, s * 230, 0, arm_r, arm_r), (1250, s * 245, 0, arm_r, arm_r), (1110, s * 262, 0, arm_r - 6, arm_r - 6),
                           (1000, s * 272, 0, arm_r - 10, arm_r - 10), (800, s * 282, 0, 34, 34)]))
        parts.append(ellipsoid(735, 62, s * 290, 8, 36, 46))
    # Legs: thigh, knee, shin, foot. Left = +x.
    for s in (1, -1):
        parts.append(loft([(930, s * 95, 0, thigh_r + 6, thigh_r + 6), (800, s * 100, 0, thigh_r, thigh_r), (650, s * 102, 0, 74, 74),
                           (500, s * 100, 0, 58, 58), (330, s * 100, 0, 52, 52), (120, s * 100, 0, 40, 40), (90, s * 100, 0, 36, 36)]))
        parts.append(ellipsoid(45, 45, s * 100, 60, 48, 125))
    return trimesh.util.concatenate(parts)

TONES = {"fair": [241, 199, 165, 255], "dark": [141, 85, 36, 255]}

def main():
    os.makedirs(OUT, exist_ok=True)
    for sex in ("male", "female"):
        base = figure(sex)
        for tone, rgba in TONES.items():
            m = base.copy()
            m.visual = trimesh.visual.ColorVisuals(vertex_colors=np.tile(np.array(rgba, dtype=np.uint8), (len(m.vertices), 1)))
            path = os.path.join(OUT, f"body_{sex}_{tone}.glb")
            m.export(path, file_type="glb")
            b = m.bounds
            print(path, "vertices", len(m.vertices), "min", np.round(b[0]), "max", np.round(b[1]))

if __name__ == "__main__":
    main()
