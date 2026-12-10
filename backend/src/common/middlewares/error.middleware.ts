import type { Context } from "hono";
import { ZodError } from "zod";
import { AppError } from "@/common/types";
import { sendError } from "@/common/utils/response.util";

export function errorHandler(err: Error, c: Context) {
  console.error("❌ Handled Error:", err);

  if (err instanceof AppError) {
    return sendError(c, err.details || err.message, err.statusCode, err.message);
  }

  if (err instanceof ZodError) {
    const formatted = err.format();
    return sendError(c, formatted, 422, "Validation failed");
  }

  // PostgreSQL unique constraint violation (code 23505)
  if ("code" in err && err.code === "23505") {
    return sendError(
      c,
      "A record with this unique value already exists",
      409,
      "Duplicate entry"
    );
  }

  // PostgreSQL foreign key violation (code 23503)
  if ("code" in err && err.code === "23503") {
    return sendError(
      c,
      "Referenced related record does not exist or cannot be removed",
      400,
      "Foreign key constraint violation"
    );
  }

  const errorMessage = err.message || "Internal server error";
  return sendError(
    c,
    process.env.NODE_ENV === "production" ? "Internal server error" : { message: err.message, stack: err.stack },
    500,
    errorMessage
  );
}
