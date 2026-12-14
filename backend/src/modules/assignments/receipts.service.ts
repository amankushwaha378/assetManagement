import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { assetAssignments, assetHistory, assignmentReceipts, users } from "@/db/schema";
import { env } from "@/config/env";
import { AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { getReceiptPolicy } from "./receipt-policy.service";

const acceptanceText = "I confirm that I received the equipment listed above and accept the company asset use policy.";
const linkLifetime = 7 * 24 * 60 * 60 * 1000;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Receipt = typeof assignmentReceipts.$inferSelect;
type ReceiptPolicySnapshot = Pick<Receipt, "policyVersion" | "policyText" | "acceptanceText">;
type ReceiptAccess = { token: string } | { assignmentId: number; userId: number };
type Signature = { name: string; revision: string; ip: string | null; userAgent: string | null };
const receiptRevision = (receipt: Receipt) => hashToken(`receipt:${receipt.tokenHash}`);

export async function issueReceipt(tx: Transaction, assignmentId: number,
  asset: { assetTag: string; serialNumber: string; model: { manufacturer: string; modelName: string; category: { name: string } } },
  recipient: { id: number; firstName: string; lastName: string; email: string },
  previousPolicy?: ReceiptPolicySnapshot,
) {
  let policy = previousPolicy;
  if (!policy) {
    const { version, policyText } = await getReceiptPolicy(tx);
    policy = { policyVersion: version, policyText, acceptanceText };
  }
  const token = randomBytes(32).toString("base64url");
  const receipt = {
    assignmentId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + linkLifetime),
    recipientName: `${recipient.firstName} ${recipient.lastName}`, recipientEmail: recipient.email,
    assetName: `${asset.model.manufacturer} ${asset.model.modelName}`, assetTag: asset.assetTag,
    categoryName: asset.model.category.name, serialNumber: asset.serialNumber,
    ...policy,
  };
  await tx.insert(assignmentReceipts).values(receipt).onConflictDoUpdate({ target: assignmentReceipts.assignmentId, set: receipt });
  return { receipt, token, recipientId: recipient.id };
}

export async function deliverReceipt({ receipt, token, recipientId }: Awaited<ReturnType<typeof issueReceipt>>, replaced = false) {
  const origin = env.RECEIPT_SIGNING_ORIGIN ?? env.CLIENT_URL;
  let link: URL | undefined;
  try {
    const candidate = new URL(`/sign#${token}`, origin);
    if (candidate.protocol === "https:" || (env.NODE_ENV !== "production" && candidate.protocol === "http:")) link = candidate;
  } catch {
    // Delivery configuration cannot undo an assignment that has already committed.
  }

  let emailStatus: "sent" | "unconfigured" | "failed" = "unconfigured";
  if (link && env.RESEND_API_KEY && env.RECEIPT_EMAIL_FROM) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `assignment-receipt-${receipt.tokenHash}`,
      },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        from: env.RECEIPT_EMAIL_FROM,
        to: [receipt.recipientEmail],
        subject: `Review and sign your equipment receipt for ${receipt.assetTag}`,
        text: `Hi ${receipt.recipientName},\n\nPlease check ${receipt.assetName} (${receipt.assetTag}), read the company asset use policy, and sign your receipt.\n\n${link.href}\n\nThis link expires in 7 days and can be used to sign once. If anything is wrong, contact IT.`,
        reply_to: env.RECEIPT_SUPPORT_EMAIL,
      }),
    }).catch(() => undefined);
    emailStatus = response?.ok ? "sent" : "failed";
  }
  return {
    assignmentId: receipt.assignmentId, recipientId, recipientName: receipt.recipientName, recipientEmail: receipt.recipientEmail,
    emailStatus, replaced, expiresAt: receipt.expiresAt,
    ...(env.NODE_ENV !== "production" && link ? { testLink: link.href } : {}),
  };
}

export async function resendReceipt(assignmentId: number, actorId: number) {
  const issued = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(assetAssignments).where(eq(assetAssignments.id, assignmentId)).for("update");
    if (!locked) throw new AppError("Assignment record not found", 404);
    if (locked.receiptConfirmed || locked.returnedAt) throw new AppError("Only active, unsigned assignments can receive a signing link", 409);
    const assignment = await tx.query.assetAssignments.findFirst({
      where: eq(assetAssignments.id, assignmentId),
      with: { assignedTo: true, asset: { with: { model: { with: { category: true } } } } },
    });
    if (!assignment?.assignedTo.isActive) throw new AppError("The assignee is no longer active", 409);
    const previous = await tx.query.assignmentReceipts.findFirst({
      where: eq(assignmentReceipts.assignmentId, assignmentId),
      columns: { policyVersion: true, policyText: true, acceptanceText: true },
    });
    const result = await issueReceipt(tx, assignmentId, assignment.asset, assignment.assignedTo, previous);
    await tx.insert(assetHistory).values({
      assetId: assignment.assetId, actorId, eventType: "STATUS_CHANGED",
      description: `${previous ? "Replacement receipt signing link" : "Receipt signing link"} issued for assignment #${assignmentId}.`,
      newValue: JSON.stringify({ receiptLinkStatus: previous ? "REISSUED" : "ISSUED" }),
    });
    return { result, replaced: Boolean(previous) };
  });
  return deliverReceipt(issued.result, issued.replaced);
}

