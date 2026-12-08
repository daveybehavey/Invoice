export type TradeSlug =
  | "plumber"
  | "electrician"
  | "landscaper"
  | "hvac"
  | "roofing"
  | "painting"
  | "carpentry"
  | "handyman"
  | "lawn-care"
  | "cleaning"
  | "drywall"
  | "flooring"
  | "auto-repair";

export interface TradePreset {
  id: string;
  label: string;
  documentType: "invoice" | "estimate";
  notes: string;
}

export interface TradePageConfig {
  slug: TradeSlug;
  path: string;
  tradeName: string;
  shortLabel: string;
  seoTitle: string;
  seoDescription: string;
  llmsSummary: string;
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
    shortLabel: "Plumber Invoice Template",
    seoTitle: "Free Plumber Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Turn plumbing service calls, water heater swaps, and leak repairs into clean itemized PDF invoices and estimates with zero signup.",
    llmsSummary: "Free plumbing invoice and estimate template with service call, labor, and parts itemization",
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
    shortLabel: "Electrician Invoice Template",
    seoTitle: "Free Electrician Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Generate itemized electrical invoices and panel-upgrade quotes with labor, breakers, wire, and permit fees separated cleanly — free PDF export.",
    llmsSummary: "Free electrical invoice and panel-upgrade estimate template with permit and parts itemization",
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
    shortLabel: "Landscaper Invoice Template",
    seoTitle: "Free Landscaper Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Create clear landscaping invoices and seasonal yard quotes with crew hours, mulch/sod materials, and green-waste haul-away — free PDF download.",
    llmsSummary: "Free landscaping invoice and seasonal yard estimate template with crew hours and bulk materials",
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
  },
  hvac: {
    slug: "hvac",
    path: "/hvac-invoice-template",
    tradeName: "HVAC",
    shortLabel: "HVAC Invoice Template",
    seoTitle: "Free HVAC Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Create itemized HVAC repair invoices and furnace or heat-pump quotes with diagnostic fees, refrigerant, parts, and labor — free PDF download.",
    llmsSummary: "Free HVAC invoice and estimate template for furnace, AC repair, refrigerant, and heat-pump quotes",
    badge: "Free HVAC Tool · Zero Signup",
    h1: "Free HVAC Invoice & Estimate Template",
    lead: "Turn no-cool calls, seasonal tune-ups, and heat-pump quotes into crisp HVAC invoices and estimates — separating diagnostic fees, refrigerant, capacitors, and technician labor cleanly.",
    presets: [
      {
        id: "ac-capacitor",
        label: "AC Diagnostic & Capacitor",
        documentType: "invoice",
        notes:
          "No-cool AC service call for Claire Bennett at 318 Alder Way. Diagnostic & airflow check $99, 1.5 hrs HVAC tech labor at $135/hr, dual run capacitor 45/5 MFD $78, condenser coil rinse & amp draw test $65. Due on receipt."
      },
      {
        id: "furnace-tuneup",
        label: "Furnace Tune-Up & Igniter",
        documentType: "invoice",
        notes:
          "Fall furnace safety inspection and hot-surface igniter replacement for Derek Shaw at 1204 Spruce Rd. Seasonal tune-up package $129, silicon nitride igniter kit $92, 1 hr install & combustion check $125. Net 7."
      },
      {
        id: "heatpump-quote",
        label: "Mini-Split Heat Pump Quote",
        documentType: "estimate",
        notes:
          "Estimate for 18,000 BTU single-zone ductless mini-split install for Nina Kapoor. Equipment & line-set package $2150, 8 hrs two-tech installation at $135/hr, dedicated disconnect whip & wall bracket $165, permit & pressure test $140. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Separate the diagnostic dispatch from repair labor",
        detail: "Homeowners understand an upfront diagnostic fee when the capacitor, igniter, or refrigerant recharge is clearly itemized beneath it."
      },
      {
        title: "Record refrigerant type, pounds, and filter sizes",
        detail: "Documenting R-410A/R-32 ounces, MERV filter specs, and static pressure readings cuts repeat warranty disputes."
      },
      {
        title: "Offer seasonal maintenance plans while on site",
        detail: "Convert one-time emergency AC fixes into recurring spring/fall tune-up clients before leaving the driveway."
      }
    ],
    faqs: [
      {
        q: "What should an HVAC technician include on a repair invoice?",
        a: "Include the diagnostic fee, repair labor, exact replacement parts (capacitor, contactor, igniter, blower motor), refrigerant weight if added, equipment serial/model notes, tax, and payment terms."
      },
      {
        q: "Can I send a heat-pump or furnace replacement estimate for e-signature?",
        a: "Yes — click Open in Full Workbench to add Good / Better / Best equipment options, deposit terms, and send a client portal link for 1-tap approval."
      },
      {
        q: "Is NoteBill's HVAC invoice generator free to export as PDF?",
        a: "Yes. Customize the HVAC preset or paste your own service notes, choose your local tax rate, and download a print-ready PDF with zero signup."
      }
    ]
  },
  roofing: {
    slug: "roofing",
    path: "/roofing-invoice-template",
    tradeName: "Roofing",
    shortLabel: "Roofing Invoice Template",
    seoTitle: "Free Roofing Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Build detailed roofing invoices and shingle or leak-repair estimates with squares, underlayment, flashing, and dump fees — free PDF download.",
    llmsSummary: "Free roofing invoice and estimate template with shingle squares, flashing, decking, and disposal lines",
    badge: "Free Roofing Tool · Zero Signup",
    h1: "Free Roofing Invoice & Estimate Template",
    lead: "Turn roof leak repairs, flashing rebuilds, and full re-roof estimates into clean itemized documents — breaking out squares of shingles, ice-and-water shield, rotten decking swaps, and bin disposal.",
    presets: [
      {
        id: "chimney-flashing",
        label: "Leak & Flashing Repair",
        documentType: "invoice",
        notes:
          "Repaired leaking chimney step flashing and pipe boot for Trevor Collins at 880 Cedar Hill. 4 hrs roofer labor at $115/hr, galvanized step & counter flashing kit $145, synthetic underlayment & architectural shingle bundle $110, sealant & fasteners $45. Net 7."
      },
      {
        id: "decking-change-order",
        label: "Rotten Decking Add-On",
        documentType: "invoice",
        notes:
          "Replaced water-damaged roof sheathing during tear-off for Paula Jensen. 4 sheets 1/2-in CDX plywood at $58/sheet, 2.5 hrs carpenter-roofer labor at $115/hr, magnetic nail sweep & haul-off $65. Due on receipt."
      },
      {
        id: "reroof-quote",
        label: "Architectural Re-Roof Quote",
        documentType: "estimate",
        notes:
          "Estimate for 24-square architectural shingle re-roof for Mark Halvorsen. Tear-off & dump trailer disposal $1150, 24 squares architectural shingles & ridge cap at $165/sq, synthetic underlayment & ice/water barrier $840, crew installation labor $3600. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Spell out per-sheet plywood decking allowances",
        detail: "Setting a clear per-sheet CDX/OSB replacement rate upfront prevents surprises once old shingles come off."
      },
      {
        title: "Break out tear-off, dump trailer, and flashing metal",
        detail: "Homeowners comparing bids see why proper ice-and-water barrier, valley metal, and haul-away protect their roof."
      },
      {
        title: "Attach roof photos directly to repair invoices",
        detail: "Open in the full NoteBill workbench to include before/after flashing and ridge-vent photos for homeowners or adjusters."
      }
    ],
    faqs: [
      {
        q: "How should roofers itemize a roof replacement estimate vs. leak repair invoice?",
        a: "For full re-roofs, separate tear-off/disposal, shingle squares, underlayment/ice barrier, flashing/vents, and labor. For repairs, list diagnostic inspection, hours, flashing/boot parts, and sheathing replacements."
      },
      {
        q: "Can I add a plywood decking change-order rate to my roofing quote?",
        a: "Yes — edit the notes or open in Full Workbench to include unit rates per plywood sheet and request a 30%–50% materials deposit."
      },
      {
        q: "Is there any signup required to export a roofing PDF?",
        a: "No. Pick a preset or paste your roofing measurements, adjust tax, and download your PDF invoice or estimate immediately."
      }
    ]
  },
  painting: {
    slug: "painting",
    path: "/painting-invoice-template",
    tradeName: "Painting",
    shortLabel: "Painting Invoice Template",
    seoTitle: "Free Painting Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Generate crisp interior and exterior painting invoices and quotes with prep hours, coats, primer, and gallon allowances — free PDF download.",
    llmsSummary: "Free interior and exterior painting invoice and estimate template with prep, coats, and paint gallons",
    badge: "Free Painting Tool · Zero Signup",
    h1: "Free Painting Invoice & Estimate Template",
    lead: "Turn room repaints, cabinet refreshes, and exterior trim quotes into clean painting invoices and estimates — separating surface prep, caulking/patching, coats applied, and gallons of paint.",
    presets: [
      {
        id: "interior-living",
        label: "Interior 2-Coat Repaint",
        documentType: "invoice",
        notes:
          "Prepped and painted living room, hallway, and ceiling (2 coats) for Maya Ortiz at 64 Fernwood Ave. Drywall nail-pop skim & sanding $180, 12 hrs painter labor at $72/hr, 4 gallons matte interior paint at $64/gal, tape, caulk & sundries $65. Net 7."
      },
      {
        id: "exterior-trim",
        label: "Exterior Fascia & Door",
        documentType: "invoice",
        notes:
          "Scraped, primed, and painted front entry door and garage fascia trim for Owen Blake. 5 hrs exterior painter labor at $78/hr, bonding primer & satin exterior urethane (2 gal) $148, exterior caulk & masking $42. Due on receipt."
      },
      {
        id: "cabinet-quote",
        label: "Kitchen Cabinet Quote",
        documentType: "estimate",
        notes:
          "Estimate for degreasing, sanding, HVLP priming, and spraying 22 kitchen cabinet doors & frames for Rachel Kim. Shop spray & site masking labor $1950, shellac stain-block primer & 2K cabinet enamel $420, numbered hardware re-hang $140. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Price prep work separately from finish coats",
        detail: "Scraping, drywall skimming, masking, and stain-blocking primer take real crew hours — listing them protects your labor rate."
      },
      {
        title: "Specify brand, sheen, and coat count",
        detail: "Noting '2 coats matte walls + satin trim' keeps scope crystal clear if a client requests a third accent wall later."
      },
      {
        title: "Include paint-gallon allowances clearly",
        detail: "Itemizing gallons and sundries prevents sticker shock when specialty primers or 2K enamels are required."
      }
    ],
    faqs: [
      {
        q: "What should a painting contractor put on an invoice or estimate?",
        a: "List rooms or elevations included, surface prep scope, number of coats, paint/primer gallons and sheen, painter labor hours or fixed room price, sundries, tax, and payment terms."
      },
      {
        q: "Can I collect a materials deposit on larger exterior painting quotes?",
        a: "Yes — open your draft in the NoteBill workbench to set a deposit percentage (such as 30% on approval) and send a client portal link."
      },
      {
        q: "Can I export my painting invoice as a PDF for free?",
        a: "Yes. Edit any painting preset or paste your walk-through notes and download a clean PDF immediately without creating an account."
      }
    ]
  },
  carpentry: {
    slug: "carpentry",
    path: "/carpentry-invoice-template",
    tradeName: "Carpentry",
    shortLabel: "Carpentry Invoice Template",
    seoTitle: "Free Carpentry Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Create itemized finish carpentry, deck, and framing invoices and quotes with lumber, hardware, and carpenter hours — free PDF download.",
    llmsSummary: "Free carpentry invoice and estimate template for finish trim, decks, framing, and custom millwork",
    badge: "Free Carpentry Tool · Zero Signup",
    h1: "Free Carpentry Invoice & Estimate Template",
    lead: "Turn trim installs, deck board rebuilds, and custom shelving builds into professional carpentry invoices and quotes — with board-feet/lumber, structural fasteners, and shop or site hours itemized.",
    presets: [
      {
        id: "trim-doors",
        label: "Baseboard & Prehung Door",
        documentType: "invoice",
        notes:
          "Installed 140 lf MDF baseboard and 2 solid-core interior doors for Nathan Bell at 409 Pine St. 6.5 hrs finish carpenter labor at $95/hr, 140 lf 5-in baseboard & casing $265, two prehung doors & hinges $540, finish nails, shims & wood filler $48. Net 7."
      },
      {
        id: "deck-stairs",
        label: "Cedar Deck Stairs Rebuild",
        documentType: "invoice",
        notes:
          "Rebuilt 4-step cedar backyard stair stringers and treads for Laura Evans. 5 hrs carpenter labor at $95/hr, pressure-treated stringers & western red cedar 2x6 treads $310, structural ledger screws & joist hangers $74. Due on receipt."
      },
      {
        id: "built-in-quote",
        label: "Mudroom Built-In Quote",
        documentType: "estimate",
        notes:
          "Estimate for custom mudroom bench, cubbies, and coat hooks (7 ft wide) for Samira Hassan. Shop fabrication & scribe installation (14 hrs) at $95/hr, 3/4-in maple plywood & poplar face frames $520, soft-close drawer slides & hooks $165. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Separate shop fabrication from on-site scribe install",
        detail: "Clients see the craftsmanship behind pre-built cabinetry and finish millwork even when on-site installation is fast."
      },
      {
        title: "Itemize lumber, sheet goods, and structural hardware",
        detail: "Pricing plywood sheets, cedar boards, and Simpson/GRK fasteners separately protects you against lumber yard fluctuations."
      },
      {
        title: "Flag unpriced custom hardware before quoting",
        detail: "NoteBill catches missing prices automatically so specialty hinges or stair brackets are never billed at $0."
      }
    ],
    faqs: [
      {
        q: "How should a carpenter bill time-and-materials vs. fixed-price millwork?",
        a: "For repairs and trim, list carpenter hours alongside lumber, molding linear footage, and fasteners. For custom built-ins or decks, break out materials/hardware and shop + install labor clearly."
      },
      {
        q: "Can I attach before/after job photos to a carpentry invoice?",
        a: "Yes — click Open in Full Workbench to attach completion photos, set deposit milestones, and export or email a client portal link."
      },
      {
        q: "Is this carpentry invoice template free to use?",
        a: "Yes. Edit any preset or type your cut list and hours, then download a clean PDF invoice right in your browser with no signup."
      }
    ]
  },
  handyman: {
    slug: "handyman",
    path: "/handyman-invoice-template",
    tradeName: "Handyman",
    shortLabel: "Handyman Invoice Template",
    seoTitle: "Free Handyman Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Turn punch-list visits, drywall patches, TV mounts, and fixture swaps into clean itemized handyman PDF invoices — free, zero signup.",
    llmsSummary: "Free handyman invoice and estimate template for multi-task punch lists, minimum visit fees, and hardware",
    badge: "Free Handyman Tool · Zero Signup",
    h1: "Free Handyman Invoice & Estimate Template",
    lead: "Bill multi-task homeowner punch lists without forgetting a single latch, anchor, or hardware-store run — with minimum service-call fees, hourly labor, and small parts separated cleanly.",
    presets: [
      {
        id: "punch-list",
        label: "Homeowner Punch List",
        documentType: "invoice",
        notes:
          "Completed rental turnover punch list for Greg Foster at 152 Oak Ave. Minimum 2-hr service visit $190, 1.5 additional hrs at $85/hr, heavy-duty TV wall mount & toggle anchors $68, weatherstripping & door sweep $39. Due on receipt."
      },
      {
        id: "fixture-swaps",
        label: "Faucet & Ceiling Fan Swap",
        documentType: "invoice",
        notes:
          "Replaced bathroom vanity faucet and installed client-supplied bedroom ceiling fan for Amy Tran. 3 hrs handyman labor at $85/hr, braided supply lines & plumber's putty $28, fan-rated brace box & wire nuts $34. Net 7."
      },
      {
        id: "turnover-quote",
        label: "Property Manager Quote",
        documentType: "estimate",
        notes:
          "Estimate for unit #4B make-ready repairs for Harbour Property Mgmt. Patch 3 drywall holes & touch-up paint $240, adjust 4 cabinet hinges & replace 2 privacy locks $185, re-caulk tub surround $120. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Use a clear minimum visit or first-hour rate",
        detail: "Charging a 1–2 hour minimum covers drive time and truck overhead on small punch-list repairs."
      },
      {
        title: "Bundle miscellaneous fasteners instead of absorbing them",
        detail: "Anchors, caulk tubes, shims, and supply lines add up fast across 4 jobs a day — always include a consumables line."
      },
      {
        title: "List every completed punch-list item explicitly",
        detail: "Landlords and property managers approve invoices immediately when each repaired door, lock, or patch is named."
      }
    ],
    faqs: [
      {
        q: "How should a handyman bill multiple small tasks on one invoice?",
        a: "Group the visit minimum or total hours cleanly, then list each completed task and any hardware or consumables picked up at the supply store."
      },
      {
        q: "Can property managers approve handyman estimates online?",
        a: "Yes — click Open in Full Workbench to generate a shareable client portal link for 1-tap approval and easy PDF download."
      },
      {
        q: "Do I need an account to download a handyman PDF invoice?",
        a: "No. Paste your punch-list notes, adjust tax if needed, and download your PDF invoice straight from this page."
      }
    ]
  },
  "lawn-care": {
    slug: "lawn-care",
    path: "/lawn-care-invoice-template",
    tradeName: "Lawn Care",
    shortLabel: "Lawn Care Invoice Template",
    seoTitle: "Free Lawn Care Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Create recurring mowing, aeration, fertilization, and seasonal lawn care invoices and quotes in seconds — free PDF export, zero signup.",
    llmsSummary: "Free lawn care invoice and seasonal mowing, aeration, and overseeding estimate template",
    badge: "Free Lawn Care Tool · Zero Signup",
    h1: "Free Lawn Care Invoice & Estimate Template",
    lead: "Turn weekly mowing routes, core aeration visits, and seasonal overseeding packages into crisp lawn care invoices and quotes — with per-visit rates, fertilizer/seed bags, and add-ons itemized cleanly.",
    presets: [
      {
        id: "biweekly-mow",
        label: "Bi-Weekly Mowing Route",
        documentType: "invoice",
        notes:
          "Lawn mowing, string trimming, hard-edging, and walkway blow-off (June visits: Jun 4 & Jun 18) for Megan Price at 910 Cloverdale. 2 scheduled visits at $60 each, dog-waste & branch pickup add-on $25. Net 7."
      },
      {
        id: "aeration-overseed",
        label: "Aeration & Overseeding",
        documentType: "invoice",
        notes:
          "Core aeration, starter fertilizer, and tall fescue overseeding (6,500 sq ft) for Kevin Cho. Core aeration pass $165, 25 lb tall fescue seed blend $115, slow-release starter fertilizer $58, 1.5 hrs application labor $95. Due on receipt."
      },
      {
        id: "season-quote",
        label: "Full-Season Lawn Quote",
        documentType: "estimate",
        notes:
          "Estimate for 2026 seasonal lawn maintenance package (24 weekly mows + spring/fall cleanups) for Bayview Strata. 24 weekly visits at $62 each, spring dethatch & edge $240, fall leaf haul-away $280. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Stamp exact service dates on recurring mowing invoices",
        detail: "Listing 'Jun 4 & Jun 18' prevents 'did my crew skip a week?' texts from homeowners and strata councils."
      },
      {
        title: "Price seed, fertilizer, and lime separate from machine passes",
        detail: "Clients value seeing exact lawn square footage and material bags itemized on aeration and turf-recovery bills."
      },
      {
        title: "Include gate, pet, or extra-overgrowth add-ons transparently",
        detail: "Clear add-on lines keep route pricing fair when a lawn hasn't been cut in a month."
      }
    ],
    faqs: [
      {
        q: "What should a lawn care invoice include for monthly billing?",
        a: "Include the service property address, each cut date, per-visit mowing/edging rate, any turf treatments (fertilizer, weed control, aeration), tax, and due date."
      },
      {
        q: "How is this different from a full landscaping invoice?",
        a: "Lawn care focuses on recurring mowing routes, edging, aeration, overseeding, and turf fertilization rather than hardscaping or bulk tree/mulch installs."
      },
      {
        q: "Can I export a lawn care invoice as a PDF for free?",
        a: "Yes. Edit any lawn care preset or type your route notes and download a print-ready PDF invoice immediately with zero signup."
      }
    ]
  },
  cleaning: {
    slug: "cleaning",
    path: "/cleaning-invoice-template",
    tradeName: "Cleaning",
    shortLabel: "Cleaning Invoice Template",
    seoTitle: "Free Cleaning Service Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Build itemized house cleaning, move-out deep clean, and commercial janitorial PDF invoices and quotes — free, zero signup required.",
    llmsSummary: "Free cleaning invoice and estimate template for residential, move-out deep clean, and office janitorial billing",
    badge: "Free Cleaning Tool · Zero Signup",
    h1: "Free Cleaning Invoice & Estimate Template",
    lead: "Turn recurring home cleanings, move-out deep cleans, and commercial office retainers into crisp cleaning invoices and estimates — breaking out base cleans, appliance add-ons, and eco supplies.",
    presets: [
      {
        id: "move-out-deep",
        label: "Move-Out Deep Clean",
        documentType: "invoice",
        notes:
          "3-bed / 2-bath vacant move-out deep clean for Olivia Grant at 440 View St. Base move-out deep clean (6 crew hrs at $58/hr) $348, inside oven & refrigerator degrease $75, interior window tracks & blinds $65. Due on receipt."
      },
      {
        id: "biweekly-home",
        label: "Bi-Weekly Home Clean",
        documentType: "invoice",
        notes:
          "Recurring bi-weekly residential cleaning (kitchen, 2.5 baths, bedrooms, floors) for Ben & Maya Carter. Standard 2-cleaner visit $185, eco-friendly consumables & HEPA bags $15. Net 7."
      },
      {
        id: "office-quote",
        label: "Commercial Office Quote",
        documentType: "estimate",
        notes:
          "Monthly janitorial quote (2x/week after-hours cleaning for 2,400 sq ft dental office) for Harbour Dental. 8 monthly visits at $160 each, restroom paper/soap restock handling $60, quarterly glass partition detail allowance $120. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Break out high-effort add-ons (oven, fridge, blinds)",
        detail: "Move-out and post-renovation clients expect deep-clean appliance and track detailing to sit as clear add-on items."
      },
      {
        title: "Specify square footage or bed/bath count on quotes",
        detail: "Naming '3-bed / 2-bath vacant' or '2,400 sq ft 2x/wk' keeps recurring scope unambiguous."
      },
      {
        title: "Keep deposit and cancellation terms visible",
        detail: "Open in Full Workbench to include lock-out or 24-hour reschedule notes in the footer of every quote."
      }
    ],
    faqs: [
      {
        q: "What should a residential or commercial cleaning invoice include?",
        a: "Include service dates, property/suite address, base clean or crew hours, deep-clean add-ons (oven, fridge, windows), supply fees if billed, tax, and payment instructions."
      },
      {
        q: "Can I use NoteBill for both one-time move-out cleans and monthly commercial contracts?",
        a: "Yes — switch between the Move-Out Deep Clean, Bi-Weekly Home Clean, and Commercial Office Quote presets, or paste your own walkthrough notes."
      },
      {
        q: "Is it free to download a PDF cleaning invoice?",
        a: "Yes. Customize line items, set your tax rate, and export a clean PDF invoice right away with no account needed."
      }
    ]
  },
  drywall: {
    slug: "drywall",
    path: "/drywall-invoice-template",
    tradeName: "Drywall",
    shortLabel: "Drywall Invoice Template",
    seoTitle: "Free Drywall Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Generate itemized drywall hanging, taping, mudding, and ceiling patch PDF invoices and quotes — free download, zero signup.",
    llmsSummary: "Free drywall invoice and estimate template for board hanging, Level 4/5 taping, and water-damage patches",
    badge: "Free Drywall Tool · Zero Signup",
    h1: "Free Drywall Invoice & Estimate Template",
    lead: "Turn ceiling leak patches, basement boarding, and Level 4/5 skim-coat quotes into clean drywall invoices — separating board sheets, joint compound/tape, corner bead, and finisher hours.",
    presets: [
      {
        id: "ceiling-patch",
        label: "Plumber Access Patch",
        documentType: "invoice",
        notes:
          "Patched 3x4 ft ceiling cutout after plumbing leak for Daniel Ross at 712 Summit Ave. Hang backing & 1/2-in drywall sheet $145, 3-coat tape, mud & feather sand (4 hrs at $90/hr) $360, stain-blocking primer & texture match $85. Net 7."
      },
      {
        id: "basement-hang-tape",
        label: "Basement Hang & Tape",
        documentType: "invoice",
        notes:
          "Hung and taped 550 sq ft basement rec room for Chris & Jen Alvarez. 18 sheets 1/2-in regular & mold-resistant drywall at $22/sheet, corner bead, screws & joint compound $215, 14 hrs hang & Level 4 finish at $88/hr. Net 15."
      },
      {
        id: "level5-skim-quote",
        label: "Popcorn Removal & Skim",
        documentType: "estimate",
        notes:
          "Estimate for scraping 650 sq ft popcorn ceiling and Level 5 smooth skim coat for Priya Sharma. Floor/wall poly masking & HEPA scrape $680, 2-coat full skim, sand & PVA primer prep (16 hrs at $90/hr) $1440, compound & sanding consumables $165. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Specify finish level (Level 3, 4, or 5 smooth)",
        detail: "Defining Level 4 vs. Level 5 skim-coat standards upfront eliminates disputes under raking hallway light."
      },
      {
        title: "Include return-trip dry-time mobilization",
        detail: "Three-coat mudding requires multiple site visits — building trip/setup time into your patch rate protects your margin."
      },
      {
        title: "State whether priming/painting is included or excluded",
        detail: "Make it explicit whether the patch leaves PVA-primed ready for paint or raw sanded mud."
      }
    ],
    faqs: [
      {
        q: "How should drywall contractors itemize board, mud, and taping labor?",
        a: "List sheet count and board type (1/2-in, 5/8-in Type X, moisture-resistant), mud/tape/corner-bead materials, finish level, and hanging/taping labor hours or per-sq-ft rate."
      },
      {
        q: "Can I quote popcorn ceiling removal and Level 5 skim coating here?",
        a: "Yes — click the Popcorn Removal & Skim preset or paste your room square footage to generate an itemized quote PDF or send it in the workbench."
      },
      {
        q: "Does NoteBill cost anything to download a drywall PDF invoice?",
        a: "No. You can edit line items, adjust sales tax, and download a PDF drywall invoice right from this page without creating an account."
      }
    ]
  },
  flooring: {
    slug: "flooring",
    path: "/flooring-invoice-template",
    tradeName: "Flooring",
    shortLabel: "Flooring Invoice Template",
    seoTitle: "Free Flooring Invoice & Estimate Template — NoteBill",
    seoDescription:
      "Create itemized LVP, hardwood, and tile flooring PDF invoices and quotes with sq ft, underlayment, floor prep, and trim — free, zero signup.",
    llmsSummary: "Free flooring invoice and estimate template for LVP, hardwood, tile, subfloor leveling, and baseboards",
    badge: "Free Flooring Tool · Zero Signup",
    h1: "Free Flooring Invoice & Estimate Template",
    lead: "Turn luxury vinyl plank installs, hardwood refinishing, and tile bathroom quotes into clear flooring invoices — breaking out sq ft + waste factor, self-leveling prep, transitions, and baseboard trim.",
    presets: [
      {
        id: "lvp-install",
        label: "LVP Plank Installation",
        documentType: "invoice",
        notes:
          "Installed 680 sq ft rigid-core LVP on main floor for Amanda Brooks at 205 Laurel Pl. Old carpet tear-out & disposal $320, 750 sq ft LVP (incl. 10% waste) at $3.85/sq ft, self-leveling skim & acoustic underlay $290, 680 sq ft install labor at $3.25/sq ft, flush stair nosing & T-molding $165. Net 7."
      },
      {
        id: "tile-bath",
        label: "Porcelain Bath Tile",
        documentType: "invoice",
        notes:
          "Installed 110 sq ft 12x24 porcelain bathroom floor tile for Victor Santos. Uncoupling membrane & thinset mortar $245, 125 sq ft porcelain tile at $5.40/sq ft, epoxy grout & schluter trim $135, 11 hrs tile setter labor at $105/hr. Due on receipt."
      },
      {
        id: "hardwood-quote",
        label: "Oak Refinish Estimate",
        documentType: "estimate",
        notes:
          "Estimate for dust-contained sanding and 3-coat waterborne matte finish on 520 sq ft red oak for Emily Dawson. 520 sq ft drum/edge sand & stain at $4.50/sq ft, 3 coats commercial 2K waterborne finish $540, shoe molding re-install $180. Net 15."
      }
    ],
    billingChecklist: [
      {
        title: "Show the 10% cutting/waste factor on material sq ft",
        detail: "Explaining why a 680 sq ft room orders 750 sq ft of plank or tile prevents homeowner confusion over carton counts."
      },
      {
        title: "Separate subfloor leveling and old-floor demo",
        detail: "Grinding high spots, pouring self-leveler, and hauling carpet tack strips are distinct labor from laying planks."
      },
      {
        title: "Itemize stair nosings, reducers, and quarter-round",
        detail: "Matching flush nosings and T-moldings are expensive — never let them hide inside general materials."
      }
    ],
    faqs: [
      {
        q: "What should a flooring contractor include on an invoice or quote?",
        a: "Include net room square footage plus waste allowance, flooring material cost, underlayment/membrane, subfloor prep/leveling, demolition/disposal, installation labor, transitions/baseboards, and tax."
      },
      {
        q: "Can I pass through exact materials markup from my flooring distributor?",
        a: "Yes — use NoteBill's Materials Markup Calculator to confirm your margin on plank/tile cartons and send the line items into an invoice."
      },
      {
        q: "Is this flooring invoice generator free to export as PDF?",
        a: "Yes. Edit any flooring preset or paste your room measurements and download a clean PDF immediately with zero signup."
      }
    ]
  },
  "auto-repair": {
    slug: "auto-repair",
    path: "/auto-repair-invoice-template",
    tradeName: "Auto Repair",
    shortLabel: "Auto Repair Invoice Template",
    seoTitle: "Free Auto Repair & Mechanic Invoice Template — NoteBill",
    seoDescription:
      "Generate clean mechanic and mobile auto repair PDF invoices and estimates with labor hours, OEM/aftermarket parts, shop supplies, and VIN notes.",
    llmsSummary: "Free auto repair and mechanic invoice template with diagnostic fees, labor hours, parts, and shop supplies",
    badge: "Free Auto Repair Tool · Zero Signup",
    h1: "Free Auto Repair & Mechanic Invoice Template",
    lead: "Turn brake jobs, alternator swaps, and mobile diagnostic calls into clear auto repair invoices and estimates — separating book-time labor, OEM/aftermarket parts, shop supplies, and core/disposal fees.",
    presets: [
      {
        id: "front-brakes",
        label: "Front Brakes & Rotors",
        documentType: "invoice",
        notes:
          "2021 Ford F-150 front ceramic brake pads, coated rotors, and caliper slide service for Jason Miller (VIN ending 4819, 64,210 mi). 1.8 hrs mechanic labor at $135/hr, front ceramic pad & rotor kit $285, brake cleaner & high-temp grease shop supplies $24. Due on receipt."
      },
      {
        id: "mobile-alternator",
        label: "Mobile Diagnostic & Alternator",
        documentType: "invoice",
        notes:
          "Mobile charging system test and remanufactured alternator replacement on 2018 Honda CR-V for Alicia Gomez. Mobile service call & OBD/load test $95, 2.0 hrs labor at $135/hr, Denso reman alternator $315, serpentine belt $46. Due on receipt."
      },
      {
        id: "timing-quote",
        label: "Timing Belt & Water Pump Quote",
        documentType: "estimate",
        notes:
          "Estimate for 100k-mile timing belt, tensioner, and water pump service on 2017 Subaru Outback for Ryan Patel. 4.5 hrs tech labor at $135/hr, Aisin timing belt & water pump kit $365, OEM coolant & thermostat $82, shop supplies & coolant disposal $32. Net 7."
      }
    ],
    billingChecklist: [
      {
        title: "Record vehicle year/make/model, mileage, and VIN",
        detail: "Putting vehicle details on the invoice protects your shop on parts warranties and state/provincial repair compliance."
      },
      {
        title: "Separate diagnostic scan time from teardown labor",
        detail: "Listing OBD/oscilloscope diagnostic time separately prevents customers from assuming diagnostics are free."
      },
      {
        title: "Break out shop supplies and fluid/tire disposal fees",
        detail: "Fluids, brake cleaner, rags, and hazardous waste disposal add up on every bay turn — itemize them cleanly."
      }
    ],
    faqs: [
      {
        q: "What should an auto mechanic include on a repair invoice?",
        a: "Include customer contact, vehicle year/make/model/mileage/VIN, diagnostic fee, labor hours and shop rate, itemized parts with part descriptions, shop supplies/disposal fees, tax, and warranty notes."
      },
      {
        q: "Can mobile mechanics send an estimate for customer approval before ordering parts?",
        a: "Yes — click Open in Full Workbench to save your estimate, request a parts deposit, and send a 1-tap client portal link by text or email."
      },
      {
        q: "Is NoteBill free for downloading mechanic PDF invoices?",
        a: "Yes. Customize any auto repair preset or paste your bay notes and export a clean PDF invoice right in your browser with no signup."
      }
    ]
  }
};

export const TRADE_CATALOG_LIST: TradePageConfig[] = Object.values(TRADE_PAGE_CONFIGS);
export const TRADE_ROUTE_PATHS: string[] = TRADE_CATALOG_LIST.map((trade) => trade.path);
