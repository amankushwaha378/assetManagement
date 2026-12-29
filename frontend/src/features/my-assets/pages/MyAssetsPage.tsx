import { History, Laptop } from "lucide-react";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import type { User } from "@/features/auth";
import { useRowDetails } from "@/hooks/use-row-details";
import { ResetFiltersButton, matches, WorkflowChips, WorkflowFilterBar, WorkflowSearch, WorkflowTabsList } from "@/shared/workflow-ui";
import { AssignedAssetDrawer } from "../components/AssignedAssetDrawer";
import { MyAssetsTable } from "../components/MyAssetsTable";
import { useMyAssets } from "@/hooks/useMyAssets";
import type { AssignedAssetRow } from "../lib/my-assets.types";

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
  const details = useRowDetails();
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "history" ? "history" : "active";
  const [status, setStatus] =
    useState<(typeof activeAssetFilters)[number]["value"]>("all");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = (list.data ?? []).filter((row) => row.assignedTo.id === user.id);
  const active = rows.filter((row) => !row.returnedAt);
  const history = rows.filter((row) => row.returnedAt);
  const statusFilter =
    activeAssetFilters.find(({ value }) => value === status) ??
    activeAssetFilters[0];
  const visible = sortRecords(
    (view === "active" ? active.filter(statusFilter.match) : history).filter(
      (row) => matches(search, row.assetTag, row.modelName, row.categoryName),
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
  const searchField = (
    <WorkflowSearch
      {...searchInput}
      label="Search tag, model, or category…"
      placeholder="Search assets…"
    />
  );

  const tabContent = (
    <>
      <WorkflowFilterBar
        responsive
        label="Asset filters"
        chips={
          view === "active" && (
            <WorkflowChips
              segmented
              label="Asset status"
              value={status}
              change={(next) => {
                setStatus(next);
                setPage(1);
              }}
              items={activeAssetFilters.map(({ value, label, match }) => ({
                value,
                label,
                count: list.isSuccess ? active.filter(match).length : undefined,
              }))}
            />
          )
        }
        search={searchField}
      >
        <ResetFiltersButton
          disabled={!filtering && sort.value === "newest"}
          onReset={() => {
            resetSearch();
            setStatus("all");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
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
        openDetails={details.open}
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
      <AssignedAssetDrawer
        row={rows.find(({ id }) => id === details.id)}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
