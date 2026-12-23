import { z } from "zod";

export const assetIdParamSchema = z.object({
  id: z.coerce
    .number()
    .int("Asset ID must be a positive integer")
    .positive("Asset ID must be a positive integer")
    .max(2_147_483_647),
});

export const listAssetAuditQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export const listAuditEventsQuerySchema = z.object({
  sort: z.enum(["newest", "oldest"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  assetId: z.coerce
    .number()
    .int("Asset ID must be a positive integer")
    .positive("Asset ID must be a positive integer")
    .optional(),
  actorId: z
    .union([z.literal("system"), z.coerce.number().int().positive()])
    .optional(),
  search: z.string().trim().max(200).optional(),
  eventType: z
    .enum([
      "CREATED",
      "ASSIGNED",
      "RETURNED",
      "TRANSFERRED",
      "REPAIRED",
      "DAMAGED",
      "REPORTED_LOST",
      "STATUS_CHANGED",
      "RETIRED",
    ])
    .optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type AssetIdParam = z.infer<typeof assetIdParamSchema>;
export type ListAssetAuditQuery = z.infer<typeof listAssetAuditQuerySchema>;
export type ListAuditEventsQuery = z.infer<typeof listAuditEventsQuerySchema>;
