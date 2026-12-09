import { AlertCircle, CheckCircle2, Clock, FilePlus2, TrendingUp } from "lucide-react";
import { formatMoney } from "../lib/money";
import {
  formatAvgDaysToPaid,
  type CollectionSpeedTier,
  type ProDashboardMetrics
} from "../lib/proDashboardMetrics";

interface ProContractorDashboardProps {
  metrics: ProDashboardMetrics;
  currency: string;
  todayIso: string;
  isSignedIn: boolean;
  onFilterOverdue: () => void;
  onFilterPaid: () => void;
  onFilterOpen: () => void;
  onNewInvoice: () => void;
  onSignIn: () => void;
}

const SPEED_BADGE: Record<
  CollectionSpeedTier,
  { label: string; className: string }
> = {
  fast: {
    label: "Fast collections",
    className: "bg-[#E8F5EE] text-[#0F5132]"
  },
  steady: {
    label: "Steady pace",
    className: "bg-[#EEF2F6] text-[#334155]"
  },
  slow: {
    label: "Follow up sooner",
    className: "bg-[#FEF3C7] text-[#B45309]"
  },
  none: {
    label: "Tracks once paid",
    className: "bg-[#F5F6F2] text-[#6B7A72]"
  }
};

function formatMonthLabel(todayIso: string): string {
  const [yearStr, monthStr] = todayIso.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return "This Month";
  }
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function ProContractorDashboard({
  metrics,
  currency,
  todayIso,
  isSignedIn,
  onFilterOverdue,
  onFilterPaid,
  onFilterOpen,
  onNewInvoice,
  onSignIn
}: ProContractorDashboardProps) {
  const speed = SPEED_BADGE[metrics.collectionSpeed];
  const monthLabel = formatMonthLabel(todayIso);

  return (
    <section
      data-testid="pro-contractor-dashboard"
      aria-label="Pro Contractor Dashboard"
      className="rounded-2xl border border-[#DCE5DF] bg-gradient-to-br from-white via-white to-[#F4F8F5] p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0F5132] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              Pro Dashboard
            </span>
            <span className="text-xs font-medium text-[#6B7A72]">{monthLabel}</span>
          </div>
          <h1 className="mt-1.5 text-lg font-extrabold tracking-tight text-[#101915] sm:text-xl">
            Cash Flow &amp; Collections
          </h1>
        </div>

        <button
          type="button"
          onClick={onNewInvoice}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#146C43]"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>New Invoice</span>
        </button>
      </div>

      {!isSignedIn && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E7E3] bg-[#F5F6F2]/80 px-3.5 py-2.5 text-xs text-[#4A5A52]">
          <span>Sign in to sync saved invoices into your live cash-flow dashboard.</span>
          <button
            type="button"
            onClick={onSignIn}
            className="font-bold text-[#0F5132] underline underline-offset-2 hover:text-[#146C43]"
          >
            Sign in
          </button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {/* Card 1: Money Owed */}
        <div
          data-testid="kpi-money-owed"
          className="min-w-0 rounded-2xl border border-[#E2E7E3] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
              Money Owed
            </span>
            <button
              type="button"
              onClick={onFilterOpen}
              className="text-[11px] font-semibold text-[#0F5132] hover:underline"
            >
              {metrics.openInvoiceCount} {metrics.openInvoiceCount === 1 ? "open" : "open"}
            </button>
          </div>
          <div className="mt-1.5 truncate font-mono text-2xl font-bold tabular-nums text-[#101915]">
            {formatMoney(metrics.moneyOwed, currency)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {metrics.overdueCount > 0 ? (
              <button
                type="button"
                onClick={onFilterOverdue}
                className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] hover:bg-[#FDE68A]"
              >
                <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {formatMoney(metrics.overdueAmount, currency)} overdue ({metrics.overdueCount})
                </span>
              </button>
            ) : (
              <span className="text-[#6B7A72]">No overdue invoices</span>
            )}
          </div>
        </div>

        {/* Card 2: Paid This Month */}
        <div
          data-testid="kpi-paid-this-month"
          className="min-w-0 rounded-2xl border border-[#E2E7E3] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F5132]">
              Paid This Month
            </span>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F5132]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 truncate font-mono text-2xl font-bold tabular-nums text-[#0F5132]">
            {formatMoney(metrics.paidThisMonth, currency)}
          </div>
          <div className="mt-2 text-xs text-[#6B7A72]">
            {metrics.paidThisMonthCount > 0 ? (
              <button
                type="button"
                onClick={onFilterPaid}
                className="font-semibold text-[#101915] hover:text-[#0F5132] hover:underline"
              >
                {metrics.paidThisMonthCount}{" "}
                {metrics.paidThisMonthCount === 1 ? "invoice collected" : "invoices collected"}
              </button>
            ) : (
              <span>No payments logged yet this month</span>
            )}
          </div>
        </div>

        {/* Card 3: Avg Days-to-Paid */}
        <div
          data-testid="kpi-avg-days-to-paid"
          className="min-w-0 rounded-2xl border border-[#E2E7E3] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
              Avg Days-to-Paid
            </span>
            <Clock className="h-4 w-4 shrink-0 text-[#6B7A72]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 truncate font-mono text-2xl font-bold tabular-nums text-[#101915]">
            {formatAvgDaysToPaid(metrics.avgDaysToPaid)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${speed.className}`}>
              {speed.label}
            </span>
            {metrics.paidSampleCount > 0 && (
              <span className="text-[#6B7A72]">
                {metrics.paidSampleCount}{" "}
                {metrics.paidSampleCount === 1 ? "paid job" : "paid jobs"}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
