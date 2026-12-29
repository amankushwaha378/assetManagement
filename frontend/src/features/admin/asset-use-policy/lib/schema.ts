import { z } from "zod";

export const policyTextLimit = 20_000;

export const policySchema = z.object({
  policyText: z.string().trim().min(1).max(policyTextLimit),
});
