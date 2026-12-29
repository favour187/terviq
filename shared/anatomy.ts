export type Vec3 = [number, number, number];

export interface BodyRegion { id: string; label: string; anchor: Vec3 }
export interface Organ { id: string; label: string; region: string; file: string; at: Vec3; size: number }

export const BODY_REGIONS_3D: BodyRegion[] = [
  { id: "head", label: "Head", anchor: [0, 1.55, 0.05] },
  { id: "throat", label: "Throat / neck", anchor: [0, 1.38, 0.05] },
  { id: "chest", label: "Chest", anchor: [0, 1.22, 0.1] },
  { id: "abdomen", label: "Stomach / abdomen", anchor: [0, 1.0, 0.1] },
  { id: "back", label: "Back", anchor: [0, 1.12, -0.12] },
  { id: "left_arm", label: "Left arm", anchor: [0.42, 1.0, 0] },
  { id: "right_arm", label: "Right arm", anchor: [-0.42, 1.0, 0] },
  { id: "left_leg", label: "Left leg", anchor: [0.12, 0.45, 0] },
  { id: "right_leg", label: "Right leg", anchor: [-0.12, 0.45, 0] },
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

export function regionAt(x: number, y: number, z: number): string {
  if (Math.abs(x) > 0.2 && y > 0.8 && y < 1.42) return x > 0 ? "left_arm" : "right_arm";
  if (y > 1.45) return "head";
  if (y > 1.33) return "throat";
  if (y > 0.88) return z < -0.04 ? "back" : y > 1.12 ? "chest" : "abdomen";
  return x >= 0 ? "left_leg" : "right_leg";
}
