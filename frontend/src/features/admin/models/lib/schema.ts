import { z } from "zod";

export const modelSchema = z.object({
  manufacturer: z.string().trim().min(2, "Enter at least 2 characters.").max(255),
  categoryId: z.string().refine(
    (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0,
    "Select an asset category.",
  ),
  modelName: z.string().trim().min(2, "Enter at least 2 characters.").max(255),
  description: z.string().trim().max(500, "Enter at most 500 characters."),
});

export type ModelFormValues = z.infer<typeof modelSchema>;
