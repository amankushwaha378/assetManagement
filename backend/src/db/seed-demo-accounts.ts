import { eq, inArray, sql } from "drizzle-orm";
import {
  demoAccounts,
  demoAccountsEnabled,
  demoPassword,
} from "@/modules/auth/demo-accounts";
import { db } from "./index";
import { departments, users, userRoles } from "./schema";

export async function seedDemoAccounts() {
  if (!demoAccountsEnabled)
    throw new Error("Demo accounts require a local development database.");

  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(780194222)`);
    const existing = await tx.query.users.findMany({
      where: inArray(
        users.email,
        demoAccounts.map(({ email }) => email),
      ),
      with: { userRoles: { with: { role: true } } },
    });

    for (const user of existing) {
      const fixture = demoAccounts.find(({ email }) => user.email === email);
      if (
        !user.isActive ||
        user.userRoles.length !== 1 ||
        user.userRoles[0]?.role.name !== fixture?.role ||
        !(await Bun.password.verify(demoPassword, user.passwordHash))
      ) {
        throw new Error(
          `Existing account ${user.email} conflicts with a demo account.`,
        );
      }
    }

    const missing = demoAccounts.filter(
      ({ email }) => !existing.some((user) => user.email === email),
    );
    if (!missing.length) return 0;

    const roleIds = new Map(
      (await tx.query.roles.findMany()).map(({ id, name }) => [name, id]),
    );
    const teamName = "Demo Accounts";
    let team = await tx.query.departments.findFirst({
      where: sql`lower(btrim(${departments.name})) = lower(${teamName})`,
    });
    if (!team)
      [team] = await tx
        .insert(departments)
        .values({ name: teamName })
        .returning();
    if (!team) throw new Error("Could not create the demo department.");

    for (const { email, firstName, lastName, role } of missing) {
      const roleId = roleIds.get(role);
      if (!roleId)
        throw new Error(`Missing role ${role}. Run bun run db:seed first.`);
      const passwordHash = await Bun.password.hash(demoPassword, {
        algorithm: "argon2id",
      });
      const [user] = await tx
        .insert(users)
        .values({
          email,
          firstName,
          lastName,
          departmentId: team.id,
          passwordHash,
        })
        .returning({ id: users.id });
      if (!user) throw new Error(`Could not create demo account ${email}.`);
      await tx.insert(userRoles).values({ userId: user.id, roleId });
      if (role === "MANAGER" && team.managerId === null) {
        await tx
          .update(departments)
          .set({ managerId: user.id })
          .where(eq(departments.id, team.id));
      }
    }
    return missing.length;
  });

  console.log(
    created
      ? `Created ${created} demo accounts.`
      : "Demo accounts already exist.",
  );
}

if (import.meta.main) {
  seedDemoAccounts()
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      console.error(
        error instanceof Error
          ? error.message.split("\n")[0]
          : "Demo account setup failed.",
      );
      process.exit(1);
    });
}
