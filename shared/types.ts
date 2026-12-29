// Shared domain types used by both the Worker API and the React client.

export type Role = "patient" | "caregiver" | "provider" | "facility_admin" | "platform_admin";

export const ROLES: Role[] = ["patient", "caregiver", "provider", "facility_admin", "platform_admin"];

export type Tri = "full" | "partial" | "none" | "unknown";

export type Provenance = "osm" | "inferred" | "facility-confirmed" | "none" | "unknown";

export interface Service {
  code: string;
  name?: string;
  category?: string;
  available: boolean;
  waitDays?: number | null;
  /** "inferred" = derived from facility name/type, not confirmed by the facility. */
  source: Provenance;
}

export interface PriceItem {
  serviceCode: string;
  serviceName: string;
  amountNgn: number;
  kind: "verified" | "estimate";
  note: string;
  updatedAt: string;
}

export interface Accessibility {
  wheelchair: Tri;
  /** null = not known. Unknown is never treated as "not available". */
  signLanguage: boolean | null;
  communicationBoard: boolean | null;
  hearingLoop: boolean | null;
  lowVision: boolean | null;
  transport: "accessible_transport" | "public_transport" | "limited" | "unknown";
  accommodations: string[];
}

export interface Facility {
  id: string;
  name: string;
  type: "hospital" | "clinic" | "health_centre" | "specialist";
  district: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  address: string;
  phone: string;
  /** Empty until the facility or a verified source provides languages. */
  languages: string[];
  accessibility: Accessibility;
  financialAssistance: string[];
  dataSource: { name: string; osmId?: string; licence?: string; retrieved: string };
  verification: {
    location: Provenance;
    contact: Provenance;
    services: Provenance;
    prices: Provenance;
    languages: Provenance;
    accessibility: Provenance;
  };
  services: Service[];
  prices: PriceItem[];
}

export interface PatientNeeds {
  serviceCode: string;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  requireWheelchair?: boolean;
  requireSignLanguage?: boolean;
  requiredLanguages?: string[];
  maxBudgetNgn?: number;
  preferNearest?: boolean;
  preferFinancialAssistance?: boolean;
}

export type GateStatus = "eligible" | "partial" | "ineligible";

export interface MatchFactor {
  key: "service" | "distance" | "accessibility" | "language" | "affordability" | "availability" | "preferences";
  label: string;
  points: number;
  max: number;
  detail: string;
}

export interface MatchResult {
  facilityId: string;
  score: number;
  status: GateStatus;
  factors: MatchFactor[];
  missingEssential: string[];
  explanations: string[];
  distanceKm: number | null;
  estimateNgn: number | null;
  priceKind: "verified" | "estimate" | null;
}

export interface CommunicationSummary {
  id?: string;
  createdAt?: string;
  reasonForVisit: string;
  concerns: string[];
  bodyAreas: { region: string; side: string; note: string }[];
  communicationPreferences: string[];
  accessibilityNeeds: string[];
  languages: string[];
  emergency: string[];
  generatedBy: "deterministic" | "ai-assisted";
  disclaimer: string;
}
