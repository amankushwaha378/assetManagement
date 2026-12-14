import { useSearchFilter } from "@/hooks/use-debounced-search";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, History, Laptop, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { api, errorMessage } from "@/services/api";
import { shortDate } from "@/services/dashboard";
import { cn } from "@/lib/utils";
import type { User } from "@/services/session";
import { formatStatus, Timeline, type TimelineItem } from "@/shared/asset-ui";
import { CreateAssetRequest } from "@/shared/create-asset-request";
import { ErrorState } from "@/shared/feedback";
import { ConfirmRecordAction, RecordAction } from "@/shared/record-action";
import { ReportIncident } from "@/shared/report-incident";
import type { AssignmentReceiptSignature } from "@/shared/receipt-delivery";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { matches, nameOf, stamp, useRecords, WorkflowChips, WorkflowFilterBar, WorkflowHeader, WorkflowSearch, WorkflowStatus, WorkflowTable, WorkflowTabsList, type Named, type Person } from "@/shared/workflow-ui";

interface AssignmentDates {
  id: number;
  assignedAt: string;
  expectedReturnDate: string | null;
  returnedAt: string | null;
  lossReportId: number | null;
  receiptConfirmed: boolean;
  receiptConfirmedAt: string | null;
  assignedTo: Person;
  assignedBy: Person;
}

interface AssignedAssetRow extends AssignmentDates {
  assetTag: string;
  modelName: string;
  model: string;
  manufacturer: string;
  categoryName: string;
  assetStatus: string;
  assetCondition: string;
  hasPendingReturn: boolean;
}

interface AssignmentReturn {
  id: number;
  status: "INITIATED" | "RECEIVED" | "INSPECTED" | "COMPLETED" | "CANCELLED";
  createdAt: string;
  receivedAt: string | null;
  inspectedAt: string | null;
}

interface CustodyIncident {
  id: number;
  reportType: "DAMAGE" | "LOSS";
  status: string;
  description: string;
  incidentDate: string;
  updatedAt: string;
  reportedBy: Pick<Person, "firstName" | "lastName">;
  reviewedBy: Pick<Person, "firstName" | "lastName"> | null;
  reviewNote: string | null;
  maintenanceTasks: {
    id: number;
    status: string;
    maintenanceType: string;
    description: string;
    completionNotes: string | null;
    technician: Pick<Person, "firstName" | "lastName"> | null;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
  }[];
}

interface AssignedAssetDetail extends AssignmentDates {
  assetId: number;
  hasOpenDamageReport: boolean;
  custodyIncident: CustodyIncident | null;
  signature: AssignmentReceiptSignature | null;
  asset: {
    status: string;
    condition: string;
    serialNumber: string;
    warrantyExpiry: string | null;
    model: { description: string | null };
    location: Named;
    maintenanceTasks: { id: number; status: "PENDING" | "IN_PROGRESS" }[];
  };
  returns: AssignmentReturn[];
}

const statusTones = {
  ASSIGNED: "info", UNDER_REPAIR: "warning", LOST: "danger", AVAILABLE: "positive", RETIRED: "neutral",
} as const;

function AssetStatus({ status, returnedAt, lossReportId }: { status: string; returnedAt: string | null; lossReportId: number | null }) {
  if (lossReportId) return <DashStatus label="Lost" tone="danger" />;
  return <DashStatus label={returnedAt ? "Returned" : formatStatus(status)}
    tone={returnedAt ? "neutral" : statusTones[status as keyof typeof statusTones] ?? "neutral"} />;
}

function ReceiptStatus({ assignment }: { assignment: AssignmentDates }) {
  return <DashStatus
    label={assignment.receiptConfirmed ? "Confirmed" : assignment.returnedAt ? "Unconfirmed" : "Awaiting confirmation"}
    tone={assignment.receiptConfirmed ? "positive" : assignment.returnedAt ? "neutral" : "warning"} />;
}

function DateValue({ date, empty = "—" }: { date: string | null; empty?: string }) {
  return date ? <time dateTime={date}>{stamp(date)}</time> : empty;
}

function AssetDetailField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div className={cn("min-w-0", className)}>
    <dt className="dash-label">{label}</dt>
    <dd className="mt-1 wrap-break-word text-sm">{children}</dd>
  </div>;
}

function TicketDate({ date }: { date: string }) {
  return <time dateTime={date}>{shortDate(stamp(date))}</time>;
}

