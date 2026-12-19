import { DialogForm } from "@/components/forms/dialog-form";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Plus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ApiError, errorMessage } from "@/lib/api";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { useRecordMutation } from "@/shared/record-action";
import { useRecords, type Named } from "@/shared/workflow-ui";

type RequestModel = { id: number; manufacturer: string; modelName: string };
const modelName = (model: RequestModel) =>
  `${model.manufacturer} ${model.modelName}`;
const categoryOption = ({ id, name }: Named) => ({
  value: String(id),
  label: name,
});
const noPreference = "any";
const requestFormSchema = z.object({
  categoryId: z.string().min(1, "Select an asset category."),
  modelId: z.string(),
  specifications: z.string().trim().max(1000),
  reason: z.string().trim().min(5, "Enter at least 5 characters.").max(1000),
});

export function CreateAssetRequest({
  personal = false,
  label = personal ? "Submit New Request" : "Create Request",
}: {
  personal?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const categories = useRecords<Named>("/categories", open);
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof requestFormSchema>>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: {
      categoryId: "",
      modelId: noPreference,
      specifications: "",
      reason: "",
    },
  });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const models = useRecords<RequestModel>(
    "/models",
    open && Boolean(categoryId),
    { categoryId },
  );
  const duplicateRequest =
    mutation.error instanceof ApiError && mutation.error.status === 409;

  function clearSubmissionError() {
    if (mutation.isError) mutation.reset();
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) changeOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button className="pointer-coarse:h-11">
          <Plus data-icon="inline-start" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>
            {personal ? "Request New Asset" : "Create Asset Request"}
          </DialogTitle>
          <DialogDescription>
            {personal
              ? "Submit a request for one piece of equipment for manager approval."
              : "Each submission creates one asset request for manager review."}
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) =>
            mutation.mutate(
              {
                endpoint: "/requests",
                method: "POST",
                body: {
                  categoryId: Number(values.categoryId),
                  modelId:
                    values.modelId === noPreference
                      ? undefined
                      : Number(values.modelId),
                  specifications: values.specifications || undefined,
                  reason: values.reason,
                },
              },
              {
                onSuccess: () => {
                  toast.success("Asset request submitted");
                  changeOpen(false);
                },
              },
            ),
          )}
        >
          {categories.isError && (
            <ErrorState
              message={errorMessage(categories.error)}
              retry={() => void categories.refetch()}
            />
          )}
          <div
            className={personal ? "grid gap-3 sm:grid-cols-2" : "grid gap-4"}
          >
            <FormField
              control={form.control}
              name="categoryId"
              label="Asset Category"
              type="select"
              required
              wrapSelectLabel
              options={(categories.data ?? []).map(categoryOption)}
              disabled={!categories.isSuccess || mutation.isPending}
              placeholder="Select a category"
              onSelect={() => {
                form.setValue("modelId", noPreference);
                clearSubmissionError();
              }}
            />
            <FormField
              control={form.control}
              name="modelId"
              label={
                personal
                  ? "Preferred Model (Optional)"
                  : "Specific Model (Optional)"
              }
              type="select"
              wrapSelectLabel
              disabled={!categoryId || !models.isSuccess || mutation.isPending}
              onSelect={clearSubmissionError}
              options={[
                {
                  value: noPreference,
                  label: categoryId
                    ? "No model preference"
                    : "Select a category first",
                },
                ...(models.data ?? []).map((model) => ({
                  value: String(model.id),
                  label: modelName(model),
                })),
              ]}
            />
          </div>
          {categoryId && models.isError && (
            <ErrorState
              message={errorMessage(models.error)}
              retry={() => void models.refetch()}
            />
          )}
          <FormField
            control={form.control}
            name="specifications"
            label="Specifications (Optional)"
            disabled={mutation.isPending}
            placeholder="e.g. 64 GB RAM, 1 TB SSD"
          />
          <FormField
            control={form.control}
            name="reason"
            label={personal ? "Business Justification" : "Reason for Request"}
            type="textarea"
            required
            disabled={mutation.isPending}
            placeholder={
              personal
                ? "Explain why you need this equipment for your role or project"
                : "Describe the operational need or replacement context"
            }
          />
          {mutation.isError && (
            <Alert variant={duplicateRequest ? "default" : "destructive"}>
              <CircleAlert aria-hidden="true" />
              <AlertTitle>
                {duplicateRequest
                  ? "Request already submitted"
                  : "Couldn’t submit request"}
              </AlertTitle>
              <AlertDescription>
                {duplicateRequest ? (
                  <>
                    You already have a pending or approved request for this
                    asset.{" "}
                    <DialogClose asChild>
                      <Link to="/my/requests">View My Requests</Link>
                    </DialogClose>
                  </>
                ) : (
                  errorMessage(mutation.error)
                )}
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton pending={mutation.isPending}>
              Submit Request
            </SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
