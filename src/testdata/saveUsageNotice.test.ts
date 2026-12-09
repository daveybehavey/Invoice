import assert from "node:assert/strict";
import test from "node:test";
import { getSaveUsageNotice } from "../../web/src/lib/saveUsageNotice.js";
import type { AccountPlanSummary } from "../../web/src/lib/types.js";

function plan(limit: number | null, remaining: number | null, tier: "free" | "pro" = "free"): AccountPlanSummary {
  return {
    plan: tier,
    canCreateInvoice: remaining !== 0,
    upgradeRequired: remaining === 0,
    links: { upgradeUrl: null, billingPortalUrl: null },
    limits: { invoicesPerMonth: limit },
    usage: { invoicesCreated: (limit ?? 0) - (remaining ?? 0), invoicesRemaining: remaining }
  };
}

test("uses the server's remaining count, independent of configured limit", () => {
  assert.equal(getSaveUsageNotice(plan(25, 3), false)?.message, "3 new cloud saves left on your Free plan this month.");
  assert.equal(getSaveUsageNotice(plan(7, 1), false)?.message, "1 new cloud save left on your Free plan this month.");
  assert.equal(getSaveUsageNotice(plan(25, 4), false), null);
});

test("shows a clear cap and keeps the draft available", () => {
  const notice = getSaveUsageNotice(plan(25, 0), false);
  assert.equal(notice?.atLimit, true);
  assert.match(notice?.message ?? "", /keep editing this draft on this device/);
});

test("the server's save rejection wins over missing or stale usage", () => {
  assert.equal(getSaveUsageNotice(null, false, true)?.atLimit, true);
  assert.equal(getSaveUsageNotice(plan(25, 7), false, true)?.atLimit, true);
});

test("does not upsell existing invoice edits, guest, Pro or uncapped test accounts", () => {
  assert.equal(getSaveUsageNotice(plan(25, 0), true, true), null);
  assert.equal(getSaveUsageNotice(null, false), null);
  assert.equal(getSaveUsageNotice(plan(null, null), false), null);
  assert.equal(getSaveUsageNotice(plan(null, null, "pro"), false), null);
  assert.equal(getSaveUsageNotice(plan(2, 3), false), null);
});
