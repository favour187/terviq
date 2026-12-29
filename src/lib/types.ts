import type { Role } from "../../shared/types";
export type { Facility, MatchResult, MatchFactor, CommunicationSummary, Role, Service, PriceItem, Accessibility } from "../../shared/types";

export interface SessionUser { id: string; email: string; name: string; role: Role; facilityId: string | null; isDemo: boolean; }

export interface Profile {
  communication: { preferred?: string[]; notes?: string };
  accessibility: { wheelchair?: boolean; lowVision?: boolean; signLanguage?: boolean; needsCompanion?: boolean };
  health: { summary?: string; allergies?: string; medications?: string };
  emergency: { name?: string; phone?: string; relationship?: string };
  languages: string[];
  budgetNgn: number | null;
  location: { lat: number; lng: number } | null;
  updatedAt: string;
}
