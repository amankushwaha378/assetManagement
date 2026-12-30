import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { useRequestCategories, useRequests } from "@/hooks/useRequests";
import { nameOf } from "@/lib/record-format";
import { RequestDetailsDrawer } from "../components/sheet/page";
import { statuses } from "../lib/request-status";
import { requestCode, requestedModelName } from "../lib/requests.format";
import type { RequestStatus } from "../lib/requests.types";
import { FulfilledRequestDetails } from "./components/assignment-details";
import { FulfillRequest } from "./components/form-dialog";
import { RequestsTable } from "./components/table";
import { RequestsToolbar } from "./components/toolbar";

export default function AllRequests({ user }: { user: User }) {
  const list = useRequests();
  const categories = useRequestCategories();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useUrlFilter<RequestStatus | "">("status", ["", ...statuses], "");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const rows = list.data ?? [];
  const requestedId = Number(params.get("fulfill"));
  const linkedId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const selectedRequest = rows.find((row) => row.id === (selectedId ?? linkedId));
  const counts = { PENDING: 0, APPROVED: 0, FULFILLED: 0, REJECTED: 0, CANCELLED: 0 };
  for (const row of rows) counts[row.status]++;

  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    rows.filter((row) => (
      (!status || row.status === status) &&
      (!category || String(row.categoryId) === category) &&
      [requestCode(row.id), String(row.id), row.model && requestedModelName(row.model), row.reason, nameOf(row.requester)]
        .some((value) => value?.toLowerCase().includes(query))
    )),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => nameOf(row.requester) },
  );
  const filtersActive = Boolean(status || category || query || sort.value !== "newest");
  const categoryOptions = categories.data ?? [...new Map(rows.map((row) => [row.categoryId, row.category])).values()];

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);
  const refresh = useCallback(() => void list.refetch(), [list.refetch]);

  function closeDetails() {
    setSelectedId(null);
    if (linkedId !== null) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("fulfill");
        return next;
      }, { replace: true });
    }
  }

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <div className="grid min-w-0 gap-4">
      <RequestsToolbar
        rows={filtered}
        total={list.isSuccess ? rows.length : undefined}
        counts={list.isSuccess ? counts : undefined}
        status={status}
        onStatusChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        category={category}
        categories={categoryOptions}
        onCategoryChange={(value) => {
          setCategory(value);
          setPage(1);
        }}
        searchInput={searchInput}
        filtersActive={filtersActive}
        onReset={() => {
          resetSearch();
          setCategory("");
          setStatus("");
          sort.onChange("newest");
        }}
      />
      <RequestsTable
        user={user}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        refresh={refresh}
        nameSort={sort.name}
        dateSort={sort.date}
        empty={filtersActive ? "No matching requests" : "No requests yet"}
        onOpenDetails={openDetails}
      />
      <RequestDetailsDrawer
        view="all"
        row={selectedRequest}
        user={user}
        close={closeDetails}
        restoreFocus={restoreFocus}
        refresh={refresh}
      >
        {selectedRequest?.status === "FULFILLED" && (
          <FulfilledRequestDetails row={selectedRequest} user={user} />
        )}
        {selectedRequest?.status === "APPROVED" && isOperator(user) && (
          <div className="flex justify-end">
            <FulfillRequest
              key={selectedRequest.id}
              row={selectedRequest}
              initiallyOpen={selectedId === null && linkedId !== null}
              onFulfilled={closeDetails}
            />
          </div>
        )}
      </RequestDetailsDrawer>
    </div>
  );
}
