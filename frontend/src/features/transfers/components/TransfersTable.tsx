import type { MouseEvent } from "react";
import { CircleX, PackageCheck } from "lucide-react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { TableCell } from "@/components/ui/table";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { WorkflowStatus, WorkflowTable, modelOf } from "@/shared/workflow-ui";
import type { Transfer } from "../lib/transfers.types";
import { TransferConfirmation } from "./TransferConfirmation";

const columnPriorities = {
  Asset: "medium",
  Source: "medium",
  "Initiated By": "wide",
  "Transfer Date": "wide",
} as const;

export function TransfersTable({
  status,
  rows,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  openDetails,
}: {
  status: Transfer["status"] | "";
  rows: Transfer[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort };
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  return (
    <WorkflowTable
      title={
        status
          ? `${formatStatus(status)} Transfers`
          : "All Inventory Transfers"
      }
      unit="transfers"
      rows={rows}
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      sortHeaders={{ Asset: sort.name, "Transfer Date": sort.date }}
      headers={[
        "Transfer ID",
        "Asset",
        "Source",
        "Destination",
        "Initiated By",
        "Transfer Date",
        "Status",
        "Actions",
      ]}
      columnPriorities={columnPriorities}
      empty="No transfers match your current filters"
      render={(row) => {
        const code = `TRF-${row.id}`;
        const detailButtonId = `transfer-detail-${row.id}`;
        const assetIdentity = (
          <AssetIdentity
            label={modelOf(row.asset)}
            tag={row.asset.assetTag}
          />
        );
        return (
          <>
            <TableCell>
              <RowDetailButton
                id={detailButtonId}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${code}`}
                onClick={(event) => openDetails(event, row.id)}
              >
                {code}
              </RowDetailButton>
              <div className="@min-[36rem]/responsive-table:hidden">
                {assetIdentity}
              </div>
            </TableCell>
            <TableCell data-column-priority={columnPriorities.Asset}>
              {assetIdentity}
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Source}
              className="text-xs"
            >
              {row.fromDepartment.name}
            </TableCell>
            <TableCell className="text-xs">{row.toDepartment.name}</TableCell>
            <TableCell
              data-column-priority={columnPriorities["Initiated By"]}
              className="text-xs"
            >
              {nameOf(row.initiatedBy)}
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Transfer Date"]}
              className="dash-mono"
            >
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell>
              <WorkflowStatus status={row.status} />
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={code}
                detailButtonId={detailButtonId}
                actions={
                  row.status === "PENDING"
                    ? [
                        {
                          label: "Confirm Receipt",
                          icon: PackageCheck,
                          render: (dialog) => (
                            <TransferConfirmation
                              transfer={row}
                              action="complete"
                              dialog={dialog}
                            />
                          ),
                        },
                        {
                          label: "Cancel Transfer",
                          icon: CircleX,
                          variant: "destructive",
                          render: (dialog) => (
                            <TransferConfirmation
                              transfer={row}
                              action="cancel"
                              dialog={dialog}
                            />
                          ),
                        },
                      ]
                    : []
                }
              />
            </TableCell>
          </>
        );
      }}
    />
  );
}
