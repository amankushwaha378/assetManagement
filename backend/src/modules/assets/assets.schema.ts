import { z } from "zod";
import { dateWithTodayLimit } from "@/common/utils/calendar-date.util";
import { assetStatusEnum } from "@/db/schema/enums";

const purchaseDate = dateWithTodayLimit("Purchase date", "max").optional().nullable();

// ==========================================
// LOCATIONS SCHEMAS
// ==========================================

export const createLocationSchema = z.object({
  name: z.string().trim().min(2, "Location name must be at least 2 characters").max(255),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
});

export const updateLocationSchema = createLocationSchema.partial();

// ==========================================
// CATEGORIES SCHEMAS
// ==========================================

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(255),
  description: z.string().max(500).optional(),
  parentId: z.coerce.number().int().positive().optional().nullable(),
});

export const updateCategorySchema = createCategorySchema.partial();

// ==========================================
// MODELS SCHEMAS
// ==========================================

export const createModelSchema = z.object({
  categoryId: z.coerce.number().int().positive("Category is required"),
  manufacturer: z.string().trim().min(2, "Manufacturer is required").max(255),
  modelName: z.string().trim().min(2, "Model name is required").max(255),
  description: z.string().max(500).optional(),
});

export const updateModelSchema = createModelSchema.partial();

export const listModelsQuerySchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  manufacturer: z.string().optional(),
  search: z.string().optional(),
});

// ==========================================
// PHYSICAL ASSETS SCHEMAS
// ==========================================

export const createAssetSchema = z.object({
  assetTag: z.string().min(3, "Asset tag must be at least 3 characters").max(100),
  serialNumber: z.string().min(3, "Serial number must be at least 3 characters").max(100),
  modelId: z.coerce.number().int().positive("Model is required"),
  locationId: z.coerce.number().int().positive("Location is required"),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  purchaseDate,
  purchaseCost: z.coerce.number().min(0, "Purchase cost must be non-negative").optional().nullable(),
  warrantyExpiry: z.string().date("Invalid warranty expiry date (YYYY-MM-DD)").optional().nullable(),
  status: z.enum(["AVAILABLE", "UNDER_REPAIR"]).default("AVAILABLE"),
  condition: z
    .enum(["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"])
    .default("NEW"),
});

export const updateAssetSchema = z.object({
  locationId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  purchaseDate,
  purchaseCost: z.coerce.number().min(0).optional().nullable(),
  warrantyExpiry: z.string().date().optional().nullable(),
  status: z.enum(assetStatusEnum.enumValues).optional(),
  condition: z
    .enum(["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"])
    .optional(),
  retirementNotes: z.string().trim().max(1000).optional(),
});

export const listAssetsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  search: z.string().optional(),
  status: z.enum(assetStatusEnum.enumValues).optional(),
  condition: z
    .enum(["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"])
    .optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  modelId: z.coerce.number().int().positive().optional(),
  locationId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  warranty: z.enum(["ACTIVE", "EXPIRING_SOON", "EXPIRED", "NONE"]).optional(),
  sort: z.enum(["tag_asc", "tag_desc", "model_asc", "warranty_asc", "warranty_desc", "status_asc"]).optional(),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateModelInput = z.infer<typeof createModelSchema>;
export type UpdateModelInput = z.infer<typeof updateModelSchema>;
export type ListModelsQuery = z.infer<typeof listModelsQuerySchema>;
export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type ListAssetsQuery = z.infer<typeof listAssetsQuerySchema>;
