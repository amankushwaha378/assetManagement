import type { MouseEvent } from "react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { TableCell } from "@/components/ui/table";
import { formatStatus } from "@/lib/record-format";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { WorkflowTable } from "@/shared/workflow-ui";
import type { AssignedAssetRow } from "../lib/my-assets.types";
import { AssetStatus, DateValue, ReceiptStatus } from "./asset-display";
import { assignedAssetRowActions } from "./personal-asset-actions";

const columnPriorities = {
  Category: "wide",
  Condition: "wide",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
  "Closed Date": "medium",
} as const;

export function MyAssetsTable({
  view, rows, page, setPage, loading, error, retry, sort, filtering, openDetails,
}: {
  view: "active" | "history";
  rows: AssignedAssetRow[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort };
  filtering: boolean;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  return (
    <WorkflowTable
      title={view === "active" ? "My Assigned Assets" : "Assignment History"}
      unit={rows.length === 1 ? "asset" : "assets"}
      rows={rows}
      compact
      columnPriorities={columnPriorities}
      className="[&_[data-slot=table-cell]]:py-2"
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      sortHeaders={{ Asset: sort.name, "Assigned Date": sort.date }}
      headers={[
        "Asset",
        "Category",
        "Status",
        ...(view === "active" ? ["Condition"] : []),
        "Assigned Date",
        view === "active" ? "Expected Return Date" : "Closed Date",
        "Receipt",
        "Actions",
      ]}
      empty={
        filtering
          ? "No matching assets"
          : view === "active"
            ? "No active assets"
            : "No past assignments"
      }
      render={(row) => (
        <>
          <TableCell>
            <div className="grid min-w-0 justify-items-start gap-0.5 wrap-anywhere">
              <span className="font-medium">{row.modelName}</span>
              <RowDetailButton
                id={`my-asset-detail-${row.id}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs focus-rows:outline-2 focus-rows:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${row.assetTag}`}
                onClick={(event) => openDetails(event, row.id)}
              >
                {row.assetTag}
              </RowDetailButton>
            </div>
          </TableCell>
          <TableCell
            data-column-priority={columnPriorities.Category}
            className="text-xs text-muted-foreground"
          >
            {row.categoryName}
          </TableCell>
          <TableCell>
            <AssetStatus
              status={row.assetStatus}
              returnedAt={row.returnedAt}
              lossReportId={row.lossReportId}
            />
          </TableCell>
          {view === "active" && (
            <TableCell
              data-column-priority={columnPriorities.Condition}
              className="text-xs"
            >
              {formatStatus(row.assetCondition)}
            </TableCell>
          )}
          <TableCell
            data-column-priority={columnPriorities["Assigned Date"]}
            className="dash-mono"
          >
            <DateValue date={row.assignedAt} />
          </TableCell>
          <TableCell
            data-column-priority={
              columnPriorities[
                view === "active" ? "Expected Return Date" : "Closed Date"
              ]
            }
            className="dash-mono"
          >
            <DateValue
              date={
                view === "active" ? row.expectedReturnDate : row.returnedAt
              }
              empty="Ongoing"
            />
          </TableCell>
          <TableCell>
            <ReceiptStatus assignment={row} />
          </TableCell>
          <TableCell className="w-px text-right">
            <RecordRowMenu
              recordCode={row.assetTag}
              detailButtonId={`my-asset-detail-${row.id}`}
              actions={assignedAssetRowActions(row)}
            />
          </TableCell>
        </>
      )}
    />
  );
}
