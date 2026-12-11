import assert from "node:assert/strict";
import { test } from "node:test";
import { SavedInvoiceSchema } from "../models/invoice.js";
import { getReminderMoney } from "./reminderMoney.js";

test("legacy saved records with absent currency stay unknown on every read", () => {
  const row = SavedInvoiceSchema.parse({
    invoiceId: "0fc39c54-26e6-40ba-9950-f180fe59ff66", ownerId: "synthetic",
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    status: "sent", sourceType: "text_input",
    invoiceData: {
      structuredInvoice: { workSessions: [], materials: [] },
      finishedInvoice: { lineItems: [{ description: "Synthetic service", amount: 12 }], balanceDue: 12 }
    }
  });
  assert.equal(getReminderMoney(row.invoiceData.finishedInvoice), null);
  assert.equal(getReminderMoney(SavedInvoiceSchema.parse(row).invoiceData.finishedInvoice), null);
});

test("only use a legacy total as the balance with no recorded payments", () => {
  assert.deepEqual(getReminderMoney({ total: 10, currency: "cad" }), { currency: "CAD", balance: 10 });
  assert.equal(getReminderMoney({ total: 10, currency: "CAD", paymentRecords: [{}] }), null);
  assert.deepEqual(getReminderMoney({ balanceDue: 0, total: 10, currency: "USD" }), { currency: "USD", balance: 0 });
  for (const balanceDue of [undefined, NaN, Infinity, -1, "0"]) {
    assert.equal(getReminderMoney({ currency: "USD", balanceDue }), null);
  }
});
