import { useId, useRef, useState, type ReactNode } from "react";
import { MoreVertical, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface RowActionDialog {
  control: { open: boolean; onOpenChange: (open: boolean) => void };
  restoreFocus: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

export type RecordRowAction = {
  label: string;
  icon: LucideIcon;
  variant?: "destructive";
} & (
  | { render: (dialog: RowActionDialog) => ReactNode }
  | { href: string }
  | { unavailableReason: string }
);

export function UnavailableRowAction({
  label,
  icon: Icon,
  reason,
}: {
  label: string;
  icon: LucideIcon;
  reason: string;
}) {
  const reasonId = useId();

  return (
    <DropdownMenuItem
      aria-disabled="true"
      aria-label={label}
      aria-describedby={reasonId}
      textValue={label}
      onSelect={(event) => event.preventDefault()}
      className="items-start text-muted-foreground"
    >
      <Icon className="mt-0.5" aria-hidden="true" />
      <span className="min-w-0 whitespace-normal">
        <span className="block">{label}</span>
        <span id={reasonId} className="block text-xs">
          {reason}
        </span>
      </span>
    </DropdownMenuItem>
  );
}

export function RecordRowMenu({
  recordCode,
  detailButtonId,
  actions,
}: {
  recordCode: string;
  detailButtonId: string;
  actions: RecordRowAction[];
}) {
  const [active, setActive] = useState<Extract<
    RecordRowAction,
    { render: unknown }
  > | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  function restoreFocus() {
    if (menuButton.current?.isConnected && !menuButton.current.disabled)
      menuButton.current.focus();
    else
      (
        document.getElementById(detailButtonId) ??
        document.getElementById("stitch-main")
      )?.focus();
  }

  return (
    <>
      {actions.length > 0 && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${recordCode}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-48"
            onCloseAutoFocus={(event) => {
              if (active) event.preventDefault();
            }}
          >
            {actions.map((action) =>
              "unavailableReason" in action ? (
                <UnavailableRowAction
                  key={action.label}
                  label={action.label}
                  icon={action.icon}
                  reason={action.unavailableReason}
                />
              ) : "href" in action ? (
                <DropdownMenuItem
                  key={action.label}
                  variant={action.variant}
                  asChild
                >
                  <Link to={action.href}>
                    <action.icon aria-hidden="true" />
                    {action.label}
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  key={action.label}
                  variant={action.variant}
                  onSelect={() => setActive(action)}
                >
                  <action.icon aria-hidden="true" />
                  {action.label}
                </DropdownMenuItem>
              ),
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {active?.render({
        control: {
          open: true,
          onOpenChange: (open) => {
            if (!open) setActive(null);
          },
        },
        restoreFocus,
        onCloseAutoFocus: (event) => {
          event.preventDefault();
          restoreFocus();
        },
      })}
    </>
  );
}
