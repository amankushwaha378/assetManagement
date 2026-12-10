import { z } from "zod";

export const createTransferSchema = z.object({
  assetId: z.coerce.number().positive("Asset ID must be a positive number"),
  toLocationId: z.coerce.number().positive("Target location ID must be a positive number"),
  toDepartmentId: z.coerce.number().positive("Target department ID must be a positive number"),
  transferReason: z
    .string()
    .min(5, "Transfer reason must be at least 5 characters")
    .max(1000, "Transfer reason cannot exceed 1000 characters"),
  immediateComplete: z.boolean().optional().default(true),
});

export const listTransfersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
  assetId: z.coerce.number().positive().optional(),
  fromDepartmentId: z.coerce.number().positive().optional(),
  toDepartmentId: z.coerce.number().positive().optional(),
  fromLocationId: z.coerce.number().positive().optional(),
  toLocationId: z.coerce.number().positive().optional(),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type ListTransfersQuery = z.infer<typeof listTransfersQuerySchema>;
