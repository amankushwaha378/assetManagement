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
import { UnavailableRowAction } from "@/shared/record-row-menu";
import type { Model } from "../lib/types";

export function getModelsColumns({
  onOpenDetails,
  onEdit,
  onDelete,
  deleteBlockers,
}: {
  onOpenDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  onEdit: (model: Model) => void;
  onDelete: (model: Model) => void;
  deleteBlockers: (model: Model) => string[];
}): ColumnDef<Model, unknown>[] {
  return [
    { id: "Manufacturer", header: "Manufacturer", accessorKey: "manufacturer" },
    {
      id: "Model Name",
      header: "Model Name",
      accessorKey: "modelName",
      cell: ({ row: { original: model } }) => (
        <>
          <RowDetailButton
            data-row-action={undefined}
            className="min-w-0 cursor-pointer rounded-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={`Details for ${model.modelName}`}
            onClick={(event) => onOpenDetails(event, model.id)}
          >
            {model.modelName}
          </RowDetailButton>
          <div className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
            Manufacturer: {model.manufacturer}
          </div>
          <div className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
            Category: {model.category.name}
          </div>
        </>
      ),
    },
    { id: "Category", header: "Category", accessorFn: (row) => row.category.name },
    {
      id: "Description",
      header: "Description",
      accessorKey: "description",
      cell: ({ row }) => <span className="line-clamp-2">{row.original.description || "—"}</span>,
    },
    { id: "Tracked Assets", header: "Tracked Assets", accessorKey: "assetCount" },
    {
      id: "Created Date",
      header: "Created Date",
      accessorFn: (row) => stamp(row.createdAt),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row: { original: model } }) => {
        const blockers = deleteBlockers(model);
        return (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
                aria-label={`Actions for ${model.modelName}`}
              >
                <MoreVertical aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              <DropdownMenuItem onSelect={() => onEdit(model)}>
                <Pencil aria-hidden="true" />
                Edit Model
              </DropdownMenuItem>
              {blockers.length > 0 ? (
                <UnavailableRowAction
                  label="Delete Model"
                  icon={Trash2}
                  reason={`Linked to ${blockers.join(" and ")}.`}
                />
              ) : (
                <DropdownMenuItem variant="destructive" onSelect={() => onDelete(model)}>
                  <Trash2 aria-hidden="true" />
                  Delete Model
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}
