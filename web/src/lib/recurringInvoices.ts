import {
  getLocalDraftHistory,
  persistDraftLocally,
  type PersistLocalDraftResult
} from "./localStore.js";
import { computeDueDate, generateInvoiceNumber, roundToCents, syncFinishedInvoiceTotals } from "./money.js";
import {
  advanceScheduleAfterDraft,
  buildRecurringOccurrenceKey,
  clampCustomIntervalDays,
  computeNextRunDate,
  formatCadenceLabel,
  getDueAutoDraftSchedules,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringCadence,
  type RecurringInvoiceSchedule
} from "./recurringScheduleMath.js";
import type { ActiveDraft, BusinessProfile, FinishedInvoice, LocalDraftSnapshot } from "./types.js";

export {
  advanceScheduleAfterDraft,
  buildRecurringOccurrenceKey,
  clampCustomIntervalDays,
  computeNextRunDate,
  formatCadenceLabel,
  getDueAutoDraftSchedules,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringCadence,
  type RecurringInvoiceSchedule
};

const STORAGE_KEY = "notebill.v3.recurringSchedules";

export interface ProcessDueAutoDraftsDeps {
  loadSchedules: () => RecurringInvoiceSchedule[];
  saveSchedules: (schedules: RecurringInvoiceSchedule[]) => boolean;
  persistDraft: (draft: ActiveDraft) => PersistLocalDraftResult;
  loadDrafts: () => LocalDraftSnapshot[];
}

export interface ProcessDueAutoDraftsResult {
  schedules: RecurringInvoiceSchedule[];
  drafts: LocalDraftSnapshot[];
  createdCount: number;
  recoveredCount: number;
  failedCount: number;
  scheduleSaveFailed: boolean;
  processedOccurrenceKeys: string[];
  failedScheduleIds: string[];
}

export interface ManualRecurringDraftResult {
  persisted: boolean;
  alreadyPersisted: boolean;
  scheduleSaveFailed: boolean;
  draft: ActiveDraft | null;
  schedules: RecurringInvoiceSchedule[];
  drafts: LocalDraftSnapshot[];
}

export function buildDraftFromRecurringSchedule(
  schedule: RecurringInvoiceSchedule,
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10)
): ActiveDraft {
  const issueDate = todayIso.slice(0, 10);
  const occurrenceDate = schedule.nextRunDate.slice(0, 10);
  const occurrenceKey = buildRecurringOccurrenceKey(schedule);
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
          id: `rec_${schedule.id}_${occurrenceDate}`,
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
    recurringOccurrenceKey: occurrenceKey,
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

export function processDueRecurringAutoDrafts(
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10),
  deps: ProcessDueAutoDraftsDeps = {
    loadSchedules: getRecurringSchedules,
    saveSchedules: saveRecurringSchedules,
    persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
    loadDrafts: getLocalDraftHistory
  }
): ProcessDueAutoDraftsResult {
  const currentSchedules = deps.loadSchedules();
  const dueSchedules = getDueAutoDraftSchedules(currentSchedules, todayIso);
  let latestDrafts = deps.loadDrafts();

  if (dueSchedules.length === 0) {
    return {
      schedules: currentSchedules,
      drafts: latestDrafts,
      createdCount: 0,
      recoveredCount: 0,
      failedCount: 0,
      scheduleSaveFailed: false,
      processedOccurrenceKeys: [],
      failedScheduleIds: []
    };
  }

  const advancedById = new Map<string, RecurringInvoiceSchedule>();
  const processedOccurrenceKeys: string[] = [];
  const failedScheduleIds: string[] = [];
  let createdCount = 0;
  let recoveredCount = 0;

  for (const schedule of dueSchedules) {
    const occurrenceKey = buildRecurringOccurrenceKey(schedule);
    const draft = buildDraftFromRecurringSchedule(schedule, profile, todayIso);
    const persisted = deps.persistDraft(draft);
    latestDrafts = persisted.drafts;

    if (!persisted.persisted) {
      failedScheduleIds.push(schedule.id);
      continue;
    }

    advancedById.set(schedule.id, advanceScheduleAfterDraft(schedule, todayIso));
    processedOccurrenceKeys.push(occurrenceKey);
    if (persisted.alreadyPersisted) {
      recoveredCount += 1;
    } else {
      createdCount += 1;
    }
  }

  if (advancedById.size === 0) {
    return {
      schedules: currentSchedules,
      drafts: latestDrafts,
      createdCount,
      recoveredCount,
      failedCount: failedScheduleIds.length,
      scheduleSaveFailed: false,
      processedOccurrenceKeys,
      failedScheduleIds
    };
  }

  const nextSchedules = currentSchedules.map(
    (schedule) => advancedById.get(schedule.id) ?? schedule
  );
  const saved = deps.saveSchedules(nextSchedules);
  if (!saved) {
    return {
      schedules: deps.loadSchedules(),
      drafts: latestDrafts,
      createdCount,
      recoveredCount,
      failedCount: failedScheduleIds.length,
      scheduleSaveFailed: true,
      processedOccurrenceKeys,
      failedScheduleIds
    };
  }

  return {
    schedules: nextSchedules,
    drafts: latestDrafts,
    createdCount,
    recoveredCount,
    failedCount: failedScheduleIds.length,
    scheduleSaveFailed: false,
    processedOccurrenceKeys,
    failedScheduleIds
  };
}

export function runDueRecurringAutoDrafts(
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10)
): ProcessDueAutoDraftsResult {
  return processDueRecurringAutoDrafts(profile, todayIso);
}

export function runManualRecurringDraft(
  schedule: RecurringInvoiceSchedule,
  profile: BusinessProfile,
  todayIso: string = new Date().toISOString().slice(0, 10),
  deps: ProcessDueAutoDraftsDeps = {
    loadSchedules: getRecurringSchedules,
    saveSchedules: saveRecurringSchedules,
    persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
    loadDrafts: getLocalDraftHistory
  }
): ManualRecurringDraftResult {
  const currentSchedules = deps.loadSchedules();
  const builtDraft = buildDraftFromRecurringSchedule(schedule, profile, todayIso);
  const persisted = deps.persistDraft(builtDraft);

  if (!persisted.persisted) {
    return {
      persisted: false,
      alreadyPersisted: false,
      scheduleSaveFailed: false,
      draft: null,
      schedules: currentSchedules,
      drafts: persisted.drafts
    };
  }

  const nextSchedules = currentSchedules.map((item) =>
    item.id === schedule.id ? advanceScheduleAfterDraft(item, todayIso) : item
  );
  const saved = deps.saveSchedules(nextSchedules);
  return {
    persisted: true,
    alreadyPersisted: persisted.alreadyPersisted,
    scheduleSaveFailed: !saved,
    draft: persisted.snapshot?.draft ?? builtDraft,
    schedules: saved ? nextSchedules : deps.loadSchedules(),
    drafts: persisted.drafts
  };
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

export function saveRecurringSchedules(schedules: RecurringInvoiceSchedule[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    const serialized = JSON.stringify(schedules.slice(0, 100));
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return window.localStorage.getItem(STORAGE_KEY) === serialized;
  } catch {
    return false;
  }
}
