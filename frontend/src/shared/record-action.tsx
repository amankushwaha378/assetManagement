import { DialogForm } from "@/components/forms/dialog-form";
import { useMemo, useState, type ReactElement } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { dateWithTodayLimit, type TodayLimit } from "@/lib/calendar-date";
import { Button, type ActionButtonVariant } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import {
  FormField,
  SubmitButton,
  type Choice,
} from "@/components/forms/form-field";
import { TemporaryPasswordInput } from "@/shared/password-input";
import { person, textValue, type Row } from "@/shared/record-list";

export interface ActionField {
  name: string;
  label: string;
  type?:
    | "number"
    | "date"
    | "email"
    | "password"
    | "temporary-password"
    | "textarea"
    | "select"
    | "multiselect";
  minLength?: number;
  maxLength?: number;
  todayLimit?: TodayLimit;
  required?: boolean;
  options?: Choice[];
  suggestions?: string[];
  placeholder?: string;
  emptyOption?: Choice;
  endpoint?: string;
  optionLabel?: string | ((row: Row) => string);
  optionParams?: Record<string, string | boolean | number>;
  loadOptions?: (signal: AbortSignal) => Promise<Row[]>;
  showWhen?: { field: string; value: string };
  requiredWhen?: { field: string; value: string };
  encode?: (value: string) => unknown;
}

export function choices(...values: string[]): Choice[] {
  return values.map((value) => ({
    value,
    label: value
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/^./, (char) => char.toUpperCase()),
  }));
}

export function lookup(
  name: string,
  label: string,
  endpoint: string,
  optionLabel: ActionField["optionLabel"] = "name",
  required = true,
  optionParams?: ActionField["optionParams"],
): ActionField {
  return {
    name,
    label,
    endpoint,
    optionLabel,
    optionParams,
    required,
    encode: Number,
  };
}

export const peopleLabel = (row: Row) =>
  `${person(row)} · ${textValue(row, "email")}`;

async function lookupOptions(field: ActionField, signal: AbortSignal) {
  if (field.loadOptions) {
    const rows = await field.loadOptions(signal);
    return rows.map((row) => ({
      value: String(row.id),
      label: typeof field.optionLabel === "function"
        ? field.optionLabel(row)
        : textValue(row, field.optionLabel ?? "name"),
    }));
  }
  const options: Choice[] = [];
  let page = 1;
  let pages = 1;
  do {
    const result = await api<Row[]>(field.endpoint!, {
      signal,
      params: { ...field.optionParams, page, limit: 100 },
    });
    options.push(
      ...result.data.map((row) => ({
        value: String(row.id),
        label:
          typeof field.optionLabel === "function"
            ? field.optionLabel(row)
            : textValue(row, field.optionLabel ?? "name"),
      })),
    );
    pages = result.meta?.totalPages ?? 1;
    page++;
  } while (page <= pages);
  return options;
}

export function useRecordMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      endpoint,
      method,
      body,
    }: {
      endpoint: string;
      method: "POST" | "PUT" | "PATCH" | "DELETE";
      body?: unknown;
    }) => api<unknown>(endpoint, { method, body }),
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "session",
      });
    },
  });
}

function ActionInput({
  field,
  control,
  disabled,
  responsive,
}: {
  field: ActionField;
  control: Control<Record<string, string>>;
  disabled: boolean;
  responsive: boolean;
}) {
  const options = useQuery({
    queryKey: ["options", field.endpoint, field.optionParams],
    queryFn: ({ signal }) => lookupOptions(field, signal),
    enabled: Boolean(field.endpoint),
  });
  const choices = field.endpoint ? (options.data ?? []) : (field.options ?? []);
  if (field.type === "temporary-password") {
    return (
      <Controller
        control={control}
        name={field.name}
        render={({ field: input, fieldState }) => (
          <TemporaryPasswordInput
            {...input}
            onGenerate={input.onChange}
            disabled={disabled}
            required={field.required}
            error={fieldState.error?.message}
          />
        )}
      />
    );
  }
  return (
    <div className="grid min-w-0 gap-2">
      <FormField
        control={control}
        name={field.name}
        label={field.label}
        required={field.required}
        type={
          field.type === "multiselect"
            ? field.type
            : field.endpoint
              ? "select"
              : field.type
        }
        todayLimit={field.todayLimit}
        wrapSelectLabel={responsive}
        options={field.emptyOption ? [field.emptyOption, ...choices] : choices}
        resetValue={field.emptyOption?.value}
        suggestions={field.suggestions}
        placeholder={field.placeholder}
        disabled={disabled || (Boolean(field.endpoint) && !options.isSuccess)}
      />
      {field.endpoint && options.isError && (
        <ErrorState
          message={errorMessage(options.error)}
          retry={() => void options.refetch()}
        />
      )}
    </div>
  );
}

