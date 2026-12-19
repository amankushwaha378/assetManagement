import { RecordSort, useRecordSort } from "@/components/data-table/record-sort";
import {
  useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useMemo,
  useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useExportSelection } from "@/components/data-table/export-selection";
import type { ColumnDef } from "@tanstack/react-table";
import { ChartNoAxesCombined } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle } from "@/components/ui/dialog";
import { downloadCsv } from "@/lib/csv";
import { auditChanges,
  formatAuditChange } from "@/lib/audit-values";
import { errorMessage } from "@/lib/api";
import { DetailSection,
} from "@/shared/asset-ui";
import {
  DataTable } from "@/components/data-table/data-table";
import { TablePanelHeader } from "@/components/ui/table";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { ErrorState } from "@/components/common/feedback";
import { RowDetailButton,
  useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton, ExportCsvButton,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowSearch,
} from "@/shared/workflow-ui";
import { auditActorsQuery, auditEventsQuery, loadAuditEvents, type AuditEvent } from "../api/audit";
import { formatStatus } from "@/lib/record-format";

const eventTones = {
  CREATED: "positive", ASSIGNED: "info", RETURNED: "positive", TRANSFERRED: "info",
  REPAIRED: "positive", DAMAGED: "danger", REPORTED_LOST: "danger", STATUS_CHANGED: "warning", RETIRED: "neutral",
} as const satisfies Record<AuditEvent["eventType"], string>;

const eventCode = (id: number) => `EVT-${id}`;
const assetModel = (event: AuditEvent) => `${event.manufacturer} ${event.modelName}`;
const utcStamp = (date: string) => date.slice(0, 19).replace("T", " ");
const eventOptions = Object.keys(eventTones).map((value) => ({ value, label: formatStatus(value) }));
const columnPriorities = { actor: "medium", description: "wide", values: "wide" } as const;

function exportEvents(events: AuditEvent[]) {
  return [
    ["Event ID", "Timestamp (UTC)", "Asset Tag", "Model", "Event Type", "Performed By", "Description", "Previous Value", "New Value"],
    ...events.map((event) => {
      const changes = auditChanges(event);
      const values = (side: "before" | "after") => changes.flatMap((change) => {
        const value = change[side];
        return value === undefined ? [] : [change.key === "value" ? value : `${change.label}: ${value}`];
      }).join("\n");
      return [eventCode(event.id), utcStamp(event.createdAt), event.assetTag, assetModel(event), event.eventType,
        event.actorName, event.description, values("before"), values("after")];
    }),
  ];
}

function EventStatus({ event }: { event: AuditEvent }) {
  return <DashStatus label={formatStatus(event.eventType)} tone={eventTones[event.eventType]} uppercase />;
}

function AssetTag({ event }: { event: AuditEvent }) {
  return <DetailLink to={`/inventory/${event.assetId}`} className="font-mono text-xs font-medium text-primary hover:underline">{event.assetTag}</DetailLink>;
}

