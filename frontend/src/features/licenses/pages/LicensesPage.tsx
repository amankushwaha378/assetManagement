import { useState } from "react";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { isOperator, type User } from "@/features/auth";
import { todayDate } from "@/lib/calendar-date";
import { useRowDetails } from "@/hooks/use-row-details";
import { ResetFiltersButton, matches, WorkflowChips, WorkflowFilterBar, WorkflowFilter, WorkflowHeader, WorkflowSearch } from "@/shared/workflow-ui";
import { LicenseDrawer } from "../components/LicenseDrawer";
import { CreateLicense } from "../components/LicenseForm";
import { LicensesTable } from "../components/LicensesTable";
import { useLicenses } from "@/hooks/useLicenses";
import { countFormat, money, percentFormat } from "../lib/license-format";
import { licenseStates, statuses, statusOf, type LicenseState } from "../lib/license-status";

export default function LicensesPage({ user }: { user: User }) {
  const list = useLicenses();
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
            <CreateLicense />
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
      <LicensesTable
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        hasFilters={hasFilters}
        today={today}
        todayKey={todayKey}
        canManage={canManage}
        openDetails={details.open}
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
