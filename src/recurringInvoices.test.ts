import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { chromium, type Browser } from "playwright";

import {
  advanceScheduleAfterDraft,
  buildRecurringOccurrenceKey,
  computeNextRunDate,
  formatCadenceLabel,
  getDueAutoDraftSchedules,
  isScheduleDue,
  selectDueAutoDraftSchedules,
  type RecurringInvoiceSchedule
} from "../web/src/lib/recurringScheduleMath.js";
import {
  buildDraftFromRecurringSchedule,
  processDueRecurringAutoDrafts,
  runManualRecurringDraft
} from "../web/src/lib/recurringInvoices.js";
import {
  buildLocalDraftId,
  DEFAULT_BUSINESS_PROFILE,
  getLocalDraftHistory,
  persistDraftLocally
} from "../web/src/lib/localStore.js";
import type { LocalDraftSnapshot } from "../web/src/lib/types.js";

process.env.NODE_ENV = "test";
process.env.INVOICE_STORE_BACKEND = "file";
process.env.INVOICE_STORE_POSTGRES_URL = "";
process.env.INVOICE_STORE_REQUIRE_POSTGRES = "false";

const { app } = await import("./server.js");

let server: Server;
let browser: Browser | null = null;
let baseUrl = "";

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
  process.env.APP_BASE_URL = baseUrl;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
  browser = await chromium.launch({ headless: true, executablePath });
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

function makeSchedule(overrides: Partial<RecurringInvoiceSchedule> = {}): RecurringInvoiceSchedule {
  return {
    id: "rec_1",
    customerName: "Oak Bay Strata",
    customerEmail: "strata@example.com",
    serviceDescription: "Monthly lawn & hedge maintenance",
    amount: 320,
    currency: "CAD",
    cadence: "monthly",
    nextRunDate: "2026-12-08",
    autoDraft: true,
    paused: false,
    createdAt: "2026-11-08T10:00:00.000Z",
    ...overrides
  };
}

