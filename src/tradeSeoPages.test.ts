import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_POSTGRES_URL = "";
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";

const { TRADE_CATALOG_LIST, TRADE_ROUTE_PATHS } = await import("./seo/tradeCatalog.js");
const { resolveRouteSeo } = await import("./seo/routeSeo.js");
const { app } = await import("./server.js");

test("each public trade template serves its own body and the sitemap lists the canonical support URL", async () => {
  const escaped = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  for (const trade of TRADE_CATALOG_LIST) {
    const { text } = await request(app).get(trade.path).expect(200);
    assert.ok(text.includes(`<h1>${escaped(trade.h1)}</h1>`), `missing initial heading on ${trade.path}`);
    assert.ok(text.includes(escaped(trade.lead)));
    for (const faq of trade.faqs) {
      assert.ok(text.includes(escaped(faq.q)) && text.includes(escaped(faq.a)));
    }
  }
  const { text: sitemap } = await request(app).get("/sitemap.xml").expect(200);
  assert.ok(sitemap.includes("<loc>https://notebill.app/support</loc>"));
  assert.ok(!sitemap.includes("<loc>https://notebill.app/help</loc>"));
  for (const path of ["/", "/help", "/support", "/pricing", "/create"]) {
    const { text } = await request(app).get(path).expect(200);
    for (const trade of TRADE_CATALOG_LIST) {
      assert.ok(!text.includes(`<h1>${escaped(trade.h1)}</h1>`), `unexpected trade heading on ${path}`);
    }
  }
});

test("all 13 trade SEO landing pages serve 200 V3 HTML with unique meta tags and appear in sitemap.xml and llms.txt", async () => {
  assert.equal(TRADE_CATALOG_LIST.length, 13);

  const seenTitles = new Set<string>();
  const seenCanonicals = new Set<string>();

  for (const route of TRADE_ROUTE_PATHS) {
    const res = await request(app).get(route);
    assert.equal(res.status, 200, `${route} should return 200`);
    assert.match(res.headers["content-type"] ?? "", /text\/html/);
    assert.ok(res.text.includes("/v3/assets/"), `${route} must serve V3 assets`);

    const seo = resolveRouteSeo(route);
    assert.ok(!seenTitles.has(seo.title), `duplicate SEO title on ${route}`);
    assert.ok(!seenCanonicals.has(seo.canonicalPath), `duplicate canonical on ${route}`);
    seenTitles.add(seo.title);
    seenCanonicals.add(seo.canonicalPath);

    assert.ok(
      res.text.includes(`<link rel="canonical" href="https://notebill.app${route}" />`),
      `${route} HTML missing canonical tag`
    );
  }

  const sitemap = await request(app).get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  const llms = await request(app).get("/llms.txt");
  assert.equal(llms.status, 200);

  for (const route of TRADE_ROUTE_PATHS) {
    assert.ok(sitemap.text.includes(`https://notebill.app${route}`), `sitemap.xml missing ${route}`);
    assert.ok(llms.text.includes(`https://notebill.app${route}`), `llms.txt missing ${route}`);
  }
});

test("trade SEO catalog defines unique copy, presets, JSON-LD schema, and cross-tool internal links", () => {
  const root = process.cwd();
  const tradeSrc = fs.readFileSync(path.join(root, "web/src/pages/TradeInvoicePages.tsx"), "utf8");
  const toolSrc = fs.readFileSync(path.join(root, "web/src/pages/ToolPages.tsx"), "utf8");
  const appSrc = fs.readFileSync(path.join(root, "web/src/App.tsx"), "utf8");

  assert.match(tradeSrc, /application\/ld\+json/);
  assert.match(tradeSrc, /"SoftwareApplication"/);
  assert.match(tradeSrc, /"FAQPage"/);
  assert.match(tradeSrc, /TRADE_CATALOG_LIST/);
  assert.match(tradeSrc, /PlumberInvoiceTemplatePage/);
  assert.match(tradeSrc, /ElectricianInvoiceTemplatePage/);
  assert.match(tradeSrc, /LandscaperInvoiceTemplatePage/);
  assert.match(toolSrc, /TRADE_CATALOG_LIST/);
  assert.match(appSrc, /TRADE_CATALOG_LIST/);

  const seenH1 = new Set<string>();
  const seenNotes = new Set<string>();
  for (const trade of TRADE_CATALOG_LIST) {
    assert.ok(!seenH1.has(trade.h1), `duplicate H1 for ${trade.slug}`);
    seenH1.add(trade.h1);
    assert.equal(trade.presets.length, 3, `${trade.slug} should have 3 presets`);
    assert.equal(trade.billingChecklist.length, 3, `${trade.slug} should have 3 checklist items`);
    assert.equal(trade.faqs.length, 3, `${trade.slug} should have 3 FAQs`);
    for (const preset of trade.presets) {
      assert.ok(!seenNotes.has(preset.notes), `duplicate preset notes in ${trade.slug}:${preset.id}`);
      seenNotes.add(preset.notes);
    }
  }
});
