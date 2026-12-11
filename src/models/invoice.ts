import { z } from "zod";

const OptionalString = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }

  return value;
}, z.string().min(1).optional());

const OptionalNumber = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }

  return value;
}, z.number().finite().nonnegative().optional());

const PositiveNumber = z.preprocess((value) => {
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }

  return value;
}, z.number().finite().positive());

const CurrencyString = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }

  return value;
}, z.string().min(1).default("USD"));

const OptionalUrl = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }

  return value;
}, z.string().url().optional());

export const InvoiceDocumentTypeSchema = z.enum(["invoice", "estimate"]).default("invoice");

export const TaskSchema = z.object({
  description: z.string().min(1),
  hours: OptionalNumber,
  rate: OptionalNumber,
  amount: OptionalNumber,
  // User or source explicitly marked this labor line free / no-charge. Not an invented $0.
  explicitFree: z.boolean().optional()
});

export const WorkSessionSchema = z.object({
  date: OptionalString,
  tasks: z.array(TaskSchema).default([])
});

export const MaterialSchema = z.object({
  description: z.string().min(1),
  quantity: OptionalNumber,
  unitCost: OptionalNumber,
  amount: OptionalNumber,
  // User or source explicitly marked this material free / no-charge. Not an invented $0.
  explicitFree: z.boolean().optional()
});

export const StructuredInvoiceSchema = z.object({
  customerName: OptionalString,
  invoiceNumber: OptionalString,
  issueDate: OptionalString,
  dueDate: OptionalString,
  servicePeriodStart: OptionalString,
  servicePeriodEnd: OptionalString,
  workSessions: z.array(WorkSessionSchema).default([]),
  materials: z.array(MaterialSchema).default([]),
  notes: OptionalString
});

export const InvoiceLineItemSchema = z.object({
  id: OptionalString,
  type: z.enum(["labor", "material", "other"]).default("other"),
  description: z.string().min(1),
  quantity: OptionalNumber,
  unitPrice: OptionalNumber,
  amount: OptionalNumber,
  sourceSessionDate: OptionalString,
  // Only an explicit free / no-charge may be sent at $0.
  explicitFree: z.boolean().optional()
});

export const InvoiceDecisionSchema = z.object({
  kind: z.enum(["tax", "billing"]),
  prompt: z.string().min(1),
  sourceSnippet: OptionalString
});

export const OpenDecisionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["tax", "billing"]),
  prompt: z.string().min(1),
  sourceSnippet: OptionalString,
  keywords: z.array(z.string().min(1)).optional(),
  // Projections of authoritative billing-evidence ledger facts (AG-093/AG-094).
  subjectId: OptionalString,
  evidenceField: z.enum(["quantity", "price", "cost", "rate"]).optional()
});

export const InvoiceAuditSchema = z.object({
  assumptions: z.array(z.string()).default([]),
  decisions: z.array(InvoiceDecisionSchema).default([]),
  unparsedLines: z.array(z.string()).default([])
});

export const PaymentRecordSchema = z.object({
  id: z.string().min(1),
  amount: PositiveNumber,
  paidAt: OptionalString,
  note: OptionalString,
  // Provider evidence for payments applied through atomic settlement.
  // Manual payments leave these unset. `amountMinor` is the authoritative
  // integer amount Stripe collected; `amount` stays the major-unit view.
  provider: OptionalString,
  providerPaymentIntentId: OptionalString,
  providerEventId: OptionalString,
  currency: OptionalString,
  amountMinor: z.number().int().nonnegative().optional()
});

export const PaymentLinkRecordSchema = z.object({
  id: z.string().min(1),
  provider: z.literal("stripe").default("stripe"),
  providerPaymentLinkId: OptionalString,
  // Amount the link collects, in minor units, captured at creation time.
  // A settlement may only apply against a link whose amountMinor/currency
  // match what the provider actually collected.
  amountMinor: z.number().int().nonnegative(),
  currency: CurrencyString,
  // Monetary revision of the invoice when the link was minted. Any monetary
  // edit bumps the revision and supersedes the link.
  invoiceRevision: z.number().int().nonnegative().default(0),
  status: z.enum(["active", "superseded", "paid"]),
  createdAt: z.string().min(1),
  deactivatedAt: OptionalString
});

