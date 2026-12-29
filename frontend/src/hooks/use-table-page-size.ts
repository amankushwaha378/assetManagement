import { useState } from "react";
import { defaultTablePageSize } from "@/components/data-table/table-pagination";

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
