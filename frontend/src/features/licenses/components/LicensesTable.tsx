import { Pencil, Users } from "lucide-react";
import type { MouseEvent } from "react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { TableCell } from "@/components/ui/table";
import { stamp } from "@/lib/record-format";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { WorkflowTable } from "@/shared/workflow-ui";
import { formatCost } from "../lib/license-format";
import { canAssignSeat } from "../lib/license-status";
import type { License } from "../lib/licenses.types";
import { EditLicense } from "./LicenseForm";
import { LicenseStatus } from "./LicenseStatus";
import { AssignSeat } from "./SeatActions";

const licenseColumns = {
  Vendor: "medium",
  "Total Seats": "medium",
  "Seats Used": "medium",
  "Purchase Date": "wide",
  "Expiry Date": "medium",
  Cost: "wide",
  "Added Date": "wide",
} as const;
export function LicensesTable({
  rows, page, setPage, loading, error, retry, sort, hasFilters, today, todayKey, canManage, openDetails,
}: {
  rows: License[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  hasFilters: boolean;
  today: number;
  todayKey: string;
  canManage: boolean;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  return (
    <WorkflowTable
      title="License Inventory"
      unit="licenses"
      rows={rows}
      compact
      columnPriorities={licenseColumns}
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      sortHeaders={{
        "Software Name": sort.name,
        "Added Date": sort.date,
        "Expiry Date": sort.due,
      }}
      headers={[
        "Software Name",
        "Vendor",
        "Status",
        "Total Seats",
        "Seats Used",
        "Available Seats",
        "Purchase Date",
        "Expiry Date",
        "Cost",
        "Added Date",
        "Actions",
      ]}
      empty={
        hasFilters
          ? "No licenses match the active filters"
          : "No software licenses yet"
      }
      render={(row) => (
        <>
          <TableCell className="text-xs font-medium">
            <RowDetailButton
              id={`license-detail-${row.id}`}
              data-row-action={undefined}
              className="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
              aria-label={`Details for ${row.name}`}
              onClick={(event) => openDetails(event, row.id)}
            >
              {row.name}
            </RowDetailButton>
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns.Vendor}
            className="text-xs text-muted-foreground"
          >
            {row.vendor}
          </TableCell>
          <TableCell>
            <LicenseStatus expiry={row.expiryDate} today={today} />
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns["Total Seats"]}
            className="dash-mono"
          >
            {row.totalSeats}
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns["Seats Used"]}
            className="dash-mono"
          >
            {row.seatsUsed}
          </TableCell>
          <TableCell className="dash-mono">{row.availableSeats}</TableCell>
          <TableCell
            data-column-priority={licenseColumns["Purchase Date"]}
            className="dash-mono"
          >
            {stamp(row.purchaseDate)}
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns["Expiry Date"]}
            className="dash-mono"
          >
            {row.expiryDate ? stamp(row.expiryDate) : "No expiry"}
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns.Cost}
            className="dash-mono"
          >
            {formatCost(row.cost)}
          </TableCell>
          <TableCell
            data-column-priority={licenseColumns["Added Date"]}
            className="dash-mono"
          >
            <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
          </TableCell>
          <TableCell className="w-px text-right">
            <RecordRowMenu
              recordCode={row.name}
              detailButtonId={`license-detail-${row.id}`}
              actions={
                canManage
                  ? [
                      ...(canAssignSeat(row, todayKey)
                        ? [
                            {
                              label: "Assign Seat",
                              icon: Users,
                              render: (dialog) => (
                                <AssignSeat license={row} dialog={dialog} />
                              ),
                            } satisfies RecordRowAction,
                          ]
                        : [{
                            label: "Assign Seat",
                            icon: Users,
                            unavailableReason: row.expiryDate && row.expiryDate < todayKey
                              ? "Renew the license before assigning a seat."
                              : "All seats on this license are in use.",
                          }]),
                      {
                        label: "Edit License",
                        icon: Pencil,
                        render: ({ control, onCloseAutoFocus }) => (
                          <EditLicense
                            license={row}
                            control={control}
                            onCloseAutoFocus={onCloseAutoFocus}
                          />
                        ),
                      },
                    ]
                  : []
              }
            />
          </TableCell>
        </>
      )}
    />
  );
}
