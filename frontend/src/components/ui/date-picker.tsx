import { useState, type Ref } from "react";
import { format, isValid, parseISO, setMonth, setYear } from "date-fns";
import { CalendarDays, X } from "lucide-react";
import { useDayPicker, type DropdownProps } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayDate, type TodayLimit } from "@/lib/calendar-date";
import { cn } from "@/lib/utils";

function CalendarSelect({
  label,
  value,
  options,
  disabled,
  onChange,
}: Pick<DropdownProps, "value" | "options" | "disabled"> & {
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={String(value)} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={label} size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start" position="popper">
        <SelectGroup>
          {options?.map((option) => (
            <SelectItem
              key={option.value}
              value={String(option.value)}
              disabled={option.disabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

const calendarComponents = {
  MonthsDropdown(props: DropdownProps) {
    const { months, goToMonth } = useDayPicker();
    return (
      <CalendarSelect
        label="Month"
        value={props.value}
        options={props.options}
        disabled={props.disabled}
        onChange={(month) => goToMonth(setMonth(months[0].date, Number(month)))}
      />
    );
  },
  YearsDropdown(props: DropdownProps) {
    const { months, goToMonth } = useDayPicker();
    return (
      <CalendarSelect
        label="Year"
        value={props.value}
        options={props.options}
        disabled={props.disabled}
        onChange={(year) => goToMonth(setYear(months[0].date, Number(year)))}
      />
    );
  },
};

export function DatePicker({
  id,
  ref,
  value,
  onChange,
  onBlur,
  disabled,
  invalid,
  describedBy,
  todayLimit,
  placeholder = "Select date",
  clearLabel,
}: {
  id: string;
  ref: Ref<HTMLButtonElement>;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  todayLimit?: TodayLimit;
  placeholder?: string;
  clearLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = parseISO(value);
  const selected = isValid(parsed) ? parsed : undefined;
  const today = parseISO(todayDate());
  const year = today.getFullYear();
  const selectedYear = selected?.getFullYear() ?? year;
  const defaultMonth =
    selected &&
    !(todayLimit === "min" && selected < today) &&
    !(todayLimit === "max" && selected > today)
      ? selected
      : today;

  function selectDate(date?: Date) {
    onChange(date ? format(date, "yyyy-MM-dd") : "");
    setOpen(false);
  }

  const valueId = `${id}-value`;
  const canClear = Boolean(clearLabel && value && !disabled);
  const trigger = (
    <PopoverTrigger asChild>
      <Button
        id={id}
        ref={ref}
        type="button"
        variant="outline"
        onBlur={onBlur}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedBy ? `${valueId} ${describedBy}` : valueId}
        className={cn(
          "w-full min-w-0 justify-start gap-2 px-2.5 text-left font-normal",
          canClear && "pe-10 pointer-coarse:pe-12",
        )}
      >
        <CalendarDays
          data-icon="inline-start"
          aria-hidden="true"
          className="text-muted-foreground"
        />
        <span
          id={valueId}
          className={selected ? "truncate" : "truncate text-muted-foreground"}
        >
          {selected ? format(selected, "MMM d, yyyy") : placeholder}
        </span>
      </Button>
    </PopoverTrigger>
  );
  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      {clearLabel ? <div className="relative grid min-w-0">
        {trigger}
        {canClear && <Button type="button" variant="ghost" size="icon-xs" aria-label={clearLabel} title={clearLabel}
          className="absolute inset-y-px end-px h-auto w-8 rounded-s-none rounded-e-md border-0 border-s border-input text-muted-foreground focus-visible:ring-inset pointer-coarse:w-11"
          onClick={(event) => {
            const dateButton = event.currentTarget.previousElementSibling;
            if (dateButton instanceof HTMLButtonElement) dateButton.focus();
            selectDate();
          }}>
          <X aria-hidden="true" className="size-3.5" />
        </Button>}
      </div> : trigger}
      <PopoverContent
        align="start"
        aria-label="Choose date"
        className="max-h-(--radix-popover-content-available-height) w-auto max-w-(--radix-popover-content-available-width) gap-0 overflow-auto p-1.5"
        onOpenAutoFocus={(event) => {
          const content = event.target;
          const activeDay =
            content instanceof HTMLElement
              ? content.querySelector<HTMLButtonElement>(
                  '[data-day][tabindex="0"]',
                )
              : null;
          if (activeDay) {
            event.preventDefault();
            activeDay.focus();
          }
        }}
      >
        <Calendar
          mode="single"
          required
          autoFocus
          selected={selected}
          today={today}
          defaultMonth={defaultMonth}
          onSelect={selectDate}
          disabled={
            todayLimit === "min"
              ? { before: today }
              : todayLimit === "max"
                ? { after: today }
                : undefined
          }
          startMonth={
            todayLimit === "min"
              ? today
              : new Date(Math.min(year - 100, selectedYear), 0)
          }
          endMonth={
            todayLimit === "max"
              ? today
              : new Date(Math.max(year + 100, selectedYear), 11)
          }
          captionLayout="dropdown"
          components={calendarComponents}
          fixedWeeks
          classNames={{ week: "mt-1 flex w-full" }}
          className="[--cell-size:--spacing(8)]"
        />
        <div className="flex justify-between gap-2 border-t px-2 pt-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => selectDate(today)}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!selected}
            onClick={() => selectDate()}
          >
            Clear
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
