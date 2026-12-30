import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useReturns } from "@/hooks/useReturns";
import type { User } from "@/shared/auth/lib/auth.types";
import { todayDate } from "@/lib/calendar-date";
import { nameOf } from "@/lib/record-format";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { ReturnSheet } from "./components/sheet/page";
import { ReturnsTable } from "./components/table";
import { ReturnsToolbar } from "./components/toolbar";
import { isOpen, queueStages, returnCode, type Stage } from "./lib/return-status";
import type { ReturnRow } from "./lib/returns.types";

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
  const query = search.trim().toLowerCase();
  const count = (stage: Stage | "open") =>
    rows.filter((row) =>
      stage === "open" ? isOpen(row.status) : row.status === stage,
    ).length;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (status === "open" ? isOpen(row.status) : row.status === status) &&
        (!department || String(row.custodian.department?.id) === department) &&
        [
          returnCode(row.id),
          row.assetTag,
          row.modelName,
          nameOf(row.custodian),
          row.reason,
        ].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.assetTag, due: (row) => row.expectedReturnDate },
  );
  const departments = new Map<number, NonNullable<ReturnRow["custodian"]["department"]>>();
  for (const row of rows) {
    if (row.custodian.department)
      departments.set(row.custodian.department.id, row.custodian.department);
  }
  const filtersApplied = status !== "open" || Boolean(department || search.trim()) || sort.value !== "newest";
  const reset = () => {
    setStatus("open");
    setDepartment("");
    resetSearch();
    sort.onChange("newest");
  };
  const showReturn = useCallback((id: number | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("return", String(id));
    else next.delete("return");
    setParams(next, { replace: true });
  }, [params, setParams]);
  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    showReturn(id);
  }, [showReturn]);
  const fallbackFocus = useCallback(() => {
    if (exportButton.current?.isConnected && !exportButton.current.disabled) {
      exportButton.current.focus();
    } else {
      document.getElementById("stitch-main")?.focus();
    }
  }, []);
  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Returns &amp; Inspections</h1>
      <p className="sr-only">
        Track hardware return intake, physical receipt confirmation, condition inspection, and inventory routing.
      </p>
      <ReturnsToolbar
        status={status}
        count={count}
        onStatusChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        department={department}
        departments={[...departments.values()]}
        onDepartmentChange={(value) => {
          setDepartment(value);
          setPage(1);
        }}
        searchInput={searchInput}
        filtersApplied={filtersApplied}
        reset={reset}
        rows={rows}
        filtered={filtered}
        ready={list.isSuccess}
        exportButton={exportButton}
      />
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
        today={today}
        openDetails={openDetails}
        fallbackFocus={fallbackFocus}
      />
      <ReturnSheet
        id={detailId}
        user={user}
        close={() => showReturn(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else fallbackFocus();
        }}
      />
    </div>
  );
}
