import {
  Archive,
  ArrowLeftRight,
  MoreVertical,
  PackageCheck,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatStatus } from "@/lib/record-format";
import type { AssetSummary } from "@/lib/asset-records";
import { UnavailableRowAction } from "@/shared/record-row-menu";

export type InventoryAction = {
  kind: "assign" | "maintenance" | "transfer" | "retire";
  asset: AssetSummary;
};

export function InventoryRowActions({
  asset,
  choose,
}: {
  asset: AssetSummary;
  choose: (action: InventoryAction) => void;
}) {
  if (asset.status === "RETIRED") return null;

  const allocationReason = asset.assignedTo
    ? "This asset has an active assignment."
    : asset.hasPendingTransfer
      ? "A transfer is already in progress."
      : asset.status !== "AVAILABLE"
        ? `Current status is ${formatStatus(asset.status)}. The asset must be available.`
        : null;
  const operations = [
    { kind: "assign", label: "Assign Asset", icon: PackageCheck, reason: allocationReason },
    {
      kind: "maintenance",
      label: "Create Maintenance Task",
      icon: Wrench,
      reason: asset.status === "LOST" ? "This asset has been reported lost." : null,
    },
    { kind: "transfer", label: "Transfer Pool Asset", icon: ArrowLeftRight, reason: allocationReason },
  ] as const;
  return (
    <div className="inline-flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon-sm"
            className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
            aria-label={`Actions for ${asset.assetTag}`}
          >
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          <DropdownMenuGroup>
            {operations.map(({ kind, label, icon: Icon, reason }) =>
              reason ? (
                <UnavailableRowAction key={kind} label={label} icon={Icon} reason={reason} />
              ) : (
                <DropdownMenuItem key={kind} onSelect={() => choose({ asset, kind })}>
                  <Icon aria-hidden="true" />
                  {label}
                </DropdownMenuItem>
              ),
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {asset.assignedTo ? (
              <UnavailableRowAction
                label="Retire Asset"
                icon={Archive}
                reason="Close the active assignment first."
              />
            ) : (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => choose({ asset, kind: "retire" })}
              >
                <Archive aria-hidden="true" />
                Retire Asset
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
