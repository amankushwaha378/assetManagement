import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, LoaderCircle, PencilLine } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { RequiredMark } from "@/components/forms/required-mark";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, errorMessage } from "@/lib/api";
import { AdminDetails } from "@/shared/admin-workspace";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { WorkflowFilterBar, WorkflowTable } from "@/shared/workflow-ui";

type PolicyVersion = { version: number; publishedAt: string };
type ReceiptPolicy = PolicyVersion & { policyText: string };

const endpoint = "/admin/receipt-policy";
const versionsKey = ["admin", "receipt-policy", "versions"];
const policyLimit = 20_000;
const formatNumber = new Intl.NumberFormat();
const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function ReceiptPolicyAdmin() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ReceiptPolicy>();
  const details = useRowDetails();
  const versions = useQuery({
    queryKey: versionsKey,
    queryFn: async ({ signal }) => (await api<PolicyVersion[]>(`${endpoint}/versions`, { signal })).data,
  });
  const latestVersion = versions.data?.[0]?.version;
  const current = useQuery({
    queryKey: [...versionsKey, latestVersion],
    queryFn: async ({ signal }) => (await api<ReceiptPolicy>(`${endpoint}/versions/${latestVersion}`, { signal })).data,
    enabled: latestVersion !== undefined,
  });
  const selected = useQuery({
    queryKey: [...versionsKey, details.id],
    queryFn: async ({ signal }) => (await api<ReceiptPolicy>(`${endpoint}/versions/${details.id}`, { signal })).data,
    enabled: details.id !== null,
  });

  const { control, handleSubmit, register, reset } = useForm({ defaultValues: { policyText: "" } });
  const policyText = useWatch({ control, name: "policyText" }).trim();
  const isStale = editing !== undefined && latestVersion !== undefined && editing.version < latestVersion;
  const tooLong = policyText.length > policyLimit;
  const canPublish = editing && !isStale && policyText && !tooLong && policyText !== editing.policyText;
  const publish = useMutation({
    mutationFn: async (body: { policyText: string; expectedVersion: number }) =>
      (await api<ReceiptPolicy>(endpoint, { method: "PUT", body })).data,
    onSuccess: async (saved, { expectedVersion }) => {
      await client.cancelQueries({ queryKey: versionsKey, exact: true });
      client.setQueryData([...versionsKey, saved.version], saved);
      client.setQueryData<PolicyVersion[]>(versionsKey, (cached) =>
        cached?.length && cached[0].version >= saved.version
          ? cached
          : [{ version: saved.version, publishedAt: saved.publishedAt }, ...(cached ?? [])]);
      void client.invalidateQueries({ queryKey: versionsKey, exact: true });
      setEditing(undefined);
      setPage(1);
      if (saved.version > expectedVersion) toast.success(`Policy version ${saved.version} published`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void versions.refetch();
      }
    },
  });

  return (
    <section className="grid min-w-0 gap-5" aria-label="Asset Use Policy">
      <WorkflowFilterBar label="Policy actions" responsive actions={
        <Dialog open={editing !== undefined} onOpenChange={(open) => {
          if (open && current.data) {
            publish.reset();
            reset({ policyText: current.data.policyText });
            setEditing(current.data);
          } else if (!open && !publish.isPending) {
            setEditing(undefined);
          }
        }}>
          <DialogTrigger asChild>
            <Button disabled={!current.data}>
              <PencilLine data-icon="inline-start" /> Edit policy
            </Button>
          </DialogTrigger>
          {editing && (
            <DialogContent className="max-w-[42rem]">
              <DialogHeader>
                <DialogTitle>Edit asset use policy</DialogTitle>
                <DialogDescription>
                  Publishing creates a new version for future receipts. Existing receipts keep the policy they were issued with.
                </DialogDescription>
              </DialogHeader>
              <form noValidate aria-busy={publish.isPending} className="grid min-w-0 gap-3"
                onSubmit={handleSubmit(({ policyText: draft }) => {
                  const text = draft.trim();
                  if (publish.isPending || isStale || !text || text.length > policyLimit || text === editing.policyText) return;
                  return publish.mutateAsync({ policyText: text, expectedVersion: editing.version }).catch(() => undefined);
                })}>
                <div className="grid min-w-0 gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Label htmlFor="receipt-policy-text">Policy text<RequiredMark /></Label>
                    <span id="receipt-policy-count" className={tooLong ? "text-xs tabular-nums text-destructive" : "text-xs tabular-nums text-muted-foreground"}>
                      {formatNumber.format(policyText.length)} / {formatNumber.format(policyLimit)}
                    </span>
                  </div>
                  <Textarea id="receipt-policy-text" required disabled={publish.isPending} aria-invalid={tooLong}
                    aria-describedby="receipt-policy-count" className="field-sizing-fixed min-h-44 max-h-[55dvh] resize-y"
                    {...register("policyText")} />
                  {(isStale || publish.isError) && <Alert variant="destructive">
                    <CircleAlert aria-hidden />
                    <AlertTitle>{isStale ? "A newer version was published" : "Couldn't publish the policy"}</AlertTitle>
                    <AlertDescription>{isStale
                      ? `Copy your draft if you want to keep it, then reopen the editor to review version ${latestVersion}.`
                      : errorMessage(publish.error)}</AlertDescription>
                  </Alert>}
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" disabled={publish.isPending} onClick={() => setEditing(undefined)}>Cancel</Button>
                  <Button type="submit" disabled={!canPublish || publish.isPending}>
                    {publish.isPending && <LoaderCircle className="animate-spin" data-icon="inline-start" aria-hidden />}
                    {publish.isPending ? "Publishing…" : `Publish version ${editing.version + 1}`}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          )}
        </Dialog>
      } />

      {current.isError && !current.data && <ErrorState message={errorMessage(current.error)} retry={() => void current.refetch()} />}
      <WorkflowTable
        title="Policy versions"
        unit="versions"
        headers={["Version", "Published", "Status"]}
        rows={(versions.data ?? []).map((version) => ({ ...version, id: version.version }))}
        page={page}
        setPage={setPage}
        loading={versions.isPending}
        error={versions.error}
        retry={() => void versions.refetch()}
        empty="No policy versions have been published"
        responsive
        compact
        render={({ version, publishedAt }) => (
          <>
            <TableCell>
              <RowDetailButton className="font-medium" onClick={(event) => details.open(event, version)}>
                Version {version}
              </RowDetailButton>
            </TableCell>
            <TableCell className="text-muted-foreground">
              <time dateTime={publishedAt}>{formatDate.format(new Date(publishedAt))}</time>
            </TableCell>
            <TableCell>
              <Badge variant={version === latestVersion ? "positive" : "neutral"}>
                {version === latestVersion ? "Current" : "Previous"}
              </Badge>
            </TableCell>
          </>
        )}
      />
      <AdminDetails
        title="Asset Use Policy"
        recordName={details.id === null ? undefined : `Version ${details.id}`}
        close={details.close}
        restoreFocus={details.restoreFocus}
      >
        {selected.data ? (
          <section aria-label="Published policy text" className="grid min-w-0 gap-3 rounded-lg border bg-muted/25 p-4">
            <p className="text-xs text-muted-foreground">
              Published <time dateTime={selected.data.publishedAt}>{formatDate.format(new Date(selected.data.publishedAt))}</time>
            </p>
            <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-6">{selected.data.policyText}</p>
          </section>
        ) : selected.isError ? <ErrorState message={errorMessage(selected.error)} retry={() => void selected.refetch()} />
          : <Skeleton className="h-24 w-full" aria-label="Loading policy version" />}
      </AdminDetails>
    </section>
  );
}
