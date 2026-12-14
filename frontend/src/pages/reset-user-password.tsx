import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/services/api";
import { sessionKey } from "@/services/session";
import { TemporaryPasswordInput } from "@/shared/password-input";

export function ResetUserPassword({ userId, name, ownAccount }: { userId: number; name: string; ownAccount: boolean }) {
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
    setOpen(next);
    if (!next) {
      if (password && ownAccount) void client.invalidateQueries({ queryKey: sessionKey });
      setPassword(undefined);
      setError(undefined);
    }
  }

  async function reset() {
    setPending(true);
    setError(undefined);
    try {
      const { data } = await api<{ temporaryPassword: string }>(`/users/${userId}/reset-password`, { method: "POST" });
      setPassword(data.temporaryPassword);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return <AlertDialog open={open} onOpenChange={changeOpen}>
    <AlertDialogTrigger asChild><Button size="sm" variant="outline">Reset Password</Button></AlertDialogTrigger>
    <AlertDialogContent onEscapeKeyDown={(event) => { if (pending || password) event.preventDefault(); }}>
      <AlertDialogHeader>
        <AlertDialogMedia className={password ? "bg-[var(--positive-surface)] text-[var(--positive-text)]" : "bg-[var(--danger-surface)] text-[var(--danger-text)]"}>
          {password ? <KeyRound aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
        </AlertDialogMedia>
        <AlertDialogTitle ref={successTitle} tabIndex={password ? -1 : undefined} className="focus:outline-none">
          {password ? "Temporary password ready" : "Reset password?"}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {password ? "Copy the temporary password before selecting Done. Share it securely."
            : <>This will end active sessions for <strong className="font-semibold text-foreground">{name}</strong>. They’ll need to sign in with a temporary password and then change it.</>}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {password && <div className="rounded-lg border bg-muted/40 p-3 [&_[data-slot=input]]:h-10 [&_button]:size-10">
        <TemporaryPasswordInput value={password} />
      </div>}
      {error && <Alert variant="destructive"><CircleAlert aria-hidden="true" /><AlertDescription>{error}</AlertDescription></Alert>}
      <AlertDialogFooter>
        {password ? <AlertDialogAction>Done</AlertDialogAction> : <>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={(event) => {
            event.preventDefault();
            void reset();
          }}>
            {pending && <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />}
            {pending ? "Resetting…" : "Reset password"}
          </AlertDialogAction>
        </>}
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
