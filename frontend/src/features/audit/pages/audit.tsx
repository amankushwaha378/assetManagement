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
import { ChartNoAxesCombined, MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { downloadCsv } from "@/lib/csv";
import { auditChanges,
  formatAuditChange } from "@/lib/audit-values";
import { errorMessage } from "@/lib/api";
import { AssetIdentity, DetailSection,
} from "@/shared/asset-ui";
import {
  DataTable } from "@/components/data-table/data-table";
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
const columnPriorities = { actor: "medium", values: "wide" } as const;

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
  return <DashStatus label={formatStatus(event.eventType)} tone={eventTones[event.eventType]} />;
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
  const hasFilters = Boolean(search.trim() || eventType || actorId || range || sort.value !== "newest");
  const columns = useMemo<ColumnDef<AuditEvent>[]>(() => [
    { id: "createdAt", header: () => <>
      <span className="@min-[36rem]/responsive-table:hidden">Event ID</span>
      <span className="hidden @min-[36rem]/responsive-table:inline">Timestamp (UTC)</span>
    </>, cell: ({ row: { original: event } }) => <>
      <span className="dash-mono @min-[36rem]/responsive-table:hidden">{eventCode(event.id)}</span>
      <time className="hidden text-xs @min-[36rem]/responsive-table:block" dateTime={event.createdAt}>
        <span className="block font-medium">{event.createdAt.slice(0, 10)}</span>
        <span className="dash-mono">{event.createdAt.slice(11, 19)}</span>
      </time>
    </> },
    { id: "eventType", header: "Event", cell: ({ row: { original: event } }) => <div className="grid max-w-md justify-items-start gap-1">
      <RowDetailButton aria-label={"Inspect " + eventCode(event.id) + ": " + formatStatus(event.eventType)}
        className="rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(click) => open(click, event.id)}>
        <EventStatus event={event} />
      </RowDetailButton>
      <div className="hidden min-w-0 @min-[36rem]/responsive-table:block">
        <p className="line-clamp-2 wrap-anywhere text-xs text-muted-foreground">{event.description}</p>
      </div>
    </div> },
    { id: "asset", header: "Asset", cell: ({ row: { original: event } }) => <AssetIdentity label={assetModel(event)} tag={event.assetTag} /> },
    { id: "actor", header: "Performed By", cell: ({ row: { original } }) => <span className="text-xs">{original.actorName}</span> },
    { id: "values", header: "Changes", cell: ({ row: { original } }) => {
      const changes = auditChanges(original);
      if (!changes.length) return <><span aria-hidden="true" className="text-muted-foreground">—</span>
        <span className="sr-only">No values recorded</span></>;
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

  return <div className="grid min-w-0 gap-4">
    <WorkflowHeader compact title="Asset Audit Logs" description="Review recorded asset lifecycle events and the values that changed. Event records are read-only." />
    <WorkflowFilterBar responsive label="Audit filters">
      <div className="min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80 [&_[data-slot=filter-search]]:w-full">
        <WorkflowSearch label="Search tag, model, or description." placeholder="Search audit events…" {...searchInput} maxLength={200} />
      </div>
      <WorkflowFilter label="Filter by event type" fieldLabel="Event" value={eventType} onChange={change(setEventType)}
        options={[{ value: "", label: "All" }, ...eventOptions]} />
      <WorkflowFilter label="Filter by actor" fieldLabel="Actor" value={actorId} onChange={change(setActorId)}
        options={[{ value: "", label: "All" }, ...(actors.data?.data ?? []).map((actor) => ({ value: String(actor.id ?? "system"), label: actor.name }))]} />
      <WorkflowFilter label="Filter by date range" fieldLabel="Date range" value={range} onChange={change(setRange)}
        options={[{ value: "", label: "All" }, { value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }]} />
      <RecordSort {...sort} />
      {hasFilters && <ResetFiltersButton disabled={false} onReset={reset} />}
      <div role="group" aria-label="Audit actions"
        className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
        <ExportCsvButton disabled={loading || !list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={total} onExport={async (scope) => {
          const exported = scope === "all"
            ? await loadAuditEvents(filters)
            : selection.selectedRows;
          if (!exported.length) { toast.info("No matching events to export"); return; }
          downloadCsv("assetflow-audit-events.csv", exportEvents(exported));
          toast.success("CSV exported");
        }} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" className="pointer-coarse:size-11" aria-label="More audit actions">
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-36">
            <DropdownMenuItem asChild>
              <Link to="/reports"><ChartNoAxesCombined aria-hidden="true" />Reports</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </WorkflowFilterBar>
    {actors.isError && <ErrorState message={errorMessage(actors.error)} retry={() => void actors.refetch()} />}
    <section className="dash-panel overflow-hidden">
      {list.isError ? <div className="p-4"><ErrorState message={errorMessage(list.error)} retry={() => void list.refetch()} /></div>
        : <DataTable caption="Event History" embedded responsive columnPriorities={columnPriorities} columns={columns} rows={rows} selection={selection} rowId={(row) => String(row.id)} page={page}
          pages={list.data?.meta?.totalPages ?? 1} total={total} onPage={setPage} loading={loading}
          pageSize={pageSize} onPageSize={changePageSize}
          empty={hasFilters ? "No audit events match your filters" : "No audit events recorded"} />}
    </section>
    <AuditEventDetails event={rows.find((row) => row.id === id)} close={close} restoreFocus={restoreFocus} />
  </div>;
}
