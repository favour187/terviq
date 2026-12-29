// Loads the real Abuja facility dataset (OpenStreetMap, ODbL) for the API and client.
// Adding a city: drop another JSON file that matches the same shape and register it here.
import abuja from "./abuja-facilities.json";
import type { Facility } from "../types";

export interface FacilityDataset {
  meta: { city: string; country: string; source: string; retrieved: string; count: number; note: string };
  facilities: Facility[];
}

export const DATASETS: FacilityDataset[] = [abuja as unknown as FacilityDataset];

export const ALL_FACILITIES: Facility[] = DATASETS.flatMap((d) => d.facilities);
