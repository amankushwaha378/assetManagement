import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { useState, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type RecordOrder =
  "newest" | "oldest" | "name_asc" | "name_desc" | "due_asc" | "due_desc";

export type HeaderSort = {
  direction?: "ascending" | "descending";
  toggle: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function columnSort<Order extends string>(
  sort: { value: Order; onChange: (value: Order) => void },
  ascending: Order,
  descending: Order,
): HeaderSort {
  const direction =
    sort.value === ascending
      ? "ascending"
      : sort.value === descending
        ? "descending"
        : undefined;
  return {
    direction,
    toggle: () =>
      sort.onChange(direction === "ascending" ? descending : ascending),
  };
}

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

export function SortHeaderButton({
  sort,
  children,
}: {
  sort: HeaderSort;
  children: ReactNode;
}) {
  const Icon =
    sort.direction === "ascending"
      ? ArrowUp
      : sort.direction === "descending"
        ? ArrowDown
        : ArrowDownUp;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-w-0 justify-start px-0 text-left text-xs font-semibold whitespace-normal hover:bg-transparent hover:underline"
      onClick={sort.toggle}
    >
      {children}
      <Icon aria-hidden="true" className="size-3" />
    </Button>
  );
}

type Field<T> = (row: T) => string | null | undefined;
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function compareDates(
  a: string | null | undefined,
  b: string | null | undefined,
  direction: number,
) {
  const left = Date.parse(a ?? "");
  const right = Date.parse(b ?? "");
  return Number.isFinite(left) && Number.isFinite(right)
    ? direction * (left - right)
    : Number(Number.isFinite(right)) - Number(Number.isFinite(left));
}

export function sortRecords<T extends { id: number }>(
  rows: T[],
  order: RecordOrder,
  date: Field<T>,
  fields: { name?: Field<T>; due?: Field<T> } = {},
) {
  return [...rows].sort((a, b) => {
    const { name, due } = fields;
    if (name && (order === "name_asc" || order === "name_desc")) {
      const compared = collator.compare(name(a) ?? "", name(b) ?? "");
      return (order === "name_asc" ? compared : -compared) || b.id - a.id;
    }
    if (due && (order === "due_asc" || order === "due_desc")) {
      return (
        compareDates(due(a), due(b), order === "due_asc" ? 1 : -1) ||
        compareDates(date(a), date(b), -1) ||
        b.id - a.id
      );
    }
    const direction = order === "oldest" ? 1 : -1;
    return (
      compareDates(date(a), date(b), direction) || direction * (a.id - b.id)
    );
  });
}
