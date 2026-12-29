import { z } from "zod";

export const departmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Department Name is required.")
    .min(2, "Enter at least 2 characters.")
    .max(100, "Enter at most 100 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Enter at most 500 characters."),
  managerId: z.string(),
});

export type DepartmentFormValues = z.infer<typeof departmentSchema>;
