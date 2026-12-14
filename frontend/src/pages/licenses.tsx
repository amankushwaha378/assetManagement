import { useSearchFilter } from "@/hooks/use-debounced-search";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TablePanelHeader } from "@/components/ui/table";
import { todayDate } from "@/lib/calendar-date";
import { api, errorMessage } from "@/services/api";
import { isOperator, type User } from "@/services/session";
import { ConfirmAction, ErrorState } from "@/shared/feedback";
import { ConfirmRecordAction, RecordAction, type ActionField } from "@/shared/record-action";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { matches, nameOf, stamp, useRecords, WorkflowChips, WorkflowFilter, WorkflowFilterBar, WorkflowHeader, WorkflowSearch, WorkflowTable, type Person } from "@/shared/workflow-ui";

interface License {
  id: number;
  name: string;
  vendor: string;
  licenseKeyPreview: string;
  purchaseDate: string | null;
  expiryDate: string | null;
  cost: string | null;
  totalSeats: number;
  seatsUsed: number;
  availableSeats: number;
}

interface Seat {
  id: number;
  assignedTo: Person & { email: string };
  assignedBy: Person;
  assignedAt: string;
  revokedAt: string | null;
}

interface LicenseDetail extends License { assignments: Seat[]; hasRevokedSeats?: boolean }
interface Employee extends Person { email: string }

