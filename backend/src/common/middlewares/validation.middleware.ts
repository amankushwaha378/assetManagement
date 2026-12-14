import { zValidator as honoZValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodTypeAny } from "zod";
import { sendValidationError } from "@/common/utils/response.util";

export function zValidator<Schema extends ZodTypeAny, Target extends keyof ValidationTargets>(
  target: Target,
  schema: Schema,
  message?: string,
) {
  return honoZValidator(target, schema, (result, c) => {
    if (!result.success) {
      return sendValidationError(c, result.error, 400, message);
    }
  });
}
