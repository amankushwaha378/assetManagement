import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import { assetEventTypeEnum, authEventTypeEnum } from "./enums";
import { users } from "./org";
import { assets } from "./assets";

export const authAuditEvents = pgTable("auth_audit_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  actorId: integer("actor_id")
    .notNull()
    .references(() => users.id),
  eventType: authEventTypeEnum("event_type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const assetHistory = pgTable("asset_history", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id")
    .notNull()
    .references(() => assets.id, { onDelete: "cascade" }),
  actorId: integer("actor_id").references(() => users.id),
  eventType: assetEventTypeEnum("event_type").notNull(),
  description: text("description").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
