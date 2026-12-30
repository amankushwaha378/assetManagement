import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import type { User } from "@/shared/auth/lib/auth.types";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { statusInfo } from "../../lib/request-status";
import { requestCode, requestedModelName } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";
import { RequestRowActions } from "./row-actions";

export function getRequestsColumns(user: User, refresh: () => void, onOpenDetails: (
  event: MouseEvent<HTMLButtonElement>, id: number,
) => void): ColumnDef<AssetRequest>[] {
  return [
    {
      id: "Request ID",
      header: "Request ID",
      cell: ({ row: { original } }) => (
        <RowDetailButton
          id={`all-request-detail-${original.id}`}
          data-row-action={undefined}
          className="cursor-pointer rounded-sm font-mono text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
          aria-label={`Details for ${requestCode(original.id)}`}
          onClick={(event) => onOpenDetails(event, original.id)}
        >
          {requestCode(original.id)}
        </RowDetailButton>
      ),
    },
    { id: "Category", header: "Category", accessorFn: (row) => row.category.name },
    {
      id: "Requested Model",
      header: "Requested Model",
      cell: ({ row: { original: { model } } }) => model ? requestedModelName(model) : <span className="text-muted-foreground">Any model</span>,
    },
    { id: "Requester", header: "Requester", accessorFn: (row) => nameOf(row.requester) },
    {
      id: "Reason",
      header: "Reason",
      cell: ({ row }) => <span className="line-clamp-2 min-w-24 wrap-anywhere">{row.original.reason}</span>,
    },
    {
      id: "Submitted Date",
      header: "Submitted Date",
      cell: ({ row: { original: { createdAt } } }) => <time dateTime={createdAt}>{stamp(createdAt)}</time>,
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: { status } } }) => <DashStatus tone={statusInfo[status].tone} label={formatStatus(status)} uppercase />,
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => <RequestRowActions row={row.original} user={user} refresh={refresh} />,
    },
  ];
}
