import { useState } from "react";
import { sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import type { User } from "@/features/auth";
import { todayDate } from "@/lib/calendar-date";
import { nameOf } from "@/lib/record-format";
import { useUrlFilter } from "@/lib/use-url-filter";
import { useRowDetails } from "@/shared/row-action";
import { matches, type Named } from "@/shared/workflow-ui";
import { assignmentCode } from "../lib/assignments.format";
import type { AssignmentRow, AssignmentStage } from "../lib/assignments.types";
import { AssignmentDetails } from "../components/AssignmentDetails";
import { AssignmentsTable, exportAssignments } from "../components/AssignmentsTable";
import { AssignmentsToolbar } from "../components/AssignmentsToolbar";
import { useAssignments } from "../hooks/useAssignments";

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
  const details = useRowDetails();
  const rows = list.data ?? [];
  const today = todayDate();
  const overdue = (row: AssignmentRow) =>
    !row.returnedAt &&
    Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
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
  const filtered = sortRecords(
    groups[stage].filter(
      (row) =>
        (!department || String(row.assignedTo.department?.id) === department) &&
        (!type || (type === "request") === Boolean(row.requestId)) &&
        matches(
          search,
          assignmentCode(row.id),
          row.assetTag,
          row.modelName,
          nameOf(row.assignedTo),
          row.assignedTo.department?.name,
          row.requestId ? `REQ-${row.requestId}` : null,
        ),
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
        canExport={list.isSuccess && filtered.length > 0}
        onExport={() => exportAssignments(filtered)}
      />
      <AssignmentsTable
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        overdue={overdue}
        openDetails={details.open}
      />
      <AssignmentDetails
        id={details.id}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
