// Day rules and the month roll-up behind the "Monthly overview" tab. No
// imports, so monthly-summary.check.mjs can run it under plain node.
//
// The day rules live here once: the calendar (getDayStatus / dayTarget in
// timesheet-shared.tsx) re-exports them. Sunday is off, holidays and leave days
// carry no target, a half day halves the target and extra hours raise it. Sums
// run in whole minutes — float hours drift (7.4999 vs 7.5).

export type SummaryLeaveType = "casual" | "earned" | "unpaid" | "co";

export type SummaryDay = {
  halfDay: boolean;
  onLeave: boolean;
  leaveType: SummaryLeaveType | null;
  extraHours: number;
  entries: { task: string; category: string | null; hours: number }[];
};

export type DayStatus =
  | "complete"
  | "partial"
  | "missing"
  | "leave"
  | "holiday"
  | "weekend"
  | "future"
  | "today-empty";

const minutes = (hours: number) => Math.round(hours * 60);
const pad = (n: number) => String(n).padStart(2, "0");
/** Local-time weekday of a YYYY-MM-DD date (0 = Sunday). */
const weekday = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
};

export const dayTarget = (dailyTarget: number, day?: Pick<SummaryDay, "halfDay" | "extraHours">) =>
  (day?.halfDay ? dailyTarget / 2 : dailyTarget) + (day?.extraHours ?? 0);

export function getDayStatus(
  date: string,
  holidays: { has(date: string): boolean },
  day: SummaryDay | undefined,
  today: string,
  dailyTarget: number,
): DayStatus {
  if (holidays.has(date)) return "holiday";
  if (weekday(date) === 0) return "weekend"; // Sunday only — Mon–Sat are working days
  // Leave (incl. earned leave planned ahead) shows before the future check so
  // upcoming leave days render as leave, not blank "future" cells.
  if (day?.onLeave) return "leave";
  if (date > today) return "future";
  const total = day?.entries.reduce((s, e) => s + minutes(e.hours), 0) ?? 0;
  if (total === 0) return date === today ? "today-empty" : "missing";
  return total >= minutes(dayTarget(dailyTarget, day)) ? "complete" : "partial";
}

export type TaskTotal = {
  task: string;
  hours: number;
  /** Share of the month's logged hours, 0–1. */
  share: number;
  categories: { name: string; hours: number }[];
};

/** One Monday–Saturday of the month, for the daily chart. */
export type DailyPoint = {
  date: string;
  day: number;
  /** Hours logged; null where no bar belongs (future, leave, holiday, today with nothing yet). */
  logged: number | null;
  /** The day's target; null on days without one (future, leave, holiday). */
  target: number | null;
  status: Exclude<DayStatus, "weekend">;
  isToday: boolean;
  halfDay: boolean;
  extraHours: number;
  leaveType: SummaryLeaveType | null;
  holiday: string | null;
  /** Task with the most hours that day. */
  topTask: string | null;
};

