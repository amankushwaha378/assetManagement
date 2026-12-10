import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState } from "react";
import { CheckCircle2, Clock3, TriangleAlert, Wallet, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableCell } from "@/components/ui/table";
import { assetConditions, type AssetSummary } from "@/services/assets";
import { isOperator, type User } from "@/services/session";
import { DetailSection, formatStatus } from "@/shared/asset-ui";
import { choices, ConfirmRecordAction, RecordAction, type ActionField } from "@/shared/record-action";
import { maintenanceTypeField, ReportIncident } from "@/shared/report-incident";
import { RowDetailButton, useLinkedRowDetails, useRowDetails } from "@/shared/row-action";
import { ExportCsvButton, WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader, WorkflowMetrics, WorkflowSearch, WorkflowStatus, WorkflowTable, matches, modelOf, nameOf, stamp, useRecords, type AssetRef, type Person } from "@/shared/workflow-ui";

interface Task {
  id: number; assetId: number; asset: AssetRef; status: string; maintenanceType: string;
  canExecute: boolean;
  technician: Person | null; assignedBy: Person; cost: string; createdAt: string; startedAt: string | null;
  completedAt: string | null; description: string; completionNotes: string | null; damageReport: Pick<Report, "id" | "description"> | null;
}
interface Report {
  id: number; assetId: number; asset: AssetRef; reportType: string; incidentDate: string; reportedBy: Person;
  maintenanceType: "CORRECTIVE" | "PREVENTIVE" | null;
  status: string; description: string; resolution: string | null; maintenanceTasks?: { id: number; status: string }[];
}
interface Staff extends Person { roles: string[]; isActive: boolean }
const taskStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const types = ["CORRECTIVE", "PREVENTIVE"];
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cost: string | number) => money.format(Number(cost));
const choice = (name: string, label: string, values: string[]): ActionField => ({ name, label, type: "select", options: choices(...values), required: true });
const note = (name: string, label: string, length: number): ActionField => ({ name, label, type: "textarea", required: true, minLength: length, maxLength: 1000 });
const cost: ActionField = { name: "cost", label: "Repair Cost ($)", type: "number" };

const isOpenTask = ({ status }: { status: string }) => status === "PENDING" || status === "IN_PROGRESS";
const isOpenReport = ({ status }: Report) => status === "PENDING" || status === "UNDER_REVIEW";

function CreateTask({ staff, reports, fromReport, close }: { staff: Staff[]; reports: Report[]; fromReport?: Report; close?: () => void }) {
  const [open, setOpen] = useState(Boolean(fromReport));
  const assets = useRecords<AssetSummary>("/assets", open && !fromReport);
  const allowedAssets = (assets.data ?? []).filter((asset) => !["RETIRED", "LOST"].includes(asset.status));
  const assetOptions = allowedAssets.map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const updateOpen = (next: boolean) => { setOpen(next); if (!next) close?.(); };
  const issueOptions = reports.filter((report) => report.reportType === "DAMAGE" && isOpenReport(report));
  return <RecordAction label="Create Maintenance Task" submitLabel="Create Task" cancelButton
    endpoint="/maintenance-tasks" description={fromReport ? `DHR-${fromReport.id} · ${fromReport.asset.assetTag}` : "Schedule preventive or corrective maintenance for a physical asset."}
    trigger={fromReport ? null : <Button><Wrench data-icon="inline-start" />Create Task</Button>}
    control={{ open, onOpenChange: updateOpen }}
    body={fromReport ? { assetId: fromReport.assetId, damageReportId: fromReport.id } : undefined}
    initial={{ maintenanceType: fromReport?.maintenanceType ?? "CORRECTIVE", ...(fromReport ? { description: fromReport.description } : {}) }}
    fields={[
      ...(!fromReport ? [{ name: "assetId", label: "Asset", type: "select", required: true, options: assetOptions, encode: Number } as ActionField] : []),
      maintenanceTypeField,
      { name: "technicianId", label: "Assigned Technician", type: "select", options: staff.map((person) => ({ value: String(person.id), label: nameOf(person) })), encode: Number },
      ...(!fromReport ? [{ name: "damageReportId", label: "Related Damage Report (Optional)", type: "select", encode: Number,
        options: issueOptions.map((report) => ({ value: String(report.id), label: `DHR-${report.id} · ${report.asset.assetTag}` })) } as ActionField] : []),
      note("description", "Description", 5),
    ]} />;
}