function AuditEventDetails({ event, close, restoreFocus }: { event?: AuditEvent; close: () => void; restoreFocus: () => void }) {
  const changes = event ? auditChanges(event) : [];
  return <Dialog open={Boolean(event)} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="responsive-workflow-dialog max-w-[38rem]"
      onCloseAutoFocus={(focusEvent) => { focusEvent.preventDefault(); restoreFocus(); }}>
      <DialogHeader>
        <DialogTitle>Audit Event</DialogTitle>
        <DialogDescription className="dash-mono">{event && eventCode(event.id)}</DialogDescription>
      </DialogHeader>
      {event && <>
        <DetailSection title="Event Information" fields={[
          { label: "Asset", value: <><AssetTag event={event} /> · {assetModel(event)}</> },
          { label: "Event Type", value: <EventStatus event={event} /> },
          { label: "Performed By", value: <UserProfileLink userId={event.actorId} label={event.actorName} /> },
          { label: "Timestamp", value: <time className="dash-mono" dateTime={event.createdAt}>{utcStamp(event.createdAt)} UTC</time> },
        ]} />
        <section className="dash-panel grid gap-2 p-4">
          <h3 className="dash-title">Description</h3>
          <p className="wrap-anywhere whitespace-pre-wrap text-sm">{event.description}</p>
        </section>
        <section className="dash-panel grid gap-3 p-4">
          <h3 className="dash-title">Value Change</h3>
          {changes.length ? <>
            <dl className="grid gap-3 sm:hidden">
              {changes.map((change) => <div key={change.key} className="grid min-w-0 gap-1 border-t pt-2 text-sm wrap-anywhere">
                <dt className="font-medium">{change.label}</dt>
                <dd className="whitespace-pre-wrap"><span className="text-xs text-muted-foreground">Previous value </span>{change.before ?? "—"}</dd>
                <dd className="whitespace-pre-wrap"><span className="text-xs text-muted-foreground">New value </span>{change.after ?? "—"}</dd>
              </div>)}
            </dl>
            <table className="hidden w-full table-fixed text-left text-sm sm:table">
            <thead className="text-xs text-muted-foreground">
              <tr><th scope="col" className="w-1/4 pb-2 pr-2 font-medium">Field</th>
                <th scope="col" className="pb-2 pr-2 font-medium">Previous value</th>
                <th scope="col" className="pb-2 font-medium">New value</th></tr>
            </thead>
            <tbody>
              {changes.map((change) => <tr key={change.key} className="border-t align-top">
                <th scope="row" className="py-2 pr-2 wrap-anywhere font-medium">{change.label}</th>
                <td className="py-2 pr-2 wrap-anywhere whitespace-pre-wrap">{change.before ?? "—"}</td>
                <td className="py-2 wrap-anywhere whitespace-pre-wrap">{change.after ?? "—"}</td>
              </tr>)}
            </tbody>
          </table></> : <p className="text-sm text-muted-foreground">No values recorded for this event.</p>}
        </section>
        <footer className="flex justify-end">
          <DialogClose asChild><Button size="sm" variant="outline">Close</Button></DialogClose>
        </footer>
      </>}
    </DialogContent>
  </Dialog>;
}

