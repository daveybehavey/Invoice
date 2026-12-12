import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  isRuntimeStatePostgresEnabled,
  mutateRuntimeSnapshot,
  readRuntimeSnapshot
} from "./postgresRuntimeState.js";

const configuredStorePath = process.env.INVOICE_REMINDER_PREFS_STORE_FILE;
const storeFilePath = configuredStorePath
  ? path.resolve(process.cwd(), configuredStorePath)
  : path.resolve(process.cwd(), "data/invoice-reminder-prefs.json");
const storeDir = path.dirname(storeFilePath);
const runtimeStateBackend = isRuntimeStatePostgresEnabled() ? "postgres" : "file";
const REMINDER_PREFS_SNAPSHOT_KEY = "invoice_reminder_prefs";

export const DEFAULT_REMINDER_SCHEDULE_DAYS = [3, 7, 14] as const;

export const ReminderTemplateToneSchema = z.enum(["friendly", "past_due", "firm", "custom"]);
export type ReminderTemplateTone = z.infer<typeof ReminderTemplateToneSchema>;

export const REMINDER_TEMPLATE_PRESETS: Record<Exclude<ReminderTemplateTone, "custom">, string> = {
  friendly:
    "Hi {{clientName}}, just checking in on invoice {{invoiceNumber}} ({{amountDue}}), due {{dueDate}}. Let me know if you need another copy or payment link!",
  past_due:
    "Hi {{clientName}}, friendly reminder that invoice {{invoiceNumber}} for {{amountDue}} was due {{dueDate}}. You can pay online anytime using the link below — thank you!",
  firm:
    "Hi {{clientName}}, following up again on overdue invoice {{invoiceNumber}} ({{amountDue}}, due {{dueDate}}). Please settle the balance at your earliest convenience or reply if anything needs sorting out."
};

export const InvoiceReminderPrefsSchema = z.object({
  enabled: z.boolean().default(true),
  scheduleDays: z
    .array(z.number().int().min(1).max(120))
    .min(1)
    .max(6)
    .default([...DEFAULT_REMINDER_SCHEDULE_DAYS]),
  templateTone: ReminderTemplateToneSchema.default("past_due"),
  customTemplate: z.string().trim().min(1).max(1500).default(REMINDER_TEMPLATE_PRESETS.past_due),
  updatedAt: z.string().default("")
});
export type InvoiceReminderPrefs = z.infer<typeof InvoiceReminderPrefsSchema>;

const PrefsStoreSchema = z.object({
  entries: z.record(z.string(), InvoiceReminderPrefsSchema).default({})
});
type PrefsStore = z.infer<typeof PrefsStoreSchema>;

let mutationQueue: Promise<void> = Promise.resolve();

function buildEntryKey(ownerId: string, invoiceId: string): string {
  const ownerHash = createHash("sha256").update(ownerId.trim()).digest("hex").slice(0, 24);
  return `${ownerHash}:${invoiceId}`;
}

export function normalizeScheduleDays(days: number[]): number[] {
  const unique = Array.from(
    new Set(days.map((d) => Math.round(d)).filter((d) => Number.isFinite(d) && d >= 1 && d <= 120))
  ).sort((a, b) => a - b);
  return unique.length > 0 ? unique.slice(0, 6) : [...DEFAULT_REMINDER_SCHEDULE_DAYS];
}

export function computeScheduledReminderDates(
  dueDate: string | undefined | null,
  scheduleDays: number[]
): Array<{ dayOffset: number; dateIso: string }> {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) {
    return [];
  }
  const baseMs = Date.parse(`${dueDate.trim()}T00:00:00.000Z`);
  if (!Number.isFinite(baseMs)) return [];
  return normalizeScheduleDays(scheduleDays).map((dayOffset) => ({
    dayOffset,
    dateIso: new Date(baseMs + dayOffset * 86_400_000).toISOString().slice(0, 10)
  }));
}

