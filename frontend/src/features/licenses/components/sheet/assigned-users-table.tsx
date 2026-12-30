import { TablePagination } from "@/components/data-table/table-pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { stamp } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { License, Seat } from "../../lib/licenses.types";
import { RevokeSeat } from "../form-dialog";

export function AssignedUsersTable({ seats, license, canManage, page, setPage, onRevoke }: {
  seats: Seat[];
  license: License;
  canManage: boolean;
  page: number;
  setPage: (page: number) => void;
  onRevoke: () => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(seats.length / pageSize));
  const current = Math.min(page, pages);
  const visible = seats.slice((current - 1) * pageSize, current * pageSize);

  return (
    <section className="overflow-hidden" aria-label="Assigned Users table">
      <Table
        responsive
        data-trailing-actions={canManage || undefined}
        className="[&_td]:py-3"
        scrollLabel="Assigned Users rows"
        scrollKey={current + ":" + pageSize}
        empty={seats.length ? undefined : <p className="dash-title">No seat assignments recorded for this view</p>}
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Assigned To</TableHead>
            <TableHead scope="col" data-column-priority="medium">Assigned By</TableHead>
            <TableHead scope="col" data-column-priority="medium">Assigned Date</TableHead>
            <TableHead scope="col">Status</TableHead>
            {canManage && <TableHead scope="col" className="text-right">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((seat) => (
            <TableRow key={seat.id} className="hover:bg-[var(--dash-raised)]">
              <TableCell className="text-xs wrap-anywhere whitespace-normal">
                <UserProfileLink person={seat.assignedTo} />
                <p className="text-muted-foreground">{seat.assignedTo.email}</p>
                <p className="mt-1 text-muted-foreground @min-[36rem]/responsive-table:hidden">
                  Assigned by <UserProfileLink person={seat.assignedBy} /> · {stamp(seat.assignedAt)}
                </p>
              </TableCell>
              <TableCell data-column-priority="medium" className="text-xs">
                <UserProfileLink person={seat.assignedBy} />
              </TableCell>
              <TableCell data-column-priority="medium" className="dash-mono">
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
                    <time className="dash-mono" dateTime={seat.revokedAt}>
                      {stamp(seat.revokedAt)}
                    </time>
                  ) : (
                    <RevokeSeat seat={seat} license={license} onSaved={onRevoke} />
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination
        label="Assigned Users"
        page={current}
        pages={pages}
        onPage={setPage}
        compact
        pageSize={pageSize}
        onPageSize={changePageSize}
        summary={seats.length + " seats"}
      />
    </section>
  );
}
