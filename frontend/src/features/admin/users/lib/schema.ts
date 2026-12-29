import { z } from "zod";

export const createUserSchema = z.object({
  firstName: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  lastName: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  email: z.string().trim().max(255).pipe(z.email("Enter a valid email address.")),
  departmentId: z.string().refine(
    (value) => value === "" || value === "none" || /^[1-9]\d*$/.test(value),
    "Select a department.",
  ),
  password: z.string().min(6, "Enter at least 6 characters."),
  roleIds: z.string().regex(/^[1-9]\d*(,[1-9]\d*)*$/, "Select at least one role."),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;
