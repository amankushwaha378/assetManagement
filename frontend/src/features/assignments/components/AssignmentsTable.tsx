import { useRef, useState, type MouseEvent } from "react";
import { MoreVertical, RotateCcw } from "lucide-react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import { AssignmentReturnAction } from "@/features/returns";
import { downloadCsv } from "@/lib/csv";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { UnavailableRowAction } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { WorkflowTable } from "@/shared/workflow-ui";
import { assignmentCode } from "../lib/assignments.format";
import type { AssignmentRow, Custodian } from "../lib/assignments.types";

const headers = [
  "Assignment ID",
  "Asset",
  "Assigned To",
  "Assigned Date",
  "Expected Return Date",
  "Status",
];
const columnPriorities = {
  Asset: "medium",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
} as const;

const custodianLabel = (person: Custodian) =>
  [nameOf(person), person.department?.name].filter(Boolean).join(" · ");

function AssignmentRowActions({ row }: { row: AssignmentRow }) {
  const [returnOpen, setReturnOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const canShowReturnMenu =
    !row.returnedAt && !row.lossReportId && row.assetStatus !== "LOST";

  return (
    <>
      {canShowReturnMenu && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${assignmentCode(row.id)}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-52"
            onCloseAutoFocus={(event) => {
              if (returnOpen) event.preventDefault();
            }}
          >
            {row.hasPendingReturn ? (
              <UnavailableRowAction
                label="Initiate Return"
                icon={RotateCcw}
                reason="A return is already in progress."
              />
            ) : (
              <DropdownMenuItem onSelect={() => setReturnOpen(true)}>
                <RotateCcw aria-hidden="true" />
                Initiate Return
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {returnOpen && (
        <AssignmentReturnAction
          assignmentId={row.id}
          trigger={null}
          control={{ open: returnOpen, onOpenChange: setReturnOpen }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (menuButton.current?.isConnected && !menuButton.current.disabled)
              menuButton.current.focus();
            else
              document.getElementById(`assignment-detail-${row.id}`)?.focus();
          }}
        />
      )}
    </>
  );
}

export function exportAssignments(rows: AssignmentRow[]) {
  downloadCsv("assetflow-assignments.csv", [
    [
      ...headers,
      "Linked Request",
      "Receipt Confirmed",
      "Closed Date",
      "Assignment Reason",
    ],
    ...rows.map((record) => [
      assignmentCode(record.id),
      `${record.assetTag} · ${record.modelName}`,
      custodianLabel(record.assignedTo),
      stamp(record.assignedAt),
      record.expectedReturnDate || "Indefinite",
      record.lossReportId ? "Lost" : record.returnedAt ? "Returned" : "Active",
      record.requestId ? `REQ-${record.requestId}` : "",
      record.receiptConfirmed ? "Yes" : "No",
      record.returnedAt ? stamp(record.returnedAt) : "",
      record.assignmentReason ?? "",
    ]),
  ]);
}

export function AssignmentsTable({
  rows,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  overdue,
  openDetails,
}: {
  rows: AssignmentRow[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  overdue: (row: AssignmentRow) => boolean;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  return (
    <WorkflowTable
      embedded
      className="dash-panel"
      title="Assignments"
      unit="assignments"
      rows={rows}
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      sortHeaders={{
        Asset: sort.name,
        "Assigned Date": sort.date,
        "Expected Return Date": sort.due,
      }}
      headers={[...headers, "Actions"]}
      columnPriorities={columnPriorities}
      empty="No matching assignments"
      render={(row) => {
        const isOverdue = overdue(row);
        const assetIdentity = (
          <AssetIdentity label={row.modelName} tag={row.assetTag} />
        );
        return (
          <>
            <TableCell>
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
                {assetIdentity}
              </div>
            </TableCell>
            <TableCell data-column-priority={columnPriorities.Asset}>
              {assetIdentity}
            </TableCell>
            <TableCell>
              <div className="grid gap-0.5">
                <span className="text-xs @min-[36rem]/responsive-table:text-sm">
                  {nameOf(row.assignedTo)}
                </span>
                <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">
                  {row.assignedTo.department?.name ?? "—"}
                </span>
              </div>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Assigned Date"]}
            >
              <time dateTime={row.assignedAt} className="dash-mono">
                {stamp(row.assignedAt)}
              </time>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Expected Return Date"]}
            >
              <span
                className={
                  isOverdue
                    ? "dash-mono text-[var(--dash-lost)]"
                    : "dash-mono"
                }
              >
                {row.expectedReturnDate ? (
                  <time dateTime={row.expectedReturnDate}>
                    {stamp(row.expectedReturnDate)}
                  </time>
                ) : (
                  "Indefinite"
                )}
                {isOverdue && " · Overdue"}
              </span>
            </TableCell>
            <TableCell>
              <DashStatus
                label={
                  row.lossReportId
                    ? "Lost"
                    : row.returnedAt
                      ? "Returned"
                      : "Active"
                }
                tone={
                  row.lossReportId
                    ? "danger"
                    : row.returnedAt
                      ? "neutral"
                      : "info"
                }
              />
              {isOverdue && (
                <div className="mt-1 @min-[36rem]/responsive-table:hidden">
                  <DashStatus label="Overdue" tone="danger" />
                </div>
              )}
            </TableCell>
            <TableCell className="w-px text-right">
              <AssignmentRowActions row={row} />
            </TableCell>
          </>
        );
      }}
    />
  );
}
