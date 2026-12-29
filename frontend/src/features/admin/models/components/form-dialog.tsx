import { zodResolver } from "@hookform/resolvers/zod";
import { PackagePlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCreateModel, useUpdateModel } from "@/hooks/use-models";
import { useCategories } from "@/hooks/use-categories";
import { errorMessage } from "@/lib/api";
import { modelSchema, type ModelFormValues } from "../lib/schema";
import type { Model, CreateModelInput } from "../lib/types";

function ModelForm({
  record,
  manufacturerSuggestions,
  onCancel,
  onSaved,
}: {
  record?: Model;
  manufacturerSuggestions: string[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const create = useCreateModel();
  const update = useUpdateModel();
  const categories = useCategories();
  const categoryOptions = (categories.data ?? []).map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const form = useForm<ModelFormValues>({
    resolver: zodResolver(modelSchema),
    defaultValues: {
      manufacturer: record?.manufacturer ?? "",
      categoryId: record ? String(record.categoryId) : "",
      modelName: record?.modelName ?? "",
      description: record?.description ?? "",
    },
  });

  const pending = form.formState.isSubmitting;

  async function handleSubmit(values: ModelFormValues) {
    if (!categories.isSuccess || !categoryOptions.length) return;
    const body: CreateModelInput = {
      manufacturer: values.manufacturer,
      categoryId: Number(values.categoryId),
      modelName: values.modelName,
    };
    if (values.description || record?.description) {
      body.description = values.description;
    }

    form.clearErrors("root");
    try {
      const result = record
        ? await update.mutateAsync({ id: record.id, body })
        : await create.mutateAsync(body);
      toast.success(result.message ?? "Model saved");
      onSaved();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <DialogForm
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(handleSubmit)}
    >
      <FormField
        control={form.control}
        name="manufacturer"
        label="Manufacturer"
        placeholder="Choose an existing name or type a new one"
        suggestions={manufacturerSuggestions}
        required
        disabled={pending}
      />
      <FormField
        control={form.control}
        name="categoryId"
        label="Asset Category"
        type="select"
        options={categoryOptions}
        placeholder="Select a category"
        wrapSelectLabel
        required
        disabled={pending || !categories.isSuccess || !categoryOptions.length}
      />
      {categories.isError && (
        <ErrorState message={errorMessage(categories.error)} retry={() => void categories.refetch()} />
      )}
      {categories.isSuccess && !categoryOptions.length && (
        <p className="text-sm text-muted-foreground">Create an asset category before adding a model.</p>
      )}
      <FormField
        control={form.control}
        name="modelName"
        label="Model Name"
        required
        disabled={pending}
      />
      <FormField
        control={form.control}
        name="description"
        label="Description"
        type="textarea"
        disabled={pending}
      />
      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        {categories.isSuccess && categoryOptions.length > 0 ? (
          <SubmitButton pending={pending}>Save Model</SubmitButton>
        ) : (
          <Button type="submit" disabled>Save Model</Button>
        )}
      </DialogFooter>
    </DialogForm>
  );
}

export function ModelFormDialog({
  record,
  manufacturerSuggestions,
  open: controlledOpen,
  onOpenChange,
  onSaved,
  showTrigger = true,
}: {
  record?: Model;
  manufacturerSuggestions: string[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: () => void;
  showTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger && (
        <DialogTrigger asChild>
          <Button>
            <PackagePlus data-icon="inline-start" />
            Create Model
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="responsive-workflow-dialog">
        <DialogHeader>
          <DialogTitle>{record ? "Edit Model" : "Create Model"}</DialogTitle>
          <DialogDescription>Enter the manufacturer, category, and model name.</DialogDescription>
        </DialogHeader>
        <ModelForm
          record={record}
          manufacturerSuggestions={manufacturerSuggestions}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            onSaved?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
