import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { RecordAction, type ActionField } from "@/shared/record-action";
import { textValue, type Row } from "@/shared/record-list";
import { RecordRowMenu, type RowActionDialog } from "@/shared/record-row-menu";
import { useDeleteCatalogEntry, useUpdateCatalogEntry } from "@/hooks/useCatalog";
import { getCatalogDeleteBlockers } from "./CatalogDetails";

function EditModel({
  record,
  fields,
  dialog,
}: {
  record: Row;
  fields: ActionField[];
  dialog: RowActionDialog;
}) {
  const update = useUpdateCatalogEntry("models");

  return (
    <RecordAction
      trigger={null}
      responsive
      control={dialog.control}
      onCloseAutoFocus={dialog.onCloseAutoFocus}
      label="Edit Model"
      description={textValue(record, "modelName")}
      method="PUT"
      save={(body) => update.mutateAsync({ id: record.id, body })}
      fields={fields}
      initial={Object.fromEntries(
        fields.map(({ name, emptyOption }) => [
          name,
          record[name] == null ? (emptyOption?.value ?? "") : String(record[name]),
        ]),
      )}
      submitLabel="Save Model"
      cancelButton
    />
  );
}

function DeleteModel({ record, dialog }: { record: Row; dialog: RowActionDialog }) {
  const remove = useDeleteCatalogEntry("models");

  return (
    <ConfirmAction
      control={dialog.control}
      restoreFocus={dialog.restoreFocus}
      title="Delete Model"
      description={`Permanently delete ${textValue(record, "modelName")} from the catalog?`}
      confirmLabel="Delete Model"
      variant="destructive"
      onConfirm={async () => {
        const result = await remove.mutateAsync(record.id);
        toast.success(result.message ?? "Changes saved");
      }}
    />
  );
}

export function ModelRowActions({ record, fields }: { record: Row; fields: ActionField[] }) {
  const name = textValue(record, "modelName");
  const blockers = getCatalogDeleteBlockers("models", record);

  return (
    <RecordRowMenu
      recordCode={name}
      detailButtonId={`model-details-${record.id}`}
      actions={[
        {
          label: "Edit Model",
          icon: Pencil,
          render: (dialog) => <EditModel record={record} fields={fields} dialog={dialog} />,
        },
        {
          label: "Delete Model",
          icon: Trash2,
          variant: "destructive",
          ...(blockers.length > 0
            ? { unavailableReason: `Linked to ${blockers.join(" and ")}.` }
            : { render: (dialog: RowActionDialog) => <DeleteModel record={record} dialog={dialog} /> }),
        },
      ]}
    />
  );
}
