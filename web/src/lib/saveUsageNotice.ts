import type { AccountPlanSummary } from "./types.js";

export function getSaveUsageNotice(
  plan: AccountPlanSummary | null,
  editingExisting: boolean,
  limitRejected = false
): { message: string; atLimit: boolean } | null {
  if (editingExisting) return null;

  const limit = plan?.plan === "free" ? plan.limits.invoicesPerMonth : null;
  const remaining = plan?.plan === "free" ? plan.usage.invoicesRemaining : null;
  const limited = typeof limit === "number" && Number.isInteger(limit) && limit > 0;
  if (limitRejected || (limited && remaining === 0)) {
    return {
      message: "You’ve reached this month’s Free limit for new cloud saves. You can keep editing this draft on this device.",
      atLimit: true
    };
  }
  if (!limited || remaining === null || !Number.isInteger(remaining) || remaining < 1 || remaining > Math.min(limit, 3)) {
    return null;
  }
  return {
    message: remaining === 1
      ? "1 new cloud save left on your Free plan this month."
      : `${remaining} new cloud saves left on your Free plan this month.`,
    atLimit: false
  };
}
