import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  date,
  decimal,
  integer,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./org";

export const softwareLicenses = pgTable("software_licenses", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  vendor: varchar("vendor", { length: 255 }).notNull(),
  encryptedLicenseKey: text("encrypted_license_key").notNull(),
  licenseKeyPreview: varchar("license_key_preview", { length: 50 }).notNull(),
  totalSeats: integer("total_seats").notNull(),
  seatsUsed: integer("seats_used").default(0).notNull(),
  purchaseDate: date("purchase_date"),
  expiryDate: date("expiry_date"),
  cost: decimal("cost", { precision: 12, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const softwareAssignments = pgTable(
  "software_assignments",
  {
    id: serial("id").primaryKey(),
    softwareLicenseId: integer("software_license_id")
      .notNull()
      .references(() => softwareLicenses.id),
    assignedTo: integer("assigned_to")
      .notNull()
      .references(() => users.id),
    assignedBy: integer("assigned_by")
      .notNull()
      .references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("unique_active_software_assignment_idx")
      .on(table.softwareLicenseId, table.assignedTo)
      .where(sql`${table.revokedAt} IS NULL`),
  ],
);

export const softwareLicenseKeyReveals = pgTable(
  "software_license_key_reveals",
  {
    id: serial("id").primaryKey(),
    softwareLicenseId: integer("software_license_id")
      .notNull()
      .references(() => softwareLicenses.id),
    actorId: integer("actor_id")
      .notNull()
      .references(() => users.id),
    revealedAt: timestamp("revealed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
);
