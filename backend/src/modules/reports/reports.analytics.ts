import { and, sql, type SQLWrapper } from "drizzle-orm";
import { db } from "@/db";
import {
  assetCategories,
  assetModels,
  assets,
  departments,
  softwareLicenses,
} from "@/db/schema";
import type { AnalyticsName, ReportScope } from "./reports.schema";
import {
  assetScope,
  dateScope,
  periodStart,
  utcDate,
  utcToday,
} from "./reports.scope";

type Period = ReportScope["period"];
type NamedCount = { id: string; label: string; count: number };
type UtilizationRow = NamedCount & { assigned: number; available: number };
type CostRow = { id: string; label: string; cost: number };
type RecurringAsset = {
  id: number;
  tag: string;
  model: string;
  department: string;
  tickets: number;
  cost: number;
  status: string;
};
type CustodyRow = {
  id: string;
  department: string;
  active: number;
  averageDays: number | null;
  overdue: number;
};
type IncidentRow = {
  id: string;
  department: string;
  damage: number;
  lost: number;
  impact: number;
};
type LicenseRow = {
  id: number;
  name: string;
  seats: number;
  assigned: number;
  expiry: string | null;
  status: "active" | "expiring" | "expired";
};

const inPeriod = (date: SQLWrapper, period: Period) =>
  dateScope(date, period) ?? sql`true`;
const monthOf = (date: SQLWrapper) => sql`to_char(${date}, 'YYYY-MM')`;

function scopedAssets(scope: ReportScope) {
  return sql`SELECT ${assets.id} AS id, ${assets.assetTag} AS tag, ${assets.status} AS status,
      ${assets.createdAt} AS created_at, ${assets.purchaseCost} AS purchase_cost,
      concat_ws(' ', ${assetModels.manufacturer}, ${assetModels.modelName}) AS model,
      ${departments.id}::text AS department_id, coalesce(${departments.name}, 'Unallocated') AS department,
      ${assetCategories.id}::text AS category_id, ${assetCategories.name} AS category
    FROM ${assets}
    JOIN ${assetModels} ON ${assetModels.id} = ${assets.modelId}
    JOIN ${assetCategories} ON ${assetCategories.id} = ${assetModels.categoryId}
    LEFT JOIN ${departments} ON ${departments.id} = ${assets.departmentId}
    WHERE ${and(...assetScope(scope)) ?? sql`true`}`;
}

async function calendar(period: Period) {
  const rows = await db.execute<{ month: string }>(sql`
    SELECT to_char(month, 'YYYY-MM') AS month
    FROM generate_series(date_trunc('month', ${periodStart(period ?? "6m")}),
      date_trunc('month', ${utcToday}), interval '1 month') AS months(month)
    ORDER BY month`);
  return rows.map(({ month }) => month);
}

function fillMonths(
  months: string[],
  rows: { month: string; value: number }[],
) {
  const values = new Map(rows.map((row) => [row.month, row.value]));
  return months.map((month) => ({ month, value: values.get(month) ?? 0 }));
}

async function utilization(scope: ReportScope) {
  const [groups, [idle]] = await Promise.all([
    db.execute<UtilizationRow & { kind: "department" | "category" }>(sql`
      WITH a AS (${scopedAssets(scope)})
      SELECT CASE WHEN grouping(department) = 0 THEN 'department' ELSE 'category' END AS kind,
        coalesce(department_id, category_id, 'unallocated') AS id, coalesce(department, category) AS label,
        count(*)::int AS count, (count(*) FILTER (WHERE status = 'ASSIGNED'))::int AS assigned,
        (count(*) FILTER (WHERE status = 'AVAILABLE'))::int AS available
      FROM a WHERE ${inPeriod(utcDate(sql`created_at`), scope.period)}
      GROUP BY GROUPING SETS ((department_id, department), (category_id, category))
      ORDER BY count DESC, label, id`),
    db.execute<{ count: number }>(sql`
      WITH a AS (${scopedAssets(scope)})
      SELECT count(*)::int AS count FROM a
      WHERE a.status = 'AVAILABLE' AND ${inPeriod(utcDate(sql`a.created_at`), scope.period)}
        AND greatest(a.created_at, (SELECT max(c.returned_at) FROM asset_assignments c WHERE c.asset_id = a.id))
          < CURRENT_TIMESTAMP - interval '60 days'`),
  ]);
  const departments = groups.filter(({ kind }) => kind === "department");
  const categories = groups.filter(({ kind }) => kind === "category");
  const totals = departments.reduce(
    (sum, row) => ({
      total: sum.total + row.count,
      assigned: sum.assigned + row.assigned,
      available: sum.available + row.available,
    }),
    { total: 0, assigned: 0, available: 0 },
  );
  return {
    view: "utilization" as const,
    ...totals,
    idle: idle?.count ?? 0,
    departments,
    categories,
  };
}

