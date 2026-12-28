import { useRecordSort } from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { useMemo, useState } from "react";
import { useExportSelection } from "@/components/data-table/export-selection";
import { ChartNoAxesCombined, MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadCsv } from "@/lib/csv";
import { errorMessage } from "@/lib/api";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { ErrorState } from "@/components/common/feedback";
import { useRowDetails } from "@/shared/row-action";
import {
  ResetFiltersButton,
  ExportCsvButton,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowSearch,
} from "@/shared/workflow-ui";
import { AuditEventDetails } from "../components/AuditEventDetails";
import { AuditEventsTable } from "../components/AuditEventsTable";
import { useAuditActors, useAuditEvents } from "../hooks/useAudit";
import { eventCode, eventOptions, formatAuditExport } from "../lib/audit-format";
import { loadAuditEvents } from "../services/audit.service";

export default function AuditLogsPage() {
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
  const actors = useAuditActors();
  const list = useAuditEvents(filters, page, pageSize);
  const loading = list.isPending || list.isPlaceholderData;
  const rows = loading ? [] : (list.data?.data ?? []);
  const selection = useExportSelection(
    rows,
    (row) => eventCode(row.id),
    JSON.stringify([filters, page, pageSize]),
  );
  const total = list.data?.meta?.total ?? rows.length;
  const hasFilters = Boolean(
    search.trim() || eventType || actorId || range || sort.value !== "newest",
  );
  function change(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }
  function reset() {
    resetSearch();
    setEventType("");
    setActorId("");
    setRange("");
    sort.onChange("newest");
  }

  return (
    <div className="grid min-w-0 gap-4">
      <WorkflowHeader
        compact
        title="Asset Audit Logs"
        description="Review recorded asset lifecycle events and the values that changed. Event records are read-only."
      />
      <WorkflowFilterBar responsive label="Audit filters">
        <div className="min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80 [&_[data-slot=filter-search]]:w-full">
          <WorkflowSearch
            label="Search tag, model, or description."
            placeholder="Search audit events…"
            {...searchInput}
            maxLength={200}
          />
        </div>
        <WorkflowFilter
          label="Filter by event type"
          fieldLabel="Event"
          value={eventType}
          onChange={change(setEventType)}
          options={[{ value: "", label: "All" }, ...eventOptions]}
        />
        <WorkflowFilter
          label="Filter by actor"
          fieldLabel="Actor"
          value={actorId}
          onChange={change(setActorId)}
          options={[
            { value: "", label: "All" },
            ...(actors.data?.data ?? []).map((actor) => ({
              value: String(actor.id ?? "system"),
              label: actor.name,
            })),
          ]}
        />
        <WorkflowFilter
          label="Filter by date range"
          fieldLabel="Date range"
          value={range}
          onChange={change(setRange)}
          options={[
            { value: "", label: "All" },
            { value: "7", label: "Last 7 Days" },
            { value: "30", label: "Last 30 Days" },
          ]}
        />
        {hasFilters && <ResetFiltersButton disabled={false} onReset={reset} />}
        <div
          role="group"
          aria-label="Audit actions"
          className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
        >
          <ExportCsvButton
            disabled={loading || !list.isSuccess}
            selectedCount={selection.selectedRows.length}
            totalCount={total}
            onExport={async (scope) => {
              const exported =
                scope === "all"
                  ? await loadAuditEvents(filters)
                  : selection.selectedRows;
              if (!exported.length) {
                toast.info("No matching events to export");
                return;
              }
              downloadCsv("assetflow-audit-events.csv", formatAuditExport(exported));
              toast.success("CSV exported");
            }}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="pointer-coarse:size-11"
                aria-label="More audit actions"
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
              <DropdownMenuItem asChild>
                <Link to="/reports">
                  <ChartNoAxesCombined aria-hidden="true" />
                  Reports
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </WorkflowFilterBar>
      {actors.isError && (
        <ErrorState
          message={errorMessage(actors.error)}
          retry={() => void actors.refetch()}
        />
      )}
      <section className="dash-panel overflow-hidden">
        {list.isError ? (
          <div className="p-4">
            <ErrorState
              message={errorMessage(list.error)}
              retry={() => void list.refetch()}
            />
          </div>
        ) : (
          <AuditEventsTable
            sortHeaders={{ createdAt: sort.date }}
            onInspect={open}
            rows={rows}
            selection={selection}
            page={page}
            pages={list.data?.meta?.totalPages ?? 1}
            total={total}
            onPage={setPage}
            loading={loading}
            pageSize={pageSize}
            onPageSize={changePageSize}
            empty={
              hasFilters
                ? "No audit events match your filters"
                : "No audit events recorded"
            }
          />
        )}
      </section>
      <AuditEventDetails
        event={rows.find((row) => row.id === id)}
        close={close}
        restoreFocus={restoreFocus}
      />
    </div>
  );
}
