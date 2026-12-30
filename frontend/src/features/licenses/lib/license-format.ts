const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const formatCost = (cost: string | null) =>
  cost == null ? "—" : money.format(Number(cost));
