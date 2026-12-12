import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_POSTGRES_URL = "";
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";

const { injectRouteSeoHtml, resolveRouteSeo } = await import("./seo/routeSeo.js");
const { createWorkerHandler } = await import("./workerEdge.js");
const { app } = await import("./server.js");

const SAMPLE_HTML = fs.readFileSync(path.join(process.cwd(), "public", "index.html"), "utf8");
const DUMMY_CTX = {};

test("plumber template serves its heading, guidance and tool link in the initial HTML", async () => {
  const route = "/plumber-invoice-template";
  const asset = { fetch: async () => new Response(SAMPLE_HTML, { headers: { "content-type": "text/html" } }) };
  const worker = createWorkerHandler({ fetch: () => { throw new Error("Unexpected API request"); } });
  const edge = await worker.fetch(new Request(`https://notebill.app${route}/?source=test`), { ASSETS: asset });
  const express = await request(app).get(route).expect(200);
  for (const html of [await edge.text(), express.text]) {
    const body = html.split("<body")[1];
    assert.ok(body.includes("<h1>Free Plumber Invoice &amp; Estimate Template</h1>"), "initial heading");
    assert.ok(body.includes("What should a plumber include on a residential service invoice?"), "initial FAQ");
    assert.ok(body.includes('href="/free-invoice-generator"'), "related tool");
  }
  const other = await request(app).get("/electrician-invoice-template").expect(200);
  assert.ok(!other.text.includes("What should a plumber include on a residential service invoice?"));
});

function escapeAttr(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

test("injectRouteSeoHtml injects route-specific title, meta description, canonical, and OG tags", () => {
  const routes = [
    "/pricing",
    "/free-invoice-generator",
    "/contractor-estimate-template",
    "/materials-markup-calculator",
    "/plumber-invoice-template",
    "/electrician-invoice-template",
    "/landscaper-invoice-template"
  ];

  for (const route of routes) {
    const seo = resolveRouteSeo(route);
    const rendered = injectRouteSeoHtml(SAMPLE_HTML, route);
    const titleHtml = seo.title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const attrTitle = escapeAttr(seo.title);
    const attrDesc = escapeAttr(seo.description);
    assert.ok(rendered.includes(`<title>${titleHtml}</title>`), `${route} missing title`);
    assert.ok(
      rendered.includes(`<meta name="description" content="${attrDesc}" />`),
      `${route} missing description`
    );
    assert.ok(
      rendered.includes(`<link rel="canonical" href="https://notebill.app${seo.canonicalPath}" />`),
      `${route} missing canonical`
    );
    assert.ok(
      rendered.includes(`<meta property="og:title" content="${attrTitle}" />`),
      `${route} missing og:title`
    );
    assert.ok(
      rendered.includes(`<meta property="og:url" content="https://notebill.app${seo.canonicalPath}" />`),
      `${route} missing og:url`
    );
    assert.ok(
      rendered.includes(`<meta name="twitter:title" content="${attrTitle}" />`),
      `${route} missing twitter:title`
    );
  }

  // Ensure "$19/mo" is preserved verbatim without String.replace $1 substitution bugs
  const pricingHtml = injectRouteSeoHtml(SAMPLE_HTML, "/pricing");
  assert.ok(pricingHtml.includes("Free &amp; Pro ($19/mo)"));
});

test("Cloudflare Worker edge handler 301-redirects www.notebill.app to apex before static assets", async () => {
  let assetCalled = false;
  let nodeCalled = false;
  const handler = createWorkerHandler({
    fetch() {
      nodeCalled = true;
      return new Response("node");
    }
  });
  const env = {
    ASSETS: {
      async fetch() {
        assetCalled = true;
        return new Response(SAMPLE_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
      }
    }
  };

  const rootRes = await handler.fetch(new Request("https://www.notebill.app/"), env, DUMMY_CTX);
  assert.equal(rootRes.status, 301);
  assert.equal(rootRes.headers.get("location"), "https://notebill.app/");

  const deepRes = await handler.fetch(
    new Request("https://WWW.Notebill.App/plumber-invoice-template?utm_source=test"),
    env,
    DUMMY_CTX
  );
  assert.equal(deepRes.status, 301);
  assert.equal(deepRes.headers.get("location"), "https://notebill.app/plumber-invoice-template?utm_source=test");

  assert.equal(assetCalled, false);
  assert.equal(nodeCalled, false);
});

test("Cloudflare Worker edge handler injects route SEO HTML on static SPA responses and passes non-HTML assets through", async () => {
  let nodeCalls = 0;
  const handler = createWorkerHandler({
    fetch() {
      nodeCalls++;
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "content-type": "application/json" }
      });
    }
  });
  const env = {
    ASSETS: {
      async fetch(req: Request | string) {
        const reqUrl = new URL(typeof req === "string" ? req : req.url);
        if (reqUrl.pathname === "/llms.txt") {
          return new Response("# NoteBill\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
        }
        return new Response(SAMPLE_HTML, {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8", "content-length": String(SAMPLE_HTML.length) }
        });
      }
    }
  };

  const tradeRes = await handler.fetch(new Request("https://notebill.app/electrician-invoice-template"), env, DUMMY_CTX);
  assert.equal(tradeRes.status, 200);
  const tradeHtml = await tradeRes.text();
  assert.ok(tradeHtml.includes("<title>Free Electrician Invoice &amp; Estimate Template — NoteBill</title>"));
  assert.ok(tradeHtml.includes('<link rel="canonical" href="https://notebill.app/electrician-invoice-template" />'));
  assert.equal(nodeCalls, 0);

  const llmsRes = await handler.fetch(new Request("https://notebill.app/llms.txt"), env, DUMMY_CTX);
  assert.equal(llmsRes.status, 200);
  assert.equal(await llmsRes.text(), "# NoteBill\n");

  const healthRes = await handler.fetch(new Request("https://notebill.app/health"), env, DUMMY_CTX);
  assert.equal(healthRes.status, 200);
  assert.equal(nodeCalls, 1);

  const appHostRes = await handler.fetch(new Request("https://app.notebill.app/pricing"), env, DUMMY_CTX);
  assert.equal(appHostRes.status, 200);
  assert.ok((await appHostRes.text()).includes("($19/mo)"));
});

test("Express SPA server serves route-specific <title>, meta description, and canonical tags", async () => {
  for (const route of [
    "/free-invoice-generator",
    "/contractor-estimate-template",
    "/materials-markup-calculator",
    "/plumber-invoice-template",
    "/electrician-invoice-template",
    "/landscaper-invoice-template"
  ]) {
    const seo = resolveRouteSeo(route);
    const res = await request(app).get(route);
    assert.equal(res.status, 200);
    assert.ok(res.text.includes(`<link rel="canonical" href="https://notebill.app${seo.canonicalPath}" />`));
    assert.ok(!res.text.includes("<title>NoteBill — Dump the Mess."));
  }
});
