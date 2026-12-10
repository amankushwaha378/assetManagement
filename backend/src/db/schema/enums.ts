import { pgEnum } from "drizzle-orm/pg-core";

export const dataScopeEnum = pgEnum("data_scope", [
  "ALL",
  "TEAM",
  "OWN",
  "ASSIGNED",
]);

export const assetStatusEnum = pgEnum("asset_status", [
  "AVAILABLE",
  "ASSIGNED",
  "UNDER_REPAIR",
  "RESERVED",
  "RETIRED",
  "LOST",
]);

export const assetConditionEnum = pgEnum("asset_condition", [
  "NEW",
  "GOOD",
  "FAIR",
  "DAMAGED",
  "NON_FUNCTIONAL",
]);

export const returnOutcomeEnum = pgEnum("return_outcome", [
  "AVAILABLE", "UNDER_REPAIR", "DAMAGE", "RETIRED", "LOST",
]);

export const requestStatusEnum = pgEnum("request_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "FULFILLED",
  "CANCELLED",
]);

export const approvalDecisionEnum = pgEnum("approval_decision", [
  "APPROVED",
  "REJECTED",
]);

export const returnStatusEnum = pgEnum("return_status", [
  "INITIATED",
  "RECEIVED",
  "INSPECTED",
  "COMPLETED",
  "CANCELLED",
]);

export const openReturnStatuses: (typeof returnStatusEnum.enumValues)[number][] = ["INITIATED", "RECEIVED", "INSPECTED"];

export const damageReportTypeEnum = pgEnum("damage_report_type", [
  "DAMAGE",
  "LOSS",
]);

export const damageReportStatusEnum = pgEnum("damage_report_status", [
  "PENDING",
  "UNDER_REVIEW",
  "RESOLVED",
  "REJECTED",
]);

export const maintenanceTypeEnum = pgEnum("maintenance_type", [
  "CORRECTIVE",
  "PREVENTIVE",
]);

export const maintenanceStatusEnum = pgEnum("maintenance_status", [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export const transferStatusEnum = pgEnum("transfer_status", [
  "PENDING",
  "COMPLETED",
  "CANCELLED",
]);

export const assetEventTypeEnum = pgEnum("asset_event_type", [
  "CREATED",
  "ASSIGNED",
  "RETURNED",
  "TRANSFERRED",
  "REPAIRED",
  "DAMAGED",
  "REPORTED_LOST",
  "STATUS_CHANGED",
  "RETIRED",
]);

export const authEventTypeEnum = pgEnum("auth_event_type", [
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "REQUEST",
  "APPROVAL",
  "ASSIGNMENT",
  "RETURN",
  "DAMAGE",
  "MAINTENANCE",
  "TRANSFER",
  "REMINDER",
  "SYSTEM",
]);
