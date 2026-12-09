import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { chromium, type Browser } from "playwright";

import {
  computeProDashboardMetrics,
  formatAvgDaysToPaid,
  type DashboardInvoiceLike
} from "../web/src/lib/proDashboardMetrics.js";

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

function makeInvoice(overrides: Partial<DashboardInvoiceLike>): DashboardInvoiceLike {
  return {
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    status: "sent",
    total: 500,
    balanceDue: 500,
    dueDate: "2026-12-15",
    paymentRecords: [],
    delivery: null,
    ...overrides
  };
}

test("computeProDashboardMetrics calculates Money Owed, Overdue, Paid This Month, and Avg Days-to-Paid accurately", () => {
  const invoices: DashboardInvoiceLike[] = [
    // Overdue sent invoice with partial payment logged this month
    makeInvoice({
      status: "sent",
      total: 1000,
      balanceDue: 600,
      dueDate: "2026-12-05",
      paymentRecords: [{ amount: 400, paidAt: "2026-12-06T12:00:00.000Z" }]
    }),
    // Open current draft
    makeInvoice({
      status: "draft",
      total: 250,
      balanceDue: 250,
      dueDate: "2026-12-20"
    }),
    // Paid this month using delivery.sentAt -> paymentRecord.paidAt (4 days)
    makeInvoice({
      status: "paid",
      total: 800,
      balanceDue: 0,
      createdAt: "2026-11-28T10:00:00.000Z",
      updatedAt: "2026-12-06T10:00:00.000Z",
      delivery: { sentAt: "2026-12-02T10:00:00.000Z" },
      paymentRecords: [{ amount: 800, paidAt: "2026-12-06T10:00:00.000Z" }]
    }),
    // Paid last month (excluded from Paid This Month, included in Avg Days-to-Paid: 10 days)
    makeInvoice({
      status: "paid",
      total: 450,
      balanceDue: 0,
      createdAt: "2026-11-05T10:00:00.000Z",
      updatedAt: "2026-11-15T10:00:00.000Z",
      paymentRecords: []
    }),
    // Deleted invoice must be ignored completely
    makeInvoice({
      status: "deleted",
      total: 9999,
      balanceDue: 9999,
      dueDate: "2026-11-01"
    })
  ];

  const m = computeProDashboardMetrics(invoices, "2026-12-08");
  assert.equal(m.moneyOwed, 850);
  assert.equal(m.openInvoiceCount, 2);
  assert.equal(m.overdueAmount, 600);
  assert.equal(m.overdueCount, 1);
  assert.equal(m.paidThisMonth, 1200);
  assert.equal(m.paidThisMonthCount, 2);
  assert.equal(m.paidSampleCount, 2);
  assert.equal(m.avgDaysToPaid, 7);
  assert.equal(m.collectionSpeed, "fast");
});

test("computeProDashboardMetrics handles empty state and fallback paid-without-records cleanly", () => {
  const empty = computeProDashboardMetrics([], "2026-12-08");
  assert.equal(empty.moneyOwed, 0);
  assert.equal(empty.paidThisMonth, 0);
  assert.equal(empty.avgDaysToPaid, null);
  assert.equal(empty.collectionSpeed, "none");
  assert.equal(formatAvgDaysToPaid(empty.avgDaysToPaid), "—");

  const sameDay = computeProDashboardMetrics(
    [
      makeInvoice({
        status: "paid",
        total: 325.5,
        balanceDue: 0,
        createdAt: "2026-12-08T08:00:00.000Z",
        updatedAt: "2026-12-08T14:00:00.000Z"
      })
    ],
    "2026-12-08"
  );
  assert.equal(sameDay.paidThisMonth, 325.5);
  assert.equal(sameDay.paidThisMonthCount, 1);
  assert.equal(formatAvgDaysToPaid(sameDay.avgDaysToPaid), "< 1 day");
  assert.equal(formatAvgDaysToPaid(1), "1 day");
  assert.equal(formatAvgDaysToPaid(12.4), "12.4 days");
});

test("Pro Contractor Dashboard renders cleanly on 390px mobile with zero horizontal overflow", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(`${baseUrl}/jobs`, { waitUntil: "networkidle" });
    const dashboard = page.getByTestId("pro-contractor-dashboard");
    await dashboard.waitFor({ state: "visible" });

    for (const id of ["kpi-money-owed", "kpi-paid-this-month", "kpi-avg-days-to-paid"] as const) {
      await page.getByTestId(id).waitFor({ state: "visible" });
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflow <= 1, `expected zero horizontal overflow at 390px on /jobs, got +${overflow}px`);
  } finally {
    await context.close();
  }
});
