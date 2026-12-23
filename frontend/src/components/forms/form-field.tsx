import { useId } from "react";
import {
  Controller,
  get,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button, type ActionButtonVariant } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { RequiredMark } from "@/components/forms/required-mark";
import type { TodayLimit } from "@/lib/calendar-date";
import { LoaderCircle } from "lucide-react";

export type Choice = { value: string; label: string };

export function FormField<T extends FieldValues>({
  control,
  name,
  label,
  type = "text",
  options = [],
  suggestions,
  required,
  disabled,
  placeholder,
  onSelect,
  todayLimit,
  wrapSelectLabel = false,
  resetValue,
  clearable,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  type?:
    | "text"
    | "email"
    | "password"
    | "date"
    | "number"
    | "textarea"
    | "select"
    | "multiselect";
  options?: Choice[];
  suggestions?: string[];
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  onSelect?: (value: string) => void;
  wrapSelectLabel?: boolean;
  resetValue?: string;
  clearable?: boolean;
  todayLimit?: TodayLimit;
}) {
  const id = useId();
  const suggestionsId = suggestions?.length ? `${id}-suggestions` : undefined;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState, formState }) => {
        const invalid = fieldState.invalid;
        const common = {
          id,
          "aria-invalid": invalid,
          "aria-describedby": invalid ? `${id}-error` : undefined,
          "aria-required": required,
          disabled,
        };
        const value = String(field.value ?? "");
        const initialValue =
          resetValue ?? String(get(formState.defaultValues, name) ?? "");
        function select(next: string) {
          field.onChange(next);
          onSelect?.(next);
        }
        if (type === "multiselect") {
          const selected = value.split(",").filter(Boolean);
          return (
            <fieldset
              className="grid gap-2"
              disabled={disabled}
              aria-describedby={common["aria-describedby"]}
              data-invalid={invalid || undefined}
            >
              <legend className="mb-2 text-sm font-medium">
                {label}
                {required && (
                  <>
                    {" "}
                    <RequiredMark />
                    <span className="sr-only"> (select at least one)</span>
                  </>
                )}
              </legend>
              {options.map((option, index) => (
                <label
                  key={option.value}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    ref={index === 0 ? field.ref : undefined}
                    checked={selected.includes(option.value)}
                    onBlur={field.onBlur}
                    onChange={(event) =>
                      field.onChange(
                        (event.target.checked
                          ? [...selected, option.value]
                          : selected.filter((item) => item !== option.value)
                        ).join(","),
                      )
                    }
                    className="size-4 accent-primary"
                  />
                  {option.label}
                </label>
              ))}
              {invalid && (
                <p className="text-sm text-destructive" id={`${id}-error`}>
                  {fieldState.error?.message}
                </p>
              )}
            </fieldset>
          );
        }
        return (
          <div
            className="grid min-w-0 gap-1.5"
            data-invalid={invalid || undefined}
          >
            <Label htmlFor={id}>
              {label}
              {required && <RequiredMark />}
              {required && type === "date" && (
                <span className="sr-only"> (required)</span>
              )}
            </Label>
            {type === "select" ? (
              <Select value={value} onValueChange={select} disabled={disabled}>
                <SelectTrigger
                  {...common}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  reset={
                    value && value !== initialValue
                      ? {
                          label: `Reset ${label}`,
                          onReset: () => select(initialValue),
                        }
                      : undefined
                  }
                  className={
                    wrapSelectLabel
                      ? "w-full min-w-0 text-left data-[size=default]:h-auto data-[size=default]:min-h-8 [&>[data-slot=select-value]]:block! [&>[data-slot=select-value]]:min-w-0 [&>[data-slot=select-value]]:flex-1 [&>[data-slot=select-value]]:wrap-anywhere [&>[data-slot=select-value]]:whitespace-normal"
                      : "w-full"
                  }
                >
                  <SelectValue
                    placeholder={placeholder ?? "Select an option"}
                  />
                </SelectTrigger>
                <SelectContent
                  position={wrapSelectLabel ? "popper" : undefined}
                  align={wrapSelectLabel ? "start" : undefined}
                  className={
                    wrapSelectLabel
                      ? "w-(--radix-select-trigger-width) min-w-0 max-w-(--radix-select-content-available-width) [&_[data-position=popper]]:h-auto [&_[data-position=popper]]:min-w-0"
                      : undefined
                  }
                >
                  <SelectGroup>
                    {options.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        className={
                          wrapSelectLabel
                            ? "wrap-anywhere whitespace-normal"
                            : undefined
                        }
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : type === "textarea" ? (
              <Textarea
                {...common}
                {...field}
                value={value}
                placeholder={placeholder}
              />
            ) : type === "date" ? (
              <DatePicker
                id={id}
                ref={field.ref}
                value={value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={disabled}
                invalid={invalid}
                describedBy={common["aria-describedby"]}
                placeholder={placeholder}
                todayLimit={todayLimit}
                clearLabel={clearable && !required ? `Clear ${label.toLowerCase()}` : undefined}
              />
            ) : (
              <Input
                {...common}
                {...field}
                type={type}
                value={value}
                placeholder={placeholder}
                list={suggestionsId}
              />
            )}
            {suggestionsId && (
              <datalist id={suggestionsId}>
                {suggestions?.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            )}
            {invalid && (
              <p className="text-sm text-destructive" id={`${id}-error`}>
                {fieldState.error?.message}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}

export function SubmitButton({
  pending,
  children,
  variant,
}: {
  pending?: boolean;
  children: string;
  variant?: ActionButtonVariant;
}) {
  return (
    <Button type="submit" variant={variant} disabled={pending}>
      {pending && (
        <LoaderCircle
          className="animate-spin"
          data-icon="inline-start"
          aria-hidden="true"
        />
      )}
      {pending ? "Saving…" : children}
    </Button>
  );
}
