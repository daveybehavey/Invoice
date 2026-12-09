export type RecurringCadence = "weekly" | "biweekly" | "monthly" | "custom";

export interface RecurringInvoiceSchedule {
  id: string;
  customerName: string;
  customerEmail?: string;
  serviceDescription: string;
  amount: number;
  currency: string;
  cadence: RecurringCadence;
  customIntervalDays?: number;
  nextRunDate: string; // YYYY-MM-DD
  autoDraft: boolean;
  paused: boolean;
  lastGeneratedAt?: string;
  lastGeneratedOccurrenceKey?: string;
  createdAt: string;
}

export function buildRecurringOccurrenceKey(
  schedule: Pick<RecurringInvoiceSchedule, "id" | "nextRunDate">
): string {
  const scheduleId = schedule.id.trim();
  const occurrenceDate = schedule.nextRunDate.slice(0, 10);
  return `${scheduleId}::${occurrenceDate}`;
}

function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function clampCustomIntervalDays(days?: number): number {
  if (typeof days !== "number" || !Number.isFinite(days)) return 30;
  return Math.max(1, Math.min(365, Math.round(days)));
}

export function computeNextRunDate(
  fromDateIso: string,
  cadence: RecurringCadence,
  customIntervalDays?: number
): string {
  const base = parseIsoDateUtc(fromDateIso);

  if (cadence === "weekly") {
    base.setUTCDate(base.getUTCDate() + 7);
    return toIsoDateUtc(base);
  }
  if (cadence === "biweekly") {
    base.setUTCDate(base.getUTCDate() + 14);
    return toIsoDateUtc(base);
  }
  if (cadence === "custom") {
    base.setUTCDate(base.getUTCDate() + clampCustomIntervalDays(customIntervalDays));
    return toIsoDateUtc(base);
  }

  // Monthly with safe end-of-month clamping (e.g. Jan 31 -> Feb 28/29)
  const startYear = base.getUTCFullYear();
  const startMonth = base.getUTCMonth();
  const startDay = base.getUTCDate();
  const targetYear = startMonth === 11 ? startYear + 1 : startYear;
  const targetMonth = (startMonth + 1) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, lastDayOfTargetMonth);
  return toIsoDateUtc(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function formatCadenceLabel(
  cadence: RecurringCadence,
  customIntervalDays?: number
): string {
  switch (cadence) {
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Every 2 weeks";
    case "monthly":
      return "Monthly";
    case "custom": {
      const days = clampCustomIntervalDays(customIntervalDays);
      return days === 1 ? "Every day" : `Every ${days} days`;
    }
  }
}

export function isScheduleDue(
  schedule: RecurringInvoiceSchedule,
  todayIso: string = new Date().toISOString().slice(0, 10)
): boolean {
  if (schedule.paused) return false;
  return schedule.nextRunDate.slice(0, 10) <= todayIso.slice(0, 10);
}

export function advanceScheduleAfterDraft(
  schedule: RecurringInvoiceSchedule,
  todayIso: string = new Date().toISOString().slice(0, 10)
): RecurringInvoiceSchedule {
  const today = todayIso.slice(0, 10);
  const anchor = schedule.nextRunDate.slice(0, 10) > today ? schedule.nextRunDate.slice(0, 10) : today;
  const nextRunDate = computeNextRunDate(anchor, schedule.cadence, schedule.customIntervalDays);
  return {
    ...schedule,
    nextRunDate,
    lastGeneratedAt: new Date().toISOString(),
    lastGeneratedOccurrenceKey: buildRecurringOccurrenceKey(schedule)
  };
}

export function getDueAutoDraftSchedules(
  schedules: RecurringInvoiceSchedule[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): RecurringInvoiceSchedule[] {
  return schedules.filter((schedule) => schedule.autoDraft && isScheduleDue(schedule, todayIso));
}

export function selectDueAutoDraftSchedules(
  schedules: RecurringInvoiceSchedule[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  updatedSchedules: RecurringInvoiceSchedule[];
  dueSchedules: RecurringInvoiceSchedule[];
} {
  const dueSchedules: RecurringInvoiceSchedule[] = [];
  const updatedSchedules = schedules.map((schedule) => {
    if (!schedule.autoDraft || !isScheduleDue(schedule, todayIso)) {
      return schedule;
    }
    dueSchedules.push(schedule);
    return advanceScheduleAfterDraft(schedule, todayIso);
  });
  return { updatedSchedules, dueSchedules };
}