function TechnicianAssignment({ task, staff, onSaved }: { task: Task; staff: Staff[]; onSaved?: () => void }) {
  const label = task.technician ? "Reassign Technician" : "Assign Technician";
  const current = task.technician;
  const options = current && !staff.some((person) => person.id === current.id) ? [...staff, current] : staff;
  return <RecordAction compact label={label} submitLabel={label} cancelButton endpoint={`/maintenance-tasks/${task.id}`} method="PATCH"
    onSaved={onSaved} successMessage={({ technicianId }) => {
      const technician = options.find((person) => String(person.id) === technicianId);
      if (technicianId === "unassigned") return `Technician removed from MNT-${task.id}`;
      return technician ? `MNT-${task.id} assigned to ${nameOf(technician)}` : `Technician assignment updated for MNT-${task.id}`;
    }}
    initial={{ technicianId: current ? String(current.id) : "unassigned" }}
    fields={[{ name: "technicianId", label: "Technician", type: "select", required: true,
      options: [{ value: "unassigned", label: "Unassigned" },
        ...options.map((person) => ({ value: String(person.id), label: nameOf(person) }))],
      encode: (value) => value === "unassigned" ? null : Number(value) }]} />;
}

function TaskDetails({ task, staff, operator, close, restoreFocus }: {
  task?: Task; staff: Staff[]; operator: boolean; close: () => void; restoreFocus: () => void;
}) {
  const openTask = task && isOpenTask(task);
  const endpoint = `/maintenance-tasks/${task?.id}`;
  return <Dialog open={Boolean(task)} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="sm:max-w-2xl" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogHeader><DialogTitle>Maintenance Task Details</DialogTitle><DialogDescription>{task ? `MNT-${task.id}` : "Maintenance record"}</DialogDescription></DialogHeader>
      {task && <>
        <DetailSection title="Asset and Task" fields={[
          { label: "Asset Tag & Model", value: `${task.asset.assetTag} · ${modelOf(task.asset)}` },
          { label: "Asset Status & Condition", value: `${formatStatus(task.asset.status)} · ${formatStatus(task.asset.condition)}` },
          { label: "Maintenance Type", value: formatStatus(task.maintenanceType) }, { label: "Status", value: <WorkflowStatus status={task.status} /> },
          { label: "Assigned Technician", value: <UserProfileLink person={task.technician} /> }, { label: "Assigned By", value: <UserProfileLink person={task.assignedBy} /> },
          { label: "Cost", value: dollars(task.cost) }, { label: "Started Date", value: stamp(task.startedAt) }, { label: "Completed Date", value: stamp(task.completedAt) },
          { label: "Description", value: task.description }, { label: "Completion Notes", value: task.completionNotes },
          { label: "Related Damage / Loss Report", value: task.damageReport ? `DHR-${task.damageReport.id} · ${task.damageReport.description}` : "—" },
        ]} />
        {openTask && <div className="flex flex-wrap items-center justify-end gap-2">
          {operator && <>
            <TechnicianAssignment task={task} staff={staff} onSaved={close} />
            <ConfirmRecordAction label="Cancel Task" description="Cancel this maintenance task?" method="PATCH" endpoint={endpoint} body={{ status: "CANCELLED" }}
              onSaved={close} successMessage={`Maintenance task MNT-${task.id} cancelled`} />
          </>}
          {task.canExecute && task.status === "PENDING" && <ConfirmRecordAction label="Start Task" description="Start work on this asset." method="PATCH" endpoint={endpoint} body={{ status: "IN_PROGRESS" }}
            onSaved={close} successMessage={`Maintenance task MNT-${task.id} started`} />}
          {task.canExecute && task.status === "IN_PROGRESS" && <RecordAction compact label="Complete Task" cancelButton endpoint={endpoint} method="PATCH"
            onSaved={close} successMessage={`Maintenance task MNT-${task.id} completed`}
            body={{ status: "COMPLETED" }} initial={{ resultingCondition: "GOOD", cost: String(task.cost) }}
            fields={[cost, note("completionNotes", "Completion Notes", 3), choice("resultingCondition", "Resulting Condition", [...assetConditions])]} />}
        </div>}
      </>}
    </DialogContent>
  </Dialog>;
}

