import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
} from "drizzle-orm/pg-core";
import { transferStatusEnum } from "./enums";
import { users, departments } from "./org";
import { assets, locations } from "./assets";

export const assetTransfers = pgTable("asset_transfers", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id")
    .notNull()
    .references(() => assets.id),
  fromDepartmentId: integer("from_department_id")
    .notNull()
    .references(() => departments.id),
  toDepartmentId: integer("to_department_id")
    .notNull()
    .references(() => departments.id),
  fromLocationId: integer("from_location_id")
    .notNull()
    .references(() => locations.id),
  toLocationId: integer("to_location_id")
    .notNull()
    .references(() => locations.id),
  initiatedBy: integer("initiated_by")
    .notNull()
    .references(() => users.id),
  transferReason: text("transfer_reason").notNull(),
  status: transferStatusEnum("status").default("PENDING").notNull(),
  receivedBy: integer("received_by").references(() => users.id),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