async function findReceipt(access: ReceiptAccess, executor: Pick<typeof db, "select"> = db) {
  const fromLink = "token" in access;
  const [record] = await executor.select({ receipt: assignmentReceipts, assignment: assetAssignments, currentEmail: users.email })
    .from(assignmentReceipts)
    .innerJoin(assetAssignments, eq(assetAssignments.id, assignmentReceipts.assignmentId))
    .innerJoin(users, eq(users.id, assetAssignments.assignedTo))
    .where(and(eq(users.isActive, true), fromLink
      ? eq(assignmentReceipts.tokenHash, hashToken(access.token))
      : and(eq(assetAssignments.id, access.assignmentId), eq(assetAssignments.assignedTo, access.userId))));
  if (!record || record.assignment.returnedAt || (fromLink && (
    record.receipt.expiresAt.getTime() <= Date.now() || record.receipt.signedAt || record.assignment.receiptConfirmed ||
    record.currentEmail.toLowerCase() !== record.receipt.recipientEmail.toLowerCase()
  ))) throw new AppError(fromLink ? "This signing link is no longer available. Ask IT for a new link." : "Receipt unavailable", 404);
  return record;
}

function receiptView(receipt: Receipt) {
  const { recipientName, assetName, assetTag, categoryName, serialNumber, policyVersion, policyText, acceptanceText, signedName, signedAt } = receipt;
  return { recipientName, assetName, assetTag, categoryName, serialNumber, policyVersion, policyText, acceptanceText,
    signedName, signedAt, revision: receiptRevision(receipt), supportEmail: env.RECEIPT_SUPPORT_EMAIL ?? null };
}

export async function openReceipt(access: ReceiptAccess) {
  return receiptView((await findReceipt(access)).receipt);
}

const normalizeName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/gu, " ");

export async function signReceipt(access: ReceiptAccess, signature: Signature) {
  const initial = await findReceipt(access);
  const signedName = normalizeName(signature.name);
  const { receipt, assignment } = await db.transaction(async (tx) => {
    await tx.select({ id: assetAssignments.id }).from(assetAssignments).where(eq(assetAssignments.id, initial.assignment.id)).for("update");
    const { receipt, assignment } = await findReceipt(access, tx);
    if (receipt.signedAt || assignment.receiptConfirmed) throw new AppError("This receipt has already been signed", 409);
    if (signature.revision !== receiptRevision(receipt)) throw new AppError("This receipt was reissued. Reload it and review the latest details before signing", 409);
    if (signedName.toLowerCase() !== normalizeName(receipt.recipientName).toLowerCase()) {
      throw new AppError("Enter your full name as it appears on the receipt", 400);
    }
    const signedAt = new Date();
    const [signed] = await tx.update(assignmentReceipts).set({ signedName, signedAt,
      signerIp: signature.ip, signerUserAgent: signature.userAgent,
    }).where(and(eq(assignmentReceipts.assignmentId, assignment.id), isNull(assignmentReceipts.signedAt))).returning();
    if (!signed) throw new AppError("This receipt has already been signed", 409);
    await tx.update(assetAssignments).set({ receiptConfirmed: true, receiptConfirmedAt: signedAt }).where(eq(assetAssignments.id, assignment.id));
    await tx.insert(assetHistory).values({ assetId: assignment.assetId, actorId: assignment.assignedTo, eventType: "STATUS_CHANGED",
      description: `Receipt for assignment #${assignment.id} signed by ${signedName}. Asset use policy version ${receipt.policyVersion} accepted.`,
      oldValue: JSON.stringify({ receiptConfirmed: false }),
      newValue: JSON.stringify({ receiptConfirmed: true }),
    });
    return { receipt: signed, assignment };
  });
  socketService.emitToRole("ASSET_MANAGER", "receipt_confirmed", {
    assignmentId: assignment.id, assetTag: receipt.assetTag, confirmedBy: signedName,
  });
  return receiptView(receipt);
}
