import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright";

// Exercise the real drawer against an intercepted synthetic API. No network or email.
const bundle = await build({
  stdin: {
    contents: `import React from "react";
      import { createRoot } from "react-dom/client";
      import { PaymentReminderDrawer } from "./web/src/components/PaymentReminderDrawer";
      const root = createRoot(document.getElementById("root"));
      window.openInvoice = (invoiceId, list, profileCurrency) => root.render(
        <PaymentReminderDrawer key={invoiceId} invoice={{ invoiceId, status: "sent", ...list }}
          currency={profileCurrency} onClose={() => {}} onReminderSent={() => {}} showToast={() => {}} />
      );`,
    resolveDir: process.cwd(),
    loader: "tsx"
  },
  bundle: true, write: false, jsx: "automatic"
});
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
try {
  const page = await browser.newPage();
  const invoices = new Map();
  const sent = [];
  const prefs = { enabled: true, scheduleDays: [3], templateTone: "custom", customTemplate: "Pay {{amountDue}}" };
  const state = { prefs, scheduledDates: [], history: [] };
  let resolveSlow;
  const slow = new Promise((resolve) => { resolveSlow = resolve; });
  await page.route("**/*", async (route) => {
    const { pathname, origin } = new URL(route.request().url());
    assert.equal(origin, "http://synthetic.test");
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
    const [, , , id, action] = pathname.split("/");
    if (action === "reminders") return route.fulfill({ json: state });
    if (action === "send-reminder") {
      sent.push({ id, ...route.request().postDataJSON() });
      return route.fulfill({ json: { mode: "synthetic" } });
    }
    if (id === "slow") await slow;
    if (id === "error") return route.fulfill({ status: 503, json: { error: "Offline" } });
    assert.ok(invoices.has(id));
    return route.fulfill({ json: { invoice: { invoiceId: id, status: "sent", invoiceData: { finishedInvoice: invoices.get(id) } } } });
  });
  await page.goto("http://synthetic.test/");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const button = page.getByRole("button", { name: "Remind Now" });
  async function open(id, finished, profileCurrency) {
    invoices.set(id, finished);
    await page.evaluate(([id, finished, currency]) => window.openInvoice(id, finished, currency), [id, finished, profileCurrency]);
  }
  for (const [id, currency, profile, amount, expected] of [
    ["usd", "USD", "CAD", 100, "$100.00"], ["cad", "CAD", "USD", 17, "CA$17.00"]
  ]) {
    await open(id, { currency, balanceDue: amount, total: 999 }, profile);
    await button.waitFor();
    await button.click();
    await page.waitForFunction(() => !document.body.textContent.includes("Sending..."));
    assert.deepEqual(sent.at(-1), { id, customMessage: "Pay " + expected, expectedMoney: { currency, balance: amount } });
  }
  for (const [id, finished, balance] of [
    ["zero", { currency: "USD", balanceDue: 0, total: 99 }, "$0.00"],
    ["missing", { currency: "USD" }, "unavailable"],
    ["invalid", { currency: "US!", balanceDue: 12 }, "unavailable"],
    ["no-currency", { balanceDue: 12 }, "unavailable"],
    ["error", { currency: "USD", balanceDue: 5 }, "unavailable"]
  ]) {
    await open(id, finished, "CAD");
    await page.getByText(balance, { exact: false }).first().waitFor();
    assert.ok(await button.count() === 0 || await button.isDisabled());
  }
  await open("slow", { currency: "CAD", balanceDue: 92 }, "USD");
  assert.ok(await button.count() === 0 || await button.isDisabled());
  await open("last", { currency: "USD", balanceDue: 21 }, "CAD");
  await page.getByText("Pay $21.00", { exact: true }).waitFor();
  resolveSlow();
  await button.click();
  await page.waitForFunction(() => !document.body.textContent.includes("Sending..."));
  assert.deepEqual(sent.at(-1), { id: "last", customMessage: "Pay $21.00", expectedMoney: { currency: "USD", balance: 21 } });
  assert.equal(sent.length, 3);
  console.log("Reminder drawer passed 8 synthetic cases including request payloads, errors and invoice switching.");
} finally {
  await browser.close();
}
