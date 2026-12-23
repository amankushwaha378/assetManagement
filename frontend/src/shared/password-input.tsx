import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RequiredMark } from "@/components/forms/required-mark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function PasswordInput({
  label,
  error,
  descriptionId,
  actions,
  hint,
  layout = "default",
  ...input
}: ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  descriptionId?: string;
  actions?: ReactNode;
  hint?: ReactNode;
  layout?: "default" | "settings-row" | "auth";
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [descriptionId, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  const Icon = visible ? EyeOff : Eye;
  const settingsRow = layout === "settings-row";
  const authField = layout === "auth";
  const inlineToggle = settingsRow || authField;

  return (
    <div
      className={cn(
        "grid min-w-0 gap-1.5",
        settingsRow &&
          "@min-[36rem]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @min-[36rem]:gap-4",
      )}
      data-invalid={Boolean(error) || undefined}
    >
      <Label
        htmlFor={id}
        className={
          settingsRow
            ? "@min-[36rem]:min-h-11 @min-[36rem]:self-start"
            : undefined
        }
      >
        {label}
        {input.required && <RequiredMark />}
      </Label>
      <div className="grid min-w-0 gap-1.5">
        <div
          className={cn(
            "flex min-w-0 items-center gap-1",
            inlineToggle && "relative",
          )}
        >
          <Input
            {...input}
            id={id}
            type={visible ? "text" : "password"}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy || undefined}
            className={cn(
              settingsRow ? "h-11 pe-12" : "h-9",
              authField && "pe-10 pointer-coarse:h-11 pointer-coarse:pe-12",
            )}
          />
          <Button
            type="button"
            variant={inlineToggle ? "ghost" : "outline"}
            size="icon-sm"
            disabled={input.disabled}
            className={
              inlineToggle
                ? cn(
                    "absolute inset-y-0 end-0 h-full rounded-s-none text-muted-foreground hover:text-foreground focus-visible:ring-inset",
                    settingsRow ? "w-11" : "w-9 pointer-coarse:w-11",
                  )
                : undefined
            }
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            onClick={() => setVisible(!visible)}
          >
            <Icon aria-hidden="true" />
          </Button>
          {actions}
        </div>
        {error && (
          <p id={`${id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        )}
        {hint}
      </div>
    </div>
  );
}

export function TemporaryPasswordInput({
  value,
  onGenerate,
  disabled,
  ...input
}: Omit<ComponentProps<typeof PasswordInput>, "label" | "value"> & {
  value: string;
  onGenerate?: (value: string) => void;
}) {
  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Temporary password copied");
    } catch {
      toast.error(
        "Clipboard unavailable. Show the password to copy it manually.",
      );
    }
  }

  return (
    <PasswordInput
      {...input}
      label="Temporary password"
      value={value}
      disabled={disabled}
      readOnly={!onGenerate}
      autoComplete="new-password"
      spellCheck={false}
      autoCapitalize="none"
      actions={
        <>
          {onGenerate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => {
                const bytes = crypto.getRandomValues(new Uint8Array(24));
                onGenerate(
                  btoa(String.fromCharCode(...bytes))
                    .replaceAll("+", "-")
                    .replaceAll("/", "_"),
                );
              }}
            >
              <RefreshCw data-icon="inline-start" />
              Generate
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Copy temporary password"
            disabled={!value || disabled}
            onClick={() => void copyPassword()}
          >
            <Copy aria-hidden="true" />
          </Button>
        </>
      }
    />
  );
}
