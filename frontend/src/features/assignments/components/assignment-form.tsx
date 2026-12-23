import { DialogForm } from "@/components/forms/dialog-form";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardPlus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";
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
import { errorMessage } from "@/lib/api";
import type { AssetSummary } from "@/services/assets";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { useRecordMutation } from "@/shared/record-action";
import { useRecords, type Named } from "@/shared/workflow-ui";
import { type Person, nameOf } from "@/lib/record-format";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";

interface Employee extends Person {
  departmentName: string | null;
}

interface ApprovedRequest {
  id: number;
  requester: Person;
  category: Named;
  model: { id: number; manufacturer: string; modelName: string } | null;
}

const formSchema = z
  .object({
    assetId: z.string().min(1, "Select an available asset."),
    assignedTo: z.string().min(1, "Select an employee."),
    expectedReturnDate: z.union([
      z.literal(""),
      dateWithTodayLimit("Expected return date", "min"),
    ]),
    requestId: z.string(),
    assignmentReason: z.string().trim().max(500),
  })
  .refine(
    (values) =>
      values.requestId !== "direct" || values.assignmentReason.length > 0,
    {
      path: ["assignmentReason"],
      message: "Enter a reason for the direct assignment.",
    },
  );

function matchesRequest(asset: AssetSummary, request: ApprovedRequest) {
  return (
    asset.model.categoryId === request.category.id &&
    (!request.model || request.model.id === asset.model.id)
  );
}

