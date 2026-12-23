import { useEffect, useEffectEvent, useState } from "react";

const searchDelay = 250;

export function useDebouncedSearch(
  applied: string,
  onSearch: (value: string) => void,
  resetKey = 0,
) {
  const [draft, setDraft] = useState(applied);
  const [previous, setPrevious] = useState({ applied, resetKey });

  if (applied !== previous.applied || resetKey !== previous.resetKey) {
    setPrevious({ applied, resetKey });
    setDraft(applied);
  }

  const commit = useEffectEvent(onSearch);
  useEffect(() => {
    if (draft === applied) return;
    const timer = window.setTimeout(() => commit(draft), searchDelay);
    return () => window.clearTimeout(timer);
  }, [applied, draft]);

  return { value: draft, change: setDraft };
}

export function useSearchFilter(setPage: (page: number) => void) {
  const [search, setSearch] = useState("");
  const [resetKey, setResetKey] = useState(0);

  function applySearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function resetSearch() {
    setResetKey((key) => key + 1);
    setSearch("");
  }

  return {
    search,
    searchInput: { value: search, change: applySearch, resetKey },
    resetSearch,
  };
}
