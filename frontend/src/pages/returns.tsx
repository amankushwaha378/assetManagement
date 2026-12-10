import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, LockKeyhole, RotateCcw } from "lucide-react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { api, errorMessage } from "@/services/api";
import { downloadCsv } from "@/lib/csv";
import { assetConditions } from "@/services/assets";
import type { User } from "@/services/session";
import { DetailSection, formatStatus } from "@/shared/asset-ui";
import { ErrorState } from "@/shared/feedback";
import { FormField, SubmitButton } from "@/shared/form-field";
import { ConfirmRecordAction, useRecordMutation } from "@/shared/record-action";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import {
  ExportCsvButton, WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader, WorkflowMetrics, WorkflowSearch, WorkflowTable,
  matches, modelOf, nameOf, stamp, useRecords, type AssetRef, type Named, type Person,
} from "@/shared/workflow-ui";

const stages = {
  INITIATED: { label: "Awaiting Receipt", title: "Awaiting Physical Receipt", action: "Receive", tone: "warning" },
  RECEIVED: { label: "Awaiting Inspection", title: "Awaiting Inspection", action: "Inspect", tone: "info" },
  INSPECTED: { label: "Inspected", title: "Inspected — Ready to Complete", action: "Complete", tone: "info" },
  COMPLETED: { label: "Completed", title: "Completed Returns", action: "View", tone: "positive" },
  CANCELLED: { label: "Cancelled", title: "Cancelled Returns", action: "View", tone: "neutral" },
} as const;
type Stage = keyof typeof stages;
const queueStages = ["INITIATED", "RECEIVED", "INSPECTED", "COMPLETED"] as const;
const isOpen = (status: Stage) => status !== "COMPLETED" && status !== "CANCELLED";
const returnCode = (id: number) => `RET-${id}`;
const headers = ["Return ID", "Asset", "Assigned To", "Reason", "Expected Return Date", "Initiated Date", "Status"];

interface ReturnRow {
  id: number;
  assignmentId: number;
  assetId: number;
  assetTag: string;
  modelName: string;
  custodian: Person & { department: Named | null };
  reason: string | null;
  expectedReturnDate: string | null;
  createdAt: string;
  status: Stage;
}

interface ReturnDetail {
  id: number;
  assignmentId: number;
  assignment: { asset: AssetRef; assignedTo: Person; returnedAt: string | null };
  initiatedBy: Person;
  receivedBy: Person | null;
  inspectedBy: Person | null;
  reason: string | null;
  expectedReturnDate: string | null;
  createdAt: string;
  receivedAt: string | null;
  inspectedAt: string | null;
  inspectedCondition: string | null;
  inspectionOutcome: string | null;
  inspectionNotes: string | null;
  status: Stage;
}

interface ActiveAssignment {
  id: number;
  assetTag: string;
  modelName: string;
  assignedTo: Person;
}

const reasons = ["Hardware Upgrade", "Offboarding / Departure", "Malfunction / Repair", "Project Completion", "Lease Expiration"];
const initiation = z.object({
  assignmentId: z.string().min(1, "Select an active assignment."),
  reason: z.enum(reasons),
  expectedReturnDate: z.iso.date({ message: "Enter an expected return date." }),
});
const conditionLabels = ["Like-new, sealed or unused", "Normal wear, fully functional", "Cosmetic wear, functional", "Physical damage, needs repair", "Hardware failure"];
const routes = [
  { value: "AVAILABLE", label: "AVAILABLE — Return to inventory pool" },
  { value: "UNDER_REPAIR", label: "UNDER REPAIR — Route to repair queue" },
  { value: "DAMAGE", label: "DAMAGE — Open a damage report for review" },
];
const inspection = z.object({
  inspectedCondition: z.enum(assetConditions),
  outcome: z.enum(["AVAILABLE", "UNDER_REPAIR", "DAMAGE"]),
  inspectionNotes: z.string().trim().max(1000),
});

