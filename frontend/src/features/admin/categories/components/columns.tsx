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
import { stamp } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import type { Category } from "../lib/types";

export function getCategoriesColumns({
  onOpenDetails,
  onEdit,
  onDelete,
}: {
  onOpenDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}): ColumnDef<Category, unknown>[] {
  return [
    {
      id: "Category Name",
      header: "Category Name",
      accessorKey: "name",
      cell: ({ row }) => (
        <RowDetailButton
          data-row-action={undefined}
          className="min-w-0 cursor-pointer rounded-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={`Details for ${row.original.name}`}
          onClick={(event) => onOpenDetails(event, row.original.id)}
        >
          {row.original.name}
        </RowDetailButton>
      ),
    },
    {
      id: "Description",
      header: "Description",
      accessorKey: "description",
      cell: ({ row }) => (
        <span className="line-clamp-2 whitespace-normal text-muted-foreground wrap-anywhere">
          {row.original.description || "-"}
        </span>
      ),
    },
    {
      id: "Created Date",
      header: "Created Date",
      accessorKey: "createdAt",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{stamp(row.original.createdAt)}</span>
      ),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row }) => (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${row.original.name}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem onSelect={() => onEdit(row.original)}>
              <Pencil aria-hidden="true" />
              Edit Category
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row.original)}>
              <Trash2 aria-hidden="true" />
              Delete Category
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];
}
