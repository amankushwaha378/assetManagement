import { eq, sql, type SQLWrapper } from "drizzle-orm";
import { assetModels, assets } from "@/db/schema";
import type { ReportScope } from "./reports.schema";

export const utcToday = sql`(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;

export function assetScope(query: ReportScope) {
  return [
    query.departmentId
      ? eq(assets.departmentId, query.departmentId)
      : undefined,
    query.locationId ? eq(assets.locationId, query.locationId) : undefined,
    query.categoryId ? eq(assetModels.categoryId, query.categoryId) : undefined,
  ];
}

export function periodStart(period: NonNullable<ReportScope["period"]>) {
  switch (period) {
    case "quarter":
      return sql`date_trunc('quarter', ${utcToday})::date`;
    case "ytd":
      return sql`date_trunc('year', ${utcToday})::date`;
    case "6m":
      return sql`(date_trunc('month', ${utcToday}) - interval '5 months')::date`;
    case "12m":
      return sql`(date_trunc('month', ${utcToday}) - interval '11 months')::date`;
    case "30d":
      return sql`(${utcToday} - 29)`;
    case "90d":
      return sql`(${utcToday} - 89)`;
  }
}

export function dateScope(date: SQLWrapper, period: ReportScope["period"]) {
  return period
    ? sql`${date} BETWEEN ${periodStart(period)} AND ${utcToday}`
    : undefined;
}

export const utcDate = (value: SQLWrapper) =>
  sql`(${value} AT TIME ZONE 'UTC')::date`;
