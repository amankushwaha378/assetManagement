import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Activity } from "@/services/assets";
import { approvalsQueuePath } from "@/features/requests/requests";
import type { Person } from "@/lib/record-format";

export interface DashboardMetrics {
  assets: {
    totalCount: number;
    totalValuation: number;
    activeWarrantyCount: number;
    byStatus: Record<string, number>;
  };
  licenses: { totalLicenses: number };
  assignments: { active: number; unconfirmed: number; overdue: number };
  requests: { total: number; pending: number; approved: number };
  maintenance: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
  };
}

export const dashboardMetrics = queryOptions({
  queryKey: ["dashboard", "metrics"],
  queryFn: ({ signal }) =>
    api<DashboardMetrics>("/dashboard/metrics", { signal }),
});

export const dashboardActivity = queryOptions({
  queryKey: ["dashboard", "recent-activity", 5],
  queryFn: ({ signal }) =>
    api<(Activity & { modelName?: string })[]>("/dashboard/recent-activity", {
      signal,
      params: { limit: 5 },
    }),
});

interface Named {
  name: string;
}
interface Asset {
  id: number;
  assetTag: string;
  model: { modelName: string };
}
interface Request {
  id: number;
  requestedBy: number;
  category: Named;
  model: { manufacturer: string; modelName: string } | null;
  requester: Person & { department?: Named | null };
  createdAt: string;
}
const returnActions = {
  INITIATED: { status: "Awaiting Receipt", action: "Receive", tone: "warning" },
  RECEIVED: { status: "Awaiting Inspection", action: "Inspect", tone: "info" },
  INSPECTED: { status: "Inspected", action: "Open", tone: "info" },
} as const;
type ReturnStage = keyof typeof returnActions;
const returnStages = Object.keys(returnActions) as ReturnStage[];
interface Return {
  id: number;
  assetTag: string;
  modelName: string;
  custodian: Person;
  createdAt: string;
  status: ReturnStage;
}
interface Transfer {
  id: number;
  asset: Asset;
  fromDepartment: Named;
  toDepartment: Named;
}
export interface Task {
  id: number;
  status: "PENDING" | "IN_PROGRESS";
  asset: Asset;
  maintenanceType: string;
  technician: Person | null;
  createdAt: string;
  description: string;
}

export const shortDate = (date: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date.length === 10 ? `${date}T00:00:00` : date));

export type QueueTab = "Approvals" | "Ops & Returns" | "Maintenance";
export interface QueueItem {
  id: string;
  code: string;
  title: string;
  assetTag?: string;
  meta: string;
  status: string;
  subject?: { person: Person | null; prefix?: string };
  tone: "warning" | "info" | "neutral";
  action: string;
  to: string;
}

const queueLimit = 5;

export function queuePreview(groups: QueueItem[][]) {
  return Array.from({ length: queueLimit }, (_, index) =>
    groups.flatMap((items) => items.slice(index, index + 1)),
  )
    .flat()
    .slice(0, queueLimit);
}

export const dashboardWorkflow = (canApprove: boolean, userId: number) =>
  queryOptions({
    queryKey: ["dashboard", "workflow", canApprove, userId],
    queryFn: async ({ signal }) => {
      const list = <T>(
        path: string,
        status: string,
        params?: { reviewQueue: boolean },
      ) =>
        api<T[]>(path, {
          signal,
          params: { ...params, status, limit: queueLimit },
        });
      const [approvals, fulfillment, returns, transfers, pending, progress] =
        await Promise.all([
          canApprove
            ? list<Request>("/requests", "PENDING", { reviewQueue: true })
            : null,
          list<Request>("/requests", "APPROVED"),
          Promise.all(
            returnStages.map((status) => list<Return>("/returns", status)),
          ),
          list<Transfer>("/transfers", "PENDING"),
          list<Task>("/maintenance-tasks", "PENDING"),
          list<Task>("/maintenance-tasks", "IN_PROGRESS"),
        ]);
      const count = (
        data: { meta?: { total: number }; data: unknown[] } | null,
      ) => data?.meta?.total ?? data?.data.length ?? 0;
      const tasks = [...progress.data, ...pending.data]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, queueLimit);
      function requestItem(row: Request, review: boolean): QueueItem {
        const name = row.model
          ? `${row.model.manufacturer} ${row.model.modelName}`
          : row.category.name;
        return {
          id: `request-${row.id}`,
          code: `REQ-${row.id}`,
          title: review ? `${name} Request` : `Fulfill ${name}`,
          subject: { person: row.requester },
          meta: [
            row.requester.department?.name,
            `Submitted ${shortDate(row.createdAt)}`,
          ]
            .filter(Boolean)
            .join(" · "),
          status: review ? "Pending Approval" : "Awaiting Fulfillment",
          tone: review ? "warning" : "info",
          action: review
            ? row.requestedBy === userId
              ? "View"
              : "Review"
            : "Fulfill",
          to: review
            ? `${approvalsQueuePath}&request=${row.id}`
            : `/requests?fulfill=${row.id}`,
        };
      }
      const returnItems = returns.map(({ data }) =>
        data.map(
          (row): QueueItem => ({
            id: `return-${row.id}`,
            code: `RET-${row.id}`,
            title: row.modelName || "Return",
            assetTag: row.assetTag,
            subject: { person: row.custodian },
            meta: `Initiated ${shortDate(row.createdAt)}`,
            ...returnActions[row.status],
            to: `/returns?return=${row.id}`,
          }),
        ),
      );
      const groups: Record<QueueTab, { total: number; items: QueueItem[] }> = {
        Approvals: {
          total: count(approvals),
          items: (approvals?.data ?? []).map((row) => requestItem(row, true)),
        },
        "Ops & Returns": {
          total:
            count(fulfillment) +
            returns.reduce((total, result) => total + count(result), 0) +
            count(transfers),
          items: queuePreview([
            fulfillment.data.map((row) => requestItem(row, false)),
            queuePreview(returnItems),
            transfers.data.map(
              (row): QueueItem => ({
                id: `transfer-${row.id}`,
                code: `TRF-${row.id}`,
                title: row.asset.model?.modelName ?? "Transfer",
                assetTag: row.asset.assetTag,
                meta: `${row.fromDepartment.name} → ${row.toDepartment.name}`,
                status: "Pending Transfer",
                tone: "neutral",
                action: "Open",
                to: `/transfers?transfer=${row.id}`,
              }),
            ),
          ]),
        },
        Maintenance: {
          total: count(pending) + count(progress),
          items: tasks.map((task) => ({
            id: `maintenance-${task.id}`,
            code: `MNT-${task.id}`,
            title: task.asset.model?.modelName ?? "Maintenance Task",
            assetTag: task.asset.assetTag,
            subject: { person: task.technician, prefix: "Technician: " },
            meta: `Created ${shortDate(task.createdAt)}`,
            status: task.status === "IN_PROGRESS" ? "In Progress" : "Pending",
            tone: task.status === "IN_PROGRESS" ? "info" : "warning",
            action: "Open Task",
            to: `/maintenance?task=${task.id}`,
          })),
        },
      };
      return { groups, tasks };
    },
  });
