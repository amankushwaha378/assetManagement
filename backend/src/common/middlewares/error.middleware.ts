import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import { AppError } from "@/common/types";
import { sendError, sendValidationError } from "@/common/utils/response.util";

export function errorHandler(err: Error, c: Context) {
  if (err instanceof HTTPException && err.status === 400) {
    return sendError(c, err.message, 400);
  }

  if (err instanceof ZodError) {
    return sendValidationError(c, err, 422);
  }

  console.error("❌ Handled Error:", err);

  if (err instanceof AppError) {
    return sendError(c, err.details || err.message, err.statusCode, err.message);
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
