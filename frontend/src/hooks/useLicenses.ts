import { skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import type { LicenseInput } from "@/features/licenses/lib/licenses.types";
import { assignLicenseSeat, createLicense, getLicenseDetail, getLicenseEmployees, getLicenses, revealLicenseKey, revokeLicenseSeat, updateLicense } from "@/services/licenses.service";

export function useLicenses() {
  return useQuery({
    queryKey: ["licenses", "workspace", undefined],
    queryFn: ({ signal }) => getLicenses(signal),
  });
}

export function useLicenseDetail(id: number | undefined, includeRevoked = false, enabled = true) {
  return useQuery({
    queryKey: ["licenses", "detail", id, includeRevoked],
    queryFn: id === undefined ? skipToken : ({ signal }) => getLicenseDetail(id, includeRevoked, signal),
    enabled: id !== undefined && enabled,
  });
}

export function useLicenseEmployees(enabled: boolean) {
  return useQuery({
    queryKey: ["users", "workspace", { isActive: true }],
    queryFn: ({ signal }) => getLicenseEmployees(signal),
    enabled,
  });
}

function refreshAfterLicenseChange(client: QueryClient) {
  return client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" });
}

// Keep raw license keys out of query and mutation variables.
export function useSaveLicense(id?: number) {
  const client = useQueryClient();
  return async (body: LicenseInput) => {
    const result = id === undefined ? await createLicense(body) : await updateLicense(id, body);
    await refreshAfterLicenseChange(client);
    return result;
  };
}

export function useAssignLicenseSeat(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => assignLicenseSeat(id, userId),
    onSuccess: () => refreshAfterLicenseChange(client),
  });
}

export function useRevokeLicenseSeat() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: revokeLicenseSeat,
    onSuccess: () => refreshAfterLicenseChange(client),
  });
}

export function useLicenseKeyReveal(id: number) {
  const [key, setKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function reveal() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailure(null);
    try {
      const revealed = await revealLicenseKey(id, controller.signal);
      if (!controller.signal.aborted) setKey(revealed);
    } catch (error) {
      if (!controller.signal.aborted) setFailure(errorMessage(error));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return { key, pending, failure, reveal, hide: () => setKey(null) };
}
