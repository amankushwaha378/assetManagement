import { UserProfileLink } from "@/shared/user-profile-link";
import { DetailBack } from "@/shared/detail-navigation";
import { auditChanges, formatAuditChange } from "@/lib/audit-values";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArrowLeftRight,
  Boxes,
  ClipboardCheck,
  Laptop,
  PackageCheck,
  Pencil,
  RotateCcw,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { api, errorMessage } from "@/services/api";
import {
  assetConditions,
  type Activity,
  type AssetDetail,
  type AssignmentSummary,
} from "@/services/assets";
import { formatStatus } from "@/shared/asset-ui";
import { ErrorState } from "@/shared/feedback";
import {
  choices,
  lookup,
  peopleLabel,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
import { DashStatus } from "@/shared/stitch-status";
import { ReportIncident } from "@/shared/report-incident";
import {
  nameOf,
  stamp,
  useRecords,
  WorkflowStatus,
  WorkflowTable,
  type Named,
  type Person,
} from "@/shared/workflow-ui";

interface ReturnRecord {
  id: number;
  assignmentId: number;
  status: string;
  custodian: Person;
  inspectedBy: Person | null;
  inspectionNotes: string | null;
  inspectedCondition: string | null;
}
interface DamageRecord {
  id: number;
  reportType: string;
  incidentDate: string;
  status: string;
  description: string;
  resolution: string | null;
}
interface RepairRecord {
  id: number;
  maintenanceType: string;
  technician: Person | null;
  completionNotes: string | null;
  cost: string;
  status: string;
}
interface TransferRecord {
  id: number;
  status: string;
  fromDepartment: Named;
  fromLocation: Named;
  toDepartment: Named;
  toLocation: Named;
  receivedAt: string | null;
  receivedBy: Person | null;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const openReturn = (status: string) =>
  ["INITIATED", "RECEIVED", "INSPECTED"].includes(status);
const statusTones = {
  AVAILABLE: "positive",
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  RESERVED: "info",
  RETIRED: "neutral",
  LOST: "danger",
  NEW: "positive",
  GOOD: "positive",
  FAIR: "warning",
  DAMAGED: "danger",
  NON_FUNCTIONAL: "danger",
} as const;
const currentTone = (status: string) =>
  statusTones[status as keyof typeof statusTones] ?? "neutral";

const fieldGrid =
  "grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-y-0 sm:[&>div:nth-child(odd)]:border-r sm:[&>div:not(:nth-last-child(-n+2))]:border-b";

function Field({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-5 py-3.5">
      <dt className="dash-label">{label}</dt>
      <dd
        className={`break-words text-[13px] leading-5${mono ? " font-mono tabular-nums" : ""}`}
      >
        {children ?? "—"}
      </dd>
    </div>
  );
}

function DetailPanel({
  title,
  source,
  adornment,
  children,
}: {
  title: string;
  source?: string;
  adornment?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="dash-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      aria-label={title}
    >
      <header className="dash-panel-header shrink-0 flex-wrap">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-heading text-lg leading-6 font-semibold">
            {title}
          </h2>
          {source && <span className="dash-mono">{source}</span>}
        </div>
        {adornment}
      </header>
      {children}
    </section>
  );
}

function Custody({ asset }: { asset: AssetDetail }) {
  const active = asset.activeCustody;
  return (
    <DetailPanel
      title="Current Assignment"
      adornment={
        <DashStatus
          label={active ? "Active Custody" : "Unassigned"}
          tone={active ? "info" : "neutral"}
        />
      }
    >
      {active ? (
        <>
          <div className="flex flex-col gap-3 border-b bg-[var(--dash-raised)]/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="grid size-9 shrink-0 place-items-center rounded-full border bg-[var(--dash-raised)] text-[11px] font-semibold text-primary"
                aria-hidden="true"
              >
                {active.assignedTo.firstName[0]}
                {active.assignedTo.lastName[0]}
              </div>
              <div className="min-w-0">
                <div className="dash-label">Assigned Employee</div>
                <p className="text-[13px] font-semibold">
                  <UserProfileLink person={active.assignedTo} />
                </p>
                {asset.department && (
                  <p className="text-xs text-muted-foreground">
                    {asset.department.name}
                  </p>
                )}
              </div>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="dash-label">Receipt Confirmation</p>
              <p
                className="font-mono text-[13px] leading-5"
                style={{
                  color: active.receiptConfirmed
                    ? "var(--dash-available)"
                    : "var(--dash-warning)",
                }}
              >
                {active.receiptConfirmed
                  ? `CONFIRMED${active.receiptConfirmedAt ? ` · ${stamp(active.receiptConfirmedAt)}` : ""}`
                  : "AWAITING RECEIPT"}
              </p>
              <p className="text-xs text-muted-foreground">
                {active.receiptConfirmed
                  ? "Signed by custodian"
                  : "Pending custodian confirmation"}
              </p>
            </div>
          </div>
          <dl className={fieldGrid}>
            <Field label="Assigned By"><UserProfileLink person={active.assignedBy} /></Field>
            <Field label="Assignment Date" mono>
              {stamp(active.assignedAt)}
            </Field>
            <Field label="Expected Return Date" mono>
              {stamp(active.expectedReturnDate)}
            </Field>
            <Field label="Assignment Reason">
              {active.assignmentReason ?? "—"}
            </Field>
          </dl>
        </>
      ) : (
        <>
          <div className="flex items-start gap-3 border-b bg-[var(--dash-raised)] p-5">
            <Boxes
              className="mt-0.5 size-5 shrink-0 text-[var(--dash-available)]"
              aria-hidden="true"
            />
            <div>
              <h3 className="dash-title">Not currently assigned</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                This asset has no active custody. Previous assignments appear in
                Assignment History.
              </p>
            </div>
          </div>
          <dl className={fieldGrid}>
            <Field label="Pool Location" mono>
              {asset.location.name}
            </Field>
            <Field label="Pool Department">{asset.department?.name}</Field>
          </dl>
        </>
      )}
    </DetailPanel>
  );
}

function AssetInformation({ asset }: { asset: AssetDetail }) {
  return (
    <DetailPanel
      title="Asset Information"
      adornment={
        <div className="flex items-center gap-2">
          <span className="dash-mono">{asset.assetTag}</span>
          <RecordAction
            label="Edit Asset"
            method="PUT"
            endpoint={`/assets/${asset.id}`}
            compact
            cancelButton
            trigger={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Edit asset details"
                title="Edit asset details"
              >
                <Pencil />
              </Button>
            }
            initial={{
              condition: asset.condition,
              purchaseDate: asset.purchaseDate ?? "",
              purchaseCost:
                asset.purchaseCost == null ? "" : String(asset.purchaseCost),
              warrantyExpiry: asset.warrantyExpiry ?? "",
            }}
            fields={[
              choice("condition", "Condition", assetConditions),
              { name: "purchaseDate", label: "Purchase Date", type: "date" },
              { name: "purchaseCost", label: "Purchase Cost", type: "number" },
              {
                name: "warrantyExpiry",
                label: "Warranty Expiry",
                type: "date",
              },
            ]}
          />
        </div>
      }
    >
      <dl className={fieldGrid}>
        <Field label="Manufacturer & Model">
          {asset.model.manufacturer} · {asset.model.modelName}
        </Field>
        <Field label="Category">{asset.model.category.name}</Field>
        <Field label="Serial Number" mono>
          {asset.serialNumber}
        </Field>
        <Field label="Department & Location">
          {asset.department && `${asset.department.name} · `}
          <span className="dash-mono">{asset.location.name}</span>
        </Field>
        <Field label="Purchase Date" mono>
          {stamp(asset.purchaseDate)}
        </Field>
        <Field label="Purchase Cost" mono>
          {asset.purchaseCost == null
            ? "—"
            : currency.format(asset.purchaseCost)}
        </Field>
        <Field label="Warranty Expiry" mono>
          {asset.warrantyExpiry ? (
            <span
              style={{
                color:
                  asset.warrantyExpiry < new Date().toISOString().slice(0, 10)
                    ? "var(--dash-lost)"
                    : "var(--dash-available)",
              }}
            >
              {stamp(asset.warrantyExpiry)}
            </span>
          ) : (
            "—"
          )}
        </Field>
        <Field label="Asset Tag" mono>
          {asset.assetTag}
        </Field>
      </dl>
    </DetailPanel>
  );
}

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

function AssetActions({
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
    <div className="flex flex-wrap items-center gap-1.5 lg:max-w-[50%] lg:shrink-0 lg:justify-end">
      {custody &&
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

function AssignmentHistory({ assetId }: { assetId: string }) {
  const history = useRecords<AssignmentSummary>("/assignments", true, {
    assetId,
  });
  const [page, setPage] = useState(1);
  return (
    <WorkflowTable
      compact
      source="asset_assignments"
      title="Assignment History"
      unit="records"
      rows={history.data ?? []}
      page={page}
      setPage={setPage}
      loading={history.isPending}
      error={history.error}
      retry={() => void history.refetch()}
      empty="No assignments have been recorded."
      headers={[
        "Assigned To",
        "Assigned By",
        "Reason",
        "Assigned Date",
        "Returned Date",
        "Receipt",
      ]}
      render={(row) => (
        <>
          <TableCell className="text-xs"><UserProfileLink person={row.assignedTo} /></TableCell>
          <TableCell className="text-xs"><UserProfileLink person={row.assignedBy} /></TableCell>
          <TableCell className="text-xs whitespace-normal">
            {row.assignmentReason ?? "—"}
          </TableCell>
          <TableCell className="dash-mono">{stamp(row.assignedAt)}</TableCell>
          <TableCell className="dash-mono">{stamp(row.returnedAt)}</TableCell>
          <TableCell>
            <DashStatus
              label={
                row.receiptConfirmed
                  ? `Confirmed · ${stamp(row.receiptConfirmedAt)}`
                  : "Awaiting receipt"
              }
              tone={row.receiptConfirmed ? "positive" : "warning"}
            />
          </TableCell>
        </>
      )}
    />
  );
}

function OperationalRecords({
  returns,
  reports,
  tasks,
  transfers,
}: {
  returns: ReturnType<typeof useRecords<ReturnRecord>>;
  reports: ReturnType<typeof useRecords<DamageRecord>>;
  tasks: ReturnType<typeof useRecords<RepairRecord>>;
  transfers: ReturnType<typeof useRecords<TransferRecord>>;
}) {
  const [active, setActive] = useState("returns");
  const [page, setPage] = useState(1);
  const tabs = [
    { id: "returns", label: "Returns & Inspections", list: returns },
    { id: "damage", label: "Damage & Loss", list: reports },
    { id: "maintenance", label: "Maintenance", list: tasks },
    { id: "transfers", label: "Transfers", list: transfers },
  ];
  const paginate = { page, setPage, embedded: true, compact: true };
  return (
    <Tabs.Root
      value={active}
      onValueChange={(value) => {
        setActive(value);
        setPage(1);
      }}
      className="dash-panel overflow-hidden"
    >
      <Tabs.List
        aria-label="Operational Records"
        className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b px-5 pt-3"
      >
        {tabs.map(({ id, label, list }) => (
          <Tabs.Trigger
            key={id}
            value={id}
            className="flex items-center gap-1.5 border-b-2 border-transparent pb-2.5 text-[13px] font-medium text-muted-foreground hover:text-foreground data-[state=active]:border-[var(--dash-brand)] data-[state=active]:text-foreground"
          >
            {label}
            <span className="dash-mono rounded-sm bg-muted px-1.5">
              {list.data?.length ?? "—"}
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="returns">
        <WorkflowTable
          {...paginate}
          title="Returns & Inspections"
          unit="records"
          rows={returns.data ?? []}
          loading={returns.isPending}
          error={returns.error}
          retry={() => void returns.refetch()}
          empty="No return or inspection records for this asset."
          headers={[
            "Return ID",
            "Assigned To",
            "Inspected By",
            "Inspection Notes",
            "Condition",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                RET-{row.id}
              </TableCell>
              <TableCell className="text-xs"><UserProfileLink person={row.custodian} /></TableCell>
              <TableCell className="text-xs">
                <UserProfileLink person={row.inspectedBy} />
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.inspectionNotes ?? "—"}
              </TableCell>
              <TableCell>
                {row.inspectedCondition ? (
                  <DashStatus
                    label={row.inspectedCondition}
                    tone={currentTone(row.inspectedCondition)}
                  />
                ) : (
                  <WorkflowStatus status={row.status} />
                )}
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="damage">
        <WorkflowTable
          {...paginate}
          title="Damage & Loss"
          unit="reports"
          rows={reports.data ?? []}
          loading={reports.isPending}
          error={reports.error}
          retry={() => void reports.refetch()}
          empty="No damage or loss reports for this asset."
          headers={[
            "Report ID",
            "Incident Type & Date",
            "Description",
            "Resolution",
            "Status",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                DHR-{row.id}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.reportType} />
                <p className="dash-mono">{row.incidentDate}</p>
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.description}
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.resolution ?? "—"}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="maintenance">
        <WorkflowTable
          {...paginate}
          title="Maintenance"
          unit="tasks"
          rows={tasks.data ?? []}
          loading={tasks.isPending}
          error={tasks.error}
          retry={() => void tasks.refetch()}
          empty="No maintenance tasks for this asset."
          headers={[
            "Task ID",
            "Maintenance Type",
            "Technician",
            "Completion Notes",
            "Cost",
            "Status",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                MNT-{row.id}
              </TableCell>
              <TableCell className="text-xs">
                {formatStatus(row.maintenanceType)}
              </TableCell>
              <TableCell className="text-xs">
                <UserProfileLink person={row.technician} />
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.completionNotes ?? "—"}
              </TableCell>
              <TableCell className="dash-mono">
                {currency.format(Number(row.cost))}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="transfers">
        <WorkflowTable
          {...paginate}
          title="Transfers"
          unit="records"
          rows={transfers.data ?? []}
          loading={transfers.isPending}
          error={transfers.error}
          retry={() => void transfers.refetch()}
          empty="No inventory transfers for this asset."
          headers={["Transfer ID", "Source", "Destination", "Receipt Details", "Status"]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                TRF-{row.id}
              </TableCell>
              <TableCell className="text-xs">
                {row.fromLocation.name}
                <p className="text-muted-foreground">
                  {row.fromDepartment.name}
                </p>
              </TableCell>
              <TableCell className="text-xs">
                {row.toLocation.name}
                <p className="text-muted-foreground">{row.toDepartment.name}</p>
              </TableCell>
              <TableCell className="text-xs">
                {row.receivedAt
                  ? <><UserProfileLink person={row.receivedBy} /> · {stamp(row.receivedAt)}</>
                  : "—"}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
    </Tabs.Root>
  );
}

function ActivityHistory({ assetId }: { assetId: string }) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ["audit", "asset", assetId, page],
    queryFn: ({ signal }) =>
      api<{ events: Activity[] }>(`/audit/assets/${assetId}`, {
        signal,
        params: { page, limit: 8 },
      }),
  });
  const events = history.data?.data.events ?? [];
  const total = history.data?.meta?.total;
  const eventColors: Record<string, string> = {
    CREATED: "var(--dash-available)",
    ASSIGNED: "var(--dash-assigned)",
    RETURNED: "var(--dash-available)",
    TRANSFERRED: "var(--dash-brand)",
    REPAIRED: "var(--dash-available)",
    DAMAGED: "var(--dash-warning)",
    REPORTED_LOST: "var(--dash-lost)",
    STATUS_CHANGED: "var(--dash-warning)",
    RETIRED: "var(--dash-retired)",
  };
  return (
    <DetailPanel
      title="Activity History"
      adornment={
        total !== undefined && <span className="dash-mono">{total} {total === 1 ? "event" : "events"}</span>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div key={page} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          role="region" aria-label="Activity events" tabIndex={0}>
          {history.isError ? (
            <ErrorState
              message={errorMessage(history.error)}
              retry={() => void history.refetch()}
            />
          ) : history.isPending ? (
            <Skeleton className="h-20" />
          ) : events.length ? (
            <ol className="ml-2 flex flex-col gap-4 border-l pl-5">
              {events.map((event) => {
                const change = auditChanges(event).map(formatAuditChange).join(" · ");
                return (
                  <li key={event.id} className="relative grid gap-0.5">
                    <span
                      className="absolute top-1 -left-[25px] size-2.5 rounded-full border-2 border-card"
                      style={{
                        backgroundColor:
                          eventColors[event.eventType] ?? "var(--dash-retired)",
                      }}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px]">
                        {formatStatus(event.eventType)}
                      </span>
                      <time className="dash-mono" dateTime={event.createdAt}>
                        {event.createdAt.slice(0, 10)}{" "}
                        {event.createdAt.slice(11, 16)} UTC
                      </time>
                    </div>
                    {event.description && (
                      <p className="break-words text-xs text-muted-foreground">
                        {event.description}
                      </p>
                    )}
                    <p className="dash-mono wrap-anywhere">
                      <UserProfileLink userId={event.actorId} label={event.actorName} />
                      {change && ` · ${change}`}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-xs text-muted-foreground">
              No activity recorded for this asset.
            </p>
          )}
        </div>
        {history.isSuccess && events.length > 0 && (history.data.meta?.totalPages ?? 1) > 1 && (
          <nav aria-label="Activity history pages" className="flex shrink-0 gap-2 border-t px-5 py-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Newer
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= (history.data.meta?.totalPages ?? 1)}
              onClick={() => setPage(page + 1)}
            >
              Older
            </Button>
          </nav>
        )}
      </div>
    </DetailPanel>
  );
}

function AssetRecord({ id }: { id: string }) {
  const assetQuery = useQuery({
    queryKey: ["assets", "detail", id],
    queryFn: ({ signal }) =>
      api<AssetDetail>(`/assets/${encodeURIComponent(id)}`, { signal }),
  });
  const params = { assetId: id };
  const returns = useRecords<ReturnRecord>(
    "/returns",
    assetQuery.isSuccess,
    params,
  );
  const reports = useRecords<DamageRecord>(
    "/damage-reports",
    assetQuery.isSuccess,
    params,
  );
  const tasks = useRecords<RepairRecord>(
    "/maintenance-tasks",
    assetQuery.isSuccess,
    params,
  );
  const transfers = useRecords<TransferRecord>(
    "/transfers",
    assetQuery.isSuccess,
    params,
  );
  if (assetQuery.isPending)
    return <Skeleton className="h-40 w-full" aria-label="Loading asset" />;
  if (assetQuery.isError)
    return (
      <ErrorState
        message={errorMessage(assetQuery.error)}
        retry={() => void assetQuery.refetch()}
      />
    );
  const asset = assetQuery.data.data;
  const pendingReturn = returns.data?.find(
    (row) =>
      row.assignmentId === asset.activeCustody?.id && openReturn(row.status),
  );
  const transferPending =
    transfers.data?.some((row) => row.status === "PENDING") ?? false;
  return (
    <div className="grid min-w-0 gap-6">
      <section
        aria-label="Asset Identity Summary"
        className="dash-panel flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] text-primary">
            <Laptop className="size-[22px]" aria-hidden="true" />
          </div>
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] text-primary">{asset.assetTag}</span>
              <span className="text-muted-foreground" aria-hidden="true">
                ·
              </span>
              <span className="dash-label">{asset.model.category.name}</span>
              <DashStatus
                label={`Status: ${asset.status}`}
                tone={currentTone(asset.status)}
              />
              <DashStatus
                label={`Condition: ${asset.condition}`}
                tone={currentTone(asset.condition)}
              />
              {transferPending && (
                <DashStatus label="Transfer pending receipt" tone="warning" />
              )}
            </div>
            <h1 className="break-words font-heading text-2xl leading-[30px] font-semibold">
              {asset.model.manufacturer} {asset.model.modelName}
            </h1>
            <p className="dash-mono">
              Serial: {asset.serialNumber} · {asset.location.name}
              {asset.department && ` · ${asset.department.name}`}
            </p>
          </div>
        </div>
        <AssetActions
          asset={asset}
          pendingReturn={pendingReturn}
          returnsLoaded={returns.isSuccess}
          transferPending={transferPending}
          transfersLoaded={transfers.isSuccess}
        />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Custody asset={asset} />
        <AssetInformation asset={asset} />
      </div>
      <div className="grid min-w-0 gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <AssignmentHistory assetId={id} />
          <OperationalRecords
            returns={returns}
            reports={reports}
            tasks={tasks}
            transfers={transfers}
          />
        </div>
        <div className="flex max-h-[min(34rem,calc(100dvh-5rem))] min-h-0 min-w-0 flex-col lg:col-span-5 lg:max-h-[calc(100dvh-5rem)] lg:[contain:size]">
          <ActivityHistory assetId={id} />
        </div>
      </div>
    </div>
  );
}

export function AssetDetails({ inventoryPath = "/inventory" }: { inventoryPath?: string }) {
  const { id = "" } = useParams();
  return <div data-slot="asset-details" className="grid min-w-0 gap-5">
    <DetailBack fallback={inventoryPath} fallbackLabel={inventoryPath === "/inventory" ? "Back to Inventory" : "Back to Assets"} />
    {/^\d+$/.test(id) ? <AssetRecord key={id} id={id} /> : <ErrorState message="This asset ID is invalid." />}
  </div>;
}
