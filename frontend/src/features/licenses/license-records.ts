import type { Person } from "@/lib/record-format";

export interface License {
  createdAt: string;
  id: number;
  name: string;
  vendor: string;
  licenseKeyPreview: string;
  purchaseDate: string | null;
  expiryDate: string | null;
  cost: string | null;
  totalSeats: number;
  seatsUsed: number;
  availableSeats: number;
}

interface Seat {
  id: number;
  assignedTo: Person & { email: string };
  assignedBy: Person;
  assignedAt: string;
  revokedAt: string | null;
}

export interface LicenseDetail extends License { assignments: Seat[]; hasRevokedSeats?: boolean }
