import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, LoaderCircle, PencilLine } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { RequiredMark } from "@/components/forms/required-mark";
import { DialogForm } from "@/components/forms/dialog-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { usePublishPolicy } from "@/hooks/useReceiptPolicy";
import { policySchema, policyTextLimit } from "../lib/schema";
import type { ReceiptPolicy } from "../lib/types";

const formatNumber = new Intl.NumberFormat();

export function PolicyFormDialog({ current, latestVersion, onPublished }: {
  current?: ReceiptPolicy;
  latestVersion?: number;
  onPublished: () => void;
}) {
  const [editing, setEditing] = useState<ReceiptPolicy>();
  const { control, handleSubmit, register, reset } = useForm({
    resolver: zodResolver(policySchema),
    defaultValues: { policyText: "" },
  });
  const policyText = useWatch({ control, name: "policyText" }).trim();
  const isStale =
    editing !== undefined &&
    latestVersion !== undefined &&
    editing.version < latestVersion;
  const tooLong = policyText.length > policyTextLimit;
  const canPublish =
    editing &&
    !isStale &&
    policyText &&
    !tooLong &&
    policyText !== editing.policyText;
  const publish = usePublishPolicy((saved, expectedVersion) => {
    setEditing(undefined);
    onPublished();
    if (saved.version > expectedVersion) {
      toast.success(`Policy version ${saved.version} published`);
    }
  });
  return (
    <Dialog
      open={editing !== undefined}
      onOpenChange={(open) => {
        if (open && current) {
          publish.reset();
          reset({ policyText: current.policyText });
          setEditing(current);
        } else if (!open && !publish.isPending) {
          setEditing(undefined);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={!current}>
          <PencilLine data-icon="inline-start" /> Edit policy
        </Button>
      </DialogTrigger>
      {editing && (
        <DialogContent className="max-w-[42rem]">
          <DialogHeader>
            <DialogTitle>Edit asset use policy</DialogTitle>
            <DialogDescription>
              Publishing creates a new version for future receipts.
              Existing receipts keep the policy they were issued with.
            </DialogDescription>
          </DialogHeader>
          <DialogForm
            noValidate
            aria-busy={publish.isPending}
            className="grid min-w-0 gap-3"
            onSubmit={handleSubmit(({ policyText: text }) => {
              if (publish.isPending || isStale || text === editing.policyText) return;
              return publish
                .mutateAsync({
                  policyText: text,
                  expectedVersion: editing.version,
                })
                .catch(() => undefined);
            })}
          >
            <div className="grid min-w-0 gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Label htmlFor="receipt-policy-text">
                  Policy text
                  <RequiredMark />
                </Label>
                <span
                  id="receipt-policy-count"
                  className={
                    tooLong
                      ? "text-xs tabular-nums text-destructive"
                      : "text-xs tabular-nums text-muted-foreground"
                  }
                >
                  {formatNumber.format(policyText.length)} /{" "}
                  {formatNumber.format(policyTextLimit)}
                </span>
              </div>
              <Textarea
                id="receipt-policy-text"
                required
                disabled={publish.isPending}
                aria-invalid={tooLong}
                aria-describedby="receipt-policy-count"
                className="field-sizing-fixed min-h-44 max-h-[55dvh] resize-y"
                {...register("policyText")}
              />
              {(isStale || publish.isError) && (
                <Alert variant="destructive">
                  <CircleAlert aria-hidden />
                  <AlertTitle>
                    {isStale
                      ? "A newer version was published"
                      : "Couldn't publish the policy"}
                  </AlertTitle>
                  <AlertDescription>
                    {isStale
                      ? `Copy your draft if you want to keep it, then reopen the editor to review version ${latestVersion}.`
                      : errorMessage(publish.error)}
                  </AlertDescription>
                </Alert>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={publish.isPending}
                onClick={() => setEditing(undefined)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!canPublish || publish.isPending}
              >
                {publish.isPending && (
                  <LoaderCircle
                    className="animate-spin"
                    data-icon="inline-start"
                    aria-hidden
                  />
                )}
                {publish.isPending
                  ? "Publishing…"
                  : `Publish version ${editing.version + 1}`}
              </Button>
            </DialogFooter>
          </DialogForm>
        </DialogContent>
      )}
    </Dialog>
  );
}
