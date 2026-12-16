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
import type { AssetSummary } from "@/services/assets";
import { ErrorState } from "@/components/common/feedback";
import { UserProfileLink } from "@/shared/user-profile-link";

export function AssetQuickSearch({
  inspect,
}: {
  inspect: (id: number, tag: string) => void;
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
          aria-label="Search assets"
          className="pointer-coarse:h-11"
        >
          <Search data-icon="inline-start" />
          <span>Search assets</span>
          <kbd className="dash-mono ml-1 hidden lg:inline">Ctrl K</kbd>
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
                  <button
                    className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 py-1 text-left text-sm wrap-anywhere hover:underline pointer-coarse:min-h-11"
                    onClick={() => {
                      setOpen(false);
                      inspect(asset.id, asset.assetTag);
                    }}
                  >
                    {asset.displayName}
                    {!asset.assignedTo && (
                      <span className="dash-mono">{asset.serialNumber}</span>
                    )}
                  </button>
                  {asset.assignedTo && (
                    <UserProfileLink
                      className="dash-mono"
                      userId={asset.assignedTo.id}
                      label={asset.assignedTo.name}
                      onNavigate={() => setOpen(false)}
                    />
                  )}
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
