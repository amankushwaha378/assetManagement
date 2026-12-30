import { useMemo, type ComponentProps, type MouseEvent } from "react";
import { DataTable } from "@/components/data-table/data-table";
import type { AuditEvent } from "../lib/audit.types";
import { getAuditColumns } from "./columns";

const columnPriorities = { actor: "medium", values: "wide" } as const;

type AuditTableProps = Pick<
  ComponentProps<typeof DataTable<AuditEvent>>,
  "sortHeaders" | "rows" | "selection" | "page" | "pages" | "total" | "onPage" | "loading" | "pageSize" | "onPageSize" | "empty"
> & {
  onInspect: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
};

export function AuditEventsTable({ onInspect, ...table }: AuditTableProps) {
  const columns = useMemo(() => getAuditColumns(onInspect), [onInspect]);

  return (
    <DataTable
      {...table}
      caption="Event History"
      embedded
      responsive
      columnPriorities={columnPriorities}
      columns={columns}
      rowId={(row) => String(row.id)}
    />
  );
}
