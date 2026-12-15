import { ArrowUpRight, Mail, MailCheck } from "lucide-react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import { UserProfileLink } from "@/shared/user-profile-link";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface AssignmentReceiptSignature {
  signedName: string | null;
  signedAt: string | null;
  policyVersion: number;
}

interface ReceiptDelivery {
  recipientId: number;
  recipientName: string;
  recipientEmail: string;
  emailStatus: "sent" | "unconfigured" | "failed";
  replaced: boolean;
  testLink?: string;
}

const useReceiptDelivery = create<{ delivery: ReceiptDelivery | null }>(() => ({ delivery: null }));

export function showReceiptDelivery(result: unknown) {
  const { receiptDelivery } = (result ?? {}) as { receiptDelivery?: ReceiptDelivery };
  if (receiptDelivery) useReceiptDelivery.setState({ delivery: receiptDelivery });
}

function localTestLink(value: string) {
  const link = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  return loopback.includes(link.hostname) && loopback.includes(window.location.hostname)
    ? `${window.location.origin}${link.pathname}${link.hash}` : link.href;
}

export function ReceiptDeliveryDialog() {
  const delivery = useReceiptDelivery((state) => state.delivery);
  const sent = delivery?.emailStatus === "sent";
  const title = sent ? delivery?.replaced ? "New signing link sent" : "Signing link sent" : "Receipt signing link created";
  const testLink = delivery?.testLink ? localTestLink(delivery.testLink) : undefined;
  const StatusIcon = sent ? MailCheck : Mail;
  return <Dialog open={Boolean(delivery)} onOpenChange={(open) => {
    if (!open) useReceiptDelivery.setState({ delivery: null });
  }}>
    <DialogContent showCloseButton={false} className="sm:max-w-lg">
      <DialogHeader className="gap-2.5">
        <span className="grid size-11 place-items-center rounded-lg bg-accent text-accent-foreground"><StatusIcon className="size-5" aria-hidden /></span>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {sent ? "The email includes a link to review and sign for one item." : delivery?.emailStatus === "failed"
            ? "Email delivery could not be confirmed. You can resend from Assignment Details."
            : "Email delivery is not configured. The employee can sign from My Assets."}
          {delivery?.replaced && <span className="mt-2 block">The previous link no longer works.</span>}
        </DialogDescription>
      </DialogHeader>
      {delivery && <dl className="grid gap-1 rounded-lg border bg-background p-4">
        <dt className="text-sm text-muted-foreground">Recipient</dt>
        <dd className="text-base font-medium wrap-anywhere"><UserProfileLink userId={delivery.recipientId} label={delivery.recipientName}
          onNavigate={() => useReceiptDelivery.setState({ delivery: null })} /></dd>
        <dd className="text-sm leading-5 wrap-anywhere text-muted-foreground">{delivery.recipientEmail}</dd>
      </dl>}
      {testLink && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border px-4 py-1">
        <span className="text-sm text-muted-foreground">Test link</span>
        <Button asChild size="sm" variant="ghost" className="h-11">
          <a href={testLink} target="_blank" rel="noopener noreferrer">Open test receipt <ArrowUpRight data-icon="inline-end" aria-hidden /></a>
        </Button>
      </div>}
      <DialogFooter>
        <DialogClose asChild><Button className="h-11 min-w-24">Done</Button></DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