function withSyntheticWindowStorage<T>(
  options: {
    failDraftWrite?: () => boolean;
    failScheduleWrite?: () => boolean;
    initial?: Record<string, string>;
  },
  fn: (store: Map<string, string>) => T
): T {
  const store = new Map<string, string>(Object.entries(options.initial ?? {}));
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const fakeStorage = {
    getItem(key: string): string | null {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      if (key === "notebill.v3.draftHistory" && options.failDraftWrite?.()) {
        throw new Error("QuotaExceededError: draft storage full");
      }
      if (key === "notebill.v3.recurringSchedules" && options.failScheduleWrite?.()) {
        throw new Error("QuotaExceededError: schedule storage full");
      }
      store.set(key, String(value));
    },
    removeItem(key: string): void {
      store.delete(key);
    }
  };
  (globalThis as Record<string, unknown>).window = { localStorage: fakeStorage };
  try {
    return fn(store);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
}

test("computeNextRunDate handles weekly, biweekly, monthly end-of-month clamping, and custom intervals", () => {
  assert.equal(computeNextRunDate("2026-12-08", "weekly"), "2026-12-15");
  assert.equal(computeNextRunDate("2026-12-08", "biweekly"), "2026-12-22");
  assert.equal(computeNextRunDate("2026-12-08", "monthly"), "2027-01-08");
  assert.equal(computeNextRunDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(computeNextRunDate("2028-01-31", "monthly"), "2028-02-29");
  assert.equal(computeNextRunDate("2026-12-08", "custom", 10), "2026-12-18");
  assert.equal(computeNextRunDate("2026-12-08", "custom", 0), "2026-12-09");
  assert.equal(formatCadenceLabel("custom", 21), "Every 21 days");
});

test("selectDueAutoDraftSchedules and getDueAutoDraftSchedules pick only active due autoDraft schedules", () => {
  const schedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_due_auto", nextRunDate: "2026-12-08", autoDraft: true, paused: false }),
    makeSchedule({ id: "rec_due_paused", nextRunDate: "2026-12-01", autoDraft: true, paused: true }),
    makeSchedule({ id: "rec_due_manual", nextRunDate: "2026-12-07", autoDraft: false, paused: false }),
    makeSchedule({ id: "rec_future", nextRunDate: "2026-12-20", autoDraft: true, paused: false })
  ];

  assert.equal(isScheduleDue(schedules[0], "2026-12-08"), true);
  assert.equal(isScheduleDue(schedules[1], "2026-12-08"), false);
  assert.equal(isScheduleDue(schedules[3], "2026-12-08"), false);

  const nonMutatingDue = getDueAutoDraftSchedules(schedules, "2026-12-08");
  assert.equal(nonMutatingDue.length, 1);
  assert.equal(nonMutatingDue[0].id, "rec_due_auto");
  assert.equal(nonMutatingDue[0].nextRunDate, "2026-12-08");
  assert.equal(buildRecurringOccurrenceKey(nonMutatingDue[0]), "rec_due_auto::2026-12-08");

  const { updatedSchedules, dueSchedules } = selectDueAutoDraftSchedules(schedules, "2026-12-08");

  assert.equal(dueSchedules.length, 1);
  assert.equal(dueSchedules[0].id, "rec_due_auto");

  const updatedDue = updatedSchedules.find((s) => s.id === "rec_due_auto")!;
  assert.equal(updatedDue.nextRunDate, "2027-01-08");
  assert.equal(updatedDue.lastGeneratedOccurrenceKey, "rec_due_auto::2026-12-08");
  assert.ok(updatedDue.lastGeneratedAt);

  const advancedEarly = advanceScheduleAfterDraft(
    makeSchedule({ nextRunDate: "2026-12-20", cadence: "weekly" }),
    "2026-12-08"
  );
  assert.equal(advancedEarly.nextRunDate, "2026-12-27");
});

test("processDueRecurringAutoDrafts persists draft BEFORE advancing schedule, stays strictly local (no auto-send), and is idempotent", () => {
  const events: string[] = [];
  let savedSchedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_due_1", nextRunDate: "2026-12-08", autoDraft: true, paused: false }),
    makeSchedule({ id: "rec_manual", nextRunDate: "2026-12-07", autoDraft: false, paused: false })
  ];
  let fetchCalls = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error("auto-draft must never call network/send APIs");
  }) as typeof fetch;

  try {
    withSyntheticWindowStorage({}, () => {
      const result = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
        loadSchedules: () => savedSchedules,
        saveSchedules: (next) => {
          events.push("saveSchedules");
          savedSchedules = next;
          return true;
        },
        persistDraft: (draft) => {
          events.push(`persistDraft:${draft.recurringOccurrenceKey}`);
          return persistDraftLocally(draft, { preserveExistingRecurring: true });
        },
        loadDrafts: () => getLocalDraftHistory()
      });

      assert.deepEqual(events, ["persistDraft:rec_due_1::2026-12-08", "saveSchedules"]);
      assert.equal(result.createdCount, 1);
      assert.equal(result.recoveredCount, 0);
      assert.equal(result.failedCount, 0);
      assert.equal(result.scheduleSaveFailed, false);
      assert.equal(fetchCalls, 0);

      const drafts = getLocalDraftHistory();
      assert.equal(drafts.length, 1);
      assert.equal(drafts[0].id, buildLocalDraftId(drafts[0].draft));
      assert.equal(drafts[0].recurringOccurrenceKey, "rec_due_1::2026-12-08");
      assert.equal(drafts[0].draft.recurringOccurrenceKey, "rec_due_1::2026-12-08");
      assert.equal(drafts[0].draft.invoiceId, undefined);
      assert.deepEqual(drafts[0].draft.invoice.paymentRecords, []);

      const advanced = savedSchedules.find((s) => s.id === "rec_due_1")!;
      assert.equal(advanced.nextRunDate, "2027-01-09");
      assert.equal(advanced.lastGeneratedOccurrenceKey, "rec_due_1::2026-12-08");

      const manual = savedSchedules.find((s) => s.id === "rec_manual")!;
      assert.equal(manual.nextRunDate, "2026-12-07");

      // Immediate second run is a strict no-op
      const second = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
        loadSchedules: () => savedSchedules,
        saveSchedules: (next) => {
          events.push("saveSchedules_second");
          savedSchedules = next;
          return true;
        },
        persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
        loadDrafts: () => getLocalDraftHistory()
      });
      assert.equal(second.createdCount, 0);
      assert.equal(second.recoveredCount, 0);
      assert.equal(getLocalDraftHistory().length, 1);
      assert.equal(fetchCalls, 0);
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("failed draft persistence keeps schedule unadvanced (total & partial failure) and retries cleanly without missed cycle or duplicate", () => {
  // 1. Total failure: schedule save is never invoked and schedule remains due
  let schedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_fail_all", nextRunDate: "2026-12-08", cadence: "weekly" })
  ];
  let scheduleSaves = 0;

  withSyntheticWindowStorage({ failDraftWrite: () => true }, () => {
    const failed = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => schedules,
      saveSchedules: (next) => {
        scheduleSaves += 1;
        schedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(failed.createdCount, 0);
    assert.equal(failed.failedCount, 1);
    assert.deepEqual(failed.failedScheduleIds, ["rec_fail_all"]);
    assert.equal(scheduleSaves, 0);
    assert.equal(schedules[0].nextRunDate, "2026-12-08");
    assert.equal(schedules[0].lastGeneratedAt, undefined);
    assert.equal(getLocalDraftHistory().length, 0);
  });

  // 2. Partial batch failure: confirmed schedule advances; failed schedule stays due and succeeds on retry
  let batchSchedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_ok", customerName: "Cedar Crew", nextRunDate: "2026-12-08", cadence: "monthly" }),
    makeSchedule({ id: "rec_retry", customerName: "Harbour Pool", nextRunDate: "2026-12-08", cadence: "monthly" })
  ];
  let failSecond = true;

  withSyntheticWindowStorage({}, () => {
    const first = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => batchSchedules,
      saveSchedules: (next) => {
        batchSchedules = next;
        return true;
      },
      persistDraft: (draft) => {
        if (failSecond && draft.recurringOccurrenceKey === "rec_retry::2026-12-08") {
          return {
            persisted: false,
            alreadyPersisted: false,
            snapshotId: null,
            snapshot: null,
            drafts: getLocalDraftHistory()
          };
        }
        return persistDraftLocally(draft, { preserveExistingRecurring: true });
      },
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(first.createdCount, 1);
    assert.equal(first.failedCount, 1);
    assert.deepEqual(first.failedScheduleIds, ["rec_retry"]);
    assert.equal(batchSchedules.find((s) => s.id === "rec_ok")!.nextRunDate, "2027-01-09");
    assert.equal(batchSchedules.find((s) => s.id === "rec_retry")!.nextRunDate, "2026-12-08");
    assert.equal(getLocalDraftHistory().length, 1);

    // Retry after persistence recovers
    failSecond = false;
    const retry = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => batchSchedules,
      saveSchedules: (next) => {
        batchSchedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(retry.createdCount, 1);
    assert.equal(retry.failedCount, 0);
    assert.equal(batchSchedules.find((s) => s.id === "rec_retry")!.nextRunDate, "2027-01-09");
    const allDrafts = getLocalDraftHistory();
    assert.equal(allDrafts.length, 2);
    assert.deepEqual(
      allDrafts.map((d) => d.recurringOccurrenceKey).sort(),
      ["rec_ok::2026-12-08", "rec_retry::2026-12-08"]
    );
  });
});

