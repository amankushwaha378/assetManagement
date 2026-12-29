import { Download, TriangleAlert, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { Button } from "@/components/ui/button";
import { isOperator, type User } from "@/features/auth";
import { nameOf, formatStatus } from "@/lib/record-format";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { choices } from "@/shared/record-action";
import { useLinkedRowDetails, useRowDetails } from "@/hooks/use-row-details";
import {
  ResetFiltersButton, WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader,
  WorkflowSearch, WorkflowTabsList, matches, modelOf,
} from "@/shared/workflow-ui";
import { DamageReportQueue } from "../components/DamageReportQueue";
import { MaintenanceTable, exportTasks } from "../components/MaintenanceTable";
import { ReportDetails } from "../components/ReportDetails";
import { ReportIncident } from "../components/ReportIncident";
import { TaskDetails } from "../components/TaskDetails";
import { CreateTask } from "../components/TaskForms";
import { useIncidentReports, useMaintenanceAssets, useMaintenanceStaff, useMaintenanceTasks } from "@/hooks/useMaintenance";
import { isOpenReport, isOpenTask, type Report, type Task } from "../lib/maintenance.types";

const taskStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const reportStatuses = ["PENDING", "UNDER_REVIEW", "RESOLVED", "REJECTED"];
const types = ["CORRECTIVE", "PREVENTIVE"];
export default function MaintenancePage({ user }: { user: User }) {
  const operator = isOperator(user);
  const [params, setParams] = useSearchParams();
  const tab = operator && params.get("tab") === "damage" ? "damage" : "tasks";
  const tasksQuery = useMaintenanceTasks();
  const reportsQuery = useIncidentReports(operator);
  const incidentAssets = useMaintenanceAssets(operator && tab === "damage");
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
          <MaintenanceTable
            rows={filtered}
            staff={staff}
            operator={operator}
            page={page}
            setPage={setPage}
            loading={tasksQuery.isPending}
            error={tasksQuery.error}
            retry={() => void tasksQuery.refetch()}
            sort={sort}
            openDetails={taskDetails.open}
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
