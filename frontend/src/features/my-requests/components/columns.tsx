import type { ColumnDef } from "@tanstack/react-table";
import { CircleX } from "lucide-react";
import type { MouseEvent } from "react";
import { formatStatus, stamp } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import { CancelAssetRequest } from "@/features/requests/components/cancel-asset-request";
import { statusInfo } from "@/features/requests/lib/request-status";
import { requestCode, requestedModelName } from "@/features/requests/lib/requests.format";
import type { AssetRequest } from "@/features/requests/lib/requests.types";

export function getMyRequestColumns(userId: number, onOpenDetails: (
  event: MouseEvent<HTMLButtonElement>, id: number,
) => void): ColumnDef<AssetRequest>[] {
  return [
    {
      id: "Request ID",
      header: "Request ID",
      cell: ({ row: { original } }) => (
        <RowDetailButton
          id={`my-request-detail-${original.id}`}
          data-row-action={undefined}
          className="cursor-pointer rounded-sm font-mono text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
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
      cell: ({ row: { original: { model } } }) => model ? requestedModelName(model) : <span className="text-muted-foreground">Any eligible model</span>,
    },
    {
      id: "Reason",
      header: "Reason",
      cell: ({ row }) => <span className="line-clamp-2 min-w-24 wrap-anywhere whitespace-normal">{row.original.reason}</span>,
    },
    {
      id: "Submitted Date",
      header: "Submitted Date",
      cell: ({ row: { original: { createdAt } } }) => <time dateTime={createdAt}>{stamp(createdAt)}</time>,
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: { status } } }) => <DashStatus label={formatStatus(status)} tone={statusInfo[status].tone} />,
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row: { original } }) => original.status === "PENDING" && original.requestedBy === userId ? (
        <RecordRowMenu
          recordCode={requestCode(original.id)}
          detailButtonId={`my-request-detail-${original.id}`}
          actions={[{
            label: "Cancel Request",
            icon: CircleX,
            variant: "destructive",
            render: (dialog) => <CancelAssetRequest id={original.id} dialog={dialog} />,
          }]}
        />
      ) : null,
    },
  ];
}
