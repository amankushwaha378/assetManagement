import {
  pgTable,
  serial,
  text,
  timestamp,
  date,
  decimal,
  integer,
} from "drizzle-orm/pg-core";
import {
  damageReportTypeEnum,
  damageReportStatusEnum,
  maintenanceTypeEnum,
  maintenanceStatusEnum,
} from "./enums";
import { users } from "./org";
import { assets } from "./assets";

export const damageReports = pgTable("damage_reports", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id")
    .notNull()
    .references(() => assets.id),
  reportedBy: integer("reported_by")
    .notNull()
    .references(() => users.id),
  reportType: damageReportTypeEnum("report_type").notNull(),
  maintenanceType: maintenanceTypeEnum("maintenance_type"),
  description: text("description").notNull(),
  incidentDate: date("incident_date").notNull(),
  status: damageReportStatusEnum("status").default("PENDING").notNull(),
  reviewedBy: integer("reviewed_by").references(() => users.id),
  resolution: text("resolution"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const maintenanceTasks = pgTable("maintenance_tasks", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id")
    .notNull()
    .references(() => assets.id),
  damageReportId: integer("damage_report_id").references(
    () => damageReports.id,
  ),
  technicianId: integer("technician_id").references(() => users.id),
  assignedBy: integer("assigned_by")
    .notNull()
    .references(() => users.id),
  maintenanceType: maintenanceTypeEnum("maintenance_type").notNull(),
  description: text("description").notNull(),
  status: maintenanceStatusEnum("status").default("PENDING").notNull(),
  cost: decimal("cost", { precision: 10, scale: 2 }).default("0.00").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  completionNotes: text("completion_notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
