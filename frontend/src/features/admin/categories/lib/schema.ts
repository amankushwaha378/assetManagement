import { z } from "zod";

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category Name is required.")
    .min(2, "Enter at least 2 characters.")
    .max(255, "Enter at most 255 characters."),
  description: z.string().trim().max(500, "Enter at most 500 characters."),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
