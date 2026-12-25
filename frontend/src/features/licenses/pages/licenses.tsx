import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { todayDate } from "@/lib/calendar-date";
import { errorMessage } from "@/lib/api";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { ErrorState } from "@/components/common/feedback";
import {
  ConfirmRecordAction,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import {
  RecordRowMenu,
  type RecordRowAction,
  type RowActionDialog,
} from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  matches,
  useRecords,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowTable,
} from "@/shared/workflow-ui";
import { AssignSeat, LicenseKey } from "../components/license-actions";
import {
  canAssignSeat,
  licenseDetailQuery,
  type License,
} from "../license-records";
import { nameOf, stamp } from "@/lib/record-format";

const expiryWindow = 60;
const dayInMs = 86_400_000;
const statuses = {
  active: { label: "Active", tone: "positive" },
  expiring: { label: "Expiring Soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
} as const;
type LicenseState = keyof typeof statuses;
const licenseStates = Object.keys(statuses) as LicenseState[];

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const formatCost = (cost: string | null) =>
  cost == null ? "—" : money.format(Number(cost));
const countFormat = new Intl.NumberFormat();
const percentFormat = new Intl.NumberFormat(undefined, { style: "percent" });

const editFields: ActionField[] = [
  {
    name: "name",
    label: "Software Name",
    required: true,
    minLength: 2,
    maxLength: 255,
  },
  {
    name: "vendor",
    label: "Vendor",
    required: true,
    minLength: 2,
    maxLength: 255,
  },
  {
    name: "licenseKey",
    label: "New License Key (Optional)",
    type: "password",
    minLength: 4,
  },
  { name: "totalSeats", label: "Total Seats", type: "number", required: true },
  {
    name: "purchaseDate",
    label: "Purchase Date",
    type: "date",
    todayLimit: "min",
  },
  { name: "expiryDate", label: "Expiry Date", type: "date", todayLimit: "min" },
  { name: "cost", label: "Cost (USD)", type: "number" },
];
const createFields = editFields.map((field) =>
  field.name === "licenseKey"
    ? { ...field, label: "License Key", required: true }
    : field,
);
const licenseColumns = {
  Vendor: "medium",
  "Total Seats": "medium",
  "Seats Used": "medium",
  "Purchase Date": "wide",
  "Expiry Date": "medium",
  Cost: "wide",
  "Added Date": "wide",
} as const;
const seatColumns = {
  "Assigned By": "medium",
  "Assigned Date": "medium",
} as const;

function statusOf(expiryDate: string | null, today: number) {
  if (!expiryDate) return "active";
  const days = (Date.parse(expiryDate) - today) / dayInMs;
  return days < 0 ? "expired" : days <= expiryWindow ? "expiring" : "active";
}

function LicenseStatus({
  expiry,
  today,
}: {
  expiry: string | null;
  today: number;
}) {
  const { label, tone } = statuses[statusOf(expiry, today)];
  return <DashStatus label={label} tone={tone} />;
}

function EditLicense({
  license,
  control,
  onCloseAutoFocus,
  onSaved,
}: {
  license: License;
  control: RowActionDialog["control"];
  onCloseAutoFocus: RowActionDialog["onCloseAutoFocus"];
  onSaved?: () => void;
}) {
  const initial = Object.fromEntries(
    editFields.flatMap(({ name }) => {
      const value = license[name as keyof License];
      return name !== "licenseKey" && value != null
        ? [[name, String(value)]]
        : [];
    }),
  );
  return (
    <RecordAction
      compact
      responsive
      label="Edit License"
      method="PATCH"
      endpoint={`/licenses/${license.id}`}
      onSaved={onSaved}
      successMessage={`${license.name} updated`}
      fields={editFields}
      initial={initial}
      submitLabel="Save License"
      cancelButton
      twoColumns
      trigger={null}
      control={control}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}

function LicenseDrawer({
  row,
  user,
  today,
  close,
  restoreFocus,
}: {
  row?: License;
  user: User;
  today: number;
  close: () => void;
  restoreFocus: () => void;
}) {
  const [showRevoked, setShowRevoked] = useState(false);
  const [seatPage, setSeatPage] = useState(1);
  const [keyVersion, setKeyVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const canManage = isOperator(user);
  const includeRevoked = canManage && showRevoked;
  const detail = useQuery(licenseDetailQuery(row?.id, includeRevoked));
  const license = detail.data ?? row;
  const expired = license && statusOf(license.expiryDate, today) === "expired";
  const seatCount =
    license && license.totalSeats > 0
      ? Math.round((100 * license.seatsUsed) / license.totalSeats)
      : 0;
  function closeDrawer() {
    setEditing(false);
    setShowRevoked(false);
    setSeatPage(1);
    close();
  }

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <SheetContent
        className="max-w-[42rem]"
        closeLabel="Close license details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {license && row && (
          <>
            <SheetHeader className="flex-row flex-wrap items-start justify-between">
              <div className="min-w-0">
                <SheetTitle>{license.name}</SheetTitle>
                <SheetDescription className="mt-1 flex flex-wrap items-center gap-2">
                  {license.vendor}
                  <LicenseStatus expiry={license.expiryDate} today={today} />
                </SheetDescription>
              </div>
              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  {!expired && detail.data && (
                    <AssignSeat license={detail.data} onSaved={closeDrawer} />
                  )}
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        ref={optionsButton}
                        type="button"
                        variant="outline"
                        size="icon"
                        className="pointer-coarse:size-11"
                        aria-label="More license actions"
                        title="More license actions"
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      onCloseAutoFocus={(event) => {
                        if (editing) event.preventDefault();
                      }}
                    >
                      <DropdownMenuItem
                        onSelect={() => {
                          setKeyVersion((version) => version + 1);
                          setEditing(true);
                        }}
                      >
                        <Pencil aria-hidden="true" />
                        Edit License
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <EditLicense
                    license={license}
                    onSaved={closeDrawer}
                    control={{ open: editing, onOpenChange: setEditing }}
                    onCloseAutoFocus={(event) => {
                      event.preventDefault();
                      optionsButton.current?.focus();
                    }}
                  />
                </div>
              )}
            </SheetHeader>
            <SheetBody
              data-fit-table="fill"
              className="@container/license-details"
            >
              <section className="dash-panel grid gap-3 bg-[var(--dash-raised)] p-4">
                <div>
                  <h3 className="dash-title">Seat Utilization</h3>
                  <p className="dash-mono mt-1">
                    {license.seatsUsed} / {license.totalSeats} seats used (
                    {seatCount}%)
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Seat utilization"
                  aria-valuenow={Math.min(100, seatCount)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 overflow-hidden rounded-sm bg-muted"
                >
                  <div
                    className={
                      seatCount >= 90
                        ? "h-full bg-[var(--dash-warning)]"
                        : "h-full bg-primary"
                    }
                    style={{ width: `${Math.min(100, seatCount)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {expired
                    ? "Renew this license to assign more seats."
                    : license.availableSeats > 0
                      ? `${license.availableSeats} ${license.availableSeats === 1 ? "seat" : "seats"} available for allocation`
                      : "All seats allocated"}
                </p>
              </section>
              <dl className="dash-panel grid grid-cols-2 gap-3 wrap-anywhere bg-[var(--dash-raised)] p-4 @sm/license-details:grid-cols-3">
                <div>
                  <dt className="dash-label">Purchase Date</dt>
                  <dd className="dash-mono mt-1">
                    {stamp(license.purchaseDate)}
                  </dd>
                </div>
                <div>
                  <dt className="dash-label">Expiry Date</dt>
                  <dd className="dash-mono mt-1">
                    {license.expiryDate
                      ? stamp(license.expiryDate)
                      : "No expiry"}
                  </dd>
                </div>
                <div>
                  <dt className="dash-label">Cost</dt>
                  <dd className="dash-mono mt-1">{formatCost(license.cost)}</dd>
                </div>
              </dl>
              <LicenseKey
                key={`${license.id}-${keyVersion}`}
                license={license}
                canManage={canManage}
              />
              <section className="dash-panel overflow-hidden">
                {canManage && (showRevoked || detail.data?.hasRevokedSeats) && (
                  <label className="flex w-fit items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={showRevoked}
                      onChange={(event) => {
                        setShowRevoked(event.target.checked);
                        setSeatPage(1);
                      }}
                    />
                    Include revoked seats
                  </label>
                )}
                {detail.isError ? (
                  <div className="p-4">
                    <ErrorState
                      message={errorMessage(detail.error)}
                      retry={() => void detail.refetch()}
                    />
                  </div>
                ) : detail.isPending ? (
                  <Skeleton
                    className="m-4 h-20"
                    aria-label="Loading assigned users"
                  />
                ) : (
                  <WorkflowTable
                    title="Assigned Users"
                    unit="seats"
                    rows={detail.data?.assignments ?? []}
                    embedded
                    compact
                    columnPriorities={seatColumns}
                    page={seatPage}
                    setPage={setSeatPage}
                    loading={false}
                    retry={() => void detail.refetch()}
                    headers={[
                      "Assigned To",
                      "Assigned By",
                      "Assigned Date",
                      "Status",
                      ...(canManage ? ["Actions"] : []),
                    ]}
                    empty="No seat assignments recorded for this view"
                    render={(seat) => (
                      <>
                        <TableCell className="text-xs wrap-anywhere whitespace-normal">
                          <UserProfileLink person={seat.assignedTo} />
                          <p className="text-muted-foreground">
                            {seat.assignedTo.email}
                          </p>
                          <p className="mt-1 text-muted-foreground @min-[36rem]/responsive-table:hidden">
                            Assigned by{" "}
                            <UserProfileLink person={seat.assignedBy} /> ·{" "}
                            {stamp(seat.assignedAt)}
                          </p>
                        </TableCell>
                        <TableCell
                          data-column-priority={seatColumns["Assigned By"]}
                          className="text-xs"
                        >
                          <UserProfileLink person={seat.assignedBy} />
                        </TableCell>
                        <TableCell
                          data-column-priority={seatColumns["Assigned Date"]}
                          className="dash-mono"
                        >
                          {stamp(seat.assignedAt)}
                        </TableCell>
                        <TableCell>
                          <DashStatus
                            label={seat.revokedAt ? "Revoked" : "Active"}
                            tone={seat.revokedAt ? "neutral" : "positive"}
                          />
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            {seat.revokedAt ? (
                              <time
                                className="dash-mono"
                                dateTime={seat.revokedAt}
                              >
                                {stamp(seat.revokedAt)}
                              </time>
                            ) : (
                              <ConfirmRecordAction
                                variant="destructive"
                                label="Revoke Seat"
                                description={`Remove ${nameOf(seat.assignedTo)}’s access to ${license.name}?`}
                                endpoint={`/licenses/assignments/${seat.id}/revoke`}
                                onSaved={closeDrawer}
                                successMessage={`${license.name} seat revoked for ${nameOf(seat.assignedTo)}`}
                              />
                            )}
                          </TableCell>
                        )}
                      </>
                    )}
                  />
                )}
              </section>
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function Licenses({ user }: { user: User }) {
  const list = useRecords<License>("/licenses");
  const details = useRowDetails();
  const [status, setStatus] = useState<LicenseState | "">("");
  const [vendor, setVendor] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const canManage = isOperator(user);
  const todayKey = todayDate();
  const today = Date.parse(todayKey);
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
    if (row.cost !== null)
      recordedCost = (recordedCost ?? 0) + Number(row.cost);
  }
  const summary = [
    {
      label: "Seat Utilization",
      value: totalSeats ? percentFormat.format(usedSeats / totalSeats) : "—",
    },
    { label: "Available Seats", value: countFormat.format(availableSeats) },
    {
      label: "Recorded License Cost",
      value: recordedCost === null ? "—" : money.format(recordedCost),
    },
  ];
  const vendors = [...new Set(rows.map((row) => row.vendor))].sort((a, b) =>
    a.localeCompare(b),
  );
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!status || statusOf(row.expiryDate, today) === status) &&
        (!vendor || row.vendor === vendor) &&
        matches(search, row.name, row.vendor),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.name, due: (row) => row.expiryDate },
  );
  const hasFilters = Boolean(
    search.trim() || status || vendor || sort.value !== "newest",
  );
  function change<T extends string>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Software License Management"
        description="Track software entitlements, seat allocations, renewal windows, and protected license keys."
      />
      <WorkflowFilterBar
        responsive
        label="License filters"
        chips={
          <WorkflowChips<LicenseState | "">
            segmented
            label="License status"
            value={status}
            change={change<LicenseState | "">(setStatus)}
            items={[
              {
                value: "",
                label: "All",
                count: list.isSuccess ? rows.length : undefined,
              },
              ...licenseStates.map((value) => ({
                value,
                label: statuses[value].label,
                count: list.isSuccess ? counts[value] : undefined,
              })),
            ]}
          />
        }
        actions={
          canManage && (
            <RecordAction
              responsive
              label="Add Software License"
              endpoint="/licenses"
              fields={createFields}
              submitLabel="Save License"
              cancelButton
              twoColumns
              trigger={
                <Button>
                  <Plus data-icon="inline-start" />
                  Add License
                </Button>
              }
            />
          )
        }
        search={
          <WorkflowSearch
            label="Search software or vendor"
            placeholder="Search licenses…"
            {...searchInput}
          />
        }
      >
        <WorkflowFilter
          label="Filter by vendor"
          fieldLabel="Vendor"
          value={vendor}
          onChange={change(setVendor)}
          options={[
            { value: "", label: "All" },
            ...vendors.map((value) => ({ value, label: value })),
          ]}
        />
        <ResetFiltersButton
          disabled={!hasFilters}
          onReset={() => {
            resetSearch();
            setStatus("");
            setVendor("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="License Inventory"
        unit="licenses"
        rows={filtered}
        compact
        columnPriorities={licenseColumns}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{
          "Software Name": sort.name,
          "Added Date": sort.date,
          "Expiry Date": sort.due,
        }}
        headers={[
          "Software Name",
          "Vendor",
          "Status",
          "Total Seats",
          "Seats Used",
          "Available Seats",
          "Purchase Date",
          "Expiry Date",
          "Cost",
          "Added Date",
          "Actions",
        ]}
        empty={
          hasFilters
            ? "No licenses match the active filters"
            : "No software licenses yet"
        }
        render={(row) => (
          <>
            <TableCell className="text-xs font-medium">
              <RowDetailButton
                id={`license-detail-${row.id}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${row.name}`}
                onClick={(event) => details.open(event, row.id)}
              >
                {row.name}
              </RowDetailButton>
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns.Vendor}
              className="text-xs text-muted-foreground"
            >
              {row.vendor}
            </TableCell>
            <TableCell>
              <LicenseStatus expiry={row.expiryDate} today={today} />
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns["Total Seats"]}
              className="dash-mono"
            >
              {row.totalSeats}
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns["Seats Used"]}
              className="dash-mono"
            >
              {row.seatsUsed}
            </TableCell>
            <TableCell className="dash-mono">{row.availableSeats}</TableCell>
            <TableCell
              data-column-priority={licenseColumns["Purchase Date"]}
              className="dash-mono"
            >
              {stamp(row.purchaseDate)}
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns["Expiry Date"]}
              className="dash-mono"
            >
              {row.expiryDate ? stamp(row.expiryDate) : "No expiry"}
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns.Cost}
              className="dash-mono"
            >
              {formatCost(row.cost)}
            </TableCell>
            <TableCell
              data-column-priority={licenseColumns["Added Date"]}
              className="dash-mono"
            >
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={row.name}
                detailButtonId={`license-detail-${row.id}`}
                actions={
                  canManage
                    ? [
                        ...(canAssignSeat(row, todayKey)
                          ? [
                              {
                                label: "Assign Seat",
                                icon: Users,
                                render: (dialog) => (
                                  <AssignSeat license={row} dialog={dialog} />
                                ),
                              } satisfies RecordRowAction,
                            ]
                          : [{
                              label: "Assign Seat",
                              icon: Users,
                              unavailableReason: row.expiryDate && row.expiryDate < todayKey
                                ? "Renew the license before assigning a seat."
                                : "All seats on this license are in use.",
                            }]),
                        {
                          label: "Edit License",
                          icon: Pencil,
                          render: ({ control, onCloseAutoFocus }) => (
                            <EditLicense
                              license={row}
                              control={control}
                              onCloseAutoFocus={onCloseAutoFocus}
                            />
                          ),
                        },
                      ]
                    : []
                }
              />
            </TableCell>
          </>
        )}
      />
      <dl
        aria-label="Software License Overview"
        className="dash-panel grid grid-cols-2 sm:grid-cols-3"
      >
        {summary.map(({ label, value }) => (
          <div
            key={label}
            className="grid min-w-0 content-start gap-1 border-e px-2 py-2 last:border-e-0 max-sm:last:col-span-2 max-sm:last:border-t max-sm:nth-2:border-e-0 lg:gap-2 lg:px-4 lg:py-3.5"
          >
            <dt className="dash-label">{label}</dt>
            <dd className="font-heading text-xl leading-tight font-semibold wrap-anywhere tabular-nums">
              {list.isSuccess ? value : "-"}
            </dd>
          </div>
        ))}
      </dl>
      <LicenseDrawer
        row={rows.find((row) => row.id === details.id)}
        user={user}
        today={today}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
