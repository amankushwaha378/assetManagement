import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import type { User } from "@/features/auth";
import { nameOf, stamp } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { departmentLabel, modelLabel, QueueStatus } from "../../components/approval-display";
import { requestReviewActions } from "../../components/review-dialog";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";

export function getApprovalColumns(user: User, refresh: () => void, onOpenDetails: (
  event: MouseEvent<HTMLButtonElement>, id: number,
) => void): ColumnDef<AssetRequest>[] {
  return [
    {
      id: "Request ID",
      header: "Request ID",
      cell: ({ row: { original } }) => (
        <RowDetailButton
          id={`approval-request-detail-${original.id}`}
          data-row-action={undefined}
          className="cursor-pointer rounded-sm font-mono text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
          aria-label={`Details for ${requestCode(original.id)}`}
          onClick={(event) => onOpenDetails(event, original.id)}
        >
          {requestCode(original.id)}
        </RowDetailButton>
      ),
    },
    {
      id: "Requester",
      header: "Requester",
      cell: ({ row: { original } }) => (
        <>
          {nameOf(original.requester)}
          {original.requestedBy === user.id && <span className="text-muted-foreground"> (You)</span>}
        </>
      ),
    },
    { id: "Department", header: "Department", accessorFn: departmentLabel },
    { id: "Category", header: "Category", accessorFn: (row) => row.category.name },
    { id: "Requested Model", header: "Requested Model", accessorFn: modelLabel },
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
    { id: "Status", header: "Status", cell: ({ row }) => <QueueStatus status={row.original.status} /> },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row: { original } }) => (
        <RecordRowMenu
          recordCode={requestCode(original.id)}
          detailButtonId={`approval-request-detail-${original.id}`}
          actions={requestReviewActions(original, user, "approvals", refresh)}
        />
      ),
    },
  ];
}
