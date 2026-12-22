"use client";

import { useId, useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Bar, CartesianGrid, Cell, ComposedChart, ReferenceArea, XAxis, YAxis } from "recharts";

import { cn } from "@/src/lib/utils";
import { useIsMobile } from "@/src/hooks/use-mobile";
import { Card } from "@/src/components/ui/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/src/components/ui/chart";
import { LEAVE_TYPES } from "../leave";
import { LEAVE_TYPE_LABEL, MONTHS, fmtHrs, fmtLong, taskColor, type LocalDay } from "./timesheet-shared";
import { summarizeMonth, type DailyPoint, type MonthSummary, type TaskTotal } from "./monthly-summary";

// ─── View tabs ────────────────────────────────────────────────────────────────

export type TimesheetView = "timesheet" | "overview";

const TABS: { id: TimesheetView; label: string }[] = [
  { id: "timesheet", label: "Timesheet" },
  { id: "overview", label: "Monthly overview" },
];
const tabId = (v: TimesheetView) => `timesheet-view-${v}`;
const PANEL_ID = "timesheet-view-panel";

/** The active tab, kept in the URL (?view=overview) so refresh and shared links keep it. */
export function useTimesheetView(): [TimesheetView, (v: TimesheetView) => void] {
  const params = useSearchParams();
  const [view, setView] = useState<TimesheetView>(params.get("view") === "overview" ? "overview" : "timesheet");
  const change = (v: TimesheetView) => {
    setView(v);
    const url = new URL(window.location.href);
    if (v === "overview") url.searchParams.set("view", "overview");
    else url.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", url);
  };
  return [view, change];
}

