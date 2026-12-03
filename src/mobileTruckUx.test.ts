import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { chromium, type Browser } from "playwright";
import request from "supertest";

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

test("390px mobile truck UX: routes serve V3 shell and source wires sticky shortcuts + >=44px touch targets", async () => {
  for (const route of ["/create", "/jobs"]) {
    const res = await request(app).get(route);
    assert.equal(res.status, 200);
    assert.ok(res.text.includes("/v3/assets/"), `${route} must serve V3 assets`);
  }

  const root = process.cwd();
  const appShell = fs.readFileSync(path.join(root, "web/src/components/AppShell.tsx"), "utf8");
  assert.match(appShell, /data-testid="mobile-truck-nav"/);
  assert.match(appShell, /data-testid="mobile-shortcut-new-invoice"/);
  assert.match(appShell, /data-testid="mobile-shortcut-payments"/);
  assert.match(appShell, /to="\/jobs\?filter=sent"/);

  const createPage = fs.readFileSync(path.join(root, "web/src/pages/CreatePage.tsx"), "utf8");
  assert.match(createPage, /data-testid="mobile-sticky-action-bar"/);
  assert.match(createPage, /data-testid="mobile-sticky-save"/);
  assert.match(createPage, /data-testid="mobile-sticky-send"/);
  assert.match(createPage, /max-h-\[90vh\]/);
});

test("390px mobile truck UX (Playwright): zero horizontal overflow, >=44px touch targets, sticky action bar & quick shortcuts", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(`${baseUrl}/create`, { waitUntil: "networkidle" });

    // Zero horizontal overflow at 390px on Notes tab
    const overflowNotes = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflowNotes <= 1, `expected no horizontal overflow on /create Notes tab, got +${overflowNotes}px`);

    // Verify mobile sticky action bar & mobile bottom quick shortcuts are visible and >=44px tall
    const stickyBar = page.getByTestId("mobile-sticky-action-bar");
    const mobileNav = page.getByTestId("mobile-truck-nav");
    const newInvoiceBtn = page.getByTestId("mobile-shortcut-new-invoice");
    const paymentsLink = page.getByTestId("mobile-shortcut-payments");
    const stickySave = page.getByTestId("mobile-sticky-save");
    const stickySend = page.getByTestId("mobile-sticky-send");
    const notesTab = page.getByTestId("mobile-tab-notes");
    const previewTab = page.getByTestId("mobile-tab-preview");

    for (const [label, locator] of [
      ["mobile-sticky-action-bar", stickyBar],
      ["mobile-truck-nav", mobileNav],
      ["mobile-shortcut-new-invoice", newInvoiceBtn],
      ["mobile-shortcut-payments", paymentsLink],
      ["mobile-sticky-save", stickySave],
      ["mobile-sticky-send", stickySend],
      ["mobile-tab-notes", notesTab],
      ["mobile-tab-preview", previewTab]
    ] as const) {
      await locator.waitFor({ state: "visible" });
      const box = await locator.boundingBox();
      assert.ok(box, `expected bounding box for ${label}`);
      assert.ok(box.height >= 44, `expected ${label} height >= 44px, got ${box.height}px`);
    }

    // Verify sticky bar sits cleanly above mobile nav (no overlap)
    const stickyBox = (await stickyBar.boundingBox())!;
    const navBox = (await mobileNav.boundingBox())!;
    assert.ok(
      stickyBox.y + stickyBox.height <= navBox.y + 1,
      `sticky action bar (${stickyBox.y + stickyBox.height}) should not overlap mobile nav (${navBox.y})`
    );

    // Switch to Live Invoice preview tab and verify zero horizontal overflow at 390px
    await previewTab.click();
    const overflowPreview = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflowPreview <= 1, `expected no horizontal overflow on Preview tab, got +${overflowPreview}px`);

    // Payments shortcut routes directly to /jobs?filter=sent with zero horizontal overflow
    await paymentsLink.click();
    await page.waitForURL(/\/jobs\?filter=sent/);
    const overflowJobs = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflowJobs <= 1, `expected no horizontal overflow on /jobs?filter=sent, got +${overflowJobs}px`);

    // New Invoice shortcut returns to /create cleanly
    await newInvoiceBtn.click();
    await page.waitForURL(/\/create/);
  } finally {
    await context.close();
  }
});
