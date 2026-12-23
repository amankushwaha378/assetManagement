import { getConnInfo } from "@hono/node-server/conninfo";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { limitByIp } from "@/common/middlewares/rate-limit.middleware";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { sendSuccess } from "@/common/utils/response.util";
import { openReceipt, signReceipt } from "./receipts.service";

const linkAccess = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export const receiptSignature = z.object({
  name: z.string().trim().min(1).max(240),
  accepted: z.literal(true),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
});

export function signatureMetadata(c: Context) {
  let ip: string | null = null;
  try {
    ip = getConnInfo(c).remote.address ?? null;
  } catch {
    /* Some adapters do not expose a peer address. */
  }
  return { ip, userAgent: c.req.header("User-Agent")?.slice(0, 500) ?? null };
}

export const publicReceiptRoutes = new Hono();
publicReceiptRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});
publicReceiptRoutes.post(
  "/open",
  limitByIp({ limit: 30, windowSeconds: 60 }),
  zValidator("json", linkAccess),
  async (c) => {
    return sendSuccess(c, await openReceipt(c.req.valid("json")));
  },
);
publicReceiptRoutes.post(
  "/sign",
  limitByIp({ limit: 10, windowSeconds: 60 }),
  zValidator("json", linkAccess.merge(receiptSignature)),
  async (c) => {
    const { token, name, revision } = c.req.valid("json");
    return sendSuccess(
      c,
      await signReceipt({ token }, { name, revision, ...signatureMetadata(c) }),
      "Receipt signed",
    );
  },
);
