import { useCallback, useRef, useState, type MouseEvent } from "react";
import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { todayDate } from "@/lib/calendar-date";
import { LicenseSheet } from "./components/sheet/page";
import { LicensesTable } from "./components/table";
import { LicensesToolbar } from "./components/toolbar";
import { useLicenses } from "@/hooks/useLicenses";
import { countFormat, money, percentFormat } from "./lib/license-format";
import { licenseStates, statuses, statusOf, type LicenseState } from "./lib/license-status";

export default function LicensesPage({ user }: { user: User }) {
  const list = useLicenses();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    opener.current = event.currentTarget;
    setSelectedId(id);
  }, []);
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
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!status || statusOf(row.expiryDate, today) === status) &&
        (!vendor || row.vendor === vendor) &&
        [row.name, row.vendor].some((value) => value.toLowerCase().includes(query)),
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
      <h1 className="sr-only">Software License Management</h1>
      <p className="sr-only">Track software entitlements, seat allocations, renewal windows, and protected license keys.</p>
      <LicensesToolbar
        status={status}
        statusItems={[
          { value: "", label: "All", count: list.isSuccess ? rows.length : undefined },
          ...licenseStates.map((value) => ({
            value,
            label: statuses[value].label,
            count: list.isSuccess ? counts[value] : undefined,
          })),
        ]}
        onStatusChange={change<LicenseState | "">(setStatus)}
        vendor={vendor}
        vendors={vendors}
        onVendorChange={change(setVendor)}
        searchInput={searchInput}
        canManage={canManage}
        hasFilters={hasFilters}
        onReset={() => {
          resetSearch();
          setStatus("");
          setVendor("");
          sort.onChange("newest");
        }}
      />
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
        openDetails={openDetails}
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
      <LicenseSheet
        row={rows.find((row) => row.id === selectedId)}
        user={user}
        today={today}
        close={() => setSelectedId(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else document.getElementById("stitch-main")?.focus();
        }}
      />
    </div>
  );
}
