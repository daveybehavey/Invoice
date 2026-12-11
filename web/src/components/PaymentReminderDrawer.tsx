import { useEffect, useState } from "react";
import { Bell, CalendarClock, CheckCircle2, Clock3, Eye, Loader2, Send, X } from "lucide-react";
import { fetchInvoiceReminders, getSavedInvoiceById, saveInvoiceReminders, sendInvoiceReminder } from "../lib/api";
import { formatMoney } from "../lib/money";
import { getReminderMoney } from "../../../src/lib/reminderMoney";
import type {
  FinishedInvoice,
  InvoiceReminderHistoryItem,
  ReminderTemplateTone,
  SavedInvoiceListItem
} from "../lib/types";

const DAY_PRESETS = [1, 3, 7, 14, 30] as const;

const TEMPLATE_PRESETS: Record<Exclude<ReminderTemplateTone, "custom">, { label: string; text: string }> = {
  friendly: {
    label: "Friendly",
    text: "Hi {{clientName}}, just checking in on invoice {{invoiceNumber}} ({{amountDue}}), due {{dueDate}}. Let me know if you need another copy or payment link!"
  },
  past_due: {
    label: "Polite Overdue",
    text: "Hi {{clientName}}, friendly reminder that invoice {{invoiceNumber}} for {{amountDue}} was due {{dueDate}}. You can pay online anytime using the link below — thank you!"
  },
  firm: {
    label: "Firm Follow-up",
    text: "Hi {{clientName}}, following up again on overdue invoice {{invoiceNumber}} ({{amountDue}}, due {{dueDate}}). Please settle the balance at your earliest convenience or reply if anything needs sorting out."
  }
};

function renderPreview(template: string, inv: SavedInvoiceListItem, amountDue: string): string {
  const clientName = inv.customerName?.trim() || "there";
  const invoiceNumber = inv.invoiceNumber?.trim() || "your invoice";
  const dueDate = inv.dueDate?.trim() || "soon";
  return template
    .replace(/\{\{\s*clientName\s*\}\}/gi, () => clientName)
    .replace(/\{\{\s*invoiceNumber\s*\}\}/gi, () => invoiceNumber)
    .replace(/\{\{\s*amountDue\s*\}\}/gi, () => amountDue)
    .replace(/\{\{\s*dueDate\s*\}\}/gi, () => dueDate)
    .trim();
}

function formatOutcomeBadge(item: InvoiceReminderHistoryItem): { label: string; className: string } {
  if (item.outcomeKind === "delivered") {
    return { label: "Delivered", className: "bg-[#E8F5EE] text-[#0F5132]" };
  }
  if (item.outcomeKind === "accepted") {
    return { label: "Sent", className: "bg-blue-50 text-blue-700" };
  }
  if (item.outcomeKind === "failed") {
    return { label: "Failed", className: "bg-[#FFF1F2] text-[#9F1239]" };
  }
  if (item.outcomeKind === "recorded" || item.mode === "record_only") {
    return { label: "Logged (no email key)", className: "bg-[#F5F6F2] text-[#47554E]" };
  }
  return { label: item.status, className: "bg-[#FEF3C7] text-[#B45309]" };
}

