import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, PDFName } from "pdf-lib";
import { isInvoicePdf } from "../../web/src/lib/isInvoicePdf.js";

test("accept generated invoices with either PDF index format and trailing whitespace", async () => {
  for (const useObjectStreams of [true, false]) {
    const doc = await PDFDocument.create();
    doc.addPage().drawText("First");
    doc.addPage().drawText("Second");
    const bytes = await doc.save({ useObjectStreams });
    assert.equal(await isInvoicePdf(new Blob([new Uint8Array(bytes), "\r\n "])), true);
    const cr = new Uint8Array(bytes);
    assert.equal(cr[8], 10);
    cr[8] = 13;
    assert.equal(await isInvoicePdf(new Blob([cr])), true);
    const footer = Buffer.from(bytes).lastIndexOf("startxref") - 1;
    assert.equal(cr[footer], 10);
    cr[footer] = 13;
    assert.equal(await isInvoicePdf(new Blob([cr])), true);
  }
});

test("reject incomplete downloads even with a credible header and footer", async () => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("Test");
  const bytes = Buffer.from(await doc.save({ useObjectStreams: false }));
  const offset = bytes.indexOf("xref\n");
  assert.ok(offset > 0);
  const broken = [
    new Blob([]),
    new Blob(["<html>error</html>"]),
    new Blob(["%PDF-"]),
    new Blob([new Uint8Array(bytes.subarray(0, -8))]),
    new Blob([new Uint8Array(bytes), "<html>error</html>"]),
    new Blob([new Uint8Array(bytes.subarray(0, offset + 9)), "\nstartxref\n" + offset + "\n%%EOF\n"]),
    new Blob(["%PDF-1.7\n1 0 obj\n<< /Type /XRef >>\nstartxref\n9\n%%EOF\n"]),
  ];
  for (const blob of broken) assert.equal(await isInvoicePdf(blob), false);
});

test("every page must have content", async () => {
  const doc = await PDFDocument.create();
  const check = async () => isInvoicePdf(new Blob([new Uint8Array(await doc.save({ addDefaultPage: false }))]));
  assert.equal(await check(), false);
  doc.addPage().drawText("First");
  const page = doc.addPage();
  assert.equal(await check(), false);
  page.drawText("Second");
  assert.equal(await check(), true);
  page.node.delete(PDFName.of("Contents"));
  assert.equal(await check(), false);
});

test("reject damaged second-page instructions even when the page tree and file ending are intact", async () => {
  for (const useObjectStreams of [false, true]) {
    const doc = await PDFDocument.create();
    doc.addPage().drawText("INVOICE 123");
    doc.addPage().drawText("Total CAD 250.00");
    const bytes = Buffer.from(await doc.save({ useObjectStreams }));
    const marker = "\nstream\n";
    const first = bytes.indexOf(marker);
    const second = bytes.indexOf(marker, first + marker.length);
    const start = second + marker.length;
    const end = bytes.indexOf("\nendstream", start);
    assert.ok(first > 0 && second > first && end > start);
    const check = (data: Buffer) => isInvoicePdf(new Blob([new Uint8Array(data)]));
    assert.equal(await check(bytes), true);
    for (const index of [start, end - 1]) {
      const broken = Buffer.from(bytes);
      broken[index] ^= 1;
      assert.equal(await check(broken), false, "corrupt compressed header or checksum");
    }
  }
});