export function AssignAsset({
  user,
  assignee,
}: {
  user: User;
  assignee?: Employee;
}) {
  const [open, setOpen] = useState(false);
  const allowFulfillment = isOperator(user);
  const assets = useRecords<AssetSummary>("/assets", open, {
    status: "AVAILABLE",
  });
  const employees = useRecords<Employee>("/users", open && !assignee, {
    isActive: true,
  });
  const requests = useRecords<ApprovedRequest>(
    "/requests",
    open && allowFulfillment,
    {
      status: "APPROVED",
    },
  );
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      assetId: "",
      assignedTo: assignee ? String(assignee.id) : "",
      requestId: "direct",
      expectedReturnDate: "",
      assignmentReason: "",
    },
  });
  const [assetId, employeeId, requestId] = useWatch({
    control: form.control,
    name: ["assetId", "assignedTo", "requestId"],
  });
  const available = (assets.data ?? []).filter(
    (asset) => !asset.assignedTo && !asset.hasPendingTransfer,
  );
  const selectedAsset = available.find((asset) => String(asset.id) === assetId);
  const approved = (requests.data ?? []).filter(
    (request) =>
      (!employeeId || String(request.requester.id) === employeeId) &&
      (!assetId || (selectedAsset && matchesRequest(selectedAsset, request))),
  );
  const request = approved.find((item) => String(item.id) === requestId);
  const selectableAssets = available.filter(
    (asset) => !request || matchesRequest(asset, request),
  );
  const selectableEmployees = (
    assignee ? [assignee] : (employees.data ?? [])
  ).filter((user) => !request || user.id === request.requester.id);
  const lookups = [
    assets,
    ...(assignee ? [] : [employees]),
    ...(allowFulfillment ? [requests] : []),
  ];
  const error = lookups.find((query) => query.isError)?.error;
  const loading = lookups.some((query) => query.isPending);
  const disabled = loading || mutation.isPending;

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }

  function assign(values: z.infer<typeof formSchema>) {
    if (
      !selectableAssets.some((asset) => String(asset.id) === values.assetId)
    ) {
      form.setError(
        "assetId",
        { message: "Choose an asset that is still available." },
        { shouldFocus: true },
      );
      return;
    }
    if (
      !selectableEmployees.some(
        (employee) => String(employee.id) === values.assignedTo,
      )
    ) {
      form.setError(
        "assignedTo",
        { message: "Choose an active employee." },
        { shouldFocus: true },
      );
      return;
    }
    if (values.requestId !== "direct" && !request) {
      form.setError(
        "requestId",
        {
          message:
            "Select a matching approved request or choose Direct Assignment.",
        },
        { shouldFocus: true },
      );
      return;
    }
    mutation.mutate(
      {
        endpoint: "/assignments",
        method: "POST",
        body: {
          assetId: Number(values.assetId),
          assignedTo: Number(values.assignedTo),
          requestId: request?.id,
          assignmentReason: values.assignmentReason || undefined,
          expectedReturnDate: values.expectedReturnDate || undefined,
        },
      },
      {
        onError: () => {
          void assets.refetch();
        },
        onSuccess: () => {
          toast.success("Assignment recorded");
          changeOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button>
          <ClipboardPlus data-icon="inline-start" />
          Assign Asset
        </Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>Assign Asset</DialogTitle>
          <DialogDescription>
            Choose an available asset and the employee receiving it.
          </DialogDescription>
        </DialogHeader>
        <DialogForm className="grid gap-4" onSubmit={form.handleSubmit(assign)}>
          {error && (
            <ErrorState
              message={errorMessage(error)}
              retry={() => lookups.forEach((query) => void query.refetch())}
            />
          )}
          {loading && (
            <p role="status" className="text-xs text-muted-foreground">
              Loading assets, employees, and approved requests…
            </p>
          )}
          {assets.isSuccess && !selectableAssets.length && (
            <p className="text-xs text-muted-foreground">
              {request
                ? "No available assets match this request."
                : "No unassigned assets are available."}
            </p>
          )}
          <FormField
            control={form.control}
            name="assetId"
            label="Available Physical Asset"
            type="select"
            required
            wrapSelectLabel
            disabled={disabled || !selectableAssets.length}
            options={selectableAssets.map((asset) => ({
              value: String(asset.id),
              label: `${asset.assetTag} · ${asset.model.manufacturer} ${asset.model.modelName}`,
            }))}
          />
          {assignee ? (
            <p className="text-sm wrap-anywhere">
              Assigning to <strong>{nameOf(assignee)}</strong>
            </p>
          ) : (
            <FormField
              control={form.control}
              name="assignedTo"
              label="Employee"
              type="select"
              required
              wrapSelectLabel
              disabled={disabled || !selectableEmployees.length}
              options={selectableEmployees.map((user) => ({
                value: String(user.id),
                label: [nameOf(user), user.departmentName]
                  .filter(Boolean)
                  .join(" — "),
              }))}
            />
          )}
          <FormField
            control={form.control}
            name="expectedReturnDate"
            label="Expected Return"
            type="date"
            todayLimit="min"
            disabled={mutation.isPending}
          />
          {allowFulfillment && (
            <FormField
              control={form.control}
              name="requestId"
              label="Approved Request"
              type="select"
              wrapSelectLabel
              disabled={disabled || requests.isError}
              options={[
                { value: "direct", label: "None — Direct Assignment" },
                ...approved.map((item) => ({
                  value: String(item.id),
                  label: `REQ-${item.id} · ${item.model ? `${item.model.manufacturer} ${item.model.modelName}` : item.category.name} (${nameOf(item.requester)})`,
                })),
              ]}
            />
          )}
          <FormField
            control={form.control}
            name="assignmentReason"
            label={
              requestId === "direct"
                ? "Assignment Reason"
                : "Assignment Reason (Optional)"
            }
            type="textarea"
            required={requestId === "direct"}
            disabled={mutation.isPending}
          />
          {mutation.isError && (
            <ErrorState message={errorMessage(mutation.error)} />
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={() => changeOpen(false)}
            >
              Cancel
            </Button>
            {loading ||
            !selectableAssets.length ||
            !selectableEmployees.length ? (
              <Button type="submit" disabled>
                Confirm Assignment
              </Button>
            ) : (
              <SubmitButton pending={mutation.isPending}>
                Confirm Assignment
              </SubmitButton>
            )}
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