type SaveRecord = (body: Record<string, unknown>) => Promise<{ message?: string }>;

type SuccessMessage = string | ((values: Record<string, string>) => string);

const isPasswordField = (field: ActionField) =>
  field.type === "password" || field.type === "temporary-password";
const isVisible = (
  field: ActionField,
  values: Partial<Record<string, string>>,
) => !field.showWhen || values[field.showWhen.field] === field.showWhen.value;
const isRequired = (
  field: ActionField,
  values: Partial<Record<string, string>>,
) => Boolean(field.required || (field.requiredWhen && values[field.requiredWhen.field] === field.requiredWhen.value));
const isUnchangedBoundedDate = (
  field: ActionField,
  value: string | undefined,
  initial?: Record<string, string>,
) =>
  field.type === "date" && field.todayLimit && value === initial?.[field.name];

function EditForm({
  fields,
  endpoint,
  save,
  method,
  initial: initialValues,
  body,
  label,
  submitLabel,
  submitVariant,
  cancelButton,
  twoColumns,
  responsive,
  onSaved,
  onCancel,
  successMessage,
  onPasswordSavePending,
}: {
  fields: ActionField[];
  endpoint?: string;
  save?: SaveRecord;
  method: "POST" | "PUT" | "PATCH";
  initial?: Record<string, string>;
  body?: Record<string, unknown>;
  label: string;
  submitLabel?: string;
  submitVariant?: ActionButtonVariant;
  cancelButton?: boolean;
  twoColumns: boolean;
  responsive: boolean;
  onSaved: () => void;
  onCancel: () => void;
  successMessage?: SuccessMessage;
  onPasswordSavePending: (pending: boolean) => void;
}) {
  const [initial] = useState(initialValues);
  const schema = useMemo(
    () =>
      z.record(z.string(), z.string()).superRefine((values, ctx) => {
        for (const field of fields) {
          if (!isVisible(field, values)) continue;
          const value =
            (isPasswordField(field)
              ? values[field.name]
              : values[field.name]?.trim()) ?? "";
          let message: string | undefined;
          if (!value && isRequired(field, values)) message = `${field.label} is required.`;
          else if (value && field.minLength && value.length < field.minLength)
            message = `Enter at least ${field.minLength} characters.`;
          else if (value && field.maxLength && value.length > field.maxLength)
            message = `Enter at most ${field.maxLength} characters.`;
          else if (
            value &&
            field.type === "email" &&
            !z.email().safeParse(value).success
          )
            message = "Enter a valid email address.";
          else if (
            value &&
            field.type === "number" &&
            (!Number.isFinite(Number(value)) || Number(value) < 0)
          )
            message = "Enter a nonnegative number.";
          else if (
            value &&
            field.todayLimit &&
            (method === "POST" ||
              !isUnchangedBoundedDate(field, value, initial))
          ) {
            const date = dateWithTodayLimit(
              field.label,
              field.todayLimit,
            ).safeParse(value);
            if (!date.success) message = date.error.issues[0]?.message;
          }
          if (message)
            ctx.addIssue({ code: "custom", path: [field.name], message });
        }
      }),
    [fields, initial, method],
  );
  const form = useForm<Record<string, string>>({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map(({ name }) => [name, initial?.[name] ?? ""]),
    ),
  });
  const values = useWatch({
    control: form.control,
    disabled: !fields.some((field) => field.showWhen || field.requiredWhen),
  });
  const mutation = useRecordMutation();
  const client = useQueryClient();
  const [savedPassword, setSavedPassword] = useState<string>();
  const temporaryPassword = fields.find(
    (field) => field.type === "temporary-password",
  );
  const pending = form.formState.isSubmitting;

  if (savedPassword)
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Share this temporary password securely. It is available until you
          close this dialog.
        </p>
        <TemporaryPasswordInput value={savedPassword} />
        <DialogFooter>
          <Button onClick={onSaved}>Done</Button>
        </DialogFooter>
      </div>
    );

  return (
    <DialogForm
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        const payload = { ...body };
        for (const field of fields) {
          if (!isVisible(field, values)) continue;
          const input = isPasswordField(field)
            ? values[field.name]
            : values[field.name]?.trim();
          if (!input) continue;
          if (
            method !== "POST" &&
            isUnchangedBoundedDate(field, input, initial)
          )
            continue;
          payload[field.name] = field.encode
            ? field.encode(input)
            : field.type === "number"
              ? Number(input)
              : input;
        }
        if (temporaryPassword && (save || endpoint)) {
          onPasswordSavePending(true);
          form.clearErrors("root");
          try {
            const result = save ? await save(payload) : await api(endpoint!, { method, body: payload });
            setSavedPassword(values[temporaryPassword.name]);
            form.reset();
            toast.success(result.message ?? "Changes saved");
            if (!save) void client.invalidateQueries({ queryKey: ["users"] });
          } catch (error) {
            form.setError("root", { message: errorMessage(error) });
          } finally {
            onPasswordSavePending(false);
          }
          return;
        }
        let result: { message?: string } | undefined;
        if (save) {
          form.clearErrors("root");
          try {
            result = await save(payload);
          } catch (error) {
            form.setError("root", { message: errorMessage(error) });
          }
        } else if (endpoint) {
          result = await mutation.mutateAsync({ endpoint, method, body: payload }).catch(() => undefined);
        }
        if (!result) return;
        const message =
          typeof successMessage === "function"
            ? successMessage(values)
            : successMessage;
        toast.success(message ?? result.message ?? "Changes saved");
        onSaved();
      })}
    >
      <div
        className={
          twoColumns
            ? "grid items-start gap-x-5 gap-y-4 sm:grid-cols-2"
            : "grid gap-4"
        }
      >
        {fields
          .filter((field) => isVisible(field, values))
          .map((field) => (
            <ActionInput
              key={field.name}
              control={form.control}
              field={field.requiredWhen ? { ...field, required: isRequired(field, values) } : field}
              disabled={pending}
              responsive={responsive}
            />
          ))}
      </div>
      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}
      {mutation.isError && (
        <ErrorState message={errorMessage(mutation.error)} />
      )}
      <DialogFooter>
        {cancelButton && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
        <SubmitButton pending={pending} variant={submitVariant}>
          {submitLabel ?? label}
        </SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}

