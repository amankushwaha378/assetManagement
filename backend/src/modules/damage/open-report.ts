import {
  and,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  assetAssignments,
  assetHistory,
  damageReports,
  maintenanceTasks,
} from "@/db/schema";

export function openDamageReportCondition(database: Pick<typeof db, "select">) {
  const activeRepair = database
    .select({ id: maintenanceTasks.id })
    .from(maintenanceTasks)
    .where(
      and(
        eq(maintenanceTasks.damageReportId, damageReports.id),
        inArray(maintenanceTasks.status, ["PENDING", "IN_PROGRESS"]),
      ),
    );
  return or(
    inArray(damageReports.status, ["PENDING", "UNDER_REVIEW"]),
    exists(activeRepair),
  );
}

export async function findOpenDamageReport(
  database: Pick<typeof db, "select">,
  assetId: number,
) {
  const [report] = await database
    .select({ id: damageReports.id })
    .from(damageReports)
    .where(
      and(
        eq(damageReports.assetId, assetId),
        openDamageReportCondition(database),
      ),
    )
    .orderBy(damageReports.id)
    .limit(1);
  return report;
}

export async function findCustodyDamageReport(
  assignment: Pick<
    typeof assetAssignments.$inferSelect,
    "id" | "assetId" | "assignedAt" | "assignedTo" | "lossReportId"
  >,
  openReportId?: number,
) {
  const currentCustody = db
    .select({ id: assetAssignments.id })
    .from(assetAssignments)
    .where(
      and(
        eq(assetAssignments.id, assignment.id),
        eq(assetAssignments.assignedTo, assignment.assignedTo),
        assignment.lossReportId === null
          ? isNull(assetAssignments.returnedAt)
          : eq(assetAssignments.lossReportId, assignment.lossReportId),
      ),
    );

  const report = await db.query.damageReports.findFirst({
    where: and(
      eq(damageReports.assetId, assignment.assetId),
      exists(currentCustody),
      assignment.lossReportId !== null
        ? eq(damageReports.id, assignment.lossReportId)
        : openReportId === undefined
          ? gte(damageReports.createdAt, assignment.assignedAt)
          : eq(damageReports.id, openReportId),
    ),
    columns: {
      id: true,
      reportType: true,
      status: true,
      description: true,
      resolution: true,
      incidentDate: true,
      updatedAt: true,
    },
    orderBy: [desc(damageReports.createdAt), desc(damageReports.id)],
    with: {
      reportedBy: { columns: { firstName: true, lastName: true } },
      reviewedBy: { columns: { id: true, firstName: true, lastName: true } },
      maintenanceTasks: {
        columns: {
          id: true,
          status: true,
          maintenanceType: true,
          description: true,
          completionNotes: true,
          assignedBy: true,
          createdAt: true,
          startedAt: true,
          completedAt: true,
        },
        with: { technician: { columns: { firstName: true, lastName: true } } },
        orderBy: [desc(maintenanceTasks.createdAt), desc(maintenanceTasks.id)],
      },
    },
  });
  if (!report) return;
  const { resolution, reviewedBy, maintenanceTasks: tasks, ...ticket } = report;
  const generatedResolution =
    /^Resolved via Maintenance Task #\d+\. Notes: /u.test(resolution ?? "");
  const reviewNote =
    reviewedBy && generatedResolution
      ? await recoverReviewNote(
          assignment.assetId,
          report.id,
          reviewedBy.id,
          tasks,
        )
      : resolution;
  return {
    ...ticket,
    reviewedBy: reviewedBy && {
      firstName: reviewedBy.firstName,
      lastName: reviewedBy.lastName,
    },
    reviewNote: generatedResolution && !reviewedBy ? null : reviewNote,
    maintenanceTasks: tasks.map(({ assignedBy: _assignedBy, ...task }) => task),
  };
}

// Older completions replaced the review text. Recover it from the review action's retained records.
async function recoverReviewNote(
  assetId: number,
  reportId: number,
  reviewerId: number,
  tasks: { assignedBy: number; description: string; createdAt: Date }[],
) {
  const reviewPrefix = `Damage report #${reportId} status updated to `;
  const [history] = await db
    .select({
      description: assetHistory.description,
      createdAt: assetHistory.createdAt,
    })
    .from(assetHistory)
    .where(
      and(
        eq(assetHistory.assetId, assetId),
        eq(assetHistory.actorId, reviewerId),
        sql`starts_with(${assetHistory.description}, ${reviewPrefix})`,
      ),
    )
    .orderBy(desc(assetHistory.createdAt), desc(assetHistory.id))
    .limit(1);
  const historyNote = history?.description.match(
    /^Damage report #\d+ status updated to \w+\. Resolution: "([\s\S]*)"$/u,
  )?.[1];
  const taskPrefix = `Auto-generated from Damage Report #${reportId}: `;
  const task = tasks.find(
    (task) =>
      task.assignedBy === reviewerId && task.description.startsWith(taskPrefix),
  );
  if (task && (!history || task.createdAt >= history.createdAt))
    return task.description.slice(taskPrefix.length);
  return historyNote ?? null;
}
