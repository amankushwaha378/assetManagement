import { ClipboardCheck, UserRoundCog, Wrench } from "lucide-react";
import { formatStatus } from "@/lib/record-format";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { canCreateTask } from "../../lib/incident-actions";
import { isOpenReport, type Report, type Staff, type Task } from "../../lib/maintenance.types";
import { CreateTask, TechnicianAssignment } from "../../tasks/components/form-dialog";
import { ReviewReport } from "./form-dialog";

export function ReportRowActions({ report, task, staff, reports }: {
  report: Report;
  task: Task | undefined;
  staff: Staff[];
  reports: Report[];
}) {
  const code = "DHR-" + report.id;
  return (
    <RecordRowMenu
      recordCode={code}
      detailButtonId={"maintenance-detail-" + code}
      actions={reportActions(report, task, staff, reports)}
    />
  );
}

function reportActions(
  report: Report,
  task: Task | undefined,
  staff: Staff[],
  reports: Report[],
): RecordRowAction[] {
  const actions: RecordRowAction[] = [];
  if (isOpenReport(report))
    actions.push({
      label: "Review Report",
      icon: ClipboardCheck,
      render: (dialog) => <ReviewReport report={report} dialog={dialog} />,
    });
  if (canCreateTask(report))
    actions.push({
      label: "Create Maintenance Task",
      icon: Wrench,
      render: (dialog) => (
        <CreateTask
          staff={staff}
          reports={reports}
          fromReport={report}
          close={() => dialog.control.onOpenChange(false)}
          onCloseAutoFocus={dialog.onCloseAutoFocus}
        />
      ),
    });
  else if (isOpenReport(report) && report.reportType === "DAMAGE")
    actions.push({
      label: "Create Maintenance Task",
      icon: Wrench,
      unavailableReason: ["LOST", "RETIRED"].includes(report.asset.status)
        ? `The asset is ${formatStatus(report.asset.status).toLowerCase()}.`
        : "A maintenance task is already open for this asset.",
    });
  if (task && task.asset.status !== "LOST")
    actions.push({
      label: task.technician ? "Reassign Technician" : "Assign Technician",
      icon: UserRoundCog,
      render: (dialog) => (
        <TechnicianAssignment task={task} staff={staff} dialog={dialog} />
      ),
    });
  return actions;
}
