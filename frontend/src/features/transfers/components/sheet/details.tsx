import { formatStatus, stamp } from "@/lib/record-format";
import { DetailSection, Timeline } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf } from "@/shared/workflow-ui";
import type { Transfer } from "../../lib/transfers.types";

export function TransferDetails({ transfer }: { transfer: Transfer }) {
  return (
    <>
      <DetailSection
        title="Asset Information"
        fieldsClassName="@sm/transfer-details:grid-cols-2"
        fields={[
          {
            label: "Tag",
            value: (
              <DetailLink
                className="text-primary hover:underline"
                to={`/inventory/${transfer.assetId}`}
              >
                {transfer.asset.assetTag}
              </DetailLink>
            ),
          },
          { label: "Model", value: modelOf(transfer.asset) },
          { label: "Serial Number", value: transfer.asset.serialNumber },
          {
            label: "Lifecycle Status",
            value: formatStatus(transfer.asset.status),
          },
        ]}
      />
      <DetailSection
        title="Route &amp; Receipt"
        fieldsClassName="@sm/transfer-details:grid-cols-2"
        fields={[
          {
            label: "Source Department",
            value: transfer.fromDepartment.name,
          },
          {
            label: "Destination Department",
            value: transfer.toDepartment.name,
          },
          {
            label: "Transfer Reason",
            value: transfer.transferReason,
            fullWidth: true,
          },
          {
            label: "Initiated By",
            value: <UserProfileLink person={transfer.initiatedBy} />,
          },
          { label: "Created At", value: stamp(transfer.createdAt) },
          {
            label: "Receiving Confirmation",
            value: transfer.receivedAt ? (
              <>
                <UserProfileLink person={transfer.receivedBy} /> ·{" "}
                {stamp(transfer.receivedAt)}
              </>
            ) : transfer.status === "CANCELLED" ? (
              "Cancelled before receipt"
            ) : (
              "Awaiting destination receipt"
            ),
          },
        ]}
      />
      <section className="dash-panel grid gap-3 p-4">
        <h3 className="dash-title">Transfer Timeline</h3>
        <Timeline
          items={[
            {
              id: "initiated",
              title: "Transfer initiated",
              date: transfer.createdAt,
              detail: <UserProfileLink person={transfer.initiatedBy} />,
            },
            ...(transfer.receivedAt
              ? [
                  {
                    id: "received",
                    title: "Destination confirmed receipt",
                    date: transfer.receivedAt,
                    detail: (
                      <UserProfileLink person={transfer.receivedBy} />
                    ),
                  },
                ]
              : []),
          ]}
        />
        {transfer.status === "CANCELLED" && (
          <p className="text-xs text-muted-foreground">
            Cancelled before receipt. The asset stayed at the source.
          </p>
        )}
      </section>
    </>
  );
}
