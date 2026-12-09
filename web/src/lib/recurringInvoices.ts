import { computeDueDate, generateInvoiceNumber, roundToCents, syncFinishedInvoiceTotals } from "./money";
import {
  advanceScheduleAfterDraft,
  clampCustomIntervalDays,
  computeNextRunDate,
  formatCadenceLabel,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringCadence,
  type RecurringInvoiceSchedule
} from "./recurringScheduleMath";
import type { ActiveDraft, BusinessProfile, FinishedInvoice } from "./types";

export {
  advanceScheduleAfterDraft,
  clampCustomIntervalDays,
  computeNextRunDate,
  formatCadenceLabel,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringCadence,
  type RecurringInvoiceSchedule
};

const STORAGE_KEY = "notebill.v3.recurringSchedules";

export function buildDraftFromRecurringSchedule(
  schedule: RecurringInvoiceSchedule,
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10)
): ActiveDraft {
  const issueDate = todayIso.slice(0, 10);
  const amount = roundToCents(Math.max(0, schedule.amount));
  const enabledMethods = (profile.defaultPaymentMethods || []).filter((m) => m.enabled);
  const cadenceLabel = formatCadenceLabel(schedule.cadence, schedule.customIntervalDays);

  const invoice: FinishedInvoice = syncFinishedInvoiceTotals(
    {
      documentType: "invoice",
      invoiceNumber: generateInvoiceNumber(),
      issueDate,
      dueDate: computeDueDate(issueDate, profile.defaultTerms),
      customerName: schedule.customerName.trim(),
      currency: schedule.currency || profile.defaultCurrency || "USD",
      lineItems: [
        {
          id: `rec_${schedule.id}_${issueDate}`,
          type: "labor",
          description: schedule.serviceDescription.trim(),
          quantity: 1,
          unitPrice: amount,
          amount
        }
      ],
      notes: `Recurring (${cadenceLabel}) — thank you for your business.`,
      paymentRecords: [],
      paymentMethods: enabledMethods,
      tipEnabled: profile.defaultTipEnabled,
      materialsMarkupPercent: profile.defaultMaterialsMarkupPercent || 0
    },
    profile.defaultTaxRate
  );

  return {
    sourceType: "text_input",
    rawInput: `${schedule.customerName} - ${schedule.serviceDescription} ($${amount.toFixed(2)}, ${cadenceLabel})`,
    customerEmail: schedule.customerEmail?.trim() || "",
    taxRate: profile.defaultTaxRate,
    paymentTerms: profile.defaultTerms,
    theme: profile.defaultTheme,
    invoice,
    openDecisions: [],
    assumptions: [],
    updatedAt: new Date().toISOString()
  };
}

export function collectDueAutoDrafts(
  schedules: RecurringInvoiceSchedule[],
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  updatedSchedules: RecurringInvoiceSchedule[];
  createdDrafts: ActiveDraft[];
} {
  const { updatedSchedules, dueSchedules } = selectDueAutoDraftSchedules(schedules, todayIso);
  const createdDrafts = dueSchedules.map((schedule) =>
    buildDraftFromRecurringSchedule(schedule, profile, todayIso)
  );
  return { updatedSchedules, createdDrafts };
}

export function getRecurringSchedules(): RecurringInvoiceSchedule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecurringInvoiceSchedule[]) : [];
  } catch {
    return [];
  }
}

export function saveRecurringSchedules(schedules: RecurringInvoiceSchedule[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(schedules.slice(0, 100)));
  } catch {
    // Best-effort persistence
  }
}
