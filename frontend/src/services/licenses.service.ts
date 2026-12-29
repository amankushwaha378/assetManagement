import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { License, LicenseDetail, LicenseEmployee, LicenseInput } from "@/features/licenses/lib/licenses.types";

export function getLicenses(signal: AbortSignal) {
  return loadRecords<License>("/licenses", signal);
}

export async function getLicenseDetail(id: number, includeRevoked: boolean, signal: AbortSignal) {
  const { data } = await api<LicenseDetail>(`/licenses/${id}`, {
    signal,
    params: includeRevoked ? { includeRevoked: true } : undefined,
  });
  return data;
}

export function getLicenseEmployees(signal: AbortSignal) {
  return loadRecords<LicenseEmployee>("/users", signal, { isActive: true });
}

export function createLicense(body: LicenseInput) {
  return api<unknown>("/licenses", { method: "POST", body });
}

export function updateLicense(id: number, body: LicenseInput) {
  return api<unknown>(`/licenses/${id}`, { method: "PATCH", body });
}

export function assignLicenseSeat(id: number, userId: number) {
  return api<unknown>(`/licenses/${id}/assign`, { method: "POST", body: { userId } });
}

export function revokeLicenseSeat(id: number) {
  return api<unknown>(`/licenses/assignments/${id}/revoke`, { method: "POST" });
}

export async function revealLicenseKey(id: number, signal: AbortSignal) {
  const { data } = await api<{ licenseKey: string }>(`/licenses/${id}/reveal-key`, { method: "POST", signal });
  return data.licenseKey;
}
