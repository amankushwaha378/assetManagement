import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { useQuery } from "@tanstack/react-query";
import { useState, type ComponentType, type ReactNode, type Ref } from "react";
import {
  ChevronDown,
  Download,
  ListChecks,
  LoaderCircle,
  Rows3,
  Search,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { errorMessage } from "@/lib/api";
import { loadRecords } from "@/lib/load-records";
import { ErrorState } from "@/components/common/feedback";
import {
  ExportSelectionCell,
  ExportSelectionHeader,
  type ExportSelection,
} from "@/components/data-table/export-selection";
import { DashStatus } from "@/shared/stitch-status";
import {
  TablePagination,
  useTablePageSize,
} from "@/components/data-table/table-pagination";
import {
  SortHeaderButton,
  type HeaderSort,
} from "@/components/data-table/record-sort";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { useDebouncedSearch } from "@/components/data-table/use-debounced-search";

export interface Named {
  id: number;
  name: string;
}
export interface AssetRef {
  id: number;
  assetTag: string;
  serialNumber: string;
  status: string;
  condition: string;
  model: { manufacturer: string; modelName: string };
}

export const modelOf = ({ model }: AssetRef) =>
  `${model.manufacturer} ${model.modelName}`;
export const matches = (
  search: string,
  ...values: (string | null | undefined)[]
) =>
  values.some((value) =>
    value?.toLowerCase().includes(search.trim().toLowerCase()),
  );

export function useRecords<T>(
  endpoint: string,
  enabled = true,
  params?: Record<string, string | boolean>,
) {
  return useQuery({
    queryKey: [endpoint.slice(1), "workspace", params],
    queryFn: ({ signal }) => loadRecords<T>(endpoint, signal, params),
    enabled,
  });
}

export function WorkflowStatus({ status }: { status: string }) {
  const tones = {
    PENDING: "warning",
    IN_PROGRESS: "info",
    COMPLETED: "positive",
    CANCELLED: "neutral",
    UNDER_REVIEW: "info",
    RESOLVED: "positive",
    REJECTED: "danger",
    DAMAGE: "warning",
    LOSS: "danger",
  } as const;
  return (
    <DashStatus
      label={formatStatus(status)}
      tone={tones[status as keyof typeof tones] ?? "neutral"}
    />
  );
}

export function WorkflowHeader({
  title,
  description,
  children,
  compact = false,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {description && <p className="sr-only">{description}</p>}
      {children && (
        <div
          data-compact-workflow-actions={compact || undefined}
          className="flex min-w-0 flex-wrap items-center justify-end gap-2"
        >
          {children}
        </div>
      )}
    </>
  );
}

export function ExportCsvButton({
  disabled,
  selectedCount,
  totalCount,
  onExport,
  ref,
  title,
  variant = "outline",
}: {
  disabled?: boolean;
  selectedCount: number;
  totalCount: number;
  onExport: (scope: "selected" | "all") => void | Promise<void>;
  ref?: Ref<HTMLButtonElement>;
  title?: string;
  variant?: "outline" | "default";
}) {
  const [pending, setPending] = useState(false);
  const Icon = pending ? LoaderCircle : Download;
  async function exportRows(scope: "selected" | "all") {
    setPending(true);
    try {
      await onExport(scope);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          ref={ref}
          variant={variant}
          disabled={disabled || pending || totalCount === 0}
          title={title}
        >
          <Icon
            data-icon="inline-start"
            className={pending ? "animate-spin" : undefined}
            aria-hidden="true"
          />
          {pending
            ? "Exporting…"
            : selectedCount
              ? `Export CSV (${selectedCount})`
              : "Export CSV"}
          {!pending && (
            <ChevronDown
              data-icon="inline-end"
              className="opacity-60"
              aria-hidden="true"
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-60 max-w-(--radix-dropdown-menu-content-available-width)"
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
            disabled={!selectedCount}
            onSelect={() => void exportRows("selected")}
          >
            <ListChecks className="text-muted-foreground" aria-hidden="true" />
            <span>Selected rows</span>
            <Badge variant="neutral" className="ms-auto min-w-7 tabular-nums">
              {selectedCount.toLocaleString()}
            </Badge>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
            onSelect={() => void exportRows("all")}
          >
            <Rows3 className="text-muted-foreground" aria-hidden="true" />
            <span>All matching rows</span>
            <Badge variant="neutral" className="ms-auto min-w-7 tabular-nums">
              {totalCount.toLocaleString()}
            </Badge>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface WorkflowMetric {
  label: string;
  value: number | string;
  description?: ReactNode;
  color?: string;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  to?: string;
  footer?: ReactNode;
}

const metricColumns: Record<number, string> = {
  3: "@min-[35rem]:grid-cols-3",
  4: "@min-[52rem]:grid-cols-4",
  5: "@min-[42rem]:grid-cols-3 @min-[56rem]:grid-cols-5",
  6: "@min-[22rem]:grid-cols-2 @min-[39rem]:grid-cols-3",
};

export function WorkflowMetrics({
  cards,
  label = "Workflow totals",
  maxColumns = cards.length,
}: {
  label?: string;
  cards: WorkflowMetric[];
  maxColumns?: number;
}) {
  return (
    <section aria-label={label} className="@container min-w-0">
      <div
        className={cn(
          "grid auto-rows-fr gap-px overflow-hidden rounded-md border bg-border @min-[26rem]:grid-cols-2",
          metricColumns[Math.min(cards.length, maxColumns)],
        )}
      >
        {cards.map(
          ({ label, value, description, color, icon: Icon, to, footer }) => {
            const cardStyle = cn(
              "flex min-h-26 min-w-0 flex-col bg-card px-4",
              footer ? "gap-1.5 py-2.5" : "gap-2.5 py-3.5",
            );
            const content = (
              <>
                <span className="dash-label flex items-center justify-between gap-2">
                  {label}
                  {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
                </span>
                <span className="my-auto grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-baseline gap-x-3">
                  <span
                    data-slot="metric-value"
                    className={cn(
                      "font-heading text-2xl leading-[30px] font-semibold wrap-anywhere tabular-nums",
                      !description && "col-span-2",
                    )}
                    style={{ color }}
                  >
                    {value}
                  </span>
                  {description && (
                    <span
                      data-slot="metric-description"
                      className="dash-mono min-w-0 text-right wrap-anywhere"
                    >
                      {description}
                    </span>
                  )}
                </span>
                {footer && <span className="mt-auto">{footer}</span>}
              </>
            );
            return to ? (
              <Link
                key={label}
                to={to}
                data-slot="metric-card"
                className={cn(
                  cardStyle,
                  "hover:bg-[var(--dash-raised)] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring",
                )}
              >
                {content}
              </Link>
            ) : (
              <div key={label} data-slot="metric-card" className={cardStyle}>
                {content}
              </div>
            );
          },
        )}
      </div>
    </section>
  );
}

export function WorkflowFilter({
  label,
  value,
  onChange,
  options,
  resetValue = "",
  fieldLabel = label,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  resetValue?: string | null;
  fieldLabel?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={selected ? `filter:${value}` : ""}
      onValueChange={(next) => onChange(next.slice("filter:".length))}
    >
      <SelectTrigger
        aria-label={label}
        title={selected ? `${fieldLabel}: ${selected.label}` : fieldLabel}
        wrapperSlot="workflow-filter"
        wrapperClassName="w-fit min-h-8 text-sm"
        className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
        reset={
          resetValue !== null && value !== resetValue
            ? {
                label: `Reset ${label.toLowerCase()}`,
                onReset: () => onChange(resetValue),
              }
            : undefined
        }
      >
        <SelectValue placeholder={fieldLabel}>
          {selected && (
            <>
              <span className="shrink-0 text-foreground/75">{fieldLabel}:</span>
              <span className="min-w-0 truncate">{selected.label}</span>
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="max-w-(--radix-select-content-available-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={`filter:${option.value}`}
              className="wrap-anywhere"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function WorkflowSearch({
  value,
  change,
  label,
  placeholder = label,
  maxLength,
  resetKey,
}: {
  value: string;
  change: (value: string) => void;
  label: string;
  placeholder?: string;
  maxLength?: number;
  resetKey?: number;
}) {
  const searchInput = useDebouncedSearch(value, change, resetKey);

  return (
    <label
      data-slot="filter-search"
      className="relative block w-full max-w-full shrink-0 sm:w-80"
    >
      <span className="sr-only">{label}</span>
      <Search
        className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
        value={searchInput.value}
        onChange={(event) => searchInput.change(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
      />
    </label>
  );
}

export function WorkflowFilterBar({
  label,
  chips,
  actions,
  search,
  children,
  responsive = false,
}: {
  label: string;
  chips?: ReactNode;
  actions?: ReactNode;
  search?: ReactNode;
  children?: ReactNode;
  responsive?: boolean;
}) {
  return (
    <section
      aria-label={label}
      data-responsive-filters={responsive || undefined}
      className="dash-panel @container/filter-bar"
    >
      {(chips || actions) && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
          {chips}
          {actions && (
            <div
              role="group"
              aria-label="Table actions"
              className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
            >
              {actions}
            </div>
          )}
        </div>
      )}
      {(search || children) && (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4",
            (chips || actions) && "rounded-b-[inherit] border-t bg-muted/30",
          )}
        >
          {search && (
            <div className="min-w-0 flex-[1_1_16rem] sm:max-w-96 [&_[data-slot=filter-search]]:w-full">
              {search}
            </div>
          )}
          {children && (
            <div
              className={cn(
                "dash-filter-controls flex-[1_1_24rem]",
                search && "@min-[40rem]/filter-bar:justify-end",
              )}
            >
              {children}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function ResetFiltersButton({
  onReset,
  disabled,
}: {
  onReset: () => void;
  disabled: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onReset}
      disabled={disabled}
      className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
    >
      Reset filters
    </Button>
  );
}

export function WorkflowTabsList({
  label,
  items,
  compact = false,
}: {
  label: string;
  compact?: boolean;
  items: ReadonlyArray<{
    value: string;
    label: string;
    count?: number;
    icon?: ComponentType<{ className?: string }>;
  }>;
}) {
  return (
    <ScrollableTabs>
      <Tabs.List
        aria-label={label}
        data-compact-workflow-tabs={compact || undefined}
        className="workflow-tab-bar"
      >
        {items.map(({ value, label, count, icon: Icon }) => (
          <Tabs.Trigger key={value} value={value} className="workflow-tab">
            {Icon && <Icon className="size-4" aria-hidden />}
            {label}
            {count !== undefined && (
              <Badge
                variant="neutral"
                className={cn(
                  "tabular-nums",
                  compact && "hidden lg:inline-flex",
                )}
              >
                {count}
              </Badge>
            )}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </ScrollableTabs>
  );
}

export function WorkflowChips<T extends string>({
  label,
  value,
  change,
  items,
  segmented = false,
}: {
  label: string;
  value: T;
  change: (value: T) => void;
  items: { value: T; label: string; count?: number | string; color?: string }[];
  segmented?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-wrap gap-2",
        segmented && "gap-0.5 rounded-md border bg-muted/60 p-0.5",
      )}
    >
      {items.map((item) => (
        <Button
          key={item.value}
          type="button"
          variant={segmented ? "ghost" : "filter"}
          className={
            segmented
              ? "text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              : undefined
          }
          aria-pressed={value === item.value}
          onClick={() => change(item.value)}
        >
          {item.color && (
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
          )}
          {item.label}
          {item.count !== undefined && (
            <span className="font-mono text-[11px] font-normal tabular-nums">
              {item.count.toLocaleString()}
            </span>
          )}
        </Button>
      ))}
    </div>
  );
}

export function WorkflowTable<T extends { id: number }>({
  title,
  unit,
  rows,
  headers,
  sortHeaders,
  render,
  page,
  setPage,
  loading,
  error,
  retry,
  empty,
  emptyAction,
  embedded = false,
  compact = false,
  className,
  selection,
  columnPriorities,
  responsive = Boolean(columnPriorities),
}: {
  title: string;
  unit: string;
  rows: T[];
  headers: string[];
  sortHeaders?: Partial<Record<string, HeaderSort>>;
  render: (row: T) => ReactNode;
  page: number;
  setPage: (value: number) => void;
  loading: boolean;
  error?: unknown;
  retry: () => void;
  empty: string;
  emptyAction?: ReactNode;
  embedded?: boolean;
  compact?: boolean;
  className?: string;
  selection?: ExportSelection<T>;
  columnPriorities?: Partial<Record<string, "medium" | "wide">>;
  responsive?: boolean;
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  return (
    <section
      className={cn("overflow-hidden", !embedded && "dash-panel", className)}
      aria-label={`${title} table`}
    >
      {error ? (
        <div className="p-4">
          <ErrorState message={errorMessage(error)} retry={retry} />
        </div>
      ) : (
        <Table
          data-trailing-actions={headers.at(-1) === "Actions" || undefined}
          responsive={responsive}
          scrollLabel={`${title} rows`}
          scrollKey={`${current}:${pageSize}`}
          empty={
            !loading && !rows.length ? (
              <>
                <p className="dash-title">{empty}</p>
                {emptyAction}
              </>
            ) : undefined
          }
          className={
            compact ? "[&_td]:py-3" : responsive ? undefined : "min-w-[760px]"
          }
          aria-busy={loading}
        >
          <TableHeader>
            <TableRow>
              {selection && (
                <ExportSelectionHeader
                  rows={visible}
                  selection={selection}
                  disabled={loading}
                />
              )}
              {headers.map((label) => (
                <TableHead
                  key={label}
                  scope="col"
                  aria-sort={sortHeaders?.[label]?.direction}
                  data-column-priority={columnPriorities?.[label]}
                  className={label === "Actions" ? "text-right" : undefined}
                >
                  {sortHeaders?.[label] ? (
                    <SortHeaderButton sort={sortHeaders[label]}>
                      {label}
                    </SortHeaderButton>
                  ) : (
                    label
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={headers.length + Number(Boolean(selection))}
                  className="p-4"
                >
                  <Skeleton className="h-16" />
                </TableCell>
              </TableRow>
            ) : (
              visible.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={
                    selection?.isSelected(row) ? "selected" : undefined
                  }
                  className="hover:bg-[var(--dash-raised)]"
                >
                  {selection && (
                    <ExportSelectionCell row={row} selection={selection} />
                  )}
                  {render(row)}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
      {!error && (
        <TablePagination
          label={title}
          page={current}
          pages={pages}
          onPage={setPage}
          compact={responsive}
          pageSize={pageSize}
          onPageSize={changePageSize}
          summary={`${rows.length} ${unit}`}
          disabled={loading}
        />
      )}
    </section>
  );
}
