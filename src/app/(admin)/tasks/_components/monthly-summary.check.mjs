// Run: node src/app/(admin)/tasks/_components/monthly-summary.check.mjs
// One fixture month through summarizeMonth: a half day, two leave types, extra
// hours, a holiday, a Sunday, a future day and two tasks with categories.
import assert from "node:assert/strict";
import { summarizeMonth } from "./monthly-summary.ts";

const day = (entries = [], meta = {}) => ({
  halfDay: false, onLeave: false, leaveType: null, extraHours: 0, entries, ...meta,
});
const e = (task, category, hours) => ({ task, category, hours });

// December 2026: the 1st is a Tuesday, the 6th a Sunday. "Today" is the 10th.
const days = new Map([
  ["2026-12-01", day([e("General", "Coordination", 5), e("Loans", "Report", 2.5)])], // 7.5h, complete
  ["2026-12-02", day([e("General", "Lunch", 3.75)], { halfDay: true })], //            half day, complete
  ["2026-12-03", day([e("Loans", "Report", 8), e("Loans", null, 1.5)], { extraHours: 2 })], // 9.5h of 9.5h
  ["2026-12-04", day([], { onLeave: true, leaveType: "casual" })],
  ["2026-12-05", day([e("General", "Coordination", 1)])], //                             under target
  // 6th: Sunday. 7th: nothing logged → missed. 8th: holiday.
  ["2026-12-09", day([], { onLeave: true, leaveType: "earned" })],
  // 10th: today, nothing logged yet → not missed.
  ["2026-12-15", day([], { onLeave: true, leaveType: "earned" })], //                    planned leave
]);

const s = summarizeMonth({
  year: 2026,
  month: 11,
  today: "2026-12-10",
  days,
  holidays: new Set(["2026-12-08"]),
  dailyTarget: 7.5,
});

assert.equal(s.logged, 21.75);
// Working days to date: 1, 2(half), 3(+2h), 5, 7, 10 → 7.5 + 3.75 + 9.5 + 7.5 + 7.5 + 7.5
assert.equal(s.workingDays, 6);
assert.equal(s.target, 43.25);
assert.equal(s.extraHours, 2);
assert.equal(s.halfDays, 1);
assert.deepEqual(s.leaves, { total: 3, byType: { casual: 1, earned: 2, unpaid: 0, co: 0 } });
assert.equal(s.daysMissed, 1); // the 7th
assert.equal(s.daysUnder, 1); // the 5th

assert.deepEqual(s.tasks.map((t) => [t.task, t.hours]), [["Loans", 12], ["General", 9.75]]);
assert.equal(Math.round(s.tasks[0].share * 1000), 552); // 12 / 21.75
assert.deepEqual(s.tasks[0].categories, [{ name: "Report", hours: 10.5 }, { name: "Uncategorised", hours: 1.5 }]);
assert.deepEqual(s.tasks[1].categories, [{ name: "Coordination", hours: 6 }, { name: "Lunch", hours: 3.75 }]);

console.log("monthly-summary: ok");