export function RecordAction({
  label,
  description,
  endpoint,
  save,
  method = "POST",
  fields,
  body,
  initial,
  compact = false,
  trigger,
  control,
  submitLabel,
  submitVariant,
  cancelButton,
  twoColumns = false,
  responsive = false,
  successMessage,
  onSaved,
  onCloseAutoFocus,
}: {
  label: string;
  description?: string;
  method?: "POST" | "PUT" | "PATCH";
  fields: ActionField[];
  body?: Record<string, unknown>;
  initial?: Record<string, string>;
  compact?: boolean;
  trigger?: ReactElement | null;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  submitLabel?: string;
  submitVariant?: ActionButtonVariant;
  cancelButton?: boolean;
  twoColumns?: boolean;
  responsive?: boolean;
  successMessage?: SuccessMessage;
  onSaved?: () => void;
  onCloseAutoFocus?: (event: Event) => void;
} & ({ endpoint: string; save?: never } | { endpoint?: never; save: SaveRecord })) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [passwordSavePending, setPasswordSavePending] = useState(false);
  const open = control?.open ?? internalOpen;
  const setOpen = control?.onOpenChange ?? setInternalOpen;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!passwordSavePending) setOpen(next);
      }}
    >
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button
              size={compact ? "sm" : "default"}
              variant={submitVariant ?? (compact ? "outline" : "default")}
            >
              {label}
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        className={cn(
          twoColumns && "max-w-[38rem]",
          responsive && "responsive-workflow-dialog",
        )}
        showCloseButton={!passwordSavePending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {description ?? "Enter the record details."}
          </DialogDescription>
        </DialogHeader>
        {(open ||
          !fields.some((field) => field.type === "temporary-password")) && (
          <EditForm
            fields={fields}
            endpoint={endpoint}
            save={save}
            method={method}
            body={body}
            initial={initial}
            label={label}
            submitLabel={submitLabel}
            submitVariant={submitVariant}
            cancelButton={cancelButton}
            twoColumns={twoColumns}
            responsive={responsive}
            successMessage={successMessage}
            onPasswordSavePending={setPasswordSavePending}
            onCancel={() => setOpen(false)}
            onSaved={() => {
              setOpen(false);
              onSaved?.();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmRecordAction({
  label,
  description,
  endpoint,
  method = "POST",
  body,
  successMessage,
  onSaved,
  variant = "outline",
  control,
  restoreFocus,
}: {
  label: string;
  description: string;
  endpoint: string;
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  variant?: ActionButtonVariant | "outline";
  successMessage?: string;
  onSaved?: () => void;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  restoreFocus?: () => void;
}) {
  const action = useRecordMutation();
  return (
    <ConfirmAction
      trigger={
        control ? undefined : (
          <Button variant={variant} size="sm" disabled={action.isPending}>
            {label}
          </Button>
        )
      }
      control={control}
      restoreFocus={restoreFocus}
      title={label}
      description={description}
      confirmLabel={label}
      variant={variant === "outline" ? "default" : variant}
      onConfirm={async () => {
        const result = await action.mutateAsync({ endpoint, method, body });
        toast.success(successMessage ?? result.message ?? "Changes saved");
        onSaved?.();
      }}
    />
  );
}