function ReturnStatus({ status }: { status: Stage }) {
  return <DashStatus label={stages[status].label} tone={stages[status].tone} />;
}

function InitiateReturn({ rows, ready }: { rows: ReturnRow[]; ready: boolean }) {
  const [open, setOpen] = useState(false);
  const assignments = useRecords<ActiveAssignment>("/assignments", open, { activeOnly: true });
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof initiation>>({
    resolver: zodResolver(initiation), defaultValues: { assignmentId: "", expectedReturnDate: "" },
  });
  const openAssignments = new Set(rows.filter(({ status }) => isOpen(status)).map(({ assignmentId }) => assignmentId));
  const eligible = (assignments.data ?? []).filter(({ id }) => !openAssignments.has(id));

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }

  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><Button disabled={!ready}><RotateCcw data-icon="inline-start" />Initiate Return</Button></DialogTrigger>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Initiate Asset Return</DialogTitle>
        <DialogDescription>Create an intake return record for an active assignment.</DialogDescription></DialogHeader>
      <form className="grid gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate({
        endpoint: "/returns", method: "POST", body: values,
      }, { onSuccess: () => { toast.success("Return initiated"); changeOpen(false); } }))}>
        <FormField control={form.control} name="assignmentId" label="Active Assignment" type="select" required
          disabled={!eligible.length || mutation.isPending} options={eligible.map((row) => ({
            value: String(row.id), label: `ASG-${row.id} · ${row.assetTag} · ${row.modelName} · ${nameOf(row.assignedTo)}`,
          }))} />
        <p className="text-xs text-muted-foreground">{assignments.isPending ? "Loading active assignments…" :
          assignments.isSuccess && !eligible.length ? "No active assignments are eligible for return." :
            "Only active assignments without an open return are eligible."}</p>
        {assignments.isError && <ErrorState message={errorMessage(assignments.error)} retry={() => void assignments.refetch()} />}
        <FormField control={form.control} name="reason" label="Return Reason" type="select" required
          options={reasons.map((reason) => ({ value: reason, label: reason }))} disabled={mutation.isPending} />
        <FormField control={form.control} name="expectedReturnDate" label="Expected Return Date" type="date" required disabled={mutation.isPending} />
        <p className="flex gap-2 rounded-sm border bg-[var(--info-surface)] p-2.5 text-xs text-[var(--info-text)]">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          The asset stays in its current assignment until an Asset Manager confirms receipt, inspects it, and completes the return.
        </p>
        {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => changeOpen(false)}>Cancel</Button>
          {eligible.length ? <SubmitButton pending={mutation.isPending}>Create Return</SubmitButton> :
            <Button type="submit" disabled>Create Return</Button>}
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

