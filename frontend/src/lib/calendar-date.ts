import { z } from "zod";

export type TodayLimit = "min" | "max";

const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayDate() {
  return calendar.format(new Date());
}

export function dateWithTodayLimit(label: string, limit: TodayLimit) {
  return z.iso
    .date({ error: `Enter a valid ${label.toLowerCase()}.` })
    .refine(
      (value) =>
        limit === "min" ? value >= todayDate() : value <= todayDate(),
      {
        message:
          limit === "min"
            ? `${label} cannot be before today.`
            : `${label} cannot be after today.`,
      },
    );
}
