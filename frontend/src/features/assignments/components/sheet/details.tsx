import { stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { AssignmentDetail } from "../../lib/assignments.types";

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
});
const assignmentDetailColumns = "@sm/assignment-details:grid-cols-2";

function AssignmentTime({ value }: { value: string }) {
  return (
    <time className="tabular-nums" dateTime={value}>
      {dateTime.format(new Date(value))}
    </time>
  );
}

export function AssignmentDetails({ record }: { record: AssignmentDetail }) {
  const signedAt = record.receiptConfirmed ? record.signature?.signedAt : null;

  return (
    <>
      <DetailSection
        title="Asset and Employee"
        fieldsClassName={assignmentDetailColumns}
        fields={[
          {
            label: "Asset",
            value: (
              <>
                <DetailLink
                  className="text-primary underline-offset-4 hover:underline focus-visible:underline"
                  to={`/inventory/${record.assetId}`}
                >
                  {record.asset.model.manufacturer} {record.asset.model.modelName}
                </DetailLink>
                <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                  {record.asset.assetTag}
                </span>
              </>
            ),
          },
          {
            label: "Assigned Employee",
            value: (
              <>
                <UserProfileLink person={record.assignedTo} />
                {record.assignedTo.department && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {record.assignedTo.department.name}
                  </span>
                )}
              </>
            ),
          },
        ]}
      />
      <DetailSection
        title="Custody Details"
        fieldsClassName={assignmentDetailColumns}
        fields={[
          {
            label: "Assigned By",
            value: <UserProfileLink person={record.assignedBy} />,
          },
          {
            label: "Linked Request",
            value: record.requestId
              ? `REQ-${record.requestId}`
              : "Direct assignment",
          },
          {
            label: "Assignment Date",
            value: <AssignmentTime value={record.assignedAt} />,
          },
          {
            label: "Expected Return Date",
            value: record.expectedReturnDate ? (
              <time dateTime={record.expectedReturnDate}>
                {stamp(record.expectedReturnDate)}
              </time>
            ) : (
              "Indefinite"
            ),
          },
          ...(record.returnedAt
            ? [
                {
                  label: record.lossReportId
                    ? "Closed Due to Loss"
                    : "Return Date",
                  value: <AssignmentTime value={record.returnedAt} />,
                },
              ]
            : []),
          {
            label: "Assignment Reason",
            fullWidth: true,
            value: (
              <span className="whitespace-pre-wrap">
                {record.assignmentReason ||
                  (record.requestId
                    ? "Fulfilling an approved asset request."
                    : "-")}
              </span>
            ),
          },
        ]}
      />
      <DetailSection
        title="Receipt Confirmation"
        fieldsClassName={assignmentDetailColumns}
        fields={[
          {
            label: "Status",
            fullWidth: !signedAt,
            value: (
              <>
                <DashStatus
                  label={
                    record.receiptConfirmed
                      ? "Confirmed"
                      : record.returnedAt
                        ? "Unconfirmed"
                        : "Pending Receipt"
                  }
                  tone={
                    record.receiptConfirmed
                      ? "positive"
                      : record.returnedAt
                        ? "neutral"
                        : "warning"
                  }
                />
                {!signedAt && (
                  <p className="mt-2 font-normal text-muted-foreground">
                    {record.receiptConfirmed ? (
                      record.receiptConfirmedAt ? (
                        <>
                          Confirmed on{" "}
                          <AssignmentTime
                            value={record.receiptConfirmedAt}
                          />
                          .
                        </>
                      ) : (
                        "Receipt confirmed."
                      )
                    ) : record.returnedAt ? (
                      "Closed without receipt confirmation."
                    ) : (
                      "Awaiting employee confirmation."
                    )}
                  </p>
                )}
              </>
            ),
          },
          ...(signedAt && record.signature
            ? [
                {
                  label: "Signed By",
                  value: (
                    <UserProfileLink
                      person={record.assignedTo}
                      label={record.signature.signedName ?? undefined}
                    />
                  ),
                },
                {
                  label: "Signed At",
                  value: <AssignmentTime value={signedAt} />,
                },
                {
                  label: "Policy Version",
                  value: `v${record.signature.policyVersion}`,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}
