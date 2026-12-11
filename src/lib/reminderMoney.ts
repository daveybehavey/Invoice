/** Resolve money only from the saved document that will be used for delivery. */
export function getReminderMoney(invoice: {
  currency?: unknown;
  balanceDue?: unknown;
  total?: unknown;
  paymentRecords?: unknown;
} | null) {
  if (!invoice || typeof invoice.currency !== "string") return null;
  const currency = invoice.currency.trim().toUpperCase();
  if (!Intl.supportedValuesOf("currency").includes(currency)) return null;

  // Older unpaid documents can have a total without a separate balance.
  // Once any payment is recorded, only an explicit balance is authoritative.
  const hasNoPayments = invoice.paymentRecords == null ||
    (Array.isArray(invoice.paymentRecords) && invoice.paymentRecords.length === 0);
  const balance = invoice.balanceDue ?? (hasNoPayments ? invoice.total : undefined);
  if (typeof balance !== "number" || !Number.isFinite(balance) || balance < 0) return null;
  return { currency, balance };
}
