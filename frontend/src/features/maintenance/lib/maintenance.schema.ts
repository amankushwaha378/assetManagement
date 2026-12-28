import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { isOpenTask, type Report } from "./maintenance.types";

const required = (label: string) => z.string().trim().min(1, label + " is required.");
const notes = (label: string, minimum: number) =>
  required(label)
    .min(minimum, "Enter at least " + minimum + " characters.")
    .max(1000, "Enter at most 1000 characters.");

export function createTaskSchema(fromReport: boolean) {
  return z.object({
    assetId: fromReport ? z.string() : required("Asset"),
    maintenanceType: required("Maintenance Type"),
    technicianId: z.string().trim(),
    damageReportId: z.string().trim(),
    description: notes("Description", 5),
  });
}

export const technicianSchema = z.object({ technicianId: required("Technician") });

export const completionSchema = z.object({
  cost: z.string().trim().refine(
    (value) => !value || (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter a nonnegative number.",
  ),
  completionNotes: notes("Completion Notes", 3),
  resultingCondition: required("Resulting Condition"),
});

export function incidentSchema(hasAsset: boolean) {
  return z.object({
    assetId: hasAsset ? z.string() : required("Asset"),
    reportType: required("Report Type"),
    maintenanceType: z.string().trim(),
    incidentDate: required("Incident Date").pipe(dateWithTodayLimit("Incident Date", "max")),
    description: notes("Description", 5),
  }).superRefine((values, context) => {
    if (values.reportType === "DAMAGE" && !values.maintenanceType) {
      context.addIssue({
        code: "custom",
        path: ["maintenanceType"],
        message: "Maintenance Type is required.",
      });
    }
  });
}

export function needsVerifiedCondition(report: Report, status: string) {
  return report.reportType === "DAMAGE" &&
    status === "RESOLVED" &&
    !report.maintenanceTasks?.some(isOpenTask);
}

export function reviewSchema(report: Report) {
  return z.object({
    status: required("Report Status"),
    resolution: notes("Resolution", 3),
    verifiedCondition: z.string().trim(),
  }).superRefine((values, context) => {
    if (needsVerifiedCondition(report, values.status) && !values.verifiedCondition) {
      context.addIssue({
        code: "custom",
        path: ["verifiedCondition"],
        message: "Verified Asset Condition is required.",
      });
    }
  });
}
