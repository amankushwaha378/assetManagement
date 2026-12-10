import { Worker, type Job } from "bullmq";
import { db } from "@/db";
import {
  assetReturns,
  assetAssignments,
  assets,
  assetModels,
  notifications,
} from "@/db/schema";
import { and, eq, sql, isNotNull } from "drizzle-orm";
import { redisOptions } from "@/common/services/redis.service";
import { socketService } from "@/common/services/socket.service";
import { getUsersByRoles } from "../helpers";

export const RETURN_QUEUE_NAME = "return-check";

export async function processOverdueReturnsCheck() {
  console.log("🔍 [ReturnWorker] Running scheduled overdue return check...");

  // Query asset_returns where status is INITIATED and expectedReturnDate < CURRENT_DATE
  const overdueReturns = await db
    .select({
      returnId: assetReturns.id,
      expectedReturnDate: assetReturns.expectedReturnDate,
      initiatedBy: assetReturns.initiatedBy,
      assignmentId: assetReturns.assignmentId,
      assetTag: assets.assetTag,
      manufacturer: assetModels.manufacturer,
      modelName: assetModels.modelName,
    })
    .from(assetReturns)
    .innerJoin(
      assetAssignments,
      sql`${assetReturns.assignmentId} = ${assetAssignments.id}`
    )
    .innerJoin(assets, sql`${assetAssignments.assetId} = ${assets.id}`)
    .innerJoin(assetModels, sql`${assets.modelId} = ${assetModels.id}`)
    .where(
      and(
        eq(assetReturns.status, "INITIATED"),
        isNotNull(assetReturns.expectedReturnDate),
        sql`${assetReturns.expectedReturnDate} < CURRENT_DATE`
      )
    );

  if (overdueReturns.length === 0) {
    console.log("✅ [ReturnWorker] No overdue asset returns found.");
    return { processed: 0 };
  }

  console.log(`⚠️ [ReturnWorker] Found ${overdueReturns.length} overdue return(s).`);

  const assetManagers = await getUsersByRoles(["ASSET_MANAGER"]);
  const notificationPayloads: Array<{
    userId: number;
    title: string;
    message: string;
    notificationType: "REMINDER";
    isRead: boolean;
  }> = [];

  for (const ret of overdueReturns) {
    const itemDisplay = `${ret.manufacturer} ${ret.modelName} (${ret.assetTag})`;

    // 1. Notify the user who initiated the return
    notificationPayloads.push({
      userId: ret.initiatedBy,
      title: "Overdue Asset Return",
      message: `Your scheduled return for [${itemDisplay}] was expected by ${ret.expectedReturnDate} and is now overdue. Please drop off the equipment for condition inspection.`,
      notificationType: "REMINDER",
      isRead: false,
    });

    socketService.emitToUser(ret.initiatedBy, "overdue_return", {
      returnId: ret.returnId,
      assetTag: ret.assetTag,
      expectedReturnDate: ret.expectedReturnDate,
    });

    // 2. Notify Asset Managers
    for (const manager of assetManagers) {
      notificationPayloads.push({
        userId: manager.id,
        title: "Overdue Return Alert",
        message: `Asset return #${ret.returnId} for [${itemDisplay}] is overdue (expected ${ret.expectedReturnDate}).`,
        notificationType: "REMINDER",
        isRead: false,
      });
    }

    socketService.emitToRole("ASSET_MANAGER", "overdue_return_alert", {
      returnId: ret.returnId,
      assetTag: ret.assetTag,
      expectedReturnDate: ret.expectedReturnDate,
    });
  }

  if (notificationPayloads.length > 0) {
    const inserted = await db.insert(notifications).values(notificationPayloads).returning();
    for (const n of inserted) {
      socketService.emitToUser(n.userId, "new_notification", n);
    }
  }

  console.log(
    `✅ [ReturnWorker] Inserted ${notificationPayloads.length} overdue return notifications.`
  );

  return { processed: overdueReturns.length, notified: notificationPayloads.length };
}

export function createReturnWorker(): Worker {
  const worker = new Worker(
    RETURN_QUEUE_NAME,
    async (job: Job) => {
      return await processOverdueReturnsCheck();
    },
    { connection: redisOptions }
  );

  worker.on("completed", (job) => {
    console.log(`🎉 [ReturnWorker] Job ${job.id} completed successfully.`);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ [ReturnWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