function TicketNote({ title, author, children }: { title: string; author?: string; children: string }) {
  return <div className="grid gap-1.5 border-s-2 border-primary/35 bg-muted/45 px-3.5 py-3">
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <p className="text-xs font-semibold">{title}</p>
      {author && <span className="text-xs text-muted-foreground">{author}</span>}
    </div>
    <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">{children}</p>
  </div>;
}

function RepairTaskProgress({ task, reviewNote, reportId }: {
  task: CustodyIncident["maintenanceTasks"][number]; reviewNote: string | null; reportId: number;
}) {
  const milestones = [
    { label: "Work scheduled", date: task.createdAt },
    { label: "Repair started", date: task.startedAt },
    { label: "Repair completed", date: task.completedAt },
  ];
  const reviewPrefix = `Auto-generated from Damage Report #${reportId}: `;
  const work = (task.description.startsWith(reviewPrefix) ? task.description.slice(reviewPrefix.length) : task.description).trim();

  return <li className="grid gap-3 py-4 first:pt-0 last:pb-0">
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
      <div className="grid gap-0.5">
        <h5 className="text-sm font-semibold">{formatStatus(task.maintenanceType)} maintenance</h5>
        <p className="text-xs text-muted-foreground"><span className="font-mono">MNT-{task.id}</span>
          {task.technician && <> · {nameOf(task.technician)}</>}
        </p>
      </div>
      <WorkflowStatus status={task.status} />
    </div>
    {work && work !== reviewNote?.trim() && <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{work}</p>}
    <ol aria-label="Repair activity" className="grid rounded-lg bg-muted/45 px-3.5 py-1">
      {milestones.map(({ label, date }) => date && <li key={label}
        className="relative flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 ps-4 text-xs before:absolute before:start-0 before:top-[13px] before:size-1.5 before:rounded-full before:bg-primary after:absolute after:start-[2.5px] after:top-[19px] after:bottom-[-13px] after:w-px after:bg-border last:after:hidden">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground"><TicketDate date={date} /></span>
      </li>)}
    </ol>
    {task.completionNotes?.trim() && <TicketNote title="Repair remarks">{task.completionNotes}</TicketNote>}
  </li>;
}

function IncidentTicket({ ticket, assetTag }: { ticket: CustodyIncident; assetTag: string }) {
  const type = ticket.reportType === "DAMAGE" ? "Damage report" : "Loss report";
  const ticketNumber = `DHR-${ticket.id}`;

  return <section aria-label="Damage or loss ticket" className="grid gap-3 rounded-xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="grid gap-1">
        <h3 className="font-heading text-base font-semibold">{type}</h3>
        <div className="flex flex-wrap items-center gap-2"><span className="dash-mono">{ticketNumber}</span><WorkflowStatus status={ticket.status} /></div>
      </div>
      <Dialog>
        <DialogTrigger asChild><Button size="sm" variant="outline">View ticket</Button></DialogTrigger>
        <DialogContent className="sm:max-w-xl sm:[--overlay-gutter:1.5rem] [&>[data-slot=dialog-scroll]]:gap-5">
          <DialogHeader className="-mt-[var(--overlay-gutter)] bg-muted/50 pt-5 pb-4 sm:pt-6 sm:pb-5">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary">
                <FileText className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="grid min-w-0 gap-1">
                <DialogTitle className="text-[1.2rem] sm:text-[1.375rem]">{type} {ticketNumber}</DialogTitle>
                <DialogDescription>Asset <span className="font-mono text-xs font-medium text-foreground">{assetTag}</span></DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <dl className="grid grid-cols-2 items-start gap-x-3 gap-y-3 rounded-lg border px-3.5 py-3 sm:grid-cols-3 sm:gap-x-5 sm:px-4">
            <AssetDetailField label="Report status" className="col-span-2 sm:col-span-1"><WorkflowStatus status={ticket.status} /></AssetDetailField>
            <AssetDetailField label="Incident date"><TicketDate date={ticket.incidentDate} /></AssetDetailField>
            <AssetDetailField label="Last updated"><TicketDate date={ticket.updatedAt} /></AssetDetailField>
          </dl>
          <section aria-label="Incident details" className="grid gap-1.5">
            <h4 className="font-heading text-base font-semibold">Incident details</h4>
            <p className="text-xs text-muted-foreground">Reported by {nameOf(ticket.reportedBy)}</p>
            <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">{ticket.description}</p>
          </section>
          {ticket.reviewNote?.trim() && <TicketNote title="Review remarks" author={ticket.reviewedBy ? nameOf(ticket.reviewedBy) : undefined}>
            {ticket.reviewNote}
          </TicketNote>}
          {(ticket.reportType === "DAMAGE" || ticket.maintenanceTasks.length > 0) && <section aria-label="Repair progress" className="grid gap-3.5">
            <h4 className="font-heading text-base font-semibold">Repair progress</h4>
            {ticket.maintenanceTasks.length ? <ul className="divide-y divide-border">
              {ticket.maintenanceTasks.map((task) => <RepairTaskProgress key={task.id} task={task} reviewNote={ticket.reviewNote} reportId={ticket.id} />)}
            </ul> : <div className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
              <Wrench className="size-4 shrink-0" aria-hidden="true" />No repair tasks linked to this ticket.
            </div>}
          </section>}
        </DialogContent>
      </Dialog>
    </div>
  </section>;
}

