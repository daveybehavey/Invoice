import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.INVOICE_REQUIRE_AUTH = "false";
process.env.INVOICE_EMAIL_PROVIDER = "resend";
process.env.RESEND_API_KEY = "re_test_reminder_ui";
process.env.INVOICE_FROM_EMAIL = "billing@notebill.app";
process.env.APP_BASE_URL = "https://app.notebill.app";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-ui-${randomUUID()}.json`);
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";
process.env.INVOICE_DELIVERY_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-del-${randomUUID()}.json`);
process.env.INVOICE_REMINDER_PREFS_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-prefs-${randomUUID()}.json`);
process.env.REVENUE_SIGNALS_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-sig-${randomUUID()}.json`);
process.env.STRIPE_ENTITLEMENTS_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-ent-${randomUUID()}.json`);
process.env.INVOICE_PROVIDER_USAGE_STORE_FILE = path.join(os.tmpdir(), `invoice-rem-usage-${randomUUID()}.json`);

const { app } = await import("./server.js");
const { computeScheduledReminderDates, renderReminderTemplate } = await import(
  "./services/invoiceReminderPrefsStore.js"
);

test("renderReminderTemplate and computeScheduledReminderDates expand placeholders and overdue offsets", () => {
  const rendered = renderReminderTemplate(
    "Hi {{clientName}}, {{invoiceNumber}} ({{amountDue}}) was due {{dueDate}}.",
    {
      clientName: "Sarah Chen",
      invoiceNumber: "INV-2041",
      amountDue: "$485.00",
      dueDate: "2026-12-01"
    }
  );
  assert.equal(rendered, "Hi Sarah Chen, INV-2041 ($485.00) was due 2026-12-01.");

  const dates = computeScheduledReminderDates("2026-12-01", [14, 3, 7]);
  assert.deepEqual(dates, [
    { dayOffset: 3, dateIso: "2026-12-04" },
    { dayOffset: 7, dateIso: "2026-12-08" },
    { dayOffset: 14, dateIso: "2026-12-15" }
  ]);
});

test("GET/PUT /api/invoices/:id/reminders persists schedule & template and POST send-reminder sends custom template and records history", async () => {
  const sentBodies: Array<{ text?: string; html?: string }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    const reqUrl = String(input);
    if (reqUrl.includes("/domains")) {
      return new Response(JSON.stringify({ data: [{ name: "notebill.app", status: "verified" }] }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    const parsed = JSON.parse(String(init?.body ?? "{}")) as { text?: string; html?: string };
    sentBodies.push(parsed);
    return new Response(JSON.stringify({ id: `msg_${randomUUID()}` }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  }) as typeof fetch;

  try {
    const ownerHeader = { "x-invoice-user-id": `owner-${randomUUID()}` };
    const saveRes = await request(app)
      .post("/api/invoices/save")
      .set(ownerHeader)
      .send({
        confirmSave: true,
        sourceType: "text_input",
        invoiceData: {
          structuredInvoice: { customerName: "Sarah Chen", workSessions: [], materials: [] },
          finishedInvoice: {
            documentType: "invoice",
            invoiceNumber: "INV-3001",
            issueDate: "2026-12-01",
            dueDate: "2026-12-05",
            customerName: "Sarah Chen",
            currency: "USD",
            lineItems: [
              { id: "l1", type: "labor", description: "Plumbing labor", quantity: 1, unitPrice: 500, amount: 500 }
            ],
            subtotal: 500,
            taxAmount: 0,
            total: 500,
            balanceDue: 500
          }
        }
      });
    assert.equal(saveRes.status, 200);
    const invoiceId = saveRes.body.invoice.invoiceId;

    const sendInitial = await request(app)
      .post(`/api/invoices/${invoiceId}/send`)
      .set(ownerHeader)
      .send({ recipientEmail: "client@example.com" });
    assert.equal(sendInitial.status, 200);
    const initialClaimId = sendInitial.body.delivery.blockingClaim?.claimId as string;
    assert.ok(initialClaimId);

    // Release awaiting_resolution claim under §C so reminder dispatch is unblocked
    const releaseRes = await request(app)
      .post(`/api/invoices/${invoiceId}/delivery/claims/${initialClaimId}/release`)
      .set(ownerHeader)
      .send({ reason: "Confirmed delivered for reminder UI test." });
    assert.equal(releaseRes.status, 200);

    const initialRem = await request(app).get(`/api/invoices/${invoiceId}/reminders`).set(ownerHeader);
    assert.equal(initialRem.status, 200);
    assert.deepEqual(initialRem.body.prefs.scheduleDays, [3, 7, 14]);
    assert.equal(initialRem.body.scheduledDates.length, 3);
    assert.equal(initialRem.body.history.length, 0);

    const putRem = await request(app)
      .put(`/api/invoices/${invoiceId}/reminders`)
      .set(ownerHeader)
      .send({
        enabled: true,
        scheduleDays: [3, 7, 14, 30],
        templateTone: "custom",
        customTemplate: "Hello {{clientName}}, friendly nudge on {{invoiceNumber}}."
      });
    assert.equal(putRem.status, 200);
    assert.deepEqual(putRem.body.prefs.scheduleDays, [3, 7, 14, 30]);
    assert.equal(putRem.body.scheduledDates.length, 4);

    const customMsg = "Hello Sarah Chen, friendly nudge on INV-3001.";
    // Seed a legacy row AFTER the initial delivery so a genuine recipient and
    // released claim exist. A blocked reminder must never reach the provider.
    const storePath = process.env.INVOICE_STORE_FILE!;
    const originalCollection = fs.readFileSync(storePath, "utf8");
    try {
      for (const missing of [["balanceDue", "total"], ["currency"]]) {
        const collection = JSON.parse(originalCollection);
        const record = collection.invoices.find((item: { invoiceId: string }) => item.invoiceId === invoiceId);
        for (const field of missing) delete record.invoiceData.finishedInvoice[field];
        fs.writeFileSync(storePath, JSON.stringify(collection));
        const rejected = await request(app).post(`/api/invoices/${invoiceId}/send-reminder`)
          .set(ownerHeader).send({ customMessage: customMsg });
        assert.equal(rejected.status, 400);
        assert.match(rejected.body.error, /verified positive invoice balance and currency/);
        assert.equal(sentBodies.length, 1);
      }
    } finally {
      fs.writeFileSync(storePath, originalCollection);
    }
    for (const expectedMoney of [{ currency: "CAD", balance: 500 }, { currency: "USD", balance: 300 }]) {
      const stale = await request(app).post(`/api/invoices/${invoiceId}/send-reminder`)
        .set(ownerHeader).send({ customMessage: customMsg, expectedMoney });
      assert.equal(stale.status, 400);
      assert.match(stale.body.error, /changed since the reminder preview/);
      assert.equal(sentBodies.length, 1);
    }
    const remindNow = await request(app)
      .post(`/api/invoices/${invoiceId}/send-reminder`)
      .set(ownerHeader)
      .send({ customMessage: customMsg, expectedMoney: { currency: "USD", balance: 500 } });
    assert.equal(remindNow.status, 200);
    assert.equal(sentBodies.length, 2);
    assert.ok((sentBodies[1].text ?? "").includes(customMsg));
    assert.ok((sentBodies[1].html ?? "").includes(customMsg));
    assert.match(sentBodies[1].text ?? "", /\$500\.00/);

    const afterRem = await request(app).get(`/api/invoices/${invoiceId}/reminders`).set(ownerHeader);
    assert.equal(afterRem.status, 200);
    assert.equal(afterRem.body.history.length, 1);
    assert.equal(afterRem.body.history[0].recipientEmail, "client@example.com");
    assert.equal(afterRem.body.history[0].outcomeKind, "accepted");

    const listRes = await request(app).get("/api/invoices").set(ownerHeader);
    assert.equal(listRes.status, 200);
    const listed = listRes.body.invoices.find((i: { invoiceId: string }) => i.invoiceId === invoiceId);
    assert.equal(listed.delivery.reminderCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("JobsPage and PaymentReminderDrawer wire Remind Now, 3/7/14 schedule, editable templates, and reminder history", () => {
  const root = process.cwd();
  const jobsSrc = fs.readFileSync(path.join(root, "web/src/pages/JobsPage.tsx"), "utf8");
  const drawerSrc = fs.readFileSync(path.join(root, "web/src/components/PaymentReminderDrawer.tsx"), "utf8");

  assert.match(jobsSrc, /PaymentReminderDrawer/);
  assert.match(jobsSrc, /Remind Now/);
  assert.match(drawerSrc, /Overdue Reminder Schedule/);
  assert.match(drawerSrc, /Reminder Message Template/);
  assert.match(drawerSrc, /Reminder History/);
  assert.match(drawerSrc, /Remind Now/);
});
