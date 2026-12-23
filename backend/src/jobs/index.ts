import { Queue, type Worker } from "bullmq";
import { redisOptions } from "@/common/services/redis.service";
import {
  WARRANTY_QUEUE_NAME,
  createWarrantyWorker,
  processWarrantyCheck,
} from "./workers/warranty.worker";
import {
  RETURN_QUEUE_NAME,
  createReturnWorker,
  processOverdueReturnsCheck,
} from "./workers/return.worker";
import {
  LICENSE_QUEUE_NAME,
  createLicenseWorker,
  processLicenseExpiryCheck,
} from "./workers/license.worker";

export const warrantyQueue = new Queue(WARRANTY_QUEUE_NAME, {
  connection: redisOptions,
});

export const returnQueue = new Queue(RETURN_QUEUE_NAME, {
  connection: redisOptions,
});

export const licenseQueue = new Queue(LICENSE_QUEUE_NAME, {
  connection: redisOptions,
});

let workers: Worker[] = [];

/**
 * Initialize all BullMQ queues, scheduled cron jobs, and workers.
 */
export async function initJobs() {
  try {
    console.log("⚙️ [BullMQ] Initializing background workers and queues...");

    // 1. Start Workers
    workers = [
      createWarrantyWorker(),
      createReturnWorker(),
      createLicenseWorker(),
    ];

    // 2. Schedule Daily Recurring Jobs
    // Daily Warranty Check at 00:00
    await warrantyQueue.add(
      "daily-warranty-check",
      {},
      {
        repeat: {
          pattern: "0 0 * * *",
        },
        jobId: "recurring-warranty-check",
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    // Daily Overdue Return Check at 01:00
    await returnQueue.add(
      "daily-return-check",
      {},
      {
        repeat: {
          pattern: "0 1 * * *",
        },
        jobId: "recurring-return-check",
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    // Daily Software License Expiry Check at 02:00
    await licenseQueue.add(
      "daily-license-expiry-check",
      {},
      {
        repeat: {
          pattern: "0 2 * * *",
        },
        jobId: "recurring-license-expiry-check",
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    console.log(
      "✅ [BullMQ] Background workers & recurring cron jobs initialized successfully.",
    );
  } catch (error: any) {
    console.warn(
      "⚠️ [BullMQ] Failed to initialize queues/workers (Redis may be offline):",
      error.message,
    );
  }
}

/**
 * Manually trigger a check job immediately (useful for testing or manual invocations).
 */
export async function triggerJobNow(
  jobType: "warranty" | "return" | "license",
) {
  switch (jobType) {
    case "warranty":
      return await processWarrantyCheck();
    case "return":
      return await processOverdueReturnsCheck();
    case "license":
      return await processLicenseExpiryCheck();
    default:
      throw new Error(`Unknown job type: ${jobType}`);
  }
}

/**
 * Gracefully close workers and queues.
 */
export async function closeJobs() {
  for (const worker of workers) {
    await worker.close();
  }
  await warrantyQueue.close();
  await returnQueue.close();
  await licenseQueue.close();
  console.log("🛑 [BullMQ] Queues and workers closed gracefully.");
}

export * from "./workers/warranty.worker";
export * from "./workers/return.worker";
export * from "./workers/license.worker";
