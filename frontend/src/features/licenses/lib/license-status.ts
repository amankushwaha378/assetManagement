import type { License } from "./licenses.types";

const expiryWindow = 60;
const dayInMs = 86_400_000;
export const statuses = {
  active: { label: "Active", tone: "positive" },
  expiring: { label: "Expiring Soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
} as const;
export type LicenseState = keyof typeof statuses;
export const licenseStates = Object.keys(statuses) as LicenseState[];

export function statusOf(expiryDate: string | null, today: number) {
  if (!expiryDate) return "active";
  const days = (Date.parse(expiryDate) - today) / dayInMs;
  return days < 0 ? "expired" : days <= expiryWindow ? "expiring" : "active";
}

export function canAssignSeat(license: License, today: string) {
  return (
    license.availableSeats > 0 &&
    (!license.expiryDate || license.expiryDate >= today)
  );
}
