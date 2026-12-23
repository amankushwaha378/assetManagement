import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  date,
  integer,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  returnStatusEnum,
  assetConditionEnum,
  returnOutcomeEnum,
} from "./enums";
import { users } from "./org";
import { assets } from "./assets";
import { assetRequests } from "./requests";
import { damageReports } from "./maintenance";

export const assetAssignments = pgTable(
  "asset_assignments",
  {
    id: serial("id").primaryKey(),
    assetId: integer("asset_id")
      .notNull()
      .references(() => assets.id),
    requestId: integer("request_id").references(() => assetRequests.id),
    assignedTo: integer("assigned_to")
      .notNull()
      .references(() => users.id),
    assignedBy: integer("assigned_by")
      .notNull()
      .references(() => users.id),
    assignmentReason: text("assignment_reason"),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expectedReturnDate: date("expected_return_date"),
    receiptConfirmed: boolean("receipt_confirmed").default(false).notNull(),
    receiptConfirmedAt: timestamp("receipt_confirmed_at", {
      withTimezone: true,
    }),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    lossReportId: integer("loss_report_id").references(() => damageReports.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("unique_active_assignment_idx")
      .on(table.assetId)
      .where(sql`${table.returnedAt} IS NULL`),
  ],
);

export const assetReturns = pgTable("asset_returns", {
  id: serial("id").primaryKey(),
  assignmentId: integer("assignment_id")
    .notNull()
    .references(() => assetAssignments.id),
  initiatedBy: integer("initiated_by")
    .notNull()
    .references(() => users.id),
  reason: text("reason"),
  expectedReturnDate: date("expected_return_date"),
  status: returnStatusEnum("status").default("INITIATED").notNull(),
  receivedBy: integer("received_by").references(() => users.id),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  inspectedBy: integer("inspected_by").references(() => users.id),
  inspectedAt: timestamp("inspected_at", { withTimezone: true }),
  inspectedCondition: assetConditionEnum("inspected_condition"),
  inspectionNotes: text("inspection_notes"),
  inspectionOutcome: returnOutcomeEnum("inspection_outcome"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const assignmentReceiptPolicies = pgTable(
  "assignment_receipt_policies",
  {
    version: integer("version").primaryKey(),
    policyText: text("policy_text").notNull(),
    publishedBy: integer("published_by").references(() => users.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
);

export const assignmentReceipts = pgTable("assignment_receipts", {
  assignmentId: integer("assignment_id")
    .primaryKey()
    .references(() => assetAssignments.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  recipientName: text("recipient_name").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  assetName: text("asset_name").notNull(),
  assetTag: text("asset_tag").notNull(),
  categoryName: text("category_name").notNull(),
  serialNumber: text("serial_number").notNull(),
  policyVersion: integer("policy_version").notNull(),
  policyText: text("policy_text").notNull(),
  acceptanceText: text("acceptance_text").notNull(),
  signedName: text("signed_name"),
  signedAt: timestamp("signed_at", { withTimezone: true }),
  signerIp: text("signer_ip"),
  signerUserAgent: text("signer_user_agent"),
});
