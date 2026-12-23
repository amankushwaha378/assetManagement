import { formatStatus } from "@/lib/record-format";
import type { AnalyticsReport } from "./api/report-analytics";
import { currency, days, percent, share } from "./report-format";

export interface SummaryRow {
  id: string;
  cells: string[];
  assetId?: number;
  tone?: "positive" | "info" | "warning" | "danger" | "neutral";
}

export interface Summary {
  title: string;
  headers: string[];
  rows: SummaryRow[];
  detail?: string;
}

export function reportSummary(data: AnalyticsReport): Summary {
  switch (data.view) {
    case "utilization":
      return {
        title: "Department-Wise Utilization Summary",
        headers: [
          "Department",
          "Total Assets",
          "Assigned",
          "Available",
          "Utilization Rate",
        ],
        rows: data.departments.map(
          ({ id, label, count, assigned, available }) => ({
            id,
            cells: [
              label,
              String(count),
              String(assigned),
              String(available),
              percent.format(share(assigned, count)),
            ],
          }),
        ),
      };
    case "maintenance":
      return {
        title: "Assets with Recurring Maintenance Issues",
        detail: "2 or more tickets",
        headers: [
          "Asset Tag",
          "Model",
          "Department",
          "Tickets",
          "Total Cost",
          "Status",
        ],
        rows: data.recurring.map(
          ({ id, tag, model, department, tickets, cost, status }) => ({
            id: String(id),
            assetId: id,
            cells: [
              tag,
              model,
              department,
              String(tickets),
              currency.format(cost),
              formatStatus(status),
            ],
            tone:
              status === "UNDER_REPAIR"
                ? "warning"
                : status === "AVAILABLE"
                  ? "positive"
                  : status === "ASSIGNED"
                    ? "info"
                    : "neutral",
          }),
        ),
      };
    case "assignments":
      return {
        title: "Department Custody & Overdue Summary",
        headers: [
          "Department",
          "Active Custody",
          "Avg Custody (Days)",
          "Overdue Returns",
        ],
        rows: data.rows.map(
          ({ id, department, active, averageDays, overdue }) => ({
            id,
            cells: [
              department,
              String(active),
              averageDays === null ? "—" : days.format(averageDays),
              String(overdue),
            ],
          }),
        ),
      };
    case "damage":
      return {
        title: "Department Damage & Financial Impact",
        headers: [
          "Department",
          "Damage Incidents",
          "Lost Assets",
          "Est. Financial Impact",
        ],
        rows: data.rows.map(({ id, department, damage, lost, impact }) => ({
          id,
          cells: [
            department,
            String(damage),
            String(lost),
            currency.format(impact),
          ],
        })),
      };
    case "licenses":
      return {
        title: "License Seat & Expiration Summary",
        headers: [
          "Software Name",
          "Total Seats",
          "Seats Used",
          "Available Seats",
          "Expiry Date",
          "Status",
        ],
        rows: data.rows.map(
          ({ id, name, seats, assigned, expiry, status }) => ({
            id: String(id),
            cells: [
              name,
              String(seats),
              String(assigned),
              String(seats - assigned),
              expiry ?? "No expiry",
              formatStatus(status.toUpperCase()),
            ],
            tone:
              status === "expired"
                ? "danger"
                : status === "expiring"
                  ? "warning"
                  : "positive",
          }),
        ),
      };
  }
}
