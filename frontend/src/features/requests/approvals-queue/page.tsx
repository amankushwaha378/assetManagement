import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import type { User } from "@/shared/auth/lib/auth.types";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useApprovalDepartments, useApprovalQueue } from "@/hooks/useRequests";
import { nameOf } from "@/lib/record-format";
import { departmentLabel, modelLabel } from "../components/approval-display";
import { RequestDetailsDrawer } from "../components/sheet/page";
import { requestCode } from "../lib/requests.format";
import { ApprovalsTable } from "./components/table";
import { ApprovalsToolbar, type QueueFilter } from "./components/toolbar";

export default function ApprovalsQueue({ user }: { user: User }) {
  const list = useApprovalQueue();
  const departments = useApprovalDepartments();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<QueueFilter>("PENDING");
  const [department, setDepartment] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const admin = user.roles.includes("ADMIN");
  const rows = list.data ?? [];
  const requestedId = Number(params.get("request"));
  const linkedId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const selected = rows.find((row) => row.id === (selectedId ?? linkedId));
  const displayedDepartments = departments.data?.filter(({ managerId }) => admin || managerId === user.id) ?? [
    ...new Map(rows.flatMap(({ requester }) => requester.department ? [[requester.department.id, requester.department] as const] : [])).values(),
  ];
  const departmentOptions = displayedDepartments.map(({ id, name }) => ({ value: String(id), label: name }));
  if (rows.some(({ requester }) => !requester.department)) departmentOptions.push({ value: "none", label: "No department" });

  const categoryOptions = [...new Map(rows.map(({ categoryId, category: item }) => [categoryId, item])).values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ id, name }) => ({ value: String(id), label: name }));
  const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of rows) {
    if (row.status === "PENDING" || row.status === "APPROVED" || row.status === "REJECTED") counts[row.status]++;
  }

  const query = search.trim().toLowerCase();
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = sortRecords(
    rows.filter((row) => (
      (!status || row.status === status) &&
      (!department || String(row.requester.department?.id ?? "none") === department) &&
      (!category || String(row.categoryId) === category) &&
      (!range || Date.parse(row.createdAt) >= since) &&
      [requestCode(row.id), String(row.id), nameOf(row.requester), departmentLabel(row), row.category.name, modelLabel(row), row.reason]
        .some((value) => value.toLowerCase().includes(query))
    )),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => nameOf(row.requester) },
  );
  const hasFilters = Boolean(status !== "PENDING" || department || category || range || query || sort.value !== "newest");

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);
  const refresh = useCallback(() => void list.refetch(), [list.refetch]);

  function closeDetails() {
    setSelectedId(null);
    if (linkedId !== null) {
      setParams((previous) => {
        const next = new URLSearchParams(previous);
        next.delete("request");
        return next;
      }, { replace: true });
    }
  }

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <div className="grid min-w-0 gap-5">
      <ApprovalsToolbar
        rows={filtered}
        total={list.isSuccess ? rows.length : undefined}
        counts={list.isSuccess ? counts : undefined}
        status={status}
        onStatusChange={(value) => { setStatus(value); setPage(1); }}
        searchInput={searchInput}
        filters={[
          ...(admin || department || departmentOptions.length > 1 ? [{
            label: "Department", options: departmentOptions, value: department,
            onChange: (value: string) => { setDepartment(value); setPage(1); },
          }] : []),
          ...(admin || category || categoryOptions.length > 1 ? [{
            label: "Category", options: categoryOptions, value: category,
            onChange: (value: string) => { setCategory(value); setPage(1); },
          }] : []),
          {
            label: "Date", ariaLabel: "Filter by submission date", allLabel: "Any", value: range,
            options: [{ value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }],
            onChange: (value) => { setRange(value); setPage(1); },
          },
        ]}
        hasFilters={hasFilters}
        onReset={() => {
          setStatus("PENDING");
          setDepartment("");
          setCategory("");
          setRange("");
          resetSearch();
          sort.onChange("newest");
        }}
      />
      <ApprovalsTable
        user={user}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        refresh={refresh}
        empty={hasFilters ? "No matching requests" : "No pending approvals"}
        nameSort={sort.name}
        dateSort={sort.date}
        onOpenDetails={openDetails}
      />
      <RequestDetailsDrawer view="approvals" row={selected} user={user} close={closeDetails} restoreFocus={restoreFocus} refresh={refresh} />
    </div>
  );
}
