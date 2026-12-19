import { RecordSort, sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState } from "react";
import { TriangleAlert, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { type AssetSummary } from "@/services/assets";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import {
  useExportSelection } from "@/components/data-table/export-selection";
import { formatCsvRows } from "@/lib/csv";
import { choices } from "@/shared/record-action";
import { ReportIncident } from "../components/report-incident";
import { RowDetailButton,
  useLinkedRowDetails,
  useRowDetails } from "@/shared/row-action";
import {
  ResetFiltersButton,
  ExportCsvButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowStatus,
  WorkflowTable,
  WorkflowTabsList,
  matches,
  modelOf,
  useRecords,
} from "@/shared/workflow-ui";
import { DamageReportQueue, ReportDetails } from "../components/damage-reports";
import { useMaintenanceStaff, useMaintenanceTasks } from "../api/maintenance";
import { CreateTask, TaskDetails } from "../components/maintenance-task-actions";
import { isOpenReport, isOpenTask, type Report, type Task } from "../maintenance-records";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";

const taskStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const types = ["CORRECTIVE", "PREVENTIVE"];
const taskColumnPriorities = {
  Asset: "medium",
  "Maintenance Type": "medium",
  "Created Date": "wide",
} as const;
function exportTasks(tasks: Task[]) {
  const rows = [["Task ID", "Asset Tag", "Model", "Type", "Technician", "Status", "Created", "Cost", "Description"],
    ...tasks.map((task) => [`MNT-${task.id}`, task.asset.assetTag, modelOf(task.asset), task.maintenanceType, nameOf(task.technician), task.status, stamp(task.createdAt), String(task.cost), task.description])];
  const url = URL.createObjectURL(new Blob(["\uFEFF", formatCsvRows(rows)], { type: "text/csv;charset=utf-8" }));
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
  const tasksQuery = useMaintenanceTasks();
  const reportsQuery = useRecords<Report>("/damage-reports", operator);
  const incidentAssets = useRecords<AssetSummary>("/assets", operator && tab === "damage");
  const staffQuery = useMaintenanceStaff(operator);
  const tasks = tasksQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const openIncidentAssets = new Set(reports.filter((report) =>
    isOpenReport(report) || report.maintenanceTasks?.some(isOpenTask)).map((report) => report.assetId));
  const reportAssetOptions = (incidentAssets.data ?? []).filter((asset) => !["RETIRED", "LOST"].includes(asset.status) &&
    !(asset.assignedTo?.id === user.id && !asset.assignedTo.receiptConfirmed) && !openIncidentAssets.has(asset.id))
    .map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const staff = (staffQuery.data ?? []).filter((person) => person.roles.includes("TECHNICIAN"));
  const filterStaff = [...new Map([...staff, ...tasks.flatMap((task) => task.technician ?? [])].map((person) => [person.id, person])).values()];
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [tech, setTech] = useState("");
  const [reportType, setReportType] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const [reportPage, setReportPage] = useState(1);
  const {
    search: reportSearch,
    searchInput: reportSearchInput,
    resetSearch: resetReportSearch,
  } = useSearchFilter(setReportPage);
  const taskDetails = useLinkedRowDetails("task");
  const reportDetails = useRowDetails();
  const [related, setRelated] = useState<Report | undefined>();
  const filter = (set: (value: string) => void) => (value: string) => { set(value); setPage(1); };
  const count = (value: string) => tasks.filter((task) => task.status === value).length;
  const filtered = sortRecords(tasks.filter((task) => (!status || task.status === status) && (!type || task.maintenanceType === type)
    && (!tech || String(task.technician?.id ?? "unassigned") === tech)
    && matches(search, `MNT-${task.id}`, task.asset.assetTag, modelOf(task.asset), nameOf(task.technician), task.description)),
  sort.value, (task) => task.createdAt, { name: (task) => task.asset.assetTag });
  const selection = useExportSelection(filtered, (task) => `MNT-${task.id}`, JSON.stringify([tab, status, type, tech, search]));
  const visibleReports = reports.filter((report) => (!reportType || report.reportType === reportType) &&
    matches(reportSearch, `DHR-${report.id}`, report.asset.assetTag, nameOf(report.reportedBy), report.description));
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader compact title="Maintenance" description="Execute preventive and corrective maintenance tasks and review reported asset damage or loss.">
      {tab === "tasks" && <ExportCsvButton title="Export maintenance tasks as CSV" disabled={!tasksQuery.isSuccess}
        selectedCount={selection.selectedRows.length} totalCount={filtered.length}
        onExport={(scope) => exportTasks(scope === "all" ? filtered : selection.selectedRows)} />}
      {operator && (tab === "damage" ? <ReportIncident responsive label="Report incident" assetOptions={reportAssetOptions}
        trigger={<Button disabled={!reportsQuery.isSuccess || !incidentAssets.isSuccess || !reportAssetOptions.length}>Report incident</Button>} />
        : <CreateTask staff={staff} reports={reports} />)}
    </WorkflowHeader>
    <Tabs.Root value={tab} onValueChange={(value) => setParams(value === "damage" ? { tab: value } : {})} className="grid min-w-0 gap-4">
      <WorkflowTabsList compact label="Maintenance views" items={[
        { value: "tasks", label: "Maintenance Tasks", count: tasks.length, icon: Wrench },
        ...(operator ? [{ value: "damage", label: "Damage & Loss Queue", count: reports.length, icon: TriangleAlert }] : []),
      ]} />
      <Tabs.Content value="tasks" className="grid min-w-0 gap-4">
        <WorkflowFilterBar
          responsive
          label="Task Filters"
          chips={
            <WorkflowChips label="Task status" value={status} change={filter(setStatus)} items={[
              { value: "", label: "All", count: tasks.length }, ...taskStatuses.map((value) => ({ value, label: formatStatus(value), count: count(value) })),
            ]} />
          }
        >
          <WorkflowSearch label="Search maintenance tasks…" placeholder="Search tasks…" {...searchInput} />
          <WorkflowFilter label="Maintenance type" value={type} onChange={filter(setType)} options={[{ value: "", label: "Type: All" }, ...choices(...types)]} />
          {operator && <WorkflowFilter label="Technician" value={tech} onChange={filter(setTech)} options={[
            { value: "", label: "Technician: All" }, ...filterStaff.map((person) => ({ value: String(person.id), label: nameOf(person) })), { value: "unassigned", label: "Unassigned" },
          ]} />}
          <RecordSort {...sort} name="Asset tag" />
          <ResetFiltersButton onReset={() => {
            resetSearch(); setStatus(""); setType(""); setTech(""); sort.onChange("newest");
          }} />
        </WorkflowFilterBar>
        <WorkflowTable title="Maintenance Tasks" unit="tasks" rows={filtered} selection={selection} page={page} setPage={setPage} loading={tasksQuery.isPending}
          error={tasksQuery.error} retry={() => void tasksQuery.refetch()} empty="No matching maintenance tasks"
          headers={["Task ID", "Asset", "Maintenance Type", "Technician", "Status", "Created Date"]}
          columnPriorities={taskColumnPriorities}
          render={(task) => {
            const assetTag = operator
              ? <DetailLink className="font-mono text-xs text-primary hover:underline" to={`/inventory/${task.assetId}`}>{task.asset.assetTag}</DetailLink>
              : <span className="font-mono text-xs">{task.asset.assetTag}</span>;
            return <>
              <TableCell>
                <RowDetailButton className="font-mono text-xs whitespace-nowrap" aria-label={`Details for MNT-${task.id}`}
                  onClick={(event) => taskDetails.open(event, task.id)}>MNT-{task.id}</RowDetailButton>
                <div className="@min-[36rem]/responsive-table:hidden">{assetTag}</div>
              </TableCell>
              <TableCell data-column-priority={taskColumnPriorities.Asset}>
                {assetTag}<p className="text-xs text-muted-foreground">{modelOf(task.asset)}</p>
              </TableCell>
              <TableCell data-column-priority={taskColumnPriorities["Maintenance Type"]} className="text-xs">{formatStatus(task.maintenanceType)}</TableCell>
              <TableCell className="text-xs"><UserProfileLink person={task.technician} label={task.technician ? undefined : "Unassigned"} /></TableCell>
              <TableCell><WorkflowStatus status={task.status} /></TableCell>
              <TableCell data-column-priority={taskColumnPriorities["Created Date"]} className="dash-mono">
                <time dateTime={task.createdAt}>{stamp(task.createdAt)}</time>
              </TableCell>
            </>;
          }} />
      </Tabs.Content>
      {operator && <Tabs.Content value="damage" className="grid min-w-0 gap-4">
        <DamageReportQueue reportsQuery={reportsQuery} visibleReports={visibleReports} reportType={reportType}
          setReportType={setReportType} reportSearchInput={reportSearchInput} reportPage={reportPage}
          resetReportSearch={resetReportSearch}
          setReportPage={setReportPage} openReport={reportDetails.open} />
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
