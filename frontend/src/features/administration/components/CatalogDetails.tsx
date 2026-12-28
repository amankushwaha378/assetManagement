import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DetailSection } from "@/shared/asset-ui";
import { RecordAction, type ActionField } from "@/shared/record-action";
import { textValue, type Row } from "@/shared/record-list";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useDeleteCatalogEntry, useUpdateCatalogEntry } from "../hooks/useCatalog";
import type { Catalog } from "../lib/administration.types";
import type { CatalogColumn } from "../lib/catalog-fields";
import { AdminDetails } from "./AdminDetails";

export function getCatalogDeleteBlockers(kind: Catalog, record: Row | undefined) {
  const blockers: string[] = [];
  if (kind === "categories" && Number(record?.modelCount) > 0) blockers.push("asset models");
  if (kind === "models" && Number(record?.assetCount) > 0) blockers.push("registered assets");
  if (kind !== "departments" && record?.hasRequests === true) blockers.push("asset requests");
  return blockers;
}

export function CatalogDetails({
  record, kind, singular, targetKey, responsive, fields, columns, close, restoreFocus,
}: {
  record?: Row;
  kind: Catalog;
  singular: string;
  targetKey: string;
  responsive: boolean;
  fields: ActionField[];
  columns: CatalogColumn[];
  close: () => void;
  restoreFocus: () => void;
}) {
  const update = useUpdateCatalogEntry(kind);
  const remove = useDeleteCatalogEntry(kind);
  const deleteBlockers = getCatalogDeleteBlockers(kind, record);
  const deleteLabel = kind === "departments" ? "Remove Department" : `Delete ${singular}`;
  return (
    <AdminDetails
      title={`${singular} Details`}
      recordName={record && textValue(record, targetKey)}
      close={close}
      restoreFocus={restoreFocus}
      actions={
        record && (
          <>
            <RecordAction
              compact
              responsive={responsive}
              label={`Edit ${singular}`}
              save={(body) => update.mutateAsync({ id: record.id, body })}
              method="PUT"
              onSaved={close}
              fields={fields}
              initial={Object.fromEntries(
                fields.map(({ name, emptyOption }) => [
                  name,
                  record[name] == null
                    ? (emptyOption?.value ?? "")
                    : String(record[name]),
                ]),
              )}
              submitLabel={`Save ${singular}`}
              cancelButton
            />
            {deleteBlockers.length > 0 ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm">
                    Delete {singular}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{singular} is in use</AlertDialogTitle>
                    <AlertDialogDescription>
                      This {singular.toLowerCase()} cannot be deleted because
                      it is linked to {deleteBlockers.join(", ")}.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>OK</AlertDialogCancel>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <ConfirmAction
                title={deleteLabel}
                description={
                  kind === "departments"
                    ? `Permanently remove ${textValue(record, "name")} from the department directory?`
                    : `Permanently delete ${textValue(record, targetKey)}?`
                }
                variant="destructive"
                trigger={<Button size="sm" variant="destructive" disabled={remove.isPending}>{deleteLabel}</Button>}
                confirmLabel={deleteLabel}
                onConfirm={async () => {
                  const result = await remove.mutateAsync(record.id);
                  toast.success(result.message ?? "Changes saved");
                  close();
                }}
              />
            )}
          </>
        )
      }
    >
      {record && (
        <DetailSection
          title={`${singular} Information`}
          fields={columns.map((column) => ({
            label: column.label,
            value: column.userId ? (
              <UserProfileLink
                userId={column.userId(record)}
                label={column.value(record)}
              />
            ) : (
              column.value(record)
            ),
          }))}
        />
      )}
    </AdminDetails>
  );
}
