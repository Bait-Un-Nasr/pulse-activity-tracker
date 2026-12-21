// Month roll-up behind the "Monthly overview" tab. No imports, so
// monthly-summary.check.mjs can run it under plain node.
//
// Day rules mirror getDayStatus / dayTarget in timesheet-shared.tsx: Sunday is
// off, holidays and leave days carry no target, a half day halves the target
// and extra hours raise it. Sums run in whole minutes — float hours drift.

export type SummaryLeaveType = "casual" | "earned" | "unpaid" | "co";

export type SummaryDay = {
  halfDay: boolean;
  onLeave: boolean;
  leaveType: SummaryLeaveType | null;
  extraHours: number;
  entries: { task: string; category: string | null; hours: number }[];
};

export type TaskTotal = {
  task: string;
  hours: number;
  /** Share of the month's logged hours, 0–1. */
  share: number;
  categories: { name: string; hours: number }[];
};

export type MonthSummary = {
  logged: number;
  /** Target for working days up to and including today. */
  target: number;
  extraHours: number;
  halfDays: number;
  leaves: { total: number; byType: Record<SummaryLeaveType, number> };
  /** Working days up to and including today (not Sunday, holiday or leave). */
  workingDays: number;
  /** Past working days with nothing logged (today is still open). */
  daysMissed: number;
  /** Past working days logged but short of their target. */
  daysUnder: number;
  tasks: TaskTotal[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const minutes = (hours: number) => Math.round(hours * 60);

export function summarizeMonth({
  year,
  month,
  today,
  days,
  holidays,
  dailyTarget,
}: {
  year: number;
  /** 0-based, like Date#getMonth. */
  month: number;
  today: string;
  days: Map<string, SummaryDay>;
  holidays: { has(date: string): boolean };
  // ponytail: one target for the whole month (the schedule active today, as the
  // calendar uses); a past month under a different schedule is approximated.
  dailyTarget: number;
}): MonthSummary {
  let loggedM = 0;
  let targetM = 0;
  let extraM = 0;
  let halfDays = 0;
  let workingDays = 0;
  let daysMissed = 0;
  let daysUnder = 0;
  const byType: Record<SummaryLeaveType, number> = { casual: 0, earned: 0, unpaid: 0, co: 0 };
  let leaves = 0;
  const taskM = new Map<string, Map<string, number>>();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${year}-${pad(month + 1)}-${pad(d)}`;
    const day = days.get(date);

    const dayLoggedM = (day?.entries ?? []).reduce((s, e) => s + minutes(e.hours), 0);
    loggedM += dayLoggedM;
    for (const e of day?.entries ?? []) {
      const cats = taskM.get(e.task) ?? new Map<string, number>();
      const name = e.category || "Uncategorised";
      cats.set(name, (cats.get(name) ?? 0) + minutes(e.hours));
      taskM.set(e.task, cats);
    }

    if (day?.onLeave) {
      leaves++;
      if (day.leaveType) byType[day.leaveType]++;
      continue;
    }
    if (day?.halfDay) halfDays++;
    extraM += minutes(day?.extraHours ?? 0);

    const isSunday = new Date(year, month, d).getDay() === 0;
    if (isSunday || holidays.has(date) || date > today) continue;

    workingDays++;
    const dayTargetM = minutes((day?.halfDay ? dailyTarget / 2 : dailyTarget) + (day?.extraHours ?? 0));
    targetM += dayTargetM;
    if (date < today) {
      if (dayLoggedM === 0) daysMissed++;
      else if (dayLoggedM < dayTargetM) daysUnder++;
    }
  }

  const tasks: TaskTotal[] = [...taskM.entries()]
    .map(([task, cats]) => {
      const totalM = [...cats.values()].reduce((s, m) => s + m, 0);
      return {
        task,
        hours: totalM / 60,
        share: loggedM ? totalM / loggedM : 0,
        categories: [...cats.entries()]
          .map(([name, m]) => ({ name, hours: m / 60 }))
          .sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name)),
      };
    })
    .filter((t) => t.hours > 0)
    .sort((a, b) => b.hours - a.hours || a.task.localeCompare(b.task));

  return {
    logged: loggedM / 60,
    target: targetM / 60,
    extraHours: extraM / 60,
    halfDays,
    leaves: { total: leaves, byType },
    workingDays,
    daysMissed,
    daysUnder,
    tasks,
  };
}
