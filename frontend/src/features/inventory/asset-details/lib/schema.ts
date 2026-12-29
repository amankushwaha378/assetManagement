import { z } from "zod";
import { registration } from "../../lib/inventory.schema";

export const editAssetSchema = registration
  .pick({ condition: true, purchaseCost: true, warrantyExpiry: true })
  .extend({ purchaseDate: z.union([z.literal(""), z.iso.date()]) });

export type EditAssetValues = z.infer<typeof editAssetSchema>;
