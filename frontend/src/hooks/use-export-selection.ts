import { useState } from "react";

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
