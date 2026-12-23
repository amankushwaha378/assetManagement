import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { sign } from "hono/jwt";

// Run against a migrated, seeded verification database with Bun.
const databaseUrl = process.env.ASSETFLOW_TEST_DATABASE_URL;
if (!databaseUrl)
  throw new Error(
    "Set ASSETFLOW_TEST_DATABASE_URL to a verification database.",
  );
process.env.DATABASE_URL = databaseUrl;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.LICENSE_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const { app } = await import("@/app");
const { db } = await import("@/db");
const { authAuditEvents, userRoles, users } = await import("@/db/schema");
const { generateTemporaryPassword, hashPassword } =
  await import("@/common/utils/password.util");
const roleRecords = await db.query.roles.findMany();
const roleId = (name: string) => {
  const role = roleRecords.find((record) => record.name === name);
  assert.ok(role, `Seed the ${name} role in the verification database`);
  return role.id;
};
const fixtureIds: number[] = [];
const suffix = crypto.randomUUID();
type Session = { mustChangePassword: boolean };
type Login = { user: Session };

async function call<T = unknown>(
  path: string,
  status: number,
  options: {
    cookie?: string;
    token?: string;
    body?: object;
    method?: string;
  } = {},
) {
  const response = await app.request(`/api/v1${path}`, {
    method: options.method ?? (options.body ? "POST" : "GET"),
    headers: {
      ...(options.cookie ? { Cookie: options.cookie } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  assert.equal(
    response.status,
    status,
    `${options.method ?? (options.body ? "POST" : "GET")} ${path}`,
  );
  const payload = (await response.json()) as {
    data: T;
    error?: { code?: string };
  };
  const setCookie = response.headers.get("set-cookie");
  const cookie = setCookie?.split(";")[0];
  if (path === "/auth/login" && status === 200) {
    assert.match(setCookie ?? "", /^auth_token=.+;.*\bHttpOnly\b/i);
    assert.deepEqual(Object.keys(payload.data as Login), ["user"]);
  }
  return {
    payload,
    cookie,
    noStore: response.headers.get("cache-control") === "no-store",
  };
}

async function fixture(role: string) {
  const email = `${role.toLowerCase()}-${suffix}@example.test`;
  const password = generateTemporaryPassword();
  const [user] = await db
    .insert(users)
    .values({
      firstName: "Test",
      lastName: role,
      email,
      passwordHash: await hashPassword(password),
    })
    .returning({ id: users.id });
  assert.ok(user);
  fixtureIds.push(user.id);
  await db.insert(userRoles).values({ userId: user.id, roleId: roleId(role) });
  return { id: user.id, email, password };
}

try {
  const admin = await fixture("ADMIN");
  const manager = await fixture("ASSET_MANAGER");
  const adminLogin = await call<Login>("/auth/login", 200, {
    body: { email: admin.email, password: admin.password },
  });
  assert.equal(adminLogin.payload.data.user.mustChangePassword, false);
  assert.ok(adminLogin.cookie);
  const legacyAdmin = await sign(
    { userId: admin.id, exp: Math.floor(Date.now() / 1000) + 120 },
    process.env.JWT_SECRET,
    "HS256",
  );
  await call("/auth/me", 200, { token: legacyAdmin });
  const managerLogin = await call("/auth/login", 200, {
    body: { email: manager.email, password: manager.password },
  });
  assert.ok(managerLogin.cookie);
  const email = `employee-${suffix}@example.test`;
  const password = generateTemporaryPassword();
  const userInput = {
    firstName: "Test",
    lastName: "Employee",
    email,
    password,
    roleIds: [roleId("EMPLOYEE")],
  };

  await call("/users", 403, {
    cookie: managerLogin.cookie,
    body: { ...userInput, roleIds: [roleId("ADMIN")] },
  });
  const created = await call<Session & { id: number }>("/users", 201, {
    cookie: adminLogin.cookie,
    body: userInput,
  });
  const userId: number = created.payload.data.id;
  fixtureIds.push(userId);
  assert.equal(created.payload.data.mustChangePassword, true);
  assert.ok(!JSON.stringify(created.payload).includes(password));

  const firstLogin = await call<Login>("/auth/login", 200, {
    body: { email, password },
  });
  assert.equal(firstLogin.payload.data.user.mustChangePassword, true);
  assert.ok(firstLogin.cookie);
  const firstSession = { cookie: firstLogin.cookie };
  const limited = await call<Session>("/auth/me", 200, firstSession);
  assert.equal(limited.payload.data.mustChangePassword, true);
  const blocked = await call("/assets", 403, firstSession);
  assert.equal(blocked.payload.error?.code, "PASSWORD_CHANGE_REQUIRED");
  await call("/users/me", 403, firstSession);
  await call(`/users/${admin.id}/reset-password`, 403, {
    ...firstSession,
    method: "POST",
  });
  await call("/auth/logout", 200, { ...firstSession, method: "POST" });
  await call("/auth/change-password", 400, {
    ...firstSession,
    body: { currentPassword: password, newPassword: password },
  });
  await call("/auth/change-password", 400, {
    ...firstSession,
    body: { currentPassword: password, newPassword: "short" },
  });
  const newPassword = generateTemporaryPassword();
  await call("/auth/change-password", 400, {
    cookie: managerLogin.cookie,
    body: { currentPassword: "wrong password", newPassword },
  });
  const changed = await call("/auth/change-password", 200, {
    ...firstSession,
    body: { currentPassword: password, newPassword },
  });
  assert.ok(changed.cookie);
  await call("/auth/me", 401, firstSession);
  await call("/assets", 401, firstSession);
  const full = await call<Session>("/auth/me", 200, { cookie: changed.cookie });
  assert.equal(full.payload.data.mustChangePassword, false);
  await call("/users/me", 200, { cookie: changed.cookie });
  await call("/auth/login", 401, { body: { email, password } });
  const regularLogin = await call<Login>("/auth/login", 200, {
    body: { email, password: newPassword },
  });
  assert.equal(regularLogin.payload.data.user.mustChangePassword, false);

  const resetPath = `/users/${userId}/reset-password`;
  await call(resetPath, 401, { method: "POST" });
  await call(resetPath, 403, { cookie: changed.cookie, method: "POST" });
  await call(resetPath, 403, { cookie: managerLogin.cookie, method: "POST" });
  const reset = await call<{ temporaryPassword: string }>(resetPath, 200, {
    cookie: adminLogin.cookie,
    method: "POST",
  });
  assert.ok(reset.noStore);
  const temporaryPassword: string = reset.payload.data.temporaryPassword;
  assert.ok(/^[A-Za-z0-9_-]{32}$/.test(temporaryPassword));
  await call("/auth/me", 401, { cookie: changed.cookie });
  assert.ok(regularLogin.cookie);
  await call("/users/me", 401, { cookie: regularLogin.cookie });
  const legacyToken = await sign(
    { userId, exp: Math.floor(Date.now() / 1000) + 120 },
    process.env.JWT_SECRET,
    "HS256",
  );
  await call("/auth/me", 401, { token: legacyToken });
  await call("/auth/login", 401, { body: { email, password: newPassword } });
  const resetLogin = await call<Login>("/auth/login", 200, {
    body: { email, password: temporaryPassword },
  });
  assert.ok(resetLogin.cookie);
  assert.equal(resetLogin.payload.data.user.mustChangePassword, true);
  await call("/users/me", 403, { cookie: resetLogin.cookie });

  const stored = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  assert.ok(stored);
  assert.ok(stored.passwordHash.startsWith("$argon2id$"));
  assert.ok(await Bun.password.verify(temporaryPassword, stored.passwordHash));
  const finalPassword = generateTemporaryPassword();
  const afterReset = await call("/auth/change-password", 200, {
    cookie: resetLogin.cookie,
    body: { currentPassword: temporaryPassword, newPassword: finalPassword },
  });
  const voluntary = await call("/auth/change-password", 200, {
    cookie: afterReset.cookie,
    body: {
      currentPassword: finalPassword,
      newPassword: generateTemporaryPassword(),
    },
  });
  await call("/auth/me", 401, { cookie: afterReset.cookie });
  await call("/users/me", 200, { cookie: voluntary.cookie });
  const events = await db
    .select()
    .from(authAuditEvents)
    .where(eq(authAuditEvents.userId, userId))
    .orderBy(authAuditEvents.id);
  assert.deepEqual(
    events.map(({ eventType, actorId }) => [eventType, actorId]),
    [
      ["PASSWORD_CHANGED", userId],
      ["PASSWORD_RESET", admin.id],
      ["PASSWORD_CHANGED", userId],
      ["PASSWORD_CHANGED", userId],
    ],
  );
  console.log(
    "Password lifecycle verified via login, session guards, credential rotation, RBAC, and audit events.",
  );
} finally {
  if (fixtureIds.length) {
    await db
      .delete(authAuditEvents)
      .where(inArray(authAuditEvents.userId, fixtureIds));
    await db.delete(users).where(inArray(users.id, fixtureIds));
  }
}
process.exit(0);
