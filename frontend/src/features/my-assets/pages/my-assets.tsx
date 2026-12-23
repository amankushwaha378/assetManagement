import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, History, Laptop, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { shortDate } from "@/features/dashboard/api/dashboard";
import { cn } from "@/lib/utils";
import type { User } from "@/features/auth/session";
import { isOperator } from "@/features/auth/permissions";
import { Timeline, type TimelineItem } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { ErrorState } from "@/components/common/feedback";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  matches,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowStatus,
  WorkflowTable,
  WorkflowTabsList,
} from "@/shared/workflow-ui";
import type {
  AssignmentDates,
  AssignedAssetRow,
  AssignedAssetDetail,
  CustodyIncident,
} from "../assigned-asset-records";
import {
  assignedAssetRowActions,
  PersonalAssetActions,
} from "../components/personal-asset-actions";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";

const statusTones = {
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  LOST: "danger",
  AVAILABLE: "positive",
  RETIRED: "neutral",
} as const;

function AssetStatus({
  status,
  returnedAt,
  lossReportId,
}: {
  status: string;
  returnedAt: string | null;
  lossReportId: number | null;
}) {
  if (lossReportId) return <DashStatus label="Lost" tone="danger" />;
  return (
    <DashStatus
      label={returnedAt ? "Returned" : formatStatus(status)}
      tone={
        returnedAt
          ? "neutral"
          : (statusTones[status as keyof typeof statusTones] ?? "neutral")
      }
    />
  );
}

function ReceiptStatus({ assignment }: { assignment: AssignmentDates }) {
  return (
    <DashStatus
      label={
        assignment.receiptConfirmed
          ? "Confirmed"
          : assignment.returnedAt
            ? "Unconfirmed"
            : "Awaiting confirmation"
      }
      tone={
        assignment.receiptConfirmed
          ? "positive"
          : assignment.returnedAt
            ? "neutral"
            : "warning"
      }
    />
  );
}

function DateValue({
  date,
  empty = "—",
}: {
  date: string | null;
  empty?: string;
}) {
  return date ? <time dateTime={date}>{stamp(date)}</time> : empty;
}

function AssetDetailField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="dash-label">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm">{children}</dd>
    </div>
  );
}

function TicketDate({ date }: { date: string }) {
  return <time dateTime={date}>{shortDate(stamp(date))}</time>;
}

function TicketNote({
  title,
  author,
  children,
}: {
  title: string;
  author?: string;
  children: string;
}) {
  return (
    <div className="grid gap-1.5 border-s-2 border-primary/35 bg-muted/45 px-3.5 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <p className="text-xs font-semibold">{title}</p>
        {author && (
          <span className="text-xs text-muted-foreground">{author}</span>
        )}
      </div>
      <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">
        {children}
      </p>
    </div>
  );
}

function RepairTaskProgress({
  task,
  reviewNote,
  reportId,
}: {
  task: CustodyIncident["maintenanceTasks"][number];
  reviewNote: string | null;
  reportId: number;
}) {
  const milestones = [
    { label: "Work scheduled", date: task.createdAt },
    { label: "Repair started", date: task.startedAt },
    { label: "Repair completed", date: task.completedAt },
  ];
  const reviewPrefix = `Auto-generated from Damage Report #${reportId}: `;
  const work = (
    task.description.startsWith(reviewPrefix)
      ? task.description.slice(reviewPrefix.length)
      : task.description
  ).trim();

  return (
    <li className="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <div className="grid gap-0.5">
          <h5 className="text-sm font-semibold">
            {formatStatus(task.maintenanceType)} maintenance
          </h5>
          <p className="text-xs text-muted-foreground">
            <span className="font-mono">MNT-{task.id}</span>
            {task.technician && <> · {nameOf(task.technician)}</>}
          </p>
        </div>
        <WorkflowStatus status={task.status} />
      </div>
      {work && work !== reviewNote?.trim() && (
        <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {work}
        </p>
      )}
      <ol
        aria-label="Repair activity"
        className="grid rounded-lg bg-muted/45 px-3.5 py-1"
      >
        {milestones.map(
          ({ label, date }) =>
            date && (
              <li
                key={label}
                className="relative flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 ps-4 text-xs before:absolute before:start-0 before:top-[13px] before:size-1.5 before:rounded-full before:bg-primary after:absolute after:start-[2.5px] after:top-[19px] after:bottom-[-13px] after:w-px after:bg-border last:after:hidden"
              >
                <span className="font-medium">{label}</span>
                <span className="tabular-nums text-muted-foreground">
                  <TicketDate date={date} />
                </span>
              </li>
            ),
        )}
      </ol>
      {task.completionNotes?.trim() && (
        <TicketNote title="Repair remarks">{task.completionNotes}</TicketNote>
      )}
    </li>
  );
}