export function ViewTabs({ value, onChange }: { value: TimesheetView; onChange: (v: TimesheetView) => void }) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = value === "timesheet" ? "overview" : "timesheet";
    onChange(next);
    document.getElementById(tabId(next))?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label="Timesheet view"
      onKeyDown={onKeyDown}
      className="mb-5 inline-flex gap-1 rounded-full bg-ink p-1 text-ink-foreground dark:ring-1 dark:ring-white/10"
    >
      {TABS.map((t) => {
        const active = value === t.id;
        return (
          <button
            key={t.id}
            id={tabId(t.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={PANEL_ID}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none pointer-coarse:py-2.5",
              active ? "bg-brand font-semibold text-foreground" : "text-ink-foreground/70 hover:text-ink-foreground",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export function ViewPanel({ value, children }: { value: TimesheetView; children: ReactNode }) {
  return (
    <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(value)}>
      {children}
    </div>
  );
}

// ─── Monthly overview ─────────────────────────────────────────────────────────

const ctrl =
  "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pct = (share: number) => (share > 0 && share < 0.005 ? "<1%" : `${Math.round(share * 100)}%`);

export function MonthlyOverview({
  year,
  month,
  today,
  days,
  holidayMap,
  dailyTarget,
  missedHint,
  onStepMonth,
  onToday,
  onOpenDay,
}: {
  year: number;
  month: number;
  today: string;
  days: Map<string, LocalDay>;
  holidayMap: Map<string, string>;
  dailyTarget: number;
  /** What to do about days not logged, worded for whoever is looking. */
  missedHint: string;
  onStepMonth: (dir: number) => void;
  onToday: () => void;
  /** Open a day on the Timesheet tab. */
  onOpenDay: (date: string) => void;
}) {
  const s = useMemo(
    () => summarizeMonth({ year, month, today, days, holidays: holidayMap, dailyTarget }),
    [year, month, today, days, holidayMap, dailyTarget],
  );
  const monthLabel = `${MONTHS[month]} ${year}`;

  // DOM order is the phone order (chart, totals, tasks); on desktop the
  // tasks take the wide left column under the chart.
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_440px]">
      <DailyHoursCard
        s={s}
        monthLabel={monthLabel}
        dailyTarget={dailyTarget}
        missedHint={missedHint}
        onOpenDay={onOpenDay}
        controls={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToday}
              className={cn("h-9 rounded-lg border border-border px-3 text-sm font-medium pointer-coarse:h-11", ctrl)}
            >
              Today
            </button>
            <div className="flex rounded-lg border border-border">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => onStepMonth(-1)}
                className={cn("grid size-9 place-items-center rounded-l-lg pointer-coarse:size-11", ctrl)}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => onStepMonth(1)}
                className={cn("grid size-9 place-items-center rounded-r-lg border-l border-border pointer-coarse:size-11", ctrl)}
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        }
      />

      <Card className="gap-0 py-0 lg:col-start-2 lg:row-start-2">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">This month</h2>
          <p className="text-xs text-muted-foreground">
            {s.period === "current"
              ? `${s.workingDays} of ${plural(s.workingDaysTotal, "working day")} so far`
              : s.period === "past"
                ? plural(s.workingDaysTotal, "working day")
                : `${plural(s.workingDaysTotal, "working day")} ahead`}
          </p>
        </div>
        <dl className="divide-y divide-border/60 text-sm">
          <Stat label="Extra hours" value={fmtHrs(s.extraHours)} zero={s.extraHours === 0} detail={s.extraHours > 0 ? "Added to those days' targets" : undefined} />
          <Stat
            label="Leaves"
            value={plural(s.leaves.total, "day")}
            zero={s.leaves.total === 0}
            detail={LEAVE_TYPES.filter((type) => s.leaves.byType[type] > 0)
              .map((type) => `${LEAVE_TYPE_LABEL[type]} ${s.leaves.byType[type]}`)
              .join(" · ")}
          />
          <Stat label="Half days" value={plural(s.halfDays, "day")} zero={s.halfDays === 0} />
        </dl>
      </Card>

      <Card className="gap-0 py-0 lg:col-start-1 lg:row-start-2">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">Hours by task</h2>
          <p className="text-xs text-muted-foreground">
            {s.tasks.length
              ? `${plural(s.tasks.length, "task")}, ${fmtHrs(s.logged)} logged.${s.tasks.some(hasCategories) ? " Open a task to see its categories." : ""}`
              : "Nothing logged this month."}
          </p>
        </div>

        {s.tasks.length ? (
          <ul className="divide-y divide-border/60 py-1">
            {s.tasks.map((t) => <TaskRow key={t.task} t={t} />)}
          </ul>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium">No hours logged in {monthLabel}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Logged tasks show up here, ranked by the time spent on them.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Daily hours chart ────────────────────────────────────────────────────────

// Status colours. Met / under / not logged were checked with the dataviz palette
// validator in both modes against the card surfaces (light #007A55 #E17100
// #C10007, dark #00A76F #D08700 #E7000B). The chart reads them from chartConfig;
// the legend and meter sit outside ChartContainer, so they repeat them as classes.
const chartConfig = {
  complete: { label: "Met target", theme: { light: "#007A55", dark: "#00A76F" } },
  partial: { label: "Under target", theme: { light: "#E17100", dark: "#D08700" } },
  missing: { label: "Not logged", theme: { light: "#C10007", dark: "#E7000B" } },
  today: { label: "Today", color: "var(--foreground)" },
  leave: { label: "Leave", theme: { light: "#0084D1", dark: "#00A6F4" } },
  holiday: { label: "Holiday", theme: { light: "#4F39F6", dark: "#7C86FF" } },
  target: { label: "Target", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

const SWATCH = {
  complete: "bg-emerald-700 dark:bg-[#00A76F]",
  partial: "bg-amber-600 dark:bg-yellow-600",
  missing: "bg-red-700 dark:bg-red-600",
  leave: "bg-sky-600/20 ring-1 ring-sky-600/40 dark:bg-sky-500/20 dark:ring-sky-500/40",
  holiday: "bg-indigo-600/20 ring-1 ring-indigo-600/40 dark:bg-indigo-400/20 dark:ring-indigo-400/40",
} as const;

const STATUS_LABEL: Record<DailyPoint["status"], string> = {
  complete: "Met target",
  partial: "Under target",
  missing: "Not logged",
  "today-empty": "Today, nothing logged yet",
  future: "Upcoming",
  leave: "Leave",
  holiday: "Holiday",
};

const statusText = (p: DailyPoint) =>
  p.status === "leave" && p.leaveType
    ? LEAVE_TYPE_LABEL[p.leaveType]
    : p.status === "holiday" && p.holiday
      ? `Holiday: ${p.holiday}`
      : p.isToday && p.status === "partial"
        ? "Today, in progress"
        : STATUS_LABEL[p.status];

const CHART_MARGIN = { top: 16, right: 4, left: 0, bottom: 0 };
const Y_AXIS_WIDTH = 32;

const isOff = (p: DailyPoint) => p.status === "leave" || p.status === "holiday" || p.status === "future";

function paceText(s: MonthSummary) {
  if (s.period === "future") return { text: "Not started", tone: "neutral" } as const;
  if (s.target === 0) return null;
  // Under five minutes either way reads as on track.
  if (Math.abs(s.pace) < 5 / 60) return { text: "On track", tone: "good" } as const;
  return s.pace > 0
    ? ({ text: `${fmtHrs(s.pace)} ahead`, tone: "good" } as const)
    : ({ text: `${fmtHrs(-s.pace)} behind`, tone: "behind" } as const);
}

const PACE_TONE = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-800",
  behind: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:ring-amber-800",
  neutral: "bg-muted text-muted-foreground ring-border",
} as const;

function DailyHoursCard({
  s,
  monthLabel,
  dailyTarget,
  missedHint,
  onOpenDay,
  controls,
}: {
  s: MonthSummary;
  monthLabel: string;
  dailyTarget: number;
  missedHint: string;
  onOpenDay: (date: string) => void;
  controls: ReactNode;
}) {
  const isMobile = useIsMobile();
  const [picked, setPicked] = useState<string | null>(null);
  const { daily } = s;
  const byDay = new Map(daily.map((p) => [p.day, p]));
  const pickedPoint = daily.find((p) => p.date === picked) ?? null;
  // Phones can't fit 27 labels: today, the first day, then Mondays, each kept
  // only if no label already sits within two slots of it.
  const phoneLabels = useMemo(() => {
    const order = [
      daily.findIndex((p) => p.isToday),
      0,
      ...daily.flatMap((p, i) => (new Date(`${p.date}T00:00`).getDay() === 1 ? [i] : [])),
    ].filter((i) => i >= 0);
    const kept: number[] = [];
    for (const i of order) if (kept.every((k) => Math.abs(k - i) > 2)) kept.push(i);
    return new Set(kept.map((i) => daily[i].day));
  }, [daily]);

  // Today counts only once it's met; until then it's still open.
  const count = (st: DailyPoint["status"]) => daily.filter((p) => p.status === st && !(p.isToday && st !== "complete")).length;
  const counts = [
    `${count("complete")} met target`,
    count("partial") > 0 && `${count("partial")} under target`,
    count("missing") > 0 && `${count("missing")} not logged`,
  ].filter(Boolean).join(" · ");
  const hasData = daily.some((p) => p.logged !== null);
  const allLeave = daily.some((p) => p.status === "leave") && daily.every((p) => p.status === "leave" || p.status === "holiday");
  const summary = allLeave
    ? "On leave all month."
    : s.period === "future"
      ? "This month hasn't started."
      : hasData ? counts : "Nothing logged yet this month.";
  const pace = paceText(s);
  const fill = s.target > 0 ? Math.min(100, (s.logged / s.target) * 100) : 0;

  // The day comes from where the click lands: the plot is split into equal
  // slots, one per day. (Recharts' own activeLabel lags a tap that has no
  // pointer movement before it.)
  const onPlotClick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.querySelector("svg.recharts-surface")?.getBoundingClientRect();
    if (!r) return;
    const plotLeft = r.left + CHART_MARGIN.left + Y_AXIS_WIDTH;
    const plotWidth = r.width - CHART_MARGIN.left - Y_AXIS_WIDTH - CHART_MARGIN.right;
    const p = daily[Math.floor(((e.clientX - plotLeft) / plotWidth) * daily.length)];
    if (!p) return;
    if (isMobile) setPicked(p.date);
    else onOpenDay(p.date);
  };

  return (
    <Card className="gap-0 py-0 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="font-semibold">Daily hours · {monthLabel}</h2>
        {controls}
      </div>

      {/* Headline: the "am I on track?" answer, before any chart reading. */}
      <div className="px-5 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {s.period === "current" ? "Logged so far" : "Logged"}
            </p>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {fmtHrs(s.logged)}
              {s.target > 0 && (
                <span className="ml-1.5 text-base font-normal tracking-normal text-muted-foreground">
                  of {fmtHrs(s.target)}
                </span>
              )}
            </p>
          </div>
          {pace && (
            <span className={cn("mb-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1", PACE_TONE[pace.tone])}>
              {pace.text}
            </span>
          )}
        </div>
        {s.target > 0 && (
          <div
            role="meter"
            aria-label="Logged against target"
            aria-valuemin={0}
            aria-valuemax={Math.round(s.target * 60)}
            aria-valuenow={Math.min(Math.round(s.logged * 60), Math.round(s.target * 60))}
            aria-valuetext={`${fmtHrs(s.logged)} of ${fmtHrs(s.target)}${pace ? `, ${pace.text}` : ""}`}
            className="mt-3 h-2 overflow-hidden rounded-[4px] bg-muted"
          >
            <div
              className={cn("h-full rounded-r-[4px]", pace?.tone === "behind" ? SWATCH.partial : SWATCH.complete)}
              style={{ width: `${fill}%` }}
            />
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {summary}
          {s.daysMissed > 0 && <span className="text-foreground">. {missedHint}</span>}
        </p>
        {/* Announces the new month's numbers when the month changes. */}
        <p className="sr-only" aria-live="polite">
          {monthLabel}: {fmtHrs(s.logged)} logged{s.target > 0 ? ` of ${fmtHrs(s.target)}` : ""}. {pace ? `${pace.text}. ` : ""}
          {summary}
        </p>
      </div>

      <div className="px-3 pt-3 pb-4 sm:px-5">
        {/* Pointer shortcut; the day table below is the keyboard path. */}
        <div onClick={onPlotClick}>
        <ChartContainer
          config={chartConfig}
          className={cn(
            "aspect-auto h-[220px] w-full",
            // chart.tsx hides the surface outline; keyboard focus needs it back.
            "[&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-offset-2 [&_.recharts-surface:focus-visible]:outline-ring",
            // Recharts' inner layers (tabindex -1) take focus on click; they're never tab stops.
            "[&_.recharts-surface]:cursor-pointer [&_g[tabindex='-1']]:outline-none",
          )}
        >
          <ComposedChart
            data={daily}
            margin={CHART_MARGIN}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} />
            {/* Leave and holiday days: a faint full-height band, lettered at the top. */}
            {daily.filter((p) => p.status === "leave" || p.status === "holiday").map((p) => (
              <ReferenceArea
                key={p.date}
                x1={p.day}
                x2={p.day}
                fill={`var(--color-${p.status})`}
                fillOpacity={0.16}
                strokeOpacity={0}
                label={{ value: p.status === "leave" ? "L" : "H", position: "insideTop", offset: -12, className: "fill-muted-foreground text-[10px] font-semibold" }}
              />
            ))}
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              interval={0}
              height={22}
              tick={(props: { x: number | string; y: number | string; payload: { value: number } }) => {
                const p = byDay.get(props.payload.value);
                if (isMobile && !phoneLabels.has(props.payload.value)) return <g />;
                return (
                  <text
                    x={props.x}
                    y={props.y}
                    dy={10}
                    textAnchor="middle"
                    className={cn("text-[11px] tabular-nums", p?.isToday && "font-bold")}
                    // Inline style: chart.tsx's muted tick colour outranks a class here.
                    style={{ fill: p?.isToday ? "var(--foreground)" : "var(--muted-foreground)" }}
                  >
                    {props.payload.value}
                  </text>
                );
              }}
            />
            {/* Second, hidden axis so each day's target dash spans its whole slot
                without pushing the logged bar sideways. */}
            <XAxis xAxisId="target" dataKey="day" hide />
            <YAxis
              width={Y_AXIS_WIDTH}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickCount={4}
              tickFormatter={(v: number) => `${v}h`}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.35 }}
              content={isMobile ? () => null : <DayTooltip />}
            />
            <Bar dataKey="logged" maxBarSize={24} radius={[4, 4, 0, 0]} minPointSize={3} isAnimationActive={false}>
              {daily.map((p) =>
                p.isToday && p.status !== "complete" ? (
                  // Today is still open: outlined, so it never reads as met or short.
                  <Cell key={p.date} fill="transparent" stroke="var(--color-today)" strokeWidth={1.5} />
                ) : (
                  <Cell key={p.date} fill={`var(--color-${p.status === "partial" || p.status === "missing" ? p.status : "complete"})`} />
                ),
              )}
            </Bar>
            {/* Drawn after the bars so a dash stays visible over a bar that passes it. */}
            <Bar
              xAxisId="target"
              dataKey="target"
              isAnimationActive={false}
              legendType="none"
              shape={(props: { x?: number; y?: number; width?: number; payload?: DailyPoint }) =>
                props.payload?.target == null || props.x == null || props.y == null || props.width == null ? (
                  <g />
                ) : (
                  <line
                    x1={props.x}
                    x2={props.x + props.width}
                    y1={props.y}
                    y2={props.y}
                    stroke="var(--color-target)"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                )
              }
            />
          </ComposedChart>
        </ChartContainer>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 px-2 text-xs text-muted-foreground">
          {(["complete", "partial", "missing"] as const).map((k) => (
            <LegendItem key={k} swatch={<span className={cn("size-2.5 rounded-[3px]", SWATCH[k])} />}>
              {chartConfig[k].label}
            </LegendItem>
          ))}
          <LegendItem swatch={<span className="size-2.5 rounded-[3px] ring-[1.5px] ring-foreground ring-inset" />}>Today</LegendItem>
          <LegendItem swatch={<span className="w-4 border-t-[1.5px] border-dashed border-muted-foreground" />}>
            Target, {fmtHrs(dailyTarget)} a day
          </LegendItem>
          <LegendItem swatch={<span className={cn("size-2.5 rounded-[3px]", SWATCH.leave)} />}>Leave (L)</LegendItem>
          <LegendItem swatch={<span className={cn("size-2.5 rounded-[3px]", SWATCH.holiday)} />}>Holiday (H)</LegendItem>
        </div>
        <p className="mt-1.5 px-2 text-xs text-muted-foreground">
          Half days halve the target; extra hours add to it.{" "}
          {isMobile ? "Tap a day for its details." : "Click a day to open it in the timesheet."}
        </p>

        {/* Phones: a tap fills this row instead of a floating tooltip. */}
        {isMobile && pickedPoint && (
          <div className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
            <DayDetails p={pickedPoint} />
            <button
              type="button"
              onClick={() => onOpenDay(pickedPoint.date)}
              className={cn("shrink-0 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium pointer-coarse:py-2.5", ctrl)}
            >
              Open day
            </button>
          </div>
        )}

        <DayTable daily={daily} onOpenDay={onOpenDay} />
      </div>
    </Card>
  );
}

function LegendItem({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex shrink-0" aria-hidden>{swatch}</span>
      {children}
    </span>
  );
}

function DayDetails({ p }: { p: DailyPoint }) {
  return (
    <div className="grid min-w-0 gap-1 text-xs">
      <p className="font-medium">{fmtLong(p.date)}</p>
      {!isOff(p) && (
        <p className="tabular-nums">
          <span className="font-semibold">{fmtHrs(p.logged ?? 0)}</span>
          {p.target !== null && <span className="text-muted-foreground"> of {fmtHrs(p.target)}</span>}
        </p>
      )}
      <p className="text-muted-foreground">{statusText(p)}</p>
      {(p.halfDay || p.extraHours > 0) && (
        <p className="text-muted-foreground">
          {[p.halfDay && "Half day", p.extraHours > 0 && `+${fmtHrs(p.extraHours)} extra`].filter(Boolean).join(" · ")}
        </p>
      )}
      {p.topTask && (
        <p className="break-words text-muted-foreground">
          Most time: <span className="text-foreground">{p.topTask}</span>
        </p>
      )}
    </div>
  );
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: DailyPoint }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="max-w-64 min-w-40 rounded-lg bg-popover px-2.5 py-2 text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <DayDetails p={p} />
    </div>
  );
}

// The chart's numbers as a table: the text alternative for screen readers, and
// a keyboard path to any day.
function DayTable({ daily, onOpenDay }: { daily: DailyPoint[]; onOpenDay: (date: string) => void }) {
  return (
    <details className="group mt-3 px-2">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
        Day-by-day table
      </summary>
      <div className="mt-2 max-h-80 overflow-auto rounded-lg border border-border">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="sticky top-0 bg-card text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="px-3 py-2 font-medium">Day</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Logged</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Target</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {daily.map((p) => (
              <tr key={p.date} className={cn(p.isToday && "bg-muted/50")}>
                <th scope="row" className="px-3 py-1.5 font-normal">
                  <button
                    type="button"
                    onClick={() => onOpenDay(p.date)}
                    className="rounded-sm underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {fmtLong(p.date)}
                  </button>
                </th>
                <td className="px-3 py-1.5 text-right">{p.logged === null ? "—" : fmtHrs(p.logged)}</td>
                <td className="px-3 py-1.5 text-right text-muted-foreground">{p.target === null ? "—" : fmtHrs(p.target)}</td>
                <td className="px-3 py-1.5 text-muted-foreground">
                  {statusText(p)}
                  {p.halfDay && " · half day"}
                  {p.extraHours > 0 && ` · +${fmtHrs(p.extraHours)} extra`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Stat({ label, value, detail, zero }: { label: string; value: string; detail?: string; zero?: boolean }) {
  return (
    <div className="px-5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className={cn("tabular-nums", zero ? "text-muted-foreground" : "font-semibold")}>{value}</dd>
      </div>
      {detail && <p className="mt-0.5 text-right text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

const hasCategories = (t: TaskTotal) => !(t.categories.length === 1 && t.categories[0].name === "Uncategorised");

// Strong ease-out: the panel arrives fast and settles, never lags the click.
const EASE_OUT = "ease-[cubic-bezier(0.23,1,0.32,1)]";

function TaskRow({ t }: { t: TaskTotal }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const expandable = hasCategories(t);
  const row = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 text-left";
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: taskColor(t.task) }} aria-hidden />
        <span className="truncate text-sm font-medium" title={t.task}>{t.task}</span>
        {expandable && (
          <ChevronDown
            className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-200", EASE_OUT, open && "rotate-180")}
            aria-hidden
          />
        )}
      </span>
      <span className="flex items-baseline gap-3 text-sm tabular-nums">
        <span className="font-semibold">{fmtHrs(t.hours)}</span>
        <span className="w-10 text-right text-xs text-muted-foreground">{pct(t.share)}</span>
      </span>
      <span className="col-span-2 h-2 overflow-hidden rounded-[4px] bg-muted" aria-hidden>
        <span className="block h-full rounded-r-[4px] bg-foreground/70" style={{ width: `${t.share * 100}%` }} />
      </span>
    </>
  );
  // Only an "Uncategorised" bucket: nothing to open.
  if (!expandable) return <li className={row}>{body}</li>;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t.task}, ${fmtHrs(t.hours)}, ${pct(t.share)} of logged time`}
        onClick={() => setOpen(!open)}
        className={cn(row, "transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset")}
      >
        {body}
      </button>
      {/* Rows animate 0fr → 1fr: height follows the content without measuring it.
          Stays mounted (inert when closed) so closing can animate too. */}
      <div
        id={panelId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-opacity",
          EASE_OUT,
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {/* Tree: a vertical rail under the task's dot, a tick into each row,
              and a dotted leader carrying the eye from name to time. */}
          <ul className="mr-5 mb-3 ml-6" aria-label={`${t.task} categories`}>
            {t.categories.map((c) => (
              <li
                key={c.name}
                className="relative flex items-baseline gap-2 rounded-r-md py-1.5 pr-2 pl-5 text-sm transition-colors before:absolute before:top-1/2 before:left-0 before:w-3 before:border-t before:border-border after:absolute after:top-0 after:left-0 after:h-full after:border-l after:border-border last:after:h-1/2 hover:bg-muted/60"
              >
                <span className="min-w-0 truncate text-foreground/80" title={c.name}>{c.name}</span>
                <span className="min-w-6 flex-1 border-b border-dotted border-muted-foreground/40" aria-hidden />
                <span className="font-medium tabular-nums">{fmtHrs(c.hours)}</span>
                <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {pct(c.hours / t.hours)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}
