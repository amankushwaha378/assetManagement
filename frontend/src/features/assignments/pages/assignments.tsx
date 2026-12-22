import { sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import {
  useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { todayDate } from "@/lib/calendar-date";
import { useUrlFilter } from "@/lib/use-url-filter";
import { errorMessage } from "@/lib/api";
import type { User } from "@/features/auth/session";
import { ErrorState } from "@/components/common/feedback";
import type { ReturnRow } from "@/features/returns/api/returns";
import { AssignmentReturnAction } from "@/features/returns/components/assignment-return-action";
import { isOpen } from "@/features/returns/return-status";
import { AssetIdentity, DetailSection } from "@/shared/asset-ui";
import { ConfirmRecordAction } from "@/shared/record-action";
import { RowDetailButton,
  useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { useExportSelection } from "@/components/data-table/export-selection";
import {
  ResetFiltersButton,
  ExportCsvButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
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
  { value: "receipt", label: "Awaiting receipt" },
  { value: "overdue", label: "Overdue" },
  { value: "returned", label: "Closed" },
] as const;
type Stage = typeof stages[number]["value"];
const code = (id: number) => `ASN-${id}`;
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
const custodianLabel = (person: Custodian) => [nameOf(person), person.department?.name].filter(Boolean).join(" · ");

const assignmentDetailColumns = "@sm/assignment-details:grid-cols-2";

function AssignmentTime({ value }: { value: string }) {
  return <time className="tabular-nums" dateTime={value}>{dateTime.format(new Date(value))}</time>;
}

function AssignmentDetails({ id, user, close, restoreFocus }: {
  id: number | null; user: User; close: () => void; restoreFocus: () => void;
}) {
  const detail = useQuery(assignmentDetailQuery(id));
  const record = detail.data;
  const awaitingReceipt = record && !record.returnedAt && !record.receiptConfirmed;
  const canConfirm = awaitingReceipt && record.assignedTo.id === user.id;
  const canStartReturn = Boolean(record && !record.returnedAt && !record.lossReportId && record.asset.status !== "LOST");
  const returns = useRecords<Pick<ReturnRow, "id" | "status">>("/returns", canStartReturn && !detail.isError, {
    assignmentId: String(id),
  });
  const pendingReturn = canStartReturn ? returns.data?.find(({ status }) => isOpen(status)) : undefined;
  const signedAt = record?.receiptConfirmed ? record.signature?.signedAt : null;
  return <Sheet open={id !== null} onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent className="responsive-workflow-dialog" closeLabel="Close assignment details"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <SheetHeader>
        <SheetTitle>Assignment Details</SheetTitle>
        <SheetDescription className="dash-mono">{id === null ? "Custody record" : code(id)}</SheetDescription>
      </SheetHeader>
      <SheetBody className="@container/assignment-details">
        {detail.isPending && <div className="grid gap-3" role="status" aria-label="Loading assignment details">
          <Skeleton className="h-24" /><Skeleton className="h-40" /><Skeleton className="h-24" />
        </div>}
        {detail.isError && <ErrorState message={errorMessage(detail.error)} retry={() => void detail.refetch()} />}
        {record && !detail.isError && <>
          <DetailSection title="Asset and Employee" fieldsClassName={assignmentDetailColumns} fields={[
            { label: "Asset", value: <>
              <DetailLink className="text-primary underline-offset-4 hover:underline focus-visible:underline"
                to={`/inventory/${record.assetId}`}>{modelOf(record.asset)}</DetailLink>
              <span className="mt-0.5 block font-mono text-xs text-muted-foreground">{record.asset.assetTag}</span>
            </> },
            { label: "Assigned Employee", value: <>
              <UserProfileLink person={record.assignedTo} />
              {record.assignedTo.department && <span className="mt-0.5 block text-xs text-muted-foreground">{record.assignedTo.department.name}</span>}
            </> },
          ]} />
          <DetailSection title="Custody Details" fieldsClassName={assignmentDetailColumns} fields={[
            { label: "Assigned By", value: <UserProfileLink person={record.assignedBy} /> },
            { label: "Linked Request", value: record.requestId ? `REQ-${record.requestId}` : "Direct assignment" },
            { label: "Assignment Date", value: <AssignmentTime value={record.assignedAt} /> },
            { label: "Expected Return Date", value: record.expectedReturnDate
              ? <time dateTime={record.expectedReturnDate}>{stamp(record.expectedReturnDate)}</time> : "Indefinite" },
            ...(record.returnedAt ? [{
              label: record.lossReportId ? "Closed Due to Loss" : "Return Date",
              value: <AssignmentTime value={record.returnedAt} />,
            }] : []),
            { label: "Assignment Reason", fullWidth: true, value: <span className="whitespace-pre-wrap">
              {record.assignmentReason || (record.requestId ? "Fulfilling an approved asset request." : "-")}
            </span> },
          ]} />
          <DetailSection title="Receipt Confirmation" fieldsClassName={assignmentDetailColumns} fields={[
            { label: "Status", fullWidth: !signedAt, value: <>
              <DashStatus label={record.receiptConfirmed ? "Confirmed" : record.returnedAt ? "Unconfirmed" : "Pending Receipt"}
                tone={record.receiptConfirmed ? "positive" : record.returnedAt ? "neutral" : "warning"} />
              {!signedAt && <p className="mt-2 font-normal text-muted-foreground">{record.receiptConfirmed
                ? record.receiptConfirmedAt ? <>Confirmed on <AssignmentTime value={record.receiptConfirmedAt} />.</> : "Receipt confirmed."
                : record.returnedAt ? "Closed without receipt confirmation." : "Awaiting employee confirmation."}</p>}
            </> },
            ...(signedAt && record.signature ? [
              { label: "Signed By", value: <UserProfileLink person={record.assignedTo} label={record.signature.signedName ?? undefined} /> },
              { label: "Signed At", value: <AssignmentTime value={signedAt} /> },
              { label: "Policy Version", value: `v${record.signature.policyVersion}` },
            ] : []),
          ]} />
        </>}
      </SheetBody>
      {record && !detail.isError && (
        <SheetFooter>
          <Button variant="outline" onClick={close}>Close</Button>
          {canStartReturn && (pendingReturn ? (
            <Button variant="outline" asChild><DetailLink to={`/returns?return=${pendingReturn.id}`}>Open Return</DetailLink></Button>
          ) : returns.isSuccess ? (
            <AssignmentReturnAction assignmentId={record.id} onSaved={close} />
          ) : returns.isError ? (
            <Button variant="outline" onClick={() => void returns.refetch()}>Retry loading return status</Button>
          ) : (
            <Button disabled>Initiate Return</Button>
          ))}
          {canConfirm && (record.signature ? <Button size="sm" asChild><Link to={`/sign?assignment=${record.id}`}>Review &amp; Sign Receipt</Link></Button>
            : <ConfirmRecordAction variant="success" label="Confirm Receipt" description="Confirm that you physically received this asset."
              endpoint={`/assignments/${record.id}/confirm-receipt`} onSaved={close} successMessage={`Receipt confirmed for assignment ${code(record.id)}`} />)}
        </SheetFooter>
      )}
    </SheetContent>
  </Sheet>;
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
  const [stage, setStage] = useUrlFilter("status", stages.map(({ value }) => value), "active");
  const [department, setDepartment] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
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
  const filtered = sortRecords(groups[stage].filter((row) =>
    (!department || String(row.assignedTo.department?.id) === department) &&
    (!type || (type === "request") === Boolean(row.requestId)) &&
    matches(search, code(row.id), row.assetTag, row.modelName, nameOf(row.assignedTo), row.assignedTo.department?.name,
      row.requestId ? `REQ-${row.requestId}` : null)), sort.value, (row) => row.assignedAt, {
    name: (row) => row.assetTag, due: (row) => row.expectedReturnDate,
  });
  const selection = useExportSelection(filtered, (row) => code(row.id), JSON.stringify([stage, department, type, search]));
  const filtersApplied = Boolean(stage !== "active" || department || type || search.trim() || sort.value !== "newest");
  function filter<T extends string>(setter: (value: T) => void) {
    return (value: T) => { setter(value); setPage(1); };
  }
  return <div className="grid min-w-0 gap-4">
    <h1 className="sr-only">Assignments</h1>
    <WorkflowFilterBar
      responsive
      label="Assignment filters"
      chips={<WorkflowChips segmented label="Assignment status" value={stage} change={filter<Stage>(setStage)}
        items={stages.map(({ value, label }) => ({
          value, label, count: list.isSuccess ? groups[value].length : undefined,
        }))} />}
      actions={<>
        <ExportCsvButton disabled={!list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={filtered.length}
          onExport={(scope) => exportAssignments(scope === "all" ? filtered : selection.selectedRows)} />
        <AssignAsset user={user} />
      </>}
      search={<WorkflowSearch label="Search assignments by ID, model, tag, or employee"
        placeholder="Search ID, model, tag, employee…" {...searchInput} />}
    >
      <WorkflowFilter label="Department" fieldLabel="Department" value={department} onChange={filter(setDepartment)} options={[
        { value: "", label: "All" },
        ...[...departments.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name }) => ({ value: String(id), label: name })),
      ]} />
      <WorkflowFilter label="Assignment type" fieldLabel="Type" value={type} onChange={filter(setType)} options={[
        { value: "", label: "All" }, { value: "request", label: "Request-based" }, { value: "direct", label: "Direct" },
      ]} />
      <ResetFiltersButton disabled={!filtersApplied} onReset={() => {
        setStage("active"); setDepartment(""); setType(""); resetSearch(); sort.onChange("newest");
      }} />
    </WorkflowFilterBar>
    <WorkflowTable embedded className="dash-panel" title="Assignments" unit="assignments"
      rows={filtered} selection={selection} page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      sortHeaders={{ Asset: sort.name, "Assigned Date": sort.date, "Expected Return Date": sort.due }}
      headers={headers} columnPriorities={columnPriorities} empty="No matching assignments"
      render={(row) => {
        const isOverdue = overdue(row);
        const assetIdentity = <AssetIdentity label={row.modelName} tag={row.assetTag} />;
        return <>
          <TableCell>
            <RowDetailButton className="font-mono text-xs whitespace-nowrap" aria-label={`Inspect ${code(row.id)}`}
              onClick={(event) => details.open(event, row.id)}>{code(row.id)}</RowDetailButton>
            <div className="@min-[36rem]/responsive-table:hidden">{assetIdentity}</div>
          </TableCell>
          <TableCell data-column-priority={columnPriorities.Asset}>
            {assetIdentity}
          </TableCell>
          <TableCell><div className="grid gap-0.5">
            <span className="text-xs @min-[36rem]/responsive-table:text-sm">{nameOf(row.assignedTo)}</span>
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
