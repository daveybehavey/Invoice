import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { chromium, type Browser } from "playwright";

import {
  advanceScheduleAfterDraft,
  computeNextRunDate,
  formatCadenceLabel,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringInvoiceSchedule
} from "../web/src/lib/recurringScheduleMath.js";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_POSTGRES_URL = "";
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";

const { app } = await import("./server.js");

let server: Server;
let browser: Browser | null = null;
let baseUrl = "";

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
  process.env.APP_BASE_URL = baseUrl;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
  browser = await chromium.launch({ headless: true, executablePath });
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

function makeSchedule(overrides: Partial<RecurringInvoiceSchedule> = {}): RecurringInvoiceSchedule {
  return {
    id: "rec_1",
    customerName: "Oak Bay Strata",
    customerEmail: "strata@example.com",
    serviceDescription: "Monthly lawn & hedge maintenance",
    amount: 320,
    currency: "CAD",
    cadence: "monthly",
    nextRunDate: "2026-12-08",
    autoDraft: true,
    paused: false,
    createdAt: "2026-11-08T10:00:00.000Z",
    ...overrides
  };
}

test("computeNextRunDate handles weekly, biweekly, monthly end-of-month clamping, and custom intervals", () => {
  assert.equal(computeNextRunDate("2026-12-08", "weekly"), "2026-12-15");
  assert.equal(computeNextRunDate("2026-12-08", "biweekly"), "2026-12-22");
  assert.equal(computeNextRunDate("2026-12-08", "monthly"), "2027-01-08");
  assert.equal(computeNextRunDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(computeNextRunDate("2028-01-31", "monthly"), "2028-02-29");
  assert.equal(computeNextRunDate("2026-12-08", "custom", 10), "2026-12-18");
  assert.equal(computeNextRunDate("2026-12-08", "custom", 0), "2026-12-09");
  assert.equal(formatCadenceLabel("custom", 21), "Every 21 days");
});

test("selectDueAutoDraftSchedules picks only active due autoDraft schedules and advances nextRunDate", () => {
  const schedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_due_auto", nextRunDate: "2026-12-08", autoDraft: true, paused: false }),
    makeSchedule({ id: "rec_due_paused", nextRunDate: "2026-12-01", autoDraft: true, paused: true }),
    makeSchedule({ id: "rec_due_manual", nextRunDate: "2026-12-07", autoDraft: false, paused: false }),
    makeSchedule({ id: "rec_future", nextRunDate: "2026-12-20", autoDraft: true, paused: false })
  ];

  assert.equal(isScheduleDue(schedules[0], "2026-12-08"), true);
  assert.equal(isScheduleDue(schedules[1], "2026-12-08"), false);
  assert.equal(isScheduleDue(schedules[3], "2026-12-08"), false);

  const { updatedSchedules, dueSchedules } = selectDueAutoDraftSchedules(schedules, "2026-12-08");

  assert.equal(dueSchedules.length, 1);
  assert.equal(dueSchedules[0].id, "rec_due_auto");

  const updatedDue = updatedSchedules.find((s) => s.id === "rec_due_auto")!;
  assert.equal(updatedDue.nextRunDate, "2027-01-08");
  assert.ok(updatedDue.lastGeneratedAt);

  const advancedEarly = advanceScheduleAfterDraft(
    makeSchedule({ nextRunDate: "2026-12-20", cadence: "weekly" }),
    "2026-12-08"
  );
  assert.equal(advancedEarly.nextRunDate, "2026-12-27");
});

test("Recurring Invoices UI on /jobs works end-to-end at 390px mobile with zero horizontal overflow", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(`${baseUrl}/jobs`, { waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    // Create a recurring schedule
    await page.getByTestId("recurring-add-btn").click();
    await page.getByTestId("recurring-client-input").fill("Maple Landscaping");
    await page.getByTestId("recurring-service-input").fill("Biweekly lawn mowing & trim");
    await page.getByTestId("recurring-amount-input").fill("185");
    await page.getByTestId("recurring-cadence-select").selectOption("biweekly");
    await page.getByTestId("recurring-save-btn").click();

    // Verify card, pause/resume, auto-draft toggle, and zero horizontal overflow
    const pauseBtn = page.getByTestId("recurring-toggle-pause").first();
    await pauseBtn.waitFor({ state: "visible" });
    await pauseBtn.click();
    assert.match((await pauseBtn.textContent()) || "", /Resume/);
    await pauseBtn.click();
    assert.match((await pauseBtn.textContent()) || "", /Pause/);

    const autoBtn = page.getByTestId("recurring-toggle-autodraft").first();
    assert.match((await autoBtn.textContent()) || "", /ON/);
    await autoBtn.click();
    assert.match((await autoBtn.textContent()) || "", /OFF/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflow <= 1, `expected zero horizontal overflow at 390px on /jobs, got +${overflow}px`);

    // Create Draft Now routes to /create with client pre-populated
    await page.getByTestId("recurring-create-draft-now").first().click();
    await page.waitForURL(/\/create/);
  } finally {
    await context.close();
  }
});