export default function AuditLogs() {
  const [eventType, setEventType] = useState("");
  const [actorId, setActorId] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const { id, open, close, restoreFocus } = useRowDetails();
  const startDate = useMemo(() => {
    if (!range) return "";
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 1 - Number(range));
    return date.toISOString();
  }, [range]);
  const filters = { search, eventType, actorId, startDate, sort: sort.value };
  const actors = useQuery(auditActorsQuery);
  const list = useQuery({ ...auditEventsQuery(filters, page, pageSize), placeholderData: keepPreviousData });
  const loading = list.isPending || list.isPlaceholderData;
  const rows = loading ? [] : list.data?.data ?? [];
  const selection = useExportSelection(rows, (row) => eventCode(row.id), JSON.stringify([filters, page, pageSize]));
  const total = list.data?.meta?.total ?? rows.length;
  const hasFilters = Boolean(search || eventType || actorId || range || sort.value !== "newest");
  const columns = useMemo<ColumnDef<AuditEvent>[]>(() => [
    { id: "createdAt", header: () => <>
      <span className="@min-[36rem]/responsive-table:hidden">Event ID</span>
      <span className="hidden @min-[36rem]/responsive-table:inline">Timestamp (UTC)</span>
    </>, cell: ({ row: { original: event } }) =>
      <RowDetailButton aria-label={`Inspect ${eventCode(event.id)}`} className="font-mono text-xs text-foreground"
        onClick={(click) => open(click, event.id)}>
        <span className="@min-[36rem]/responsive-table:hidden">{eventCode(event.id)}</span>
        <time className="hidden @min-[36rem]/responsive-table:inline" dateTime={event.createdAt}>{utcStamp(event.createdAt)}</time>
        </RowDetailButton> },
    { id: "asset", header: "Asset", cell: ({ row: { original: event } }) => <><AssetTag event={event} />
      <p className="text-xs text-muted-foreground">{assetModel(event)}</p></> },
    { id: "eventType", header: "Event Type", cell: ({ row: { original } }) => <EventStatus event={original} /> },
    { id: "actor", header: "Performed By", cell: ({ row: { original } }) => <UserProfileLink className="text-xs" userId={original.actorId} label={original.actorName} /> },
    { id: "description", header: "Description", cell: ({ row: { original } }) =>
      <span className="line-clamp-2 min-w-32 max-w-72 wrap-break-word whitespace-normal text-xs text-muted-foreground">{original.description}</span> },
    { id: "values", header: "Value Change", cell: ({ row: { original } }) => {
      const changes = auditChanges(original);
      if (!changes.length) return <span className="text-xs text-muted-foreground">No values recorded</span>;
      return <div className="grid min-w-44 max-w-64 gap-0.5 text-xs">
        {changes.slice(0, 2).map((change) => <span key={change.key} className="line-clamp-2 wrap-anywhere whitespace-normal">
          {formatAuditChange(change)}
        </span>)}
        {changes.length > 2 && <span className="text-muted-foreground">+{changes.length - 2} more</span>}
      </div>;
    } },
  ], [open]);

  function change(setter: (value: string) => void) {
    return (value: string) => { setter(value); setPage(1); };
  }
  function reset() {
    resetSearch(); setEventType(""); setActorId(""); setRange(""); sort.onChange("newest");
  }

  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader compact title="Asset Audit Logs" description="Review recorded asset lifecycle events and the values that changed. Event records are read-only.">
      <Button asChild variant="outline"><Link to="/reports"><ChartNoAxesCombined data-icon="inline-start" />Reports Dashboard</Link></Button>
      <ExportCsvButton disabled={loading || !list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={total} onExport={async (scope) => {
        const exported = scope === "all"
          ? await loadAuditEvents(filters)
          : selection.selectedRows;
        if (!exported.length) { toast.info("No matching events to export"); return; }
        downloadCsv("assetflow-audit-events.csv", exportEvents(exported));
        toast.success("CSV exported");
      }} />
    </WorkflowHeader>
    <WorkflowFilterBar responsive label="Audit filters" chips={null}>
      <WorkflowSearch label="Search tag, model, or description…" placeholder="Search events…" {...searchInput} maxLength={200} />
      <WorkflowFilter label="Filter by event type" value={eventType} onChange={change(setEventType)}
        options={[{ value: "", label: "Event: All" }, ...eventOptions]} />
      <WorkflowFilter label="Filter by actor" value={actorId} onChange={change(setActorId)}
        options={[{ value: "", label: "Actor: All" }, ...(actors.data?.data ?? []).map((actor) => ({ value: String(actor.id ?? "system"), label: actor.name }))]} />
      <WorkflowFilter label="Filter by date range" value={range} onChange={change(setRange)}
        options={[{ value: "", label: "Date: All" }, { value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }]} />
      <RecordSort {...sort} />
      <ResetFiltersButton onReset={reset} />
    </WorkflowFilterBar>
    {actors.isError && <ErrorState message={errorMessage(actors.error)} retry={() => void actors.refetch()} />}
    <section className="dash-panel overflow-hidden">
      <TablePanelHeader title="Event History">
        <span className="dash-mono hidden lg:inline" aria-live="polite">{loading ? "Loading…" : list.isSuccess ? `Showing ${rows.length} of ${total} events` : "—"}</span>
      </TablePanelHeader>
      {list.isError ? <div className="p-4"><ErrorState message={errorMessage(list.error)} retry={() => void list.refetch()} /></div>
        : <DataTable caption="Event History" embedded responsive columnPriorities={columnPriorities} columns={columns} rows={rows} selection={selection} rowId={(row) => String(row.id)} page={page}
          pages={list.data?.meta?.totalPages ?? 1} total={total} onPage={setPage} loading={loading}
          pageSize={pageSize} onPageSize={changePageSize}
          empty={hasFilters ? "No audit events match your filters" : "No audit events recorded"} />}
    </section>
    <AuditEventDetails event={rows.find((row) => row.id === id)} close={close} restoreFocus={restoreFocus} />
  </div>;
}