function ReportDetails({ report, task, staff, close, onCreate, restoreFocus }: {
  report?: Report; task?: Task; staff: Staff[]; close: () => void; onCreate: (report: Report) => void; restoreFocus: () => void;
}) {
  const active = report && isOpenReport(report);
  return <Dialog open={Boolean(report)} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="sm:max-w-xl" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogHeader><DialogTitle>Damage / Loss Report</DialogTitle><DialogDescription>{report ? `DHR-${report.id}` : "Incident record"}</DialogDescription></DialogHeader>
      {report && <>
        <DetailSection title="Reported Incident" fields={[
          { label: "Asset Tag", value: report.asset.assetTag }, { label: "Type & Date", value: `${report.reportType} · ${report.incidentDate}` },
          ...(report.reportType === "DAMAGE" ? [{ label: "Maintenance Type", value: formatStatus(report.maintenanceType ?? "CORRECTIVE") }] : []),
          ...(task ? [{ label: "Assigned Technician", value: <UserProfileLink person={task.technician} /> }] : []),
          { label: "Reporter", value: <UserProfileLink person={report.reportedBy} /> }, { label: "Description", value: report.description },
          { label: "Report Status", value: <WorkflowStatus status={report.status} /> }, { label: "Resolution", value: report.resolution },
        ]} />
        {(active || task) && <div className="flex flex-wrap justify-end gap-2">
          {task && <TechnicianAssignment task={task} staff={staff} />}
          {active && report.reportType === "DAMAGE" && !report.maintenanceTasks?.some(isOpenTask) &&
            <Button size="sm" variant="outline" onClick={() => onCreate(report)}>Create Maintenance Task</Button>}
          {active && <RecordAction compact label="Save Review" cancelButton endpoint={`/damage-reports/${report.id}/review`}
            onSaved={close} successMessage={`Incident report DHR-${report.id} reviewed`}
            initial={{ resolution: report.resolution ?? "", status: "UNDER_REVIEW" }}
            fields={[choice("status", "Report Status", ["UNDER_REVIEW", "RESOLVED", "REJECTED"]), note("resolution", "Resolution", 3)]} />}
        </div>}
      </>}
    </DialogContent>
  </Dialog>;
}