test("interrupted run after draft persistence recovers on retry/reload with zero duplicate drafts", () => {
  let persistedSchedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_interrupt", nextRunDate: "2026-12-08", cadence: "monthly" })
  ];
  let allowScheduleSave = false;

  withSyntheticWindowStorage({}, () => {
    // Run 1: draft persists, but schedule write fails (or tab closes before schedule write)
    const run1 = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => persistedSchedules,
      saveSchedules: (next) => {
        if (!allowScheduleSave) return false;
        persistedSchedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(run1.createdCount, 1);
    assert.equal(run1.scheduleSaveFailed, true);
    assert.equal(run1.schedules[0].nextRunDate, "2026-12-08");
    assert.equal(persistedSchedules[0].nextRunDate, "2026-12-08");

    const draftsAfterRun1 = getLocalDraftHistory();
    assert.equal(draftsAfterRun1.length, 1);
    const originalInvoiceNumber = draftsAfterRun1[0].invoiceNumber;
    const originalId = draftsAfterRun1[0].id;

    // Run 2 (retry on reload, even a day later): reuses stable occurrence identity, zero duplicate, advances schedule
    allowScheduleSave = true;
    const run2 = processDueRecurringAutoDrafts(DEFAULT_BUSINESS_PROFILE, "2026-12-10", {
      loadSchedules: () => persistedSchedules,
      saveSchedules: (next) => {
        persistedSchedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(run2.createdCount, 0);
    assert.equal(run2.recoveredCount, 1);
    assert.equal(run2.failedCount, 0);
    assert.equal(run2.scheduleSaveFailed, false);
    assert.equal(persistedSchedules[0].nextRunDate, "2027-01-10");
    assert.equal(persistedSchedules[0].lastGeneratedOccurrenceKey, "rec_interrupt::2026-12-08");

    const draftsAfterRun2 = getLocalDraftHistory();
    assert.equal(draftsAfterRun2.length, 1);
    assert.equal(draftsAfterRun2[0].id, originalId);
    assert.equal(draftsAfterRun2[0].invoiceNumber, originalInvoiceNumber);
  });
});

test("runManualRecurringDraft gates schedule advancement on confirmed draft persistence", () => {
  let schedules: RecurringInvoiceSchedule[] = [
    makeSchedule({ id: "rec_manual_btn", nextRunDate: "2026-12-08", autoDraft: false })
  ];
  let failDraft = true;
  let scheduleSaveCalls = 0;

  withSyntheticWindowStorage({ failDraftWrite: () => failDraft }, () => {
    const failed = runManualRecurringDraft(schedules[0], DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => schedules,
      saveSchedules: (next) => {
        scheduleSaveCalls += 1;
        schedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(failed.persisted, false);
    assert.equal(failed.draft, null);
    assert.equal(scheduleSaveCalls, 0);
    assert.equal(schedules[0].nextRunDate, "2026-12-08");

    failDraft = false;
    const succeeded = runManualRecurringDraft(schedules[0], DEFAULT_BUSINESS_PROFILE, "2026-12-09", {
      loadSchedules: () => schedules,
      saveSchedules: (next) => {
        scheduleSaveCalls += 1;
        schedules = next;
        return true;
      },
      persistDraft: (draft) => persistDraftLocally(draft, { preserveExistingRecurring: true }),
      loadDrafts: () => getLocalDraftHistory()
    });

    assert.equal(succeeded.persisted, true);
    assert.ok(succeeded.draft);
    assert.equal(succeeded.draft?.recurringOccurrenceKey, "rec_manual_btn::2026-12-08");
    assert.equal(scheduleSaveCalls, 1);
    assert.equal(schedules[0].nextRunDate, "2027-01-09");
    assert.equal(getLocalDraftHistory().length, 1);

    // Building another draft for the same schedule occurrence produces the exact same identity
    const duplicateCandidate = buildDraftFromRecurringSchedule(
      makeSchedule({ id: "rec_manual_btn", nextRunDate: "2026-12-08" }),
      DEFAULT_BUSINESS_PROFILE,
      "2026-12-09"
    );
    const deduped = persistDraftLocally(duplicateCandidate, { preserveExistingRecurring: true });
    assert.equal(deduped.persisted, true);
    assert.equal(deduped.alreadyPersisted, true);
    assert.equal(getLocalDraftHistory().length, 1);
  });
});

test("Recurring Invoices UI on /jobs works end-to-end at 390px mobile with zero horizontal overflow", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(`${baseUrl}/jobs`, { waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    // Create a recurring schedule
    await page.getByTestId("recurring-add-btn").click();
    await page.getByTestId("recurring-client-input").fill("Maple Landscaping");
    await page.getByTestId("recurring-service-input").fill("Biweekly lawn mowing & trim");
    await page.getByTestId("recurring-amount-input").fill("185");
    await page.getByTestId("recurring-cadence-select").selectOption("biweekly");
    await page.getByTestId("recurring-save-btn").click();

    // Verify card, pause/resume, auto-draft toggle, and zero horizontal overflow
    const pauseBtn = page.getByTestId("recurring-toggle-pause").first();
    await pauseBtn.waitFor({ state: "visible" });
    await pauseBtn.click();
    assert.match((await pauseBtn.textContent()) || "", /Resume/);
    await pauseBtn.click();
    assert.match((await pauseBtn.textContent()) || "", /Pause/);

    const autoBtn = page.getByTestId("recurring-toggle-autodraft").first();
    assert.match((await autoBtn.textContent()) || "", /ON/);
    await autoBtn.click();
    assert.match((await autoBtn.textContent()) || "", /OFF/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(overflow <= 1, `expected zero horizontal overflow at 390px on /jobs, got +${overflow}px`);

    // Create Draft Now routes to /create with client pre-populated
    await page.getByTestId("recurring-create-draft-now").first().click();
    await page.waitForURL(/\/create/);
  } finally {
    await context.close();
  }
});

test("JobsPage auto-draft survives draft write failure, schedule save failure, and reload retries with zero duplicates and zero auto-send", async () => {
  assert.ok(browser, "Playwright browser must launch");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });

  // Inject controllable Storage.prototype.setItem fault injection via sessionStorage flags
  // (Pass string script so tsx/esbuild helpers like __name are never serialized into browser context)
  await context.addInitScript(`
    (() => {
      const origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (this === window.localStorage) {
          if (
            key === "notebill.v3.draftHistory" &&
            window.sessionStorage.getItem("__nb_fail_draft_write") === "1"
          ) {
            throw new DOMException("Simulated quota exceeded on draftHistory", "QuotaExceededError");
          }
          if (
            key === "notebill.v3.recurringSchedules" &&
            window.sessionStorage.getItem("__nb_fail_schedule_write") === "1"
          ) {
            throw new DOMException("Simulated quota exceeded on recurringSchedules", "QuotaExceededError");
          }
        }
        return origSetItem.call(this, key, value);
      };
    })();
  `);

  const page = await context.newPage();
  const forbiddenApiCalls: string[] = [];
  page.on("request", (req) => {
    const method = req.method().toUpperCase();
    const url = req.url();
    if (
      method !== "GET" ||
      /\/api\/(send|reminders|stripe|billing|checkout)/i.test(url) ||
      (/\/api\/invoices/i.test(url) && method !== "GET")
    ) {
      forbiddenApiCalls.push(`${method} ${url}`);
    }
  });

  try {
    // Seed a due auto-draft schedule and enable draft-write failure before loading /jobs
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      const dueSchedule: RecurringInvoiceSchedule = {
        id: "rec_e2e_1",
        customerName: "Victoria Strata",
        customerEmail: "billing@victoriastrata.example",
        serviceDescription: "Monthly strata grounds care",
        amount: 450,
        currency: "CAD",
        cadence: "monthly",
        nextRunDate: "2026-12-01",
        autoDraft: true,
        paused: false,
        createdAt: "2026-11-01T10:00:00.000Z"
      };
      window.localStorage.setItem("notebill.v3.recurringSchedules", JSON.stringify([dueSchedule]));
      window.localStorage.removeItem("notebill.v3.draftHistory");
      window.sessionStorage.setItem("__nb_fail_draft_write", "1");
      window.sessionStorage.removeItem("__nb_fail_schedule_write");
    });

    // Load 1: draft write fails -> schedule MUST stay at 2026-12-01, 0 drafts created
    await page.goto(`${baseUrl}/jobs`, { waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    const stateAfterDraftFail = await page.evaluate(() => ({
      schedules: JSON.parse(
        window.localStorage.getItem("notebill.v3.recurringSchedules") || "[]"
      ) as RecurringInvoiceSchedule[],
      drafts: JSON.parse(
        window.localStorage.getItem("notebill.v3.draftHistory") || "[]"
      ) as LocalDraftSnapshot[]
    }));
    assert.equal(stateAfterDraftFail.drafts.length, 0);
    assert.equal(stateAfterDraftFail.schedules[0].nextRunDate, "2026-12-01");
    assert.equal(stateAfterDraftFail.schedules[0].lastGeneratedAt, undefined);

    // Load 2: draft write succeeds, schedule write fails (simulates interruption between writes)
    await page.evaluate(() => {
      window.sessionStorage.removeItem("__nb_fail_draft_write");
      window.sessionStorage.setItem("__nb_fail_schedule_write", "1");
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    const stateAfterScheduleFail = await page.evaluate(() => ({
      schedules: JSON.parse(
        window.localStorage.getItem("notebill.v3.recurringSchedules") || "[]"
      ) as RecurringInvoiceSchedule[],
      drafts: JSON.parse(
        window.localStorage.getItem("notebill.v3.draftHistory") || "[]"
      ) as LocalDraftSnapshot[]
    }));
    assert.equal(stateAfterScheduleFail.drafts.length, 1);
    assert.equal(stateAfterScheduleFail.drafts[0].recurringOccurrenceKey, "rec_e2e_1::2026-12-01");
    assert.equal(stateAfterScheduleFail.schedules[0].nextRunDate, "2026-12-01");
    const firstDraftId = stateAfterScheduleFail.drafts[0].id;
    const firstInvoiceNumber = stateAfterScheduleFail.drafts[0].invoiceNumber;

    // Load 3: storage healthy -> reload converges cleanly with ZERO duplicates and advances schedule
    await page.evaluate(() => {
      window.sessionStorage.removeItem("__nb_fail_schedule_write");
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    const stateAfterRecovery = await page.evaluate(() => ({
      schedules: JSON.parse(
        window.localStorage.getItem("notebill.v3.recurringSchedules") || "[]"
      ) as RecurringInvoiceSchedule[],
      drafts: JSON.parse(
        window.localStorage.getItem("notebill.v3.draftHistory") || "[]"
      ) as LocalDraftSnapshot[]
    }));
    assert.equal(stateAfterRecovery.drafts.length, 1);
    assert.equal(stateAfterRecovery.drafts[0].id, firstDraftId);
    assert.equal(stateAfterRecovery.drafts[0].invoiceNumber, firstInvoiceNumber);
    assert.notEqual(stateAfterRecovery.schedules[0].nextRunDate, "2026-12-01");
    assert.equal(stateAfterRecovery.schedules[0].lastGeneratedOccurrenceKey, "rec_e2e_1::2026-12-01");

    // Load 4: extra reload stays idempotent (still 1 draft, same nextRunDate)
    const expectedNextRunDate = stateAfterRecovery.schedules[0].nextRunDate;
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("recurring-invoices-panel").waitFor({ state: "visible" });

    const stateAfterExtraReload = await page.evaluate(() => ({
      schedules: JSON.parse(
        window.localStorage.getItem("notebill.v3.recurringSchedules") || "[]"
      ) as RecurringInvoiceSchedule[],
      drafts: JSON.parse(
        window.localStorage.getItem("notebill.v3.draftHistory") || "[]"
      ) as LocalDraftSnapshot[]
    }));
    assert.equal(stateAfterExtraReload.drafts.length, 1);
    assert.equal(stateAfterExtraReload.schedules[0].nextRunDate, expectedNextRunDate);

    // No auto-send: zero mutating or send/billing API requests across all loads
    assert.deepEqual(forbiddenApiCalls, []);
  } finally {
    await context.close();
  }
});
