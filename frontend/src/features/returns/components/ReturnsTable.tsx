import { useRef, useState, type MouseEvent } from "react";
import { CircleX, ClipboardCheck, MoreVertical, PackageCheck } from "lucide-react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import type { User } from "@/features/auth";
import { downloadCsv } from "@/lib/csv";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { UnavailableRowAction } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { WorkflowTable } from "@/shared/workflow-ui";
import { isOpen, returnCode, ReturnStatus, stages, type Stage } from "../lib/return-status";
import type { ReturnConfirmationAction, ReturnRow } from "../lib/returns.types";
import { ReturnConfirmation } from "./ReturnConfirmation";
import { ReturnInspectionDialog } from "./ReturnInspection";

const headers = [
  "Return ID",
  "Asset",
  "Assigned To",
  "Reason",
  "Expected Return Date",
  "Initiated Date",
  "Status",
];
const columnPriorities = {
  Asset: "medium",
  Reason: "wide",
  "Expected Return Date": "medium",
  "Initiated Date": "wide",
} as const;

export function exportReturns(rows: ReturnRow[]) {
  const csvRows = [
    headers,
    ...rows.map((row) => [
      returnCode(row.id),
      `${row.assetTag} · ${row.modelName}`,
      [nameOf(row.custodian), row.custodian.department?.name]
        .filter(Boolean)
        .join(" · "),
      row.reason ?? "",
      row.expectedReturnDate ?? "",
      row.createdAt,
      stages[row.status].label,
    ]),
  ];
  downloadCsv("assetflow-returns.csv", csvRows);
}

function ReturnRowActions({
  row,
  user,
  fallbackFocus,
}: {
  row: ReturnRow;
  user: User;
  fallbackFocus: () => void;
}) {
  const [action, setAction] = useState<
    ReturnConfirmationAction | "inspect" | null
  >(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  function restoreFocus() {
    if (menuButton.current?.isConnected && !menuButton.current.disabled) {
      menuButton.current.focus();
    } else {
      const detailsButton = document.getElementById(`return-detail-${row.id}`);
      if (detailsButton) detailsButton.focus();
      else fallbackFocus();
    }
  }

  return (
    <>
      {isOpen(row.status) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${returnCode(row.id)}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-56"
            onCloseAutoFocus={(event) => {
              if (action) event.preventDefault();
            }}
          >
            {row.status === "INITIATED" && (
              <>
                <DropdownMenuItem onSelect={() => setAction("receive")}>
                  <PackageCheck aria-hidden="true" />
                  Confirm Physical Receipt
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setAction("cancel")}
                >
                  <CircleX aria-hidden="true" />
                  Cancel Return
                </DropdownMenuItem>
              </>
            )}
            {(row.status === "RECEIVED" || row.status === "INSPECTED") && (
              <DropdownMenuItem onSelect={() => setAction("inspect")}>
                <ClipboardCheck aria-hidden="true" />
                {row.status === "RECEIVED" ? "Inspect Asset" : "Edit Inspection"}
              </DropdownMenuItem>
            )}
            {row.status === "INITIATED" && (
              <UnavailableRowAction
                label="Inspect Asset"
                icon={ClipboardCheck}
                reason="Confirm physical receipt first."
              />
            )}
            {row.status === "RECEIVED" && (
              <UnavailableRowAction
                label="Complete Return"
                icon={PackageCheck}
                reason="Save the inspection first."
              />
            )}
            {row.status === "INSPECTED" && (
              <DropdownMenuItem onSelect={() => setAction("complete")}>
                <PackageCheck aria-hidden="true" />
                Complete Return
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {action === "inspect" ? (
        <ReturnInspectionDialog
          id={row.id}
          user={user}
          close={() => setAction(null)}
          restoreFocus={restoreFocus}
        />
      ) : (
        action && (
          <ReturnConfirmation
            id={row.id}
            action={action}
            restoreFocus={restoreFocus}
            control={{
              open: true,
              onOpenChange: (open) => {
                if (!open) setAction(null);
              },
            }}
          />
        )
      )}
    </>
  );
}

export function ReturnsTable({
  user,
  status,
  rows,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  overdue,
  openDetails,
  fallbackFocus,
}: {
  user: User;
  status: Stage | "open";
  rows: ReturnRow[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  overdue: (row: ReturnRow) => boolean;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  fallbackFocus: () => void;
}) {
  return (
    <WorkflowTable
      title={
        status === "open"
          ? "Open Returns Queue"
          : stages[status].title
      }
      unit="returns"
      rows={rows}
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      sortHeaders={{
        Asset: sort.name,
        "Initiated Date": sort.date,
        "Expected Return Date": sort.due,
      }}
      headers={[...headers, "Actions"]}
      columnPriorities={columnPriorities}
      empty="No returns match your current filters"
      emptyAction={
        <>
          <p className="text-xs text-muted-foreground">
            Adjust the stage, department, or search to view matching return
            records.
          </p>
        </>
      }
      render={(row) => {
        const isOverdue = overdue(row);
        const assetIdentity = (
          <AssetIdentity label={row.modelName} tag={row.assetTag} />
        );
        return (
          <>
            <TableCell>
              <RowDetailButton
                id={`return-detail-${row.id}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${returnCode(row.id)}`}
                onClick={(event) => openDetails(event, row.id)}
              >
                {returnCode(row.id)}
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
                  {nameOf(row.custodian)}
                </span>
                <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">
                  {row.custodian.department?.name ?? "—"}
                </span>
              </div>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Reason}
              className="max-w-56"
            >
              <span className="line-clamp-2 min-w-20 wrap-anywhere">
                {row.reason ?? "—"}
              </span>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Expected Return Date"]}
              className="dash-mono"
            >
              {row.expectedReturnDate ? (
                <time dateTime={row.expectedReturnDate}>
                  {stamp(row.expectedReturnDate)}
                </time>
              ) : (
                "—"
              )}
              {isOverdue && (
                <span className="block text-[var(--dash-lost)]">Overdue</span>
              )}
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Initiated Date"]}
              className="dash-mono"
            >
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell>
              <ReturnStatus status={row.status} />
              {isOverdue && (
                <div className="mt-1 @min-[36rem]/responsive-table:hidden">
                  <DashStatus label="Overdue" tone="danger" />
                </div>
              )}
            </TableCell>
            <TableCell className="w-px text-right">
              <ReturnRowActions
                row={row}
                user={user}
                fallbackFocus={fallbackFocus}
              />
            </TableCell>
          </>
        );
      }}
    />
  );
}
