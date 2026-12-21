import {
  Archive,
  ArrowLeftRight,
  ClipboardCheck,
  MoreHorizontal,
  PackageCheck,
  RotateCcw,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AssetDetail } from "@/services/assets";
import { choices,
  lookup,
  peopleLabel,
  RecordAction,
  type ActionField } from "@/shared/record-action";
import { ReportIncident } from "@/features/maintenance/components/report-incident";
import { useRecords } from "@/shared/workflow-ui";
import type { ReturnRecord } from "../types/operational-records";
import { type Person, nameOf } from "@/lib/record-format";

const choice = (
  name: string,
  label: string,
  values: readonly string[],
): ActionField => ({
  name,
  label,
  type: "select",
  options: choices(...values),
  required: true,
});
const note = (
  name: string,
  label: string,
  minLength?: number,
  maxLength = 1000,
): ActionField => ({
  name,
  label,
  type: "textarea",
  required: minLength !== undefined,
  minLength,
  maxLength,
});

type AssetAction = "return" | "assign" | "transfer" | "maintenance" | "incident" | "retire";

export function AssetActions({
  asset,
  pendingReturn,
  returnsLoaded,
  transferPending,
  transfersLoaded,
}: {
  asset: AssetDetail;
  pendingReturn?: ReturnRecord;
  returnsLoaded: boolean;
  transferPending: boolean;
  transfersLoaded: boolean;
}) {
  const [action, setAction] = useState<AssetAction | null>(null);
  const primaryButton = useRef<HTMLButtonElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const technicians = useRecords<Person & { roles: string[] }>("/users", true, {
    isActive: true,
  });
  const custody = asset.activeCustody;
  const available = !custody && asset.status === "AVAILABLE";
  const repairable = !["LOST", "RETIRED"].includes(asset.status);
  const canReturn = Boolean(custody) && asset.status !== "LOST" && returnsLoaded;
  const canAssign = available && transfersLoaded && !transferPending;
  const canTransfer = canAssign && asset.departmentId !== null;
  const canMaintain = repairable && !transferPending;
  const canReport = repairable && !asset.incidentReportBlock;
  const canRetire = !custody && asset.status !== "RETIRED" && transfersLoaded && !transferPending;
  const hasSecondaryOperations = canTransfer || canMaintain || canReport;
  const dialog = {
    trigger: null,
    control: {
      open: true,
      onOpenChange: (open: boolean) => {
        if (!open) setAction(null);
      },
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const trigger = action === "assign" || action === "return" ? primaryButton : optionsButton;
      (trigger.current ?? optionsButton.current ?? primaryButton.current)?.focus();
    },
  };
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 @min-[56rem]/asset-record:max-w-[50%] @min-[56rem]/asset-record:justify-end">
      {canReturn && (
        pendingReturn ? (
          <Button asChild className="pointer-coarse:h-11">
            <Link to={`/returns?return=${pendingReturn.id}`}>
              <ClipboardCheck data-icon="inline-start" />
              Open Return
            </Link>
          </Button>
        ) : (
          <Button ref={primaryButton} className="pointer-coarse:h-11" onClick={() => setAction("return")}>
            <RotateCcw data-icon="inline-start" />
            Initiate Return
          </Button>
        )
      )}
      {canAssign && (
        <Button ref={primaryButton} className="pointer-coarse:h-11" onClick={() => setAction("assign")}>
          <PackageCheck data-icon="inline-start" />
          Assign Asset
        </Button>
      )}
      {(hasSecondaryOperations || canRetire) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={optionsButton}
              variant="outline"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label="More asset actions"
              title="More asset actions"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-52"
            onCloseAutoFocus={(event) => {
              if (action) event.preventDefault();
            }}
          >
            {canTransfer && (
              <DropdownMenuItem onSelect={() => setAction("transfer")}>
                <ArrowLeftRight />
                Transfer Pool Asset
              </DropdownMenuItem>
            )}
            {canMaintain && (
              <DropdownMenuItem onSelect={() => setAction("maintenance")}>
                <Wrench />
                Create Maintenance Task
              </DropdownMenuItem>
            )}
            {canReport && (
              <DropdownMenuItem onSelect={() => setAction("incident")}>
                <TriangleAlert />
                Report Damage / Loss
              </DropdownMenuItem>
            )}
            {canRetire && (
              <>
                {hasSecondaryOperations && <DropdownMenuSeparator />}
                <DropdownMenuItem variant="destructive" onSelect={() => setAction("retire")}>
                  <Archive />
                  Retire Asset
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {action === "return" && custody && (
        <RecordAction
          {...dialog}
          label="Initiate Asset Return"
          cancelButton
          endpoint="/returns"
          description="Open a return record. Custody closes when the return is completed."
          body={{ assignmentId: custody.id }}
          fields={[
            note("reason", "Return Reason", 3, 500),
            {
              name: "expectedReturnDate",
              label: "Expected Return Date",
              type: "date",
              todayLimit: "min",
            },
          ]}
        />
      )}
      {action === "assign" && (
        <RecordAction
          {...dialog}
          label="Assign Asset"
          submitLabel="Confirm Assignment"
          cancelButton
          endpoint="/assignments"
          body={{ assetId: asset.id }}
          fields={[
            lookup("assignedTo", "Employee", "/users", peopleLabel, true, {
              isActive: true,
            }),
            note("assignmentReason", "Assignment Reason", 1, 500),
            {
              name: "expectedReturnDate",
              label: "Expected Return Date",
              type: "date",
              todayLimit: "min",
            },
          ]}
        />
      )}
      {action === "transfer" && (
        <RecordAction
          {...dialog}
          label="Transfer Pool Asset"
          submitLabel="Initiate Transfer"
          cancelButton
          endpoint="/transfers"
          body={{ assetId: asset.id, immediateComplete: false }}
          description="Choose a destination department. The transfer completes when that department confirms receipt."
          fields={[
            lookup(
              "toDepartmentId",
              "Destination Department",
              "/departments",
            ),
            note("transferReason", "Transfer Reason", 5),
          ]}
        />
      )}
      {action === "maintenance" && (
        <RecordAction
          {...dialog}
          label="Create Maintenance Task"
          submitLabel="Create Task"
          cancelButton
          endpoint="/maintenance-tasks"
          body={{ assetId: asset.id }}
          initial={{ maintenanceType: "CORRECTIVE" }}
          fields={[
            choice("maintenanceType", "Task Type", [
              "CORRECTIVE",
              "PREVENTIVE",
            ]),
            {
              name: "technicianId",
              label: "Assigned Technician",
              type: "select",
              encode: Number,
              options: (technicians.data ?? [])
                .filter((person) => person.roles.includes("TECHNICIAN"))
                .map((person) => ({
                  value: String(person.id),
                  label: nameOf(person),
                })),
            },
            { name: "cost", label: "Estimated Cost (USD)", type: "number" },
            note("description", "Task Notes", 5),
          ]}
        />
      )}
      {action === "incident" && (
        <ReportIncident
          {...dialog}
          label="Report Damage / Loss"
          assetId={asset.id}
        />
      )}
      {asset.incidentReportBlock && <p className="w-full text-xs text-muted-foreground lg:text-right">{asset.incidentReportBlock}</p>}
      {action === "retire" && (
        <RecordAction
          {...dialog}
          label="Retire Asset"
          successMessage={`${asset.assetTag} retired`}
          submitLabel="Confirm Retire"
          description={`Retire ${asset.assetTag} from active inventory.`}
          cancelButton
          method="PUT"
          endpoint={`/assets/${asset.id}`}
          body={{ status: "RETIRED" }}
          fields={[note("retirementNotes", "Retirement Reason")]}
        />
      )}
    </div>
  );
}
