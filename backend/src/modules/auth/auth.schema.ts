import { z } from "zod";
import { passwordSchema } from "@/common/utils/password.util";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: loginSchema.shape.password,
  })
  .strict()
  .refine(
    ({ currentPassword, newPassword }) => currentPassword !== newPassword,
    {
      path: ["newPassword"],
      message: "Choose a password different from your current password",
    },
  );

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
