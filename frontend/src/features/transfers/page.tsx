import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { useTransfers } from "@/hooks/useTransfers";
import { formatStatus, nameOf } from "@/lib/record-format";
import { modelOf } from "@/shared/workflow-ui";
import { TransferSheet } from "./components/sheet/page";
import { TransfersTable } from "./components/table";
import { TransfersToolbar } from "./components/toolbar";

const statuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;

export default function TransfersPage() {
  const list = useTransfers();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useUrlFilter("status", ["", ...statuses], "");
  const [department, setDepartment] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const requestedId = Number(params.get("transfer"));
  const linkedId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const rows = list.data ?? [];

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  function closeDetails() {
    setSelectedId(null);
    if (linkedId !== null) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("transfer");
        return next;
      }, { replace: true });
    }
  }

  const departments = new Map(
    rows.flatMap((row) => [row.fromDepartment, row.toDepartment])
      .map((entry) => [entry.id, entry]),
  );
  const query = search.trim().toLowerCase();
  const since = range ? Date.now() - Number(range) * 86_400_000 : 0;
  const filtered = sortRecords(
    rows.filter((row) =>
      (!status || row.status === status) &&
      (!department || String(row.fromDepartment.id) === department || String(row.toDepartment.id) === department) &&
      Date.parse(row.createdAt) >= since &&
      [
        "TRF-" + row.id,
        row.asset.assetTag,
        modelOf(row.asset),
        nameOf(row.initiatedBy),
        row.transferReason,
      ].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.asset.assetTag },
  );
  const transfer = rows.find((row) => row.id === (selectedId ?? linkedId));

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Inventory Transfers</h1>
      <p className="sr-only">Move available inventory between departments and confirm receipt.</p>
      <TransfersToolbar
        rows={rows}
        ready={list.isSuccess}
        status={status}
        statusItems={[
          { value: "", label: "All", count: rows.length },
          ...statuses.map((value) => ({
            value,
            label: formatStatus(value),
            count: rows.filter((row) => row.status === value).length,
          })),
        ]}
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
        range={range}
        onRangeChange={(value) => {
          setRange(value);
          setPage(1);
        }}
        searchInput={searchInput}
        filtersApplied={Boolean(department || status || search.trim() || range || sort.value !== "newest")}
        onReset={() => {
          setDepartment("");
          setStatus("");
          resetSearch();
          setRange("");
          sort.onChange("newest");
        }}
      />
      <TransfersTable
        status={status}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        openDetails={openDetails}
      />
      <TransferSheet
        transfer={transfer}
        close={closeDetails}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
      />
    </div>
  );
}
