import { roleLabel } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";

export function AccountStatus({ row }: { row: { isActive: boolean } }) {
  return (
    <DashStatus
      label={row.isActive ? "Active" : "Inactive"}
      tone={row.isActive ? "positive" : "neutral"}
    />
  );
}

export function RoleBadges({ roles }: { roles: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {roles.length
        ? roles.map((name) => (
            <DashStatus key={name} label={roleLabel(name)} tone="neutral" />
          ))
        : "—"}
    </div>
  );
}
