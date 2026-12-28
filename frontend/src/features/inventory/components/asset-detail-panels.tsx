import { Boxes, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { assetConditions, type AssetDetail } from "@/lib/asset-records";
import { choices, RecordAction } from "@/shared/record-action";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useUpdateAsset } from "../hooks/useInventory";
import { stamp } from "@/lib/record-format";

export const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const fieldGrid =
  "grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-y-0 sm:[&>div:nth-child(odd)]:border-r sm:[&>div:not(:nth-last-child(-n+2))]:border-b";

const statusTones = {
  AVAILABLE: "positive",
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  RETIRED: "neutral",
  LOST: "danger",
  NEW: "positive",
  GOOD: "positive",
  FAIR: "warning",
  DAMAGED: "danger",
  NON_FUNCTIONAL: "danger",
} as const;
export const currentTone = (status: string) =>
  statusTones[status as keyof typeof statusTones] ?? "neutral";

function Field({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-5 py-3.5">
      <dt className="dash-label">{label}</dt>
      <dd
        className={`wrap-anywhere text-[13px] leading-5${mono ? " font-mono tabular-nums" : ""}`}
      >
        {children ?? "—"}
      </dd>
    </div>
  );
}

export function DetailPanel({
  title,
  source,
  adornment,
  children,
}: {
  title: string;
  source?: string;
  adornment?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="dash-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      aria-label={title}
    >
      <header className="dash-panel-header shrink-0 flex-wrap">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-heading text-lg leading-6 font-semibold">
            {title}
          </h2>
          {source && <span className="dash-mono">{source}</span>}
        </div>
        {adornment}
      </header>
      {children}
    </section>
  );
}

export function Custody({ asset }: { asset: AssetDetail }) {
  const active = asset.activeCustody;
  return (
    <DetailPanel
      title="Current Assignment"
      adornment={
        <DashStatus
          label={active ? "Active Custody" : "Unassigned"}
          tone={active ? "info" : "neutral"}
        />
      }
    >
      {active ? (
        <>
          <div className="flex flex-col gap-3 border-b bg-[var(--dash-raised)]/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="grid size-9 shrink-0 place-items-center rounded-full border bg-[var(--dash-raised)] text-[11px] font-semibold text-primary"
                aria-hidden="true"
              >
                {active.assignedTo.firstName[0]}
                {active.assignedTo.lastName[0]}
              </div>
              <div className="min-w-0">
                <div className="dash-label">Assigned Employee</div>
                <p className="text-[13px] font-semibold">
                  <UserProfileLink person={active.assignedTo} />
                </p>
                {asset.department && (
                  <p className="text-xs text-muted-foreground">
                    {asset.department.name}
                  </p>
                )}
              </div>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="dash-label">Receipt Confirmation</p>
              <p
                className="font-mono text-[13px] leading-5"
                style={{
                  color: active.receiptConfirmed
                    ? "var(--dash-available)"
                    : "var(--dash-warning)",
                }}
              >
                {active.receiptConfirmed
                  ? `CONFIRMED${active.receiptConfirmedAt ? ` · ${stamp(active.receiptConfirmedAt)}` : ""}`
                  : "AWAITING RECEIPT"}
              </p>
              <p className="text-xs text-muted-foreground">
                {active.receiptConfirmed
                  ? "Signed by custodian"
                  : "Pending custodian confirmation"}
              </p>
            </div>
          </div>
          <dl className={fieldGrid}>
            <Field label="Assigned By">
              <UserProfileLink person={active.assignedBy} />
            </Field>
            <Field label="Assignment Date" mono>
              {stamp(active.assignedAt)}
            </Field>
            <Field label="Expected Return Date" mono>
              {stamp(active.expectedReturnDate)}
            </Field>
            <Field label="Assignment Reason">
              {active.assignmentReason ?? "—"}
            </Field>
          </dl>
        </>
      ) : (
        <>
          <div className="flex items-start gap-3 border-b bg-[var(--dash-raised)] p-5">
            <Boxes
              className="mt-0.5 size-5 shrink-0 text-[var(--dash-available)]"
              aria-hidden="true"
            />
            <div>
              <h3 className="dash-title">Not currently assigned</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                This asset has no active custody. Previous assignments appear in
                Assignment History.
              </p>
            </div>
          </div>
          <dl className={fieldGrid}>
            <Field label="Pool Department">{asset.department?.name}</Field>
          </dl>
        </>
      )}
    </DetailPanel>
  );
}

export function AssetInformation({ asset }: { asset: AssetDetail }) {
  const updateAsset = useUpdateAsset(asset.id);
  return (
    <DetailPanel
      title="Asset Information"
      adornment={
        <div className="flex items-center gap-2">
          <span className="dash-mono">{asset.assetTag}</span>
          <RecordAction
            label="Edit Asset"
            method="PUT"
            save={(body) => updateAsset.mutateAsync({
              condition: body.condition as string,
              purchaseCost: body.purchaseCost as number | undefined,
              purchaseDate: body.purchaseDate as string | undefined,
              warrantyExpiry: body.warrantyExpiry as string | undefined,
            })}
            compact
            cancelButton
            trigger={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Edit asset details"
                title="Edit asset details"
              >
                <Pencil />
              </Button>
            }
            initial={{
              condition: asset.condition,
              purchaseDate: asset.purchaseDate ?? "",
              purchaseCost:
                asset.purchaseCost == null ? "" : String(asset.purchaseCost),
              warrantyExpiry: asset.warrantyExpiry ?? "",
            }}
            fields={[
              {
                name: "condition",
                label: "Condition",
                type: "select",
                options: choices(...assetConditions),
                required: true,
              },
              {
                name: "purchaseDate",
                label: "Purchase Date",
                type: "date",
                todayLimit: "max",
              },
              { name: "purchaseCost", label: "Purchase Cost", type: "number" },
              {
                name: "warrantyExpiry",
                label: "Warranty Expiry",
                type: "date",
              },
            ]}
          />
        </div>
      }
    >
      <dl className={fieldGrid}>
        <Field label="Manufacturer & Model">
          {asset.model.manufacturer} · {asset.model.modelName}
        </Field>
        <Field label="Category">{asset.model.category.name}</Field>
        <Field label="Serial Number" mono>
          {asset.serialNumber}
        </Field>
        <Field label="Department">{asset.department?.name}</Field>
        <Field label="Purchase Date" mono>
          {stamp(asset.purchaseDate)}
        </Field>
        <Field label="Purchase Cost" mono>
          {asset.purchaseCost == null
            ? "—"
            : currency.format(asset.purchaseCost)}
        </Field>
        <Field label="Warranty Expiry" mono>
          {asset.warrantyExpiry ? (
            <span
              style={{
                color:
                  asset.warrantyExpiry < new Date().toISOString().slice(0, 10)
                    ? "var(--dash-lost)"
                    : "var(--dash-available)",
              }}
            >
              {stamp(asset.warrantyExpiry)}
            </span>
          ) : (
            "—"
          )}
        </Field>
        <Field label="Asset Tag" mono>
          {asset.assetTag}
        </Field>
      </dl>
    </DetailPanel>
  );
}
