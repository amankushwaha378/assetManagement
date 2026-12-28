export const integer = new Intl.NumberFormat();
export const percent = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});
export const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const compactCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});
export const share = (amount: number, total: number) =>
  total ? amount / total : 0;
export const days = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});
export const duration = (value: number | null) =>
  value === null ? "—" : `${days.format(value)} days`;