export const UnmatchedPaymentRecordSchema = z.object({
  id: z.string().min(1),
  provider: z.literal("stripe").default("stripe"),
  providerPaymentIntentId: z.string().min(1),
  providerEventId: OptionalString,
  paymentLinkRecordId: OptionalString,
  // What the provider actually collected (minor units) versus what the
  // invoice/link expected. Captured durably for reconciliation; an unmatched
  // payment never changes balance or status.
  amountMinor: z.number().int().nonnegative(),
  currency: z.string().min(1),
  expectedAmountMinor: z.number().int().nonnegative().optional(),
  reason: z.string().min(1),
  receivedAt: z.string().min(1)
});

export const PaymentMethodKindSchema = z.enum(["cheque", "etransfer", "bank_transfer", "cash", "custom"]);

export const PaymentMethodSchema = z.object({
  id: z.string().min(1),
  kind: PaymentMethodKindSchema,
  label: OptionalString,
  details: OptionalString,
  enabled: z.boolean().optional().default(true)
});

export const JobPhotoSchema = z.object({
  id: z.string().min(1),
  dataUrl: z.string().min(1).max(2_000_000),
  caption: OptionalString,
  stage: z.enum(["before", "after", "progress"]).optional()
});

export const QuoteOptionSchema = z.object({
  id: z.string().min(1),
  tier: z.enum(["good", "better", "best"]),
  label: z.string().min(1),
  description: OptionalString,
  amount: z.number().finite().nonnegative(),
  recommended: z.boolean().optional()
});

export const QuoteApprovalSchema = z.object({
  approvedBy: z.string().min(1),
  approvedAt: z.string().min(1),
  selectedOptionId: OptionalString,
  signatureDataUrl: z.string().max(400_000).optional(),
  note: OptionalString
});

export const ClientPaymentNoticeSchema = z.object({
  method: z.string().min(1),
  sentAt: z.string().min(1),
  note: OptionalString
});

export const FinishedInvoiceSchema = z.object({
  documentType: InvoiceDocumentTypeSchema,
  invoiceNumber: OptionalString,
  issueDate: OptionalString,
  dueDate: OptionalString,
  servicePeriodStart: OptionalString,
  servicePeriodEnd: OptionalString,
  customerName: OptionalString,
  currency: CurrencyString,
  lineItems: z.array(InvoiceLineItemSchema).min(1),
  notes: OptionalString,
  paymentLinkUrl: OptionalUrl,
  portalAccessToken: OptionalString,
  discountAmount: OptionalNumber,
  discountReason: OptionalString,
  subtotal: OptionalNumber,
  total: OptionalNumber,
  balanceDue: OptionalNumber,
  paymentRecords: z.array(PaymentRecordSchema).default([]),
  paymentMethods: z.array(PaymentMethodSchema).default([]),
  // Server-owned payment-link state. Bumped on every monetary edit; clients
  // cannot mint a valid settlement by writing these fields (settlement still
  // requires provider evidence), and the save route preserves the stored
  // values rather than trusting the request body.
  monetaryRevision: z.number().int().nonnegative().default(0),
  paymentLinks: z.array(PaymentLinkRecordSchema).default([]),
  unmatchedPayments: z.array(UnmatchedPaymentRecordSchema).default([]),
  jobPhotos: z.array(JobPhotoSchema).max(4).optional(),
  depositPercent: OptionalNumber,
  depositAmount: OptionalNumber,
  quoteOptions: z.array(QuoteOptionSchema).max(3).optional(),
  quoteApproval: QuoteApprovalSchema.optional(),
  clientPaymentNotice: ClientPaymentNoticeSchema.optional(),
  tipEnabled: z.boolean().optional(),
  cardFeePassThrough: z.boolean().optional(),
  materialsMarkupPercent: OptionalNumber,
  hideMaterialsBreakdown: z.boolean().optional()
});

export const RecordPaymentRequestSchema = z.object({
  amount: PositiveNumber,
  paidAt: OptionalString,
  note: OptionalString
});

export const RemovePaymentRequestSchema = z.object({
  paymentId: z.string().min(1)
});

export const ChangeLineWordingRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  lineItemId: z.string().min(1),
  tone: OptionalString
});

