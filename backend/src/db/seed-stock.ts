import { randomBytes } from "node:crypto";
import { and, asc, count, eq, isNull, notExists, sql } from "drizzle-orm";
import { env } from "@/config/env";
import { db } from "./index";
import { ensureInventorySite } from "./inventory-site";
import {
  assetAssignments,
  assetHistory,
  assetModels,
  assets,
  assetTransfers,
  departments,
} from "./schema";

const targetPerModel = 10;

export async function seedStock() {
  const { hostname } = new URL(env.DATABASE_URL);
  if (
    env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  ) {
    throw new Error("Stock seeding requires a local development database.");
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(780194222)`);

    const inCustody = tx
      .select({ id: assetAssignments.id })
      .from(assetAssignments)
      .where(
        and(
          eq(assetAssignments.assetId, assets.id),
          isNull(assetAssignments.returnedAt),
        ),
      );
    const inTransfer = tx
      .select({ id: assetTransfers.id })
      .from(assetTransfers)
      .where(
        and(
          eq(assetTransfers.assetId, assets.id),
          eq(assetTransfers.status, "PENDING"),
        ),
      );
    const stock = await tx
      .select({ modelId: assetModels.id, available: count(assets.id) })
      .from(assetModels)
      .leftJoin(
        assets,
        and(
          eq(assets.modelId, assetModels.id),
          eq(assets.status, "AVAILABLE"),
          notExists(inCustody),
          notExists(inTransfer),
        ),
      )
      .groupBy(assetModels.id);

    if (!stock.length)
      throw new Error(
        "No asset models found. Run bun run db:seed:demo or add models before stocking inventory.",
      );
    const shortages = stock.filter(
      ({ available }) => available < targetPerModel,
    );
    if (!shortages.length) return { inserted: 0, models: stock.length };

    const location = await ensureInventorySite(tx);
    const department =
      (await tx.query.departments.findFirst({
        where: eq(departments.name, "Information Technology"),
        columns: { id: true },
      })) ??
      (await tx.query.departments.findFirst({
        orderBy: asc(departments.id),
        columns: { id: true },
      })) ??
      (
        await tx
          .insert(departments)
          .values({ name: "Test Stock" })
          .returning({ id: departments.id })
      )[0];
    if (!department)
      throw new Error("Could not establish a department for test stock.");

    let inserted = 0;
    for (const { modelId, available } of shortages) {
      const rows = await tx
        .insert(assets)
        .values(
          Array.from({ length: targetPerModel - available }, () => {
            const code = `${modelId}-${randomBytes(6).toString("hex").toUpperCase()}`;
            return {
              assetTag: `TEST-STOCK-${code}`,
              serialNumber: `TEST-SN-${code}`,
              modelId,
              locationId: location.id,
              departmentId: department.id,
              status: "AVAILABLE" as const,
              condition: "NEW" as const,
            };
          }),
        )
        .returning({ id: assets.id, assetTag: assets.assetTag });
      await tx.insert(assetHistory).values(
        rows.map(({ id, assetTag }) => ({
          assetId: id,
          eventType: "CREATED" as const,
          description: `${assetTag} registered as test stock.`,
          newValue: JSON.stringify({
            status: "AVAILABLE",
            condition: "NEW",
            locationId: location.id,
          }),
        })),
      );
      inserted += rows.length;
    }
    return { inserted, models: stock.length };
  });
}

export function logStockSeed({
  inserted,
  models,
}: Awaited<ReturnType<typeof seedStock>>) {
  console.log(
    `Inserted ${inserted} test assets. All ${models} models have at least ${targetPerModel} available assets.`,
  );
}

if (import.meta.main) {
  seedStock()
    .then((result) => {
      logStockSeed(result);
      process.exit(0);
    })
    .catch((error: unknown) => {
      console.error(
        "Stock seed failed.",
        error instanceof Error ? error.message.split("\n")[0] : "Unknown error",
      );
      process.exit(1);
    });
}
