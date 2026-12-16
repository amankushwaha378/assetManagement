import { getConnInfo } from "@hono/node-server/conninfo";
import type { HitLimitOptions } from "@joint-ops/hitlimit-bun";
import { hitlimit } from "@joint-ops/hitlimit-bun/hono";
import type { Context } from "hono";
import { matchedRoutes } from "hono/route";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { env } from "@/config/env";
import { rateLimitStore } from "@/common/services/rate-limit-store";
import { AppError } from "@/common/types";

const trustedProxies = new Set(env.RATE_LIMIT_TRUSTED_PROXIES.map(normalizeIp));
const limiterOptions = {
  store: rateLimitStore,
  headers: { standard: false, legacy: false, retryAfter: true },
  response: () => ({ success: false, message: "Too many requests. Please try again later." }),
  onStoreError: (_error, c) => {
    c.header("Retry-After", "5");
    c.header("Cache-Control", "no-store");
    throw new AppError("Request limits temporarily unavailable. Please try again shortly.", 503);
  },
} satisfies HitLimitOptions<Context>;

type RateLimitPolicy = { limit: number; windowSeconds: number };

function normalizeIp(address: string) {
  const mapped = address.toLowerCase().replace(/%.*$/, "").replace(/^::ffff:(?=\d+\.)/, "");
  return isIP(mapped) === 6 ? new URL(`http://[${mapped}]`).hostname.slice(1, -1) : mapped;
}

function clientAddress(c: Context) {
  let peer: string | undefined;
  try {
    peer = getConnInfo(c).remote.address;
  } catch {
    // In-process requests may have no socket information.
  }
  const address = peer ? normalizeIp(peer) : "unknown";
  if (!trustedProxies.has(address)) return address;

  // A trusted proxy must append the actual client IP or overwrite this header.
  const forwarded = c.req.header("X-Forwarded-For")?.split(",").at(-1)?.trim();
  return forwarded && isIP(forwarded) ? normalizeIp(forwarded) : address;
}

function routeKey(c: Context) {
  const method = c.req.method === "HEAD" ? "GET" : c.req.method;
  const route = matchedRoutes(c).find((match) => match.method === method);
  return route && `${method} ${route.path}`;
}

function rateLimitKey(bucket: string, subject: string) {
  const identity = createHmac("sha256", env.JWT_SECRET).update(subject).digest("hex");
  return `${bucket}:${identity}`;
}

export function limitBySubject(
  policy: RateLimitPolicy,
  subject: (c: Context) => string | Promise<string>,
  bucket?: string,
) {
  return hitlimit({
    ...limiterOptions,
    limit: policy.limit,
    window: policy.windowSeconds * 1_000,
    skip: (c) => !bucket && !routeKey(c),
    key: async (c) => rateLimitKey(bucket ?? routeKey(c) ?? "", await subject(c)),
  });
}

export function limitByIp(policy: RateLimitPolicy, bucket?: string) {
  return limitBySubject(policy, (c) => `ip:${clientAddress(c)}`, bucket);
}

function authenticatedSubject(c: Context) {
  return `user:${c.get("user").id}`;
}

export function limitByUser(policy: RateLimitPolicy) {
  return limitBySubject(policy, authenticatedSubject);
}

const protectedPolicies = {
  "POST /api/v1/users": { limit: 10, window: "1m" },
  "POST /api/v1/users/:id/reset-password": { limit: 5, window: "15m" },
  "PUT /api/v1/users/:id/roles": { limit: 10, window: "5m" },
  "PUT /api/v1/users/:id": { limit: 15, window: "1m" },
  "PUT /api/v1/admin/receipt-policy": { limit: 5, window: "15m" },
  "POST /api/v1/assignments/:id/receipt/resend": { limit: 5, window: "15m" },
  "POST /api/v1/assignments/:id/receipt/sign": { limit: 10, window: "1m" },
  "POST /api/v1/licenses/:id/reveal-key": { limit: 10, window: "5m" },
  "GET /api/v1/reports/:report": { limit: 15, window: "1m" },
  "GET /api/v1/reports/analytics/:view": { limit: 30, window: "1m" },
  "GET /api/v1/reports/overview": { limit: 30, window: "1m" },
};

export const limitProtectedRoute = hitlimit({
  ...limiterOptions,
  limit: 30,
  window: "1m",
  tiers: { ...protectedPolicies, read: { limit: 120 } },
  tier: (c) => {
    const route = routeKey(c) ?? "";
    if (Object.hasOwn(protectedPolicies, route)) return route;
    return route.startsWith("GET ") ? "read" : "write";
  },
  skip: (c) => !routeKey(c),
  key: (c) => rateLimitKey(routeKey(c) ?? "", authenticatedSubject(c)),
});
