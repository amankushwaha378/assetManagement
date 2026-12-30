import { useCallback, useRef, useState, type MouseEvent } from "react";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import type { User } from "@/shared/auth/lib/auth.types";
import { todayDate } from "@/lib/calendar-date";
import { nameOf } from "@/lib/record-format";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { assignmentCode, isAssignmentOverdue } from "./lib/assignments.format";
import type { AssignmentStage, Custodian } from "./lib/assignments.types";
import { AssignmentSheet } from "./components/sheet/page";
import { AssignmentsTable } from "./components/table";
import { AssignmentsToolbar } from "./components/toolbar";
import { useAssignments } from "@/hooks/useAssignments";

const stages = [
  { value: "active", label: "Active" },
  { value: "receipt", label: "Awaiting receipt" },
  { value: "overdue", label: "Overdue" },
  { value: "returned", label: "Closed" },
] as const;

export default function AssignmentsPage({ user }: { user: User }) {
  const list = useAssignments();
  const [stage, setStage] = useUrlFilter<AssignmentStage>(
    "status",
    stages.map(({ value }) => value),
    "active",
  );
  const [department, setDepartment] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  const rows = list.data ?? [];
  const today = todayDate();
  const groups = {
    active: rows.filter((row) => !row.returnedAt),
    receipt: rows.filter((row) => !row.returnedAt && !row.receiptConfirmed),
    overdue: rows.filter((row) => isAssignmentOverdue(row, today)),
    returned: rows.filter((row) => Boolean(row.returnedAt)),
  };
  const departments = new Map<number, NonNullable<Custodian["department"]>>();
  for (const row of rows) {
    const department = row.assignedTo.department;
    if (department) departments.set(department.id, department);
  }
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    groups[stage].filter(
      (row) =>
        (!department || String(row.assignedTo.department?.id) === department) &&
        (!type || (type === "request") === Boolean(row.requestId)) &&
        [
          assignmentCode(row.id),
          row.assetTag,
          row.modelName,
          nameOf(row.assignedTo),
          row.assignedTo.department?.name,
          row.requestId ? `REQ-${row.requestId}` : null,
        ].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.assignedAt,
    {
      name: (row) => row.assetTag,
      due: (row) => row.expectedReturnDate,
    },
  );
  const filtersApplied = Boolean(
    stage !== "active" ||
    department ||
    type ||
    search.trim() ||
    sort.value !== "newest",
  );
  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="sr-only">Assignments</h1>
      <AssignmentsToolbar
        user={user}
        stage={stage}
        statusItems={stages.map(({ value, label }) => ({
          value,
          label,
          count: list.isSuccess ? groups[value].length : undefined,
        }))}
        onStageChange={(value) => {
          setStage(value);
          setPage(1);
        }}
        department={department}
        departments={[...departments.values()]}
        onDepartmentChange={(value) => {
          setDepartment(value);
          setPage(1);
        }}
        type={type}
        onTypeChange={(value) => {
          setType(value);
          setPage(1);
        }}
        searchInput={searchInput}
        filtersApplied={filtersApplied}
        onReset={() => {
          setStage("active");
          setDepartment("");
          setType("");
          resetSearch();
          sort.onChange("newest");
        }}
        rows={filtered}
        canExport={list.isSuccess && filtered.length > 0}
      />
      <AssignmentsTable
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        today={today}
        openDetails={openDetails}
      />
      <AssignmentSheet
        id={selectedId}
        user={user}
        close={() => setSelectedId(null)}
        restoreFocus={restoreFocus}
      />
    </div>
  );
}
