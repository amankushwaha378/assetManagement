import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordInput({ label, error, descriptionId, actions, ...input }: ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  descriptionId?: string;
  actions?: ReactNode;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [descriptionId, error && `${id}-error`].filter(Boolean).join(" ");
  const Icon = visible ? EyeOff : Eye;

  return <div className="grid min-w-0 gap-1.5" data-invalid={Boolean(error) || undefined}>
    <Label htmlFor={id}>{label}</Label>
    <div className="flex min-w-0 items-center gap-1">
      <Input {...input} id={id} type={visible ? "text" : "password"} aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined} className="h-9 min-w-0" />
      <Button type="button" variant="outline" size="icon-sm" disabled={input.disabled}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>
        <Icon aria-hidden="true" />
      </Button>
      {actions}
    </div>
    {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
  </div>;
}

export function TemporaryPasswordInput({ value, onGenerate, disabled, ...input }: Omit<ComponentProps<typeof PasswordInput>, "label" | "value"> & {
  value: string;
  onGenerate?: (value: string) => void;
}) {
  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Temporary password copied");
    } catch {
      toast.error("Clipboard unavailable. Show the password to copy it manually.");
    }
  }

  return <PasswordInput {...input} label="Temporary password" value={value} disabled={disabled}
    readOnly={!onGenerate} autoComplete="new-password" spellCheck={false} autoCapitalize="none"
    actions={<>
      {onGenerate && <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => {
        const bytes = crypto.getRandomValues(new Uint8Array(24));
        onGenerate(btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_"));
      }}>
        <RefreshCw data-icon="inline-start" />Generate
      </Button>}
      <Button type="button" variant="outline" size="icon-sm" aria-label="Copy temporary password"
        disabled={!value || disabled} onClick={() => void copyPassword()}>
        <Copy aria-hidden="true" />
      </Button>
    </>} />;
}
