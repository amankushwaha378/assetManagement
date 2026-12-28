import { useInventoryAssetActions } from "../hooks/useInventory";
import { getInventoryDepartmentOptions, getInventoryEmployeeOptions } from "../services/inventory.service";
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
import {
  choices,
  lookup,
  peopleLabel,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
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

const note = (
  name: string,
  label: string,
  required = true,
  minLength = 5,
): ActionField => ({
  name,
  label,
  type: "textarea",
  required,
  minLength: required ? minLength : undefined,
  maxLength: 1000,
});

export function AssetActionDialog({
  action,
  close,
}: {
  action: InventoryAction;
  close: () => void;
}) {
  const { asset, kind } = action;
  const operations = useInventoryAssetActions(asset.id);
  const common = {
    trigger: null,
    cancelButton: true,
    control: {
      open: true,
      onOpenChange: (open: boolean) => {
        if (!open) close();
      },
    },
  };
  const description = `${asset.assetTag} · ${asset.model.manufacturer} ${asset.model.modelName}`;
  if (kind === "retire")
    return (
      <RecordAction
        {...common}
        label="Retire Asset"
        successMessage={`${asset.assetTag} retired`}
        description={`Retire ${description} from active inventory.`}
        submitLabel="Confirm Retire"
        submitVariant="destructive"
        method="PUT"
        save={operations.retire}
        fields={[note("retirementNotes", "Retirement Notes", false)]}
      />
    );
  if (kind === "assign")
    return (
      <RecordAction
        {...common}
        label="Assign Asset"
        description={description}
        submitLabel="Confirm Assignment"
        save={operations.assign}
        fields={[
          { ...lookup("assignedTo", "Employee", "/users", peopleLabel, true, { isActive: true }), loadOptions: getInventoryEmployeeOptions },
          {
            ...note("assignmentReason", "Assignment reason", true, 1),
            maxLength: 500,
          },
          {
            name: "expectedReturnDate",
            label: "Expected return date",
            type: "date",
            todayLimit: "min",
          },
        ]}
      />
    );
  if (kind === "transfer")
    return (
      <RecordAction
        {...common}
        label="Transfer Pool Asset"
        description={description}
        save={operations.transfer}
        fields={[
          { ...lookup("toDepartmentId", "Destination department", "/departments"), loadOptions: getInventoryDepartmentOptions },
          note("transferReason", "Transfer reason"),
        ]}
      />
    );
  return (
    <RecordAction
      {...common}
      label="Create Maintenance Task"
      description={description}
      save={operations.maintain}
      fields={[
        {
          name: "maintenanceType",
          label: "Maintenance type",
          type: "select",
          options: choices("CORRECTIVE", "PREVENTIVE"),
          required: true,
        },
        note("description", "Description"),
        { name: "cost", label: "Cost", type: "number" },
      ]}
    />
  );
}
