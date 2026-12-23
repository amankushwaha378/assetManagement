import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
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

export interface LicenseDetail extends License {
  assignments: Seat[];
  hasRevokedSeats?: boolean;
}

export function licenseDetailQuery(
  id: number | undefined,
  includeRevoked = false,
) {
  return queryOptions({
    queryKey: ["licenses", "detail", id, includeRevoked],
    enabled: id !== undefined,
    queryFn: async ({ signal }) =>
      (
        await api<LicenseDetail>(`/licenses/${id}`, {
          signal,
          params: includeRevoked ? { includeRevoked: true } : undefined,
        })
      ).data,
  });
}

export function canAssignSeat(license: License, today: string) {
  return (
    license.availableSeats > 0 &&
    (!license.expiryDate || license.expiryDate >= today)
  );
}
