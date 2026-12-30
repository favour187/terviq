import { describe, expect, it } from "vitest";
import { BODY_REGIONS_3D, regionAt } from "../../shared/anatomy";
import { BODY_REGIONS } from "../../shared/catalog";

// Sweep the body volume. Every named region must be reachable by a tap.
describe("3D body map touch coverage", () => {
  it("every 3D region can be hit by some point on the model", () => {
    const hit = new Set<string>();
    for (let x = -0.3; x <= 0.3; x += 0.01)
      for (let y = 0.01; y <= 1.72; y += 0.01)
        for (let z = -0.16; z <= 0.16; z += 0.01) hit.add(regionAt(x, y, z));
    const missing = BODY_REGIONS_3D.map((r) => r.id).filter((id) => !hit.has(id));
    expect(missing).toEqual([]);
  });

  it("returns only known region ids", () => {
    const ids = new Set(BODY_REGIONS_3D.map((r) => r.id));
    for (let x = -0.3; x <= 0.3; x += 0.05)
      for (let y = 0.01; y <= 1.72; y += 0.05)
        for (let z = -0.16; z <= 0.16; z += 0.05) expect(ids.has(regionAt(x, y, z))).toBe(true);
  });

  it("the list used by the picture board includes every 3D region", () => {
    const listed = new Set(BODY_REGIONS.map((r) => r.id));
    const missing = BODY_REGIONS_3D.map((r) => r.id).filter((id) => !listed.has(id));
    expect(missing).toEqual([]);
  });
});
