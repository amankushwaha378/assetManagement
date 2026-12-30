import { Tabs } from "radix-ui";
import { useCallback, useRef, useState, type MouseEvent } from "react";
import { sortRecords } from "@/components/data-table/record-sort";
import type { Choice } from "@/components/forms/form-field";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { useMaintenanceAssets } from "@/hooks/useMaintenance";
import { nameOf } from "@/lib/record-format";
import { isOpenReport, isOpenTask, type Report, type Staff, type Task } from "../lib/maintenance.types";
import { CreateTask } from "../tasks/components/form-dialog";
import { ReportSheet } from "./components/sheet/page";
import { ReportsTable } from "./components/table";
import { ReportsToolbar } from "./components/toolbar";

const statuses = ["", "PENDING", "UNDER_REVIEW", "RESOLVED", "REJECTED"];

export default function DamageLoss({ active, userId, reports, staff, tasks, ready, loading, error, retry }: {
  active: boolean;
  userId: number;
  reports: Report[];
  staff: Staff[];
  tasks: Task[];
  ready: boolean;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}) {
  const incidentAssets = useMaintenanceAssets(active);
  const [status, setStatus] = useUrlFilter("reportStatus", statuses, "");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [relatedReport, setRelatedReport] = useState<Report>();
  const opener = useRef<HTMLButtonElement | null>(null);

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  const openTasksByReport = new Map<number, Task>();
  for (const task of tasks) {
    if (task.damageReport && isOpenTask(task)) {
      openTasksByReport.set(task.damageReport.id, task);
    }
  }
  const openIncidentAssets = new Set(
    reports
      .filter((report) => isOpenReport(report) || report.maintenanceTasks?.some(isOpenTask))
      .map((report) => report.assetId),
  );
  const assetOptions: Choice[] = (incidentAssets.data ?? [])
    .filter((asset) =>
      !["RETIRED", "LOST"].includes(asset.status) &&
      !(asset.assignedTo?.id === userId && !asset.assignedTo.receiptConfirmed) &&
      !openIncidentAssets.has(asset.id),
    )
    .map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    reports.filter((report) =>
      (!status || report.status === status) &&
      (!type || report.reportType === type) &&
      [
        "DHR-" + report.id,
        report.asset.assetTag,
        nameOf(report.reportedBy),
        report.description,
      ].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (report) => report.createdAt,
    { name: (report) => report.asset.assetTag, due: (report) => report.incidentDate },
  );
  const selected = reports.find((report) => report.id === selectedId);

  return (
    <>
      <Tabs.Content value="damage" className="grid min-w-0 gap-4">
        <ReportsToolbar
          type={type}
          status={status}
          onTypeChange={(value) => {
            setType(value);
            setPage(1);
          }}
          onStatusChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          searchInput={searchInput}
          filtersApplied={Boolean(searchInput.value.trim() || type || status || sort.value !== "newest")}
          onReset={() => {
            resetSearch();
            setType("");
            setStatus("");
            sort.onChange("newest");
          }}
          assetOptions={assetOptions}
          canReport={ready && incidentAssets.isSuccess && assetOptions.length > 0}
        />
        <ReportsTable
          rows={filtered}
          reports={reports}
          staff={staff}
          openTasksByReport={openTasksByReport}
          page={page}
          setPage={setPage}
          sort={sort}
          loading={loading}
          error={error}
          retry={retry}
          openDetails={openDetails}
        />
      </Tabs.Content>
      <ReportSheet
        report={selected}
        task={selectedId === null ? undefined : openTasksByReport.get(selectedId)}
        staff={staff}
        close={() => setSelectedId(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
        onCreate={(report) => {
          setSelectedId(null);
          setRelatedReport(report);
        }}
      />
      {relatedReport && (
        <CreateTask
          staff={staff}
          reports={reports}
          fromReport={relatedReport}
          close={() => setRelatedReport(undefined)}
        />
      )}
    </>
  );
}
