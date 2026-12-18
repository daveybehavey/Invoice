import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Download, HelpCircle, Wrench } from "lucide-react";
import { useApp } from "../components/AppContext";
import { AppShell } from "../components/AppShell";
import { InvoicePaperSheet } from "../components/InvoicePaperSheet";
import { parseRoughNotesInstant } from "../lib/instantParser";
import { formatMoney, syncFinishedInvoiceTotals } from "../lib/money";
import { exportInvoicePdf } from "../lib/pdfExport";
import {
  TRADE_CATALOG_LIST,
  TRADE_PAGE_CONFIGS,
  type TradePageConfig,
  type TradeSlug
} from "../../../src/seo/tradeCatalog.js";

export { TRADE_CATALOG_LIST, TRADE_PAGE_CONFIGS, type TradePageConfig, type TradeSlug };

export function buildTradePageJsonLd(config: TradePageConfig) {
  const canonicalUrl = `https://notebill.app${config.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: config.h1,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: canonicalUrl,
        description: config.lead,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD"
        }
      },
      {
        "@type": "FAQPage",
        mainEntity: config.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a
          }
        }))
      }
    ]
  };
}

export function TradeInvoiceLandingPage({ slug }: { slug: TradeSlug }) {
  const config = TRADE_PAGE_CONFIGS[slug];
  const { profile, updateDraft, showToast } = useApp();
  const navigate = useNavigate();

  const [presetId, setPresetId] = useState(config.presets[0].id);
  const [documentType, setDocumentType] = useState<"invoice" | "estimate">(config.presets[0].documentType);
  const [notes, setNotes] = useState(config.presets[0].notes);
  const [taxRate, setTaxRate] = useState<number>(profile.defaultTaxRate || 0);

  useEffect(() => {
    setPresetId(config.presets[0].id);
    setDocumentType(config.presets[0].documentType);
    setNotes(config.presets[0].notes);
  }, [config]);

  const parsed = useMemo(() => {
    const res = parseRoughNotesInstant(notes, {
      currency: profile.defaultCurrency,
      defaultTaxRate: taxRate,
      defaultTerms: profile.defaultTerms,
      documentType
    });
    const invoice = syncFinishedInvoiceTotals(res.invoice, taxRate);
    return { ...res, invoice };
  }, [notes, taxRate, documentType, profile.defaultCurrency, profile.defaultTerms]);

  const jsonLd = useMemo(() => buildTradePageJsonLd(config), [config]);

  const handleOpenWorkbench = () => {
    updateDraft((prev) => ({
      ...prev,
      invoiceId: undefined,
      rawInput: notes,
      customerEmail: parsed.customerEmail || prev.customerEmail,
      taxRate,
      paymentTerms: parsed.paymentTerms,
      invoice: parsed.invoice,
      structuredInvoice: parsed.structuredInvoice,
      openDecisions: parsed.openDecisions,
      assumptions: parsed.assumptions
    }));
    navigate("/create");
  };

  const handleDownloadPdf = async () => {
    const res = await exportInvoicePdf({
      invoice: parsed.invoice,
      profile,
      theme: profile.defaultTheme,
      poweredByVisible: true
    });
    if (res.method === "download") {
      showToast(`Downloaded ${res.filename}`, "success");
    }
  };

  return (
    <AppShell mode="marketing">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="print-only-container mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="no-print max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0F5132]">
            <Wrench className="h-3.5 w-3.5" />
            {config.badge}
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold text-[#101915] sm:text-4xl">{config.h1}</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#47554E] sm:text-base">{config.lead}</p>
        </div>

        <div className="print-only-container mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="no-print rounded-2xl border border-[#D9E0DC] bg-white p-5 shadow-card lg:col-span-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
              1. Pick a {config.tradeName.toLowerCase()} job preset
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {config.presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPresetId(p.id);
                    setDocumentType(p.documentType);
                    setNotes(p.notes);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    presetId === p.id
                      ? "bg-[#101915] text-white"
                      : "bg-[#F5F6F2] text-[#47554E] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
                2. Edit job notes ({documentType === "estimate" ? "Estimate" : "Invoice"})
              </label>
              <div className="inline-flex rounded-lg bg-[#F5F6F2] p-0.5 text-[11px] font-bold">
                {(["invoice", "estimate"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setDocumentType(kind)}
                    className={`rounded-md px-2 py-1 transition ${
                      documentType === kind ? "bg-[#101915] text-white" : "text-[#47554E]"
                    }`}
                  >
                    {kind === "invoice" ? "Invoice" : "Estimate"}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={6}
              aria-label={`${config.tradeName} job notes`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-2 w-full rounded-xl border border-[#D9E0DC] bg-[#F5F6F2]/60 p-3 text-sm leading-relaxed text-[#101915] outline-none focus:border-[#0F5132] focus:bg-white"
            />

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E2E7E3] bg-[#F5F6F2]/70 px-3.5 py-2.5">
              <label htmlFor={`trade-tax-${slug}`} className="text-xs font-bold text-[#47554E]">
                Sales Tax / GST %
              </label>
              <select
                id={`trade-tax-${slug}`}
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                className="rounded-lg border border-[#D9E0DC] bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#101915]"
              >
                <option value={0}>0% (No tax)</option>
                <option value={5}>5%</option>
                <option value={7}>7%</option>
                <option value={8.25}>8.25%</option>
                <option value={10}>10%</option>
                <option value={12}>12%</option>
                <option value={13}>13%</option>
              </select>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleOpenWorkbench}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F5132] px-4 py-3 text-sm font-semibold text-white hover:bg-[#146C43]"
              >
                <span>Open in Full Workbench</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D9E0DC] bg-white px-4 py-3 text-sm font-semibold text-[#101915] hover:bg-[#F5F6F2]"
              >
                <Download className="h-4 w-4 text-[#0F5132]" />
                <span>Download Free PDF</span>
              </button>
            </div>
          </div>

          <div className="print-only-container lg:col-span-7">
            <div className="no-print mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
                Live {config.tradeName} {documentType === "estimate" ? "Estimate" : "Invoice"} Preview
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#0F5132]">
                Total: {formatMoney(parsed.invoice.total, parsed.invoice.currency)}
              </span>
            </div>
            <InvoicePaperSheet
              invoice={parsed.invoice}
              profile={profile}
              theme={profile.defaultTheme}
              taxRate={taxRate}
              readOnly
              poweredByVisible
            />
          </div>
        </div>
        <div className="no-print">

        {/* Trade Billing Best Practices */}
        <section className="mt-14 border-t border-[#E2E7E3] pt-10">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F5132]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{config.tradeName} Billing Checklist</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {config.billingChecklist.map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#E2E7E3] bg-white p-5">
                <h2 className="text-sm font-bold text-[#101915]">{item.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-[#47554E]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trade FAQ */}
        <section className="mt-12 border-t border-[#E2E7E3] pt-10">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F5132]">
            <HelpCircle className="h-4 w-4" />
            <span>{config.tradeName} Invoicing FAQ</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {config.faqs.map((item) => (
              <div key={item.q} className="rounded-2xl border border-[#E2E7E3] bg-white p-5">
                <h3 className="text-sm font-bold text-[#101915]">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#47554E]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Links Across Trade & Contractor Tools */}
        <section className="mt-12 rounded-2xl border border-[#E2E7E3] bg-white p-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B7A72]">
            More Free Trade Invoicing &amp; Estimating Tools
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {TRADE_CATALOG_LIST.filter((t) => t.slug !== slug).map((t) => (
              <Link
                key={t.path}
                to={t.path}
                className="rounded-xl border border-[#D9E0DC] bg-[#F5F6F2] px-3.5 py-2 text-xs font-semibold text-[#101915] transition hover:border-[#0F5132] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
              >
                {t.shortLabel}
              </Link>
            ))}
            <Link
              to="/free-invoice-generator"
              className="rounded-xl border border-[#D9E0DC] bg-[#F5F6F2] px-3.5 py-2 text-xs font-semibold text-[#101915] transition hover:border-[#0F5132] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
            >
              General Invoice Generator
            </Link>
            <Link
              to="/contractor-estimate-template"
              className="rounded-xl border border-[#D9E0DC] bg-[#F5F6F2] px-3.5 py-2 text-xs font-semibold text-[#101915] transition hover:border-[#0F5132] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
            >
              Good / Better / Best Estimate Template
            </Link>
            <Link
              to="/materials-markup-calculator"
              className="rounded-xl border border-[#D9E0DC] bg-[#F5F6F2] px-3.5 py-2 text-xs font-semibold text-[#101915] transition hover:border-[#0F5132] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
            >
              Materials Markup Calculator
            </Link>
          </div>
        </section>
        </div>
      </div>
    </AppShell>
  );
}

export function PlumberInvoiceTemplatePage() {
  return <TradeInvoiceLandingPage slug="plumber" />;
}

export function ElectricianInvoiceTemplatePage() {
  return <TradeInvoiceLandingPage slug="electrician" />;
}

export function LandscaperInvoiceTemplatePage() {
  return <TradeInvoiceLandingPage slug="landscaper" />;
}
