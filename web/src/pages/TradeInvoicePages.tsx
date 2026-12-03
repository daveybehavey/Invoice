import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Download, HelpCircle, Wrench } from "lucide-react";
import { useApp } from "../components/AppContext";
import { AppShell } from "../components/AppShell";
import { InvoicePaperSheet } from "../components/InvoicePaperSheet";
import { parseRoughNotesInstant } from "../lib/instantParser";
import { formatMoney, syncFinishedInvoiceTotals } from "../lib/money";
import { exportInvoicePdf } from "../lib/pdfExport";

export type TradeSlug = "plumber" | "electrician" | "landscaper";

interface TradePreset {
  id: string;
  label: string;
  documentType: "invoice" | "estimate";
  notes: string;
}

interface TradePageConfig {
  slug: TradeSlug;
  path: string;
  tradeName: string;
  badge: string;
  h1: string;
  lead: string;
  presets: TradePreset[];
  billingChecklist: Array<{ title: string; detail: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export const TRADE_PAGE_CONFIGS: Record<TradeSlug, TradePageConfig> = {
  plumber: {
    slug: "plumber",
    path: "/plumber-invoice-template",
    tradeName: "Plumbing",
    badge: "Free Plumbing Tool · Zero Signup",
    h1: "Free Plumber Invoice & Estimate Template",
    lead: "Turn messy service-call notes, drain clearings, or water heater swaps into clean itemized plumbing invoices and estimates — with labor, trip charges, and fittings separated cleanly.",
    presets: [
      {
        id: "water-heater",
        label: "Water Heater Swap",
        documentType: "invoice",
        notes:
          "Replaced 50-gallon gas water heater for Sarah Chen at 412 Cedar Ave. 3.5 hrs labor at $125/hr, 50-gal Rheem tank $780, braided supply lines & shutoff valve $95, haul-away & disposal $65. Net 7."
      },
      {
        id: "leak-repair",
        label: "Under-Sink Leak",
        documentType: "invoice",
        notes:
          "Emergency kitchen trap and angle-stop replacement for Marcus Webb. Service call fee $85, 1.5 hrs labor at $125/hr, brass 1/4-turn valve and P-trap kit $54. Due on receipt."
      },
      {
        id: "repipe-quote",
        label: "PEX Repipe Estimate",
        documentType: "estimate",
        notes:
          "Estimate for partial PEX repipe (kitchen + main bath) for Elena Morales. 8 hrs licensed plumber labor at $125/hr, PEX-A pipe & expansion fittings $340, drywall access patch allowance $180. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Separate trip / diagnostic fee from hourly labor",
        detail: "Homeowners push back less when the emergency dispatch or diagnostic visit is its own transparent line item."
      },
      {
        title: "Itemize valves, traps, and supply-house parts",
        detail: "Listing exact fittings and warranties protects your margin and prevents callback disputes months later."
      },
      {
        title: "Collect payment before pulling out of the driveway",
        detail: "Send a clean PDF or Stripe pay link by text while the kitchen sink is running dry and the client is relieved."
      }
    ],
    faqs: [
      {
        q: "What should a plumber include on a residential service invoice?",
        a: "Include your business and license info, job address, diagnostic or service-call fee, hourly or flat-rate labor, itemized parts (valves, pipe, fixtures), applicable sales tax, and clear payment terms."
      },
      {
        q: "Can I switch a plumbing estimate into an invoice without retyping?",
        a: "Yes — click Open in Full Workbench to save your plumbing estimate, request client approval, and convert it to a deposit or final invoice in one tap."
      },
      {
        q: "Does NoteBill charge for downloading a plumbing PDF invoice?",
        a: "No. You can customize line items, adjust local tax, and download a clean PDF plumbing invoice right in your browser without creating an account."
      }
    ]
  },
  electrician: {
    slug: "electrician",
    path: "/electrician-invoice-template",
    tradeName: "Electrical",
    badge: "Free Electrical Tool · Zero Signup",
    h1: "Free Electrician Invoice & Estimate Template",
    lead: "Build clear electrical invoices and panel-upgrade quotes directly from field notes — separating troubleshooting labor, breakers, wire, permits, and inspection fees without silent pricing gaps.",
    presets: [
      {
        id: "ev-charger",
        label: "Level 2 EV Charger",
        documentType: "invoice",
        notes:
          "Installed 48A Level 2 EV charger circuit in garage for David Park at 904 Oak Ridge. 3 hrs licensed electrician at $130/hr, 60A two-pole breaker $48, 35ft 6/3 Romex & EMT conduit $185, electrical permit fee $95. Due on receipt."
      },
      {
        id: "gfci-troubleshoot",
        label: "GFCI & Breaker Fix",
        documentType: "invoice",
        notes:
          "Traced tripping kitchen circuit and replaced two 20A GFCI outlets for Jordan Lee at 518 Maple St. 2 hrs troubleshooting at $130/hr, two 20A GFCI receptacles $52, 20A AFCI/GFCI breaker $68. Net 15."
      },
      {
        id: "panel-quote",
        label: "200A Panel Estimate",
        documentType: "estimate",
        notes:
          "Estimate for 200A main service panel upgrade for Priya Patel. 10 hrs master & apprentice labor at $145/hr, 200A load center & breakers $690, grounding rods & copper bond $145, utility disconnect & permit $220. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Call out permits and inspection coordination",
        detail: "Listing city permit fees and utility coordination separately explains why licensed electrical work costs more than DIY."
      },
      {
        title: "Break out breakers, wire gauge, and trim devices",
        detail: "Clear part specs (60A breaker, 6/3 copper, GFCI receptacles) help clients with insurance or EV-rebate documentation."
      },
      {
        title: "Flag missing material prices before sending",
        detail: "NoteBill highlights unpriced line items instead of quietly setting them to $0 so copper wire and specialty breakers never slip through."
      }
    ],
    faqs: [
      {
        q: "How should electricians itemize labor vs. electrical materials?",
        a: "List diagnostic or installation hours separately from breakers, wire, conduit, fixtures, and permit fees. Clients applying for EV charger or panel rebates often need itemized invoices."
      },
      {
        q: "Can I include permit numbers and warranty notes on my electrical invoice?",
        a: "Yes — open your draft in the full NoteBill workbench to add permit references, workmanship warranty terms, before/after panel photos, and your contractor license number."
      },
      {
        q: "Is this electrician invoice generator free to export as PDF?",
        a: "Yes. Edit the preset or paste your own job notes, pick your tax rate, and download a print-ready PDF invoice immediately with no account required."
      }
    ]
  },
  landscaper: {
    slug: "landscaper",
    path: "/landscaper-invoice-template",
    tradeName: "Landscaping",
    badge: "Free Landscaping Tool · Zero Signup",
    h1: "Free Landscaper Invoice & Estimate Template",
    lead: "Turn yard cleanups, mulching runs, and sod installations into professional landscaping invoices and seasonal quotes — with crew hours, cubic yards of material, and green-waste haul-away itemized clearly.",
    presets: [
      {
        id: "spring-cleanup",
        label: "Spring Cleanup & Mulch",
        documentType: "invoice",
        notes:
          "Spring bed cleanup, edging, and mulch install for Hannah Brooks at 221 Birch Lane. 5 crew hrs at $75/hr, 4 cubic yards dark cedar mulch at $68/yd, green waste dump fee $55. Net 7."
      },
      {
        id: "weekly-lawn",
        label: "Monthly Lawn Service",
        documentType: "invoice",
        notes:
          "Monthly lawn maintenance (4 visits: mow, string-trim, edge, blow walkways) for Carlos Rivera at 77 Pinecrest Dr. 4 weekly visits at $65 each, shrub shaping add-on $90. Net 15."
      },
      {
        id: "sod-quote",
        label: "Backyard Sod Estimate",
        documentType: "estimate",
        notes:
          "Estimate for backyard grading and fresh sod installation (900 sq ft) for Taylor Nguyen. Site prep & old turf removal $420, 3 yards screened topsoil $195, 900 sq ft fescue sod & install $990. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Show bulk materials by unit (yards, pallets, bags)",
        detail: "Pricing mulch, topsoil, river rock, and sod per unit makes seasonal quotes easy to adjust if the homeowner adds another bed."
      },
      {
        title: "Include green-waste disposal and delivery fees",
        detail: "Dump runs and trailer haul-away eat crew profit quickly if they are not explicitly billed on cleanup jobs."
      },
      {
        title: "Pair before/after yard photos on repeat accounts",
        detail: "Open in the NoteBill workbench to attach curb-appeal proof photos for property managers or absentee homeowners."
      }
    ],
    faqs: [
      {
        q: "What line items belong on a landscaping invoice?",
        a: "Include crew labor or per-visit service rates, bulk materials (mulch, soil, sod, plants) with quantities, dump or green-waste haul-away fees, applicable tax, and service dates."
      },
      {
        q: "Can I use this template for both one-off cleanups and recurring lawn care?",
        a: "Yes — switch between the Spring Cleanup, Monthly Lawn Service, and Sod Estimate presets, or paste your own property notes to generate a customized PDF."
      },
      {
        q: "How do I mark up mulch, stone, or nursery plants accurately?",
        a: "Use NoteBill's free Materials Markup Calculator to confirm your true profit margin on materials, then push the exact line items straight into your landscaping invoice."
      }
    ]
  }
};

const ALL_TRADE_LINKS: Array<{ slug: TradeSlug; path: string; label: string }> = [
  { slug: "plumber", path: "/plumber-invoice-template", label: "Plumber Invoice Template" },
  { slug: "electrician", path: "/electrician-invoice-template", label: "Electrician Invoice Template" },
  { slug: "landscaper", path: "/landscaper-invoice-template", label: "Landscaper Invoice Template" }
];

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

function TradeInvoiceLandingPage({ slug }: { slug: TradeSlug }) {
  const config = TRADE_PAGE_CONFIGS[slug];
  const { profile, updateDraft, showToast } = useApp();
  const navigate = useNavigate();

  const [presetId, setPresetId] = useState(config.presets[0].id);
  const [documentType, setDocumentType] = useState<"invoice" | "estimate">(config.presets[0].documentType);
  const [notes, setNotes] = useState(config.presets[0].notes);
  const [taxRate, setTaxRate] = useState<number>(profile.defaultTaxRate || 0);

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
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0F5132]">
            <Wrench className="h-3.5 w-3.5" />
            {config.badge}
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold text-[#101915] sm:text-4xl">{config.h1}</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#47554E] sm:text-base">{config.lead}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#D9E0DC] bg-white p-5 shadow-card lg:col-span-5">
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

          <div className="lg:col-span-7">
            <div className="mb-2 flex items-center justify-between px-1">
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
            {ALL_TRADE_LINKS.filter((t) => t.slug !== slug).map((t) => (
              <Link
                key={t.path}
                to={t.path}
                className="rounded-xl border border-[#D9E0DC] bg-[#F5F6F2] px-3.5 py-2 text-xs font-semibold text-[#101915] transition hover:border-[#0F5132] hover:bg-[#E8F5EE] hover:text-[#0F5132]"
              >
                {t.label}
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