function exportTasks(tasks: Task[]) {
  function cell(value: string) {
    const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  }
  const rows = [["Task ID", "Asset Tag", "Model", "Type", "Technician", "Status", "Created", "Cost", "Description"],
    ...tasks.map((task) => [`MNT-${task.id}`, task.asset.assetTag, modelOf(task.asset), task.maintenanceType, nameOf(task.technician), task.status, stamp(task.createdAt), String(task.cost), task.description])];
  const url = URL.createObjectURL(new Blob(["\uFEFF", rows.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "assetflow-maintenance-tasks.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Maintenance({ user }: { user: User }) {
  const operator = isOperator(user);
  const [params, setParams] = useSearchParams();
  const tab = operator && params.get("tab") === "damage" ? "damage" : "tasks";
  const tasksQuery = useRecords<Task>("/maintenance-tasks");
  const reportsQuery = useRecords<Report>("/damage-reports", operator);
  const incidentAssets = useRecords<AssetSummary>("/assets", operator && tab === "damage");
  const staffQuery = useRecords<Staff>("/users", operator, { isActive: true });
  const tasks = tasksQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const openIncidentAssets = new Set(reports.filter((report) =>
    isOpenReport(report) || report.maintenanceTasks?.some(isOpenTask)).map((report) => report.assetId));
  const reportAssetOptions = (incidentAssets.data ?? []).filter((asset) => asset.status !== "RETIRED" &&
    !(asset.assignedTo?.id === user.id && !asset.assignedTo.receiptConfirmed) && !openIncidentAssets.has(asset.id))
    .map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const staff = (staffQuery.data ?? []).filter((person) => person.roles.includes("TECHNICIAN"));
  const filterStaff = [...new Map([...staff, ...tasks.flatMap((task) => task.technician ?? [])].map((person) => [person.id, person])).values()];
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [tech, setTech] = useState("");
  const [search, setSearch] = useState("");
  const [reportType, setReportType] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reportPage, setReportPage] = useState(1);
  const taskDetails = useLinkedRowDetails("task");
  const reportDetails = useRowDetails();
  const [related, setRelated] = useState<Report | undefined>();
  const filter = (set: (value: string) => void) => (value: string) => { set(value); setPage(1); };
  const count = (value: string) => tasks.filter((task) => task.status === value).length;
  const filtered = tasks.filter((task) => (!status || task.status === status) && (!type || task.maintenanceType === type)
    && (!tech || String(task.technician?.id ?? "unassigned") === tech)
    && matches(search, `MNT-${task.id}`, task.asset.assetTag, modelOf(task.asset), nameOf(task.technician), task.description));
  const visibleReports = reports.filter((report) => (!reportType || report.reportType === reportType) &&
    matches(reportSearch, `DHR-${report.id}`, report.asset.assetTag, nameOf(report.reportedBy), report.description));
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="Maintenance" description="Execute preventive and corrective maintenance tasks and review reported asset damage or loss.">
      <ExportCsvButton title="Export maintenance tasks as CSV" disabled={!filtered.length || tasksQuery.isPending} onClick={() => exportTasks(filtered)} />
      {operator && (tab === "damage" ? <ReportIncident label="Report incident" assetOptions={reportAssetOptions}
        trigger={<Button disabled={!reportsQuery.isSuccess || !incidentAssets.isSuccess || !reportAssetOptions.length}>Report incident</Button>} />
        : <CreateTask staff={staff} reports={reports} />)}
    </WorkflowHeader>
    <WorkflowMetrics cards={[
      { label: "Pending Tasks", value: count("PENDING"), description: "Queued for technician start", color: "var(--dash-warning)", icon: Clock3 },
      { label: "In Progress", value: count("IN_PROGRESS"), description: "Active repair & diagnostics", color: "var(--dash-assigned)", icon: Wrench },
      { label: "Completed", value: count("COMPLETED"), description: "Finished with notes & cost", color: "var(--dash-available)", icon: CheckCircle2 },
      { label: "Total Maintenance Cost", value: dollars(tasks.reduce((sum, task) => sum + Number(task.cost), 0)), description: "Recorded across all tasks", icon: Wallet },
    ].map((card) => ({ ...card, value: tasksQuery.isSuccess ? card.value : "—" }))} />
    <Tabs.Root value={tab} onValueChange={(value) => setParams(value === "damage" ? { tab: value } : {})} className="grid gap-4">
      <Tabs.List aria-label="Maintenance views" className="flex flex-wrap gap-2 border-b">
        {[{ value: "tasks", label: "Maintenance Tasks", count: tasks.length, icon: Wrench },
          ...(operator ? [{ value: "damage", label: "Damage & Loss Queue", count: reports.length, icon: TriangleAlert }] : [])].map(({ value, label, count: size, icon: Icon }) =>
          <Tabs.Trigger key={value} value={value} className="flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-primary">
            <Icon className="size-4" />{label}<span className="dash-mono rounded-sm bg-muted px-1.5">{size}</span>
          </Tabs.Trigger>)}
      </Tabs.List>
      <Tabs.Content value="tasks" className="grid gap-4">
        <WorkflowFilterBar
          label="Task Filters"
          chips={
            <WorkflowChips label="Task status" value={status} change={filter(setStatus)} items={[
              { value: "", label: "All", count: tasks.length }, ...taskStatuses.map((value) => ({ value, label: formatStatus(value), count: count(value) })),
            ]} />
          }
        >
          <WorkflowSearch label="Search maintenance tasks…" value={search} change={filter(setSearch)} />
          <WorkflowFilter label="Maintenance type" value={type} onChange={filter(setType)} options={[{ value: "", label: "Maintenance Type: All" }, ...choices(...types)]} />
          {operator && <WorkflowFilter label="Technician" value={tech} onChange={filter(setTech)} options={[
            { value: "", label: "Technician: All" }, ...filterStaff.map((person) => ({ value: String(person.id), label: nameOf(person) })), { value: "unassigned", label: "Unassigned" },
          ]} />}
        </WorkflowFilterBar>
        <WorkflowTable title="Maintenance Tasks" unit="tasks" rows={filtered} page={page} setPage={setPage} loading={tasksQuery.isPending}
          error={tasksQuery.error} retry={() => void tasksQuery.refetch()} empty="No matching maintenance tasks"
          headers={["Task ID", "Asset", "Maintenance Type", "Technician", "Status", "Created Date"]}
          render={(task) => <>
            <TableCell><RowDetailButton className="font-mono text-xs" aria-label={`Details for MNT-${task.id}`}
              onClick={(event) => taskDetails.open(event, task.id)}>MNT-{task.id}</RowDetailButton></TableCell>
            <TableCell>{operator ? <DetailLink className="font-mono text-xs text-primary hover:underline" to={`/inventory/${task.assetId}`}>{task.asset.assetTag}</DetailLink> : <span className="font-mono text-xs">{task.asset.assetTag}</span>}
              <p className="text-xs text-muted-foreground">{modelOf(task.asset)}</p></TableCell>
            <TableCell className="text-xs">{formatStatus(task.maintenanceType)}</TableCell><TableCell className="text-xs"><UserProfileLink person={task.technician} label={task.technician ? undefined : "Unassigned"} /></TableCell>
            <TableCell><WorkflowStatus status={task.status} /></TableCell><TableCell className="dash-mono">{stamp(task.createdAt)}</TableCell>
          </>} />
      </Tabs.Content>
      {operator && <Tabs.Content value="damage" className="grid gap-4">
        <WorkflowFilterBar
          label="Damage Report Filters"
          chips={
            <WorkflowChips label="Report type" value={reportType} change={(value) => { setReportType(value); setReportPage(1); }}
              items={[{ value: "", label: "All Reports" }, ...choices("DAMAGE", "LOSS")]} />
          }
        >
          <WorkflowSearch label="Search damage and loss reports…" value={reportSearch} change={(value) => { setReportSearch(value); setReportPage(1); }} />
        </WorkflowFilterBar>
        <WorkflowTable title="Damage & Loss Reports" unit="reports" rows={visibleReports} page={reportPage} setPage={setReportPage}
          loading={reportsQuery.isPending} error={reportsQuery.error} retry={() => void reportsQuery.refetch()} empty="No matching damage or loss reports"
          headers={["Report ID", "Asset Tag", "Report Type", "Reported By", "Incident Date", "Status", "Description", "Resolution"]}
          render={(report) => <>
            <TableCell><RowDetailButton className="font-mono text-xs" aria-label={`Details for DHR-${report.id}`}
              onClick={(event) => reportDetails.open(event, report.id)}>DHR-{report.id}</RowDetailButton></TableCell>
            <TableCell><DetailLink className="font-mono text-xs text-primary hover:underline" to={`/inventory/${report.assetId}`}>{report.asset.assetTag}</DetailLink></TableCell>
            <TableCell><WorkflowStatus status={report.reportType} /></TableCell><TableCell className="text-xs"><UserProfileLink person={report.reportedBy} /></TableCell>
            <TableCell className="dash-mono">{report.incidentDate}</TableCell><TableCell><WorkflowStatus status={report.status} /></TableCell>
            <TableCell className="max-w-48 truncate text-xs" title={report.description}>{report.description}</TableCell>
            <TableCell className="max-w-44 truncate text-xs" title={report.resolution ?? undefined}>{report.resolution ?? "—"}</TableCell>
          </>} />
      </Tabs.Content>}
    </Tabs.Root>
    <TaskDetails task={tasks.find((row) => row.id === taskDetails.id)} staff={staff} operator={operator}
      close={taskDetails.close} restoreFocus={taskDetails.restoreFocus} />
    <ReportDetails report={reports.find((row) => row.id === reportDetails.id)} close={reportDetails.close} staff={staff}
      task={tasks.find((task) => task.damageReport && task.damageReport.id === reportDetails.id && isOpenTask(task))}
      restoreFocus={reportDetails.restoreFocus} onCreate={(report) => { reportDetails.close(); setRelated(report); }} />
    {related && <CreateTask staff={staff} reports={reports} fromReport={related} close={() => setRelated(undefined)} />}
  </div>;
}
