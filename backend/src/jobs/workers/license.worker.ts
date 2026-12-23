import { Worker, type Job } from "bullmq";
import { db } from "@/db";
import { softwareLicenses, notifications } from "@/db/schema";
import { and, sql, isNotNull } from "drizzle-orm";
import { redisOptions } from "@/common/services/redis.service";
import { socketService } from "@/common/services/socket.service";
import { getUsersByRoles } from "../helpers";

export const LICENSE_QUEUE_NAME = "license-expiry-check";

export async function processLicenseExpiryCheck() {
  console.log(
    "🔍 [LicenseWorker] Running scheduled software license expiry check...",
  );

  // Query software_licenses where expiryDate is within 30 days and in future or today
  const expiringLicenses = await db
    .select({
      id: softwareLicenses.id,
      name: softwareLicenses.name,
      vendor: softwareLicenses.vendor,
      expiryDate: softwareLicenses.expiryDate,
      totalSeats: softwareLicenses.totalSeats,
      seatsUsed: softwareLicenses.seatsUsed,
    })
    .from(softwareLicenses)
    .where(
      and(
        isNotNull(softwareLicenses.expiryDate),
        sql`${softwareLicenses.expiryDate} <= (CURRENT_DATE + INTERVAL '30 days')`,
        sql`${softwareLicenses.expiryDate} >= CURRENT_DATE`,
      ),
    );

  if (expiringLicenses.length === 0) {
    console.log(
      "✅ [LicenseWorker] No software licenses expiring within 30 days.",
    );
    return { processed: 0 };
  }

  console.log(
    `⚠️ [LicenseWorker] Found ${expiringLicenses.length} software license(s) expiring soon.`,
  );

  const targetManagers = await getUsersByRoles(["ADMIN", "ASSET_MANAGER"]);
  if (targetManagers.length === 0) {
    console.warn(
      "⚠️ [LicenseWorker] No ADMIN or ASSET_MANAGER users found to notify.",
    );
    return { processed: expiringLicenses.length, notified: 0 };
  }

  const notificationPayloads: Array<{
    userId: number;
    title: string;
    message: string;
    notificationType: "REMINDER";
    isRead: boolean;
  }> = [];

  for (const lic of expiringLicenses) {
    for (const manager of targetManagers) {
      notificationPayloads.push({
        userId: manager.id,
        title: "Software License Expiring Soon",
        message: `Software license for "${lic.name}" (${lic.vendor}) will expire on ${lic.expiryDate}. Active seat utilization: ${lic.seatsUsed}/${lic.totalSeats}.`,
        notificationType: "REMINDER",
        isRead: false,
      });
    }

    socketService.emitToRole("ASSET_MANAGER", "license_expiry_alert", {
      licenseId: lic.id,
      name: lic.name,
      vendor: lic.vendor,
      expiryDate: lic.expiryDate,
    });
    socketService.emitToRole("ADMIN", "license_expiry_alert", {
      licenseId: lic.id,
      name: lic.name,
      vendor: lic.vendor,
      expiryDate: lic.expiryDate,
    });
  }

  if (notificationPayloads.length > 0) {
    const inserted = await db
      .insert(notifications)
      .values(notificationPayloads)
      .returning();
    for (const n of inserted) {
      socketService.emitToUser(n.userId, "new_notification", n);
    }
  }

  console.log(
    `✅ [LicenseWorker] Inserted ${notificationPayloads.length} license expiry notifications.`,
  );

  return {
    processed: expiringLicenses.length,
    notified: notificationPayloads.length,
  };
}

export function createLicenseWorker(): Worker {
  const worker = new Worker(
    LICENSE_QUEUE_NAME,
    async (job: Job) => {
      return await processLicenseExpiryCheck();
    },
    { connection: redisOptions },
  );

  worker.on("completed", (job) => {
    console.log(`🎉 [LicenseWorker] Job ${job.id} completed successfully.`);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ [LicenseWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