function IncidentTicket({
  ticket,
  assetTag,
}: {
  ticket: CustodyIncident;
  assetTag: string;
}) {
  const type = ticket.reportType === "DAMAGE" ? "Damage report" : "Loss report";
  const ticketNumber = `DHR-${ticket.id}`;

  return (
    <section
      aria-label="Damage or loss ticket"
      className="grid gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <h3 className="font-heading text-base font-semibold">{type}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="dash-mono">{ticketNumber}</span>
            <WorkflowStatus status={ticket.status} />
          </div>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              View ticket
            </Button>
          </DialogTrigger>
          <DialogContent className="responsive-workflow-dialog max-w-[34rem] [&>[data-slot=dialog-scroll]]:gap-3">
            <DialogHeader className="-mt-[var(--overlay-gutter)] bg-muted/50 pt-3 pb-3">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary">
                  <FileText className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="grid min-w-0 gap-1">
                  <DialogTitle className="text-[1.2rem] sm:text-[1.375rem]">
                    {type} {ticketNumber}
                  </DialogTitle>
                  <DialogDescription>
                    Asset{" "}
                    <span className="font-mono text-xs font-medium text-foreground">
                      {assetTag}
                    </span>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <dl className="grid grid-cols-2 items-start gap-x-3 gap-y-3 rounded-lg border px-3.5 py-3 sm:grid-cols-3 sm:gap-x-5 sm:px-4">
              <AssetDetailField
                label="Report status"
                className="col-span-2 sm:col-span-1"
              >
                <WorkflowStatus status={ticket.status} />
              </AssetDetailField>
              <AssetDetailField label="Incident date">
                <TicketDate date={ticket.incidentDate} />
              </AssetDetailField>
              <AssetDetailField label="Last updated">
                <TicketDate date={ticket.updatedAt} />
              </AssetDetailField>
            </dl>
            <section aria-label="Incident details" className="grid gap-1.5">
              <h4 className="font-heading text-base font-semibold">
                Incident details
              </h4>
              <p className="text-xs text-muted-foreground">
                Reported by {nameOf(ticket.reportedBy)}
              </p>
              <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">
                {ticket.description}
              </p>
            </section>
            {ticket.reviewNote?.trim() && (
              <TicketNote
                title="Review remarks"
                author={
                  ticket.reviewedBy ? nameOf(ticket.reviewedBy) : undefined
                }
              >
                {ticket.reviewNote}
              </TicketNote>
            )}
            {(ticket.reportType === "DAMAGE" ||
              ticket.maintenanceTasks.length > 0) && (
              <section aria-label="Repair progress" className="grid gap-3.5">
                <h4 className="font-heading text-base font-semibold">
                  Repair progress
                </h4>
                {ticket.maintenanceTasks.length ? (
                  <ul className="divide-y divide-border">
                    {ticket.maintenanceTasks.map((task) => (
                      <RepairTaskProgress
                        key={task.id}
                        task={task}
                        reviewNote={ticket.reviewNote}
                        reportId={ticket.id}
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
                    <Wrench className="size-4 shrink-0" aria-hidden="true" />
                    No repair tasks linked to this ticket.
                  </div>
                )}
              </section>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}

function assignmentHistory(assignment: AssignedAssetDetail): TimelineItem[] {
  const events: TimelineItem[] = [
    {
      id: "assigned",
      title: "Assigned to you",
      date: assignment.assignedAt,
      detail: (
        <>
          Assigned by <UserProfileLink person={assignment.assignedBy} />
        </>
      ),
    },
  ];
  if (assignment.receiptConfirmedAt)
    events.push({
      id: "receipt",
      title: "Physical receipt confirmed",
      date: assignment.receiptConfirmedAt,
    });
  for (const record of assignment.returns) {
    const detail = `RET-${record.id}`;
    events.push({
      id: `${detail}-initiated`,
      title:
        record.status === "CANCELLED"
          ? "Return requested (later cancelled)"
          : "Return requested",
      date: record.createdAt,
      detail,
    });
    if (record.receivedAt)
      events.push({
        id: `${detail}-received`,
        title: "Asset received for return",
        date: record.receivedAt,
        detail,
      });
    if (record.inspectedAt)
      events.push({
        id: `${detail}-inspected`,
        title: "Return inspected",
        date: record.inspectedAt,
        detail,
      });
  }
  if (assignment.returnedAt)
    events.push({
      id: "returned",
      title: "Assignment closed",
      date: assignment.returnedAt,
    });
  return events.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

function AssignedAssetDrawer({
  row,
  user,
  close,
  restoreFocus,
}: {
  row?: AssignedAssetRow;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = row?.id;
  const query = useQuery({
    queryKey: ["assignments", "detail", id],
    enabled: id !== undefined,
    queryFn: async ({ signal }) =>
      (await api<AssignedAssetDetail>(`/assignments/${id}`, { signal })).data,
    staleTime: 0,
    refetchInterval: ({ state }) =>
      state.data?.custodyIncident ? 15_000 : false,
  });
  const assignment =
    query.data?.assignedTo.id === user.id ? query.data : undefined;
  const asset = assignment?.asset;
  const active = Boolean(assignment && !assignment.returnedAt);
  const maintenance = asset?.maintenanceTasks[0];

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close asset details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {row && (
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2">
              {assignment && isOperator(user) ? (
                <DetailLink
                  className="min-w-0 font-mono text-xs wrap-anywhere text-primary hover:underline"
                  to={`/inventory/${assignment.assetId}`}
                >
                  {row.assetTag}
                </DetailLink>
              ) : (
                <span className="min-w-0 font-mono text-xs wrap-anywhere text-muted-foreground">
                  {row.assetTag}
                </span>
              )}
              <AssetStatus
                status={asset?.status ?? row.assetStatus}
                returnedAt={assignment ? assignment.returnedAt : row.returnedAt}
                lossReportId={(assignment ?? row).lossReportId}
              />
            </div>
            <SheetTitle>{row.model}</SheetTitle>
            <SheetDescription>
              {row.manufacturer} · {row.categoryName}
            </SheetDescription>
          </SheetHeader>
        )}
        <SheetBody>
          {query.isPending && (
            <Skeleton className="h-48" aria-label="Loading asset details" />
          )}
          {query.isError && (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          )}
          {query.isSuccess && !assignment && (
            <ErrorState message="This assignment is unavailable." />
          )}
          {!query.isError && row && assignment && asset && (
            <>
              <PersonalAssetActions
                assignment={assignment}
                assetTag={row.assetTag}
                close={close}
              />
              {assignment.custodyIncident && (
                <IncidentTicket
                  ticket={assignment.custodyIncident}
                  assetTag={row.assetTag}
                />
              )}
              {active && asset.status === "UNDER_REPAIR" && (
                <section className="flex items-start gap-2 rounded-md border bg-[var(--warning-surface)] p-3.5 text-[var(--warning-text)]">
                  <Wrench
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="grid gap-1">
                    <h3 className="text-sm font-semibold">Under Maintenance</h3>
                    <p className="text-xs">
                      {maintenance
                        ? `MNT-${maintenance.id} · ${formatStatus(maintenance.status)}`
                        : "Awaiting maintenance updates"}
                    </p>
                  </div>
                </section>
              )}
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Asset Specifications &amp; Identity
                </h3>
                {asset.model.description && (
                  <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted-foreground">
                    {asset.model.description}
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-3">
                  <AssetDetailField label="Serial Number">
                    {asset.serialNumber}
                  </AssetDetailField>
                  <AssetDetailField label="Current Condition">
                    {formatStatus(asset.condition)}
                  </AssetDetailField>
                  <AssetDetailField label="Warranty Expiry">
                    <DateValue date={asset.warrantyExpiry} />
                  </AssetDetailField>
                </dl>
              </section>
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Assignment &amp; Receipt
                </h3>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <AssetDetailField label="Assigned Date">
                    <DateValue date={assignment.assignedAt} />
                  </AssetDetailField>
                  {assignment.returnedAt ? (
                    <AssetDetailField
                      label={
                        assignment.lossReportId
                          ? "Closed Due to Loss"
                          : "Returned"
                      }
                    >
                      <DateValue date={assignment.returnedAt} />
                    </AssetDetailField>
                  ) : (
                    <AssetDetailField label="Return Due">
                      <DateValue
                        date={assignment.expectedReturnDate}
                        empty="Ongoing"
                      />
                    </AssetDetailField>
                  )}
                  <AssetDetailField label="Receipt Status">
                    <ReceiptStatus assignment={assignment} />
                  </AssetDetailField>
                </dl>
              </section>
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Assignment History
                </h3>
                <Timeline items={assignmentHistory(assignment)} />
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

const activeAssetFilters = [
  { value: "all", label: "All", match: () => true },
  {
    value: "receipt",
    label: "Awaiting Receipt",
    match: (row: AssignedAssetRow) => !row.receiptConfirmed,
  },
  {
    value: "return",
    label: "Pending Returns",
    match: (row: AssignedAssetRow) => row.hasPendingReturn,
  },
  {
    value: "maintenance",
    label: "Under Maintenance",
    match: (row: AssignedAssetRow) => row.assetStatus === "UNDER_REPAIR",
  },
] as const;

const columnPriorities = {
  Category: "wide",
  Condition: "wide",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
  "Closed Date": "medium",
} as const;

export default function MyAssets({ user }: { user: User }) {
  const list = useRecords<AssignedAssetRow>("/assignments", true, {
    assignedTo: String(user.id),
  });
  const details = useRowDetails();
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "history" ? "history" : "active";
  const [status, setStatus] =
    useState<(typeof activeAssetFilters)[number]["value"]>("all");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = (list.data ?? []).filter((row) => row.assignedTo.id === user.id);
  const active = rows.filter((row) => !row.returnedAt);
  const history = rows.filter((row) => row.returnedAt);
  const statusFilter =
    activeAssetFilters.find(({ value }) => value === status) ??
    activeAssetFilters[0];
  const visible = sortRecords(
    (view === "active" ? active.filter(statusFilter.match) : history).filter(
      (row) => matches(search, row.assetTag, row.modelName, row.categoryName),
    ),
    sort.value,
    (row) => row.assignedAt,
    { name: (row) => row.assetTag },
  );
  const views = [
    {
      value: "active",
      label: "Active Assets",
      icon: Laptop,
      count: list.isSuccess ? active.length : undefined,
    },
    {
      value: "history",
      label: "Assignment History",
      icon: History,
      count: list.isSuccess ? history.length : undefined,
    },
  ] as const;
  const filtering =
    Boolean(search.trim()) || (view === "active" && status !== "all");
  const searchField = (
    <WorkflowSearch
      {...searchInput}
      label="Search tag, model, or category…"
      placeholder="Search assets…"
    />
  );

  const tabContent = (
    <>
      <WorkflowFilterBar
        responsive
        label="Asset filters"
        chips={
          view === "active" && (
            <WorkflowChips
              segmented
              label="Asset status"
              value={status}
              change={(next) => {
                setStatus(next);
                setPage(1);
              }}
              items={activeAssetFilters.map(({ value, label, match }) => ({
                value,
                label,
                count: list.isSuccess ? active.filter(match).length : undefined,
              }))}
            />
          )
        }
        search={searchField}
      >
        <ResetFiltersButton
          disabled={!filtering && sort.value === "newest"}
          onReset={() => {
            resetSearch();
            setStatus("all");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title={view === "active" ? "My Assigned Assets" : "Assignment History"}
        unit={visible.length === 1 ? "asset" : "assets"}
        rows={visible}
        compact
        columnPriorities={columnPriorities}
        className="[&_[data-slot=table-cell]]:py-2"
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{ Asset: sort.name, "Assigned Date": sort.date }}
        headers={[
          "Asset",
          "Category",
          "Status",
          ...(view === "active" ? ["Condition"] : []),
          "Assigned Date",
          view === "active" ? "Expected Return Date" : "Closed Date",
          "Receipt",
          "Actions",
        ]}
        empty={
          filtering
            ? "No matching assets"
            : view === "active"
              ? "No active assets"
              : "No past assignments"
        }
        render={(row) => (
          <>
            <TableCell>
              <div className="grid min-w-0 justify-items-start gap-0.5 wrap-anywhere">
                <span className="font-medium">{row.modelName}</span>
                <RowDetailButton
                  id={`my-asset-detail-${row.id}`}
                  data-row-action={undefined}
                  className="cursor-pointer rounded-sm font-mono text-xs focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                  aria-label={`Details for ${row.assetTag}`}
                  onClick={(event) => details.open(event, row.id)}
                >
                  {row.assetTag}
                </RowDetailButton>
              </div>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Category}
              className="text-xs text-muted-foreground"
            >
              {row.categoryName}
            </TableCell>
            <TableCell>
              <AssetStatus
                status={row.assetStatus}
                returnedAt={row.returnedAt}
                lossReportId={row.lossReportId}
              />
            </TableCell>
            {view === "active" && (
              <TableCell
                data-column-priority={columnPriorities.Condition}
                className="text-xs"
              >
                {formatStatus(row.assetCondition)}
              </TableCell>
            )}
            <TableCell
              data-column-priority={columnPriorities["Assigned Date"]}
              className="dash-mono"
            >
              <DateValue date={row.assignedAt} />
            </TableCell>
            <TableCell
              data-column-priority={
                columnPriorities[
                  view === "active" ? "Expected Return Date" : "Closed Date"
                ]
              }
              className="dash-mono"
            >
              <DateValue
                date={
                  view === "active" ? row.expectedReturnDate : row.returnedAt
                }
                empty="Ongoing"
              />
            </TableCell>
            <TableCell>
              <ReceiptStatus assignment={row} />
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={row.assetTag}
                detailButtonId={`my-asset-detail-${row.id}`}
                actions={assignedAssetRowActions(row)}
              />
            </TableCell>
          </>
        )}
      />
    </>
  );

  return (
    <div className="grid min-w-0 gap-5">
      <Tabs.Root
        value={view}
        className="grid min-w-0 gap-4"
        onValueChange={(next) => {
          setPage(1);
          setParams((previous) => {
            const updated = new URLSearchParams(previous);
            if (next === "history") updated.set("tab", next);
            else updated.delete("tab");
            return updated;
          });
        }}
      >
        <WorkflowTabsList compact label="Asset views" items={views} />
        {views.map(({ value }) => (
          <Tabs.Content
            key={value}
            value={value}
            className="grid min-w-0 gap-4"
          >
            {view === value && tabContent}
          </Tabs.Content>
        ))}
      </Tabs.Root>
      <AssignedAssetDrawer
        row={rows.find(({ id }) => id === details.id)}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
