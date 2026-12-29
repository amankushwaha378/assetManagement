import type { ColumnDef } from "@tanstack/react-table";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { nameOf, stamp } from "@/lib/record-format";
import type { Department } from "../lib/types";
import { RowDetailButton } from "@/shared/row-action";

export interface DepartmentsColumnsProps {
  onOpenDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  onEdit: (department: Department) => void;
  onDelete: (department: Department) => void;
}

export const getDepartmentsColumns = ({
  onOpenDetails,
  onEdit,
  onDelete,
}: DepartmentsColumnsProps): ColumnDef<Department, unknown>[] => [
  {
    id: "Department Name",
    header: "Department Name",
    accessorKey: "name",
    cell: ({ row }) => {
      const department = row.original;
      return (
        <>
          <RowDetailButton
            data-row-action={undefined}
            className="min-w-0 cursor-pointer rounded-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={`Details for ${department.name}`}
            onClick={(event) => onOpenDetails(event, department.id)}
          >
            {department.name}
          </RowDetailButton>
          <div className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
            Manager: {nameOf(department.manager)}
          </div>
        </>
      );
    },
  },
  {
    id: "Description",
    header: "Description",
    accessorKey: "description",
    cell: ({ row }) => (
      <span className="line-clamp-2 whitespace-normal text-muted-foreground wrap-anywhere">
        {row.original.description || "—"}
      </span>
    ),
  },
  {
    id: "Department Manager",
    header: "Department Manager",
    accessorFn: (row) => nameOf(row.manager),
    cell: ({ row }) => (
      <span className="line-clamp-2 whitespace-normal text-muted-foreground wrap-anywhere">
        {nameOf(row.original.manager)}
      </span>
    ),
  },
  {
    id: "Active Employees",
    header: "Active Employees",
    accessorKey: "memberCount",
    cell: ({ row }) => (
      <span className="line-clamp-2 whitespace-normal text-muted-foreground wrap-anywhere">
        {row.original.memberCount}
      </span>
    ),
  },
  {
    id: "Created Date",
    header: "Created Date",
    accessorFn: (row) => stamp(row.createdAt),
    cell: ({ row }) => (
      <span className="line-clamp-2 whitespace-normal text-muted-foreground wrap-anywhere">
        {stamp(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: "Actions",
    header: "Actions",
    cell: ({ row }) => {
      const department = row.original;
      return (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${department.name}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem onSelect={() => onEdit(department)}>
              <Pencil aria-hidden="true" />
              Edit Department
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onDelete(department)}
            >
              <Trash2 aria-hidden="true" />
              Remove Department
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
