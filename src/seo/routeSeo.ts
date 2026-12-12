import { TRADE_CATALOG_LIST } from "./tradeCatalog.js";

export interface RouteSeoEntry {
  title: string;
  description: string;
  canonicalPath: string;
}

export const DEFAULT_ROUTE_SEO: RouteSeoEntry = {
  title: "NoteBill — Dump the Mess. Get Paid Before You Leave the Driveway.",
  description:
    "Turn rough job notes, voice memos, or receipts into crisp, itemized invoices and quotes in seconds — with zero silent price assumptions.",
  canonicalPath: "/"
};

const TRADE_ROUTE_SEO: Array<[string, RouteSeoEntry]> = TRADE_CATALOG_LIST.map((trade) => [
  trade.path,
  {
    title: trade.seoTitle,
    description: trade.seoDescription,
    canonicalPath: trade.path
  }
]);

export const ROUTE_SEO: Array<[string, RouteSeoEntry]> = [
  ["/", DEFAULT_ROUTE_SEO],
  [
    "/pricing",
    {
      title: "Pricing — NoteBill Free & Pro ($19/mo)",
      description:
        "Start drafting and exporting PDF invoices free. Upgrade to NoteBill Pro for unlimited cloud saves, client quote e-signatures, photo proof, and automated follow-ups.",
      canonicalPath: "/pricing"
    }
  ],
  [
    "/free-invoice-generator",
    {
      title: "Free Contractor & Freelancer Invoice Generator — NoteBill",
      description:
        "Paste rough job notes or pick a trade preset to generate and download a clean itemized PDF invoice right in your browser — no signup required.",
      canonicalPath: "/free-invoice-generator"
    }
  ],
  [
    "/contractor-estimate-template",
    {
      title: "Free Contractor Estimate & Good/Better/Best Quote Template — NoteBill",
      description:
        "Build clear Good / Better / Best contractor estimates with deposit requests and download a PDF or send for 1-tap client e-signature.",
      canonicalPath: "/contractor-estimate-template"
    }
  ],
  [
    "/materials-markup-calculator",
    {
      title: "Materials Markup vs. Profit Margin Calculator for Trades — NoteBill",
      description:
        "Calculate exact parts selling price, gross materials profit, margin vs. markup percentage, and push itemized labor & parts straight into an invoice.",
      canonicalPath: "/materials-markup-calculator"
    }
  ],
  ...TRADE_ROUTE_SEO,
  [
    "/create",
    {
      title: "Workbench — Create Invoice or Quote | NoteBill",
      description:
        "Turn rough notes, job timers, quick-bundles, and job-site photos into ready-to-send invoices and quotes.",
      canonicalPath: "/create"
    }
  ],
  [
    "/jobs",
    {
      title: "Jobs, Unbilled Notes & Scratchpad — NoteBill",
      description:
        "Track sent, overdue, and paid invoices alongside your unbilled field scratchpad notes and tax-time CSV export.",
      canonicalPath: "/jobs"
    }
  ],
  [
    "/brand",
    {
      title: "Brand, Payment Methods & Defaults — NoteBill",
      description:
        "Configure your business logo, accepted payment methods, default invoice theme, Google Review link, and saved client memory.",
      canonicalPath: "/brand"
    }
  ],
  [
    "/terms",
    {
      title: "Terms of Service — NoteBill",
      description: "Read, download, or print NoteBill Terms of Service and versioned subscription disclosures.",
      canonicalPath: "/terms"
    }
  ],
  [
    "/privacy",
    {
      title: "Privacy Policy — NoteBill",
      description: "Read NoteBill's Privacy Policy covering invoice records, client data, and local device storage.",
      canonicalPath: "/privacy"
    }
  ],
  [
    "/support",
    {
      title: "Support — NoteBill",
      description: "Contact NoteBill support for help with invoices, quotes, exports, or billing.",
      canonicalPath: "/support"
    }
  ]
];

const ROUTE_SEO_MAP = new Map<string, RouteSeoEntry>(ROUTE_SEO);

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === "/") return "/";
  return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
}

