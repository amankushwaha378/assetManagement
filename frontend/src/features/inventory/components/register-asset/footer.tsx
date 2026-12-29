import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function RegistrationFooter({
  mutationError,
  ready,
  requiredComplete,
  complete,
  requiredCount,
  isSubmitting,
  close,
}: {
  mutationError?: string;
  ready: boolean;
  requiredComplete: boolean;
  complete: number;
  requiredCount: number;
  isSubmitting: boolean;
  close: () => void;
}) {
  return (
    <DialogFooter className="m-0 flex-col items-stretch gap-2 bg-muted/40 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between">
      {mutationError !== undefined && (
        <p
          role="alert"
          className="max-h-20 basis-full overflow-auto wrap-anywhere text-sm text-destructive"
        >
          {mutationError}
        </p>
      )}
      <div
        role="status"
        className={cn(
          "flex items-center gap-2 text-xs",
          ready
            ? "text-[var(--dash-available)]"
            : "text-muted-foreground",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            ready ? "bg-current" : "bg-[var(--dash-warning)]",
          )}
        />
        {ready
          ? "Ready to register"
          : requiredComplete
            ? "Check the highlighted fields"
            : `${complete} of ${requiredCount} required fields complete`}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:items-center">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          onClick={close}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={!ready || isSubmitting}
          className="disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          {isSubmitting && (
            <LoaderCircle
              className="motion-safe:animate-spin"
              data-icon="inline-start"
              aria-hidden="true"
            />
          )}
          {isSubmitting ? "Registering…" : "Register asset"}
        </Button>
      </div>
    </DialogFooter>
  );
}
