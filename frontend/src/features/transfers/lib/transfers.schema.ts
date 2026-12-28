import { z } from "zod";

export const transferSchema = z.object({
  assetId: z.string().min(1, "Select a pool asset."),
  toDepartmentId: z.string().min(1, "Select a department."),
  transferReason: z.string().trim().min(5).max(1000),
});

export type CreateTransferValues = z.infer<typeof transferSchema>;
