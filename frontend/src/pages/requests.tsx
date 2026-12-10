import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleX, ClipboardList, Hourglass, PackageCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { api, errorMessage } from "@/services/api";
import type { AssetSummary } from "@/services/assets";
import { requestCode, requestedModelName as modelName, type AssetRequest, type RequestStatus } from "@/services/requests";
import { isOperator, type User } from "@/services/session";
import { DetailSection, formatStatus } from "@/shared/asset-ui";
import { CreateAssetRequest } from "@/shared/create-asset-request";
import { ConfirmAction, ErrorState } from "@/shared/feedback";
import { FormField } from "@/shared/form-field";
import { ConfirmRecordAction, useRecordMutation } from "@/shared/record-action";
import { RowDetailButton, useLinkedRowDetails, useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { ExportCsvButton, matches, nameOf, stamp, useRecords, WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader, WorkflowMetrics, WorkflowSearch, WorkflowTable, type Named } from "@/shared/workflow-ui";

const statusInfo = {
  PENDING: { tone: "warning", context: "Awaiting manager review" },
  APPROVED: { tone: "info", context: "Awaiting fulfillment" },
  FULFILLED: { tone: "positive", context: "Asset assigned" },
  REJECTED: { tone: "danger", context: "Request declined in review" },
  CANCELLED: { tone: "neutral", context: "Request withdrawn" },
} as const;
const statuses = Object.keys(statusInfo) as RequestStatus[];
const requestHeaders = ["Request ID", "Category", "Requested Model", "Requester", "Reason", "Submitted Date", "Status"];

function exportRequests(rows: AssetRequest[]) {
  downloadCsv("assetflow-requests.csv", [requestHeaders, ...rows.map((row) => [
    requestCode(row.id),
    row.category.name,
    row.model ? modelName(row.model) : "Any model",
    nameOf(row.requester),
    row.reason,
    stamp(row.createdAt),
    formatStatus(row.status),
  ])]);
}

interface FulfillmentAssignment {
  id: number;
  assignedAt: string;
  receiptConfirmed: boolean;
  returnedAt: string | null;
  asset: { id: number; assetTag: string; serialNumber: string; location: { name: string } };
}

const categoryOption = ({ id, name }: Named) => ({ value: String(id), label: name });
function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return <DashStatus tone={statusInfo[status].tone} label={formatStatus(status)} uppercase />;
}

const fulfillmentSchema = z.object({
  assetId: z.string().min(1, "Select an available asset."),
  expectedReturnDate: z.union([z.literal(""), z.iso.date()]),
});

