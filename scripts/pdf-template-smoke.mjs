// Run from a disposable checkout after building web/vite.config.ts.
// No API server or credentials. Routes and print dialog are simulated.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import parse from "pdf-parse/lib/pdf-parse.js";

const html = readFileSync("public/v3/index.html");
const origin = "https://qa.invalid";
const sample = await PDFDocument.create();
sample.addPage().drawText("Synthetic control");
const valid = Buffer.from(await sample.save({ useObjectStreams: false }));
const cases = [
  ["valid", valid], ["HTML", Buffer.from("<html>error</html>")],
  ["empty", Buffer.alloc(0)], ["header", Buffer.from("%PDF-")],
  ["truncated", valid.subarray(0, -4)], ["500", valid]
];

async function verify(page, path) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  let fixture, posts = 0;
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === path) return route.fulfill({ contentType: "text/html", body: html });
    if (/^\/v3\/assets\/[\w.-]+\.(js|css)$/.test(url.pathname)) {
      return route.fulfill({ path: "public" + url.pathname });
    }
    if (url.pathname === "/api/invoices/export-pdf" && request.method() === "POST") {
      posts++;
      return route.fulfill({
        status: fixture[0] === "500" ? 500 : 200,
        contentType: "application/pdf", body: fixture[1]
      });
    }
    return route.fulfill({ status: 404, body: "{}" });
  });
  await page.addInitScript(() => { window.print = () => console.log("QA_PRINT"); });
  await page.goto(origin + path);
  const events = [];
  page.on("download", download => events.push(download));
  page.on("console", message => {
    if (message.text() === "QA_PRINT") events.push("print");
  });
  const button = page.getByRole("button", { name: "Download Free PDF" });
  for (fixture of cases) {
    const index = posts;
    await button.click();
    await assertEventually(() => events.length > index);
    assert.equal(posts, index + 1);
    assert.equal(events.length, posts);
    const event = events[index];
    if (fixture[0] === "valid") {
      assert.notEqual(event, "print");
      assert.deepEqual(readFileSync(await event.path()), valid);
      await event.delete();
    } else {
      assert.equal(typeof event, "string", fixture[0] + " must fall back to print");
    }
  }
  await page.emulateMedia({ media: "print" });
  const sheet = page.locator("#notebill-invoice-sheet");
  const text = await sheet.innerText();
  assert(text.length > 100);
  assert.equal((await page.locator("body").innerText()).replace(/\s/g, ""), text.replace(/\s/g, ""));
  const short = await page.pdf({ format: "Letter" });
  assert.equal((await PDFDocument.load(short)).getPageCount(), 1);
  await page.emulateMedia({ media: "screen" });
  const labels = Array.from({ length: 60 }, (_, i) => "Fixture" + String(i + 1).padStart(3, "0"));
  await page.locator("textarea").first().fill("Client: QA Example\n" + labels.map(s => s + " $10.00").join("\n"));
  await page.emulateMedia({ media: "print" });
  await sheet.locator("tbody tr").nth(59).waitFor();
  for (const format of ["Letter", "A4"]) {
    const result = await parse(await page.pdf({ format, printBackground: true }));
    const content = result.text.replace(/\s/g, "");
    assert(result.numpages > 1);
    for (const label of labels) assert.equal(content.split(label).length - 1, 1, label);
    assert.match(content, /Total\$600\.00/);
    assert.doesNotMatch(content, /DownloadFreePDF|FrequentlyAsked|Jobnotes/i);
    console.log(path, format, result.numpages, "pages, all 60 lines and total present");
  }
  assert.equal(events.length, cases.length);
  assert.deepEqual(errors, []);
}

async function assertEventually(predicate) {
  const deadline = Date.now() + 10000;
  while (!predicate()) {
    assert(Date.now() < deadline, "Missing print or download");
    await new Promise(resolve => setTimeout(resolve, 25));
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--disable-gpu"] });
try {
  for (const path of ["/plumber-invoice-template", "/free-invoice-generator"]) {
    const page = await browser.newPage({ serviceWorkers: "block", acceptDownloads: true });
    await verify(page, path);
    await page.close();
  }
} finally {
  await browser.close();
}
