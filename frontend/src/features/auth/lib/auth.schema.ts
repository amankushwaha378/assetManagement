import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid work email address."),
  password: z.string().min(6, "Enter at least six characters."),
});

export type LoginValues = z.infer<typeof loginSchema>;
export const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(6, "Enter at least six characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine(
    ({ currentPassword, newPassword }) => currentPassword !== newPassword,
    {
      path: ["newPassword"],
      message: "Choose a different password.",
    },
  )
  .refine(
    ({ newPassword, confirmPassword }) => newPassword === confirmPassword,
    {
      path: ["confirmPassword"],
      message: "The passwords do not match.",
    },
  );

export type PasswordFields = z.infer<typeof passwordSchema>;
