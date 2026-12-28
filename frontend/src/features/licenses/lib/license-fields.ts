import type { ActionField } from "@/shared/record-action";

export const editFields: ActionField[] = [
  {
    name: "name",
    label: "Software Name",
    required: true,
    minLength: 2,
    maxLength: 255,
  },
  {
    name: "vendor",
    label: "Vendor",
    required: true,
    minLength: 2,
    maxLength: 255,
  },
  {
    name: "licenseKey",
    label: "New License Key (Optional)",
    type: "password",
    minLength: 4,
  },
  { name: "totalSeats", label: "Total Seats", type: "number", required: true },
  {
    name: "purchaseDate",
    label: "Purchase Date",
    type: "date",
    todayLimit: "min",
  },
  { name: "expiryDate", label: "Expiry Date", type: "date", todayLimit: "min" },
  { name: "cost", label: "Cost (USD)", type: "number" },
];
export const createFields = editFields.map((field) =>
  field.name === "licenseKey"
    ? { ...field, label: "License Key", required: true }
    : field,
);
