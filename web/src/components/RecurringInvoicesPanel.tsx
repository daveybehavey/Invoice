import { useState, type FormEvent } from "react";
import { CalendarClock, FilePlus2, Pause, Play, Plus, Repeat, Trash2, X } from "lucide-react";
import { formatMoney, roundToCents } from "../lib/money";
import {
  advanceScheduleAfterDraft,
  buildDraftFromRecurringSchedule,
  clampCustomIntervalDays,
  formatCadenceLabel,
  isScheduleDue,
  type RecurringCadence,
  type RecurringInvoiceSchedule
} from "../lib/recurringInvoices";
import type { ActiveDraft, BusinessProfile } from "../lib/types";

interface RecurringInvoicesPanelProps {
  schedules: RecurringInvoiceSchedule[];
  profile: BusinessProfile;
  todayIso: string;
  onChangeSchedules: (next: RecurringInvoiceSchedule[]) => void;
  onOpenDraft: (draft: ActiveDraft) => void;
  onToast: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}

export function RecurringInvoicesPanel({
  schedules,
  profile,
  todayIso,
  onChangeSchedules,
  onOpenDraft,
  onToast
}: RecurringInvoicesPanelProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [cadence, setCadence] = useState<RecurringCadence>("monthly");
  const [customDaysInput, setCustomDaysInput] = useState("14");
  const [nextRunDate, setNextRunDate] = useState(todayIso);
  const [autoDraft, setAutoDraft] = useState(true);

  const activeCount = schedules.filter((s) => !s.paused).length;
  const dueCount = schedules.filter((s) => isScheduleDue(s, todayIso)).length;

  const resetForm = () => {
    setCustomerName("");
    setCustomerEmail("");
    setServiceDescription("");
    setAmountInput("");
    setCadence("monthly");
    setCustomDaysInput("14");
    setNextRunDate(todayIso);
    setAutoDraft(true);
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    const trimmedService = serviceDescription.trim();
    const parsedAmount = roundToCents(Number.parseFloat(amountInput));

    if (!trimmedName || !trimmedService) {
      onToast("Enter a client name and repeat service description.", "warning");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      onToast("Enter a recurring amount greater than $0.", "warning");
      return;
    }

    const customIntervalDays =
      cadence === "custom" ? clampCustomIntervalDays(Number.parseInt(customDaysInput, 10)) : undefined;

    const created: RecurringInvoiceSchedule = {
      id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      customerName: trimmedName,
      customerEmail: customerEmail.trim() || undefined,
      serviceDescription: trimmedService,
      amount: parsedAmount,
      currency: profile.defaultCurrency || "USD",
      cadence,
      customIntervalDays,
      nextRunDate: nextRunDate || todayIso,
      autoDraft,
      paused: false,
      createdAt: new Date().toISOString()
    };

    onChangeSchedules([created, ...schedules]);
    resetForm();
    setFormOpen(false);
    onToast(`Added recurring schedule for ${trimmedName}.`, "success");
  };

  const handleTogglePause = (id: string) => {
    const next = schedules.map((item) =>
      item.id === id ? { ...item, paused: !item.paused } : item
    );
    const target = next.find((item) => item.id === id);
    onChangeSchedules(next);
    if (target) {
      onToast(
        target.paused
          ? `Paused recurring invoices for ${target.customerName}.`
          : `Resumed recurring invoices for ${target.customerName}.`,
        "info"
      );
    }
  };

  const handleToggleAutoDraft = (id: string) => {
    const next = schedules.map((item) =>
      item.id === id ? { ...item, autoDraft: !item.autoDraft } : item
    );
    onChangeSchedules(next);
  };

  const handleGenerateNow = (schedule: RecurringInvoiceSchedule) => {
    const draft = buildDraftFromRecurringSchedule(schedule, profile, todayIso);
    const next = schedules.map((item) =>
      item.id === schedule.id ? advanceScheduleAfterDraft(item, todayIso) : item
    );
    onChangeSchedules(next);
    onToast(`Draft created for ${schedule.customerName}.`, "success");
    onOpenDraft(draft);
  };

  const handleDelete = (id: string) => {
    onChangeSchedules(schedules.filter((item) => item.id !== id));
    onToast("Removed recurring schedule.", "info");
  };

  return (
    <section
      data-testid="recurring-invoices-panel"
      aria-label="Recurring Invoices"
      className="rounded-2xl border border-[#E2E7E3] bg-white p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Repeat className="h-4 w-4 shrink-0 text-[#0F5132]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#101915]">Recurring Invoices</h2>
            <span className="rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#0F5132]">
              {activeCount} active
            </span>
            {dueCount > 0 && (
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                {dueCount} due
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#6B7A72]">
            Repeat schedules for lawn care, pool service, and maintenance clients.
          </p>
        </div>

        <button
          type="button"
          data-testid="recurring-add-btn"
          onClick={() => setFormOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#101915] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0F5132]"
        >
          {formOpen ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Schedule</span>
            </>
          )}
        </button>
      </div>

      {formOpen && (
        <form
          data-testid="recurring-invoice-form"
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#DCE5DF] bg-[#F5F6F2]/70 p-3.5 sm:grid-cols-2"
        >
          <div className="min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Client Name
            </label>
            <input
              type="text"
              required
              data-testid="recurring-client-input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Oak Bay Strata"
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Client Email (optional)
            </label>
            <input
              type="email"
              data-testid="recurring-email-input"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="billing@client.com"
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="min-w-0 sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Repeat Service Description
            </label>
            <input
              type="text"
              required
              data-testid="recurring-service-input"
              value={serviceDescription}
              onChange={(e) => setServiceDescription(e.target.value)}
              placeholder="e.g. Monthly landscaping & hedge maintenance"
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Amount ({profile.defaultCurrency})
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              data-testid="recurring-amount-input"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="250.00"
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Schedule Frequency
            </label>
            <select
              data-testid="recurring-cadence-select"
              value={cadence}
              onChange={(e) => setCadence(e.target.value as RecurringCadence)}
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F5132]"
            >
              <option value="weekly">Weekly (every 7 days)</option>
              <option value="biweekly">Every 2 weeks (14 days)</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Custom interval (days)</option>
            </select>
          </div>

          {cadence === "custom" && (
            <div className="min-w-0">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
                Every N Days
              </label>
              <input
                type="number"
                min="1"
                max="365"
                data-testid="recurring-custom-days-input"
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#0F5132]"
              />
            </div>
          )}

          <div className="min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7A72]">
              Next Invoice Date
            </label>
            <input
              type="date"
              data-testid="recurring-next-date-input"
              value={nextRunDate}
              onChange={(e) => setNextRunDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D9E0DC] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E7E3] bg-white px-3 py-2.5 sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#101915]">
              <input
                type="checkbox"
                data-testid="recurring-autodraft-checkbox"
                checked={autoDraft}
                onChange={(e) => setAutoDraft(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0F5132]"
              />
              <span>Auto-create local draft when next invoice date arrives</span>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setFormOpen(false);
              }}
              className="min-h-[44px] rounded-xl border border-[#D9E0DC] bg-white px-4 py-2 text-xs font-semibold text-[#4A5A52] hover:bg-[#F5F6F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="recurring-save-btn"
              className="min-h-[44px] rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-bold text-white hover:bg-[#146C43]"
            >
              Save Recurring Schedule
            </button>
          </div>
        </form>
      )}

      {schedules.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {schedules.map((schedule) => {
            const due = isScheduleDue(schedule, todayIso);
            return (
              <div
                key={schedule.id}
                data-testid={`recurring-card-${schedule.id}`}
                className={`min-w-0 flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                  schedule.paused
                    ? "border-[#E2E7E3] bg-[#F5F6F2]/70 opacity-85"
                    : due
                      ? "border-[#F59E0B]/50 bg-[#FFFBEB]/60"
                      : "border-[#E2E7E3] bg-[#F5F6F2]/40"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#101915]">
                        {schedule.customerName}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-[#4A5A52]">
                        {schedule.serviceDescription}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#0F5132]">
                      {formatMoney(schedule.amount, schedule.currency)}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#101915] ring-1 ring-[#E2E7E3]">
                      {formatCadenceLabel(schedule.cadence, schedule.customIntervalDays)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                        schedule.paused
                          ? "bg-[#E2E7E3] text-[#4A5A52]"
                          : due
                            ? "bg-[#FEF3C7] text-[#B45309]"
                            : "bg-[#E8F5EE] text-[#0F5132]"
                      }`}
                    >
                      <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      {schedule.paused
                        ? "Paused"
                        : due
                          ? `Due ${schedule.nextRunDate}`
                          : `Next ${schedule.nextRunDate}`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="recurring-create-draft-now"
                    onClick={() => handleGenerateNow(schedule)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F5132] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#146C43]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Create Draft</span>
                  </button>

                  <button
                    type="button"
                    data-testid="recurring-toggle-autodraft"
                    onClick={() => handleToggleAutoDraft(schedule.id)}
                    aria-pressed={schedule.autoDraft}
                    className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      schedule.autoDraft
                        ? "border-[#0F5132]/30 bg-[#E8F5EE] text-[#0F5132]"
                        : "border-[#D9E0DC] bg-white text-[#6B7A72]"
                    }`}
                  >
                    Auto-draft: {schedule.autoDraft ? "ON" : "OFF"}
                  </button>

                  <button
                    type="button"
                    data-testid="recurring-toggle-pause"
                    onClick={() => handleTogglePause(schedule.id)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#D9E0DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#101915] hover:bg-[#F5F6F2]"
                  >
                    {schedule.paused ? (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={`Remove recurring schedule for ${schedule.customerName}`}
                    onClick={() => handleDelete(schedule.id)}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E2E7E3] bg-white text-[#6B7A72] hover:border-[#DC2626]/40 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        !formOpen && (
          <p className="mt-3 text-xs text-[#6B7A72]">
            No repeat schedules yet. Tap <strong>New Schedule</strong> to automate weekly, biweekly,
            monthly, or custom-day maintenance invoices.
          </p>
        )
      )}
    </section>
  );
}
