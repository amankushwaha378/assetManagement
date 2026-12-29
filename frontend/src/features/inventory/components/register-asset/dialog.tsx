import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";
import { useRegisterAsset, useRegistrationOptions } from "@/hooks/use-inventory";
import {
  identity,
  inventoryRegistration,
  registration,
  type Registration,
} from "../../lib/inventory.schema";
import { RegistrationFooter } from "./footer";
import { IdentityFields } from "./identity-fields";
import { PurchaseWarrantyFields } from "./purchase-warranty-fields";
import { StatusFields } from "./status-fields";

const defaults: Registration = {
  assetTag: "",
  serialNumber: "",
  categoryId: "",
  modelId: "",
  departmentId: "",
  condition: "NEW",
  status: "AVAILABLE",
  purchaseDate: "",
  warrantyExpiry: "",
  purchaseCost: "",
};

export function RegisterAsset({
  inventory = false,
  secondary = false,
}: {
  inventory?: boolean;
  secondary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sectionId = useId();
  const form = useForm<Registration>({
    defaultValues: defaults,
    mode: "onChange",
    resolver: zodResolver(inventory ? inventoryRegistration : registration),
  });
  const mutation = useRegisterAsset();
  const values = useWatch({ control: form.control });
  const { isValid: formValid, isSubmitting } = form.formState;
  const categoryId = values.categoryId ?? "";
  const catalogs = useRegistrationOptions(open, categoryId);
  const { categories, models, departments } = catalogs;
  const serialReady = identity.safeParse(values.serialNumber).success;
  const modelChoices = (models.data ?? []).map(
    ({ id, manufacturer, modelName }) => ({
      value: String(id),
      label: `${manufacturer} · ${modelName}`,
    }),
  );
  const categoryChoices = (categories.data ?? []).map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const departmentChoices = (departments.data ?? []).map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const requiredChecks = [
    identity.safeParse(values.assetTag).success,
    serialReady,
    categoryChoices.some(({ value }) => value === categoryId),
    modelChoices.some(({ value }) => value === values.modelId),
    ...(inventory
      ? [departmentChoices.some(({ value }) => value === values.departmentId)]
      : []),
  ];
  const complete = requiredChecks.filter(Boolean).length;
  const requiredComplete = complete === requiredChecks.length;
  const ready = requiredComplete && formValid;
  const catalogError = categories.error ?? models.error ?? departments.error;

  function close() {
    setOpen(false);
    form.reset();
    mutation.reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return;
        if (next) setOpen(true);
        else close();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={secondary ? "outline" : "default"}
          className="pointer-coarse:h-11"
        >
          <Plus data-icon="inline-start" />
          Register Asset
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="responsive-workflow-dialog max-w-[42rem] shadow-xl [--overlay-gutter:1rem] sm:[--overlay-gutter:1.5rem] [&>[data-slot=dialog-scroll]]:grid-rows-[auto_minmax(0,1fr)] [&>[data-slot=dialog-scroll]]:gap-0 [&>[data-slot=dialog-scroll]]:overflow-hidden [&>[data-slot=dialog-scroll]]:p-0"
      >
        <DialogHeader className="mx-0 flex-row items-center gap-3 bg-muted/40 px-[var(--overlay-gutter)] py-4 sm:py-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary sm:size-12">
            <Archive className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-xl font-semibold sm:text-2xl">
              Register asset
            </DialogTitle>
            <DialogDescription>
              Add a physical asset to inventory.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 pointer-coarse:size-11"
              aria-label="Close"
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </DialogHeader>
        {open && (
          <DialogForm
            noValidate
            className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto]"
            onSubmit={form.handleSubmit(async (fields) => {
              if (!requiredComplete || mutation.isPending) return;
              const {
                assetTag,
                serialNumber,
                modelId,
                departmentId,
                condition,
                status,
                purchaseDate,
                warrantyExpiry,
                purchaseCost,
              } = fields;
              const result = await mutation
                .mutateAsync({
                  assetTag: assetTag.toUpperCase(),
                  serialNumber,
                  modelId: Number(modelId),
                  condition,
                  status,
                  ...(departmentId &&
                    departmentId !== "pool" && {
                      departmentId: Number(departmentId),
                    }),
                  ...(purchaseDate && { purchaseDate }),
                  ...(warrantyExpiry && { warrantyExpiry }),
                  ...(purchaseCost !== "" && {
                    purchaseCost: Number(purchaseCost),
                  }),
                })
                .catch(() => undefined);
              if (!result) return;
              toast.success(result.message ?? "Asset registered");
              close();
            })}
          >
            <div className="@container/register min-h-0 overflow-y-auto overscroll-contain px-[var(--overlay-gutter)] scroll-py-4 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-10 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:rounded-md [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:bg-background pointer-coarse:[&_input]:min-h-11 pointer-coarse:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-11">
              <IdentityFields
                form={form}
                sectionId={sectionId}
                inventory={inventory}
                serialReady={serialReady}
                categoryId={categoryId}
                catalogs={catalogs}
                categoryChoices={categoryChoices}
                modelChoices={modelChoices}
                departmentChoices={departmentChoices}
              />
              <StatusFields form={form} sectionId={sectionId} status={values.status} />
              <PurchaseWarrantyFields form={form} sectionId={sectionId} />
              {catalogError && (
                <div className="pb-4">
                  <ErrorState
                    message={errorMessage(catalogError)}
                    retry={() => {
                      if (categories.isError) void categories.refetch();
                      if (models.isError) void models.refetch();
                      if (departments.isError) void departments.refetch();
                    }}
                  />
                </div>
              )}
            </div>
            <RegistrationFooter
              mutationError={mutation.isError ? errorMessage(mutation.error) : undefined}
              ready={ready}
              requiredComplete={requiredComplete}
              complete={complete}
              requiredCount={requiredChecks.length}
              isSubmitting={isSubmitting}
              close={close}
            />
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}
