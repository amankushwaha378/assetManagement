import { z } from "zod";

export const publishReceiptPolicySchema = z.object({
  expectedVersion: z.number().int().min(1).max(2147483647),
  policyText: z.string().trim().min(1).max(20000),
});

export type PublishReceiptPolicyInput = z.infer<
  typeof publishReceiptPolicySchema
>;
