import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { assignmentCode, isAssignmentOverdue } from "../lib/assignments.format";
import type { AssignmentRow } from "../lib/assignments.types";
import { AssignmentRowActions } from "./row-actions";

export function getAssignmentColumns(
  today: string,
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<AssignmentRow>[] {
  return [
    {
      id: "Assignment ID",
      header: "Assignment ID",
      cell: ({ row: { original: row } }) => (
        <>
          <RowDetailButton
            id={`assignment-detail-${row.id}`}
            data-row-action={undefined}
            className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
            aria-label={`Details for ${assignmentCode(row.id)}`}
            onClick={(event) => openDetails(event, row.id)}
          >
            {assignmentCode(row.id)}
          </RowDetailButton>
          <div className="@min-[36rem]/responsive-table:hidden">
            <AssetIdentity label={row.modelName} tag={row.assetTag} />
          </div>
        </>
      ),
    },
    {
      id: "Asset",
      header: "Asset",
      cell: ({ row: { original: row } }) => (
        <AssetIdentity label={row.modelName} tag={row.assetTag} />
      ),
    },
    {
      id: "Assigned To",
      header: "Assigned To",
      cell: ({ row: { original: { assignedTo } } }) => (
        <div className="grid gap-0.5">
          <span className="text-xs @min-[36rem]/responsive-table:text-sm">
            {nameOf(assignedTo)}
          </span>
          <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">
            {assignedTo.department?.name ?? "-"}
          </span>
        </div>
      ),
    },
    {
      id: "Assigned Date",
      header: "Assigned Date",
      cell: ({ row: { original: { assignedAt } } }) => (
        <time dateTime={assignedAt} className="dash-mono">
          {stamp(assignedAt)}
        </time>
      ),
    },
    {
      id: "Expected Return Date",
      header: "Expected Return Date",
      cell: ({ row: { original: row } }) => {
        const overdue = isAssignmentOverdue(row, today);
        return (
          <span className={overdue ? "dash-mono text-[var(--dash-lost)]" : "dash-mono"}>
            {row.expectedReturnDate ? (
              <time dateTime={row.expectedReturnDate}>{stamp(row.expectedReturnDate)}</time>
            ) : (
              "Indefinite"
            )}
            {overdue && " · Overdue"}
          </span>
        );
      },
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: row } }) => (
        <>
          <DashStatus
            label={row.lossReportId ? "Lost" : row.returnedAt ? "Returned" : "Active"}
            tone={row.lossReportId ? "danger" : row.returnedAt ? "neutral" : "info"}
          />
          {isAssignmentOverdue(row, today) && (
            <div className="mt-1 @min-[36rem]/responsive-table:hidden">
              <DashStatus label="Overdue" tone="danger" />
            </div>
          )}
        </>
      ),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => <AssignmentRowActions row={row.original} />,
    },
  ];
}