/**
 * Resolves route-specific SEO metadata for any NoteBill SPA route.
 */
export function resolveRouteSeo(pathname: string): RouteSeoEntry {
  const normalized = normalizePathname(pathname);
  const exact = ROUTE_SEO_MAP.get(normalized);
  if (exact) return exact;
  if (normalized === "/ai-intake" || normalized === "/manual" || normalized === "/import") {
    return ROUTE_SEO_MAP.get("/create") ?? DEFAULT_ROUTE_SEO;
  }
  if (normalized === "/invoices" || normalized === "/scratchpad" || normalized === "/dashboard" || normalized === "/clients") {
    return ROUTE_SEO_MAP.get("/jobs") ?? DEFAULT_ROUTE_SEO;
  }
  if (normalized.startsWith("/settings")) {
    return ROUTE_SEO_MAP.get("/brand") ?? DEFAULT_ROUTE_SEO;
  }
  if (normalized === "/help" || normalized === "/feedback") {
    return ROUTE_SEO_MAP.get("/support") ?? DEFAULT_ROUTE_SEO;
  }
  return DEFAULT_ROUTE_SEO;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function replaceOrInsertHeadTag(html: string, pattern: RegExp, tag: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, () => tag);
  }
  return html.replace(/<\/head>/i, () => `  ${tag}\n  </head>`);
}

/**
 * Injects route-specific <title>, meta description, canonical link, and OG/Twitter
 * tags into the SPA HTML shell so crawlers and social scrapers receive accurate
 * per-route metadata without waiting for client-side React hydration.
 */
export function injectRouteSeoHtml(html: string, pathname: string): string {
  const seo = resolveRouteSeo(pathname);
  const canonicalHref = `https://notebill.app${seo.canonicalPath === "/" ? "/" : seo.canonicalPath}`;
  const escapedTitle = escapeHtmlText(seo.title);
  const escapedAttrTitle = escapeHtmlAttr(seo.title);
  const escapedAttrDesc = escapeHtmlAttr(seo.description);
  const escapedCanonical = escapeHtmlAttr(canonicalHref);

  let nextHtml = replaceOrInsertHeadTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bname=["']description["'])[^>]*>/i,
    `<meta name="description" content="${escapedAttrDesc}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i,
    `<link rel="canonical" href="${escapedCanonical}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bproperty=["']og:title["'])[^>]*>/i,
    `<meta property="og:title" content="${escapedAttrTitle}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bproperty=["']og:description["'])[^>]*>/i,
    `<meta property="og:description" content="${escapedAttrDesc}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bproperty=["']og:url["'])[^>]*>/i,
    `<meta property="og:url" content="${escapedCanonical}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bname=["']twitter:title["'])[^>]*>/i,
    `<meta name="twitter:title" content="${escapedAttrTitle}" />`
  );
  nextHtml = replaceOrInsertHeadTag(
    nextHtml,
    /<meta\b(?=[^>]*\bname=["']twitter:description["'])[^>]*>/i,
    `<meta name="twitter:description" content="${escapedAttrDesc}" />`
  );

  const trade = TRADE_CATALOG_LIST.find((item) => item.path === seo.canonicalPath);
  if (trade) {
    const faq = trade.faqs.map(({ q, a }) =>
      `<dt><strong>${escapeHtmlText(q)}</strong></dt><dd>${escapeHtmlText(a)}</dd>`
    ).join("\n");
    // React replaces these contents when the interactive template mounts.
    const initialContent = `<main class="mx-auto max-w-3xl px-4 py-10">
      <h1>${escapeHtmlText(trade.h1)}</h1>
      <p>${escapeHtmlText(trade.lead)}</p>
      <h2>${escapeHtmlText(trade.tradeName)} Invoicing FAQ</h2>
      <dl>${faq}</dl>
      <a href="/free-invoice-generator">General Invoice Generator</a>
    </main>`;
    nextHtml = nextHtml.replace('<div id="root"></div>', () => `<div id="root">${initialContent}</div>`);
  }
  return nextHtml;
}
