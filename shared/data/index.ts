import abuja from "./abuja-facilities.json";
import type { Facility } from "../types";

export interface FacilityDataset {
  meta: { city: string; country: string; source: string; retrieved: string; count: number; note: string };
  facilities: Facility[];
}

export const DATASETS: FacilityDataset[] = [abuja as unknown as FacilityDataset];

export const ALL_FACILITIES: Facility[] = DATASETS.flatMap((d) => d.facilities);
