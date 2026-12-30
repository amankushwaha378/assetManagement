import { ChevronDown, Download, ListChecks, Rows3, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DirectoryFilters, DirectoryUser } from "@/features/admin/users/lib/users.types";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { nameOf, roleLabel, stamp } from "@/lib/record-format";
import { loadDirectoryUsers } from "@/services/users.service";
import { CreateUserDialog } from "./form-dialog";

export function UsersToolbar({
  params, counts, departments, roles, searchInput, onStatusChange,
  onDepartmentChange, onRoleChange, hasFilters, onReset, admin,
  selectedRows, total, exportDisabled,
}: {
  params: DirectoryFilters;
  counts?: { all?: number; active?: number };
  departments: { id: number; name: string }[];
  roles: { id: number; name: string }[];
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  onStatusChange: (status: DirectoryFilters["isActive"]) => void;
  onDepartmentChange: (id: string) => void;
  onRoleChange: (id: string) => void;
  hasFilters: boolean;
  onReset: () => void;
  admin: boolean;
  selectedRows: DirectoryUser[];
  total: number;
  exportDisabled: boolean;
}) {
  const [exporting, setExporting] = useState(false);
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  const inactive = counts?.all !== undefined && counts.active !== undefined ? counts.all - counts.active : undefined;
  const statuses = [
    { value: "", label: "All", count: counts?.all },
    { value: "true", label: "Active", count: counts?.active },
    { value: "false", label: "Inactive", count: inactive },
  ] as const;
  const filters = [
    { label: "Department", value: params.departmentId, change: onDepartmentChange, options: departments },
    {
      label: "Role",
      value: params.roleId,
      change: onRoleChange,
      options: roles.map(({ id, name }) => ({ id, name: roleLabel(name) })),
    },
  ];

  async function exportUsers(scope: "selected" | "all") {
    setExporting(true);
    try {
      const rows = scope === "all" ? await loadDirectoryUsers(params) : selectedRows;
      if (!rows.length) {
        toast.info("No matching users to export");
        return;
      }
      downloadCsv("assetflow-users.csv", [
        ["Employee", "Email", "Department", "Assigned Roles", "Status", "Created"],
        ...rows.map((row) => [
          nameOf(row), row.email, row.departmentName ?? "", row.roles.map(roleLabel).join(", "),
          row.isActive ? "Active" : "Inactive", stamp(row.createdAt),
        ]),
      ]);
      toast.success("CSV exported");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-label="Directory filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div role="group" aria-label="Account status" className="flex min-w-0 flex-wrap gap-0.5 rounded-md border bg-muted/60 p-0.5">
          {statuses.map(({ value, label, count }) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              aria-pressed={params.isActive === value}
              className="text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              onClick={() => onStatusChange(value)}
            >
              {label}
              {count !== undefined && <span className="font-mono text-[11px] font-normal tabular-nums">{count.toLocaleString()}</span>}
            </Button>
          ))}
        </div>
        {admin && (
          <div role="group" aria-label="Directory actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" disabled={exportDisabled || exporting}>
                  <Download data-icon="inline-start" aria-hidden="true" />
                  {exporting ? "Exporting…" : selectedRows.length ? `Export CSV (${selectedRows.length})` : "Export CSV"}
                  <ChevronDown data-icon="inline-end" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem disabled={!selectedRows.length} onSelect={() => void exportUsers("selected")}>
                  <ListChecks aria-hidden="true" />
                  Selected rows
                  <Badge variant="neutral" className="ms-auto tabular-nums">{selectedRows.length.toLocaleString()}</Badge>
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!total} onSelect={() => void exportUsers("all")}>
                  <Rows3 aria-hidden="true" />
                  All matching rows
                  <Badge variant="neutral" className="ms-auto tabular-nums">{total.toLocaleString()}</Badge>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <CreateUserDialog />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search name or email.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search name or email."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          {filters.map(({ label, value, change, options }) => (
            <Select key={label} value={value || "all"} onValueChange={(next) => change(next === "all" ? "" : next)}>
              <SelectTrigger
                aria-label={`Filter by ${label.toLowerCase()}`}
                wrapperSlot="workflow-filter"
                wrapperClassName="w-fit min-h-8 text-sm"
                className="min-h-[inherit] text-start *:data-[slot=select-value]:flex!"
                reset={value ? { label: `Reset ${label.toLowerCase()} filter`, onReset: () => change("") } : undefined}
              >
                <SelectValue>
                  <span className="shrink-0 text-foreground/75">{label}:</span>
                  <span className="truncate">{options.find(({ id }) => String(id) === value)?.name ?? "All"}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value="all">All</SelectItem>
                {options.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          ))}
          <Button type="button" variant="ghost" disabled={!hasFilters} onClick={onReset}>
            Reset filters
          </Button>
        </div>
      </div>
    </section>
  );
}
