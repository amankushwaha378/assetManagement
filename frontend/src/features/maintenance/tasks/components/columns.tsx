import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import type { Staff, Task } from "../../lib/maintenance.types";
import { TaskRowActions } from "./row-actions";

export function getTaskColumns(
  staff: Staff[],
  operator: boolean,
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<Task>[] {
  return [
    {
      id: "Task ID",
      header: "Task ID",
      cell: ({ row: { original: task } }) => {
        const code = "MNT-" + task.id;
        return (
          <>
            <RowDetailButton
              id={"maintenance-detail-" + code}
              data-row-action={undefined}
              className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
              aria-label={"Details for " + code}
              onClick={(event) => openDetails(event, task.id)}
            >
              {code}
            </RowDetailButton>
            <div className="@min-[36rem]/responsive-table:hidden">
              <AssetIdentity label={modelOf(task.asset)} tag={task.asset.assetTag} />
            </div>
          </>
        );
      },
    },
    {
      id: "Asset",
      header: "Asset",
      cell: ({ row: { original: { asset } } }) => (
        <AssetIdentity label={modelOf(asset)} tag={asset.assetTag} />
      ),
    },
    {
      id: "Maintenance Type",
      header: "Maintenance Type",
      cell: ({ row }) => formatStatus(row.original.maintenanceType),
    },
    {
      id: "Technician",
      header: "Technician",
      cell: ({ row: { original: { technician } } }) => (
        technician ? nameOf(technician) : "Unassigned"
      ),
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row }) => <WorkflowStatus status={row.original.status} />,
    },
    {
      id: "Created Date",
      header: "Created Date",
      cell: ({ row: { original: { createdAt } } }) => (
        <time dateTime={createdAt}>{stamp(createdAt)}</time>
      ),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => (
        <TaskRowActions task={row.original} staff={staff} operator={operator} />
      ),
    },
  ];
}
