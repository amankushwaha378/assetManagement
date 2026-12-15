import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export const tablePageSizes = [5, 10, 25, 50] as const;
export const defaultTablePageSize = 10;

export function useTablePageSize(setPage: (page: number) => void, initialSize = defaultTablePageSize) {
  const [pageSize, setPageSize] = useState(initialSize);
  const changePageSize = (size: number) => {
    setPageSize(size);
    setPage(1);
  };
  return { pageSize, changePageSize };
}

export function TablePagination({ label, page, pages, onPage, pageSize, onPageSize, summary, disabled }: {
  label: string;
  page: number;
  pages: number;
  onPage: (page: number) => void;
  pageSize: number;
  onPageSize: (size: number) => void;
  summary: string;
  disabled?: boolean;
}) {
  const last = Math.max(1, pages);
  const current = Math.min(page, last);
  const visible = last <= 5
    ? Array.from({ length: last }, (_, index) => index + 1)
    : [...new Set([1, current - 1, current, current + 1, last])]
        .filter((number) => number >= 1 && number <= last)
        .sort((a, b) => a - b);

  return <footer data-slot="table-pagination" className="dash-panel-footer bg-[var(--dash-inset)] px-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="dash-mono" aria-live="polite">Page {current} of {last} · {summary}</span>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Rows per page
        <span className="relative">
          <select aria-label={`Rows per page for ${label}`} value={pageSize} disabled={disabled}
            className="h-7 appearance-none rounded-md border bg-card py-0 pr-6 pl-2 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 pointer-coarse:h-9"
            onChange={(event) => onPageSize(Number(event.target.value))}>
            {tablePageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute inset-y-0 right-1.5 my-auto size-3" aria-hidden="true" />
        </span>
      </label>
    </div>
    <nav aria-label={`${label} pages`} className="flex flex-wrap items-center gap-1.5">
      <Button type="button" variant="outline" size="sm" aria-label="Previous page"
        disabled={disabled || current <= 1} onClick={() => onPage(current - 1)}>Previous</Button>
      {visible.map((number, index) => (
        <span key={number} className="inline-flex items-center gap-1.5">
          {index > 0 && number - visible[index - 1] > 1 && <span aria-hidden="true" className="dash-mono">…</span>}
          <Button type="button" variant={number === current ? "default" : "outline"} size="sm"
            className="min-w-7 px-1.5 font-mono text-xs" aria-label={`Page ${number}`}
            aria-current={number === current ? "page" : undefined} disabled={disabled}
            onClick={() => { if (number !== current) onPage(number); }}>
            {number}
          </Button>
        </span>
      ))}
      <Button type="button" variant="outline" size="sm" aria-label="Next page"
        disabled={disabled || current >= last} onClick={() => onPage(current + 1)}>Next</Button>
    </nav>
  </footer>;
}
