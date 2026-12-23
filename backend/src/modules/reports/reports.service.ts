import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  assetAssignments,
  assetCategories,
  assetModels,
  assets,
  departments,
  locations,
  maintenanceTasks,
  users,
} from "@/db/schema";
import type { ReportName, ReportQuery, ReportScope } from "./reports.schema";
import { incidentCounts } from "./reports.analytics";
import {
  assetScope,
  dateScope,
  periodStart,
  utcDate,
  utcToday,
} from "./reports.scope";

const rowCount = sql<number>`(count(*) OVER ())::int`;
const assetLabel = {
  assetId: assets.id,
  assetTag: assets.assetTag,
  model: sql<string>`concat_ws(' ', ${assetModels.manufacturer}, ${assetModels.modelName})`,
};

async function paginate<T>(
  query: ReportQuery,
  read: (
    limit: number,
    offset: number,
  ) => PromiseLike<(T & { rowCount: number })[]>,
) {
  const { page, limit } = query;
  const records = await read(limit, (page - 1) * limit);
  const total =
    records[0]?.rowCount ??
    (page > 1 ? ((await read(1, 0))[0]?.rowCount ?? 0) : 0);
  return {
    rows: records.map(({ rowCount: _rowCount, ...row }) => row),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

function inventory(query: ReportQuery) {
  const records = db
    .select({
      id: assets.id,
      ...assetLabel,
      category: assetCategories.name,
      status: assets.status,
      condition: assets.condition,
      department: departments.name,
      location: locations.name,
      rowCount,
    })
    .from(assets)
    .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
    .innerJoin(assetCategories, eq(assetModels.categoryId, assetCategories.id))
    .innerJoin(locations, eq(assets.locationId, locations.id))
    .leftJoin(departments, eq(assets.departmentId, departments.id))
    .where(
      and(
        ...assetScope(query),
        dateScope(utcDate(assets.createdAt), query.period),
      ),
    )
    .orderBy(asc(assets.assetTag), asc(assets.id));
  return paginate(query, (limit, offset) =>
    records.limit(limit).offset(offset),
  );
}

function assignments(query: ReportQuery) {
  const records = db
    .select({
      id: assetAssignments.id,
      ...assetLabel,
      employee: sql<string>`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
      employeeId: assetAssignments.assignedTo,
      assignedAt: assetAssignments.assignedAt,
      expectedReturnDate: assetAssignments.expectedReturnDate,
      returnedAt: assetAssignments.returnedAt,
      rowCount,
    })
    .from(assetAssignments)
    .innerJoin(assets, eq(assetAssignments.assetId, assets.id))
    .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
    .innerJoin(users, eq(assetAssignments.assignedTo, users.id))
    .where(
      and(
        ...assetScope(query),
        dateScope(utcDate(assetAssignments.assignedAt), query.period),
      ),
    )
    .orderBy(desc(assetAssignments.assignedAt), desc(assetAssignments.id));
  return paginate(query, (limit, offset) =>
    records.limit(limit).offset(offset),
  );
}

function maintenance(query: ReportQuery) {
  const records = db
    .select({
      id: maintenanceTasks.id,
      ...assetLabel,
      maintenanceType: maintenanceTasks.maintenanceType,
      status: maintenanceTasks.status,
      cost: maintenanceTasks.cost,
      technician: sql<
        string | null
      >`nullif(concat_ws(' ', ${users.firstName}, ${users.lastName}), '')`,
      technicianId: maintenanceTasks.technicianId,
      completedAt: maintenanceTasks.completedAt,
      rowCount,
    })
    .from(maintenanceTasks)
    .innerJoin(assets, eq(maintenanceTasks.assetId, assets.id))
    .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
    .leftJoin(users, eq(maintenanceTasks.technicianId, users.id))
    .where(
      and(
        ...assetScope(query),
        dateScope(utcDate(maintenanceTasks.createdAt), query.period),
      ),
    )
    .orderBy(desc(maintenanceTasks.createdAt), desc(maintenanceTasks.id));
  return paginate(query, (limit, offset) =>
    records.limit(limit).offset(offset),
  );
}

function departmentAllocation(query: ReportQuery) {
  const records = db
    .select({
      id: departments.id,
      department: departments.name,
      total: sql<number>`count(*)::int`,
      assigned: sql<number>`(count(*) FILTER (WHERE ${assets.status} = 'ASSIGNED'))::int`,
      available: sql<number>`(count(*) FILTER (WHERE ${assets.status} = 'AVAILABLE'))::int`,
      rowCount,
    })
    .from(assets)
    .leftJoin(departments, eq(assets.departmentId, departments.id))
    .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
    .where(
      and(
        ...assetScope(query),
        dateScope(utcDate(assets.createdAt), query.period),
      ),
    )
    .groupBy(departments.id, departments.name)
    .orderBy(asc(departments.name), asc(departments.id));
  return paginate(query, (limit, offset) =>
    records.limit(limit).offset(offset),
  );
}

function warranty(query: ReportQuery) {
  const records = db
    .select({
      id: assets.id,
      ...assetLabel,
      purchaseDate: assets.purchaseDate,
      warrantyExpiry: assets.warrantyExpiry,
      status: assets.status,
      ageYears: sql<
        number | null
      >`CASE WHEN ${assets.purchaseDate} IS NULL THEN NULL
      ELSE (GREATEST(0, ${utcToday} - ${assets.purchaseDate}) / 365.2425)::float8 END`,
      warrantyExpired: sql<boolean>`coalesce(${assets.warrantyExpiry} < ${utcToday}, false)`,
      rowCount,
    })
    .from(assets)
    .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
    .where(
      and(...assetScope(query), dateScope(assets.purchaseDate, query.period)),
    )
    .orderBy(
      sql`${assets.warrantyExpiry} ASC NULLS LAST`,
      asc(assets.assetTag),
    );
  return paginate(query, (limit, offset) =>
    records.limit(limit).offset(offset),
  );
}

const reports = {
  inventory,
  assignments,
  maintenance,
  departments: departmentAllocation,
  warranty,
};

export function getReport(name: ReportName, query: ReportQuery) {
  return reports[name](query);
}

export async function getReportOverview(scope: ReportScope) {
  const registered = utcDate(assets.createdAt);
  const taskCreated = utcDate(maintenanceTasks.createdAt);
  const timelinePeriod = scope.period ?? "6m";
  const scopedAssets = and(
    ...assetScope(scope),
    dateScope(registered, scope.period),
  );
  const count = sql<number>`count(*)::int`;
  const registrationMonth = sql<string>`to_char(${registered}, 'YYYY-MM')`;
  const taskMonth = sql<string>`to_char(${taskCreated}, 'YYYY-MM')`;

  const [
    statuses,
    departmentTotals,
    categoryTotals,
    months,
    registrations,
    maintenance,
    incidents,
  ] = await Promise.all([
    db
      .select({
        status: assets.status,
        count,
        value: sql<string>`coalesce(sum(${assets.purchaseCost}), 0)`,
      })
      .from(assets)
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .where(scopedAssets)
      .groupBy(assets.status),
    db
      .select({
        label: sql<string>`coalesce(${departments.name}, 'Unallocated')`,
        count,
      })
      .from(assets)
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .leftJoin(departments, eq(assets.departmentId, departments.id))
      .where(scopedAssets)
      .groupBy(departments.id, departments.name)
      .orderBy(desc(count), asc(departments.name), asc(departments.id))
      .limit(6),
    db
      .select({ label: assetCategories.name, count })
      .from(assets)
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .innerJoin(
        assetCategories,
        eq(assetModels.categoryId, assetCategories.id),
      )
      .where(scopedAssets)
      .groupBy(assetCategories.id, assetCategories.name)
      .orderBy(desc(count), asc(assetCategories.name), asc(assetCategories.id))
      .limit(6),
    db
      .select({ month: sql<string>`to_char(month, 'YYYY-MM')` })
      .from(
        sql`generate_series(date_trunc('month', ${periodStart(timelinePeriod)}), date_trunc('month', ${utcToday}), interval '1 month') as months(month)`,
      )
      .orderBy(sql`month`),
    db
      .select({ month: registrationMonth, count })
      .from(assets)
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .where(and(...assetScope(scope), dateScope(registered, timelinePeriod)))
      .groupBy(registrationMonth),
    db
      .select({
        month: taskMonth,
        cost: sql<string>`sum(${maintenanceTasks.cost})`,
        count,
      })
      .from(maintenanceTasks)
      .innerJoin(assets, eq(assets.id, maintenanceTasks.assetId))
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .where(and(...assetScope(scope), dateScope(taskCreated, scope.period)))
      .groupBy(taskMonth),
    incidentCounts(scope),
  ]);

  const registrationsByMonth = new Map(
    registrations.map(({ month, count }) => [month, count]),
  );
  const maintenanceByMonth = new Map(
    maintenance.map(({ month, cost }) => [month, Number(cost)]),
  );
  return {
    totalAssets: statuses.reduce((total, entry) => total + entry.count, 0),
    assetValue: statuses.reduce(
      (total, entry) => total + Number(entry.value),
      0,
    ),
    statuses: statuses.map(({ status, count }) => ({ status, count })),
    departments: departmentTotals,
    categories: categoryTotals,
    maintenanceCost: maintenance.reduce(
      (total, entry) => total + Number(entry.cost),
      0,
    ),
    maintenanceTasks: maintenance.reduce(
      (total, entry) => total + entry.count,
      0,
    ),
    damageReports: incidents.damage,
    lossReports: incidents.lost,
    incidentRate: incidents.fleet ? incidents.affected / incidents.fleet : 0,
    timeline: months.map(({ month }) => ({
      month,
      registrations: registrationsByMonth.get(month) ?? 0,
      maintenanceCost: maintenanceByMonth.get(month) ?? 0,
    })),
  };
}
