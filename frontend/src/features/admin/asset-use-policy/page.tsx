import { useCallback, useRef, useState, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { usePolicyVersion, usePolicyVersions } from "@/hooks/useReceiptPolicy";
import { errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/record-format";
import { PolicyVersionSheet } from "./components/sheet/page";
import { PolicyTable } from "./components/table";
import { PolicyToolbar } from "./components/toolbar";

export default function AssetUsePolicyPage() {
  const [page, setPage] = useState(1);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const versions = usePolicyVersions();
  const latestVersion = versions.data?.[0]?.version;
  const current = usePolicyVersion(latestVersion);
  const selected = usePolicyVersion(selectedVersion);
  const query = search.trim().toLowerCase();
  const rows = (versions.data ?? []).filter(({ version, publishedAt }) => (
    !query || [
      `Version ${version}`,
      shortDate(publishedAt),
      publishedAt.slice(0, 10),
      version === latestVersion ? "Current" : "Previous",
    ].some((value) => value.toLowerCase().includes(query))
  ));

  const openVersion = useCallback((event: MouseEvent<HTMLButtonElement>, version: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedVersion(version);
  }, []);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <section className="grid min-w-0 gap-5" aria-label="Asset Use Policy">
      <PolicyToolbar
        searchInput={searchInput}
        filtering={Boolean(query)}
        onReset={() => {
          resetSearch();
          setPage(1);
        }}
        current={current.data}
        latestVersion={latestVersion}
        onPublished={() => setPage(1)}
      />
      {current.isError && !current.data && (
        <ErrorState message={errorMessage(current.error)} retry={() => void current.refetch()} />
      )}
      <PolicyTable
        rows={rows}
        latestVersion={latestVersion}
        page={page}
        setPage={setPage}
        loading={versions.isPending}
        error={versions.error}
        retry={() => void versions.refetch()}
        empty={query ? "No policy versions match your search" : "No policy versions have been published"}
        onOpenVersion={openVersion}
      />
      <PolicyVersionSheet
        version={selectedVersion}
        policy={selected.data}
        error={selected.error}
        retry={() => void selected.refetch()}
        onClose={() => setSelectedVersion(null)}
        restoreFocus={restoreFocus}
      />
    </section>
  );
}
