import { api } from "@/lib/api";
import type { PolicyVersion, PublishPolicyInput, ReceiptPolicy } from "@/features/admin/asset-use-policy/lib/types";

const endpoint = "/admin/receipt-policy";

export async function getPolicyVersions(signal: AbortSignal) {
  const { data } = await api<PolicyVersion[]>(`${endpoint}/versions`, { signal });
  return data;
}

export async function getPolicyVersion(version: number, signal: AbortSignal) {
  const { data } = await api<ReceiptPolicy>(`${endpoint}/versions/${version}`, { signal });
  return data;
}

export async function publishPolicy(body: PublishPolicyInput) {
  const { data } = await api<ReceiptPolicy>(endpoint, { method: "PUT", body });
  return data;
}
