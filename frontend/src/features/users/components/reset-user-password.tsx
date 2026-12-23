import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { sessionKey } from "@/features/auth/session";
import { TemporaryPasswordInput } from "@/shared/password-input";
import { resetUserPassword } from "../api/users";

export function ResetUserPassword({
  userId,
  name,
  ownAccount,
  compact = false,
  control,
  onCloseAutoFocus,
}: {
  userId: number;
  name: string;
  ownAccount: boolean;
  compact?: boolean;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState<string>();
  const [error, setError] = useState<string>();
  const successTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (password) successTitle.current?.focus();
  }, [password]);

  function changeOpen(next: boolean) {
    if (pending) return;
    (control?.onOpenChange ?? setOpen)(next);
    if (!next) {
      if (password && ownAccount)
        void client.invalidateQueries({ queryKey: sessionKey });
      setPassword(undefined);
      setError(undefined);
    }
  }

  async function reset() {
    setPending(true);
    setError(undefined);
    try {
      setPassword(await resetUserPassword(userId));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog open={control?.open ?? open} onOpenChange={changeOpen}>
      {!control && (
        <AlertDialogTrigger asChild>
          <Button
            size="sm"
            variant="destructive"
            aria-label="Reset Password"
            title="Reset Password"
            className={
              compact
                ? "@max-[36rem]/responsive-table:size-8 @max-[36rem]/responsive-table:px-0 pointer-coarse:@max-[36rem]/responsive-table:min-w-11"
                : undefined
            }
          >
            {compact && (
              <KeyRound
                className="@min-[36rem]/responsive-table:hidden"
                aria-hidden="true"
              />
            )}
            <span
              className={
                compact ? "@max-[36rem]/responsive-table:sr-only" : undefined
              }
            >
              Reset Password
            </span>
          </Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={(event) => {
          if (pending || password) event.preventDefault();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogMedia
            className={
              password
                ? "bg-[var(--positive-surface)] text-[var(--positive-text)]"
                : "bg-[var(--danger-surface)] text-[var(--danger-text)]"
            }
          >
            {password ? (
              <KeyRound aria-hidden="true" />
            ) : (
              <CircleAlert aria-hidden="true" />
            )}
          </AlertDialogMedia>
          <AlertDialogTitle
            ref={successTitle}
            tabIndex={password ? -1 : undefined}
            className="focus:outline-none"
          >
            {password ? "Temporary password ready" : "Reset password?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {password ? (
              "Copy the temporary password before selecting Done. Share it securely."
            ) : (
              <>
                This will end active sessions for{" "}
                <strong className="font-semibold text-foreground">
                  {name}
                </strong>
                . They’ll need to sign in with a temporary password and then
                change it.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {password && (
          <div className="rounded-lg border bg-muted/40 p-3 [&_[data-slot=input]]:h-10 [&_button]:size-10">
            <TemporaryPasswordInput value={password} />
          </div>
        )}
        {error && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          {password ? (
            <AlertDialogAction>Done</AlertDialogAction>
          ) : (
            <>
              <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={pending}
                onClick={(event) => {
                  event.preventDefault();
                  void reset();
                }}
              >
                {pending && (
                  <LoaderCircle
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden="true"
                  />
                )}
                {pending ? "Resetting…" : "Reset password"}
              </AlertDialogAction>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
