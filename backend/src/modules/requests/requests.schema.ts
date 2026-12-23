import { z } from "zod";

export const createRequestSchema = z.object({
  categoryId: z.coerce.number().int().positive("Category ID is required"),
  modelId: z.coerce
    .number()
    .int()
    .positive("Invalid Model ID")
    .optional()
    .nullable(),
  reason: z
    .string()
    .trim()
    .min(5, "Reason must be at least 5 characters long")
    .max(1000),
  specifications: z.string().max(1000).optional(),
});

export const cancelRequestSchema = z.object({
  reason: z
    .string({ required_error: "Cancellation reason is required" })
    .trim()
    .min(1, "Cancellation reason is required")
    .max(1000, "Cancellation reason must be at most 1000 characters"),
});

export const reviewRequestSchema = z
  .object({
    decision: z.enum(["APPROVED", "REJECTED"], {
      errorMap: () => ({
        message: "Decision must be either APPROVED or REJECTED",
      }),
    }),
    remarks: z.string().trim().max(1000).optional(),
  })
  .superRefine(({ decision, remarks }, context) => {
    if (decision === "REJECTED" && !remarks) {
      context.addIssue({
        code: "custom",
        path: ["remarks"],
        message: "Remarks are required when rejecting a request.",
      });
    }
  });

export const listRequestsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  status: z
    .enum(["PENDING", "APPROVED", "REJECTED", "FULFILLED", "CANCELLED"])
    .optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  modelId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  requestedBy: z.coerce.number().int().positive().optional(),
  reviewQueue: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;
export type ReviewRequestInput = z.infer<typeof reviewRequestSchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
