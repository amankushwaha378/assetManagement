import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import type { ReceiptPolicy } from "../lib/types";
import { PolicyFormDialog } from "./form-dialog";

export function PolicyToolbar({ searchInput, filtering, onReset, current, latestVersion, onPublished }: {
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtering: boolean;
  onReset: () => void;
  current?: ReceiptPolicy;
  latestVersion?: number;
  onPublished: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  return (
    <section aria-label="Filter policy versions" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80">
          <span className="sr-only">Search policy versions by version, published date, or status</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search policy versions"
          />
        </label>
        {filtering && (
          <Button type="button" variant="ghost" onClick={onReset} className="shrink-0 whitespace-nowrap pointer-coarse:min-h-11">
            Reset filters
          </Button>
        )}
        <div role="group" aria-label="Policy actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <PolicyFormDialog current={current} latestVersion={latestVersion} onPublished={onPublished} />
        </div>
      </div>
    </section>
  );
}
