import { useCallback, useRef, useState, type MouseEvent } from "react";
import { sortRecords } from "@/components/data-table/record-sort";
import type { User } from "@/shared/auth/lib/auth.types";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useMyRequests } from "@/hooks/useRequests";
import { requestCode, requestedModelName } from "@/features/requests/lib/requests.format";
import type { RequestStatus } from "@/features/requests/lib/requests.types";
import { PersonalRequestDrawer } from "./components/sheet/page";
import { MyRequestsTable } from "./components/table";
import { MyRequestsToolbar } from "./components/toolbar";

export default function MyRequestsPage({ user }: { user: User }) {
  const list = useMyRequests(user.id);
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const rows = list.data ?? [];
  const counts = { PENDING: 0, APPROVED: 0, FULFILLED: 0, REJECTED: 0, CANCELLED: 0 };
  for (const row of rows) counts[row.status]++;

  const query = search.trim().toLowerCase();
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = sortRecords(
    rows.filter((row) => (
      (!status || row.status === status) &&
      (!range || Date.parse(row.createdAt) >= since) &&
      [requestCode(row.id), String(row.id), row.category.name, row.model ? requestedModelName(row.model) : "Any eligible model", row.reason]
        .some((value) => value.toLowerCase().includes(query))
    )),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.category.name },
  );
  const hasFilters = Boolean(query || status || range || sort.value !== "newest");

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">My Requests</h1>
      <p className="sr-only">Track your equipment requests, approval decisions, and assignments.</p>
      <MyRequestsToolbar
        total={list.isSuccess ? rows.length : undefined}
        counts={list.isSuccess ? counts : undefined}
        status={status}
        onStatusChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        range={range}
        onRangeChange={(value) => {
          setRange(value);
          setPage(1);
        }}
        searchInput={searchInput}
        hasFilters={hasFilters}
        onReset={() => {
          resetSearch();
          setStatus("");
          setRange("");
          sort.onChange("newest");
        }}
      />
      <MyRequestsTable
        userId={user.id}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        refresh={() => void list.refetch()}
        empty={hasFilters ? "No requests match your filters" : "No requests yet"}
        nameSort={sort.name}
        dateSort={sort.date}
        onOpenDetails={openDetails}
      />
      <PersonalRequestDrawer
        row={rows.find((row) => row.id === selectedId)}
        close={() => setSelectedId(null)}
        returnFocus={restoreFocus}
      />
    </div>
  );
}
