import { randomBytes } from "node:crypto";
import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters long");

export function hashPassword(password: string) {
  return Bun.password.hash(password, { algorithm: "argon2id" });
}

export function generateTemporaryPassword() {
  return randomBytes(24).toString("base64url");
}