async function maintenance(scope: ReportScope) {
  const taskSelection = sql`WITH a AS (${scopedAssets(scope)}), tasks AS (
    SELECT a.*, t.status AS task_status, t.created_at AS task_created, t.completed_at, t.cost, t.maintenance_type
    FROM a JOIN maintenance_tasks t ON t.asset_id = a.id
    WHERE ${inPeriod(utcDate(sql`t.created_at`), scope.period)})`;
  const [months, [totals], timeline, expenditure, recurring] =
    await Promise.all([
      calendar(scope.period),
      db.execute<{
        spend: number;
        averageDays: number | null;
        eligible: number;
        completed: number;
        preventive: number;
        corrective: number;
      }>(sql`
      ${taskSelection}
      SELECT coalesce(sum(cost), 0)::float8 AS spend,
        avg(extract(epoch from completed_at - task_created) / 86400)
          FILTER (WHERE maintenance_type = 'CORRECTIVE' AND task_status = 'COMPLETED')::float8 AS "averageDays",
        (count(*) FILTER (WHERE task_status <> 'CANCELLED'))::int AS eligible,
        (count(*) FILTER (WHERE task_status = 'COMPLETED'))::int AS completed,
        (count(*) FILTER (WHERE maintenance_type = 'PREVENTIVE'))::int AS preventive,
        (count(*) FILTER (WHERE maintenance_type = 'CORRECTIVE'))::int AS corrective
      FROM tasks`),
      db.execute<{ month: string; value: number }>(sql`
      ${taskSelection}
      SELECT ${monthOf(utcDate(sql`task_created`))} AS month, sum(cost)::float8 AS value FROM tasks
      WHERE ${inPeriod(utcDate(sql`task_created`), scope.period ?? "6m")} GROUP BY month`),
      db.execute<CostRow>(sql`
      ${taskSelection}
      SELECT coalesce(department_id, 'unallocated') AS id, department AS label, sum(cost)::float8 AS cost
      FROM tasks GROUP BY department_id, department ORDER BY cost DESC, label, id`),
      db.execute<RecurringAsset>(sql`
      ${taskSelection}
      SELECT id, tag, model, department, count(*)::int AS tickets, sum(cost)::float8 AS cost, status
      FROM tasks GROUP BY id, tag, model, department, status HAVING count(*) >= 2 ORDER BY tickets DESC, tag, id`),
    ]);
  return {
    view: "maintenance" as const,
    ...totals!,
    timeline: fillMonths(months, timeline),
    expenditure,
    recurring,
  };
}

async function assignments(scope: ReportScope) {
  const custody = sql`WITH a AS (${scopedAssets(scope)}), custody AS (
    SELECT c.id, a.department_id, a.department, c.assigned_at, c.returned_at, c.expected_return_date
    FROM a JOIN asset_assignments c ON c.asset_id = a.id)`;
  const assigned = utcDate(sql`assigned_at`);
  const returned = utcDate(sql`returned_at`);
  const overdue = sql`returned_at IS NULL AND expected_return_date < ${utcToday}`;
  const age = sql`extract(epoch from coalesce(returned_at, CURRENT_TIMESTAMP) - assigned_at) / 86400`;
  const completed = sql`returned_at IS NOT NULL AND EXISTS (SELECT 1 FROM asset_returns r
    WHERE r.assignment_id = custody.id AND r.status = 'COMPLETED')`;
  const [months, [totals], rows, series] = await Promise.all([
    calendar(scope.period),
    db.execute<{
      issued: number;
      returned: number;
      overdue: number;
      averageDays: number | null;
    }>(sql`
      ${custody}
      SELECT (count(*) FILTER (WHERE ${inPeriod(assigned, scope.period)}))::int AS issued,
        (count(*) FILTER (WHERE ${completed} AND ${inPeriod(returned, scope.period)}))::int AS returned,
        (count(*) FILTER (WHERE ${overdue} AND ${inPeriod(assigned, scope.period)}))::int AS overdue,
        avg(${age}) FILTER (WHERE ${inPeriod(assigned, scope.period)})::float8 AS "averageDays"
      FROM custody`),
    db.execute<CustodyRow>(sql`
      ${custody}
      SELECT coalesce(department_id, 'unallocated') AS id, department,
        (count(*) FILTER (WHERE returned_at IS NULL))::int AS active,
        avg(${age})::float8 AS "averageDays", (count(*) FILTER (WHERE ${overdue}))::int AS overdue
      FROM custody WHERE ${inPeriod(assigned, scope.period)}
      GROUP BY department_id, department ORDER BY active DESC, department, id`),
    db.execute<{ month: string; value: number }>(sql`
      ${custody}
      SELECT ${monthOf(assigned)} AS month, count(*)::int AS value FROM custody
      WHERE ${inPeriod(assigned, scope.period ?? "6m")} GROUP BY month`),
  ]);
  return {
    view: "assignments" as const,
    ...totals!,
    rows,
    timeline: fillMonths(months, series),
  };
}

