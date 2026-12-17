import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  assetAssignments,
  assetHistory,
  assignmentReceipts,
  users,
} from "@/db/schema";
import { AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { getReceiptPolicy } from "./receipt-policy.service";

const acceptanceText =
  "I confirm that I received the equipment listed above and accept the company asset use policy.";
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Receipt = typeof assignmentReceipts.$inferSelect;
type ReceiptAccess =
  | { token: string }
  | { assignmentId: number; userId: number };
type Signature = {
  name: string;
  revision: string;
  ip: string | null;
  userAgent: string | null;
};
const receiptRevision = (receipt: Receipt) =>
  hashToken(`receipt:${receipt.tokenHash}`);

export async function createReceipt(
  tx: Transaction,
  assignmentId: number,
  asset: {
    assetTag: string;
    serialNumber: string;
    model: {
      manufacturer: string;
      modelName: string;
      category: { name: string };
    };
  },
  recipient: { firstName: string; lastName: string; email: string },
) {
  const { version, policyText } = await getReceiptPolicy(tx);
  await tx.insert(assignmentReceipts).values({
    assignmentId,
    // Public access is disabled for new receipts.
    tokenHash: randomBytes(32).toString("hex"),
    expiresAt: new Date(),
    recipientName: `${recipient.firstName} ${recipient.lastName}`,
    recipientEmail: recipient.email,
    assetName: `${asset.model.manufacturer} ${asset.model.modelName}`,
    assetTag: asset.assetTag,
    categoryName: asset.model.category.name,
    serialNumber: asset.serialNumber,
    policyVersion: version,
    policyText,
    acceptanceText,
  });
}

async function findReceipt(
  access: ReceiptAccess,
  executor: Pick<typeof db, "select"> = db,
) {
  const fromLink = "token" in access;
  const [record] = await executor
    .select({
      receipt: assignmentReceipts,
      assignment: assetAssignments,
      currentEmail: users.email,
    })
    .from(assignmentReceipts)
    .innerJoin(
      assetAssignments,
      eq(assetAssignments.id, assignmentReceipts.assignmentId),
    )
    .innerJoin(users, eq(users.id, assetAssignments.assignedTo))
    .where(
      and(
        eq(users.isActive, true),
        fromLink
          ? eq(assignmentReceipts.tokenHash, hashToken(access.token))
          : and(
              eq(assetAssignments.id, access.assignmentId),
              eq(assetAssignments.assignedTo, access.userId),
            ),
      ),
    );
  if (
    !record ||
    record.assignment.returnedAt ||
    (fromLink &&
      (record.receipt.expiresAt.getTime() <= Date.now() ||
        record.receipt.signedAt ||
        record.assignment.receiptConfirmed ||
        record.currentEmail.toLowerCase() !==
          record.receipt.recipientEmail.toLowerCase()))
  )
    throw new AppError(
      fromLink
        ? "This signing link is no longer available. Sign in and open the receipt from My Assets."
        : "Receipt unavailable",
      404,
    );
  return record;
}

function receiptView(receipt: Receipt) {
  const {
    recipientName,
    assetName,
    assetTag,
    categoryName,
    serialNumber,
    policyVersion,
    policyText,
    acceptanceText,
    signedName,
    signedAt,
  } = receipt;
  return {
    recipientName,
    assetName,
    assetTag,
    categoryName,
    serialNumber,
    policyVersion,
    policyText,
    acceptanceText,
    signedName,
    signedAt,
    revision: receiptRevision(receipt),
  };
}

export async function openReceipt(access: ReceiptAccess) {
  return receiptView((await findReceipt(access)).receipt);
}

const normalizeName = (name: string) =>
  name.normalize("NFKC").trim().replace(/\s+/gu, " ");

export async function signReceipt(access: ReceiptAccess, signature: Signature) {
  const initial = await findReceipt(access);
  const signedName = normalizeName(signature.name);
  const { receipt, assignment } = await db.transaction(async (tx) => {
    await tx
      .select({ id: assetAssignments.id })
      .from(assetAssignments)
      .where(eq(assetAssignments.id, initial.assignment.id))
      .for("update");
    const { receipt, assignment } = await findReceipt(access, tx);
    if (receipt.signedAt || assignment.receiptConfirmed)
      throw new AppError("This receipt has already been signed", 409);
    if (signature.revision !== receiptRevision(receipt))
      throw new AppError(
        "Reload the receipt and review the latest details before signing",
        409,
      );
    if (
      signedName.toLowerCase() !==
      normalizeName(receipt.recipientName).toLowerCase()
    ) {
      throw new AppError(
        "Enter your full name as it appears on the receipt",
        400,
      );
    }
    const signedAt = new Date();
    const [signed] = await tx
      .update(assignmentReceipts)
      .set({
        signedName,
        signedAt,
        signerIp: signature.ip,
        signerUserAgent: signature.userAgent,
      })
      .where(
        and(
          eq(assignmentReceipts.assignmentId, assignment.id),
          isNull(assignmentReceipts.signedAt),
        ),
      )
      .returning();
    if (!signed)
      throw new AppError("This receipt has already been signed", 409);
    await tx
      .update(assetAssignments)
      .set({ receiptConfirmed: true, receiptConfirmedAt: signedAt })
      .where(eq(assetAssignments.id, assignment.id));
    await tx
      .insert(assetHistory)
      .values({
        assetId: assignment.assetId,
        actorId: assignment.assignedTo,
        eventType: "STATUS_CHANGED",
        description: `Receipt for assignment #${assignment.id} signed by ${signedName}. Asset use policy version ${receipt.policyVersion} accepted.`,
        oldValue: JSON.stringify({ receiptConfirmed: false }),
        newValue: JSON.stringify({ receiptConfirmed: true }),
      });
    return { receipt: signed, assignment };
  });
  socketService.emitToRole("ASSET_MANAGER", "receipt_confirmed", {
    assignmentId: assignment.id,
    assetTag: receipt.assetTag,
    confirmedBy: signedName,
  });
  return receiptView(receipt);
}
