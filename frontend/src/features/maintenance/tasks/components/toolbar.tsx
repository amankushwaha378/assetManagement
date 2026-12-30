import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import type { Person } from "@/lib/record-format";
import { WorkflowChips, WorkflowFilter, modelOf } from "@/shared/workflow-ui";
import { isOpenTask, type Report, type Staff, type Task } from "../../lib/maintenance.types";
import { CreateTask } from "./form-dialog";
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

export function TasksToolbar({
  tasks,
  filtered,
  reports,
  staff,
  technicianOptions,
  operator,
  ready,
  status,
  statuses,
  type,
  technician,
  onStatusChange,
  onTypeChange,
  onTechnicianChange,
  searchInput,
  filtersApplied,
  onReset,
}: {
  tasks: Task[];
  filtered: Task[];
  reports: Report[];
  staff: Staff[];
  technicianOptions: Person[];
  operator: boolean;
  ready: boolean;
  status: string;
  statuses: string[];
  type: string;
  technician: string;
  onStatusChange: (value: string) => void;
  onTypeChange: (value: string) => void;
  onTechnicianChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  return (
    <section aria-label="Task Filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <WorkflowChips
          segmented
          label="Task status"
          value={status}
          change={onStatusChange}
          items={[
            { value: "", label: "All", count: tasks.length },
            ...(status === "open"
              ? [{ value: "open", label: "Open tasks", count: tasks.filter(isOpenTask).length }]
              : []),
            ...statuses.map((value) => ({
              value,
              label: formatStatus(value),
              count: tasks.filter((task) => task.status === value).length,
            })),
          ]}
        />
        <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <Button
            type="button"
            variant="outline"
            disabled={!ready || !filtered.length}
            onClick={() => exportTasks(filtered)}
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            Export CSV
          </Button>
          {operator && <CreateTask staff={staff} reports={reports} />}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search maintenance tasks.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search tasks."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <WorkflowFilter
            label="Maintenance type"
            fieldLabel="Type"
            value={type}
            onChange={onTypeChange}
            options={[
              { value: "", label: "All" },
              { value: "CORRECTIVE", label: "Corrective" },
              { value: "PREVENTIVE", label: "Preventive" },
            ]}
          />
          {operator && (
            <WorkflowFilter
              label="Technician"
              value={technician}
              onChange={onTechnicianChange}
              options={[
                { value: "", label: "All" },
                ...technicianOptions.map((person) => ({
                  value: String(person.id),
                  label: nameOf(person),
                })),
                { value: "unassigned", label: "Unassigned" },
              ]}
            />
          )}
          <Button
            type="button"
            variant="ghost"
            disabled={!filtersApplied}
            onClick={onReset}
            className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
          >
            Reset filters
          </Button>
        </div>
      </div>
    </section>
  );
}
