import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useState } from "react";
import { ArrowLeftRight, Info } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TableCell } from "@/components/ui/table";
import { DetailSection, Timeline, formatStatus } from "@/shared/asset-ui";
import { ErrorState } from "@/shared/feedback";
import { FormField, SubmitButton } from "@/shared/form-field";
import { ConfirmRecordAction, useRecordMutation } from "@/shared/record-action";
import { RowDetailButton, useLinkedRowDetails } from "@/shared/row-action";
import { WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader, WorkflowMetrics, WorkflowSearch, WorkflowStatus, WorkflowTable, matches, modelOf, nameOf, stamp, useRecords, type AssetRef, type Named, type Person } from "@/shared/workflow-ui";
import type { AssetSummary } from "@/services/assets";
import { errorMessage } from "@/services/api";

interface Transfer {
  id: number; assetId: number; asset: AssetRef; status: "PENDING" | "COMPLETED" | "CANCELLED";
  fromDepartment: Named; toDepartment: Named; fromLocation: Named; toLocation: Named;
  initiatedBy: Person; receivedBy: Person | null; transferReason: string; createdAt: string; receivedAt: string | null;
}
const statuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
const formSchema = z.object({
  assetId: z.string().min(1, "Select a pool asset."), toDepartmentId: z.string().min(1, "Select a department."),
  toLocationId: z.string().min(1, "Select a location."), transferReason: z.string().trim().min(5).max(1000),
});
const option = ({ id, name }: Named) => ({ value: String(id), label: name });

