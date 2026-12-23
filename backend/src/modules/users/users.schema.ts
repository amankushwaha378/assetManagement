import { z } from "zod";
import { passwordSchema } from "@/common/utils/password.util";

// ========================================
// DEPARTMENTS SCHEMAS
// ========================================

export const createDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Department name must be at least 2 characters")
    .max(100),
  description: z.string().max(500).optional(),
  managerId: z.coerce
    .number()
    .int()
    .positive("Invalid manager ID")
    .optional()
    .nullable(),
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

// ========================================
// USERS SCHEMAS
// ========================================

export const createUserSchema = z.object({
  firstName: z
    .string()
    .min(2, "First name must be at least 2 characters")
    .max(100),
  lastName: z
    .string()
    .min(2, "Last name must be at least 2 characters")
    .max(100),
  email: z.string().email("Invalid email address").max(255),
  password: passwordSchema,
  departmentId: z.coerce
    .number()
    .int()
    .positive("Invalid department ID")
    .optional()
    .nullable(),
  roleIds: z
    .array(z.number().int().positive())
    .min(1, "At least one role must be assigned"),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(2).max(100).optional(),
  lastName: z.string().min(2).max(100).optional(),
  email: z.string().email().max(255).optional(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateOwnProfileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, "First name must be at least 2 characters")
      .max(100),
    lastName: z
      .string()
      .trim()
      .min(2, "Last name must be at least 2 characters")
      .max(100),
  })
  .strict();

export const updateUserRolesSchema = z.object({
  roleIds: z
    .array(z.number().int().positive())
    .min(1, "User must have at least one role"),
});

export const listUsersQuerySchema = z.object({
  sort: z.enum(["newest", "oldest", "name_asc", "name_desc"]).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  search: z.string().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  roleId: z.coerce.number().int().positive().optional(),
  roleName: z.string().trim().min(1).max(50).optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateOwnProfileInput = z.infer<typeof updateOwnProfileSchema>;
export type UpdateUserRolesInput = z.infer<typeof updateUserRolesSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
