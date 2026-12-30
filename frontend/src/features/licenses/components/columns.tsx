import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { stamp } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { formatCost } from "../lib/license-format";
import { statusOf, statuses } from "../lib/license-status";
import type { License } from "../lib/licenses.types";
import { LicenseRowActions } from "./row-actions";

export function getLicenseColumns(
  today: number,
  todayKey: string,
  canManage: boolean,
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<License>[] {
  return [
    {
      id: "Software Name",
      header: "Software Name",
      cell: ({ row: { original: license } }) => (
        <RowDetailButton
          id={"license-detail-" + license.id}
          data-row-action={undefined}
          className="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
          aria-label={"Details for " + license.name}
          onClick={(event) => openDetails(event, license.id)}
        >
          {license.name}
        </RowDetailButton>
      ),
    },
    { id: "Vendor", header: "Vendor", accessorKey: "vendor" },
    {
      id: "Status",
      header: "Status",
      cell: ({ row }) => <DashStatus {...statuses[statusOf(row.original.expiryDate, today)]} />,
    },
    { id: "Total Seats", header: "Total Seats", accessorKey: "totalSeats" },
    { id: "Seats Used", header: "Seats Used", accessorKey: "seatsUsed" },
    { id: "Available Seats", header: "Available Seats", accessorKey: "availableSeats" },
    {
      id: "Purchase Date",
      header: "Purchase Date",
      cell: ({ row }) => stamp(row.original.purchaseDate),
    },
    {
      id: "Expiry Date",
      header: "Expiry Date",
      cell: ({ row: { original: { expiryDate } } }) => expiryDate ? stamp(expiryDate) : "No expiry",
    },
    {
      id: "Cost",
      header: "Cost",
      cell: ({ row }) => formatCost(row.original.cost),
    },
    {
      id: "Added Date",
      header: "Added Date",
      cell: ({ row: { original: { createdAt } } }) => (
        <time dateTime={createdAt}>{stamp(createdAt)}</time>
      ),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => (
        <LicenseRowActions license={row.original} canManage={canManage} todayKey={todayKey} />
      ),
    },
  ];
}
