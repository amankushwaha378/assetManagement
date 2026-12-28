import { DashStatus } from "@/shared/stitch-status";
import { statusOf, statuses } from "../lib/license-status";

export function LicenseStatus({
  expiry,
  today,
}: {
  expiry: string | null;
  today: number;
}) {
  const { label, tone } = statuses[statusOf(expiry, today)];
  return <DashStatus label={label} tone={tone} />;
}
