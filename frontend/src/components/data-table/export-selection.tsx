import { useState } from "react";
import { TableCell, TableHead } from "@/components/ui/table";

type RowId = string | number;

export interface ExportSelection<T> {
  selectedRows: T[];
  isSelected: (row: T) => boolean;
  toggle: (rows: readonly T[], checked: boolean) => void;
  rowLabel: (row: T) => string;
}

export function useExportSelection<T extends { id: RowId }>(
  rows: readonly T[],
  rowLabel: (row: T) => string,
  scope = "",
): ExportSelection<T> {
  const [selection, setSelection] = useState({ scope, ids: new Set<RowId>() });
  if (selection.scope !== scope) setSelection({ scope, ids: new Set<RowId>() });

  const isSelected = (row: T) =>
    selection.scope === scope && selection.ids.has(row.id);
  return {
    selectedRows: rows.filter(isSelected),
    isSelected,
    rowLabel,
    toggle: (changedRows, checked) =>
      setSelection((current) => {
        const ids = new Set(current.scope === scope ? current.ids : undefined);
        for (const { id } of changedRows) {
          if (checked) ids.add(id);
          else ids.delete(id);
        }
        return { scope, ids };
      }),
  };
}

export function ExportSelectionHeader<T>({
  rows,
  selection,
  disabled,
}: {
  rows: readonly T[];
  selection: ExportSelection<T>;
  disabled?: boolean;
}) {
  const checked = rows.length > 0 && rows.every(selection.isSelected);
  const mixed = !checked && rows.some(selection.isSelected);
  return (
    <TableHead scope="col" className="w-9 pr-1.5">
      <input
        type="checkbox"
        className="size-3.5 accent-primary"
        aria-label="Select all rows on this page"
        ref={(input) => {
          if (input) input.indeterminate = mixed;
        }}
        checked={checked}
        disabled={disabled || rows.length === 0}
        onChange={(event) => selection.toggle(rows, event.target.checked)}
      />
    </TableHead>
  );
}

export function ExportSelectionCell<T>({
  row,
  selection,
}: {
  row: T;
  selection: ExportSelection<T>;
}) {
  return (
    <TableCell className="pr-1.5">
      <input
        type="checkbox"
        className="size-3.5 accent-primary"
        aria-label={`Select ${selection.rowLabel(row)}`}
        checked={selection.isSelected(row)}
        onChange={(event) => selection.toggle([row], event.target.checked)}
      />
    </TableCell>
  );
}
