import crypto from "crypto";
import { env } from "@/config/env";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // Standard 96-bit IV for GCM

function getEncryptionKey(): Buffer {
  return Buffer.from(env.LICENSE_ENCRYPTION_KEY, "hex");
}

export function encryptLicenseKey(plainTextKey: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);

  let encrypted = cipher.update(plainTextKey, "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag();

  // Format: iv:authTag:ciphertext
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

export function decryptLicenseKey(encryptedPayload: string): string {
  const [ivHex, authTagHex, cipherText] = encryptedPayload.split(":");

  if (!ivHex || !authTagHex || !cipherText) {
    throw new Error("Invalid encrypted payload format");
  }

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), iv);

  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(cipherText, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}

export function generateKeyPreview(fullKey: string): string {
  const trimmed = fullKey.trim();
  if (trimmed.length <= 4) {
    return "••••";
  }
  const lastFour = trimmed.slice(-4);
  return `••••-••••-${lastFour}`;
}
