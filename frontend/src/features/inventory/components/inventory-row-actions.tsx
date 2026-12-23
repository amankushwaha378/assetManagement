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
import type { AssetSummary } from "@/services/assets";
import {
  choices,
  lookup,
  peopleLabel,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";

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
  const canAllocate =
    asset.status === "AVAILABLE" &&
    !asset.assignedTo &&
    !asset.hasPendingTransfer;
  const canMaintain = !["RETIRED", "LOST"].includes(asset.status);
  const canRetire = asset.status !== "RETIRED" && !asset.assignedTo;
  const hasOperations = canAllocate || canMaintain;
  return (
    <div className="inline-flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon-sm"
            className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
            disabled={!hasOperations && !canRetire}
            aria-label={`Actions for ${asset.assetTag}`}
          >
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {hasOperations && (
            <DropdownMenuGroup>
              {canAllocate && (
                <DropdownMenuItem
                  onSelect={() => choose({ asset, kind: "assign" })}
                >
                  <PackageCheck />
                  Assign Asset
                </DropdownMenuItem>
              )}
              {canMaintain && (
                <DropdownMenuItem
                  onSelect={() => choose({ asset, kind: "maintenance" })}
                >
                  <Wrench />
                  Create Maintenance Task
                </DropdownMenuItem>
              )}
              {canAllocate && (
                <DropdownMenuItem
                  onSelect={() => choose({ asset, kind: "transfer" })}
                >
                  <ArrowLeftRight />
                  Transfer Pool Asset
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          )}
          {canRetire && (
            <>
              {hasOperations && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => choose({ asset, kind: "retire" })}
                >
                  <Archive />
                  Retire Asset
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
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
        endpoint={`/assets/${asset.id}`}
        method="PUT"
        body={{ status: "RETIRED" }}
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
        endpoint="/assignments"
        body={{ assetId: asset.id }}
        fields={[
          lookup("assignedTo", "Employee", "/users", peopleLabel, true, {
            isActive: true,
          }),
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
        endpoint="/transfers"
        body={{ assetId: asset.id, immediateComplete: false }}
        fields={[
          lookup("toDepartmentId", "Destination department", "/departments"),
          note("transferReason", "Transfer reason"),
        ]}
      />
    );
  return (
    <RecordAction
      {...common}
      label="Create Maintenance Task"
      description={description}
      endpoint="/maintenance-tasks"
      body={{ assetId: asset.id }}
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