function CreateTransfer({ transfers }: { transfers: Transfer[] }) {
  const [open, setOpen] = useState(false);
  const available = useRecords<AssetSummary>("/assets", open, { status: "AVAILABLE" });
  const locations = useRecords<Named>("/locations", open);
  const departments = useRecords<Named>("/departments", open);
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema), defaultValues: { assetId: "", toDepartmentId: "", toLocationId: "", transferReason: "" },
  });
  const assetId = useWatch({ control: form.control, name: "assetId" });
  const pending = new Set(transfers.filter((row) => row.status === "PENDING").map((row) => row.assetId));
  const eligible = (available.data ?? []).filter((asset) => asset.department && !asset.assignedTo && !pending.has(asset.id));
  const selected = eligible.find((asset) => String(asset.id) === assetId);
  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) { form.reset(); mutation.reset(); }
  }
  const lookups = [available, locations, departments];
  const failure = lookups.find((entry) => entry.isError)?.error;
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><Button><ArrowLeftRight data-icon="inline-start" />Create Transfer</Button></DialogTrigger>
    <DialogContent className="sm:max-w-xl">
      <DialogHeader><DialogTitle>Create Inventory Transfer</DialogTitle>
        <DialogDescription>Move an unassigned, available asset to another department or site.</DialogDescription></DialogHeader>
      <form className="grid gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate({
        endpoint: "/transfers", method: "POST", body: { ...values, immediateComplete: false },
      }, { onSuccess: () => { toast.success("Transfer initiated"); changeOpen(false); } }))}>
        {failure && <ErrorState message={errorMessage(failure)} retry={() => lookups.forEach((entry) => void entry.refetch())} />}
        <FormField control={form.control} name="assetId" label="Available Unassigned Asset" type="select" required
          options={eligible.map((asset) => ({ value: String(asset.id), label: asset.displayName }))} />
        <p className="text-xs text-muted-foreground">Only available pool assets without a pending transfer are selectable.</p>
        <DetailSection title="Current Source" fields={[{ label: "Department", value: selected?.department }, { label: "Location", value: selected?.location }]} />
        <div className="grid gap-3 rounded-md border p-3"><h3 className="dash-title">Target Destination</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField control={form.control} name="toDepartmentId" label="Department" type="select" required options={(departments.data ?? []).map(option)} />
            <FormField control={form.control} name="toLocationId" label="Location" type="select" required options={(locations.data ?? []).map(option)} />
          </div>
        </div>
        <FormField control={form.control} name="transferReason" label="Transfer Reason" type="textarea" required />
        <p className="flex gap-2 rounded-sm border bg-[var(--info-surface)] p-2.5 text-xs text-[var(--info-text)]">
          <Info className="size-4 shrink-0" aria-hidden="true" />Department and location update when the destination confirms receipt.
        </p>
        {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
        <DialogFooter><Button type="button" variant="outline" onClick={() => changeOpen(false)}>Cancel</Button>
          <SubmitButton pending={mutation.isPending}>Initiate Transfer</SubmitButton></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

function TransferDetails({ transfer, close, restoreFocus }: {
  transfer: Transfer | undefined; close: () => void; restoreFocus: () => void;
}) {
  return <Sheet open={Boolean(transfer)} onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent closeLabel="Close transfer details" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <SheetHeader>
        {transfer && <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-medium text-primary">TRF-{transfer.id}</span>
          <WorkflowStatus status={transfer.status} />
        </div>}
        <SheetTitle>Transfer Details</SheetTitle>
        <SheetDescription>{transfer ? modelOf(transfer.asset) : "Inventory movement"}</SheetDescription>
      </SheetHeader>
      {transfer && <SheetBody>
        <DetailSection title="Asset Information" fields={[
          { label: "Tag", value: <DetailLink className="text-primary hover:underline" to={`/inventory/${transfer.assetId}`}>{transfer.asset.assetTag}</DetailLink> },
          { label: "Model", value: modelOf(transfer.asset) }, { label: "Serial Number", value: transfer.asset.serialNumber },
          { label: "Lifecycle Status", value: formatStatus(transfer.asset.status) },
        ]} />
        <DetailSection title="Route &amp; Receipt" fields={[
          { label: "Source (From)", value: `${transfer.fromDepartment.name} · ${transfer.fromLocation.name}` },
          { label: "Destination (To)", value: `${transfer.toDepartment.name} · ${transfer.toLocation.name}` },
          { label: "Transfer Reason", value: transfer.transferReason }, { label: "Initiated By", value: <UserProfileLink person={transfer.initiatedBy} /> },
          { label: "Created At", value: stamp(transfer.createdAt) },
          { label: "Receiving Confirmation", value: transfer.receivedAt ? <><UserProfileLink person={transfer.receivedBy} /> · {stamp(transfer.receivedAt)}</> : transfer.status === "CANCELLED" ? "Cancelled before receipt" : "Awaiting destination receipt" },
        ]} />
        <section className="dash-panel grid gap-3 p-4"><h3 className="dash-title">Transfer Timeline</h3>
          <Timeline items={[
            { id: "initiated", title: "Transfer initiated", date: transfer.createdAt, detail: <UserProfileLink person={transfer.initiatedBy} /> },
            ...(transfer.receivedAt ? [{ id: "received", title: "Destination confirmed receipt", date: transfer.receivedAt, detail: <UserProfileLink person={transfer.receivedBy} /> }] : []),
          ]} />
          {transfer.status === "CANCELLED" && <p className="text-xs text-muted-foreground">Cancelled before receipt. The asset stayed at the source.</p>}
        </section>
      </SheetBody>}
      {transfer?.status === "PENDING" && <SheetFooter>
        <ConfirmRecordAction label="Cancel Transfer" description="Cancel this pending movement and leave the asset at its source?" endpoint={`/transfers/${transfer.id}/cancel`}
          onSaved={close} successMessage={`Transfer TRF-${transfer.id} cancelled`} />
        <ConfirmRecordAction variant="default" label="Confirm Receipt" description="Confirm receipt at the destination and update the asset’s department and location." endpoint={`/transfers/${transfer.id}/complete`}
          onSaved={close} successMessage={`Transfer TRF-${transfer.id} received at ${transfer.toLocation.name}`} />
      </SheetFooter>}
    </SheetContent>
  </Sheet>;
}

export function Transfers() {
  const list = useRecords<Transfer>("/transfers");
  const [status, setStatus] = useState("");
  const [dept, setDept] = useState("");
  const [site, setSite] = useState("");
  const [range, setRange] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const details = useLinkedRowDetails("transfer");
  const rows = list.data ?? [];
  const filter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const departments = [...new Map(rows.flatMap((row) => [row.fromDepartment, row.toDepartment]).map((value) => [value.id, value])).values()];
  const sites = [...new Map(rows.flatMap((row) => [row.fromLocation, row.toLocation]).map((value) => [value.id, value])).values()];
  const since = range ? Date.now() - Number(range) * 86_400_000 : 0;
  const filtered = rows.filter((row) => (!status || row.status === status) &&
    (!dept || [row.fromDepartment, row.toDepartment].some(({ id }) => String(id) === dept)) &&
    (!site || [row.fromLocation, row.toLocation].some(({ id }) => String(id) === site)) &&
    Date.parse(row.createdAt) >= since &&
    matches(search, `TRF-${row.id}`, row.asset.assetTag, modelOf(row.asset), nameOf(row.initiatedBy), row.transferReason));
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="Inventory Transfers" description="Relocate unassigned, available inventory between departments and physical sites with destination receipt confirmation.">
      {list.isSuccess && <CreateTransfer transfers={rows} />}
    </WorkflowHeader>
    <WorkflowMetrics cards={statuses.map((value, index) => ({
      label: `${formatStatus(value)} Transfers`, value: list.isSuccess ? rows.filter((row) => row.status === value).length : "—",
      color: ["var(--dash-warning)", "var(--dash-available)", "var(--dash-retired)"][index],
      description: ["In transit · awaiting receipt", "Department and site updated", "Retained at source"][index],
    }))} />
    <WorkflowFilterBar
      label="Filter Transfers"
      chips={
        <WorkflowChips label="Transfer status" value={status} change={filter(setStatus)} items={[
          { value: "", label: "All", count: rows.length }, ...statuses.map((value) => ({ value, label: formatStatus(value), count: rows.filter((row) => row.status === value).length })),
        ]} />
      }
    >
      <WorkflowSearch label="Search transfers…" value={search} change={filter(setSearch)} />
      <WorkflowFilter label="Department" value={dept} onChange={filter(setDept)} options={[{ value: "", label: "Dept: All" }, ...departments.map(option)]} />
      <WorkflowFilter label="Site" value={site} onChange={filter(setSite)} options={[{ value: "", label: "Site: All" }, ...sites.map(option)]} />
      <WorkflowFilter label="Date range" value={range} onChange={filter(setRange)} options={[{ value: "", label: "Date: All" }, { value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }]} />
    </WorkflowFilterBar>
    <WorkflowTable title={status ? `${formatStatus(status)} Transfers` : "All Inventory Transfers"} unit="transfers"
      rows={filtered} page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={["Transfer ID", "Asset", "Source", "Destination", "Initiated By", "Transfer Date", "Status"]}
      empty="No transfers match your current filters" emptyAction={<Button variant="outline" size="sm" onClick={() => {
        setDept(""); setSite(""); setStatus(""); setSearch(""); setRange(""); setPage(1);
      }}>Reset Filters</Button>}
      render={(row) => <>
        <TableCell><RowDetailButton className="font-mono text-xs" aria-label={`Details for TRF-${row.id}`}
          onClick={(event) => details.open(event, row.id)}>TRF-{row.id}</RowDetailButton></TableCell>
        <TableCell><DetailLink className="font-mono text-xs text-primary hover:underline" to={`/inventory/${row.assetId}`}>{row.asset.assetTag}</DetailLink>
          <p className="text-xs text-muted-foreground">{modelOf(row.asset)}</p></TableCell>
        <TableCell className="text-xs">{row.fromDepartment.name}<p className="text-muted-foreground">{row.fromLocation.name}</p></TableCell>
        <TableCell className="text-xs">{row.toDepartment.name}<p className="text-muted-foreground">{row.toLocation.name}</p></TableCell>
        <TableCell className="text-xs"><UserProfileLink person={row.initiatedBy} /></TableCell><TableCell className="dash-mono">{stamp(row.createdAt)}</TableCell>
        <TableCell><WorkflowStatus status={row.status} /></TableCell>
      </>} />
    <TransferDetails transfer={rows.find((row) => row.id === details.id)} close={details.close} restoreFocus={details.restoreFocus} />
  </div>;
}
