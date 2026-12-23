import { sql } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { db } from "./index";
import { locations } from "./schema";

export async function ensureInventorySite(
  database: Pick<typeof db, "insert" | "query">,
) {
  const name = "Main Site";
  const query = {
    where: sql`lower(btrim(${locations.name})) = lower(${name})`,
  };
  const existing = await database.query.locations.findFirst(query);
  if (existing) return existing;

  await database.insert(locations).values({ name }).onConflictDoNothing();
  const site = await database.query.locations.findFirst(query);
  if (!site) throw new AppError("Could not initialize the inventory site", 500);
  return site;
}
