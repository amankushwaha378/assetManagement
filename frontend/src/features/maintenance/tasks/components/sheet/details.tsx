import { formatStatus, stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import { isOpenTask, type Task } from "../../../lib/maintenance.types";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dollars = (cost: string | number) => money.format(Number(cost));

export function TaskDetails({ task, operator }: { task: Task; operator: boolean }) {
  const paused = isOpenTask(task) && task.asset.status === "LOST";
  return (
    <>
      <DetailSection
        title="Asset and Task"
        fieldsClassName="@sm/task-details:grid-cols-2"
        fields={[
          {
            label: "Asset Tag & Model",
            value: operator ? (
              <DetailLink
                className="text-primary hover:underline"
                to={`/inventory/${task.assetId}`}
              >
                {modelOf(task.asset)} · {task.asset.assetTag}
              </DetailLink>
            ) : (
              `${modelOf(task.asset)} · ${task.asset.assetTag}`
            ),
          },
          {
            label: "Asset Status & Condition",
            value: `${formatStatus(task.asset.status)} · ${formatStatus(task.asset.condition)}`,
          },
          {
            label: "Maintenance Type",
            value: formatStatus(task.maintenanceType),
          },
          {
            label: "Status",
            value: <WorkflowStatus status={task.status} />,
          },
          {
            label: "Assigned Technician",
            value: <UserProfileLink person={task.technician} />,
          },
          {
            label: "Assigned By",
            value: <UserProfileLink person={task.assignedBy} />,
          },
          { label: "Cost", value: dollars(task.cost) },
          { label: "Started Date", value: stamp(task.startedAt) },
          { label: "Completed Date", value: stamp(task.completedAt) },
          {
            label: "Description",
            value: task.description,
            fullWidth: true,
          },
          {
            label: "Completion Notes",
            value: task.completionNotes,
            fullWidth: true,
          },
          {
            label: "Related Damage / Loss Report",
            value: task.damageReport
              ? `DHR-${task.damageReport.id} · ${task.damageReport.description}`
              : "-",
            fullWidth: true,
          },
        ]}
      />
      {paused && (
        <p className="text-sm text-muted-foreground">
          Maintenance is paused while this asset is marked lost.
        </p>
      )}
    </>
  );
}