export type MonthSummary = {
  /** Where the month sits against today. */
  period: "past" | "current" | "future";
  logged: number;
  /** Target for working days up to and including today. */
  target: number;
  /**
   * Hours ahead (+) or behind (−) the target: every day before today, plus
   * today's hours only once they pass today's target (today is still open).
   */
  pace: number;
  extraHours: number;
  halfDays: number;
  /** Leave on working days (planned leave later in the month included). */
  leaves: { total: number; byType: Record<SummaryLeaveType, number> };
  /** Working days up to and including today (not Sunday, holiday or leave). */
  workingDays: number;
  /** Working days in the whole month. */
  workingDaysTotal: number;
  /** Past working days with nothing logged (today is still open). */
  daysMissed: number;
  /** Past working days logged but short of their target. */
  daysUnder: number;
  tasks: TaskTotal[];
  daily: DailyPoint[];
};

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
  holidays: { has(date: string): boolean; get(date: string): string | undefined };
  // ponytail: one target for the whole month (the schedule active today, as the
  // calendar uses); a past month under a different schedule is approximated.
  dailyTarget: number;
}): MonthSummary {
  let loggedM = 0;
  let targetM = 0;
  let paceM = 0;
  let extraM = 0;
  let halfDays = 0;
  let workingDays = 0;
  let workingDaysTotal = 0;
  let daysMissed = 0;
  let daysUnder = 0;
  const byType: Record<SummaryLeaveType, number> = { casual: 0, earned: 0, unpaid: 0, co: 0 };
  let leaves = 0;
  const taskM = new Map<string, Map<string, number>>();
  const daily: DailyPoint[] = [];

  const monthKey = `${year}-${pad(month + 1)}`;
  const period = monthKey < today.slice(0, 7) ? "past" : monthKey > today.slice(0, 7) ? "future" : "current";

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${monthKey}-${pad(d)}`;
    const day = days.get(date);
    const status = getDayStatus(date, holidays, day, today, dailyTarget);

    const dayLoggedM = (day?.entries ?? []).reduce((s, e) => s + minutes(e.hours), 0);
    loggedM += dayLoggedM;
    if (date < today) paceM += dayLoggedM; // hours on any day count toward pace
    const dayTaskM = new Map<string, number>();
    for (const e of day?.entries ?? []) {
      const cats = taskM.get(e.task) ?? new Map<string, number>();
      const name = e.category || "Uncategorised";
      cats.set(name, (cats.get(name) ?? 0) + minutes(e.hours));
      taskM.set(e.task, cats);
      dayTaskM.set(e.task, (dayTaskM.get(e.task) ?? 0) + minutes(e.hours));
    }

    // Sundays and holidays aren't working days: leave, half days and extra
    // hours marked on them don't count.
    if (status === "weekend" || status === "holiday") {
      if (status === "holiday") daily.push(point(date, d, status, null, null, day, holidays, today, dayTaskM));
      continue;
    }
    if (status === "leave") {
      leaves++;
      if (day?.leaveType) byType[day.leaveType]++;
      daily.push(point(date, d, status, null, null, day, holidays, today, dayTaskM));
      continue;
    }

    const dayTargetM = minutes(dayTarget(dailyTarget, day));
    workingDaysTotal++;
    if (day?.halfDay) halfDays++;
    extraM += minutes(day?.extraHours ?? 0);

    if (status === "future") {
      daily.push(point(date, d, status, null, null, day, holidays, today, dayTaskM));
      continue;
    }
    daily.push(
      point(date, d, status, status === "today-empty" ? null : dayLoggedM / 60, dayTargetM / 60, day, holidays, today, dayTaskM),
    );

    workingDays++;
    targetM += dayTargetM;
    if (date < today) {
      paceM -= dayTargetM;
      if (status === "missing") daysMissed++;
      else if (status === "partial") daysUnder++;
    } else {
      paceM += Math.max(0, dayLoggedM - dayTargetM); // today: credit only what's past its target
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
    period,
    logged: loggedM / 60,
    target: targetM / 60,
    pace: paceM / 60,
    extraHours: extraM / 60,
    halfDays,
    leaves: { total: leaves, byType },
    workingDays,
    workingDaysTotal,
    daysMissed,
    daysUnder,
    tasks,
    daily,
  };
}

function point(
  date: string,
  d: number,
  status: DailyPoint["status"],
  logged: number | null,
  target: number | null,
  day: SummaryDay | undefined,
  holidays: { get(date: string): string | undefined },
  today: string,
  dayTaskM: Map<string, number>,
): DailyPoint {
  return {
    date,
    day: d,
    logged,
    target,
    status,
    isToday: date === today,
    halfDay: day?.halfDay ?? false,
    extraHours: day?.extraHours ?? 0,
    leaveType: day?.onLeave ? day.leaveType : null,
    holiday: holidays.get(date) ?? null,
    topTask: [...dayTaskM.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
  };
}
