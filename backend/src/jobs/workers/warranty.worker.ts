import { Worker, type Job } from "bullmq";
import { db } from "@/db";
import { assets, assetModels, notifications } from "@/db/schema";
import { and, sql, ne, isNotNull, inArray } from "drizzle-orm";
import { redisOptions } from "@/common/services/redis.service";
import { socketService } from "@/common/services/socket.service";
import { getUsersByRoles } from "../helpers";

export const WARRANTY_QUEUE_NAME = "warranty-check";

export async function processWarrantyCheck() {
  console.log(
    "🔍 [WarrantyWorker] Running scheduled warranty expiration check...",
  );

  // Query assets where warranty expires within the next 30 days and not retired
  const expiringAssets = await db
    .select({
      id: assets.id,
      assetTag: assets.assetTag,
      warrantyExpiry: assets.warrantyExpiry,
      manufacturer: assetModels.manufacturer,
      modelName: assetModels.modelName,
    })
    .from(assets)
    .innerJoin(assetModels, sql`${assets.modelId} = ${assetModels.id}`)
    .where(
      and(
        isNotNull(assets.warrantyExpiry),
        sql`${assets.warrantyExpiry} <= (CURRENT_DATE + INTERVAL '30 days')`,
        sql`${assets.warrantyExpiry} >= CURRENT_DATE`,
        ne(assets.status, "RETIRED"),
      ),
    );

  if (expiringAssets.length === 0) {
    console.log(
      "✅ [WarrantyWorker] No assets with expiring warranties found.",
    );
    return { processed: 0 };
  }

  console.log(
    `⚠️ [WarrantyWorker] Found ${expiringAssets.length} asset(s) with expiring warranties.`,
  );

  // Find users with ADMIN or ASSET_MANAGER roles
  const targetManagers = await getUsersByRoles(["ADMIN", "ASSET_MANAGER"]);
  if (targetManagers.length === 0) {
    console.warn(
      "⚠️ [WarrantyWorker] No ADMIN or ASSET_MANAGER users found to notify.",
    );
    return { processed: expiringAssets.length, notified: 0 };
  }

  const notificationPayloads: Array<{
    userId: number;
    title: string;
    message: string;
    notificationType: "REMINDER";
    isRead: boolean;
  }> = [];

  for (const asset of expiringAssets) {
    const assetDisplay = `${asset.manufacturer} ${asset.modelName} (${asset.assetTag})`;

    for (const manager of targetManagers) {
      notificationPayloads.push({
        userId: manager.id,
        title: "Warranty Expiring Soon",
        message: `The warranty for asset ${assetDisplay} expires on ${asset.warrantyExpiry}. Please plan for extension or lifecycle assessment.`,
        notificationType: "REMINDER",
        isRead: false,
      });
    }

    // Real-time role-based socket alerts
    socketService.emitToRole("ASSET_MANAGER", "warranty_alert", {
      assetId: asset.id,
      assetTag: asset.assetTag,
      model: `${asset.manufacturer} ${asset.modelName}`,
      warrantyExpiry: asset.warrantyExpiry,
    });
    socketService.emitToRole("ADMIN", "warranty_alert", {
      assetId: asset.id,
      assetTag: asset.assetTag,
      model: `${asset.manufacturer} ${asset.modelName}`,
      warrantyExpiry: asset.warrantyExpiry,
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
    `✅ [WarrantyWorker] Inserted ${notificationPayloads.length} warranty notifications for ${targetManagers.length} manager(s).`,
  );

  return {
    processed: expiringAssets.length,
    notified: notificationPayloads.length,
  };
}

export function createWarrantyWorker(): Worker {
  const worker = new Worker(
    WARRANTY_QUEUE_NAME,
    async (job: Job) => {
      return await processWarrantyCheck();
    },
    { connection: redisOptions },
  );

  worker.on("completed", (job) => {
    console.log(`🎉 [WarrantyWorker] Job ${job.id} completed successfully.`);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ [WarrantyWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
