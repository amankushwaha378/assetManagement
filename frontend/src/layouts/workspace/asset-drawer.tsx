import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { shortDate } from "@/features/dashboard/api/dashboard";
import { api, errorMessage } from "@/lib/api";
import type { AssetDetail } from "@/services/assets";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";

export type AssetDetailPerson = { id: number | null; name: string; label: string };
export type AssetDrawerSelection = {
  id: number;
  tag: string;
  person?: AssetDetailPerson;
};
export const InspectAssetContext = createContext<
  (id: number, tag: string, person?: AssetDetailPerson) => void
>(() => {});
export const useInspectAsset = () => useContext(InspectAssetContext);

export function AssetDrawer({
  selection,
  close,
  restoreFocus,
}: {
  selection: AssetDrawerSelection | null;
  close: () => void;
  restoreFocus: () => void;
}) {
  const detail = useQuery({
    queryKey: ["assets", "detail", String(selection?.id ?? "")],
    queryFn: ({ signal }) =>
      api<AssetDetail>(`/assets/${selection?.id}`, { signal }),
    enabled: selection !== null,
  });
  const asset = detail.data?.data;
  const tag = asset?.assetTag ?? selection?.tag;
  return (
    <Sheet
      open={selection !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="max-w-[24rem]"
        closeLabel="Close asset record"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          {tag && (
            <span className="font-mono text-xs font-medium wrap-anywhere text-primary">
              {tag}
            </span>
          )}
          <SheetTitle>Asset Record</SheetTitle>
          <SheetDescription>
            {asset
              ? `${asset.model.manufacturer} ${asset.model.modelName}`
              : "Inventory record"}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {selection?.person && (
            <p className="dash-panel p-3 text-sm">
              <span className="text-muted-foreground">
                {selection.person.label}{" "}
              </span>
              <UserProfileLink
                userId={selection.person.id}
                label={selection.person.name}
                onNavigate={close}
              />
            </p>
          )}
          {detail.isPending ? (
            <Skeleton className="h-32" aria-label="Loading asset record" />
          ) : detail.isError ? (
            <ErrorState
              message={errorMessage(detail.error)}
              retry={() => void detail.refetch()}
            />
          ) : (
            asset && (
              <>
                <section className="grid gap-3 rounded-xl border bg-card p-4">
                  <h3 className="font-heading text-base font-semibold">
                    Inventory details
                  </h3>
                  <p className="wrap-anywhere text-sm text-muted-foreground">
                    {asset.model.category.name}
                    {asset.activeCustody && (
                      <>
                        {" "}
                        · Assigned to{" "}
                        <UserProfileLink
                          person={asset.activeCustody.assignedTo}
                          onNavigate={close}
                        />
                      </>
                    )}
                  </p>
                  <dl className="grid gap-x-4 gap-y-3 border-t pt-3 sm:grid-cols-2">
                    {[
                      [
                        "Status",
                        <DashStatus
                          label={asset.status}
                          tone={
                            asset.status === "AVAILABLE"
                              ? "positive"
                              : asset.status === "LOST"
                                ? "danger"
                                : asset.status === "UNDER_REPAIR"
                                  ? "warning"
                                  : "info"
                          }
                        />,
                      ],
                      [
                        "Condition",
                        <DashStatus
                          label={asset.condition}
                          tone={
                            asset.condition === "DAMAGED" ||
                            asset.condition === "NON_FUNCTIONAL"
                              ? "danger"
                              : "positive"
                          }
                        />,
                      ],
                      [
                        "Warranty Expiry",
                        asset.warrantyExpiry
                          ? shortDate(asset.warrantyExpiry)
                          : "—",
                      ],
                      ["Department", asset.department?.name ?? "—"],
                    ].map(([label, content], index) => (
                      <div key={index} className="grid min-w-0 gap-1">
                        <dt className="text-xs text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="wrap-anywhere text-sm font-medium">
                          {content}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </>
            )
          )}
        </SheetBody>
        {asset && (
          <SheetFooter>
            <Button asChild>
              <DetailLink to={`/inventory/${asset.id}`} onClick={close}>
                Inspect Record
              </DetailLink>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
