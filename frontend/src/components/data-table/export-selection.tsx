import type { ExportSelection } from "@/hooks/use-export-selection";
import { TableCell, TableHead } from "@/components/ui/table";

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
