import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { formatStatus } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import type { AssignedAssetRow } from "../lib/my-assets.types";
import { AssetStatus, DateValue, ReceiptStatus } from "./asset-display";
import { MyAssetRowActions } from "./row-actions";

export function getMyAssetColumns(
  view: "active" | "history",
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<AssignedAssetRow>[] {
  const active = view === "active";
  const condition: ColumnDef<AssignedAssetRow> = {
    id: "Condition",
    header: "Condition",
    cell: ({ row }) => formatStatus(row.original.assetCondition),
  };
  const returnDate = active ? "Expected Return Date" : "Closed Date";

  return [
    {
      id: "Asset",
      header: "Asset",
      cell: ({ row: { original: asset } }) => (
        <div className="grid min-w-0 justify-items-start gap-0.5 wrap-anywhere">
          <span className="font-medium">{asset.modelName}</span>
          <RowDetailButton
            id={"my-asset-detail-" + asset.id}
            data-row-action={undefined}
            className="cursor-pointer rounded-sm font-mono text-xs focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
            aria-label={"Details for " + asset.assetTag}
            onClick={(event) => openDetails(event, asset.id)}
          >
            {asset.assetTag}
          </RowDetailButton>
        </div>
      ),
    },
    { id: "Category", header: "Category", accessorKey: "categoryName" },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: asset } }) => (
        <AssetStatus status={asset.assetStatus} returnedAt={asset.returnedAt} lossReportId={asset.lossReportId} />
      ),
    },
    ...(active ? [condition] : []),
    {
      id: "Assigned Date",
      header: "Assigned Date",
      cell: ({ row }) => <DateValue date={row.original.assignedAt} />,
    },
    {
      id: returnDate,
      header: returnDate,
      cell: ({ row: { original: asset } }) => (
        <DateValue date={active ? asset.expectedReturnDate : asset.returnedAt} empty="Ongoing" />
      ),
    },
    {
      id: "Receipt",
      header: "Receipt",
      cell: ({ row }) => <ReceiptStatus assignment={row.original} />,
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => <MyAssetRowActions row={row.original} />,
    },
  ];
}