function InspectionFields({ record, user, close }: { record: ReturnDetail; user: User; close: () => void }) {
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof inspection>>({
    resolver: zodResolver(inspection),
    defaultValues: { inspectedCondition: "GOOD", outcome: "AVAILABLE", inspectionNotes: "" },
  });
  const editable = record.status === "RECEIVED" || (record.status === "INSPECTED" && (!record.inspectionOutcome || !record.inspectedCondition));
  return <form className="grid gap-4" onSubmit={form.handleSubmit((body) => {
    if (editable) mutation.mutate({ endpoint: `/returns/${record.id}/inspection`, method: "POST", body }, {
      onSuccess: () => { toast.success(`Inspection saved for ${returnCode(record.id)}`); close(); },
    });
  })}>
    <section className="dash-panel grid gap-3 p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="dash-title">Hardware Inspection <span className="font-normal text-muted-foreground">· Asset Manager Role Required</span></h3>
        <p className="text-xs text-muted-foreground">{record.inspectedAt
          ? <>Inspected by <UserProfileLink person={record.inspectedBy} /> · {dateTime(record.inspectedAt)}</>
          : editable ? <>Inspector: <UserProfileLink person={user} /></> : "Available after physical receipt"}</p>
      </header>
      {editable ? <>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField control={form.control} name="inspectedCondition" label="Inspected Condition" type="select" required
            options={assetConditions.map((value, index) => ({ value, label: `${formatStatus(value)} — ${conditionLabels[index]}` }))}
            disabled={mutation.isPending} />
          <FormField control={form.control} name="outcome" label="Post-Inspection Asset Routing" type="select" required options={routes} disabled={mutation.isPending} />
        </div>
        <FormField control={form.control} name="inspectionNotes" label="Inspection Notes" type="textarea" disabled={mutation.isPending} />
      </> : <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-muted-foreground">Inspected Condition</dt><dd>{record.inspectedCondition ? formatStatus(record.inspectedCondition) : "—"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Post-Inspection Asset Routing</dt><dd>{record.inspectionOutcome ? formatStatus(record.inspectionOutcome) : "—"}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Inspection Notes</dt><dd className="whitespace-pre-wrap break-words">{record.inspectionNotes || "—"}</dd></div>
      </dl>}
    </section>
    {isOpen(record.status) && <p className="flex items-start gap-2 rounded-sm border bg-[var(--dash-inset)] p-3 text-xs text-muted-foreground">
      <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
      Completing this return closes assignment ASG-{record.assignmentId} and updates the asset in one transaction.
    </p>}
    {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
      <div>{record.status === "INITIATED" && <ConfirmRecordAction label="Cancel Return"
        description="Cancel this return intake? The employee will retain custody of the asset."
        endpoint={`/returns/${record.id}/cancel`} onSaved={close} successMessage={`Return ${returnCode(record.id)} cancelled`} />}</div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" type="button" variant="outline" onClick={close}>Close</Button>
        {editable && <SubmitButton pending={mutation.isPending}>Save Inspection</SubmitButton>}
        {record.status === "INSPECTED" && !editable && <ConfirmRecordAction label="Complete Return"
          description="Close the current assignment and route the asset using the saved inspection?"
          endpoint={`/returns/${record.id}/complete`} onSaved={close} successMessage={`Return ${returnCode(record.id)} completed`} />}
      </div>
    </footer>
  </form>;
}

const dateTime = (value: string) => new Date(value).toLocaleString();

function ReturnDialog({ id, user, close, restoreFocus }: { id: number | null; user: User; close: () => void; restoreFocus: () => void }) {
  const query = useQuery({
    queryKey: ["returns", "detail", id], enabled: id !== null,
    queryFn: ({ signal }) => api<ReturnDetail>(`/returns/${id}`, { signal }).then((result) => result.data),
  });
  const record = query.data;
  const asset = record?.assignment.asset;
  return <Dialog open={id !== null} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="sm:max-w-3xl" onCloseAutoFocus={(event) => {
      event.preventDefault();
      restoreFocus();
    }}>
      <DialogHeader>
        <DialogTitle>Return Details &amp; Inspection</DialogTitle>
        <DialogDescription className="flex flex-wrap items-center gap-2">
          <span className="dash-mono">{id === null ? "Return record" : returnCode(id)}</span>
          {record && <ReturnStatus status={record.status} />}
        </DialogDescription>
      </DialogHeader>
      {query.isPending && <Skeleton className="h-48" />}
      {query.isError && <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />}
      {record && asset && !query.isError && <>
        {record.status !== "CANCELLED" && <ol aria-label="Return progress" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {["Initiated", "Received", "Inspected", "Completed"].map((label, index) => {
            const current = queueStages.indexOf(record.status as typeof queueStages[number]);
            const active = current === index;
            return <li key={label} aria-current={active ? "step" : undefined}
              className={`rounded-sm border px-2 py-2 text-center text-xs ${current >= index ? "border-primary/35 bg-primary/10 text-primary" : "bg-[var(--dash-inset)] text-muted-foreground"}`}>
              {index + 1}. {label}
            </li>;
          })}
        </ol>}
        <div className="grid gap-3 sm:grid-cols-2">
          <DetailSection title="Asset Information" fields={[
            { label: "Asset Tag", value: <DetailLink className="text-primary hover:underline" to={`/inventory/${asset.id}`}>{asset.assetTag}</DetailLink> },
            { label: "Manufacturer & Model", value: modelOf(asset) }, { label: "Serial Number", value: asset.serialNumber },
            { label: "Current Condition", value: formatStatus(asset.condition) }, { label: "Assigned Employee", value: <UserProfileLink person={record.assignment.assignedTo} /> },
          ]} />
          <DetailSection title="Return Information" fields={[
            { label: "Assignment", value: `ASG-${record.assignmentId}` },
            { label: "Initiated By", value: <UserProfileLink person={record.initiatedBy} /> },
            { label: "Expected Return", value: stamp(record.expectedReturnDate) }, { label: "Return Reason", value: record.reason },
            { label: "Initiated At", value: dateTime(record.createdAt) },
            ...(record.assignment.returnedAt ? [{ label: "Custody Closed", value: dateTime(record.assignment.returnedAt) }] : []),
          ]} />
        </div>
        <section className="dash-panel flex flex-wrap items-center justify-between gap-2 p-4">
          <div className="grid gap-1">
            <h3 className="dash-title">Physical Receipt Confirmation</h3>
            <p className="text-xs text-muted-foreground">{record.receivedAt
              ? <>Received by <UserProfileLink person={record.receivedBy} /> · {dateTime(record.receivedAt)}</>
              : record.status === "CANCELLED" ? "Cancelled before physical receipt." : "Awaiting physical arrival at IT receiving dock."}</p>
          </div>
          {record.status === "INITIATED" && <ConfirmRecordAction label="Confirm Physical Receipt"
            description="Confirm that the hardware has arrived and is ready for inspection."
            endpoint={`/returns/${record.id}/receive`} onSaved={close} successMessage={`Physical receipt confirmed for ${returnCode(record.id)}`} />}
        </section>
        <InspectionFields key={record.id} record={record} user={user} close={close} />
      </>}
    </DialogContent>
  </Dialog>;
}

function exportReturns(rows: ReturnRow[]) {
  const csvRows = [headers, ...rows.map((row) => [
    returnCode(row.id), `${row.assetTag} · ${row.modelName}`,
    [nameOf(row.custodian), row.custodian.department?.name].filter(Boolean).join(" · "),
    row.reason ?? "", row.expectedReturnDate ?? "", row.createdAt, stages[row.status].label,
  ])];
  downloadCsv("assetflow-returns.csv", csvRows);
}

export default function Returns({ user }: { user: User }) {
  const list = useRecords<ReturnRow>("/returns");
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("open");
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const opener = useRef<HTMLButtonElement | null>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const requestedId = Number(params.get("return"));
  const detailId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const rows = list.data ?? [];
  const today = stamp(new Date().toISOString());
  const overdue = (row: ReturnRow) => row.status === "INITIATED" && Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
  const count = (stage: string) => rows.filter((row) => stage === "open" ? isOpen(row.status) : row.status === stage).length;
  const filtered = rows.filter((row) => (status === "open" ? isOpen(row.status) : row.status === status) &&
    (!department || String(row.custodian.department?.id) === department) &&
    matches(search, returnCode(row.id), row.assetTag, row.modelName, nameOf(row.custodian), row.reason));
  const departments = new Map<number, Named>();
  for (const row of rows) {
    if (row.custodian.department) departments.set(row.custodian.department.id, row.custodian.department);
  }
  const filter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const reset = () => { setStatus("open"); setDepartment(""); setSearch(""); setPage(1); };
  function showReturn(id: number | null) {
    const next = new URLSearchParams(params);
    if (id) next.set("return", String(id));
    else next.delete("return");
    setParams(next, { replace: true });
  }
  const cards = [
    { label: "Pending Returns", stage: "open", description: "Open workflows" },
    { label: "Awaiting Physical Receipt", stage: "INITIATED", description: `${rows.filter(overdue).length} overdue`, color: "var(--dash-warning)" },
    { label: "Awaiting Inspection", stage: "RECEIVED", description: "Received at dock", color: "var(--dash-brand)" },
    { label: "Completed Returns", stage: "COMPLETED", description: "Closed & routed", color: "var(--dash-available)" },
  ];
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="Returns & Inspections" description="Track hardware return intake, physical receipt confirmation, condition inspection, and inventory routing.">
      <ExportCsvButton ref={exportButton} disabled={!filtered.length} onClick={() => exportReturns(filtered)} />
      <InitiateReturn rows={rows} ready={list.isSuccess} />
    </WorkflowHeader>
    <WorkflowMetrics cards={cards.map((card) => ({ ...card, value: list.isSuccess ? count(card.stage) : "—" }))} />
    <WorkflowFilterBar
      label="Filter returns"
      chips={
        <WorkflowChips label="Return stage" value={status} change={filter(setStatus)} items={[
          { value: "open", label: "All Open", count: count("open") },
          ...[...queueStages, ...(count("CANCELLED") ? ["CANCELLED" as const] : [])].map((stage) => ({
            value: stage, label: stages[stage].label, count: count(stage),
          })),
        ]} />
      }
    >
      <WorkflowSearch label="Search ID, tag, employee…" value={search} change={filter(setSearch)} />
      <WorkflowFilter label="Department" value={department} onChange={filter(setDepartment)} options={[
        { value: "", label: "Dept: All" },
        ...[...departments.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name }) => ({ value: String(id), label: name })),
      ]} />
    </WorkflowFilterBar>
    <div className="min-w-0">
      <WorkflowTable title={status === "open" ? "Open Returns Queue" : stages[status as Stage].title} unit="returns"
        rows={filtered} page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
        headers={headers} empty="No returns match your current filters"
        emptyAction={<>
          <p className="text-xs text-muted-foreground">Adjust the stage, department, or search to view matching return records.</p>
          <Button variant="outline" size="sm" onClick={reset}>Reset Filters</Button>
        </>}
        render={(row) => <>
          <TableCell><RowDetailButton className="font-mono text-xs" aria-label={`${stages[row.status].action} ${returnCode(row.id)}`}
            onClick={(event) => {
              opener.current = event.currentTarget;
              showReturn(row.id);
            }}>{returnCode(row.id)}</RowDetailButton></TableCell>
          <TableCell><div className="grid gap-0.5">
            <DetailLink className="dash-mono text-primary hover:underline" to={`/inventory/${row.assetId}`}>{row.assetTag}</DetailLink>
            <span>{row.modelName}</span>
          </div></TableCell>
          <TableCell><div className="grid gap-0.5">
            <UserProfileLink person={row.custodian} /><span className="text-xs text-muted-foreground">{row.custodian.department?.name ?? "—"}</span>
          </div></TableCell>
          <TableCell className="max-w-56 whitespace-normal">{row.reason ?? "—"}</TableCell>
          <TableCell className={overdue(row) ? "dash-mono text-[var(--dash-lost)]" : "dash-mono"}>{stamp(row.expectedReturnDate)}
            {overdue(row) && <span className="block text-xs">Overdue</span>}
          </TableCell>
          <TableCell className="dash-mono">{stamp(row.createdAt)}</TableCell>
          <TableCell><ReturnStatus status={row.status} /></TableCell>
        </>}
      />
    </div>
    <ReturnDialog id={detailId} user={user} close={() => showReturn(null)} restoreFocus={() => {
      if (opener.current?.isConnected) opener.current.focus();
      else exportButton.current?.focus();
    }} />
  </div>;
}
