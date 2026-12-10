import { getConnInfo } from "@hono/node-server/conninfo";
import { zValidator } from "@hono/zod-validator";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { sendSuccess } from "@/common/utils/response.util";
import { openReceipt, signReceipt } from "./receipts.service";

const linkAccess = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export const receiptSignature = z.object({
  name: z.string().trim().min(1).max(240), accepted: z.literal(true), revision: z.string().regex(/^[a-f0-9]{64}$/),
});

export function signatureMetadata(c: Context) {
  let ip: string | null = null;
  try { ip = getConnInfo(c).remote.address ?? null; } catch { /* Some adapters do not expose a peer address. */ }
  return { ip, userAgent: c.req.header("User-Agent")?.slice(0, 500) ?? null };
}

export const publicReceiptRoutes = new Hono();
publicReceiptRoutes.use("/assignment-receipts/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});
publicReceiptRoutes.post("/assignment-receipts/open", zValidator("json", linkAccess), async (c) => {
  return sendSuccess(c, await openReceipt(c.req.valid("json")));
});
publicReceiptRoutes.post("/assignment-receipts/sign", zValidator("json", linkAccess.merge(receiptSignature)), async (c) => {
  const { token, name, revision } = c.req.valid("json");
  return sendSuccess(c, await signReceipt({ token }, { name, revision, ...signatureMetadata(c) }), "Receipt signed");
});
