import { formatStatus } from "@/lib/record-format";
import { AssetIdentity, DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import { isOpenReport, type Report, type Task } from "../../../lib/maintenance.types";

export function ReportDetails({ report, task }: { report: Report; task?: Task }) {
  const active = isOpenReport(report);
  const activeAssetTask = report.asset.maintenanceTasks?.[0];
  return (
    <>
      <DetailSection
        title="Reported Incident"
        fieldsClassName="@sm/report-details:grid-cols-2"
        fields={[
          {
            label: "Asset",
            value: (
              <DetailLink
                className="text-primary hover:underline"
                to={`/inventory/${report.assetId}`}
              >
                <AssetIdentity
                  label={modelOf(report.asset)}
                  tag={report.asset.assetTag}
                />
              </DetailLink>
            ),
          },
          {
            label: "Type & Date",
            value: `${report.reportType} · ${report.incidentDate}`,
          },
          ...(report.reportType === "DAMAGE"
            ? [
                {
                  label: "Maintenance Type",
                  value: formatStatus(
                    report.maintenanceType ?? "CORRECTIVE",
                  ),
                },
              ]
            : []),
          ...(task
            ? [
                {
                  label: "Assigned Technician",
                  value: <UserProfileLink person={task.technician} />,
                },
              ]
            : []),
          {
            label: "Reporter",
            value: <UserProfileLink person={report.reportedBy} />,
          },
          {
            label: "Description",
            value: report.description,
            fullWidth: true,
          },
          {
            label: "Report Status",
            value: <WorkflowStatus status={report.status} />,
          },
          {
            label: "Resolution",
            value: report.resolution,
            fullWidth: true,
          },
        ]}
      />
      {active && report.reportType === "DAMAGE" && activeAssetTask && (
        <p className="text-sm text-muted-foreground">
          Open maintenance task MNT-{activeAssetTask.id}
        </p>
      )}
    </>
  );
}
