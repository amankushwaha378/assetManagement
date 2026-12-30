import { Tabs } from "radix-ui";
import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { nameOf } from "@/lib/record-format";
import { modelOf } from "@/shared/workflow-ui";
import { isOpenTask, type Report, type Staff, type Task } from "../lib/maintenance.types";
import { TaskSheet } from "./components/sheet/page";
import { TasksTable } from "./components/table";
import { TasksToolbar } from "./components/toolbar";

const statuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

export default function MaintenanceTasks({ tasks, reports, staff, operator, loading, error, ready, retry }: {
  tasks: Task[];
  reports: Report[];
  staff: Staff[];
  operator: boolean;
  loading: boolean;
  error: Error | null;
  ready: boolean;
  retry: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useUrlFilter("status", ["", "open", ...statuses], "");
  const [type, setType] = useState("");
  const [technician, setTechnician] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const requestedId = Number(params.get("task"));
  const linkedId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const task = tasks.find((row) => row.id === (selectedId ?? linkedId));

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  function closeDetails() {
    setSelectedId(null);
    if (linkedId !== null) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("task");
        return next;
      }, { replace: true });
    }
  }

  const technicianOptions = new Map<number, NonNullable<Task["technician"]>>(
    staff.map((person) => [person.id, person]),
  );
  for (const row of tasks) {
    if (row.technician) technicianOptions.set(row.technician.id, row.technician);
  }
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    tasks.filter((row) =>
      (!status || (status === "open" ? isOpenTask(row) : row.status === status)) &&
      (!type || row.maintenanceType === type) &&
      (!technician || String(row.technician?.id ?? "unassigned") === technician) &&
      [
        "MNT-" + row.id,
        row.asset.assetTag,
        modelOf(row.asset),
        nameOf(row.technician),
        row.description,
      ].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.asset.assetTag },
  );

  return (
    <>
      <Tabs.Content value="tasks" className="grid min-w-0 gap-4">
        <TasksToolbar
          tasks={tasks}
          filtered={filtered}
          reports={reports}
          staff={staff}
          technicianOptions={[...technicianOptions.values()]}
          operator={operator}
          ready={ready}
          status={status}
          statuses={statuses}
          type={type}
          technician={technician}
          onStatusChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          onTypeChange={(value) => {
            setType(value);
            setPage(1);
          }}
          onTechnicianChange={(value) => {
            setTechnician(value);
            setPage(1);
          }}
          searchInput={searchInput}
          filtersApplied={Boolean(search.trim() || status || type || technician || sort.value !== "newest")}
          onReset={() => {
            resetSearch();
            setStatus("");
            setType("");
            setTechnician("");
            sort.onChange("newest");
          }}
        />
        <TasksTable
          rows={filtered}
          staff={staff}
          operator={operator}
          page={page}
          setPage={setPage}
          loading={loading}
          error={error}
          retry={retry}
          sort={sort}
          openDetails={openDetails}
        />
      </Tabs.Content>
      <TaskSheet
        task={task}
        staff={staff}
        operator={operator}
        close={closeDetails}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
      />
    </>
  );
}