const expiryWindow = 60;
const dayInMs = 86_400_000;
const statuses = {
  active: { label: "Active", tone: "positive" },
  expiring: { label: "Expiring Soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
} as const;
type LicenseState = keyof typeof statuses;
const licenseStates = Object.keys(statuses) as LicenseState[];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCost = (cost: string | null) => cost == null ? "—" : money.format(Number(cost));
const countFormat = new Intl.NumberFormat();
const percentFormat = new Intl.NumberFormat(undefined, { style: "percent" });

const editFields: ActionField[] = [
  { name: "name", label: "Software Name", required: true, minLength: 2, maxLength: 255 },
  { name: "vendor", label: "Vendor", required: true, minLength: 2, maxLength: 255 },
  { name: "licenseKey", label: "New License Key (Optional)", type: "password", minLength: 4 },
  { name: "totalSeats", label: "Total Seats", type: "number", required: true },
  { name: "purchaseDate", label: "Purchase Date", type: "date", todayLimit: "min" },
  { name: "expiryDate", label: "Expiry Date", type: "date", todayLimit: "min" },
  { name: "cost", label: "Cost (USD)", type: "number" },
];
const createFields = editFields.map((field) => field.name === "licenseKey" ? { ...field, label: "License Key", required: true } : field);

function statusOf(expiryDate: string | null, today: number) {
  if (!expiryDate) return "active";
  const days = (Date.parse(expiryDate) - today) / dayInMs;
  return days < 0 ? "expired" : days <= expiryWindow ? "expiring" : "active";
}

function LicenseStatus({ expiry, today }: { expiry: string | null; today: number }) {
  const { label, tone } = statuses[statusOf(expiry, today)];
  return <DashStatus label={label} tone={tone} />;
}

function LicenseKey({ license, canManage }: { license: License; canManage: boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function reveal() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailure(null);
    try {
      const { data } = await api<{ licenseKey: string }>(`/licenses/${license.id}/reveal-key`, { method: "POST", signal: controller.signal });
      if (!controller.signal.aborted) setKey(data.licenseKey);
    } catch (error) {
      if (!controller.signal.aborted) setFailure(errorMessage(error));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <section className="dash-panel grid gap-2 bg-[var(--dash-raised)] p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="dash-title">License Key</h3>
      <span className="dash-mono" aria-live="polite">{key ? "Revealed · Audited" : "Masked by default"}</span>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-[1_1_200px] rounded-sm border bg-[var(--dash-inset)] px-3 py-2 text-xs wrap-anywhere">
        {key ?? license.licenseKeyPreview}
      </code>
      {canManage && (key ? <Button size="sm" variant="outline" onClick={() => setKey(null)}>
        <EyeOff data-icon="inline-start" />Hide License Key
      </Button> : <ConfirmAction title="Confirm License Key Reveal"
        description="The application records this reveal in the audit log with your account and the license."
        confirmLabel="Confirm & Reveal Key" onConfirm={() => void reveal()}
        trigger={<Button variant="outline" size="sm" disabled={pending}><Eye data-icon="inline-start" />
          {pending ? "Revealing…" : "Reveal License Key"}</Button>} />)}
    </div>
    {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
  </section>;
}

function AssignSeat({ license, onSaved }: { license: LicenseDetail; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const employees = useRecords<Employee>("/users", open, { isActive: true });
  const occupied = new Set(license.assignments.filter((seat) => !seat.revokedAt).map((seat) => seat.assignedTo.id));
  const eligible = (employees.data ?? []).filter((employee) => !occupied.has(employee.id));
  const description = employees.isError ? errorMessage(employees.error)
    : employees.isPending ? "Loading active employees…"
    : employees.isSuccess && !eligible.length ? "No eligible active employees are available."
      : `${license.name} · ${license.availableSeats} ${license.availableSeats === 1 ? "seat" : "seats"} left`;
  return <RecordAction compact label="Assign License Seat" description={description}
    onSaved={onSaved} successMessage={`${license.name} seat assigned`}
    control={{ open, onOpenChange: setOpen }}
    trigger={<Button disabled={license.availableSeats <= 0}><Users data-icon="inline-start" />Assign Seat</Button>}
    endpoint={`/licenses/${license.id}/assign`} submitLabel="Assign Seat" cancelButton
    fields={[{ name: "userId", label: "Active Employee", type: "select", required: true, encode: Number,
      options: eligible.map((employee) => ({ value: String(employee.id), label: `${nameOf(employee)} · ${employee.email}` })) }]} />;
}

function LicenseDrawer({ row, user, today, close, restoreFocus }: {
  row?: License; user: User; today: number; close: () => void; restoreFocus: () => void;
}) {
  const [showRevoked, setShowRevoked] = useState(false);
  const [seatPage, setSeatPage] = useState(1);
  const [keyVersion, setKeyVersion] = useState(0);
  const canManage = isOperator(user);
  const includeRevoked = canManage && showRevoked;
  const detail = useQuery({
    queryKey: ["licenses", "detail", row?.id, includeRevoked], enabled: Boolean(row),
    queryFn: async ({ signal }) => (await api<LicenseDetail>(`/licenses/${row?.id}`, {
      signal, params: includeRevoked ? { includeRevoked: true } : undefined,
    })).data,
  });
  const license = detail.data ?? row;
  const seatCount = license && license.totalSeats > 0 ? Math.round(100 * license.seatsUsed / license.totalSeats) : 0;
  const editValues = license && Object.fromEntries(editFields.flatMap(({ name }) => {
    const value = license[name as keyof License];
    return name !== "licenseKey" && value != null ? [[name, String(value)]] : [];
  }));
  function closeDrawer() {
    setShowRevoked(false);
    setSeatPage(1);
    close();
  }

  return <Sheet open={Boolean(row)} onOpenChange={(open) => { if (!open) closeDrawer(); }}>
    <SheetContent closeLabel="Close license details" className="sm:max-w-[52rem]"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      {license && row && <>
        <SheetHeader className="flex-row flex-wrap items-start justify-between">
          <div className="min-w-0">
            <SheetTitle>{license.name}</SheetTitle>
            <SheetDescription className="mt-1 flex flex-wrap items-center gap-2">{license.vendor}
              <LicenseStatus expiry={license.expiryDate} today={today} />
            </SheetDescription>
          </div>
          {canManage && <RecordAction compact label="Edit License" method="PATCH" endpoint={`/licenses/${license.id}`}
            onSaved={closeDrawer} successMessage={`${license.name} updated`}
            fields={editFields} initial={editValues} submitLabel="Save License" cancelButton twoColumns
            trigger={<Button size="sm" variant="outline" onClick={() => setKeyVersion((version) => version + 1)}>Edit</Button>} />}
        </SheetHeader>
        <SheetBody>
          <section className="dash-panel grid gap-3 bg-[var(--dash-raised)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="dash-title">Seat Utilization</h3>
                <p className="dash-mono mt-1">{license.seatsUsed} / {license.totalSeats} seats used ({seatCount}%)</p>
              </div>
              {canManage && detail.data && <AssignSeat license={detail.data} onSaved={closeDrawer} />}
            </div>
            <div role="progressbar" aria-label="Seat utilization" aria-valuenow={Math.min(100, seatCount)} aria-valuemin={0} aria-valuemax={100}
              className="h-2 overflow-hidden rounded-sm bg-muted">
              <div className={seatCount >= 90 ? "h-full bg-[var(--dash-warning)]" : "h-full bg-primary"}
                style={{ width: `${Math.min(100, seatCount)}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">{license.availableSeats > 0
              ? `${license.availableSeats} ${license.availableSeats === 1 ? "seat" : "seats"} available for allocation` : "All seats allocated"}</p>
          </section>
          <dl className="dash-panel grid grid-cols-2 gap-3 bg-[var(--dash-raised)] p-4 sm:grid-cols-3">
            <div><dt className="dash-label">Purchase Date</dt><dd className="dash-mono mt-1">{stamp(license.purchaseDate)}</dd></div>
            <div><dt className="dash-label">Expiry Date</dt><dd className="dash-mono mt-1">{license.expiryDate ? stamp(license.expiryDate) : "No expiry"}</dd></div>
            <div><dt className="dash-label">Cost</dt><dd className="dash-mono mt-1">{formatCost(license.cost)}</dd></div>
          </dl>
          <LicenseKey key={`${license.id}-${keyVersion}`} license={license} canManage={canManage} />
          <section className="dash-panel overflow-hidden">
            <TablePanelHeader title="Assigned Users" heading="h3">
              <span className="dash-mono">{detail.data?.assignments.length ?? "—"}</span>
              {canManage && (showRevoked || detail.data?.hasRevokedSeats) && <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" className="size-4 accent-primary" checked={showRevoked}
                  onChange={(event) => { setShowRevoked(event.target.checked); setSeatPage(1); }} />Include revoked seats
              </label>}
            </TablePanelHeader>
            {detail.isError ? <div className="p-4"><ErrorState message={errorMessage(detail.error)} retry={() => void detail.refetch()} /></div>
              : detail.isPending ? <Skeleton className="m-4 h-20" aria-label="Loading assigned users" /> :
                <WorkflowTable title="Assigned Users" unit="seats" rows={detail.data?.assignments ?? []} embedded compact
                  page={seatPage} setPage={setSeatPage} loading={false} retry={() => void detail.refetch()}
                  headers={["Assigned To", "Assigned By", "Assigned Date", "Status", ...(canManage ? ["Actions"] : [])]}
                  empty="No seat assignments recorded for this view"
                  render={(seat) => <>
                    <TableCell className="text-xs wrap-anywhere whitespace-normal"><UserProfileLink person={seat.assignedTo} /><p className="text-muted-foreground">{seat.assignedTo.email}</p></TableCell>
                    <TableCell className="text-xs wrap-anywhere whitespace-normal"><UserProfileLink person={seat.assignedBy} /></TableCell>
                    <TableCell className="dash-mono">{stamp(seat.assignedAt)}</TableCell>
                    <TableCell><DashStatus label={seat.revokedAt ? "Revoked" : "Active"} tone={seat.revokedAt ? "neutral" : "positive"} /></TableCell>
                    {canManage && <TableCell className="text-right">{seat.revokedAt ? <time className="dash-mono" dateTime={seat.revokedAt}>{stamp(seat.revokedAt)}</time>
                      : <ConfirmRecordAction label="Revoke Seat" description={`Remove ${nameOf(seat.assignedTo)}’s access to ${license.name}?`}
                        endpoint={`/licenses/assignments/${seat.id}/revoke`} onSaved={closeDrawer}
                        successMessage={`${license.name} seat revoked for ${nameOf(seat.assignedTo)}`} />}</TableCell>}
                  </>} />}
          </section>
        </SheetBody>
      </>}
    </SheetContent>
  </Sheet>;
}

export default function Licenses({ user }: { user: User }) {
  const list = useRecords<License>("/licenses");
  const details = useRowDetails();
  const [status, setStatus] = useState<LicenseState | "">("");
  const [vendor, setVendor] = useState("");
  const [page, setPage] = useState(1);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const today = Date.parse(todayDate());
  const counts = { active: 0, expiring: 0, expired: 0 };
  let totalSeats = 0;
  let usedSeats = 0;
  let availableSeats = 0;
  let recordedCost: number | null = null;
  for (const row of rows) {
    counts[statusOf(row.expiryDate, today)]++;
    totalSeats += row.totalSeats;
    usedSeats += row.seatsUsed;
    availableSeats += row.availableSeats;
    if (row.cost !== null) recordedCost = (recordedCost ?? 0) + Number(row.cost);
  }
  const summary = [
    { label: "Seat Utilization", value: totalSeats ? percentFormat.format(usedSeats / totalSeats) : "—" },
    { label: "Available Seats", value: countFormat.format(availableSeats) },
    { label: "Recorded License Cost", value: recordedCost === null ? "—" : money.format(recordedCost) },
  ];
  const vendors = [...new Set(rows.map((row) => row.vendor))].sort((a, b) => a.localeCompare(b));
  const filtered = rows.filter((row) => (!status || statusOf(row.expiryDate, today) === status) && (!vendor || row.vendor === vendor) &&
    matches(search, row.name, row.vendor));
  const hasFilters = Boolean(search || status || vendor);
  function change<T extends string>(setter: (value: T) => void) {
    return (value: T) => { setter(value); setPage(1); };
  }

  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="Software License Management" description="Track software entitlements, seat allocations, renewal windows, and protected license keys.">
      {isOperator(user) && <RecordAction label="Add Software License" endpoint="/licenses" fields={createFields}
        submitLabel="Save License" cancelButton twoColumns trigger={<Button><Plus data-icon="inline-start" />Add License</Button>} />}
    </WorkflowHeader>
    <dl aria-label="Software License Overview" className="dash-panel grid grid-cols-3 divide-x">
      {summary.map(({ label, value }) => <div key={label} className="grid min-w-0 content-start gap-2 px-3 py-3.5 sm:px-4">
        <dt className="dash-label">{label}</dt>
        <dd className="font-heading text-xl leading-tight font-semibold wrap-anywhere tabular-nums">
          {list.isSuccess ? value : "—"}
        </dd>
      </div>)}
    </dl>
    <WorkflowFilterBar label="License filters" chips={
      <WorkflowChips<LicenseState | ""> label="License status" value={status} change={change<LicenseState | "">(setStatus)} items={[
        { value: "", label: "All", count: list.isSuccess ? rows.length : undefined },
        ...licenseStates.map((value) => ({ value, label: statuses[value].label, count: list.isSuccess ? counts[value] : undefined })),
      ]} />
    }>
      <WorkflowSearch label="Search software or vendor" placeholder="Search licenses…" {...searchInput} />
      <WorkflowFilter label="Filter by vendor" value={vendor} onChange={change(setVendor)}
        options={[{ value: "", label: "Vendor: All" }, ...vendors.map((value) => ({ value, label: value }))]} />
      <div className="ms-auto flex shrink-0 items-center gap-2">
        {list.isSuccess && hasFilters && <span className="dash-mono" aria-live="polite">{filtered.length} of {rows.length} licenses</span>}
        <Button variant="ghost" disabled={!hasFilters} onClick={() => {
          resetSearch(); setStatus(""); setVendor(""); setPage(1);
        }}>Reset Filters</Button>
      </div>
    </WorkflowFilterBar>
    <WorkflowTable title="License Inventory" unit="licenses" rows={filtered} compact
      page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={["Software Name", "Vendor", "Status", "Total Seats", "Seats Used", "Available Seats", "Purchase Date", "Expiry Date", "Cost"]}
      empty={hasFilters ? "No licenses match the active filters" : "No software licenses yet"}
      render={(row) => <>
        <TableCell className="text-xs font-medium"><RowDetailButton aria-label={`Details for ${row.name}`}
          onClick={(event) => details.open(event, row.id)}>{row.name}</RowDetailButton></TableCell>
        <TableCell className="text-xs text-muted-foreground">{row.vendor}</TableCell>
        <TableCell><LicenseStatus expiry={row.expiryDate} today={today} /></TableCell>
        <TableCell className="dash-mono">{row.totalSeats}</TableCell>
        <TableCell className="dash-mono">{row.seatsUsed}</TableCell>
        <TableCell className="dash-mono">{row.availableSeats}</TableCell>
        <TableCell className="dash-mono">{stamp(row.purchaseDate)}</TableCell>
        <TableCell className="dash-mono">{row.expiryDate ? stamp(row.expiryDate) : "No expiry"}</TableCell>
        <TableCell className="dash-mono">{formatCost(row.cost)}</TableCell>
      </>} />
    <LicenseDrawer row={rows.find((row) => row.id === details.id)} user={user} today={today}
      close={details.close} restoreFocus={details.restoreFocus} />
  </div>;
}