function incidentScope(scope: ReportScope) {
  return sql`WITH a AS (${scopedAssets(scope)}), incidents AS (
    SELECT a.*, d.id AS report_id, d.report_type, d.incident_date
    FROM a JOIN damage_reports d ON d.asset_id = a.id
    WHERE (d.report_type = 'DAMAGE' AND d.status <> 'REJECTED' OR d.report_type = 'LOSS' AND d.status = 'RESOLVED')
      AND ${inPeriod(sql`d.incident_date`, scope.period)})`;
}

export async function incidentCounts(scope: ReportScope) {
  const [totals] = await db.execute<{
    damage: number;
    lost: number;
    affected: number;
    fleet: number;
  }>(sql`
    ${incidentScope(scope)}
    SELECT (count(*) FILTER (WHERE report_type = 'DAMAGE'))::int AS damage,
      (count(DISTINCT id) FILTER (WHERE report_type = 'LOSS'))::int AS lost,
      count(DISTINCT id)::int AS affected, (SELECT count(*)::int FROM a) AS fleet
    FROM incidents`);
  return totals!;
}

async function damage(scope: ReportScope) {
  const [months, counts, series, categories, rows] = await Promise.all([
    calendar(scope.period),
    incidentCounts(scope),
    db.execute<{ month: string; value: number }>(sql`
      ${incidentScope(scope)}
      SELECT ${monthOf(sql`incident_date`)} AS month, count(*)::int AS value FROM incidents
      WHERE ${inPeriod(sql`incident_date`, scope.period ?? "6m")} GROUP BY month`),
    db.execute<NamedCount>(sql`
      ${incidentScope(scope)}
      SELECT category_id AS id, category AS label, count(*)::int AS count
      FROM incidents GROUP BY category_id, category ORDER BY count DESC, label, id`),
    db.execute<IncidentRow>(sql`
      ${incidentScope(scope)}, department_incidents AS (
        SELECT department_id, department, (count(*) FILTER (WHERE report_type = 'DAMAGE'))::int AS damage,
          (count(DISTINCT id) FILTER (WHERE report_type = 'LOSS'))::int AS lost
        FROM incidents GROUP BY department_id, department
      ), repair_costs AS (
        SELECT i.department_id, sum(t.cost) AS cost FROM incidents i JOIN maintenance_tasks t ON t.damage_report_id = i.report_id
        WHERE i.report_type = 'DAMAGE' GROUP BY i.department_id
      ), loss_costs AS (
        SELECT department_id, sum(purchase_cost) AS cost FROM (
          SELECT DISTINCT id, department_id, purchase_cost FROM incidents WHERE report_type = 'LOSS'
        ) lost GROUP BY department_id
      )
      SELECT coalesce(d.department_id, 'unallocated') AS id, d.department, d.damage, d.lost,
        (coalesce(r.cost, 0) + coalesce(l.cost, 0))::float8 AS impact FROM department_incidents d
      LEFT JOIN repair_costs r ON r.department_id IS NOT DISTINCT FROM d.department_id
      LEFT JOIN loss_costs l ON l.department_id IS NOT DISTINCT FROM d.department_id
      ORDER BY impact DESC, d.department, id`),
  ]);
  return {
    view: "damage" as const,
    ...counts,
    rows,
    categories,
    timeline: fillMonths(months, series),
    impact: rows.reduce((sum, row) => sum + row.impact, 0),
  };
}

async function licenses(scope: ReportScope) {
  const rows = await db.execute<LicenseRow>(sql`
    SELECT id, name, total_seats AS seats, seats_used AS assigned, expiry_date::text AS expiry,
      CASE WHEN expiry_date < ${utcToday} THEN 'expired'
           WHEN expiry_date <= ${utcToday} + 30 THEN 'expiring' ELSE 'active' END AS status
    FROM ${softwareLicenses} WHERE ${inPeriod(sql`coalesce(purchase_date, ${utcDate(sql`created_at`)})`, scope.period)}
    ORDER BY name, id`);
  return { view: "licenses" as const, rows };
}

const analytics = { utilization, maintenance, assignments, damage, licenses };

export function getAnalytics(name: AnalyticsName, scope: ReportScope) {
  return analytics[name](scope);
}
