import { api, type Pagination } from "@/services/api";
import type { AssetDetail, AssignmentSummary } from "@/services/assets";
import { formatStatus } from "@/shared/asset-ui";
import { nameOf, stamp, type Person } from "@/shared/workflow-ui";

export const reportViews = {
  inventory: {
    label: "Overview", title: "Asset Inventory Report", dateLabel: "Registered",
    headers: ["Asset Tag", "Model", "Category", "Status", "Condition", "Department", "Location"],
  },
  assignments: {
    label: "Assignments & Returns", title: "Asset Assignment Report", dateLabel: "Assigned",
    headers: ["Asset", "Assigned Employee", "Assigned Date", "Expected Return", "Actual Return"],
  },
  maintenance: {
    label: "Maintenance & Costs", title: "Maintenance Report", dateLabel: "Task Created",
    headers: ["Asset", "Maintenance Type", "Technician", "Status", "Cost", "Completion Date"],
  },
  departments: {
    label: "Department Allocation", title: "Department-wise Asset Report", dateLabel: "Registered",
    headers: ["Department", "Total Assets", "Assigned Assets", "Available Assets", "Allocation Share"],
  },
  warranty: {
    label: "Warranty & Lifecycle", title: "Warranty & Lifecycle Report", dateLabel: "Purchased",
    headers: ["Asset", "Purchase Date", "Warranty Expiry", "Asset Age", "Lifecycle Status"],
  },
} as const;

export type ReportName = keyof typeof reportViews;
export interface ReportFilters { departmentId: string; locationId: string; categoryId: string; period: string }
export interface ReportOverview {
  totalAssets: number;
  assetValue: number;
  statuses: { status: string; count: number }[];
  departments: { label: string; count: number }[];
  categories: { label: string; count: number }[];
  maintenanceCost: number;
  maintenanceTasks: number;
  damageReports: number;
  lossReports: number;
  incidentRate: number;
  timeline: { month: string; registrations: number; maintenanceCost: number }[];
}

export async function getReportOverview(filters: ReportFilters, signal: AbortSignal) {
  return (await api<ReportOverview>("/reports/overview", { params: { ...filters }, signal })).data;
}
type Tone = "neutral" | "positive" | "warning" | "danger" | "info";
export type ReportCell = string | { text: string; tone: Tone } | { text: string; userId: number | null };
export interface ReportRow {
  id: string;
  asset?: { id: number; tag: string; model: string };
  cells: ReportCell[];
}
interface ReportResult { rows: ReportRow[]; meta?: Pagination }
interface AssetRecord { id: number; assetId: number; assetTag: string; model: string }
interface InventoryRecord extends AssetRecord { category: string; status: string; condition: string; department: string | null; location: string }
interface AssignmentRecord extends AssetRecord { employee: string; employeeId: number; assignedAt: string; expectedReturnDate: string | null; returnedAt: string | null }
interface MaintenanceRecord extends AssetRecord { maintenanceType: string; technician: string | null; technicianId: number | null; status: string; cost: string; completedAt: string | null }
interface DepartmentRecord { id: number | null; department: string | null; total: number; assigned: number; available: number }
interface WarrantyRecord extends AssetRecord { purchaseDate: string | null; warrantyExpiry: string | null; ageYears: number | null; status: string; warrantyExpired: boolean }

const tones: Record<string, Tone> = {
  AVAILABLE: "positive", ASSIGNED: "info", UNDER_REPAIR: "warning", RESERVED: "warning", LOST: "danger",
  PENDING: "warning", IN_PROGRESS: "info", COMPLETED: "positive",
};
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const assetName = (row: AssetRecord) => `${row.assetTag} · ${row.model}`;
const assetRecord = (row: AssetRecord) => ({ id: String(row.id), asset: { id: row.assetId, tag: row.assetTag, model: row.model } });
const badge = (status: string) => ({ text: formatStatus(status), tone: tones[status] ?? "neutral" } satisfies ReportCell);
export const reportCellText = (cell: ReportCell) => typeof cell === "string" ? cell : cell.text;