export const ChangeNotesWordingRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  tone: OptionalString
});

export const ChangeDescriptionsWordingRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  tone: OptionalString
});

export const FullInvoiceRewordRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  tone: OptionalString
});

export const InvoiceEditRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  instruction: z.string().min(1)
});

export const InvoiceEditResponseSchema = z.object({
  invoice: FinishedInvoiceSchema,
  followUp: OptionalString
});

export const LaborPricingChoiceSchema = z.discriminatedUnion("billingType", [
  z.object({
    billingType: z.literal("hourly"),
    rate: PositiveNumber,
    lineHours: z.array(PositiveNumber).min(1)
  }),
  z.object({
    billingType: z.literal("flat"),
    flatAmount: PositiveNumber
  })
]);

export const LaborPricingFollowUpRequestSchema = z.object({
  structuredInvoice: StructuredInvoiceSchema,
  laborPricing: LaborPricingChoiceSchema,
  sourceText: OptionalString,
  lastUserMessage: OptionalString,
  mode: z.enum(["full", "fast"]).optional()
});

export const DiscountFollowUpRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  discountAmount: PositiveNumber,
  discountReason: OptionalString
});

export const InvoiceAuditRequestSchema = z.object({
  sourceText: z.string().min(1),
  structuredInvoice: StructuredInvoiceSchema,
  lastUserMessage: OptionalString
});

export const DecisionActionSchema = z.object({
  type: z.enum([
    "include",
    "exclude",
    "tax_apply",
    "tax_skip",
    "bulk_include",
    "bulk_exclude",
    "set_value",
    "waive"
  ]),
  id: OptionalString,
  kind: z.enum(["tax", "billing"]).optional(),
  snippet: OptionalString,
  // Deterministic answer for ledger-backed missing price/rate/quantity decisions.
  value: OptionalNumber
});

export const ApplyDecisionRequestSchema = z.object({
  structuredInvoice: StructuredInvoiceSchema,
  openDecisions: z.array(OpenDecisionSchema),
  assumptions: z.array(z.string()).default([]),
  unparsedLines: z.array(z.string()).default([]),
  decisionAction: DecisionActionSchema,
  pendingTaxRate: OptionalString,
  debugTiming: z.boolean().optional()
});

export const InvoicePdfExportRequestSchema = z.object({
  invoice: FinishedInvoiceSchema,
  fromDetails: OptionalString,
  businessRegistrations: z
    .array(
      z.object({
        id: z.string().optional(),
        kind: OptionalString,
        system: OptionalString,
        label: OptionalString,
        value: OptionalString,
        countryCode: OptionalString,
        regionCode: OptionalString,
        visible: z.boolean().optional()
      })
    )
    .optional(),
  registrationBlockVisible: z.boolean().optional(),
  billToDetails: OptionalString,
  accentColor: OptionalString,
  stylePreset: OptionalString,
  logoUrl: OptionalString,
  logoVisible: z.boolean().optional(),
  notesVisible: z.boolean().optional(),
  headerLayout: z.enum(["split", "centered"]).optional(),
  spacingDensity: z.enum(["tight", "balanced", "airy"]).optional(),
  poweredByVisible: z.boolean().optional(),
  googleReviewUrl: OptionalUrl
});

export const SavedInvoiceStatusSchema = z.enum(["draft", "sent", "paid", "deleted"]);
export const SavedInvoiceSourceTypeSchema = z.enum(["text_input", "upload"]);

const SourceNoteSchema = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    return value;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  return trimmed.length > 20000 ? trimmed.slice(0, 20000) : trimmed;
}, z.string().min(1).max(20000).optional());

export const SavedInvoiceDataSchema = z.object({
  structuredInvoice: StructuredInvoiceSchema,
  finishedInvoice: FinishedInvoiceSchema,
  // Original job note the user typed. Not a price and not client-facing copy.
  sourceNote: SourceNoteSchema
});