export function PaymentReminderDrawer({
  invoice,
  onClose,
  onReminderSent,
  showToast
}: {
  invoice: SavedInvoiceListItem;
  onClose: () => void;
  onReminderSent: () => void;
  showToast: (msg: string, tone?: "success" | "info" | "warning" | "error") => void;
}) {
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState<FinishedInvoice | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [scheduleDays, setScheduleDays] = useState<number[]>([3, 7, 14]);
  const [templateTone, setTemplateTone] = useState<ReminderTemplateTone>("past_due");
  const [customTemplate, setCustomTemplate] = useState(TEMPLATE_PRESETS.past_due.text);
  const [scheduledDates, setScheduledDates] = useState<Array<{ dayOffset: number; dateIso: string }>>([]);
  const [history, setHistory] = useState<InvoiceReminderHistoryItem[]>([]);

  const loadState = async () => {
    setLoading(true);
    setLoadError(false);
    setFinished(null);
    try {
      const [data, saved] = await Promise.all([
        fetchInvoiceReminders(invoice.invoiceId),
        getSavedInvoiceById(invoice.invoiceId)
      ]);
      if (saved.invoiceId !== invoice.invoiceId) throw new Error("Invoice details could not be verified.");
      setFinished(saved.invoiceData.finishedInvoice);
      setEnabled(data.prefs.enabled);
      setScheduleDays(data.prefs.scheduleDays);
      setTemplateTone(data.prefs.templateTone);
      setCustomTemplate(data.prefs.customTemplate);
      setScheduledDates(data.scheduledDates);
      setHistory(data.history);
    } catch (err) {
      setLoadError(true);
      showToast(err instanceof Error ? err.message : "Could not load reminder settings.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadState();
  }, [invoice.invoiceId]);

  const money = getReminderMoney(finished);
  const formattedBalance = money && formatMoney(money.balance, money.currency);
  const previewText = formattedBalance === null ? "" : renderPreview(customTemplate, invoice, formattedBalance);
  const canSend = !loading && !loadError && !sending && !saving && invoice.status === "sent"
    && money !== null && money.balance > 0 && previewText.length > 0;

  const toggleDay = (day: number) => {
    setScheduleDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    try {
      const res = await saveInvoiceReminders(invoice.invoiceId, {
        enabled,
        scheduleDays,
        templateTone,
        customTemplate
      });
      setScheduledDates(res.scheduledDates);
      setHistory(res.history);
      showToast("Reminder schedule & template saved!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save reminder settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRemindNow = async () => {
    if (!canSend || !money) return;
    setSending(true);
    try {
      await saveInvoiceReminders(invoice.invoiceId, {
        enabled,
        scheduleDays,
        templateTone,
        customTemplate
      });
      const res = await sendInvoiceReminder(invoice.invoiceId, previewText, money);
      showToast(res.warning || "Payment reminder sent!", res.warning ? "warning" : "success");
      await loadState();
      onReminderSent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not send reminder.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#101915]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Reminder Schedule & History"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E7E3] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reminder drawer"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#6B7A72] hover:bg-[#F5F6F2]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#B45309]">
          <Bell className="h-3.5 w-3.5" /> Payment Reminders
        </div>
        <h2 className="mt-2 font-serif text-2xl font-bold text-[#101915]">
          {invoice.customerName || "Unnamed Client"} · {invoice.invoiceNumber || "Invoice"}
        </h2>
        <p className="mt-1 text-xs text-[#47554E]">
          Open balance{" "}
          <span className="font-mono font-bold text-[#0F5132]">
            {loading ? "Loading…" : formattedBalance ?? "Balance unavailable"}
          </span>
          {invoice.dueDate ? ` · Due ${invoice.dueDate}` : ""}
          {invoice.delivery?.recipientEmail ? ` · To ${invoice.delivery.recipientEmail}` : ""}
        </p>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-[#0F5132]" />
          </div>
        ) : loadError ? (
          <p className="mt-5 text-sm" role="alert">Reminder settings unavailable. Close and reopen to retry.</p>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Schedule Controls */}
            <div className="rounded-xl border border-[#E2E7E3] bg-[#F5F6F2]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#47554E]">
                  <CalendarClock className="h-4 w-4 text-[#0F5132]" />
                  <span>Overdue Reminder Schedule</span>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#101915]">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#0F5132]"
                  />
                  <span>{enabled ? "Auto-reminders enabled" : "Paused"}</span>
                </label>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {DAY_PRESETS.map((day) => {
                  const active = scheduleDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#0F5132] bg-[#0F5132] text-white"
                          : "border-[#D9E0DC] bg-white text-[#47554E] hover:bg-[#E8F5EE]"
                      }`}
                    >
                      +{day}d overdue
                    </button>
                  );
                })}
              </div>

              {scheduledDates.length > 0 && enabled && (
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#47554E]">
                  {scheduledDates.map((d) => (
                    <span key={d.dayOffset} className="rounded-md bg-white px-2 py-0.5 font-mono border border-[#E2E7E3]">
                      +{d.dayOffset}d: {d.dateIso}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Editable Template */}
            <div className="rounded-xl border border-[#E2E7E3] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#47554E]">
                  Reminder Message Template
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(["friendly", "past_due", "firm"] as const).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => {
                        setTemplateTone(tone);
                        setCustomTemplate(TEMPLATE_PRESETS[tone].text);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        templateTone === tone
                          ? "bg-[#101915] text-white"
                          : "bg-[#F5F6F2] text-[#47554E] hover:bg-[#E8F5EE]"
                      }`}
                    >
                      {TEMPLATE_PRESETS[tone].label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                aria-label="Reminder message template"
                value={customTemplate}
                onChange={(e) => {
                  setTemplateTone("custom");
                  setCustomTemplate(e.target.value);
                }}
                className="mt-2.5 w-full rounded-xl border border-[#D9E0DC] bg-[#F5F6F2]/40 p-3 text-xs leading-relaxed text-[#101915] outline-none focus:border-[#0F5132] focus:bg-white"
              />

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7A72]">
                <span>Insert variable:</span>
                {["{{clientName}}", "{{invoiceNumber}}", "{{amountDue}}", "{{dueDate}}"].map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => {
                      setTemplateTone("custom");
                      setCustomTemplate((prev) => `${prev}${prev.endsWith(" ") ? "" : " "}${token}`);
                    }}
                    className="rounded border border-[#D9E0DC] bg-[#F5F6F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#101915] hover:border-[#0F5132]"
                  >
                    {token}
                  </button>
                ))}
              </div>

              <div className="mt-3 rounded-xl bg-[#F5F6F2] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7A72]">
                  Message Preview
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#101915]">{formattedBalance === null ? "Verify the saved invoice balance and currency before sending a reminder." : previewText}</p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleSaveSchedule()}
                disabled={saving || sending}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#D9E0DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#101915] hover:bg-[#F5F6F2] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4 text-[#0F5132]" />
                <span>{saving ? "Saving..." : "Save Schedule"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRemindNow()}
                disabled={!canSend}
                title={invoice.status !== "sent" ? "Send the invoice first before sending a payment reminder." : ""}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F5132] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#146C43] disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{sending ? "Sending..." : "Remind Now"}</span>
              </button>
            </div>

            {/* Reminder History */}
            <div className="border-t border-[#E2E7E3] pt-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#47554E]">
                <Clock3 className="h-4 w-4 text-[#0F5132]" />
                <span>Reminder History ({history.length})</span>
              </div>
              {history.length === 0 ? (
                <p className="mt-2 text-xs text-[#6B7A72]">
                  No payment reminders sent yet for this invoice.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {history.map((item) => {
                    const badge = formatOutcomeBadge(item);
                    return (
                      <li
                        key={item.claimId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E7E3] bg-[#F5F6F2]/40 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#101915]">
                            To {item.recipientEmail}
                          </div>
                          <div className="font-mono text-[11px] text-[#6B7A72]">
                            {new Date(item.updatedAt).toLocaleString()} · {item.purpose.replace(/_/g, " ")}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.openedAt && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132]">
                              <Eye className="h-3 w-3" /> Opened
                            </span>
                          )}
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
