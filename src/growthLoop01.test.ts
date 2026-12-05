import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
const storeFilePath = path.join(os.tmpdir(), `invoice-growth-loop01-store-${randomUUID()}.json`);
const revStorePath = path.join(os.tmpdir(), `invoice-growth-loop01-rev-${randomUUID()}.json`);
process.env.INVOICE_STORE_FILE = storeFilePath;
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";
process.env.OCR_METRICS_STORE_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-ocr-${randomUUID()}.json`);
process.env.FLOW_FRICTION_REPORT_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-ffr-${randomUUID()}.json`);
process.env.FLOW_FRICTION_HISTORY_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-ffh-${randomUUID()}.json`);
process.env.STRIPE_ENTITLEMENTS_STORE_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-ent-${randomUUID()}.json`);
process.env.INVOICE_DELIVERY_STORE_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-del-${randomUUID()}.json`);
process.env.REVENUE_SIGNALS_STORE_FILE = revStorePath;
process.env.INVOICE_EMAIL_SIGNIN_REDEMPTION_STORE_FILE = path.join(
  os.tmpdir(),
  `invoice-growth-loop01-redemption-${randomUUID()}.json`
);
process.env.INVOICE_PROVIDER_USAGE_STORE_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-usage-${randomUUID()}.json`);
process.env.INVOICE_LAUNCH_TEST_STORE_FILE = path.join(os.tmpdir(), `invoice-growth-loop01-launch-${randomUUID()}.json`);
process.env.INVOICE_PRO_OWNER_IDS = "pro-owner-growth-test";
process.env.APP_BASE_URL = "http://localhost:3000";

const { app } = await import("./server.js");
const { getRevenueSignalsSnapshot, trackFirstSignupSignal } = await import("./services/revenueSignalsStore.js");
const { createInvoicePdfBuffer } = await import("./services/invoicePdf.js");
const { VIRAL_FOOTER_EMAIL_URL } = await import("./services/invoiceEmailDelivery.js");

let server: Server;
let browser: Browser | null = null;
let baseUrl = "";

