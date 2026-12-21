"use client";

import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/src/lib/utils";
import { Card } from "@/src/components/ui/card";
import { LEAVE_TYPES } from "../leave";
import { LEAVE_TYPE_LABEL, MONTHS, fmtHrs, taskColor, type LocalDay } from "./timesheet-shared";
import { summarizeMonth, type TaskTotal } from "./monthly-summary";

// ─── View tabs ────────────────────────────────────────────────────────────────

export type TimesheetView = "timesheet" | "overview";

const TABS: { id: TimesheetView; label: string }[] = [
  { id: "timesheet", label: "Timesheet" },
  { id: "overview", label: "Monthly overview" },
];
const tabId = (v: TimesheetView) => `timesheet-view-${v}`;
const PANEL_ID = "timesheet-view-panel";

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
  onStepMonth,
  onToday,
}: {
  year: number;
  month: number;
  today: string;
  days: Map<string, LocalDay>;
  holidayMap: Map<string, string>;
  dailyTarget: number;
  onStepMonth: (dir: number) => void;
  onToday: () => void;
}) {
  const s = useMemo(
    () => summarizeMonth({ year, month, today, days, holidays: holidayMap, dailyTarget }),
    [year, month, today, days, holidayMap, dailyTarget],
  );
  const monthLabel = `${MONTHS[month]} ${year}`;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_440px]">
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-semibold" aria-live="polite">Hours by task · {monthLabel}</h2>
            <p className="text-xs text-muted-foreground">
              {s.tasks.length
                ? `${plural(s.tasks.length, "task")}, ${fmtHrs(s.logged)} logged. Open a task to see its categories.`
                : "Nothing logged this month."}
            </p>
          </div>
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

      <Card className="gap-0 py-0">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">This month</h2>
          <p className="text-xs text-muted-foreground">Working days up to today: {s.workingDays}</p>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium">Logged</span>
            <span className="text-sm tabular-nums">
              <span className="font-semibold">{fmtHrs(s.logged)}</span>
              {s.target > 0 && <span className="text-muted-foreground"> of {fmtHrs(s.target)}</span>}
            </span>
          </div>
          {s.target > 0 && (
            <div
              role="meter"
              aria-label="Logged against target"
              aria-valuemin={0}
              aria-valuemax={Math.round(s.target * 60)}
              aria-valuenow={Math.min(Math.round(s.logged * 60), Math.round(s.target * 60))}
              aria-valuetext={`${fmtHrs(s.logged)} of ${fmtHrs(s.target)}`}
              className="mt-2 h-2 overflow-hidden rounded-[4px] bg-muted"
            >
              <div
                className="h-full rounded-r-[4px] bg-foreground/70"
                style={{ width: `${Math.min(100, (s.logged / s.target) * 100)}%` }}
              />
            </div>
          )}
          {(s.daysMissed > 0 || s.daysUnder > 0) && (
            <p className="mt-2 text-xs text-muted-foreground">
              {[
                s.daysMissed > 0 && `${plural(s.daysMissed, "day")} not logged`,
                s.daysUnder > 0 && `${plural(s.daysUnder, "day")} under target`,
              ].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <dl className="divide-y divide-border/60 border-t border-border text-sm">
          <Stat label="Extra hours" value={fmtHrs(s.extraHours)} />
          <Stat
            label="Leaves"
            value={plural(s.leaves.total, "day")}
            detail={LEAVE_TYPES.filter((type) => s.leaves.byType[type] > 0)
              .map((type) => `${LEAVE_TYPE_LABEL[type]} ${s.leaves.byType[type]}`)
              .join(" · ")}
          />
          <Stat label="Half days" value={plural(s.halfDays, "day")} />
        </dl>
      </Card>
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="px-5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="font-semibold tabular-nums">{value}</dd>
      </div>
      {detail && <p className="mt-0.5 text-right text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

// Strong ease-out: the panel arrives fast and settles, never lags the click.
const EASE_OUT = "ease-[cubic-bezier(0.23,1,0.32,1)]";

function TaskRow({ t }: { t: TaskTotal }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: taskColor(t.task) }} aria-hidden />
          <span className="truncate text-sm font-medium">{t.task}</span>
          <ChevronDown
            className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-200", EASE_OUT, open && "rotate-180")}
            aria-hidden
          />
        </span>
        <span className="flex items-baseline gap-3 text-sm tabular-nums">
          <span className="font-semibold">{fmtHrs(t.hours)}</span>
          <span className="w-10 text-right text-xs text-muted-foreground">{pct(t.share)}</span>
        </span>
        <span className="col-span-2 h-2 overflow-hidden rounded-[4px] bg-muted" aria-hidden>
          <span className="block h-full rounded-r-[4px] bg-foreground/70" style={{ width: `${t.share * 100}%` }} />
        </span>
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
                <span className="min-w-0 truncate text-foreground/80">{c.name}</span>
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
