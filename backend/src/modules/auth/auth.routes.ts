import { Hono } from "hono";
import type { Context } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { setCookie, deleteCookie } from "hono/cookie";
import { changePasswordSchema, loginSchema } from "./auth.schema";
import { authService, sessionMaxAge } from "./auth.service";
import { passwordSetupAuth } from "@/common/middlewares/auth.middleware";
import {
  limitByIp,
  limitBySubject,
  limitByUser,
} from "@/common/middlewares/rate-limit.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { env } from "@/config/env";
import { demoAccountsEnabled } from "./demo-accounts";

export const authRoutes = new Hono();

const authCookie = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "Lax",
  path: "/",
} as const;

function setSessionCookie(c: Context, token: string) {
  setCookie(c, "auth_token", token, { ...authCookie, maxAge: sessionMaxAge });
}

authRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

if (demoAccountsEnabled) {
  authRoutes.get(
    "/demo-accounts",
    limitByIp({ limit: 20, windowSeconds: 60 }),
    async (c) => {
      return sendSuccess(c, await authService.listDemoAccounts());
    },
  );
}

// POST /api/v1/auth/login
authRoutes.post(
  "/login",
  limitByIp({ limit: 20, windowSeconds: 300 }),
  zValidator("json", loginSchema, "Enter a valid email and password"),
  limitBySubject({ limit: 5, windowSeconds: 300 }, async (c) => {
    const { email } = await c.req.json<{ email: string }>();
    return `account:${email.toLowerCase()}`;
  }),
  async (c) => {
    const data = c.req.valid("json");
    const { token, user } = await authService.login(data);
    setSessionCookie(c, token);
    return sendSuccess(c, { user }, "Logged in successfully");
  },
);

// POST /api/v1/auth/logout
authRoutes.post(
  "/logout",
  limitByIp({ limit: 120, windowSeconds: 60 }),
  (c) => {
    deleteCookie(c, "auth_token", authCookie);
    return sendSuccess(c, null, "Logged out successfully");
  },
);

// GET /api/v1/auth/me
authRoutes.get(
  "/me",
  limitByIp({ limit: 120, windowSeconds: 60 }),
  passwordSetupAuth,
  (c) => {
    const user = c.get("user");
    return sendSuccess(c, { ...user, sessionVersion: c.get("sessionVersion") });
  },
);

authRoutes.post(
  "/change-password",
  limitByIp({ limit: 20, windowSeconds: 300 }),
  passwordSetupAuth,
  limitByUser({ limit: 5, windowSeconds: 900 }),
  zValidator("json", changePasswordSchema),
  async (c) => {
    const token = await authService.changePassword(
      c.get("user"),
      c.get("sessionVersion"),
      c.req.valid("json"),
    );
    setSessionCookie(c, token);
    return sendSuccess(c, null, "Password updated");
  },
);
