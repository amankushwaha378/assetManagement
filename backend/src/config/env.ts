import { isIP } from "node:net";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  CLIENT_URL: z.string().default("http://localhost:5173"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Background jobs and Redis
  ENABLE_BACKGROUND_JOBS: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  REDIS_HOST: z.string().default("localhost"),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional().default(""),
  RATE_LIMIT_TRUSTED_PROXIES: z.string().default("").transform((value) =>
    value.split(",").map((address) => address.trim()).filter(Boolean),
  ).refine((addresses) => addresses.every((address) => isIP(address) !== 0), {
    message: "Provide a comma-separated list of proxy IP addresses",
  }),

  // Auth
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  JWT_EXPIRES_IN: z.string().default("7d"),

  // Assignment receipt email
  RESEND_API_KEY: z.string().optional(),
  RECEIPT_EMAIL_FROM: z.string().optional(),
  RECEIPT_SIGNING_ORIGIN: z.string().url().optional(),
  RECEIPT_SUPPORT_EMAIL: z.string().email().optional(),

  // Security (AES-256-GCM)
  LICENSE_ENCRYPTION_KEY: z.string().length(64, "LICENSE_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)"),

  // MinIO / S3
  MINIO_ENDPOINT: z.string().default("localhost"),
  MINIO_PORT: z.coerce.number().default(9000),
  MINIO_USE_SSL: z.string().transform((val) => val === "true").default("false"),
  MINIO_ACCESS_KEY: z.string().default("minioadmin"),
  MINIO_SECRET_KEY: z.string().default("minioadmin"),
  MINIO_BUCKET_NAME: z.string().default("asset-management"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("❌ Invalid environment variables:", JSON.stringify(parsedEnv.error.format(), null, 2));
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = typeof env;