function FulfillRequestForm({ row, cancel, onFulfilled }: { row: AssetRequest; cancel: () => void; onFulfilled: () => void }) {
  const assets = useRecords<AssetSummary>("/assets", true, {
    status: "AVAILABLE", categoryId: String(row.categoryId), ...(row.modelId ? { modelId: String(row.modelId) } : {}),
  });
  const available = assets.data?.filter((asset) => !asset.assignedTo) ?? [];
  const form = useForm<z.infer<typeof fulfillmentSchema>>({
    resolver: zodResolver(fulfillmentSchema), defaultValues: { assetId: "", expectedReturnDate: "" },
  });
  const mutation = useRecordMutation();
  const heading = useRef<HTMLHeadingElement>(null);
  const canAssign = assets.isSuccess && available.length > 0;
  const requestedAsset = row.model ? modelName(row.model) : row.category.name;

  useEffect(() => { heading.current?.focus(); }, []);

  async function fulfill({ assetId, expectedReturnDate }: z.infer<typeof fulfillmentSchema>) {
    if (!canAssign || !available.some((asset) => String(asset.id) === assetId)) {
      form.setError("assetId", { message: "Choose an asset that is still available." }, { shouldFocus: true });
      return;
    }
    const result = await mutation.mutateAsync({ endpoint: "/assignments", method: "POST", body: {
      requestId: row.id, assignedTo: row.requestedBy, assetId: Number(assetId), expectedReturnDate: expectedReturnDate || undefined,
    } }).catch(() => {
      void assets.refetch();
      return undefined;
    });
    if (!result) return;
    toast.success(`${requestCode(row.id)} fulfilled`);
    onFulfilled();
  }

  return <form aria-label="Fulfill Request" className="dash-panel grid w-full grid-cols-1 gap-3 p-3" noValidate onSubmit={form.handleSubmit(fulfill)}>
    <div className="grid gap-1">
      <h3 ref={heading} tabIndex={-1} className="dash-title outline-none">Fulfill Request</h3>
      <p className="text-sm text-muted-foreground">Assign an available asset to <UserProfileLink person={row.requester} />.</p>
    </div>
    <FormField control={form.control} name="assetId" label="Available asset" type="select" required wrapSelectLabel
      options={available.map((asset) => ({ value: String(asset.id), label: `${asset.displayName} · ${asset.location}` }))}
      disabled={!canAssign || mutation.isPending}
      placeholder={assets.isPending ? "Loading available assets…" : assets.isError ? "Could not load assets" : canAssign ? "Select an asset" : "No matching assets"} />
    {assets.isError && <ErrorState message={errorMessage(assets.error)} retry={() => void assets.refetch()} />}
    {assets.isSuccess && !available.length && <p role="status" className="wrap-anywhere text-sm text-muted-foreground">
      No available assets match {requestedAsset}. Check inventory and refresh availability if stock changes.
    </p>}
    <FormField control={form.control} name="expectedReturnDate" label="Expected return date" type="date" disabled={!canAssign || mutation.isPending} />
    {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
    <div className="flex flex-wrap justify-end gap-2">
      {assets.isSuccess && !available.length && <Button type="button" variant="outline" disabled={assets.isFetching} onClick={() => void assets.refetch()}>Refresh availability</Button>}
      <Button type="button" variant="outline" disabled={mutation.isPending} onClick={cancel}>Cancel</Button>
      <Button type="submit" disabled={!canAssign || mutation.isPending}>{mutation.isPending ? "Assigning…" : "Assign Asset"}</Button>
    </div>
  </form>;
}

function FulfillRequest({ row, initiallyOpen, onFulfilled }: { row: AssetRequest; initiallyOpen: boolean; onFulfilled: () => void }) {
  const [open, setOpen] = useState(initiallyOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  function closeForm() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  return open ? <FulfillRequestForm row={row} cancel={closeForm} onFulfilled={onFulfilled} />
    : <Button ref={trigger} type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Fulfill</Button>;
}

function useFulfillment(row?: AssetRequest) {
  const requestId = row?.id;
  return useQuery({
    queryKey: ["requests", "detail", requestId],
    queryFn: ({ signal }) => api<{ assignments: FulfillmentAssignment[] }>(`/requests/${requestId}`, { signal }),
    enabled: row?.status === "FULFILLED",
  });
}

type DetailsSelection = { row: AssetRequest | undefined; close: () => void; returnFocus: () => void };

function RequestDetails({ row, user, close, returnFocus, showFulfillment }: DetailsSelection & { user: User; showFulfillment: boolean }) {
  const fulfillment = useFulfillment(row);
  return <Dialog open={Boolean(row)} onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="sm:max-w-xl" onCloseAutoFocus={(event) => {
      event.preventDefault(); returnFocus();
    }}>
      <DialogHeader><DialogTitle>Request Details</DialogTitle>
        <DialogDescription className="dash-mono">{row && requestCode(row.id)}</DialogDescription></DialogHeader>
      {row && <>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border bg-[var(--dash-inset)] p-3">
          <div className="flex flex-wrap items-center gap-2"><span className="dash-label">Current Status</span><RequestStatusBadge status={row.status} /></div>
          <span className="dash-mono">Updated {stamp(row.updatedAt)}</span>
        </div>
        <DetailSection title="Request Information" fields={[
          { label: "Asset Category", value: row.category.name },
          { label: "Requested Model", value: row.model ? modelName(row.model) : "No model preference" },
          { label: "Requested By", value: <UserProfileLink person={row.requester} /> },
          { label: "Submitted", value: stamp(row.createdAt) },
          { label: "Specifications", value: row.specifications },
          { label: "Reason", value: row.reason },
        ]} />
        <section className="dash-panel grid gap-2 p-3">
          <h3 className="dash-title">{row.status === "FULFILLED" ? "Fulfillment & Assignment" : "Workflow Status"}</h3>
          <p className="text-sm text-muted-foreground">{statusInfo[row.status].context}</p>
          {row.approvals.map((approval) => <div key={approval.id} className="grid gap-1 border-t pt-2 text-sm">
            <p>{formatStatus(approval.decision)} by <UserProfileLink person={approval.approver} /></p>
            {approval.remarks && <p className="wrap-break-word text-muted-foreground">{approval.remarks}</p>}
          </div>)}
          {row.status === "FULFILLED" && <>
            {fulfillment.isPending && <p role="status" className="text-xs text-muted-foreground">Loading assignment details…</p>}
            {fulfillment.isError && <ErrorState message={errorMessage(fulfillment.error)} retry={() => void fulfillment.refetch()} />}
            {fulfillment.data?.data.assignments.map(({ id, asset, assignedAt, receiptConfirmed, returnedAt }) =>
              <div key={id} className="grid gap-1 border-t pt-2 text-sm">
                <p>{isOperator(user)
                  ? <DetailLink to={`/inventory/${asset.id}`} className="font-mono text-primary hover:underline">{asset.assetTag}</DetailLink>
                  : <span className="font-mono">{asset.assetTag}</span>}
                  <span className="text-muted-foreground"> · Serial {asset.serialNumber} · {asset.location.name}</span>
                </p>
                <p className="text-xs text-muted-foreground">Assigned {stamp(assignedAt)} · {returnedAt ? `Returned ${stamp(returnedAt)}`
                  : receiptConfirmed ? "Receipt confirmed" : "Awaiting receipt confirmation"}</p>
              </div>)}
          </>}
          {row.status === "FULFILLED" && row.requestedBy === user.id &&
            <Link to="/my/assets" className="w-fit text-sm text-primary hover:underline">View My Assets</Link>}
        </section>
        <div className="flex flex-wrap justify-end gap-2">
          {row.status === "PENDING" && (row.requestedBy === user.id || user.roles.includes("ADMIN")) &&
            <ConfirmRecordAction label="Cancel Request" description="Cancel this pending asset request?" endpoint={`/requests/${row.id}/cancel`}
              onSaved={close} successMessage={`${requestCode(row.id)} cancelled`} />}
          {row.status === "APPROVED" && isOperator(user) && <FulfillRequest key={row.id} row={row} initiallyOpen={showFulfillment} onFulfilled={close} />}
          <DialogClose asChild><Button variant="outline" size="sm">Close</Button></DialogClose>
        </div>
      </>}
    </DialogContent>
  </Dialog>;
}

export default function Requests({ user, exportTarget }: { user: User; exportTarget: HTMLElement | null }) {
  const list = useRecords<AssetRequest>("/requests");
  const categories = useRecords<Named>("/categories");
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const rows = list.data ?? [];
  const details = useLinkedRowDetails("fulfill");
  const counts = { PENDING: 0, APPROVED: 0, FULFILLED: 0, REJECTED: 0, CANCELLED: 0 };
  for (const row of rows) counts[row.status]++;
  const metrics = [
    { label: "Total Requests", count: rows.length, note: "Visible requests" },
    { label: "Pending Review", count: counts.PENDING, note: "Awaiting manager", color: "var(--dash-warning)" },
    { label: "Approved", count: counts.APPROVED, note: "Awaiting fulfillment", color: "var(--dash-assigned)" },
    { label: "Fulfilled", count: counts.FULFILLED, note: "Assigned to requesters", color: "var(--dash-available)" },
  ];
  const filtered = rows.filter((row) => (!status || row.status === status) &&
    (!category || String(row.categoryId) === category) &&
    matches(search, requestCode(row.id), String(row.id), row.model && modelName(row.model), row.reason, nameOf(row.requester)));
  const filter = <T extends string>(setter: (value: T) => void) => (value: T) => { setter(value); setPage(1); };
  const filtersActive = Boolean(status || category || search.trim());
  const categoryOptions = categories.data ?? [...new Map(rows.map((row) => [row.categoryId, row.category])).values()];
  return <div className="grid min-w-0 gap-4">
    {exportTarget && createPortal(
      <ExportCsvButton disabled={!list.isSuccess || !filtered.length} onClick={() => exportRequests(filtered)} />,
      exportTarget,
    )}
    <WorkflowMetrics label="Request Metrics" cards={metrics.map(({ count, note, ...card }) => ({
      ...card, value: list.isSuccess ? count : "—", description: note,
    }))} />
    <WorkflowFilterBar
      label="Request Filters"
      chips={
        <WorkflowChips<RequestStatus | ""> label="Request status" value={status} change={filter<RequestStatus | "">(setStatus)} items={[
          { value: "", label: "All", count: list.isSuccess ? rows.length : undefined },
          ...statuses.map((value) => ({ value, label: formatStatus(value), count: list.isSuccess ? counts[value] : undefined })),
        ]} />
      }
    >
      <WorkflowSearch label="Search ID, model, reason, requester…" value={search} change={filter(setSearch)} />
      <WorkflowFilter label="Asset category" value={category} onChange={filter(setCategory)}
        options={[{ value: "", label: "Category: All" }, ...categoryOptions.map(categoryOption)]} />
    </WorkflowFilterBar>
    <WorkflowTable title="All Requests" unit="requests" rows={filtered}
      page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={requestHeaders}
      empty={filtersActive ? "No matching requests" : "No requests yet"}
      emptyAction={filtersActive && <Button variant="outline" size="sm" onClick={() => {
        setSearch(""); setCategory(""); setStatus(""); setPage(1);
      }}>Reset Filters</Button>}
      render={(row) => <>
        <TableCell className="px-3"><RowDetailButton className="font-mono text-xs font-medium"
          aria-label={`Details for ${requestCode(row.id)}`} onClick={(event) => details.open(event, row.id)}>{requestCode(row.id)}</RowDetailButton></TableCell>
        <TableCell className="px-3 text-xs">{row.category.name}</TableCell>
        <TableCell className="px-3 text-xs">{row.model ? modelName(row.model) : <span className="text-muted-foreground">Any model</span>}</TableCell>
        <TableCell className="px-3 text-xs"><UserProfileLink person={row.requester} /></TableCell>
        <TableCell className="max-w-72 px-3 text-xs text-muted-foreground"><span className="line-clamp-2 min-w-28 wrap-break-word whitespace-normal">{row.reason}</span></TableCell>
        <TableCell className="dash-mono px-3"><time dateTime={row.createdAt}>{stamp(row.createdAt)}</time></TableCell>
        <TableCell className="px-3"><RequestStatusBadge status={row.status} /></TableCell>
      </>} />
    <RequestDetails row={rows.find((row) => row.id === details.id)} user={user} close={details.close}
      returnFocus={details.restoreFocus} showFulfillment={details.linked} />
  </div>;
}

const personalStatusLabel = (status: RequestStatus) => status === "PENDING" ? "Pending Approval" : formatStatus(status);

function WithdrawRequest({ id, close }: { id: number; close: () => void }) {
  const mutation = useRecordMutation();
  return <ConfirmAction
    trigger={<Button size="sm" variant="destructive" disabled={mutation.isPending}>Cancel Request</Button>}
    title="Cancel Asset Request" description={`Withdraw ${requestCode(id)}? Cancelled requests cannot be reopened.`}
    cancelLabel="Keep Request" confirmLabel="Confirm Cancel" destructive
    onConfirm={async () => {
      await mutation.mutateAsync({ endpoint: `/requests/${id}/cancel`, method: "POST" });
      toast.success(`${requestCode(id)} withdrawn`);
      close();
    }} />;
}

function PersonalRequestDrawer({ row, close, returnFocus }: DetailsSelection) {
  const fulfillment = useFulfillment(row);
  return <Sheet open={Boolean(row)} onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent closeLabel="Close request details"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus(); }}>
      {row && <>
        <SheetHeader>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-primary">{requestCode(row.id)}</span>
            <DashStatus label={formatStatus(row.status)} tone={statusInfo[row.status].tone} />
          </div>
          <SheetTitle>{row.category.name} · {row.model ? modelName(row.model) : "Any eligible model"}</SheetTitle>
          <SheetDescription>Submitted <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time></SheetDescription>
        </SheetHeader>
        <SheetBody>
          {row.status === "PENDING" && <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
            <p className="flex-1 basis-48 text-xs text-muted-foreground">This request is still awaiting approval and can be withdrawn.</p>
            <WithdrawRequest id={row.id} close={close} />
          </section>}
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-base font-semibold">Request Details</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="min-w-0"><dt className="dash-label">Asset Category</dt><dd className="mt-1 wrap-break-word">{row.category.name}</dd></div>
              <div className="min-w-0"><dt className="dash-label">Requested Model</dt><dd className="mt-1 wrap-break-word">{row.model ? modelName(row.model) : "Any eligible model"}</dd></div>
              <div className="col-span-2 min-w-0 border-t pt-2"><dt className="dash-label">Reason</dt><dd className="mt-1 wrap-break-word whitespace-pre-wrap">{row.reason}</dd></div>
              <div className="col-span-2 min-w-0 border-t pt-2"><dt className="dash-label">Specifications</dt>
                <dd className="mt-1 wrap-break-word whitespace-pre-wrap text-muted-foreground">{row.specifications || "No specifications provided"}</dd></div>
            </dl>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-base font-semibold">Approval Decision</h3>
            {row.approvals.length ? row.approvals.map((approval) =>
              <dl key={approval.id} className="grid grid-cols-2 gap-3 border-t pt-3 text-sm">
                <div><dt className="dash-label">Reviewer</dt><dd className="mt-1"><UserProfileLink person={approval.approver} /></dd></div>
                <div><dt className="dash-label">Decision Date</dt><dd className="mt-1 flex flex-wrap items-center gap-2">
                  <time dateTime={approval.decidedAt} className="dash-mono">{stamp(approval.decidedAt)}</time>
                  <DashStatus label={formatStatus(approval.decision)} tone={statusInfo[approval.decision].tone} />
                </dd></div>
                {approval.remarks && <div className="col-span-2 min-w-0"><dt className="dash-label">Remarks</dt>
                  <dd className="mt-1 wrap-break-word whitespace-pre-wrap text-muted-foreground">{approval.remarks}</dd></div>}
              </dl>) : <p className="text-sm text-muted-foreground">{row.status === "PENDING" ? "Awaiting manager decision." : "No approval decision recorded."}</p>}
          </section>
          {row.status === "FULFILLED" && <section className="grid gap-3 rounded-xl border border-[var(--dash-available)]/40 bg-[var(--positive-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-semibold text-[var(--positive-text)]">Fulfillment &amp; Assignment</h3>
              <Link to="/my/assets" className="text-xs font-medium text-primary hover:underline">View in My Assets</Link>
            </div>
            {fulfillment.isPending && <p role="status" className="text-xs text-muted-foreground">Loading assignment details…</p>}
            {fulfillment.isError && <ErrorState message={errorMessage(fulfillment.error)} retry={() => void fulfillment.refetch()} />}
            {fulfillment.data?.data.assignments.map(({ id, asset, assignedAt, receiptConfirmed, returnedAt }) =>
              <dl key={id} className="grid grid-cols-2 gap-3 border-t pt-3 text-xs sm:grid-cols-3">
                <div><dt className="dash-label">Asset Tag</dt><dd className="mt-1 font-mono text-primary">{asset.assetTag}</dd></div>
                <div><dt className="dash-label">Assigned Date</dt><dd className="mt-1 font-mono"><time dateTime={assignedAt}>{stamp(assignedAt)}</time></dd></div>
                <div><dt className="dash-label">{returnedAt ? "Custody" : "Receipt"}</dt><dd className="mt-1">
                  {returnedAt ? `Returned ${stamp(returnedAt)}` : receiptConfirmed ? "Confirmed" : "Awaiting confirmation"}
                </dd></div>
              </dl>)}
          </section>}
        </SheetBody>
      </>}
    </SheetContent>
  </Sheet>;
}

