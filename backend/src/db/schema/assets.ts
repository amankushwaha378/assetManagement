import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  date,
  decimal,
  integer,
} from "drizzle-orm/pg-core";
import { assetStatusEnum, assetConditionEnum } from "./enums";
import { departments, users } from "./org";

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const assetCategories = pgTable("asset_categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  parentId: integer("parent_id").references((): any => assetCategories.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const assetModels = pgTable("asset_models", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => assetCategories.id),
  manufacturer: varchar("manufacturer", { length: 255 }).notNull(),
  modelName: varchar("model_name", { length: 255 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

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
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