function assignmentHistory(assignment: AssignedAssetDetail): TimelineItem[] {
  const events: TimelineItem[] = [
    { id: "assigned", title: "Assigned to you", date: assignment.assignedAt, detail: <>Assigned by <UserProfileLink person={assignment.assignedBy} /></> },
  ];
  if (assignment.receiptConfirmedAt) events.push({ id: "receipt", title: "Physical receipt confirmed", date: assignment.receiptConfirmedAt });
  for (const record of assignment.returns) {
    const detail = `RET-${record.id}`;
    events.push({ id: `${detail}-initiated`, title: record.status === "CANCELLED" ? "Return requested (later cancelled)" : "Return requested", date: record.createdAt, detail });
    if (record.receivedAt) events.push({ id: `${detail}-received`, title: "Asset received for return", date: record.receivedAt, detail });
    if (record.inspectedAt) events.push({ id: `${detail}-inspected`, title: "Return inspected", date: record.inspectedAt, detail });
  }
  if (assignment.returnedAt) events.push({ id: "returned", title: "Assignment closed", date: assignment.returnedAt });
  return events.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

function AssignedAssetDrawer({ row, userId, close, restoreFocus }: {
  row?: AssignedAssetRow; userId: number; close: () => void; restoreFocus: () => void;
}) {
  const id = row?.id;
  const query = useQuery({
    queryKey: ["assignments", "detail", id], enabled: id !== undefined,
    queryFn: async ({ signal }) => (await api<AssignedAssetDetail>(`/assignments/${id}`, { signal })).data,
    staleTime: 0,
    refetchInterval: ({ state }) => state.data?.custodyIncident ? 15_000 : false,
  });
  const assignment = query.data?.assignedTo.id === userId ? query.data : undefined;
  const asset = assignment?.asset;
  const active = Boolean(assignment && !assignment.returnedAt);
  const pendingReturn = assignment?.returns.find(({ status }) => status !== "CANCELLED" && status !== "COMPLETED");
  const maintenance = asset?.maintenanceTasks[0];

  return <Sheet open={Boolean(row)} onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent closeLabel="Close asset details"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      {row && <SheetHeader>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-primary">{row.assetTag}</span>
          <AssetStatus status={asset?.status ?? row.assetStatus} returnedAt={assignment ? assignment.returnedAt : row.returnedAt}
            lossReportId={(assignment ?? row).lossReportId} />
        </div>
        <SheetTitle>{row.model}</SheetTitle>
        <SheetDescription>{row.manufacturer} · {row.categoryName}</SheetDescription>
      </SheetHeader>}
      <SheetBody>
        {query.isPending && <Skeleton className="h-48" aria-label="Loading asset details" />}
        {query.isError && <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />}
        {query.isSuccess && !assignment && <ErrorState message="This assignment is unavailable." />}
        {!query.isError && row && assignment && asset && <>
          {active && asset.status !== "LOST" && <section aria-label="Asset actions" className="grid gap-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap gap-2">
              {!assignment.receiptConfirmed && (assignment.signature
                ? <Button size="sm" asChild><Link to={`/sign?assignment=${assignment.id}`}>Review &amp; Sign Receipt</Link></Button>
                : <ConfirmRecordAction label="Confirm Receipt" endpoint={`/assignments/${assignment.id}/confirm-receipt`}
                onSaved={close} successMessage={`Receipt confirmed for ${row.assetTag}`}
                description={`Confirm you have physically received ${row.assetTag}. This records the receipt on your assignment.`} />)}
              {!pendingReturn && <RecordAction compact label="Request Return" submitLabel="Submit Return Request" cancelButton
                onSaved={close} successMessage={`Return requested for ${row.assetTag}`}
                description={`Request the return of ${row.assetTag} for inspection.`} endpoint="/returns" body={{ assignmentId: assignment.id }} fields={[
                  { name: "reason", label: "Reason for Return", type: "textarea", required: true, minLength: 3, maxLength: 500 },
                  { name: "expectedReturnDate", label: "Expected Return Date (Optional)", type: "date", todayLimit: "min" },
                ]} />}
              {assignment.receiptConfirmed && !assignment.hasOpenDamageReport && asset.status !== "RETIRED" && <ReportIncident compact label="Report Damage or Loss"
                onSaved={close} successMessage={`Incident reported for ${row.assetTag}`}
                description={`Record an incident for ${row.assetTag}.`} assetId={assignment.assetId} />}
            </div>
            {!assignment.receiptConfirmed
              ? <p className="text-xs text-muted-foreground">Confirm receipt before reporting damage or loss.</p>
              : assignment.hasOpenDamageReport && !assignment.custodyIncident && <p className="text-xs text-muted-foreground">This asset already has an open damage or loss report.</p>}
            {pendingReturn && <p className="text-xs text-muted-foreground">Return RET-{pendingReturn.id} · {formatStatus(pendingReturn.status)}</p>}
          </section>}
          {assignment.custodyIncident && <IncidentTicket ticket={assignment.custodyIncident} assetTag={row.assetTag} />}
          {active && asset.status === "UNDER_REPAIR" && <section className="flex items-start gap-2 rounded-md border bg-[var(--warning-surface)] p-3.5 text-[var(--warning-text)]">
            <Wrench className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="grid gap-1">
              <h3 className="text-sm font-semibold">Under Maintenance</h3>
              <p className="text-xs">{maintenance ? `MNT-${maintenance.id} · ${formatStatus(maintenance.status)}` : "Awaiting maintenance updates"}</p>
            </div>
          </section>}
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-base font-semibold">Asset Specifications &amp; Identity</h3>
            {asset.model.description && <p className="wrap-break-word whitespace-pre-wrap text-sm text-muted-foreground">{asset.model.description}</p>}
            <dl className="grid grid-cols-2 gap-3">
              <AssetDetailField label="Serial Number">{asset.serialNumber}</AssetDetailField>
              <AssetDetailField label="Current Condition">{formatStatus(asset.condition)}</AssetDetailField>
              <AssetDetailField label="Current Location">{asset.location.name}</AssetDetailField>
              <AssetDetailField label="Warranty Expiry"><DateValue date={asset.warrantyExpiry} /></AssetDetailField>
            </dl>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-base font-semibold">Assignment &amp; Receipt</h3>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <AssetDetailField label="Assigned Date"><DateValue date={assignment.assignedAt} /></AssetDetailField>
              {assignment.returnedAt ? <AssetDetailField label={assignment.lossReportId ? "Closed Due to Loss" : "Returned"}><DateValue date={assignment.returnedAt} /></AssetDetailField>
                : <AssetDetailField label="Return Due"><DateValue date={assignment.expectedReturnDate} empty="Ongoing" /></AssetDetailField>}
              <AssetDetailField label="Receipt Status"><ReceiptStatus assignment={assignment} /></AssetDetailField>
            </dl>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-base font-semibold">Assignment History</h3>
            <Timeline items={assignmentHistory(assignment)} />
          </section>
        </>}
      </SheetBody>
    </SheetContent>
  </Sheet>;
}

const activeAssetFilters = [
  { value: "all", label: "All", match: () => true },
  { value: "receipt", label: "Awaiting Receipt", match: (row: AssignedAssetRow) => !row.receiptConfirmed },
  { value: "return", label: "Pending Returns", match: (row: AssignedAssetRow) => row.hasPendingReturn },
  { value: "maintenance", label: "Under Maintenance", match: (row: AssignedAssetRow) => row.assetStatus === "UNDER_REPAIR" },
] as const;

export default function MyAssets({ user }: { user: User }) {
  const list = useRecords<AssignedAssetRow>("/assignments", true, { assignedTo: String(user.id) });
  const details = useRowDetails();
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "history" ? "history" : "active";
  const [status, setStatus] = useState<(typeof activeAssetFilters)[number]["value"]>("all");
  const [page, setPage] = useState(1);
  const { search, searchInput } = useSearchFilter(setPage);
  const rows = (list.data ?? []).filter((row) => row.assignedTo.id === user.id);
  const active = rows.filter((row) => !row.returnedAt);
  const history = rows.filter((row) => row.returnedAt);
  const statusFilter = activeAssetFilters.find(({ value }) => value === status) ?? activeAssetFilters[0];
  const visible = (view === "active" ? active.filter(statusFilter.match) : history).filter((row) =>
    matches(search, row.assetTag, row.modelName, row.categoryName));
  const views = [
    { value: "active", label: "Active Assets", icon: Laptop, count: list.isSuccess ? active.length : undefined },
    { value: "history", label: "Assignment History", icon: History, count: list.isSuccess ? history.length : undefined },
  ] as const;
  const filtering = Boolean(search.trim()) || (view === "active" && status !== "all");
  const searchField = <WorkflowSearch {...searchInput} label="Search tag, model, or category…" />;

  const tabContent = <>
    {view === "active" ? <WorkflowFilterBar
      label="Asset filters"
      chips={
        <WorkflowChips label="Asset status" value={status}
          change={(next) => { setStatus(next); setPage(1); }}
          items={activeAssetFilters.map(({ value, label, match }) => ({
            value, label, count: list.isSuccess ? active.filter(match).length : undefined,
          }))} />
      }
    >
      {searchField}
    </WorkflowFilterBar> : <section aria-label="History filters" className="dash-panel px-4 py-3">
      {searchField}
    </section>}
    <WorkflowTable title={view === "active" ? "My Assigned Assets" : "Assignment History"}
      unit={visible.length === 1 ? "asset" : "assets"} rows={visible} compact className="[&_[data-slot=table-cell]]:py-2"
      page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={["Asset Tag", "Asset", "Category", "Status", ...(view === "active" ? ["Condition"] : []), "Assigned Date", view === "active" ? "Expected Return Date" : "Closed Date", "Receipt"]}
      empty={filtering ? "No matching assets" : view === "active" ? "No active assets" : "No past assignments"}
      render={(row) => <>
        <TableCell><RowDetailButton className="font-mono text-xs font-medium" aria-label={`Details for ${row.assetTag}`}
          onClick={(event) => details.open(event, row.id)}>{row.assetTag}</RowDetailButton></TableCell>
        <TableCell className="text-xs"><span className="font-medium">{row.model}</span><p className="text-muted-foreground">{row.manufacturer}</p></TableCell>
        <TableCell className="text-xs text-muted-foreground">{row.categoryName}</TableCell>
        <TableCell><AssetStatus status={row.assetStatus} returnedAt={row.returnedAt} lossReportId={row.lossReportId} /></TableCell>
        {view === "active" && <TableCell className="text-xs">{formatStatus(row.assetCondition)}</TableCell>}
        <TableCell className="dash-mono"><DateValue date={row.assignedAt} /></TableCell>
        <TableCell className="dash-mono"><DateValue date={view === "active" ? row.expectedReturnDate : row.returnedAt} empty="Ongoing" /></TableCell>
        <TableCell><ReceiptStatus assignment={row} /></TableCell>
      </>} />
  </>;

  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="My Assigned Assets" description="Review your equipment, confirm delivery, and manage returns or incident reports.">
      <CreateAssetRequest personal label="Request Asset" />
    </WorkflowHeader>
    <Tabs.Root value={view} className="grid min-w-0 gap-4" onValueChange={(next) => {
      setPage(1);
      setParams((previous) => {
        const updated = new URLSearchParams(previous);
        if (next === "history") updated.set("tab", next);
        else updated.delete("tab");
        return updated;
      });
    }}>
      <WorkflowTabsList label="Asset views" items={views} />
      {views.map(({ value }) => <Tabs.Content key={value} value={value} className="grid min-w-0 gap-4">
        {view === value && tabContent}
      </Tabs.Content>)}
    </Tabs.Root>
    <AssignedAssetDrawer row={rows.find(({ id }) => id === details.id)} userId={user.id} close={details.close} restoreFocus={details.restoreFocus} />
  </div>;
}
