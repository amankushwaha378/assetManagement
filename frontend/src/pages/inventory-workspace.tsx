import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArrowLeftRight,
  MoreVertical,
  PackageCheck,
  SearchX,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePanelHeader,
  TableRow,
} from "@/components/ui/table";
import { api, errorMessage } from "@/services/api";
import { assetConditions, type AssetSummary } from "@/services/assets";
import { dashboardMetrics } from "@/services/dashboard";
import { formatStatus } from "@/shared/asset-ui";
import { ErrorState } from "@/shared/feedback";
import {
  choices,
  lookup,
  peopleLabel,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
import { RegisterAsset } from "@/shared/register-asset";
import { DashStatus } from "@/shared/stitch-status";
import { defaultTablePageSize, TablePagination, tablePageSizes } from "@/shared/table-pagination";
import { ExportCsvButton, WorkflowChips, WorkflowFilter, WorkflowHeader, WorkflowSearch } from "@/shared/workflow-ui";

const statuses = [
  ["", "All Assets", ""],
  ["AVAILABLE", "Available", "var(--dash-available)"],
  ["ASSIGNED", "Assigned", "var(--dash-assigned)"],
  ["UNDER_REPAIR", "Under Repair", "var(--dash-warning)"],
  ["RESERVED", "Reserved", "var(--primary)"],
  ["RETIRED", "Retired", "var(--dash-retired)"],
  ["LOST", "Lost", "var(--dash-lost)"],
] as const;
const warranties = [
  { value: "ACTIVE", label: "Active (>90d)" },
  { value: "EXPIRING_SOON", label: "Expiring (≤90d)" },
  { value: "EXPIRED", label: "Expired" },
  { value: "NONE", label: "None" },
];
const sorts = [
  { value: "tag_asc", label: "Tag (A–Z)" },
  { value: "tag_desc", label: "Tag (Z–A)" },
  { value: "model_asc", label: "Model (A–Z)" },
  { value: "warranty_asc", label: "Warranty (Soonest)" },
  { value: "warranty_desc", label: "Warranty (Latest)" },
  { value: "status_asc", label: "Status" },
];
interface Option {
  value: string;
  label: string;
}
type Action = {
  kind: "assign" | "maintenance" | "transfer" | "retire";
  asset: AssetSummary;
};

const tone: Record<
  string,
  "positive" | "info" | "warning" | "danger" | "neutral"
> = {
  AVAILABLE: "positive",
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  RESERVED: "info",
  RETIRED: "neutral",
  LOST: "danger",
  NEW: "positive",
  GOOD: "positive",
  FAIR: "warning",
  DAMAGED: "danger",
  NON_FUNCTIONAL: "danger",
};

function Filter({
  label,
  value,
  options,
  change,
  emptyLabel,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  change: (value: string) => void;
  emptyLabel?: string;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 [&>[data-slot=workflow-filter]]:w-full [&>[data-slot=workflow-filter]]:pointer-coarse:h-11">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <WorkflowFilter
        label={label}
        value={value}
        onChange={change}
        options={emptyLabel ? [{ value: "", label: emptyLabel }, ...options] : options}
      />
    </label>
  );
}

function WarrantyCell({ date }: { date: string | null }) {
  if (!date) return <span className="dash-mono">None</span>;
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  const days = (Date.parse(date) - today) / 86_400_000;
  return (
    <div
      className="grid"
      style={{
        color:
          days < 0
            ? "var(--dash-lost)"
            : days <= 90
              ? "var(--dash-warning)"
              : "var(--muted-foreground)",
      }}
    >
      <time dateTime={date} className="font-mono text-[11px]">
        {date}
      </time>
      <span className="text-[11px]">
        {days < 0 ? "Expired" : days <= 90 ? "Expiring ≤90d" : "Active"}
      </span>
    </div>
  );
}

function InventoryRowActions({
  asset,
  choose,
}: {
  asset: AssetSummary;
  choose: (action: Action) => void;
}) {
  const canAllocate = asset.status === "AVAILABLE" && !asset.assignedTo;
  const canMaintain = !["RETIRED", "LOST"].includes(asset.status);
  const canRetire = asset.status !== "RETIRED" && !asset.assignedTo;
  const hasOperations = canAllocate || canMaintain;
  return (
    <div className="inline-flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon-sm"
            className="size-7 rounded-sm bg-[var(--dash-raised)]"
            disabled={!hasOperations && !canRetire}
            aria-label={`Actions for ${asset.assetTag}`}
          >
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {hasOperations && <DropdownMenuGroup>
            {canAllocate && (
              <DropdownMenuItem
                onSelect={() => choose({ asset, kind: "assign" })}
              >
                <PackageCheck />
                Assign Asset
              </DropdownMenuItem>
            )}
            {canMaintain && (
              <DropdownMenuItem
                onSelect={() => choose({ asset, kind: "maintenance" })}
              >
                <Wrench />
                Create Maintenance Task
              </DropdownMenuItem>
            )}
            {canAllocate && (
              <DropdownMenuItem
                onSelect={() => choose({ asset, kind: "transfer" })}
              >
                <ArrowLeftRight />
                Transfer Pool Asset
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>}
          {canRetire && (
            <>
              {hasOperations && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => choose({ asset, kind: "retire" })}
                >
                  <Archive />
                  Retire Asset
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const note = (
  name: string,
  label: string,
  required = true,
  minLength = 5,
): ActionField => ({
  name,
  label,
  type: "textarea",
  required,
  minLength: required ? minLength : undefined,
  maxLength: 1000,
});

function AssetActionDialog({
  action,
  close,
}: {
  action: Action;
  close: () => void;
}) {
  const { asset, kind } = action;
  const common = {
    trigger: null,
    cancelButton: true,
    control: {
      open: true,
      onOpenChange: (open: boolean) => {
        if (!open) close();
      },
    },
  };
  const description = `${asset.assetTag} · ${asset.model.manufacturer} ${asset.model.modelName}`;
  if (kind === "retire")
    return (
      <RecordAction
        {...common}
        label="Retire Asset"
        successMessage={`${asset.assetTag} retired`}
        description={`Retire ${description} from active inventory.`}
        submitLabel="Confirm Retire"
        endpoint={`/assets/${asset.id}`}
        method="PUT"
        body={{ status: "RETIRED" }}
        fields={[note("retirementNotes", "Retirement Notes", false)]}
      />
    );
  if (kind === "assign")
    return (
      <RecordAction
        {...common}
        label="Assign Asset"
        description={description}
        endpoint="/assignments"
        body={{ assetId: asset.id }}
        fields={[
          lookup("assignedTo", "Employee", "/users", peopleLabel, true, {
            isActive: true,
          }),
          {
            ...note("assignmentReason", "Assignment reason", true, 1),
            maxLength: 500,
          },
          {
            name: "expectedReturnDate",
            label: "Expected return date",
            type: "date",
          },
        ]}
      />
    );
  if (kind === "transfer")
    return (
      <RecordAction
        {...common}
        label="Transfer Pool Asset"
        description={description}
        endpoint="/transfers"
        body={{ assetId: asset.id, immediateComplete: false }}
        fields={[
          lookup("toLocationId", "Destination location", "/locations"),
          lookup("toDepartmentId", "Destination department", "/departments"),
          note("transferReason", "Transfer reason"),
        ]}
      />
    );
  return (
    <RecordAction
      {...common}
      label="Create Maintenance Task"
      description={description}
      endpoint="/maintenance-tasks"
      body={{ assetId: asset.id }}
      fields={[
        {
          name: "maintenanceType",
          label: "Maintenance type",
          type: "select",
          options: choices("CORRECTIVE", "PREVENTIVE"),
          required: true,
        },
        note("description", "Description"),
        { name: "cost", label: "Cost", type: "number" },
      ]}
    />
  );
}

function csvCell(value: string | null | undefined) {
  const text = value ?? "";
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadInventory(rows: AssetSummary[]) {
  const columns = [
    "Asset Tag",
    "Serial Number",
    "Manufacturer",
    "Model",
    "Category",
    "Status",
    "Condition",
    "Department",
    "Location",
    "Custodian",
    "Warranty Expiry",
  ];
  const csv = [
    columns,
    ...rows.map((r) => [
      r.assetTag,
      r.serialNumber,
      r.model.manufacturer,
      r.model.modelName,
      r.model.categoryName,
      r.status,
      r.condition,
      r.department,
      r.location,
      r.assignedTo?.name,
      r.warrantyExpiry,
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "assetflow-inventory.csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function InventoryWorkspace() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [action, setAction] = useState<Action | null>(null);
  const [exporting, setExporting] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPanelId = useId();
  const selectAll = useRef<HTMLInputElement>(null);
  const metrics = useQuery(dashboardMetrics);
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const requestedSize = Number(params.get("size"));
  const pageSize = tablePageSizes.find((size) => size === requestedSize) ?? defaultTablePageSize;
  const filters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    condition: params.get("condition") ?? "",
    categoryId: params.get("categoryId") ?? "",
    departmentId: params.get("departmentId") ?? "",
    locationId: params.get("locationId") ?? "",
    warranty: params.get("warranty") ?? "",
    sort: params.get("sort") || "tag_asc",
  };
  const activeOptions = [filters.categoryId, filters.condition, filters.departmentId, filters.locationId, filters.warranty, filters.sort !== "tag_asc"]
    .filter(Boolean).length;
  const hasFilters = Boolean(filters.search || filters.status || activeOptions);
  function change(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (key !== "page") next.delete("page");
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: key === "search" },
    );
  }
  const result = useQuery({
    queryKey: ["assets", "inventory", filters, page, pageSize],
    queryFn: ({ signal }) =>
      api<AssetSummary[]>("/assets", {
        signal,
        params: { ...filters, page, limit: pageSize },
      }),
  });
  const catalogs = useQuery({
    queryKey: ["assets", "inventory-facets"],
    queryFn: async ({ signal }) => {
      const list = async (key: string) =>
        (
          await api<{ id: number; name: string }[]>(`/${key}`, { signal })
        ).data.map(({ id, name }) => ({ value: String(id), label: name }));
      const [categories, departments, locations] = await Promise.all([
        list("categories"),
        list("departments"),
        list("locations"),
      ]);
      return { categories, departments, locations };
    },
  });
  const rows = result.data?.data ?? [];
  const count = result.data?.meta?.total ?? rows.length;
  const totalPages = Math.max(1, result.data?.meta?.totalPages ?? 1);
  const checked = rows.filter((asset) => selected.has(asset.id)).length;
  const allSelected = rows.length > 0 && checked === rows.length;
  useEffect(() => {
    if (selectAll.current)
      selectAll.current.indeterminate = checked > 0 && !allSelected;
  }, [allSelected, checked]);
  useEffect(() => {
    if (!result.isSuccess || page <= totalPages) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("page", String(totalPages));
        return next;
      },
      { replace: true },
    );
  }, [page, result.isSuccess, setParams, totalPages]);

  function select(ids: number[], value: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (value) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const exportRows: AssetSummary[] = [];
      let total = 1;
      for (let p = 1; p <= total; p++) {
        const batch = await api<AssetSummary[]>("/assets", {
          params: { ...filters, page: p, limit: 100 },
        });
        total = batch.meta?.totalPages ?? 1;
        exportRows.push(...batch.data);
      }
      downloadInventory(exportRows);
      toast.success(`Exported ${exportRows.length} assets.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }
  const data = metrics.data?.data;
  const total = data?.assets.totalCount;
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader title="Asset Inventory"
        description="Search, filter, and inspect tracked physical assets joined across models, categories, departments, and locations.">
        <ExportCsvButton pending={exporting} disabled={result.isPending || result.isError} onClick={() => void exportCsv()} />
        <RegisterAsset inventory />
      </WorkflowHeader>
      <section aria-label="Inventory filters" className="dash-panel @container/inventory-filters">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 @min-[44rem]/inventory-filters:flex-nowrap">
          <WorkflowChips
            label="Filter by asset status"
            value={filters.status}
            change={(value) => change("status", value)}
            items={statuses.map(([value, label, color]) => ({
              value,
              label,
              color,
              count: data ? (value ? data.assets.byStatus[value] ?? 0 : total) : "—",
            }))}
          />
          <div className="flex min-w-0 max-w-sm flex-[1_1_21rem] items-center gap-2 @min-[44rem]/inventory-filters:min-w-70">
            <div className="min-w-0 flex-1 pointer-coarse:[&_input]:h-11 pointer-coarse:[&_svg]:top-3.5">
              <WorkflowSearch
                label="Search inventory by asset tag, serial number, manufacturer, or model"
                placeholder="Search assets"
                value={filters.search}
                change={(value) => change("search", value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              aria-expanded={filtersOpen}
              aria-controls={filterPanelId}
              onClick={() => setFiltersOpen((open) => !open)}
              className="rounded-sm text-xs pointer-coarse:h-11"
            >
              <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
              Filters &amp; sort
              {activeOptions > 0 && (
                <span className="rounded-sm bg-accent px-1.5 font-mono text-[11px] text-accent-foreground">
                  {activeOptions}<span className="sr-only"> active options</span>
                </span>
              )}
            </Button>
          </div>
        </div>
        <div id={filterPanelId} hidden={!filtersOpen} className="rounded-b-md border-t bg-[var(--dash-inset)] px-4 py-3">
          <div className="grid gap-x-4 gap-y-3 @xs/inventory-filters:grid-cols-2 @2xl/inventory-filters:grid-cols-3">
            <Filter label="Category" emptyLabel="All categories" value={filters.categoryId}
              options={catalogs.data?.categories ?? []} change={(value) => change("categoryId", value)} />
            <Filter label="Condition" emptyLabel="Any condition" value={filters.condition}
              options={choices(...assetConditions)} change={(value) => change("condition", value)} />
            <Filter label="Department" emptyLabel="All departments" value={filters.departmentId}
              options={catalogs.data?.departments ?? []} change={(value) => change("departmentId", value)} />
            <Filter label="Location" emptyLabel="All locations" value={filters.locationId}
              options={catalogs.data?.locations ?? []} change={(value) => change("locationId", value)} />
            <Filter label="Warranty" emptyLabel="All warranties" value={filters.warranty}
              options={warranties} change={(value) => change("warranty", value)} />
            <Filter label="Sort by" value={filters.sort} options={sorts}
              change={(value) => change("sort", value)} />
          </div>
          <div className="mt-2 flex justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={!hasFilters}
              onClick={() => {
                setParams(pageSize === defaultTablePageSize ? {} : { size: String(pageSize) });
                setSelected(new Set());
              }}
              className="text-xs pointer-coarse:h-11"
            >
              Clear all filters
            </Button>
          </div>
        </div>
      </section>
      {catalogs.isError && (
        <ErrorState
          message={errorMessage(catalogs.error)}
          retry={() => void catalogs.refetch()}
        />
      )}
      <section
        className="dash-panel overflow-hidden"
        aria-label="Inventory Asset Grid"
      >
        <TablePanelHeader title="Tracked Assets">
            {selected.size > 0 && (
              <DashStatus label={`${selected.size} selected`} tone="info" />
            )}
            <span className="dash-mono" aria-live="polite">
              {result.isPending
                ? "Loading assets…"
                : `Showing ${rows.length} of ${count}${total !== undefined && count !== total ? ` filtered (${total} total)` : " assets"}`}
            </span>
        </TablePanelHeader>
        {result.isError ? (
          <div className="p-4">
            <ErrorState
              message={errorMessage(result.error)}
              retry={() => void result.refetch()}
            />
          </div>
        ) : (
          <Table className="min-w-[790px]" aria-busy={result.isPending}
            scrollLabel="Inventory rows" scrollKey={`${page}:${pageSize}`}
            empty={result.isSuccess && !rows.length ? <>
              <SearchX className="size-7 text-muted-foreground" aria-hidden="true" />
              <p className="dash-title">No matching assets found</p>
              <p className="text-xs text-muted-foreground">Try clearing the search or resetting the active filters.</p>
            </> : undefined}>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="w-8 pr-1.5">
                  <input
                    ref={selectAll}
                    className="size-3.5 accent-primary"
                    type="checkbox"
                    aria-label="Select all visible assets"
                    checked={allSelected}
                    disabled={!rows.length}
                    onChange={(e) =>
                      select(
                        rows.map((row) => row.id),
                        e.target.checked,
                      )
                    }
                  />
                </TableHead>
                {[
                  "Asset Tag",
                  "Category",
                  "Status",
                  "Condition",
                  "Department",
                  "Warranty Status",
                  "Actions",
                ].map((label) => (
                  <TableHead
                    key={label}
                    scope="col"
                    className={label === "Actions" ? "text-right" : undefined}
                  >
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.isPending
                ? Array.from({ length: Math.min(pageSize, 8) }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8} className="px-4 py-3">
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : rows.map((asset) => (
                    <TableRow
                      key={asset.id}
                      data-state={
                        selected.has(asset.id) ? "selected" : undefined
                      }
                      className="hover:bg-[var(--dash-raised)]"
                    >
                      <TableCell className="pr-1.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${asset.assetTag}`}
                          className="size-3.5 accent-primary"
                          checked={selected.has(asset.id)}
                          onChange={(e) => select([asset.id], e.target.checked)}
                        />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <DetailLink
                          to={String(asset.id)}
                          data-row-action=""
                          className="font-mono text-[13px] text-primary hover:underline"
                        >
                          {asset.assetTag}
                        </DetailLink>
                        <p className="dash-mono">{asset.serialNumber}</p>
                      </TableCell>
                      <TableCell className="py-2.5 text-xs text-muted-foreground">
                        {asset.model.categoryName}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <DashStatus
                          label={formatStatus(asset.status)}
                          tone={tone[asset.status] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <DashStatus
                          label={formatStatus(asset.condition)}
                          tone={tone[asset.condition] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell className="py-2.5 text-xs">
                        {asset.department ?? "—"}
                        {asset.assignedTo && (
                          <p className="mt-0.5 text-primary">
                            Custodian: <UserProfileLink userId={asset.assignedTo.id} label={asset.assignedTo.name} />
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <WarrantyCell date={asset.warrantyExpiry} />
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        <InventoryRowActions asset={asset} choose={setAction} />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        )}
        <TablePagination label="Inventory" page={page} pages={totalPages}
          onPage={(next) => change("page", String(next))}
          pageSize={pageSize} onPageSize={(size) => change("size", size === defaultTablePageSize ? "" : String(size))}
          summary={`${count} assets`} disabled={!result.isSuccess} />
      </section>
      {action && (
        <AssetActionDialog action={action} close={() => setAction(null)} />
      )}
    </div>
  );
}
