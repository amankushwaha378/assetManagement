import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatStatus } from "@/lib/record-format";
import { AssetIdentity, DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import { canCreateTask } from "../lib/incident-actions";
import { isOpenReport, type Report, type Staff, type Task } from "../lib/maintenance.types";
import { ReviewReport } from "./ReviewReport";
import { TechnicianAssignment } from "./TaskForms";

export function ReportDetails({
  report,
  task,
  staff,
  close,
  onCreate,
  restoreFocus,
}: {
  report?: Report;
  task?: Task;
  staff: Staff[];
  close: () => void;
  onCreate: (report: Report) => void;
  restoreFocus: () => void;
}) {
  const active = report && isOpenReport(report);
  const activeAssetTask = report?.asset.maintenanceTasks?.[0];
  const canAssign = task && task.asset.status !== "LOST";
  return (
    <Sheet
      open={Boolean(report)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close incident report details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>
            {report
              ? `${formatStatus(report.reportType)} Report`
              : "Incident Report"}
          </SheetTitle>
          <SheetDescription className="dash-mono">
            {report ? `DHR-${report.id}` : "Incident record"}
          </SheetDescription>
        </SheetHeader>
        {report && (
          <SheetBody className="@container/report-details">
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
          </SheetBody>
        )}
        {report && (active || canAssign) && (
          <SheetFooter>
            {canAssign && (
              <TechnicianAssignment
                task={task}
                staff={staff}
                secondary={active}
              />
            )}
            {canCreateTask(report) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onCreate(report)}
              >
                Create Maintenance Task
              </Button>
            )}
            {active && <ReviewReport report={report} onSaved={close} />}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
