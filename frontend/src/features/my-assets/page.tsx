import { History, Laptop } from "lucide-react";
import { Tabs } from "radix-ui";
import { useCallback, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useMyAssets } from "@/hooks/useMyAssets";
import type { User } from "@/shared/auth/lib/auth.types";
import { WorkflowTabsList } from "@/shared/workflow-ui";
import { MyAssetSheet } from "./components/sheet/page";
import { MyAssetsTable } from "./components/table";
import { MyAssetsToolbar, type AssetFilter } from "./components/toolbar";
import type { AssignedAssetRow } from "./lib/my-assets.types";

const activeAssetFilters = [
  { value: "all", label: "All", match: () => true },
  {
    value: "receipt",
    label: "Awaiting Receipt",
    match: (row: AssignedAssetRow) => !row.receiptConfirmed,
  },
  {
    value: "return",
    label: "Pending Returns",
    match: (row: AssignedAssetRow) => row.hasPendingReturn,
  },
  {
    value: "maintenance",
    label: "Under Maintenance",
    match: (row: AssignedAssetRow) => row.assetStatus === "UNDER_REPAIR",
  },
] as const;

export default function MyAssetsPage({ user }: { user: User }) {
  const list = useMyAssets(user.id);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    setSelectedId(id);
  }, []);
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "history" ? "history" : "active";
  const [status, setStatus] = useState<AssetFilter>("all");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = (list.data ?? []).filter((row) => row.assignedTo.id === user.id);
  const active = rows.filter((row) => !row.returnedAt);
  const history = rows.filter((row) => row.returnedAt);
  const statusFilter =
    activeAssetFilters.find(({ value }) => value === status) ??
    activeAssetFilters[0];
  const query = search.trim().toLowerCase();
  const visible = sortRecords(
    (view === "active" ? active.filter(statusFilter.match) : history).filter(
      (row) => [row.assetTag, row.modelName, row.categoryName].some((value) => value?.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.assignedAt,
    { name: (row) => row.assetTag },
  );
  const views = [
    {
      value: "active",
      label: "Active Assets",
      icon: Laptop,
      count: list.isSuccess ? active.length : undefined,
    },
    {
      value: "history",
      label: "Assignment History",
      icon: History,
      count: list.isSuccess ? history.length : undefined,
    },
  ] as const;
  const filtering =
    Boolean(search.trim()) || (view === "active" && status !== "all");
  const tabContent = (
    <>
      <MyAssetsToolbar
        showStatuses={view === "active"}
        status={status}
        statusItems={activeAssetFilters.map(({ value, label, match }) => ({
          value,
          label,
          count: list.isSuccess ? active.filter(match).length : undefined,
        }))}
        onStatusChange={(next) => {
          setStatus(next);
          setPage(1);
        }}
        searchInput={searchInput}
        hasFilters={filtering || sort.value !== "newest"}
        onReset={() => {
          resetSearch();
          setStatus("all");
          sort.onChange("newest");
        }}
      />
      <MyAssetsTable
        view={view}
        rows={visible}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        filtering={filtering}
        openDetails={openDetails}
      />
    </>
  );

  return (
    <div className="grid min-w-0 gap-5">
      <Tabs.Root
        value={view}
        className="grid min-w-0 gap-4"
        onValueChange={(next) => {
          setPage(1);
          setParams((previous) => {
            const updated = new URLSearchParams(previous);
            if (next === "history") updated.set("tab", next);
            else updated.delete("tab");
            return updated;
          });
        }}
      >
        <WorkflowTabsList compact label="Asset views" items={views} />
        {views.map(({ value }) => (
          <Tabs.Content
            key={value}
            value={value}
            className="grid min-w-0 gap-4"
          >
            {view === value && tabContent}
          </Tabs.Content>
        ))}
      </Tabs.Root>
      <MyAssetSheet
        row={rows.find(({ id }) => id === selectedId)}
        user={user}
        close={() => setSelectedId(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
      />
    </div>
  );
}
