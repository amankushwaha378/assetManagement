import { useState } from "react";
import { ErrorState } from "@/components/common/feedback";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { errorMessage } from "@/lib/api";
import { AdminDetails } from "../components/AdminDetails";
import { PolicyEditor } from "../components/PolicyEditor";
import { usePolicyVersion, usePolicyVersions } from "@/hooks/useReceiptPolicy";
import { RowDetailButton } from "@/shared/row-action";
import { useRowDetails } from "@/hooks/use-row-details";
import {
  matches,
  ResetFiltersButton,
  WorkflowFilterBar,
  WorkflowSearch,
  WorkflowTable,
} from "@/shared/workflow-ui";

const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function ReceiptPolicyPage() {
  const [page, setPage] = useState(1);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const details = useRowDetails();
  const versions = usePolicyVersions();
  const latestVersion = versions.data?.[0]?.version;
  const filtering = Boolean(search.trim());
  const policyRows = (versions.data ?? [])
    .filter(
      ({ version, publishedAt }) =>
        !filtering ||
        matches(
          search,
          `Version ${version}`,
          formatDate.format(new Date(publishedAt)),
          publishedAt.slice(0, 10),
          version === latestVersion ? "Current" : "Previous",
        ),
    )
    .map((version) => ({ ...version, id: version.version }));
  const current = usePolicyVersion(latestVersion);
  const selected = usePolicyVersion(details.id);

  return (
    <section className="grid min-w-0 gap-5" aria-label="Asset Use Policy">
      <WorkflowFilterBar label="Filter policy versions" responsive>
        <div className="min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80 [&_[data-slot=filter-search]]:w-full">
          <WorkflowSearch
            label="Search policy versions by version, published date, or status"
            placeholder="Search policy versions"
            {...searchInput}
          />
        </div>
        {filtering && (
          <ResetFiltersButton
            disabled={false}
            onReset={() => {
              resetSearch();
              setPage(1);
            }}
          />
        )}
        <div
          role="group"
          aria-label="Policy actions"
          className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
        >
          <PolicyEditor current={current.data} latestVersion={latestVersion} onPublished={() => setPage(1)} />
        </div>
      </WorkflowFilterBar>

      {current.isError && !current.data && (
        <ErrorState
          message={errorMessage(current.error)}
          retry={() => void current.refetch()}
        />
      )}
      <WorkflowTable
        title="Policy versions"
        unit="versions"
        headers={["Version", "Published", "Status"]}
        rows={policyRows}
        page={page}
        setPage={setPage}
        loading={versions.isPending}
        error={versions.error}
        retry={() => void versions.refetch()}
        empty={
          filtering
            ? "No policy versions match your search"
            : "No policy versions have been published"
        }
        responsive
        compact
        render={({ version, publishedAt }) => (
          <>
            <TableCell>
              <RowDetailButton
                className="font-medium"
                onClick={(event) => details.open(event, version)}
              >
                Version {version}
              </RowDetailButton>
            </TableCell>
            <TableCell className="text-muted-foreground">
              <time dateTime={publishedAt}>
                {formatDate.format(new Date(publishedAt))}
              </time>
            </TableCell>
            <TableCell>
              <Badge
                variant={version === latestVersion ? "positive" : "neutral"}
              >
                {version === latestVersion ? "Current" : "Previous"}
              </Badge>
            </TableCell>
          </>
        )}
      />
      <AdminDetails
        title="Asset Use Policy"
        recordName={details.id === null ? undefined : `Version ${details.id}`}
        close={details.close}
        restoreFocus={details.restoreFocus}
      >
        {selected.data ? (
          <section
            aria-label="Published policy text"
            className="grid min-w-0 gap-3 rounded-lg border bg-muted/25 p-4"
          >
            <p className="text-xs text-muted-foreground">
              Published{" "}
              <time dateTime={selected.data.publishedAt}>
                {formatDate.format(new Date(selected.data.publishedAt))}
              </time>
            </p>
            <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-6">
              {selected.data.policyText}
            </p>
          </section>
        ) : selected.isError ? (
          <ErrorState
            message={errorMessage(selected.error)}
            retry={() => void selected.refetch()}
          />
        ) : (
          <Skeleton
            className="h-24 w-full"
            aria-label="Loading policy version"
          />
        )}
      </AdminDetails>
    </section>
  );
}