export function MyRequests({ user }: { user: User }) {
  const list = useRecords<AssetRequest>("/requests", true, { requestedBy: String(user.id) });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const rows = list.data ?? [];
  const details = useRowDetails();
  const counts = { PENDING: 0, APPROVED: 0, FULFILLED: 0, REJECTED: 0, CANCELLED: 0 };
  for (const row of rows) counts[row.status]++;
  const metrics = [
    { label: "Total Requests", count: rows.length, icon: ClipboardList },
    { label: "Pending Approval", count: counts.PENDING, icon: Hourglass, color: "var(--dash-warning)" },
    { label: "Approved", count: counts.APPROVED, icon: BadgeCheck, color: "var(--dash-assigned)" },
    { label: "Fulfilled", count: counts.FULFILLED, icon: PackageCheck, color: "var(--dash-available)" },
    { label: "Rejected", count: counts.REJECTED, icon: CircleX, color: "var(--dash-lost)" },
  ];
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = rows.filter((row) => (!status || row.status === status) &&
    (!range || Date.parse(row.createdAt) >= since) &&
    matches(search, requestCode(row.id), String(row.id), row.category.name, row.model ? modelName(row.model) : "Any eligible model", row.reason));
  const hasFilters = Boolean(search || status || range);
  const change = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };

  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="My Requests" description="Track your submitted equipment requests, manager approval decisions, and fulfillment assignments.">
      <CreateAssetRequest personal />
    </WorkflowHeader>
    <WorkflowMetrics label="My Requests Summary" cards={metrics.map(({ count, ...card }) => ({ ...card, value: list.isSuccess ? count : "—" }))} />
    <section aria-label="Request Filters" className="dash-panel dash-filter-bar">
      <WorkflowSearch label="Search ID, category, model, or reason…" value={search} change={change(setSearch)} />
      <WorkflowFilter label="Filter by request status" value={status} onChange={change(setStatus)}
        options={[{ value: "", label: "Status: All" }, ...statuses.map((value) => ({ value, label: personalStatusLabel(value) }))]} />
      <WorkflowFilter label="Filter by submission date" value={range} onChange={change(setRange)}
        options={[{ value: "", label: "Date: All Time" }, { value: "30", label: "Last 30 Days" }, { value: "90", label: "Last 90 Days" }]} />
      <div className="ms-auto flex shrink-0 items-center gap-2">
        <Button variant="ghost" disabled={!hasFilters} onClick={() => {
          setSearch(""); setStatus(""); setRange(""); setPage(1);
        }}>Reset Filters</Button>
      </div>
    </section>
    <WorkflowTable title="My Request History" unit={filtered.length === 1 ? "request" : "requests"}
      rows={filtered} compact className="[&_[data-slot=table-cell]]:py-1.5"
      page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={["Request ID", "Category", "Requested Model", "Reason", "Submitted Date", "Status"]}
      empty={hasFilters ? "No requests match your filters" : "No requests yet"}
      render={(row) => <>
        <TableCell><RowDetailButton className="font-mono text-xs font-medium" aria-label={`Details for ${requestCode(row.id)}`}
          onClick={(event) => details.open(event, row.id)}>{requestCode(row.id)}</RowDetailButton></TableCell>
        <TableCell className="text-xs">{row.category.name}</TableCell>
        <TableCell className="text-xs">{row.model ? modelName(row.model) : <span className="text-muted-foreground">Any eligible model</span>}</TableCell>
        <TableCell className="max-w-64 text-xs text-muted-foreground"><span className="line-clamp-2 min-w-24 wrap-break-word whitespace-normal">{row.reason}</span></TableCell>
        <TableCell className="dash-mono"><time dateTime={row.createdAt}>{stamp(row.createdAt)}</time></TableCell>
        <TableCell><DashStatus label={formatStatus(row.status)} tone={statusInfo[row.status].tone} /></TableCell>
      </>} />
    <PersonalRequestDrawer row={rows.find((row) => row.id === details.id)} close={details.close} returnFocus={details.restoreFocus} />
  </div>;
}
