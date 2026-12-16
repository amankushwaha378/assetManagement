import {
  useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState,
  type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { todayDate } from "@/lib/calendar-date";
import { errorMessage } from "@/lib/api";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { ConfirmAction,
  ErrorState } from "@/components/common/feedback";
import { ConfirmRecordAction,
  useRecordMutation } from "@/shared/record-action";
import { RowDetailButton,
  useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { useExportSelection } from "@/components/data-table/export-selection";
import {
  ExportCsvButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowTable,
  matches,
  modelOf,
  useRecords,
  type Named,
} from "@/shared/workflow-ui";
import { assignmentDetailQuery, type AssignmentRow, type Custodian } from "../api/assignments";
import { AssignAsset } from "../components/assignment-form";
import { nameOf, stamp } from "@/lib/record-format";

const headers = ["Assignment ID", "Asset", "Assigned To", "Assigned Date", "Expected Return Date", "Status"];
const columnPriorities = {
  Asset: "medium",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
} as const;
const stages = [
  { value: "active", label: "Active" },
  { value: "receipt", label: "Awaiting Receipt" },
  { value: "overdue", label: "Overdue" },
  { value: "returned", label: "Closed" },
] as const;
type Stage = typeof stages[number]["value"];
const code = (id: number) => `ASN-${id}`;
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
const custodianLabel = (person: Custodian) => [nameOf(person), person.department?.name].filter(Boolean).join(" · ");

function AssignmentField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-1 wrap-anywhere">{children}</dd>
  </div>;
}

function AssignmentTime({ value }: { value: string }) {
  return <time className="tabular-nums" dateTime={value}>{dateTime.format(new Date(value))}</time>;
}

function AssignmentDetails({ id, user, close, restoreFocus }: {
  id: number | null; user: User; close: () => void; restoreFocus: () => void;
}) {
  const detail = useQuery(assignmentDetailQuery(id));
  const record = detail.data;
  const sendReceipt = useRecordMutation();
  const awaitingReceipt = record && !record.returnedAt && !record.receiptConfirmed;
  const canConfirm = awaitingReceipt && record.assignedTo.id === user.id;
  const signingLinkLabel = record?.signature ? "Resend Signing Link" : "Send Signing Link";
  const signedAt = record?.receiptConfirmed ? record.signature?.signedAt : null;
  return <Dialog open={id !== null} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="responsive-workflow-dialog sm:max-w-2xl [&>[data-slot=dialog-scroll]]:@container/assignment-details"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogHeader>
        <DialogTitle>Assignment Details</DialogTitle>
        <DialogDescription className="dash-mono">{id === null ? "Custody record" : code(id)}</DialogDescription>
      </DialogHeader>
      {detail.isPending && <div className="grid gap-4" role="status" aria-label="Loading assignment details">
        <Skeleton className="h-20" /><Skeleton className="h-32" />
      </div>}
      {detail.isError && <ErrorState message={errorMessage(detail.error)} retry={() => void detail.refetch()} />}
      {record && !detail.isError && <>
        <dl className="grid gap-3 rounded-lg border bg-muted/30 p-3.5 @sm/assignment-details:grid-cols-2 @sm/assignment-details:gap-x-5 @sm/assignment-details:p-4">
          <AssignmentField label="Asset">
            <DetailLink className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
              to={`/inventory/${record.assetId}`}>{modelOf(record.asset)}</DetailLink>
            <span className="mt-0.5 block font-mono text-xs text-muted-foreground">{record.asset.assetTag}</span>
          </AssignmentField>
          <AssignmentField label="Assigned Employee">
            <UserProfileLink person={record.assignedTo} className="font-medium" />
            {record.assignedTo.department && <span className="mt-0.5 block text-xs text-muted-foreground">{record.assignedTo.department.name}</span>}
          </AssignmentField>
        </dl>
        <section className="grid gap-3" aria-labelledby="assignment-custody-heading">
          <h3 id="assignment-custody-heading" className="font-semibold">Custody Details</h3>
          <dl className="grid gap-x-4 gap-y-3 @sm/assignment-details:grid-cols-2">
            <AssignmentField label="Assigned By"><UserProfileLink person={record.assignedBy} /></AssignmentField>
            <AssignmentField label="Linked Request">{record.requestId ? `REQ-${record.requestId}` : "Direct assignment"}</AssignmentField>
            <AssignmentField label="Assignment Date"><AssignmentTime value={record.assignedAt} /></AssignmentField>
            <AssignmentField label="Expected Return Date">
              {record.expectedReturnDate ? <time dateTime={record.expectedReturnDate}>{stamp(record.expectedReturnDate)}</time> : "Indefinite"}
            </AssignmentField>
            {record.returnedAt && <AssignmentField label={record.lossReportId ? "Closed Due to Loss" : "Return Date"}><AssignmentTime value={record.returnedAt} /></AssignmentField>}
            <div className="col-span-full min-w-0">
              <dt className="text-xs text-muted-foreground">Assignment Reason</dt>
              <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">{record.assignmentReason || (record.requestId ? "Fulfilling an approved asset request." : "—")}</dd>
            </div>
          </dl>
        </section>
        <section className="grid gap-2 border-t pt-4" aria-labelledby="assignment-receipt-heading">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <h3 id="assignment-receipt-heading" className="font-semibold">Receipt Confirmation</h3>
            <DashStatus label={record.receiptConfirmed ? "Confirmed" : record.returnedAt ? "Unconfirmed" : "Pending Receipt"}
              tone={record.receiptConfirmed ? "positive" : record.returnedAt ? "neutral" : "warning"} />
          </div>
          {signedAt && record.signature ? <dl className="grid gap-x-4 gap-y-2 @sm/assignment-details:grid-cols-2 @lg/assignment-details:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <AssignmentField label="Signed By"><UserProfileLink person={record.assignedTo} label={record.signature.signedName ?? undefined} /></AssignmentField>
            <AssignmentField label="Signed At"><AssignmentTime value={signedAt} /></AssignmentField>
            <AssignmentField label="Policy Version">v{record.signature.policyVersion}</AssignmentField>
          </dl> : <p className="text-sm text-muted-foreground">{record.receiptConfirmed
            ? record.receiptConfirmedAt ? <>Confirmed on <AssignmentTime value={record.receiptConfirmedAt} />.</> : "Receipt confirmed."
            : record.returnedAt ? "Closed without receipt confirmation." : "Awaiting employee confirmation."}</p>}
        </section>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Close</Button>
          {canConfirm && (record.signature ? <Button size="sm" asChild><Link to={`/sign?assignment=${record.id}`}>Review &amp; Sign Receipt</Link></Button>
            : <ConfirmRecordAction label="Confirm Receipt" description="Confirm that you physically received this asset."
              endpoint={`/assignments/${record.id}/confirm-receipt`} onSaved={close} successMessage={`Receipt confirmed for assignment ${code(record.id)}`} />)}
          {awaitingReceipt && isOperator(user) && <ConfirmAction
            trigger={<Button size="sm" variant="outline">{signingLinkLabel}</Button>}
            title={signingLinkLabel} confirmLabel={signingLinkLabel}
            description={record.signature ? `Create a new link for ${nameOf(record.assignedTo)}. The previous link will stop working.`
              : `Create and send a receipt signing link for ${nameOf(record.assignedTo)}.`}
            onConfirm={async () => {
              await sendReceipt.mutateAsync({ endpoint: `/assignments/${record.id}/receipt/resend`, method: "POST" });
              close();
            }} />}
        </DialogFooter>
      </>}
    </DialogContent>
  </Dialog>;
}

function exportAssignments(rows: AssignmentRow[]) {
  downloadCsv("assetflow-assignments.csv", [
    [...headers, "Linked Request", "Receipt Confirmed", "Closed Date", "Assignment Reason"],
    ...rows.map((record) => [
      code(record.id), `${record.assetTag} · ${record.modelName}`, custodianLabel(record.assignedTo),
      stamp(record.assignedAt), record.expectedReturnDate || "Indefinite", record.lossReportId ? "Lost" : record.returnedAt ? "Returned" : "Active",
      record.requestId ? `REQ-${record.requestId}` : "", record.receiptConfirmed ? "Yes" : "No",
      record.returnedAt ? stamp(record.returnedAt) : "", record.assignmentReason ?? "",
    ]),
  ]);
}

export default function Assignments({ user }: { user: User }) {
  const list = useRecords<AssignmentRow>("/assignments");
  const [stage, setStage] = useState<Stage>("active");
  const [department, setDepartment] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const details = useRowDetails();
  const rows = list.data ?? [];
  const today = todayDate();
  const overdue = (row: AssignmentRow) => !row.returnedAt && Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
  const groups = {
    active: rows.filter((row) => !row.returnedAt),
    receipt: rows.filter((row) => !row.returnedAt && !row.receiptConfirmed),
    overdue: rows.filter(overdue),
    returned: rows.filter((row) => Boolean(row.returnedAt)),
  };
  const departments = new Map<number, Named>();
  for (const row of rows) {
    const department = row.assignedTo.department;
    if (department) departments.set(department.id, department);
  }
  const filtered = groups[stage].filter((row) =>
    (!department || String(row.assignedTo.department?.id) === department) &&
    (!type || (type === "request") === Boolean(row.requestId)) &&
    matches(search, code(row.id), row.assetTag, row.modelName, nameOf(row.assignedTo), row.assignedTo.department?.name,
      row.requestId ? `REQ-${row.requestId}` : null));
  const selection = useExportSelection(filtered, (row) => code(row.id), JSON.stringify([stage, department, type, search]));
  function filter<T extends string>(setter: (value: T) => void) {
    return (value: T) => { setter(value); setPage(1); };
  }
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader compact title="Asset Assignments" description="Allocate available hardware to employees, track receipt confirmations, and monitor expected return dates.">
      <ExportCsvButton disabled={!list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={filtered.length}
        onExport={(scope) => exportAssignments(scope === "all" ? filtered : selection.selectedRows)} />
      <AssignAsset />
    </WorkflowHeader>
    <WorkflowFilterBar
      responsive
      label="Assignment filters"
      chips={
        <WorkflowChips label="Assignment status" value={stage} change={filter<Stage>(setStage)}
          items={stages.map(({ label, value }) => ({ label, value, count: list.isSuccess ? groups[value].length : undefined }))} />
      }
    >
      <WorkflowSearch label="Search ID, tag, employee…" placeholder="Search assignments…" {...searchInput} />
      <WorkflowFilter label="Department" value={department} onChange={filter(setDepartment)} options={[
        { value: "", label: "Dept: All" },
        ...[...departments.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name }) => ({ value: String(id), label: name })),
      ]} />
      <WorkflowFilter label="Assignment type" value={type} onChange={filter(setType)} options={[
        { value: "", label: "Type: All" }, { value: "request", label: "Request-based" }, { value: "direct", label: "Direct" },
      ]} />
    </WorkflowFilterBar>
    <WorkflowTable title={stage === "returned" ? "Returned Assignments" : "Active Assignments"} unit="assignments"
      rows={filtered} selection={selection} page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={headers} columnPriorities={columnPriorities} empty="No matching assignments" emptyAction={<>
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><ClipboardList className="size-4" aria-hidden="true" />
          No asset assignments match your current filters.</p>
        <Button variant="outline" size="sm" onClick={() => {
          setStage("active"); setDepartment(""); setType(""); resetSearch(); setPage(1);
        }}>Reset Filters</Button>
      </>}
      render={(row) => {
        const isOverdue = overdue(row);
        const assetLink = <DetailLink className="dash-mono text-foreground hover:text-primary hover:underline"
          to={`/inventory/${row.assetId}`}>{row.assetTag}</DetailLink>;
        return <>
          <TableCell>
            <RowDetailButton className="font-mono text-xs whitespace-nowrap" aria-label={`Inspect ${code(row.id)}`}
              onClick={(event) => details.open(event, row.id)}>{code(row.id)}</RowDetailButton>
            <div className="@min-[36rem]/responsive-table:hidden">{assetLink}</div>
          </TableCell>
          <TableCell data-column-priority={columnPriorities.Asset}>
            <div className="grid gap-0.5">
              {assetLink}
              <span className="text-xs text-muted-foreground">{row.modelName}</span>
            </div>
          </TableCell>
          <TableCell><div className="grid gap-0.5">
            <UserProfileLink person={row.assignedTo} className="text-xs @min-[36rem]/responsive-table:text-sm" />
            <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">{row.assignedTo.department?.name ?? "—"}</span>
          </div></TableCell>
          <TableCell data-column-priority={columnPriorities["Assigned Date"]}>
            <time dateTime={row.assignedAt} className="dash-mono">{stamp(row.assignedAt)}</time>
          </TableCell>
          <TableCell data-column-priority={columnPriorities["Expected Return Date"]}>
            <span className={isOverdue ? "dash-mono text-[var(--dash-lost)]" : "dash-mono"}>
              {row.expectedReturnDate ? <time dateTime={row.expectedReturnDate}>{stamp(row.expectedReturnDate)}</time> : "Indefinite"}
              {isOverdue && " · Overdue"}
            </span>
          </TableCell>
          <TableCell>
            <DashStatus label={row.lossReportId ? "Lost" : row.returnedAt ? "Returned" : "Active"}
              tone={row.lossReportId ? "danger" : row.returnedAt ? "neutral" : "info"} />
            {isOverdue && <div className="mt-1 @min-[36rem]/responsive-table:hidden">
              <DashStatus label="Overdue" tone="danger" />
            </div>}
          </TableCell>
        </>;
      }}
    />
    <AssignmentDetails id={details.id} user={user} close={details.close} restoreFocus={details.restoreFocus} />
  </div>;
}
