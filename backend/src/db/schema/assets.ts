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
import { assetStatusEnum, assetConditionEnum } from "./enums";
import { departments, users } from "./org";

export const locations = pgTable(
  "locations",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    address: text("address"),
    city: varchar("city", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("locations_name_normalized_uidx").on(
      sql`lower(btrim(${table.name}))`,
    ),
  ],
);

export const assetCategories = pgTable(
  "asset_categories",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("asset_categories_name_normalized_uidx").on(
      sql`lower(btrim(${table.name}))`,
    ),
  ],
);

export const assetModels = pgTable(
  "asset_models",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => assetCategories.id),
    manufacturer: varchar("manufacturer", { length: 255 }).notNull(),
    modelName: varchar("model_name", { length: 255 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("asset_models_identity_normalized_uidx").on(
      table.categoryId,
      sql`lower(btrim(${table.manufacturer}))`,
      sql`lower(btrim(${table.modelName}))`,
    ),
  ],
);

export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  assetTag: varchar("asset_tag", { length: 100 }).notNull().unique(),
  modelId: integer("model_id")
    .notNull()
    .references(() => assetModels.id),
  serialNumber: varchar("serial_number", { length: 100 }).notNull().unique(),
  purchaseDate: date("purchase_date"),
  purchaseCost: decimal("purchase_cost", { precision: 12, scale: 2 }),
  warrantyExpiry: date("warranty_expiry"),
  locationId: integer("location_id")
    .notNull()
    .references(() => locations.id),
  departmentId: integer("department_id").references(() => departments.id),
  status: assetStatusEnum("status").default("AVAILABLE").notNull(),
  condition: assetConditionEnum("condition").default("NEW").notNull(),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
