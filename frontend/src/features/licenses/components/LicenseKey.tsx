import { Eye, EyeOff } from "lucide-react";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { useLicenseKeyReveal } from "../hooks/useLicenses";
import type { License } from "../lib/licenses.types";

export function LicenseKey({
  license,
  canManage,
}: {
  license: License;
  canManage: boolean;
}) {
  const { key, pending, failure, reveal, hide } = useLicenseKeyReveal(license.id);
  return (
    <section className="dash-panel grid gap-2 bg-[var(--dash-raised)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="dash-title">License Key</h3>
        <span className="dash-mono" aria-live="polite">
          {key ? "Revealed · Audited" : "Masked by default"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-[1_1_200px] rounded-sm border bg-[var(--dash-inset)] px-3 py-2 text-xs wrap-anywhere">
          {key ?? license.licenseKeyPreview}
        </code>
        {canManage &&
          (key ? (
            <Button size="sm" variant="outline" onClick={hide}>
              <EyeOff data-icon="inline-start" />
              Hide License Key
            </Button>
          ) : (
            <ConfirmAction
              variant="warning"
              title="Confirm License Key Reveal"
              description="The application records this reveal in the audit log with your account and the license."
              confirmLabel="Confirm & Reveal Key"
              onConfirm={() => void reveal()}
              trigger={
                <Button variant="warning" size="sm" disabled={pending}>
                  <Eye data-icon="inline-start" />
                  {pending ? "Revealing…" : "Reveal License Key"}
                </Button>
              }
            />
          ))}
      </div>
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </section>
  );
}
