import { useId, type ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { RequiredMark } from "@/components/forms/required-mark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function RegisterInput({
  label,
  registration,
  error,
  placeholder,
  required,
  disabled,
  money,
  action,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  money?: boolean;
  action?: ReactNode;
}) {
  const id = useId();
  return (
    <div
      className="grid min-w-0 gap-1.5"
      data-invalid={Boolean(error) || undefined}
    >
      <Label htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </Label>
      <div
        className={cn(
          "relative min-w-0",
          action &&
            "flex h-10 items-center gap-1.5 rounded-md border border-input bg-background pe-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 pointer-coarse:h-12",
          action && error && "border-destructive",
        )}
      >
        {money && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground"
          >
            $
          </span>
        )}
        <Input
          {...registration}
          id={id}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          maxLength={money ? undefined : 100}
          type={money ? "number" : "text"}
          min={money ? 0 : undefined}
          step={money ? "0.01" : undefined}
          className={cn(
            "h-10 rounded-md bg-background font-mono text-sm dark:bg-background",
            money &&
              "ps-7 pe-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            action &&
              "h-full min-w-0 flex-1 border-0 bg-transparent focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent dark:aria-invalid:bg-transparent dark:aria-invalid:ring-0",
          )}
        />
        {money && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground"
          >
            USD
          </span>
        )}
        {action}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
