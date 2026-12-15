import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, FileText, Info, LoaderCircle, PencilLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, errorMessage } from "@/lib/api";
import { ErrorState } from "@/components/common/feedback";

type ReceiptPolicy = { version: number; policyText: string; publishedAt: string };
const endpoint = "/admin/receipt-policy";
const queryKey = ["admin", "receipt-policy"];
const policyLimit = 20000;
const formatNumber = new Intl.NumberFormat();
const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function ReceiptPolicyAdmin() {
  const client = useQueryClient();
  const policy = useQuery({
    queryKey,
    queryFn: async ({ signal }) => (await api<ReceiptPolicy>(endpoint, { signal })).data,
  });
  const [editing, setEditing] = useState<ReceiptPolicy>();
  const { control, handleSubmit, register, reset, setFocus } = useForm({ defaultValues: { policyText: "" } });
  const policyText = useWatch({ control, name: "policyText" }).trim();
  const editButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const publish = useMutation({
    mutationFn: async (body: { policyText: string; expectedVersion: number }) =>
      (await api<ReceiptPolicy>(endpoint, { method: "PUT", body })).data,
    onSuccess: async (saved, { expectedVersion }) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<ReceiptPolicy>(queryKey, (cached) =>
        cached && cached.version > saved.version ? cached : saved);
      setEditing(undefined);
      if (saved.version > expectedVersion) toast.success(`Policy version ${saved.version} published`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void policy.refetch();
    },
  });

  useEffect(() => {
    if (editing) {
      setFocus("policyText");
      restoreFocus.current = true;
    } else if (restoreFocus.current) {
      editButton.current?.focus();
      restoreFocus.current = false;
    }
  }, [editing, setFocus]);

  const current = policy.data;
  const isStale = Boolean(editing && current && editing.version !== current.version);
  const tooLong = policyText.length > policyLimit;
  const canPublish = editing && !isStale && policyText && !tooLong && policyText !== editing.policyText;

  return <section className="@container grid min-w-0 max-w-6xl gap-5 py-1 sm:gap-6 sm:py-2" aria-labelledby="asset-use-policy">
    <header className="flex items-start gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground sm:size-11">
        <FileText className="size-5" aria-hidden />
      </span>
      <div className="grid min-w-0 gap-1">
        <h1 id="asset-use-policy" className="font-heading text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">Asset Use Policy</h1>
        <p className="text-sm leading-5 text-muted-foreground">Manage the policy employees accept when signing equipment receipts.</p>
      </div>
    </header>
    {current ? <div className="dash-panel grid @min-[48rem]:grid-cols-[minmax(0,1fr)_15rem] @min-[60rem]:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3 sm:px-6">
          <h2 className="font-heading text-base font-semibold">{editing ? "Edit policy text" : "Published policy"}</h2>
          {!editing && <Button ref={editButton} variant="outline" className="h-11 gap-2 px-3.5 sm:h-9" onClick={() => {
            publish.reset();
            reset({ policyText: current.policyText });
            setEditing(current);
          }}>
            <PencilLine data-icon="inline-start" aria-hidden /> Edit policy
          </Button>}
        </header>
        {editing ? <form noValidate aria-busy={publish.isPending} onSubmit={handleSubmit(({ policyText }) => {
          const text = policyText.trim();
          if (isStale || !text || text.length > policyLimit || text === editing.policyText) return;
          return publish.mutateAsync({ policyText: text, expectedVersion: editing.version }).catch(() => undefined);
        })}>
          <div className="grid gap-3 px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <Label htmlFor="receipt-policy-text">Policy text</Label>
              <span id="receipt-policy-count" className={tooLong ? "text-xs tabular-nums text-destructive" : "text-xs tabular-nums text-muted-foreground"}>
                {formatNumber.format(policyText.length)} / {formatNumber.format(policyLimit)}
              </span>
            </div>
            <Textarea id="receipt-policy-text" required disabled={publish.isPending} aria-invalid={tooLong}
              aria-describedby={tooLong ? "receipt-policy-count receipt-policy-limit" : "receipt-policy-count"}
              className="max-h-[55dvh] min-h-48 resize-y bg-background px-3.5 py-3 text-base leading-7 sm:min-h-60"
              {...register("policyText")} />
            {tooLong && <p id="receipt-policy-limit" role="alert" className="text-sm text-destructive">Use {formatNumber.format(policyLimit)} characters or fewer.</p>}
            {(isStale || publish.isError) && <Alert variant="destructive" className="px-3 py-2.5">
              <CircleAlert aria-hidden />
              <AlertTitle>{isStale ? "A newer version was published" : "Couldn’t publish the policy"}</AlertTitle>
              <AlertDescription>{isStale
                ? `Copy your draft if you want to keep it, then cancel to review version ${current.version}.`
                : errorMessage(publish.error)}</AlertDescription>
            </Alert>}
          </div>
          <footer className="flex flex-col-reverse gap-2 rounded-bl-md border-t bg-muted/25 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
            <Button type="button" variant="outline" className="h-11 px-4 sm:h-9" disabled={publish.isPending} onClick={() => setEditing(undefined)}>Cancel</Button>
            <Button type="submit" className="h-11 px-4 sm:h-9" disabled={!canPublish || publish.isPending}>
              {publish.isPending && <LoaderCircle className="animate-spin" data-icon="inline-start" aria-hidden />}
              {publish.isPending ? "Publishing…" : `Publish version ${editing.version + 1}`}
            </Button>
          </footer>
        </form> : <div className="min-h-56 px-4 py-5 sm:px-6 sm:py-6 @min-[48rem]:min-h-64">
          <p className="max-w-[68ch] text-base leading-7 wrap-anywhere whitespace-pre-wrap text-card-foreground">{current.policyText}</p>
        </div>}
      </div>
      <aside aria-labelledby="policy-publication" className="grid min-w-0 content-start gap-4 rounded-b-md border-t bg-muted/30 p-4 sm:p-6 @min-[48rem]:rounded-s-none @min-[48rem]:rounded-e-md @min-[48rem]:rounded-tr-md @min-[48rem]:border-s @min-[48rem]:border-t-0">
        <h2 id="policy-publication" className="font-heading text-sm font-semibold">Publication details</h2>
        <dl className="grid gap-2.5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt className="text-muted-foreground">Current version</dt>
            <dd className="font-medium tabular-nums">Version {current.version}</dd>
          </div>
          {current.publishedAt && <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt className="text-muted-foreground">Published</dt>
            <dd className="font-medium"><time dateTime={current.publishedAt}>{formatDate.format(new Date(current.publishedAt))}</time></dd>
          </div>}
        </dl>
        <p className="flex items-start gap-2.5 border-t pt-4 text-sm leading-5 text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>New receipts use the latest policy. Existing receipts keep the version they were issued with.</span>
        </p>
      </aside>
    </div> : policy.isPending ? <Skeleton className="h-72 w-full" aria-label="Loading policy" />
      : <ErrorState message={errorMessage(policy.error)} retry={() => void policy.refetch()} />}
  </section>;
}
