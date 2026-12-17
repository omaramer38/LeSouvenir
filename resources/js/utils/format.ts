export function formatCurrency(value: number) {
  return `${new Intl.NumberFormat("en-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)} EGP`;
}

export function slugify(value: string) {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export function paymentMethodLabel(method?: string) {
  switch (method) {
    case "visa":
      return "Visa / Card";
    case "instapay":
      return "InstaPay";
    case "vodafone":
      return "Vodafone Cash";
    case "cod":
      // Legacy orders placed before Cash on Delivery was removed.
      return "Cash on Delivery";
    default:
      return "—";
  }
}
