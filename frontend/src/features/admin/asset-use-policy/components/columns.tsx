import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { shortDate } from "@/lib/record-format";
import { RowDetailButton } from "@/shared/row-action";
import type { PolicyVersion } from "../lib/types";

export function getPolicyColumns(
  latestVersion: number | undefined,
  openVersion: (event: MouseEvent<HTMLButtonElement>, version: number) => void,
): ColumnDef<PolicyVersion>[] {
  return [
    {
      accessorKey: "version",
      header: "Version",
      cell: ({ row: { original: { version } } }) => (
        <RowDetailButton
          data-row-action={undefined}
          className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
          onClick={(event) => openVersion(event, version)}
        >
          Version {version}
        </RowDetailButton>
      ),
    },
    {
      accessorKey: "publishedAt",
      header: "Published",
      cell: ({ row: { original: { publishedAt } } }) => (
        <time dateTime={publishedAt} className="text-muted-foreground">{shortDate(publishedAt)}</time>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.version === latestVersion ? "positive" : "neutral"}>
          {row.original.version === latestVersion ? "Current" : "Previous"}
        </Badge>
      ),
    },
  ];
}
