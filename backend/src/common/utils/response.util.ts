import type { Context } from "hono";
import type { ZodError } from "zod";

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string | Record<string, any>;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export function sendSuccess<T>(
  c: Context,
  data: T,
  message?: string,
  status: 200 | 201 = 200,
  meta?: ApiResponse["meta"],
): Response {
  const payload: ApiResponse<T> = {
    success: true,
    ...(message ? { message } : {}),
    data,
    ...(meta ? { meta } : {}),
  };
  return c.json(payload, status) as unknown as Response;
}

export function sendError(
  c: Context,
  error: string | Record<string, any>,
  status: 400 | 401 | 403 | 404 | 409 | 422 | 500 | 503 = 400,
  message?: string,
): Response {
  const payload: ApiResponse = {
    success: false,
    message:
      message || (typeof error === "string" ? error : "An error occurred"),
    ...(typeof error === "object" ? { error } : {}),
  };
  return c.json(payload, status) as unknown as Response;
}

export function sendValidationError(
  c: Context,
  error: ZodError,
  status: 400 | 422,
  message = error.issues[0]?.message || "Validation failed",
) {
  return c.json(
    {
      success: false,
      message,
      errors: error.issues.map(({ code, path, message }) => ({
        code,
        path,
        message,
      })),
    },
    status,
  );
}
