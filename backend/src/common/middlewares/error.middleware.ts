import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import postgres from "postgres";
import { AppError } from "@/common/types";
import { sendError, sendValidationError } from "@/common/utils/response.util";

const catalogConflicts: Readonly<Record<string, string>> = {
  departments_name_normalized_uidx:
    "A department with this name already exists.",
  locations_name_normalized_uidx: "A location with this name already exists.",
  asset_categories_name_normalized_uidx:
    "A category with this name already exists.",
  asset_models_identity_normalized_uidx:
    "This manufacturer and model already exist in the selected category.",
};

export function errorHandler(err: Error, c: Context) {
  if (err instanceof HTTPException && err.status === 400) {
    return sendError(c, err.message, 400);
  }

  if (err instanceof ZodError) {
    return sendValidationError(c, err, 422);
  }

  if (err instanceof AppError) {
    return sendError(
      c,
      err.details || err.message,
      err.statusCode,
      err.message,
    );
  }

  const pgError = err.cause instanceof postgres.PostgresError ? err.cause : err;
  if ("code" in pgError && pgError.code === "23505") {
    if (pgError instanceof postgres.PostgresError && pgError.constraint_name) {
      const conflict = catalogConflicts[pgError.constraint_name];
      if (conflict) return sendError(c, conflict, 409);
    }
    return sendError(
      c,
      "A record with this unique value already exists",
      409,
      "Duplicate entry",
    );
  }

  // PostgreSQL foreign key violation (code 23503)
  if ("code" in pgError && pgError.code === "23503") {
    return sendError(
      c,
      "Referenced related record does not exist or cannot be removed",
      400,
      "Foreign key constraint violation",
    );
  }

  console.error("❌ Handled Error:", err);
  const errorMessage = err.message || "Internal server error";
  return sendError(
    c,
    process.env.NODE_ENV === "production"
      ? "Internal server error"
      : { message: err.message, stack: err.stack },
    500,
    errorMessage,
  );
}
