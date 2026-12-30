import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import type { User } from "@/shared/auth/lib/auth.types";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { returnCode, ReturnStatus } from "../lib/return-status";
import type { ReturnRow } from "../lib/returns.types";
import { ReturnRowActions } from "./row-actions";

export function getReturnColumns(
  user: User,
  today: string,
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
  fallbackFocus: () => void,
): ColumnDef<ReturnRow>[] {
  const overdue = (row: ReturnRow) =>
    row.status === "INITIATED" &&
    Boolean(row.expectedReturnDate && row.expectedReturnDate < today);

  return [
    {
      id: "Return ID",
      header: "Return ID",
      cell: ({ row: { original: row } }) => (
        <>
          <RowDetailButton
            id={'return-detail-' + row.id}
            data-row-action={undefined}
            className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
            aria-label={'Details for ' + returnCode(row.id)}
            onClick={(event) => openDetails(event, row.id)}
          >
            {returnCode(row.id)}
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
      cell: ({ row: { original: { custodian } } }) => (
        <div className="grid gap-0.5">
          <span className="text-xs @min-[36rem]/responsive-table:text-sm">
            {nameOf(custodian)}
          </span>
          <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">
            {custodian.department?.name ?? "-"}
          </span>
        </div>
      ),
    },
    {
      id: "Reason",
      header: "Reason",
      cell: ({ row: { original: { reason } } }) => (
        <span className="line-clamp-2 min-w-20 wrap-anywhere">{reason ?? "-"}</span>
      ),
    },
    {
      id: "Expected Return Date",
      header: "Expected Return Date",
      cell: ({ row: { original: row } }) => (
        <>
          {row.expectedReturnDate ? (
            <time dateTime={row.expectedReturnDate}>{stamp(row.expectedReturnDate)}</time>
          ) : (
            "-"
          )}
          {overdue(row) && <span className="block text-[var(--dash-lost)]">Overdue</span>}
        </>
      ),
    },
    {
      id: "Initiated Date",
      header: "Initiated Date",
      cell: ({ row: { original: { createdAt } } }) => (
        <time dateTime={createdAt}>{stamp(createdAt)}</time>
      ),
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: row } }) => (
        <>
          <ReturnStatus status={row.status} />
          {overdue(row) && (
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
      cell: ({ row }) => (
        <ReturnRowActions row={row.original} user={user} fallbackFocus={fallbackFocus} />
      ),
    },
  ];
}
