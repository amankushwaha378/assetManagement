import { useState } from "react";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const tablePageSizes = [5, 10, 25, 50] as const;
export const defaultTablePageSize = 10;

export function useTablePageSize(
  setPage: (page: number) => void,
  initialSize = defaultTablePageSize,
) {
  const [pageSize, setPageSize] = useState(initialSize);
  const changePageSize = (size: number) => {
    setPageSize(size);
    setPage(1);
  };
  return { pageSize, changePageSize };
}

export function TablePagination({
  label,
  page,
  pages,
  onPage,
  pageSize,
  onPageSize,
  summary,
  disabled,
  compact = false,
}: {
  label: string;
  page: number;
  pages: number;
  onPage: (page: number) => void;
  pageSize: number;
  onPageSize: (size: number) => void;
  summary: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const last = Math.max(1, pages);
  const current = Math.min(page, last);
  const visible =
    last <= 5
      ? Array.from({ length: last }, (_, index) => index + 1)
      : [...new Set([1, current - 1, current, current + 1, last])]
          .filter((number) => number >= 1 && number <= last)
          .sort((a, b) => a - b);

  const compactControls = [
    { name: "First page", icon: ChevronFirst, target: 1 },
    {
      name: "Previous page",
      icon: ChevronLeft,
      target: Math.max(1, current - 1),
    },
    {
      name: "Next page",
      icon: ChevronRight,
      target: Math.min(last, current + 1),
    },
    { name: "Last page", icon: ChevronLast, target: last },
  ];

  return (
    <footer
      data-slot="table-pagination"
      data-compact-pagination={compact || undefined}
      className="dash-panel-footer bg-[var(--dash-inset)] px-4"
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-2",
          compact && "max-lg:gap-x-2 max-lg:gap-y-1",
        )}
      >
        <span
          className={cn("dash-mono", compact && "max-lg:sr-only")}
          aria-live="polite"
        >
          Page {current} of {last}
          <span className={compact ? "hidden lg:inline" : undefined}>
            {" "}
            · {summary}
          </span>
        </span>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {compact && (
            <span aria-hidden="true" className="lg:hidden">
              Rows
            </span>
          )}
          <span className={compact ? "max-lg:sr-only" : undefined}>
            Rows per page
          </span>
          <Select
            value={String(pageSize)}
            disabled={disabled}
            onValueChange={(value) => onPageSize(Number(value))}
          >
            <SelectTrigger
              size="sm"
              aria-label={`Rows per page for ${label}`}
              className={cn(
                "w-14 gap-1 bg-card px-2 py-0 text-xs tabular-nums text-foreground [&_svg]:size-3",
                compact
                  ? "pointer-coarse:lg:min-h-9"
                  : "pointer-coarse:min-h-9",
              )}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              sideOffset={2}
              className="w-(--radix-select-trigger-width) min-w-0 [&_[data-position=popper]]:h-auto"
            >
              {tablePageSizes.map((size) => (
                <SelectItem
                  key={size}
                  value={String(size)}
                  className="pl-1.5 pr-5 text-xs tabular-nums [&>span:first-child]:right-0.5"
                >
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {compact && (
        <nav
          aria-label={`${label} pages`}
          aria-busy={disabled}
          className="ms-auto flex shrink-0 items-center gap-1 lg:hidden"
        >
          {compactControls.map(({ name, icon: Icon, target }) => (
            <Button
              key={name}
              type="button"
              variant="outline"
              size="icon"
              aria-label={name}
              title={name}
              aria-disabled={Boolean(disabled) || target === current}
              className="aria-disabled:opacity-50"
              onClick={() => {
                if (!disabled && target !== current) onPage(target);
              }}
            >
              <Icon aria-hidden="true" />
            </Button>
          ))}
        </nav>
      )}
      <nav
        aria-label={`${label} pages`}
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          compact && "hidden lg:flex",
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Previous page"
          disabled={disabled || current <= 1}
          onClick={() => onPage(current - 1)}
        >
          Previous
        </Button>
        {visible.map((number, index) => (
          <span key={number} className="inline-flex items-center gap-1.5">
            {index > 0 && number - visible[index - 1] > 1 && (
              <span aria-hidden="true" className="dash-mono">
                …
              </span>
            )}
            <Button
              type="button"
              variant={number === current ? "default" : "outline"}
              size="sm"
              className="min-w-7 px-1.5 font-mono text-xs"
              aria-label={`Page ${number}`}
              aria-current={number === current ? "page" : undefined}
              disabled={disabled}
              onClick={() => {
                if (number !== current) onPage(number);
              }}
            >
              {number}
            </Button>
          </span>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Next page"
          disabled={disabled || current >= last}
          onClick={() => onPage(current + 1)}
        >
          Next
        </Button>
      </nav>
    </footer>
  );
}