export const SavedInvoiceSchema = z.object({
  invoiceId: z.string().uuid(),
  ownerId: z.string().min(1).default("local-default"),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  status: SavedInvoiceStatusSchema,
  previousStatus: SavedInvoiceStatusSchema.optional(),
  deletedAt: OptionalString,
  sourceType: SavedInvoiceSourceTypeSchema,
  // Reading a legacy stored row cannot establish its currency. Keep the
  // unknown value across file rewrites instead of applying new-draft USD.
  invoiceData: SavedInvoiceDataSchema.extend({
    finishedInvoice: FinishedInvoiceSchema.extend({
      currency: z.string().trim().nullish().transform((value) => value ?? "")
    })
  })
});

export const SaveInvoiceRequestSchema = z.object({
  confirmSave: z.literal(true),
  invoiceId: z.string().uuid().optional(),
  sourceType: SavedInvoiceSourceTypeSchema,
  invoiceData: SavedInvoiceDataSchema
});

export const UpdateInvoiceStatusRequestSchema = z.object({
  status: SavedInvoiceStatusSchema
});

export const InvoiceListItemSchema = z.object({
  invoiceId: z.string().uuid(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  status: SavedInvoiceStatusSchema,
  sourceType: SavedInvoiceSourceTypeSchema,
  documentType: InvoiceDocumentTypeSchema,
  invoiceNumber: OptionalString,
  customerName: OptionalString,
  total: OptionalNumber,
  balanceDue: OptionalNumber,
  dueDate: OptionalString,
  paymentLinkUrl: OptionalUrl,
  paymentRecords: z.array(PaymentRecordSchema).default([]),
  // True unless the invoice matches canCopySharePack (client, priced line, total > 0, money gate clear).
  sendBlocked: z.boolean()
});

export const RecentClientContextItemSchema = z.object({
  invoiceId: z.string().uuid(),
  invoiceNumber: OptionalString,
  updatedAt: z.string().datetime(),
  servicePeriodStart: OptionalString,
  servicePeriodEnd: OptionalString,
  total: OptionalNumber,
  notes: OptionalString,
  lineItemDescriptions: z.array(z.string().min(1)).default([])
});

export type StructuredInvoice = z.infer<typeof StructuredInvoiceSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type Material = z.infer<typeof MaterialSchema>;
type FinishedInvoiceOutput = z.infer<typeof FinishedInvoiceSchema>;
export type FinishedInvoice = Omit<
  FinishedInvoiceOutput,
  | "documentType"
  | "paymentRecords"
  | "paymentMethods"
  | "monetaryRevision"
  | "paymentLinks"
  | "unmatchedPayments"
> &
  Partial<
    Pick<
      FinishedInvoiceOutput,
      | "documentType"
      | "paymentRecords"
      | "paymentMethods"
      | "monetaryRevision"
      | "paymentLinks"
      | "unmatchedPayments"
    >
  >;
export type InvoiceLineItem = z.infer<typeof InvoiceLineItemSchema>;
export type PaymentRecord = z.infer<typeof PaymentRecordSchema>;
export type PaymentLinkRecord = z.infer<typeof PaymentLinkRecordSchema>;
export type UnmatchedPaymentRecord = z.infer<typeof UnmatchedPaymentRecordSchema>;
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export type InvoiceDocumentType = z.infer<typeof InvoiceDocumentTypeSchema>;
export type LaborPricingChoice = z.infer<typeof LaborPricingChoiceSchema>;
export type SavedInvoice = z.infer<typeof SavedInvoiceSchema>;
export type SavedInvoiceStatus = z.infer<typeof SavedInvoiceStatusSchema>;
export type SavedInvoiceSourceType = z.infer<typeof SavedInvoiceSourceTypeSchema>;
export type SavedInvoiceData = z.infer<typeof SavedInvoiceDataSchema>;
export type InvoiceListItem = z.infer<typeof InvoiceListItemSchema>;
export type RecentClientContextItem = z.infer<typeof RecentClientContextItemSchema>;
export type OpenDecision = z.infer<typeof OpenDecisionSchema>;
export type DecisionAction = z.infer<typeof DecisionActionSchema>;
export type JobPhoto = z.infer<typeof JobPhotoSchema>;
export type QuoteOption = z.infer<typeof QuoteOptionSchema>;
export type QuoteApproval = z.infer<typeof QuoteApprovalSchema>;
export type ClientPaymentNotice = z.infer<typeof ClientPaymentNoticeSchema>;
