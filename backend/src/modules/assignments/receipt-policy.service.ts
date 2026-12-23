import { desc, eq } from "drizzle-orm";
import { AppError } from "@/common/types";
import { db } from "@/db";
import { assignmentReceiptPolicies } from "@/db/schema";
import type { PublishReceiptPolicyInput } from "./receipt-policy.schema";

export async function getReceiptPolicy(
  executor: Pick<typeof db, "select"> = db,
) {
  const [current] = await executor
    .select()
    .from(assignmentReceiptPolicies)
    .orderBy(desc(assignmentReceiptPolicies.version))
    .limit(1);
  if (!current)
    throw new AppError("The asset use policy has not been initialized", 500);
  return current;
}

export function listReceiptPolicyVersions() {
  return db
    .select({
      version: assignmentReceiptPolicies.version,
      publishedAt: assignmentReceiptPolicies.publishedAt,
    })
    .from(assignmentReceiptPolicies)
    .orderBy(desc(assignmentReceiptPolicies.version));
}

export async function getReceiptPolicyVersion(version: number) {
  const [policy] = await db
    .select()
    .from(assignmentReceiptPolicies)
    .where(eq(assignmentReceiptPolicies.version, version));
  if (!policy) throw new AppError("Policy version not found", 404);
  return policy;
}

export async function publishReceiptPolicy(
  { expectedVersion, policyText }: PublishReceiptPolicyInput,
  actorId: number,
) {
  const current = await getReceiptPolicy();
  const conflict = () =>
    new AppError(
      "Someone published a newer policy. Review the current version before editing again.",
      409,
    );
  if (current.version !== expectedVersion) throw conflict();
  if (current.policyText === policyText) return current;
  if (current.version === 2147483647)
    throw new AppError("The policy version limit has been reached", 409);

  const [published] = await db
    .insert(assignmentReceiptPolicies)
    .values({ version: current.version + 1, policyText, publishedBy: actorId })
    .onConflictDoNothing({ target: assignmentReceiptPolicies.version })
    .returning();
  if (!published) throw conflict();
  return published;
}
