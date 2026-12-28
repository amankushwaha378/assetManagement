import { ClipboardCheck } from "lucide-react";
import type { MouseEvent } from "react";
import type { HeaderSort } from "@/components/data-table/record-sort";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { modelOf, WorkflowStatus, WorkflowTable } from "@/shared/workflow-ui";
import type { Staff, Task } from "../lib/maintenance.types";
import { maintenanceTaskActions } from "./task-actions";

const taskColumnPriorities = {
  Asset: "medium",
  "Maintenance Type": "medium",
  "Created Date": "wide",
} as const;
export function exportTasks(tasks: Task[]) {
  const rows = [
    [
      "Task ID",
      "Asset Tag",
      "Model",
      "Type",
      "Technician",
      "Status",
      "Created",
      "Cost",
      "Description",
    ],
    ...tasks.map((task) => [
      `MNT-${task.id}`,
      task.asset.assetTag,
      modelOf(task.asset),
      task.maintenanceType,
      nameOf(task.technician),
      task.status,
      stamp(task.createdAt),
      String(task.cost),
      task.description,
    ]),
  ];
  downloadCsv("assetflow-maintenance-tasks.csv", rows);
}

export function MaintenanceTable({
  rows, staff, operator, page, setPage, loading, error, retry, sort, openDetails,
}: {
  rows: Task[];
  staff: Staff[];
  operator: boolean;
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
      title="Maintenance Tasks"
      unit="tasks"
      rows={rows}
      page={page}
      setPage={setPage}
      loading={loading}
      error={error}
      retry={retry}
      empty="No matching maintenance tasks"
      sortHeaders={{ Asset: sort.name, "Created Date": sort.date }}
      headers={[
        "Task ID",
        "Asset",
        "Maintenance Type",
        "Technician",
        "Status",
        "Created Date",
        "Actions",
      ]}
      columnPriorities={taskColumnPriorities}
      render={(task) => {
        const recordCode = `MNT-${task.id}`;
        const assetIdentity = (
          <AssetIdentity
            label={modelOf(task.asset)}
            tag={task.asset.assetTag}
          />
        );
        return (
          <>
            <TableCell>
              <RowDetailButton
                id={`maintenance-detail-${recordCode}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${recordCode}`}
                onClick={(event) => openDetails(event, task.id)}
              >
                {recordCode}
              </RowDetailButton>
              <div className="@min-[36rem]/responsive-table:hidden">
                {assetIdentity}
              </div>
            </TableCell>
            <TableCell data-column-priority={taskColumnPriorities.Asset}>
              {assetIdentity}
            </TableCell>
            <TableCell
              data-column-priority={
                taskColumnPriorities["Maintenance Type"]
              }
              className="text-xs"
            >
              {formatStatus(task.maintenanceType)}
            </TableCell>
            <TableCell className="text-xs">
              {task.technician ? nameOf(task.technician) : "Unassigned"}
            </TableCell>
            <TableCell>
              <WorkflowStatus status={task.status} />
            </TableCell>
            <TableCell
              data-column-priority={taskColumnPriorities["Created Date"]}
              className="dash-mono"
            >
              <time dateTime={task.createdAt}>
                {stamp(task.createdAt)}
              </time>
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={recordCode}
                detailButtonId={`maintenance-detail-${recordCode}`}
                actions={[
                  ...maintenanceTaskActions(task, staff, operator),
                  ...(task.status === "PENDING" && task.canExecute && task.asset.status !== "LOST"
                    ? [{
                        label: "Complete Task",
                        icon: ClipboardCheck,
                        unavailableReason: "Start the task before completing it.",
                      }]
                    : []),
                ]}
              />
            </TableCell>
          </>
        );
      }}
    />
  );
}
