import { CheckCheck, LoaderCircle } from "lucide-react";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { typeOptions } from "../lib/notification-display";
import type { ReadFilter, TypeFilter } from "../lib/notifications.types";

const readOptions = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
] as const;

export function NotificationsToolbar({
  readFilter,
  onReadFilterChange,
  typeFilter,
  onTypeFilterChange,
  unreadCount,
  markingAll,
  onMarkAllRead,
  hasFilters,
  onReset,
}: {
  readFilter: ReadFilter;
  onReadFilterChange: (value: ReadFilter) => void;
  typeFilter: TypeFilter;
  onTypeFilterChange: (value: TypeFilter) => void;
  unreadCount: number;
  markingAll: boolean;
  onMarkAllRead: () => Promise<void>;
  hasFilters: boolean;
  onReset: () => void;
}) {
  const category = typeOptions.find(({ value }) => value === typeFilter);

  return (
    <section aria-label="Notification filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div role="group" aria-label="Read status" className="flex min-w-0 flex-wrap gap-0.5 rounded-md border bg-muted/60 p-0.5">
          {readOptions.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              className="text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              aria-pressed={readFilter === value}
              onClick={() => onReadFilterChange(value)}
            >
              {value === "unread" && unreadCount > 0 && (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--dash-brand)]" />
              )}
              {label}
              {value === "unread" && (
                <span className="font-mono text-[11px] font-normal tabular-nums">
                  {unreadCount.toLocaleString()}
                </span>
              )}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <ConfirmAction
            title="Mark all read"
            description="Mark all unread notifications in your inbox as read?"
            confirmLabel="Mark all read"
            onConfirm={onMarkAllRead}
            trigger={
              <Button
                type="button"
                variant="outline"
                className="max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
                disabled={unreadCount === 0 || markingAll}
              >
                {markingAll ? (
                  <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck data-icon="inline-start" aria-hidden="true" />
                )}
                Mark all read
              </Button>
            }
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <div className="dash-filter-controls flex-[1_1_24rem]">
          <Select
            value={typeFilter}
            onValueChange={(next) => {
              const option = typeOptions.find(({ value }) => value === next);
              if (option) onTypeFilterChange(option.value);
            }}
          >
            <SelectTrigger
              aria-label="Category"
              title={`Category: ${category?.label ?? "All"}`}
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
              reset={typeFilter !== "ALL" ? { label: "Reset category", onReset: () => onTypeFilterChange("ALL") } : undefined}
            >
              <SelectValue>
                <span className="shrink-0 text-foreground/75">Category:</span>
                <span className="min-w-0 truncate">{category?.label ?? "All"}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start" className="max-w-(--radix-select-content-available-width)">
              {typeOptions.map(({ value, label }) => (
                <SelectItem key={value} value={value} className="wrap-anywhere">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            disabled={!hasFilters}
            className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
          >
            Reset filters
          </Button>
        </div>
      </div>
    </section>
  );
}