export function renderReminderTemplate(
  template: string,
  vars: {
    clientName?: string | null;
    invoiceNumber?: string | null;
    amountDue?: string | null;
    dueDate?: string | null;
  }
): string {
  const clientName = vars.clientName?.trim() || "there";
  const invoiceNumber = vars.invoiceNumber?.trim() || "your invoice";
  const amountDue = vars.amountDue?.trim() || "your open balance";
  const dueDate = vars.dueDate?.trim() || "soon";
  return template
    .replace(/\{\{\s*clientName\s*\}\}/gi, () => clientName)
    .replace(/\{\{\s*invoiceNumber\s*\}\}/gi, () => invoiceNumber)
    .replace(/\{\{\s*amountDue\s*\}\}/gi, () => amountDue)
    .replace(/\{\{\s*dueDate\s*\}\}/gi, () => dueDate)
    .trim();
}

export function buildDefaultInvoiceReminderPrefs(): InvoiceReminderPrefs {
  return InvoiceReminderPrefsSchema.parse({
    enabled: true,
    scheduleDays: [...DEFAULT_REMINDER_SCHEDULE_DAYS],
    templateTone: "past_due",
    customTemplate: REMINDER_TEMPLATE_PRESETS.past_due,
    updatedAt: ""
  });
}

async function readStore(): Promise<PrefsStore> {
  if (runtimeStateBackend === "postgres") {
    return await readRuntimeSnapshot(REMINDER_PREFS_SNAPSHOT_KEY, PrefsStoreSchema, { entries: {} });
  }
  try {
    const raw = await fs.readFile(storeFilePath, "utf8");
    return PrefsStoreSchema.parse(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { entries: {} };
    }
    throw error;
  }
}

async function mutateStore(mutator: (store: PrefsStore) => Promise<void> | void): Promise<void> {
  const run = async () => {
    if (runtimeStateBackend === "postgres") {
      await mutateRuntimeSnapshot(
        REMINDER_PREFS_SNAPSHOT_KEY,
        PrefsStoreSchema,
        { entries: {} },
        async (current) => {
          const parsed = PrefsStoreSchema.parse(structuredClone(current));
          await mutator(parsed);
          return parsed;
        }
      );
      return;
    }
    const store = await readStore();
    await mutator(store);
    await fs.mkdir(storeDir, { recursive: true });
    const tmp = `${storeFilePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(store, null, 2)}\n`, "utf8");
    await fs.rename(tmp, storeFilePath);
  };
  const next = mutationQueue.then(run, run);
  mutationQueue = next.catch(() => undefined);
  await next;
}

export async function getInvoiceReminderPrefs(ownerId: string, invoiceId: string): Promise<InvoiceReminderPrefs> {
  const store = await readStore();
  const key = buildEntryKey(ownerId, invoiceId);
  return store.entries[key] ?? buildDefaultInvoiceReminderPrefs();
}

/** Return only explicitly saved settings, preserving legacy scheduling for other invoices. */
export async function getSavedReminderPrefsByInvoiceIds(ownerId: string, invoiceIds: string[]) {
  const prefs = new Map<string, InvoiceReminderPrefs>();
  if (!invoiceIds.length) return prefs;
  const store = await readStore();
  for (const invoiceId of invoiceIds) {
    const entry = store.entries[buildEntryKey(ownerId, invoiceId)];
    if (entry) prefs.set(invoiceId, entry);
  }
  return prefs;
}

export async function saveInvoiceReminderPrefs(input: {
  ownerId: string;
  invoiceId: string;
  enabled: boolean;
  scheduleDays: number[];
  templateTone: ReminderTemplateTone;
  customTemplate: string;
}): Promise<InvoiceReminderPrefs> {
  const parsed = InvoiceReminderPrefsSchema.parse({
    enabled: input.enabled,
    scheduleDays: normalizeScheduleDays(input.scheduleDays),
    templateTone: input.templateTone,
    customTemplate: input.customTemplate,
    updatedAt: new Date().toISOString()
  });
  await mutateStore((store) => {
    store.entries[buildEntryKey(input.ownerId, input.invoiceId)] = parsed;
  });
  return parsed;
}
