import { FileText, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatStatus, nameOf, stamp, shortDate } from "@/lib/record-format";
import { WorkflowStatus } from "@/shared/workflow-ui";
import type { CustodyIncident } from "../../lib/my-assets.types";
import { AssetDetailField } from "../asset-display";

function TicketDate({ date }: { date: string }) {
  return <time dateTime={date}>{shortDate(stamp(date))}</time>;
}

function TicketNote({
  title,
  author,
  children,
}: {
  title: string;
  author?: string;
  children: string;
}) {
  return (
    <div className="grid gap-1.5 border-s-2 border-primary/35 bg-muted/45 px-3.5 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <p className="text-xs font-semibold">{title}</p>
        {author && (
          <span className="text-xs text-muted-foreground">{author}</span>
        )}
      </div>
      <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">
        {children}
      </p>
    </div>
  );
}

function RepairTaskProgress({
  task,
  reviewNote,
  reportId,
}: {
  task: CustodyIncident["maintenanceTasks"][number];
  reviewNote: string | null;
  reportId: number;
}) {
  const milestones = [
    { label: "Work scheduled", date: task.createdAt },
    { label: "Repair started", date: task.startedAt },
    { label: "Repair completed", date: task.completedAt },
  ];
  const reviewPrefix = `Auto-generated from Damage Report #${reportId}: `;
  const work = (
    task.description.startsWith(reviewPrefix)
      ? task.description.slice(reviewPrefix.length)
      : task.description
  ).trim();

  return (
    <li className="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <div className="grid gap-0.5">
          <h5 className="text-sm font-semibold">
            {formatStatus(task.maintenanceType)} maintenance
          </h5>
          <p className="text-xs text-muted-foreground">
            <span className="font-mono">MNT-{task.id}</span>
            {task.technician && <> · {nameOf(task.technician)}</>}
          </p>
        </div>
        <WorkflowStatus status={task.status} />
      </div>
      {work && work !== reviewNote?.trim() && (
        <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {work}
        </p>
      )}
      <ol
        aria-label="Repair activity"
        className="grid rounded-lg bg-muted/45 px-3.5 py-1"
      >
        {milestones.map(
          ({ label, date }) =>
            date && (
              <li
                key={label}
                className="relative flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 ps-4 text-xs before:absolute before:start-0 before:top-[13px] before:size-1.5 before:rounded-full before:bg-primary after:absolute after:start-[2.5px] after:top-[19px] after:bottom-[-13px] after:w-px after:bg-border last:after:hidden"
              >
                <span className="font-medium">{label}</span>
                <span className="tabular-nums text-muted-foreground">
                  <TicketDate date={date} />
                </span>
              </li>
            ),
        )}
      </ol>
      {task.completionNotes?.trim() && (
        <TicketNote title="Repair remarks">{task.completionNotes}</TicketNote>
      )}
    </li>
  );
}

export function IncidentTicket({
  ticket,
  assetTag,
}: {
  ticket: CustodyIncident;
  assetTag: string;
}) {
  const type = ticket.reportType === "DAMAGE" ? "Damage report" : "Loss report";
  const ticketNumber = `DHR-${ticket.id}`;

  return (
    <section
      aria-label="Damage or loss ticket"
      className="grid gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <h3 className="font-heading text-base font-semibold">{type}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="dash-mono">{ticketNumber}</span>
            <WorkflowStatus status={ticket.status} />
          </div>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              View ticket
            </Button>
          </DialogTrigger>
          <DialogContent className="responsive-workflow-dialog max-w-[34rem] [&>[data-slot=dialog-scroll]]:gap-3">
            <DialogHeader className="-mt-[var(--overlay-gutter)] bg-muted/50 pt-3 pb-3">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary">
                  <FileText className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="grid min-w-0 gap-1">
                  <DialogTitle className="text-[1.2rem] sm:text-[1.375rem]">
                    {type} {ticketNumber}
                  </DialogTitle>
                  <DialogDescription>
                    Asset{" "}
                    <span className="font-mono text-xs font-medium text-foreground">
                      {assetTag}
                    </span>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <dl className="grid grid-cols-2 items-start gap-x-3 gap-y-3 rounded-lg border px-3.5 py-3 sm:grid-cols-3 sm:gap-x-5 sm:px-4">
              <AssetDetailField
                label="Report status"
                className="col-span-2 sm:col-span-1"
              >
                <WorkflowStatus status={ticket.status} />
              </AssetDetailField>
              <AssetDetailField label="Incident date">
                <TicketDate date={ticket.incidentDate} />
              </AssetDetailField>
              <AssetDetailField label="Last updated">
                <TicketDate date={ticket.updatedAt} />
              </AssetDetailField>
            </dl>
            <section aria-label="Incident details" className="grid gap-1.5">
              <h4 className="font-heading text-base font-semibold">
                Incident details
              </h4>
              <p className="text-xs text-muted-foreground">
                Reported by {nameOf(ticket.reportedBy)}
              </p>
              <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">
                {ticket.description}
              </p>
            </section>
            {ticket.reviewNote?.trim() && (
              <TicketNote
                title="Review remarks"
                author={
                  ticket.reviewedBy ? nameOf(ticket.reviewedBy) : undefined
                }
              >
                {ticket.reviewNote}
              </TicketNote>
            )}
            {(ticket.reportType === "DAMAGE" ||
              ticket.maintenanceTasks.length > 0) && (
              <section aria-label="Repair progress" className="grid gap-3.5">
                <h4 className="font-heading text-base font-semibold">
                  Repair progress
                </h4>
                {ticket.maintenanceTasks.length ? (
                  <ul className="divide-y divide-border">
                    {ticket.maintenanceTasks.map((task) => (
                      <RepairTaskProgress
                        key={task.id}
                        task={task}
                        reviewNote={ticket.reviewNote}
                        reportId={ticket.id}
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
                    <Wrench className="size-4 shrink-0" aria-hidden="true" />
                    No repair tasks linked to this ticket.
                  </div>
                )}
              </section>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
