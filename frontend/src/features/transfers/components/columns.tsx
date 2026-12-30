import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { WorkflowStatus, modelOf } from "@/shared/workflow-ui";
import type { Transfer } from "../lib/transfers.types";
import { TransferRowActions } from "./row-actions";

export function getTransferColumns(
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<Transfer>[] {
  return [
    {
      id: "Transfer ID",
      header: "Transfer ID",
      cell: ({ row: { original: transfer } }) => (
        <>
          <RowDetailButton
            id={"transfer-detail-" + transfer.id}
            data-row-action={undefined}
            className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
            aria-label={"Details for TRF-" + transfer.id}
            onClick={(event) => openDetails(event, transfer.id)}
          >
            TRF-{transfer.id}
          </RowDetailButton>
          <div className="@min-[36rem]/responsive-table:hidden">
            <AssetIdentity label={modelOf(transfer.asset)} tag={transfer.asset.assetTag} />
          </div>
        </>
      ),
    },
    {
      id: "Asset",
      header: "Asset",
      cell: ({ row: { original: { asset } } }) => (
        <AssetIdentity label={modelOf(asset)} tag={asset.assetTag} />
      ),
    },
    {
      id: "Source",
      header: "Source",
      cell: ({ row }) => row.original.fromDepartment.name,
    },
    {
      id: "Destination",
      header: "Destination",
      cell: ({ row }) => row.original.toDepartment.name,
    },
    {
      id: "Initiated By",
      header: "Initiated By",
      cell: ({ row }) => nameOf(row.original.initiatedBy),
    },
    {
      id: "Transfer Date",
      header: "Transfer Date",
      cell: ({ row: { original: { createdAt } } }) => (
        <time dateTime={createdAt}>{stamp(createdAt)}</time>
      ),
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row }) => <WorkflowStatus status={row.original.status} />,
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => <TransferRowActions transfer={row.original} />,
    },
  ];
}
