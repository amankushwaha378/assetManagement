import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api, errorMessage } from "@/services/api";
import { sessionKey } from "@/services/session";
import { TemporaryPasswordInput } from "@/shared/password-input";

export function ResetUserPassword({ userId, name, ownAccount }: { userId: number; name: string; ownAccount: boolean }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState<string>();
  const [error, setError] = useState<string>();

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

  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><Button size="sm" variant="outline">Reset Password</Button></DialogTrigger>
    <DialogContent showCloseButton={!pending}>
      <DialogHeader>
        <DialogTitle>{password ? "Temporary password created" : `Reset password for ${name}?`}</DialogTitle>
        <DialogDescription>{password
          ? "Copy and share this password securely. It is available until you close this dialog."
          : "This ends the user’s active sessions. They must sign in with a new temporary password and change it before continuing."}</DialogDescription>
      </DialogHeader>
      {password && <TemporaryPasswordInput value={password} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        {password ? <Button onClick={() => changeOpen(false)}>Done</Button> : <>
          <Button variant="outline" disabled={pending} onClick={() => changeOpen(false)}>Cancel</Button>
          <Button variant="destructive" disabled={pending} onClick={() => void reset()}>
            {pending ? "Resetting…" : "Reset Password"}
          </Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
