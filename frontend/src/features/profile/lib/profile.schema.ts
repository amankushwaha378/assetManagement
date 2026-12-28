import { z } from "zod";

export const personalSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "Enter at least two characters for your first name.")
    .max(100),
  lastName: z
    .string()
    .trim()
    .min(2, "Enter at least two characters for your last name.")
    .max(100),
});
export type PersonalInfo = z.infer<typeof personalSchema>;
