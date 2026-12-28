import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { User } from "@/features/auth";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowSearch,
  type Named,
} from "@/shared/workflow-ui";
import type { AssignmentStage } from "../lib/assignments.types";
import { AssignAssetDialog } from "./AssignAssetDialog";

export function AssignmentsToolbar({
  user,
  stage,
  statusItems,
  onStageChange,
  department,
  departments,
  onDepartmentChange,
  type,
  onTypeChange,
  searchInput,
  filtersApplied,
  onReset,
  canExport,
  onExport,
}: {
  user: User;
  stage: AssignmentStage;
  statusItems: { value: AssignmentStage; label: string; count?: number }[];
  onStageChange: (value: AssignmentStage) => void;
  department: string;
  departments: Named[];
  onDepartmentChange: (value: string) => void;
  type: string;
  onTypeChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  onReset: () => void;
  canExport: boolean;
  onExport: () => void;
}) {
  return (
    <WorkflowFilterBar
      responsive
      label="Assignment filters"
      chips={
        <WorkflowChips
          segmented
          label="Assignment status"
          value={stage}
          change={onStageChange}
          items={statusItems}
        />
      }
      actions={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={!canExport}
            onClick={onExport}
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            Export CSV
          </Button>
          <AssignAssetDialog user={user} />
        </>
      }
      search={
        <WorkflowSearch
          label="Search assignments by ID, model, tag, or employee"
          placeholder="Search ID, model, tag, employee…"
          {...searchInput}
        />
      }
    >
      <WorkflowFilter
        label="Department"
        fieldLabel="Department"
        value={department}
        onChange={onDepartmentChange}
        options={[
          { value: "", label: "All" },
          ...[...departments]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(({ id, name }) => ({ value: String(id), label: name })),
        ]}
      />
      <WorkflowFilter
        label="Assignment type"
        fieldLabel="Type"
        value={type}
        onChange={onTypeChange}
        options={[
          { value: "", label: "All" },
          { value: "request", label: "Request-based" },
          { value: "direct", label: "Direct" },
        ]}
      />
      <ResetFiltersButton
        disabled={!filtersApplied}
        onReset={onReset}
      />
    </WorkflowFilterBar>
  );
}
