export type Vec3 = [number, number, number];

export interface BodyRegion { id: string; label: string; anchor: Vec3 }
export interface Organ { id: string; label: string; region: string; file: string; at: Vec3; size: number }

export const BODY_REGIONS_3D: BodyRegion[] = [
  { id: "head", label: "Head", anchor: [0, 1.6, -0.04] },
  { id: "eyes", label: "Eyes", anchor: [0, 1.6, 0.11] },
  { id: "ears", label: "Ears", anchor: [0.1, 1.55, 0] },
  { id: "teeth", label: "Teeth / mouth", anchor: [0, 1.5, 0.12] },
  { id: "throat", label: "Throat / neck", anchor: [0, 1.4, 0.05] },
  { id: "chest", label: "Chest", anchor: [0, 1.25, 0.12] },
  { id: "abdomen", label: "Stomach / abdomen", anchor: [0, 1.04, 0.12] },
  { id: "pelvis", label: "Hips / groin", anchor: [0, 0.86, 0.1] },
  { id: "back", label: "Back", anchor: [0, 1.12, -0.12] },
  { id: "left_arm", label: "Left arm", anchor: [0.24, 1.15, 0] },
  { id: "right_arm", label: "Right arm", anchor: [-0.24, 1.15, 0] },
  { id: "left_hand", label: "Left hand", anchor: [0.27, 0.74, 0] },
  { id: "right_hand", label: "Right hand", anchor: [-0.27, 0.74, 0] },
  { id: "left_leg", label: "Left leg", anchor: [0.1, 0.45, 0] },
  { id: "right_leg", label: "Right leg", anchor: [-0.1, 0.45, 0] },
  { id: "left_foot", label: "Left foot", anchor: [0.1, 0.05, 0.05] },
  { id: "right_foot", label: "Right foot", anchor: [-0.1, 0.05, 0.05] },
];

export const ORGANS: Organ[] = [
  { id: "brain", label: "Brain", region: "head", file: "brain", at: [0, 1.6, 0.01], size: 0.17 },
  { id: "heart", label: "Heart", region: "chest", file: "heart", at: [0.04, 1.25, 0.07], size: 0.14 },
  { id: "lungs", label: "Lungs", region: "chest", file: "lungs", at: [0, 1.27, 0], size: 0.36 },
  { id: "liver", label: "Liver", region: "abdomen", file: "liver", at: [-0.1, 1.08, 0.05], size: 0.2 },
  { id: "stomach", label: "Stomach", region: "abdomen", file: "stomach", at: [0.08, 1.06, 0.05], size: 0.2 },
  { id: "kidneys", label: "Kidneys", region: "back", file: "kidneys", at: [0, 1.02, -0.06], size: 0.2 },
  { id: "intestines", label: "Intestines", region: "abdomen", file: "intestines", at: [0, 0.9, 0.04], size: 0.3 },
];

export const ORGAN_IDS = ORGANS.map((o) => o.id);

export function partLabel(id: string): string {
  return BODY_REGIONS_3D.find((r) => r.id === id)?.label ?? ORGANS.find((o) => o.id === id)?.label ?? id;
}

// Maps a point on the body model (local units, about 1.7 tall, feet at 0, front at +z) to a named region.
// Every part of the body resolves to one region, so every visible part can be tapped.
export function regionAt(x: number, y: number, z: number): string {
  const ax = Math.abs(x);
  const left = x >= 0;
  if (y < 0.08) return left ? "left_foot" : "right_foot";
  if (ax > 0.2 && y < 0.8) return left ? "left_hand" : "right_hand";
  if (ax > 0.2 && y <= 1.45) return left ? "left_arm" : "right_arm";
  if (y > 1.47 && y < 1.53 && z > 0.04 && ax < 0.06) return "teeth";
  if (y > 1.52) {
    if (z > 0.04 && y > 1.56 && y < 1.68 && ax < 0.09) return "eyes";
    if (ax > 0.07 && y > 1.5 && y < 1.64 && ax < 0.16) return "ears";
    return "head";
  }
  if (y > 1.36) return "throat";
  if (y > 0.92) return z < -0.04 ? "back" : y > 1.12 ? "chest" : "abdomen";
  if (y >= 0.8) return z < -0.04 ? "back" : "pelvis";
  return left ? "left_leg" : "right_leg";
}
