import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useUpdateAsset } from "@/hooks/use-inventory";
import { errorMessage } from "@/lib/api";
import { assetConditions, type AssetDetail } from "@/lib/asset-records";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { formatStatus } from "@/lib/record-format";
import { editAssetSchema, type EditAssetValues } from "../lib/schema";

const conditions = assetConditions.map((value) => ({ value, label: formatStatus(value) }));

export function EditAssetDialog({ asset }: { asset: AssetDetail }) {
  const [open, setOpen] = useState(false);
  const updateAsset = useUpdateAsset(asset.id);
  const form = useForm<EditAssetValues>({ resolver: zodResolver(editAssetSchema) });
  const pending = form.formState.isSubmitting;

  async function save({ condition, purchaseCost, purchaseDate, warrantyExpiry }: EditAssetValues) {
    form.clearErrors("root");
    const changedPurchaseDate = purchaseDate && purchaseDate !== asset.purchaseDate ? purchaseDate : undefined;
    if (changedPurchaseDate) {
      const date = dateWithTodayLimit("Purchase date", "max").safeParse(changedPurchaseDate);
      if (!date.success) {
        form.setError("purchaseDate", { message: date.error.issues[0]?.message });
        return;
      }
    }
    try {
      const result = await updateAsset.mutateAsync({
        condition,
        purchaseDate: changedPurchaseDate,
        purchaseCost: purchaseCost === "" ? undefined : Number(purchaseCost),
        warrantyExpiry: warrantyExpiry || undefined,
      });
      toast.success(result.message ?? "Asset updated");
      setOpen(false);
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (pending) return;
      if (next) {
        form.reset({
          condition: assetConditions.find((condition) => condition === asset.condition),
          purchaseDate: asset.purchaseDate ?? "",
          purchaseCost: asset.purchaseCost == null ? "" : String(asset.purchaseCost),
          warrantyExpiry: asset.warrantyExpiry ?? "",
        });
      }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="Edit asset details" title="Edit asset details">
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-80" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Edit Asset</DialogTitle>
          <DialogDescription>{asset.assetTag}</DialogDescription>
        </DialogHeader>
        <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(save)}>
          <FormField control={form.control} name="condition" label="Condition" type="select" options={conditions} required disabled={pending} />
          <FormField control={form.control} name="purchaseDate" label="Purchase Date" type="date" todayLimit="max" disabled={pending} />
          <FormField control={form.control} name="purchaseCost" label="Purchase Cost" type="number" disabled={pending} />
          <FormField control={form.control} name="warrantyExpiry" label="Warranty Expiry" type="date" disabled={pending} />
          {form.formState.errors.root?.message && <ErrorState message={form.formState.errors.root.message} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <SubmitButton pending={pending}>Edit Asset</SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
