import { Download } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { Button } from "@/components/ui/button";
import type { User } from "@/features/auth";
import { todayDate } from "@/lib/calendar-date";
import { nameOf } from "@/lib/record-format";
import { useUrlFilter } from "@/hooks/use-url-filter";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  matches,
  type Named,
} from "@/shared/workflow-ui";
import { InitiateReturnDialog } from "../components/InitiateReturnDialog";
import { ReturnDetails } from "../components/ReturnDetails";
import { ReturnsTable, exportReturns } from "../components/ReturnsTable";
import { useReturns } from "@/hooks/useReturns";
import { isOpen, queueStages, returnCode, stages, type Stage } from "../lib/return-status";
import type { ReturnRow } from "../lib/returns.types";

export default function ReturnsPage({ user }: { user: User }) {
  const list = useReturns();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useUrlFilter<Stage | "open">(
    "status",
    ["open", ...queueStages, "CANCELLED"],
    "open",
  );
  const [department, setDepartment] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const opener = useRef<HTMLButtonElement | null>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const requestedId = Number(params.get("return"));
  const detailId =
    Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const rows = list.data ?? [];
  const today = todayDate();
  const overdue = (row: ReturnRow) =>
    row.status === "INITIATED" &&
    Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
  const count = (stage: string) =>
    rows.filter((row) =>
      stage === "open" ? isOpen(row.status) : row.status === stage,
    ).length;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (status === "open" ? isOpen(row.status) : row.status === status) &&
        (!department || String(row.custodian.department?.id) === department) &&
        matches(
          search,
          returnCode(row.id),
          row.assetTag,
          row.modelName,
          nameOf(row.custodian),
          row.reason,
        ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.assetTag, due: (row) => row.expectedReturnDate },
  );
  const departments = new Map<number, Named>();
  for (const row of rows) {
    if (row.custodian.department)
      departments.set(row.custodian.department.id, row.custodian.department);
  }
  const filter = <T extends string,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };
  const reset = () => {
    setStatus("open");
    setDepartment("");
    resetSearch();
    sort.onChange("newest");
  };
  function showReturn(id: number | null) {
    const next = new URLSearchParams(params);
    if (id) next.set("return", String(id));
    else next.delete("return");
    setParams(next, { replace: true });
  }
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Returns & Inspections"
        description="Track hardware return intake, physical receipt confirmation, condition inspection, and inventory routing."
      />
      <WorkflowFilterBar
        responsive
        label="Filter returns"
        chips={
          <WorkflowChips
            segmented
            label="Return stage"
            value={status}
            change={filter(setStatus)}
            items={[
              { value: "open", label: "All Open", count: count("open") },
              ...[
                ...queueStages,
                ...(count("CANCELLED") ? ["CANCELLED" as const] : []),
              ].map((stage) => ({
                value: stage,
                label: stages[stage].label,
                count: count(stage),
              })),
            ]}
          />
        }
        actions={
          <>
            <Button
              ref={exportButton}
              type="button"
              variant="outline"
              disabled={!list.isSuccess || !filtered.length}
              onClick={() => exportReturns(filtered)}
            >
              <Download data-icon="inline-start" aria-hidden="true" />
              Export CSV
            </Button>
            <InitiateReturnDialog rows={rows} ready={list.isSuccess} />
          </>
        }
        search={
          <WorkflowSearch
            label="Search ID, tag, employee…"
            placeholder="Search returns…"
            {...searchInput}
          />
        }
      >
        <WorkflowFilter
          label="Department"
          value={department}
          onChange={filter(setDepartment)}
          options={[
            { value: "", label: "All" },
            ...[...departments.values()]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(({ id, name }) => ({ value: String(id), label: name })),
          ]}
        />
        <ResetFiltersButton
          disabled={
            status === "open" &&
            !department &&
            !search.trim() &&
            sort.value === "newest"
          }
          onReset={reset}
        />
      </WorkflowFilterBar>
      <ReturnsTable
        user={user}
        status={status}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        overdue={overdue}
        openDetails={(event, id) => {
          opener.current = event.currentTarget;
          showReturn(id);
        }}
        fallbackFocus={() => {
          if (exportButton.current && !exportButton.current.disabled)
            exportButton.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
      />
      <ReturnDetails
        id={detailId}
        user={user}
        close={() => showReturn(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else exportButton.current?.focus();
        }}
      />
    </div>
  );
}
