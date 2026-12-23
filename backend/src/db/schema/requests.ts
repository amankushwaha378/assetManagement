import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import { requestStatusEnum, approvalDecisionEnum } from "./enums";
import { users } from "./org";
import { assetCategories, assetModels } from "./assets";

export const assetRequests = pgTable("asset_requests", {
  id: serial("id").primaryKey(),
  requestedBy: integer("requested_by")
    .notNull()
    .references(() => users.id),
  categoryId: integer("category_id")
    .notNull()
    .references(() => assetCategories.id),
  modelId: integer("model_id").references(() => assetModels.id),
  reason: text("reason").notNull(),
  cancellationReason: text("cancellation_reason"),
  specifications: text("specifications"),
  status: requestStatusEnum("status").default("PENDING").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const approvals = pgTable("approvals", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => assetRequests.id, { onDelete: "cascade" }),
  approverId: integer("approver_id")
    .notNull()
    .references(() => users.id),
  decision: approvalDecisionEnum("decision").notNull(),
  remarks: text("remarks"),
  decidedAt: timestamp("decided_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
