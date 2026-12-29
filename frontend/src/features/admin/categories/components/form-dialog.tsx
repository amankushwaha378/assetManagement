import { zodResolver } from "@hookform/resolvers/zod";
import { FolderPlus } from "lucide-react";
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
import { useCreateCategory, useUpdateCategory } from "@/hooks/use-categories";
import { errorMessage } from "@/lib/api";
import { categorySchema, type CategoryFormValues } from "../lib/schema";
import type { Category, CreateCategoryInput } from "../lib/types";

function CategoryForm({
  record,
  onCancel,
  onSaved,
}: {
  record?: Category;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: record?.name ?? "",
      description: record?.description ?? "",
    },
  });

  const pending = form.formState.isSubmitting;

  async function handleSubmit(values: CategoryFormValues) {
    const body: CreateCategoryInput = { name: values.name };
    if (values.description || record?.description) {
      body.description = values.description;
    }

    form.clearErrors("root");
    try {
      const result = record
        ? await update.mutateAsync({ id: record.id, body })
        : await create.mutateAsync(body);
      toast.success(result.message ?? "Category saved");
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
        name="name"
        label="Category Name"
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
        <SubmitButton pending={pending}>Save Category</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}

export function CategoryFormDialog({
  record,
  open: controlledOpen,
  onOpenChange,
  onSaved,
  showTrigger = true,
}: {
  record?: Category;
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
            <FolderPlus data-icon="inline-start" />
            Create Category
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="responsive-workflow-dialog">
        <DialogHeader>
          <DialogTitle>{record ? "Edit Category" : "Create Category"}</DialogTitle>
          <DialogDescription>Enter a category name and an optional description.</DialogDescription>
        </DialogHeader>
        <CategoryForm
          record={record}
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
