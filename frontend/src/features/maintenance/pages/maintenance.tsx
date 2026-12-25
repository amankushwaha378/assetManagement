import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { AssetIdentity } from "@/shared/asset-ui";
import { useState } from "react";
import { ClipboardCheck, Download, TriangleAlert, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { useUrlFilter } from "@/lib/use-url-filter";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { type AssetSummary } from "@/services/assets";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { downloadCsv } from "@/lib/csv";
import { choices } from "@/shared/record-action";
import { ReportIncident } from "../components/report-incident";
import {
  RowDetailButton,
  useLinkedRowDetails,
  useRowDetails,
} from "@/shared/row-action";
import {
  ResetFiltersButton,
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
import {
  CreateTask,
  maintenanceTaskActions,
  TaskDetails,
} from "../components/maintenance-task-actions";
import { RecordRowMenu } from "@/shared/record-row-menu";
import {
  isOpenReport,
  isOpenTask,
  type Report,
  type Task,
} from "../maintenance-records";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";

const taskStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const reportStatuses = ["PENDING", "UNDER_REVIEW", "RESOLVED", "REJECTED"];
const types = ["CORRECTIVE", "PREVENTIVE"];
const taskColumnPriorities = {
  Asset: "medium",
  "Maintenance Type": "medium",
  "Created Date": "wide",
} as const;
function exportTasks(tasks: Task[]) {
  const rows = [
    [
      "Task ID",
      "Asset Tag",
      "Model",
      "Type",
      "Technician",
      "Status",
      "Created",
      "Cost",
      "Description",
    ],
    ...tasks.map((task) => [
      `MNT-${task.id}`,
      task.asset.assetTag,
      modelOf(task.asset),
      task.maintenanceType,
      nameOf(task.technician),
      task.status,
      stamp(task.createdAt),
      String(task.cost),
      task.description,
    ]),
  ];
  downloadCsv("assetflow-maintenance-tasks.csv", rows);
}

export function Maintenance({ user }: { user: User }) {
  const operator = isOperator(user);
  const [params, setParams] = useSearchParams();
  const tab = operator && params.get("tab") === "damage" ? "damage" : "tasks";
  const tasksQuery = useMaintenanceTasks();
  const reportsQuery = useRecords<Report>("/damage-reports", operator);
  const incidentAssets = useRecords<AssetSummary>(
    "/assets",
    operator && tab === "damage",
  );
  const staffQuery = useMaintenanceStaff(operator);
  const tasks = tasksQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const openTasksByReport = new Map<number, Task>();
  for (const task of tasks) {
    if (task.damageReport && isOpenTask(task))
      openTasksByReport.set(task.damageReport.id, task);
  }
  const openIncidentAssets = new Set(
    reports
      .filter(
        (report) =>
          isOpenReport(report) || report.maintenanceTasks?.some(isOpenTask),
      )
      .map((report) => report.assetId),
  );
  const reportAssetOptions = (incidentAssets.data ?? [])
    .filter(
      (asset) =>
        !["RETIRED", "LOST"].includes(asset.status) &&
        !(
          asset.assignedTo?.id === user.id && !asset.assignedTo.receiptConfirmed
        ) &&
        !openIncidentAssets.has(asset.id),
    )
    .map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const staff = (staffQuery.data ?? []).filter((person) =>
    person.roles.includes("TECHNICIAN"),
  );
  const filterStaff = [
    ...new Map(
      [...staff, ...tasks.flatMap((task) => task.technician ?? [])].map(
        (person) => [person.id, person],
      ),
    ).values(),
  ];
  const [status, setStatus] = useUrlFilter(
    "status",
    ["", "open", ...taskStatuses],
    "",
  );
  const [reportStatus, setReportStatus] = useUrlFilter(
    "reportStatus",
    ["", ...reportStatuses],
    "",
  );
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
  const filter = (set: (value: string) => void) => (value: string) => {
    set(value);
    setPage(1);
  };
  const count = (value: string) =>
    tasks.filter((task) =>
      value === "open" ? isOpenTask(task) : task.status === value,
    ).length;
  const filtered = sortRecords(
    tasks.filter(
      (task) =>
        (!status ||
          (status === "open" ? isOpenTask(task) : task.status === status)) &&
        (!type || task.maintenanceType === type) &&
        (!tech || String(task.technician?.id ?? "unassigned") === tech) &&
        matches(
          search,
          `MNT-${task.id}`,
          task.asset.assetTag,
          modelOf(task.asset),
          nameOf(task.technician),
          task.description,
        ),
    ),
    sort.value,
    (task) => task.createdAt,
    { name: (task) => task.asset.assetTag },
  );
  const visibleReports = reports.filter(
    (report) =>
      (!reportStatus || report.status === reportStatus) &&
      (!reportType || report.reportType === reportType) &&
      matches(
        reportSearch,
        `DHR-${report.id}`,
        report.asset.assetTag,
        nameOf(report.reportedBy),
        report.description,
      ),
  );
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Maintenance"
        description="Execute preventive and corrective maintenance tasks and review reported asset damage or loss."
      />
      <Tabs.Root
        value={tab}
        onValueChange={(value) =>
          setParams((current) => {
            const next = new URLSearchParams(current);
            if (value === "damage") next.set("tab", value);
            else next.delete("tab");
            next.delete("task");
            return next;
          })
        }
        className="grid min-w-0 gap-4"
      >
        <WorkflowTabsList
          compact
          label="Maintenance views"
          items={[
            {
              value: "tasks",
              label: "Maintenance Tasks",
              count: tasks.length,
              icon: Wrench,
            },
            ...(operator
              ? [
                  {
                    value: "damage",
                    label: "Damage & Loss Queue",
                    count: reports.length,
                    icon: TriangleAlert,
                  },
                ]
              : []),
          ]}
        />
        <Tabs.Content value="tasks" className="grid min-w-0 gap-4">
          <WorkflowFilterBar
            responsive
            label="Task Filters"
            chips={
              <WorkflowChips
                segmented
                label="Task status"
                value={status}
                change={filter(setStatus)}
                items={[
                  { value: "", label: "All", count: tasks.length },
                  ...(status === "open"
                    ? [
                        {
                          value: "open",
                          label: "Open tasks",
                          count: count("open"),
                        },
                      ]
                    : []),
                  ...taskStatuses.map((value) => ({
                    value,
                    label: formatStatus(value),
                    count: count(value),
                  })),
                ]}
              />
            }
            actions={
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!tasksQuery.isSuccess || !filtered.length}
                  onClick={() => exportTasks(filtered)}
                >
                  <Download data-icon="inline-start" aria-hidden="true" />
                  Export CSV
                </Button>
                {operator && <CreateTask staff={staff} reports={reports} />}
              </>
            }
            search={
              <WorkflowSearch
                label="Search maintenance tasks…"
                placeholder="Search tasks…"
                {...searchInput}
              />
            }
          >
            <WorkflowFilter
              label="Maintenance type"
              fieldLabel="Type"
              value={type}
              onChange={filter(setType)}
              options={[{ value: "", label: "All" }, ...choices(...types)]}
            />
            {operator && (
              <WorkflowFilter
                label="Technician"
                value={tech}
                onChange={filter(setTech)}
                options={[
                  { value: "", label: "All" },
                  ...filterStaff.map((person) => ({
                    value: String(person.id),
                    label: nameOf(person),
                  })),
                  { value: "unassigned", label: "Unassigned" },
                ]}
              />
            )}
            <ResetFiltersButton
              disabled={
                !search.trim() &&
                !status &&
                !type &&
                !tech &&
                sort.value === "newest"
              }
              onReset={() => {
                resetSearch();
                setStatus("");
                setType("");
                setTech("");
                sort.onChange("newest");
              }}
            />
          </WorkflowFilterBar>
          <WorkflowTable
            title="Maintenance Tasks"
            unit="tasks"
            rows={filtered}
            page={page}
            setPage={setPage}
            loading={tasksQuery.isPending}
            error={tasksQuery.error}
            retry={() => void tasksQuery.refetch()}
            empty="No matching maintenance tasks"
            sortHeaders={{ Asset: sort.name, "Created Date": sort.date }}
            headers={[
              "Task ID",
              "Asset",
              "Maintenance Type",
              "Technician",
              "Status",
              "Created Date",
              "Actions",
            ]}
            columnPriorities={taskColumnPriorities}
            render={(task) => {
              const recordCode = `MNT-${task.id}`;
              const assetIdentity = (
                <AssetIdentity
                  label={modelOf(task.asset)}
                  tag={task.asset.assetTag}
                />
              );
              return (
                <>
                  <TableCell>
                    <RowDetailButton
                      id={`maintenance-detail-${recordCode}`}
                      data-row-action={undefined}
                      className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                      aria-label={`Details for ${recordCode}`}
                      onClick={(event) => taskDetails.open(event, task.id)}
                    >
                      {recordCode}
                    </RowDetailButton>
                    <div className="@min-[36rem]/responsive-table:hidden">
                      {assetIdentity}
                    </div>
                  </TableCell>
                  <TableCell data-column-priority={taskColumnPriorities.Asset}>
                    {assetIdentity}
                  </TableCell>
                  <TableCell
                    data-column-priority={
                      taskColumnPriorities["Maintenance Type"]
                    }
                    className="text-xs"
                  >
                    {formatStatus(task.maintenanceType)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {task.technician ? nameOf(task.technician) : "Unassigned"}
                  </TableCell>
                  <TableCell>
                    <WorkflowStatus status={task.status} />
                  </TableCell>
                  <TableCell
                    data-column-priority={taskColumnPriorities["Created Date"]}
                    className="dash-mono"
                  >
                    <time dateTime={task.createdAt}>
                      {stamp(task.createdAt)}
                    </time>
                  </TableCell>
                  <TableCell className="w-px text-right">
                    <RecordRowMenu
                      recordCode={recordCode}
                      detailButtonId={`maintenance-detail-${recordCode}`}
                      actions={[
                        ...maintenanceTaskActions(task, staff, operator),
                        ...(task.status === "PENDING" && task.canExecute && task.asset.status !== "LOST"
                          ? [{
                              label: "Complete Task",
                              icon: ClipboardCheck,
                              unavailableReason: "Start the task before completing it.",
                            }]
                          : []),
                      ]}
                    />
                  </TableCell>
                </>
              );
            }}
          />
        </Tabs.Content>
        {operator && (
          <Tabs.Content value="damage" className="grid min-w-0 gap-4">
            <DamageReportQueue
              reportsQuery={reportsQuery}
              visibleReports={visibleReports}
              reportType={reportType}
              reports={reports}
              staff={staff}
              openTasksByReport={openTasksByReport}
              status={reportStatus}
              statusOptions={reportStatuses}
              setStatus={(value) => {
                setReportStatus(value);
                setReportPage(1);
              }}
              setReportType={setReportType}
              reportSearchInput={reportSearchInput}
              reportPage={reportPage}
              resetReportSearch={resetReportSearch}
              actions={
                <ReportIncident
                  responsive
                  label="Report incident"
                  assetOptions={reportAssetOptions}
                  trigger={
                    <Button
                      disabled={
                        !reportsQuery.isSuccess ||
                        !incidentAssets.isSuccess ||
                        !reportAssetOptions.length
                      }
                    >
                      Report incident
                    </Button>
                  }
                />
              }
              setReportPage={setReportPage}
              openReport={reportDetails.open}
            />
          </Tabs.Content>
        )}
      </Tabs.Root>
      <TaskDetails
        task={tasks.find((row) => row.id === taskDetails.id)}
        staff={staff}
        operator={operator}
        close={taskDetails.close}
        restoreFocus={taskDetails.restoreFocus}
      />
      <ReportDetails
        report={reports.find((row) => row.id === reportDetails.id)}
        close={reportDetails.close}
        staff={staff}
        task={
          reportDetails.id === null
            ? undefined
            : openTasksByReport.get(reportDetails.id)
        }
        restoreFocus={reportDetails.restoreFocus}
        onCreate={(report) => {
          reportDetails.close();
          setRelated(report);
        }}
      />
      {related && (
        <CreateTask
          staff={staff}
          reports={reports}
          fromReport={related}
          close={() => setRelated(undefined)}
        />
      )}
    </div>
  );
}