export function getReport(name: ReportName, filters: ReportFilters, page: number, limit: number, signal?: AbortSignal): Promise<ReportResult> {
  async function read<T>(project: (record: T) => ReportRow) {
    const result = await api<T[]>(`/reports/${name}`, { signal, params: { ...filters, page, limit } });
    return { rows: result.data.map(project), meta: result.meta };
  }

  switch (name) {
    case "inventory":
      return read<InventoryRecord>((row) => ({
        ...assetRecord(row),
        cells: [row.assetTag, row.model, row.category, badge(row.status), formatStatus(row.condition), row.department ?? "Unallocated", row.location],
      }));
    case "assignments":
      return read<AssignmentRecord>((row) => ({
        ...assetRecord(row),
        cells: [assetName(row), { text: row.employee, userId: row.employeeId }, stamp(row.assignedAt), row.expectedReturnDate ?? "Indefinite", stamp(row.returnedAt)],
      }));
    case "maintenance":
      return read<MaintenanceRecord>((row) => ({
        ...assetRecord(row),
        cells: [assetName(row), formatStatus(row.maintenanceType), { text: row.technician ?? "Unassigned", userId: row.technicianId }, badge(row.status),
          dollars.format(Number(row.cost)), stamp(row.completedAt)],
      }));
    case "departments":
      return read<DepartmentRecord>((row) => ({
        id: row.id === null ? "unallocated" : String(row.id),
        cells: [row.department ?? "Unallocated", String(row.total), String(row.assigned), String(row.available),
          `${row.total ? Math.round(row.assigned / row.total * 100) : 0}%`],
      }));
    case "warranty":
      return read<WarrantyRecord>((row) => ({
        ...assetRecord(row),
        cells: [assetName(row), stamp(row.purchaseDate), stamp(row.warrantyExpiry), row.ageYears === null ? "—" : `${row.ageYears.toFixed(1)} yrs`,
          row.warrantyExpired ? { text: `${formatStatus(row.status)} · Warranty expired`, tone: "warning" } : badge(row.status)],
      }));
  }
}

export function reportRecordLabel(name: ReportName, row: ReportRow) {
  if (name === "maintenance") return `MNT-${row.id}`;
  if (name === "assignments") return `ASN-${row.id}`;
  return reportCellText(row.cells[0]);
}

interface MaintenanceDetails {
  description: string;
  completionNotes: string | null;
  assignedBy: Person;
  createdAt: string;
  startedAt: string | null;
  damageReport: { id: number; description: string } | null;
}

export async function getReportDetails(name: ReportName, row: ReportRow, signal: AbortSignal): Promise<{ label: string; value: string | null; userId?: number }[]> {
  if (name === "maintenance") {
    const { data } = await api<MaintenanceDetails>(`/maintenance-tasks/${row.id}`, { signal });
    return [
      { label: "Task Description", value: data.description },
      { label: "Assigned By", value: nameOf(data.assignedBy), userId: data.assignedBy.id },
      { label: "Created", value: stamp(data.createdAt) },
      { label: "Started", value: stamp(data.startedAt) },
      { label: "Completion Notes", value: data.completionNotes },
      { label: "Related Damage Report", value: data.damageReport ? `DHR-${data.damageReport.id} · ${data.damageReport.description}` : null },
    ];
  }
  if (name === "assignments") {
    const { data } = await api<AssignmentSummary & { requestId: number | null; assignedBy: Person }>(`/assignments/${row.id}`, { signal });
    return [
      { label: "Assigned By", value: nameOf(data.assignedBy), userId: data.assignedBy.id },
      { label: "Linked Request", value: data.requestId ? `REQ-${data.requestId}` : "Direct assignment" },
      { label: "Receipt", value: data.receiptConfirmed ? (data.receiptConfirmedAt ? `Confirmed · ${stamp(data.receiptConfirmedAt)}` : "Confirmed") : "Unconfirmed" },
      { label: "Assignment Reason", value: data.assignmentReason },
    ];
  }
  if (row.asset) {
    const { data } = await api<AssetDetail>(`/assets/${row.asset.id}`, { signal });
    return [
      { label: "Serial Number", value: data.serialNumber },
      { label: "Purchase Cost", value: data.purchaseCost == null ? null : dollars.format(data.purchaseCost) },
      ...(name === "inventory" ? [
        { label: "Purchase Date", value: stamp(data.purchaseDate) },
        { label: "Warranty Expiry", value: stamp(data.warrantyExpiry) },
      ] : [
        { label: "Location", value: data.location.name },
        { label: "Condition", value: formatStatus(data.condition) },
      ]),
    ];
  }
  return [];
}
