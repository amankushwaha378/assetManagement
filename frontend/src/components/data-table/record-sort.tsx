import { useState } from "react";
import { WorkflowFilter } from "@/shared/workflow-ui";

export type RecordOrder = "newest" | "oldest" | "name_asc" | "name_desc" | "due_asc";

export function useRecordSort(setPage: (page: number) => void) {
  const [value, setValue] = useState<RecordOrder>("newest");
  return {
    value,
    onChange(next: string) {
      setValue(next as RecordOrder);
      setPage(1);
    },
  };
}

export function RecordSort({ value, onChange, name, due }: {
  value: RecordOrder;
  onChange: (value: string) => void;
  name?: string;
  due?: string;
}) {
  return <WorkflowFilter label="Sort by" value={value}
    resetValue={null} onChange={onChange} options={[
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
    ...(name ? [
      { value: "name_asc", label: `${name} (A–Z)` },
      { value: "name_desc", label: `${name} (Z–A)` },
    ] : []),
    ...(due ? [{ value: "due_asc", label: due }] : []),
  ]} />;
}

type Field<T> = (row: T) => string | null | undefined;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function compareDates(a: string | null | undefined, b: string | null | undefined, direction: number) {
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
    if (due && order === "due_asc") {
      return compareDates(due(a), due(b), 1) || compareDates(date(a), date(b), -1) || b.id - a.id;
    }
    const direction = order === "oldest" ? 1 : -1;
    return compareDates(date(a), date(b), direction) || direction * (a.id - b.id);
  });
}
