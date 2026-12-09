export type CollectionSpeedTier = "fast" | "steady" | "slow" | "none";

export interface DashboardPaymentRecordLike {
  amount: number;
  paidAt?: string;
}

export interface DashboardInvoiceLike {
  createdAt: string;
  updatedAt: string;
  status: "draft" | "sent" | "paid" | "deleted";
  total?: number;
  balanceDue?: number;
  dueDate?: string;
  paymentRecords?: DashboardPaymentRecordLike[];
  delivery?: { sentAt?: string } | null;
}

export interface ProDashboardMetrics {
  moneyOwed: number;
  openInvoiceCount: number;
  overdueAmount: number;
  overdueCount: number;
  paidThisMonth: number;
  paidThisMonthCount: number;
  avgDaysToPaid: number | null;
  paidSampleCount: number;
  collectionSpeed: CollectionSpeedTier;
}

const MS_PER_DAY = 86_400_000;

function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseTimestamp(value?: string): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getLatestPaymentTimestamp(inv: DashboardInvoiceLike): number | null {
  let latest: number | null = null;
  for (const record of inv.paymentRecords ?? []) {
    const ts = parseTimestamp(record.paidAt);
    if (ts !== null && (latest === null || ts > latest)) {
      latest = ts;
    }
  }
  return latest;
}

export function computeProDashboardMetrics(
  invoices: DashboardInvoiceLike[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): ProDashboardMetrics {
  const monthPrefix = todayIso.slice(0, 7);

  let moneyOwed = 0;
  let openInvoiceCount = 0;
  let overdueAmount = 0;
  let overdueCount = 0;
  let paidThisMonth = 0;
  let paidThisMonthCount = 0;
  let totalDaysToPaid = 0;
  let paidSampleCount = 0;

  for (const inv of invoices) {
    if (inv.status === "deleted") continue;

    const total = roundCents(Math.max(0, inv.total ?? 0));
    const open = roundCents(
      Math.max(0, inv.balanceDue ?? (inv.status === "paid" ? 0 : total))
    );

    if (inv.status !== "paid" && open > 0) {
      moneyOwed = roundCents(moneyOwed + open);
      openInvoiceCount += 1;

      const isOverdue =
        inv.status === "sent" && Boolean(inv.dueDate && inv.dueDate < todayIso);
      if (isOverdue) {
        overdueAmount = roundCents(overdueAmount + open);
        overdueCount += 1;
      }
    }

    const datedRecords = (inv.paymentRecords ?? []).filter(
      (record) => typeof record.paidAt === "string" && record.paidAt.length >= 7
    );
    if (datedRecords.length > 0) {
      let monthPaidForInvoice = 0;
      for (const record of datedRecords) {
        if (record.paidAt?.startsWith(monthPrefix) && record.amount > 0) {
          monthPaidForInvoice = roundCents(monthPaidForInvoice + record.amount);
        }
      }
      if (monthPaidForInvoice > 0) {
        paidThisMonth = roundCents(paidThisMonth + monthPaidForInvoice);
        paidThisMonthCount += 1;
      }
    } else if (inv.status === "paid" && inv.updatedAt.startsWith(monthPrefix) && total > 0) {
      paidThisMonth = roundCents(paidThisMonth + total);
      paidThisMonthCount += 1;
    }

    if (inv.status === "paid") {
      const startTs = parseTimestamp(inv.delivery?.sentAt) ?? parseTimestamp(inv.createdAt);
      const settledTs = getLatestPaymentTimestamp(inv) ?? parseTimestamp(inv.updatedAt);
      if (startTs !== null && settledTs !== null) {
        const elapsedDays = Math.max(0, (settledTs - startTs) / MS_PER_DAY);
        totalDaysToPaid += elapsedDays;
        paidSampleCount += 1;
      }
    }
  }

  const avgDaysToPaid =
    paidSampleCount > 0 ? Math.round((totalDaysToPaid / paidSampleCount) * 10) / 10 : null;

  let collectionSpeed: CollectionSpeedTier = "none";
  if (avgDaysToPaid !== null) {
    if (avgDaysToPaid <= 7) collectionSpeed = "fast";
    else if (avgDaysToPaid <= 21) collectionSpeed = "steady";
    else collectionSpeed = "slow";
  }

  return {
    moneyOwed,
    openInvoiceCount,
    overdueAmount,
    overdueCount,
    paidThisMonth,
    paidThisMonthCount,
    avgDaysToPaid,
    paidSampleCount,
    collectionSpeed
  };
}

export function formatAvgDaysToPaid(avgDays: number | null): string {
  if (avgDays === null || !Number.isFinite(avgDays)) return "—";
  if (avgDays < 1) return "< 1 day";
  if (Math.abs(avgDays - 1) < 0.05) return "1 day";
  const rounded = Math.round(avgDays * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} days` : `${rounded.toFixed(1)} days`;
}
