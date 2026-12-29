import type { ColumnDef } from "@tanstack/react-table";
import type { AssetSummary } from "@/lib/asset-records";
import { formatStatus } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { currentTone } from "../lib/inventory-format";
import {
  InventoryRowActions,
  type InventoryAction,
} from "./row-actions";

export type InventoryColumnMeta = {
  priority?: "medium" | "wide";
  cellClassName?: string;
  sort?: [ascending: string, descending: string];
};

type InventoryColumn = ColumnDef<AssetSummary> & {
  header: string;
  meta?: InventoryColumnMeta;
};

function WarrantyCell({ date }: { date: string | null }) {
  if (!date) return <span className="dash-mono">None</span>;
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  const days = (Date.parse(date) - today) / 86_400_000;
  return (
    <div
      className="grid"
      style={{
        color:
          days < 0
            ? "var(--dash-lost)"
            : days <= 90
              ? "var(--dash-warning)"
              : "var(--muted-foreground)",
      }}
    >
      <time dateTime={date} className="font-mono text-[11px]">
        {date}
      </time>
      <span className="text-[11px]">
        {days < 0 ? "Expired" : days <= 90 ? "Expiring ≤90d" : "Active"}
      </span>
    </div>
  );
}

export function createInventoryColumns(
  choose: (action: InventoryAction) => void,
): InventoryColumn[] {
  return [
    {
      id: "asset",
      header: "Asset",
      accessorFn: (asset) => asset.model.modelName,
      meta: { sort: ["model_asc", "model_desc"] },
      cell: ({ row }) => (
        <DetailLink
          to={`/inventory/${row.original.id}`}
          className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <AssetIdentity
            label={row.original.model.modelName}
            tag={row.original.assetTag}
          />
        </DetailLink>
      ),
    },
    {
      id: "category",
      header: "Category",
      accessorFn: (asset) => asset.model.categoryName,
      meta: {
        priority: "medium",
        cellClassName: "py-2.5 text-xs text-muted-foreground",
      },
      cell: ({ row }) => row.original.model.categoryName,
    },
    {
      accessorKey: "status",
      header: "Status",
      meta: { sort: ["status_asc", "status_desc"] },
      cell: ({ row }) => (
        <DashStatus
          label={formatStatus(row.original.status)}
          tone={currentTone(row.original.status)}
        />
      ),
    },
    {
      accessorKey: "condition",
      header: "Condition",
      meta: { priority: "medium" },
      cell: ({ row }) => (
        <DashStatus
          label={formatStatus(row.original.condition)}
          tone={currentTone(row.original.condition)}
        />
      ),
    },
    {
      accessorKey: "department",
      header: "Department",
      meta: { priority: "wide", cellClassName: "py-2.5 text-xs" },
      cell: ({ row: { original: asset } }) => (
        <>
          {asset.department ?? "-"}
          {asset.assignedTo && (
            <p className="mt-0.5 text-muted-foreground">
              Custodian: {asset.assignedTo.name}
            </p>
          )}
        </>
      ),
    },
    {
      accessorKey: "warrantyExpiry",
      header: "Warranty Status",
      meta: { priority: "wide", sort: ["warranty_asc", "warranty_desc"] },
      cell: ({ row }) => <WarrantyCell date={row.original.warrantyExpiry} />,
    },
    {
      accessorKey: "createdAt",
      header: "Added Date",
      meta: {
        priority: "wide",
        cellClassName: "dash-mono py-2.5",
        sort: ["oldest", ""],
      },
      cell: ({ row }) =>
        row.original.createdAt ? (
          <time dateTime={row.original.createdAt}>
            {row.original.createdAt.slice(0, 10)}
          </time>
        ) : (
          "-"
        ),
    },
    {
      id: "actions",
      header: "Actions",
      meta: { cellClassName: "cursor-default py-2.5 text-right" },
      cell: ({ row }) => (
        <InventoryRowActions asset={row.original} choose={choose} />
      ),
    },
  ];
}

