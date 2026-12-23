import { z } from "zod";

export const reportNameSchema = z.object({
  report: z.enum([
    "inventory",
    "assignments",
    "maintenance",
    "departments",
    "warranty",
  ]),
});

export const analyticsNameSchema = z.object({
  view: z.enum([
    "utilization",
    "maintenance",
    "assignments",
    "damage",
    "licenses",
  ]),
});

export const reportScopeSchema = z.object({
  departmentId: z.coerce.number().int().positive().optional(),
  locationId: z.coerce.number().int().positive().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  period: z.enum(["quarter", "30d", "90d", "6m", "ytd", "12m"]).optional(),
});

export const reportQuerySchema = reportScopeSchema.extend({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(500).default(12),
});

export type ReportName = z.infer<typeof reportNameSchema>["report"];
export type ReportScope = z.infer<typeof reportScopeSchema>;
export type AnalyticsName = z.infer<typeof analyticsNameSchema>["view"];
export type ReportQuery = z.infer<typeof reportQuerySchema>;
