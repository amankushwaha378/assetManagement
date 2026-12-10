import { Hono } from "hono";
import type { Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { setCookie, deleteCookie } from "hono/cookie";
import { changePasswordSchema, loginSchema } from "./auth.schema";
import { authService, sessionMaxAge } from "./auth.service";
import { passwordSetupAuth } from "@/common/middlewares/auth.middleware";
import { sendError, sendSuccess } from "@/common/utils/response.util";
import { env } from "@/config/env";
import { demoAccountsEnabled } from "./demo-accounts";

export const authRoutes = new Hono();

const authCookie = { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "Lax", path: "/" } as const;

function setSessionCookie(c: Context, token: string) {
  setCookie(c, "auth_token", token, { ...authCookie, maxAge: sessionMaxAge });
}

authRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

if (demoAccountsEnabled) {
  authRoutes.get("/demo-accounts", async (c) => {
    return sendSuccess(c, await authService.listDemoAccounts());
  });
}

// POST /api/v1/auth/login
authRoutes.post("/login", zValidator("json", loginSchema, (result, c) => {
  if (!result.success) return sendError(c, "Enter a valid email and password", 400);
}), async (c) => {
  const data = c.req.valid("json");
  const result = await authService.login(data);

  setSessionCookie(c, result.token);

  return sendSuccess(c, result, "Logged in successfully");
});

// POST /api/v1/auth/logout
authRoutes.post("/logout", (c) => {
  deleteCookie(c, "auth_token", authCookie);
  return sendSuccess(c, null, "Logged out successfully");
});

// GET /api/v1/auth/me
authRoutes.get("/me", passwordSetupAuth, (c) => {
  const user = c.get("user");
  return sendSuccess(c, { ...user, sessionVersion: c.get("sessionVersion") });
});

authRoutes.post("/change-password", passwordSetupAuth, zValidator("json", changePasswordSchema, (result, c) => {
  if (!result.success) return sendError(c, result.error.issues[0]?.message ?? "Invalid password", 400);
}), async (c) => {
  const token = await authService.changePassword(c.get("user"), c.get("sessionVersion"), c.req.valid("json"));
  setSessionCookie(c, token);
  return sendSuccess(c, null, "Password updated");
});
