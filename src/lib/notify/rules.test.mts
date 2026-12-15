// Reminder rules: what goes out, and when. Times are the laptop's local time.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith(".")) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});

const { collectNotes } = await import("./rules.ts");
type Data = Parameters<typeof collectNotes>[1];

const prefs = { bills: true, upkeep: true, documents: true, health: true, planner: true, dailySummary: false, summaryTime: "08:00", overdueTasks: true };
const empty: Data = { bills: [], documents: [], checkups: [], appointments: [], tasks: [], events: [], overdueTasks: 0 };
const at = (iso: string, time: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(y, m - 1, d, h, mi);
};
const titles = (now: Date, data: Partial<Data>, p = prefs) => collectNotes(now, { ...empty, ...data }, p).map((n) => n.title);

test("bill reminders start on their reminder day, from the morning time", () => {
  const bills = [{ id: 1, name: "Electric", amount: 12050, nextDueDate: "2026-12-17", remindDays: 3 }];
  assert.deepEqual(titles(at("2026-12-13", "09:00"), { bills }), []); // 4 days before: too early
  assert.deepEqual(titles(at("2026-12-14", "07:59"), { bills }), []); // before the morning time
  assert.deepEqual(titles(at("2026-12-14", "08:00"), { bills }), ["Electric due in 3 days"]);
  assert.deepEqual(titles(at("2026-12-17", "08:00"), { bills }), ["Electric is due today"]);
  assert.deepEqual(titles(at("2026-12-18", "08:00"), { bills }), ["Electric is overdue"]);
});

test("a timed task reminder goes off at its time, and not long after", () => {
  const tasks = [{ id: 1, title: "Call bank", dueDate: "2026-12-15", dueTime: "10:00", remindMinutes: 30 }];
  assert.deepEqual(titles(at("2026-12-15", "09:29"), { tasks }), []);
  assert.deepEqual(titles(at("2026-12-15", "09:30"), { tasks }), ["Call bank"]);
  assert.deepEqual(titles(at("2026-12-15", "11:00"), { tasks }), []); // an hour after it started
});

test("a reminder missed while the laptop was off is skipped after 6 hours", () => {
  const events = [{ id: 1, title: "Flight", date: "2026-12-16", startTime: "10:00", location: null, remindMinutes: 1440 }];
  assert.deepEqual(titles(at("2026-12-15", "15:59"), { events }), ["Flight"]);
  assert.deepEqual(titles(at("2026-12-15", "16:01"), { events }), []);
});

test("a task with no time and '1 day before' is reminded the morning before", () => {
  const tasks = [{ id: 1, title: "Renew road tax", dueDate: "2026-12-16", dueTime: null, remindMinutes: 1440 }];
  assert.deepEqual(titles(at("2026-12-15", "08:00"), { tasks }), ["Tomorrow: Renew road tax"]);
  assert.deepEqual(titles(at("2026-12-16", "08:00"), { tasks }), ["Today: Renew road tax"]);
});

test("tasks and events with no reminder chosen are still reminded when they are due", () => {
  const tasks = [
    { id: 1, title: "Submit assignment", dueDate: "2026-12-16", dueTime: null, remindMinutes: null },
    { id: 2, title: "Gym", dueDate: "2026-12-16", dueTime: "18:00", remindMinutes: null },
  ];
  assert.deepEqual(titles(at("2026-12-15", "09:00"), { tasks }), []);
  assert.deepEqual(titles(at("2026-12-16", "08:00"), { tasks }), ["Today: Submit assignment"]);
  assert.deepEqual(titles(at("2026-12-16", "18:00"), { tasks }), ["Today: Submit assignment", "Gym"]);
  const events = [{ id: 1, title: "Class", date: "2026-12-16", startTime: "14:00", location: null, remindMinutes: 30 }];
  assert.deepEqual(titles(at("2026-12-16", "13:30"), { events }), ["Class"]); // 30 minutes before
  const both = collectNotes(at("2026-12-16", "14:00"), { ...empty, events }, prefs).map((n) => n.key);
  assert.equal(new Set(both).size, both.length); // the early and the on-time reminder have their own keys
});

test("appointments get a day-before and an hour-before reminder", () => {
  const appointments = [{ id: 1, title: "Dentist", date: "2026-12-16", time: "10:00", place: null }];
  assert.deepEqual(titles(at("2026-12-15", "10:00"), { appointments }), ["Tomorrow: Dentist"]);
  assert.deepEqual(titles(at("2026-12-16", "09:00"), { appointments }), ["In 1 hour: Dentist"]);
});

test("turned-off kinds send nothing, and every reminder has its own key", () => {
  const bills = [{ id: 1, name: "Electric", amount: 100, nextDueDate: "2026-12-14", remindDays: 3 }];
  assert.deepEqual(titles(at("2026-12-14", "09:00"), { bills }, { ...prefs, bills: false }), []);
  const notes = collectNotes(at("2026-12-14", "09:00"), { ...empty, bills: [...bills, { ...bills[0], id: 2 }] }, prefs);
  assert.equal(new Set(notes.map((n) => n.key)).size, 2);
});
