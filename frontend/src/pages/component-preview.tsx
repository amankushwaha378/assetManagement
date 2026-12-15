import { useState } from "react";
import { Boxes, LayoutDashboard, MoreHorizontal } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { type ColumnDef, type SortingState } from "@tanstack/react-table";
import { toast } from "sonner";
import { z } from "zod";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetIdentity, DetailSection, StatusBadge, Timeline } from "@/shared/asset-ui";
import { DataTable, FilterBar } from "@/components/data-table/data-table";
import { AccessDenied, ConfirmAction, EmptyState, ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { StitchWorkspace } from "@/layouts/stitch-workspace";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { WorkflowHeader, WorkflowMetrics } from "@/shared/workflow-ui";

const path = "/__components";
const fixtures = [
  { label: "Dell Latitude 7440", tag: "AF-0124", status: "AVAILABLE", location: "Main office" },
  { label: "Apple MacBook Pro", tag: "AF-0218", status: "ASSIGNED", location: "Main office" },
  { label: "HP EliteBook 840", tag: "AF-0240", status: "ASSIGNED", location: "Main office" },
  { label: "Dell Precision 3581", tag: "AF-0250", status: "ASSIGNED", location: "Engineering lab" },
  { label: "HP Pro Mini 400", tag: "AF-0270", status: "AVAILABLE", location: "Equipment store" },
  { label: "Lenovo ThinkPad T14", tag: "AF-0315", status: "UNDER_REPAIR", location: "Service desk" },
];
const columns: ColumnDef<(typeof fixtures)[number]>[] = [
  { accessorKey: "label", header: "Asset", cell: ({ row }) => <AssetIdentity {...row.original} /> },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { accessorKey: "location", header: "Location" },
  { id: "actions", header: "Actions", enableSorting: false, cell: ({ row }) => <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.tag}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end"><DropdownMenuGroup><DropdownMenuItem onSelect={() => toast.info(row.original.label)}>View asset</DropdownMenuItem></DropdownMenuGroup></DropdownMenuContent>
  </DropdownMenu> },
];
const formSchema = z.object({ title: z.string().min(3, "Enter at least three characters."), type: z.string().min(1, "Choose a category."), date: z.string(), notes: z.string() });

export default function ComponentPreview() {
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [page, setPage] = useState(1);
  const { search, searchInput } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage, 5);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [loading, setLoading] = useState(false);
  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues: { title: "", type: "", date: "", notes: "" } });
  const filtered = fixtures.filter((item) => (!onlyAvailable || item.status === "AVAILABLE") &&
    `${item.label} ${item.tag}`.toLowerCase().includes(search.toLowerCase()));
  const pages = Math.ceil(filtered.length / pageSize);
  return <StitchWorkspace preview title="Component Library" counts={{}}
    user={{ id: 0, firstName: "Preview", lastName: "account", email: "", roles: [], mustChangePassword: false, sessionVersion: 0 }} onSignOut={() => { toast.info("Component preview"); }}
    items={[{ label: "Component library", to: path, icon: LayoutDashboard }]}>
    <div className="grid gap-6">
      <WorkflowHeader title="Reusable Component Library" description="AssetFlow design system"><Badge variant="secondary">Development preview</Badge></WorkflowHeader>
      <WorkflowMetrics label="Stat cards" cards={[
        { label: "Tracked assets", value: 124, icon: Boxes }, { label: "Available", value: 48 }, { label: "Under repair", value: 6 },
      ]} />
      <section className="grid gap-3" aria-labelledby="preview-table">
        <h2 id="preview-table" className="font-heading text-xl font-semibold">Data table and filtering</h2>
        <FilterBar search={searchInput.value} onSearch={searchInput.change}
          filters={onlyAvailable ? [{ label: "Available", remove: () => { setOnlyAvailable(false); setPage(1); } }] : []}>
          <Button variant="filter" aria-pressed={onlyAvailable} onClick={() => { setOnlyAvailable(!onlyAvailable); setPage(1); }}>Available only</Button>
          <Button variant="outline" aria-pressed={loading} onClick={() => setLoading(!loading)}>Loading state</Button>
        </FilterBar>
        <DataTable caption="Preview assets" columns={columns} rows={filtered.slice((page - 1) * pageSize, page * pageSize)} rowId={(row) => row.tag}
          page={page} pages={pages} total={filtered.length} onPage={setPage} pageSize={pageSize} onPageSize={changePageSize}
          sorting={sorting} onSortingChange={setSorting} loading={loading} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Forms and inputs</CardTitle></CardHeader><CardContent>
          <form className="grid gap-4" noValidate onSubmit={form.handleSubmit(async () => {
            await new Promise((resolve) => setTimeout(resolve, 500));
            toast.success("Preview form saved");
          })}>
            <FormField control={form.control} name="title" label="Asset name" required />
            <FormField control={form.control} name="type" label="Category" type="select" required options={[{ value: "laptop", label: "Laptop" }]} />
            <FormField control={form.control} name="date" label="Purchase date" type="date" />
            <FormField control={form.control} name="notes" label="Notes" type="textarea" />
            <div className="flex gap-2"><SubmitButton pending={form.formState.isSubmitting}>Save preview</SubmitButton><Button variant="outline" disabled>Disabled action</Button></div>
          </form>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Dialogs and feedback</CardTitle></CardHeader><CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Dialog><DialogTrigger asChild><Button variant="outline">Open details</Button></DialogTrigger>
              <DialogContent><DialogHeader><DialogTitle>Asset details</DialogTitle><DialogDescription>Component preview dialog</DialogDescription></DialogHeader></DialogContent>
            </Dialog>
            <ConfirmAction trigger={<Button variant="destructive">Cancel task</Button>} title="Cancel maintenance task?" description="This preview demonstrates a confirmation." confirmLabel="Confirm cancellation" onConfirm={() => { toast.success("Preview task cancelled"); }} />
          </div>
          <AccessDenied /><ErrorState message="The preview service is unavailable." retry={() => toast.info("Retry selected")} />
          <EmptyState title="No results" description="Change your filters to see more assets." />
          <Skeleton className="h-6 w-2/3" aria-label="Loading placeholder" />
        </CardContent></Card>
      </div>
      <DetailSection title="Asset information" fields={[{ label: "Asset tag", value: "AF-0124" }, { label: "Condition", value: <StatusBadge status="GOOD" /> }]} />
      <Card><CardHeader><CardTitle>Asset timeline</CardTitle></CardHeader><CardContent>
        <Timeline items={[{ id: 1, title: "Asset registered", date: "2026-12-02T09:00:00+05:30", detail: "Main office" }]} />
      </CardContent></Card>
    </div>
  </StitchWorkspace>;
}
