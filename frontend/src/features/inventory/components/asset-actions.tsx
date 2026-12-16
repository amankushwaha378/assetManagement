import {
  Archive,
  ArrowLeftRight,
  ClipboardCheck,
  PackageCheck,
  RotateCcw,
  TriangleAlert,
  Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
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
  const technicians = useRecords<Person & { roles: string[] }>("/users", true, {
    isActive: true,
  });
  const custody = asset.activeCustody;
  const available = !custody && asset.status === "AVAILABLE";
  const repairable = !["LOST", "RETIRED"].includes(asset.status);
  return (
    <div data-compact-workflow-actions className="flex min-w-0 flex-wrap items-center gap-1.5 @min-[56rem]/asset-record:max-w-[50%] @min-[56rem]/asset-record:justify-end">
      {custody &&
        asset.status !== "LOST" &&
        returnsLoaded &&
        (pendingReturn ? (
          <Button asChild>
            <Link to={`/returns?return=${pendingReturn.id}`}>
              <ClipboardCheck data-icon="inline-start" />
              Open Return
            </Link>
          </Button>
        ) : (
          <RecordAction
            label="Initiate Asset Return"
            compact
            cancelButton
            endpoint="/returns"
            description="Open a return record. Custody closes when the return is completed."
            trigger={
              <Button>
                <RotateCcw data-icon="inline-start" />
                Initiate Return
              </Button>
            }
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
        ))}
      {available && transfersLoaded && !transferPending && (
        <RecordAction
          label="Assign Asset"
          submitLabel="Confirm Assignment"
          cancelButton
          endpoint="/assignments"
          body={{ assetId: asset.id }}
          trigger={
            <Button>
              <PackageCheck data-icon="inline-start" />
              Assign Asset
            </Button>
          }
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
      {available &&
        asset.departmentId !== null &&
        transfersLoaded &&
        !transferPending && (
          <RecordAction
            label="Transfer Pool Asset"
            submitLabel="Initiate Transfer"
            cancelButton
            endpoint="/transfers"
            body={{ assetId: asset.id, immediateComplete: false }}
            description="Choose a new location and department. The asset moves when the destination confirms receipt."
            trigger={
              <Button variant="outline">
                <ArrowLeftRight data-icon="inline-start" />
                Transfer
              </Button>
            }
            fields={[
              lookup("toLocationId", "Destination Location", "/locations"),
              lookup(
                "toDepartmentId",
                "Destination Department",
                "/departments",
              ),
              note("transferReason", "Transfer Reason", 5),
            ]}
          />
        )}
      {repairable && !transferPending && (
        <RecordAction
          label="Create Maintenance Task"
          submitLabel="Create Task"
          cancelButton
          endpoint="/maintenance-tasks"
          body={{ assetId: asset.id }}
          initial={{ maintenanceType: "CORRECTIVE" }}
          trigger={
            <Button variant="outline">
              <Wrench data-icon="inline-start" />
              Maintenance
            </Button>
          }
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
      {repairable && !asset.incidentReportBlock && (
        <ReportIncident
          label="Report Damage / Loss"
          assetId={asset.id}
          trigger={
            <Button variant="outline">
              <TriangleAlert data-icon="inline-start" />
              Report Damage / Loss
            </Button>
          }
        />
      )}
      {asset.incidentReportBlock && <p className="w-full text-xs text-muted-foreground lg:text-right">{asset.incidentReportBlock}</p>}
      {!custody &&
        asset.status !== "RETIRED" &&
        transfersLoaded &&
        !transferPending && (
          <RecordAction
            label="Retire Asset"
            successMessage={`${asset.assetTag} retired`}
            submitLabel="Confirm Retire"
            description={`Retire ${asset.assetTag} from active inventory.`}
            cancelButton
            method="PUT"
            endpoint={`/assets/${asset.id}`}
            body={{ status: "RETIRED" }}
            trigger={
              <Button variant="destructive">
                <Archive data-icon="inline-start" />
                Retire
              </Button>
            }
            fields={[note("retirementNotes", "Retirement Reason")]}
          />
        )}
    </div>
  );
}
