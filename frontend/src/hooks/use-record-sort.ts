import { useState } from "react";
import { columnSort, type RecordOrder } from "@/components/data-table/record-sort";

export function useRecordSort(setPage: (page: number) => void) {
  const [value, setValue] = useState<RecordOrder>("newest");
  function onChange(next: RecordOrder) {
    setValue(next);
    setPage(1);
  }
  const sort = { value, onChange };
  return {
    ...sort,
    date: columnSort(sort, "oldest", "newest"),
    name: columnSort(sort, "name_asc", "name_desc"),
    due: columnSort(sort, "due_asc", "due_desc"),
  };
}
