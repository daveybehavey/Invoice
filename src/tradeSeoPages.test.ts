import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_POSTGRES_URL = "";
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";

const { app } = await import("./server.js");

const TRADE_ROUTES = [
  "/plumber-invoice-template",
  "/electrician-invoice-template",
  "/landscaper-invoice-template"
] as const;

test("trade SEO landing pages serve 200 V3 HTML and appear in sitemap.xml and llms.txt", async () => {
  for (const route of TRADE_ROUTES) {
    const res = await request(app).get(route);
    assert.equal(res.status, 200, `${route} should return 200`);
    assert.match(res.headers["content-type"] ?? "", /text\/html/);
    assert.ok(res.text.includes("/v3/assets/"), `${route} must serve V3 assets`);
  }

  const sitemap = await request(app).get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  const llms = await request(app).get("/llms.txt");
  assert.equal(llms.status, 200);

  for (const route of TRADE_ROUTES) {
    assert.ok(sitemap.text.includes(`https://notebill.app${route}`), `sitemap.xml missing ${route}`);
    assert.ok(llms.text.includes(`https://notebill.app${route}`), `llms.txt missing ${route}`);
  }
});

test("trade SEO pages define unique route metadata, JSON-LD schema, and cross-tool internal links", () => {
  const root = process.cwd();
  const seoSrc = fs.readFileSync(path.join(root, "src/seo/routeSeo.ts"), "utf8");
  const webSeoSrc = fs.readFileSync(path.join(root, "web/src/lib/seo.ts"), "utf8");
  const tradeSrc = fs.readFileSync(path.join(root, "web/src/pages/TradeInvoicePages.tsx"), "utf8");
  const toolSrc = fs.readFileSync(path.join(root, "web/src/pages/ToolPages.tsx"), "utf8");

  assert.match(webSeoSrc, /routeSeo/);
  for (const route of TRADE_ROUTES) {
    assert.ok(seoSrc.includes(`"${route}"`), `routeSeo.ts missing ${route}`);
    assert.ok(toolSrc.includes(`to="${route}"`), `ToolPages.tsx missing internal link to ${route}`);
  }

  assert.match(tradeSrc, /application\/ld\+json/);
  assert.match(tradeSrc, /"SoftwareApplication"/);
  assert.match(tradeSrc, /"FAQPage"/);
  assert.match(tradeSrc, /PlumberInvoiceTemplatePage/);
  assert.match(tradeSrc, /ElectricianInvoiceTemplatePage/);
  assert.match(tradeSrc, /LandscaperInvoiceTemplatePage/);
});
