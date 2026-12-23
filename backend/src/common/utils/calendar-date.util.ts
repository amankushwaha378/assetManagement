import { z } from "zod";

const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayDate(now = new Date()) {
  return calendar.format(now);
}

export function dateWithTodayLimit(label: string, limit: "min" | "max") {
  return z
    .string()
    .date(`${label} must be a valid date in YYYY-MM-DD format`)
    .refine(
      (value) =>
        limit === "min" ? value >= todayDate() : value <= todayDate(),
      {
        message:
          limit === "min"
            ? `${label} cannot be before today`
            : `${label} cannot be after today`,
      },
    );
}
