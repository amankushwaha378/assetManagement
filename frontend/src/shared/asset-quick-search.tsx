import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedSearch } from "@/components/data-table/use-debounced-search";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AssetSummary } from "@/services/assets";
import { ErrorState } from "@/components/common/feedback";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";

export function AssetQuickSearch({
  inspect,
  className,
}: {
  inspect: (id: number, tag: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchInput = useDebouncedSearch(search, setSearch);
  const term = search.trim();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        trigger.current?.click();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const result = useQuery({
    queryKey: ["assets", "dashboard-search", term],
    queryFn: ({ signal }) =>
      api<AssetSummary[]>("/assets", {
        signal,
        params: { search: term, limit: 6 },
      }),
    enabled: open && term.length > 0,
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          ref={trigger}
          variant="outline"
          size="lg"
          aria-label="Search assets"
          className={cn(
            "justify-start text-muted-foreground pointer-coarse:h-11",
            className,
          )}
        >
          <Search data-icon="inline-start" />
          <span>Search assets</span>
          <kbd className="dash-mono ms-auto rounded-sm border px-1.5 py-0.5 pointer-coarse:hidden">
            Ctrl K
          </kbd>
        </Button>
      </DialogTrigger>
      <DialogContent
        className="responsive-workflow-dialog"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Search assets</DialogTitle>
          <DialogDescription>
            Find a record by asset tag, serial number, or current assignee.
          </DialogDescription>
        </DialogHeader>
        <Input
          ref={input}
          autoComplete="off"
          type="search"
          aria-label="Tag, serial number, or assignee"
          value={searchInput.value}
          onChange={(event) => searchInput.change(event.target.value)}
        />
        {term &&
          (result.isError ? (
            <ErrorState
              message={errorMessage(result.error)}
              retry={() => void result.refetch()}
            />
          ) : result.isPending ? (
            <Skeleton className="h-16" aria-label="Searching assets" />
          ) : result.data?.data.length ? (
            <ul className="grid divide-y">
              {result.data.data.map((asset) => (
                <li
                  key={asset.id}
                  className="flex flex-wrap items-center justify-between gap-x-2 px-2 py-1"
                >
                  <div className="min-w-0 flex-1 py-1 text-sm wrap-anywhere">
                    <AssetIdentity
                      label={asset.model.modelName}
                      tag={asset.assetTag}
                    />
                    <p className="text-xs text-muted-foreground">
                      {asset.assignedTo?.name ?? asset.serialNumber}
                    </p>
                  </div>
                  <RowDetailButton
                    className="px-2 py-1 text-sm pointer-coarse:min-h-11"
                    aria-label={`Details for ${asset.assetTag}`}
                    onClick={() => {
                      setOpen(false);
                      inspect(asset.id, asset.assetTag);
                    }}
                  >
                    Details
                  </RowDetailButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No matching assets.</p>
          ))}
      </DialogContent>
    </Dialog>
  );
}