before(async () => {
  await fs.mkdir(path.dirname(storeFilePath), { recursive: true });
  await fs.writeFile(storeFilePath, '{\n  "invoices": []\n}\n', "utf8");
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

async function saveAndCreatePortal(ownerId: string, invoiceNumber: string): Promise<{ invoiceId: string; token: string }> {
  const saveRes = await request(app)
    .post("/api/invoices/save")
    .set("x-invoice-user-id", ownerId)
    .send({
      confirmSave: true,
      sourceType: "text_input",
      sourceNote: `Loop 0/1 test invoice ${invoiceNumber}`,
      invoiceData: {
        structuredInvoice: { customerName: "Taylor Contracting", workSessions: [], materials: [] },
        finishedInvoice: {
          documentType: "invoice",
          invoiceNumber,
          issueDate: "2026-12-05",
          dueDate: "2026-12-19",
          customerName: "Taylor Contracting",
          currency: "USD",
          lineItems: [
            {
              id: `line-${invoiceNumber}`,
              type: "labor",
              description: "Breaker panel diagnostics & repair",
              quantity: 2,
              unitPrice: 125,
              amount: 250
            }
          ],
          subtotal: 250,
          total: 250,
          balanceDue: 250
        }
      }
    });
  assert.equal(saveRes.status, 200);
  const invoiceId = saveRes.body.invoice.invoiceId as string;

  const portalLinkRes = await request(app)
    .post(`/api/invoices/${invoiceId}/client-portal-link`)
    .set("x-invoice-user-id", ownerId)
    .send({});
  assert.equal(portalLinkRes.status, 200);
  const url = new URL(portalLinkRes.body.clientPortalUrl as string);
  const segments = url.pathname.split("/").filter(Boolean);
  return { invoiceId, token: decodeURIComponent(segments[segments.length - 1]) };
}

test("Loop 0 analytics: tracks signup (deduped), invoice_sent, footer_click, referral_visit, checkout_start without PII", async () => {
  const firstSignup = await trackFirstSignupSignal({ ownerId: "usr_growth_alpha", source: "auth_verify" });
  const repeatSignup = await trackFirstSignupSignal({ ownerId: "usr_growth_alpha", source: "auth_verify" });
  assert.equal(firstSignup, true);
  assert.equal(repeatSignup, false);

  for (const event of ["invoice_sent", "footer_click", "referral_visit", "checkout_start"] as const) {
    const res = await request(app)
      .post("/api/telemetry/revenue-signals")
      .set("x-invoice-user-id", "guest-growth-visitor-1")
      .send({ event, source: "growth_loop_test" });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  }

  const snapshot = await getRevenueSignalsSnapshot();
  assert.equal(snapshot.byEvent.signup, 1);
  assert.equal(snapshot.byEvent.invoice_sent, 1);
  assert.equal(snapshot.byEvent.footer_click, 1);
  assert.equal(snapshot.byEvent.referral_visit, 1);
  assert.equal(snapshot.byEvent.checkout_start, 1);
  assert.ok(snapshot.summary.signupOwners >= 1);
  assert.ok(snapshot.summary.footerClickOwners >= 1);
  assert.ok(snapshot.summary.referralVisitOwners >= 1);
  assert.ok(snapshot.summary.checkoutStartOwners >= 1);

  // Privacy check: raw owner IDs must never appear in stored snapshot keys or recent events.
  const serialized = JSON.stringify(snapshot);
  assert.ok(!serialized.includes("usr_growth_alpha"), "raw userId must be hashed");
  assert.ok(!serialized.includes("guest-growth-visitor-1"), "raw visitorId must be hashed");
});

test("Loop 1 email & source wiring: UTM-tagged viral footer present in email and frontend helper", async () => {
  assert.match(VIRAL_FOOTER_EMAIL_URL, /^https:\/\/notebill\.app\/\?/);
  assert.match(VIRAL_FOOTER_EMAIL_URL, /utm_source=notebill_footer/);
  assert.match(VIRAL_FOOTER_EMAIL_URL, /utm_medium=email_footer/);
  assert.match(VIRAL_FOOTER_EMAIL_URL, /utm_campaign=sent_with_notebill/);

  const growthSource = await fs.readFile(path.join(process.cwd(), "web/src/lib/growthAnalytics.ts"), "utf8");
  assert.match(growthSource, /Sent with NoteBill — free invoicing for trades/);
  assert.match(growthSource, /utm_source: "notebill_footer"/);
  assert.match(growthSource, /utm_medium: "viral_footer"/);
  assert.match(growthSource, /utm_campaign: "sent_with_notebill"/);
  assert.match(growthSource, /"referral_visit"/);
  assert.match(growthSource, /"footer_click"/);
  assert.match(growthSource, /"checkout_start"/);
});

test("Loop 1 API & PDF: portal poweredByVisible is true for Free owners, false for Pro owners; PDF respects flag", async () => {
  const freePortal = await saveAndCreatePortal("free-owner-growth-test", "INV-FREE-101");
  const proPortal = await saveAndCreatePortal("pro-owner-growth-test", "INV-PRO-202");

  const freeRes = await request(app).get(
    `/api/public/invoices/${freePortal.invoiceId}/portal?token=${encodeURIComponent(freePortal.token)}`
  );
  assert.equal(freeRes.status, 200);
  assert.equal(freeRes.body.poweredByVisible, true);
  assert.deepEqual(freeRes.body.history, []);

  const proRes = await request(app).get(
    `/api/public/invoices/${proPortal.invoiceId}/portal?token=${encodeURIComponent(proPortal.token)}`
  );
  assert.equal(proRes.status, 200);
  assert.equal(proRes.body.poweredByVisible, false);
  assert.deepEqual(proRes.body.history, []);

  const baseInvoice = {
    documentType: "invoice" as const,
    invoiceNumber: "INV-PDF-1",
    issueDate: "2026-12-05",
    customerName: "Sample Client",
    currency: "USD",
    lineItems: [{ id: "l1", type: "labor" as const, description: "Service call", quantity: 1, unitPrice: 120, amount: 120 }],
    subtotal: 120,
    total: 120,
    balanceDue: 120
  };
  const pdfWithFooter = await createInvoicePdfBuffer({ invoice: baseInvoice, poweredByVisible: true });
  const pdfWithoutFooter = await createInvoicePdfBuffer({ invoice: baseInvoice, poweredByVisible: false });
  assert.ok(pdfWithFooter.byteLength > 1000);
  assert.ok(pdfWithoutFooter.byteLength > 1000);
  assert.notEqual(pdfWithFooter.byteLength, pdfWithoutFooter.byteLength);
});

test("Loop 0 & 1 390px mobile Playwright: free portal shows UTM viral footer + tracks clicks & referral visits; Pro portal hides footer", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const freePortal = await saveAndCreatePortal("free-owner-mobile-390", "INV-MOB-FREE");
  const proPortal = await saveAndCreatePortal("pro-owner-growth-test", "INV-MOB-PRO");

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const capturedEvents: Array<{ event: string; source?: string }> = [];

  await page.route("**/api/telemetry/revenue-signals", async (route) => {
    const body = route.request().postDataJSON() as { event?: string; source?: string } | null;
    if (body?.event) {
      capturedEvents.push({ event: body.event, source: body.source });
    }
    await route.continue();
  });

  try {
    // 1. Free-tier portal at 390px: both invoice sheet viral footer & portal banner are visible, UTM-tagged, no horizontal overflow.
    await page.goto(`${baseUrl}/portal/${freePortal.invoiceId}/${encodeURIComponent(freePortal.token)}`, {
      waitUntil: "networkidle"
    });
    const sheetFooter = page.getByTestId("notebill-viral-footer");
    const portalBanner = page.getByTestId("notebill-portal-viral-footer");
    await sheetFooter.waitFor({ state: "visible" });
    await portalBanner.waitFor({ state: "visible" });

    const sheetText = (await sheetFooter.textContent()) ?? "";
    assert.ok(sheetText.includes("Sent with"), "sheet footer must include 'Sent with'");
    assert.ok(sheetText.includes("free invoicing for trades"), "sheet footer must include tagline");

    const sheetHref = await sheetFooter.locator("a").getAttribute("href");
    assert.ok(sheetHref && sheetHref.includes("utm_source=notebill_footer"), `expected UTM href, got ${sheetHref}`);

    const overflowFree = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowFree <= 1, `expected <=1px horizontal overflow on 390px free portal, got +${overflowFree}px`);

    // Click portal banner CTA -> emits footer_click and navigates to UTM-tagged /free-invoice-generator -> emits referral_visit.
    await portalBanner.locator("a").click();
    await page.waitForURL(/\/free-invoice-generator\?.*utm_source=notebill_footer/);
    await page.waitForTimeout(250);

    assert.ok(
      capturedEvents.some((e) => e.event === "footer_click"),
      `expected footer_click telemetry event, saw: ${JSON.stringify(capturedEvents)}`
    );
    assert.ok(
      capturedEvents.some((e) => e.event === "referral_visit"),
      `expected referral_visit telemetry event, saw: ${JSON.stringify(capturedEvents)}`
    );

    // 2. Pro-tier portal at 390px: viral footers must be completely hidden.
    await page.goto(`${baseUrl}/portal/${proPortal.invoiceId}/${encodeURIComponent(proPortal.token)}`, {
      waitUntil: "networkidle"
    });
    await page.locator("#notebill-invoice-sheet").waitFor({ state: "visible" });
    assert.equal(await page.getByTestId("notebill-viral-footer").count(), 0, "Pro invoice sheet must hide viral footer");
    assert.equal(await page.getByTestId("notebill-portal-viral-footer").count(), 0, "Pro portal must hide viral banner");

    const overflowPro = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowPro <= 1, `expected <=1px horizontal overflow on 390px pro portal, got +${overflowPro}px`);
  } finally {
    await context.close();
  }
});
