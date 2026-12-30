import { useCallback, useMemo, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { useAuditActors, useAuditEvents } from "@/hooks/useAudit";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { loadAuditEvents } from "@/services/audit.service";
import { AuditEventDetails } from "./components/sheet/page";
import { AuditEventsTable } from "./components/table";
import { AuditToolbar } from "./components/toolbar";
import { eventCode, eventOptions, formatAuditExport } from "./lib/audit-format";

export default function AuditLogsPage() {
  const [eventType, setEventType] = useState("");
  const [actorId, setActorId] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const startDate = useMemo(() => {
    if (!range) return "";
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 1 - Number(range));
    return date.toISOString();
  }, [range]);

  const filters = { search, eventType, actorId, startDate, sort: sort.value };
  const actors = useAuditActors();
  const list = useAuditEvents(filters, page, pageSize);
  const loading = list.isPending || list.isPlaceholderData;
  const rows = loading ? [] : (list.data?.data ?? []);
  const selection = useExportSelection(rows, (row) => eventCode(row.id), JSON.stringify([filters, page, pageSize]));
  const total = list.data?.meta?.total ?? rows.length;
  const hasFilters = Boolean(search.trim() || eventType || actorId || range || sort.value !== "newest");

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  async function exportEvents(scope: "selected" | "all") {
    const exported = scope === "all" ? await loadAuditEvents(filters) : selection.selectedRows;
    if (!exported.length) {
      toast.info("No matching events to export");
      return;
    }
    downloadCsv("assetflow-audit-events.csv", formatAuditExport(exported));
    toast.success("CSV exported");
  }

  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="sr-only">Asset Audit Logs</h1>
      <p className="sr-only">Review recorded asset lifecycle events and the values that changed. Event records are read-only.</p>
      <AuditToolbar
        searchInput={searchInput}
        filters={[
          {
            label: "Event", ariaLabel: "Filter by event type", value: eventType, options: eventOptions,
            onChange: (value) => { setEventType(value); setPage(1); },
          },
          {
            label: "Actor", ariaLabel: "Filter by actor", value: actorId,
            options: (actors.data?.data ?? []).map((actor) => ({ value: String(actor.id ?? "system"), label: actor.name })),
            onChange: (value) => { setActorId(value); setPage(1); },
          },
          {
            label: "Date range", ariaLabel: "Filter by date range", value: range,
            options: [{ value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }],
            onChange: (value) => { setRange(value); setPage(1); },
          },
        ]}
        hasFilters={hasFilters}
        onReset={() => {
          resetSearch();
          setEventType("");
          setActorId("");
          setRange("");
          sort.onChange("newest");
        }}
        total={total}
        selectedCount={selection.selectedRows.length}
        exportDisabled={loading || !list.isSuccess}
        onExport={exportEvents}
      />
      {actors.isError && <ErrorState message={errorMessage(actors.error)} retry={() => void actors.refetch()} />}
      <section className="dash-panel overflow-hidden">
        {list.isError ? (
          <div className="p-4"><ErrorState message={errorMessage(list.error)} retry={() => void list.refetch()} /></div>
        ) : (
          <AuditEventsTable
            sortHeaders={{ createdAt: sort.date }}
            onInspect={openDetails}
            rows={rows}
            selection={selection}
            page={page}
            pages={list.data?.meta?.totalPages ?? 1}
            total={total}
            onPage={setPage}
            loading={loading}
            pageSize={pageSize}
            onPageSize={changePageSize}
            empty={hasFilters ? "No audit events match your filters" : "No audit events recorded"}
          />
        )}
      </section>
      <AuditEventDetails event={rows.find((row) => row.id === selectedId)} close={() => setSelectedId(null)} restoreFocus={restoreFocus} />
    </div>
  );
}
