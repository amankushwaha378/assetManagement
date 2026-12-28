import { isOpenReport, isOpenTask, type Report } from "./maintenance.types";

export function canCreateTask(report: Report) {
  return (
    isOpenReport(report) &&
    report.reportType === "DAMAGE" &&
    !["LOST", "RETIRED"].includes(report.asset.status) &&
    !report.asset.maintenanceTasks?.length &&
    !report.maintenanceTasks?.some(isOpenTask)
  );
}
