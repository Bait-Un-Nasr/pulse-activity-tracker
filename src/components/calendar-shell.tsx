"use client";

import type { ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/src/lib/utils";
import { CalendarWeekToggle } from "@/src/components/calendar-week-toggle";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ctrl =
  "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// Month-calendar frame in the "agenda planner" style: header with nav, weekday
// row, hairline day grid and the mobile week/month toggle. Shared by the
// timesheet, backlog and holiday calendars; each supplies its own day cells.
export function CalendarShell({
  title,
  hint,
  onStep,
  onToday,
  expanded,
  onToggleExpanded,
  footer,
  className,
  children,
}: {
  title: string;
  hint?: string;
  onStep: (dir: number) => void;
  onToday: () => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-sm", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <CalendarDays className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold" aria-live="polite">{title}</h3>
            {hint && <p className="hidden truncate text-xs text-muted-foreground sm:block">{hint}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToday}
            className={cn("h-8 rounded-lg border border-border px-3 text-sm font-medium", ctrl)}
          >
            Today
          </button>
          <div className="flex rounded-lg border border-border">
            <button type="button" aria-label="Previous" onClick={() => onStep(-1)} className={cn("grid size-8 place-items-center rounded-l-lg", ctrl)}>
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" aria-label="Next" onClick={() => onStep(1)} className={cn("grid size-8 place-items-center rounded-r-lg border-l border-border", ctrl)}>
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-2">
            <span className="sm:hidden">{w[0]}</span>
            <span className="hidden sm:inline">{w}</span>
          </div>
        ))}
      </div>

      {/* gap-px over bg-border draws the hairlines; cells must use opaque fills. */}
      <div className="grid grid-cols-7 gap-px bg-border">{children}</div>

      <div className="px-3 pb-3 lg:hidden">
        <CalendarWeekToggle expanded={expanded} onToggle={onToggleExpanded} />
      </div>
      {footer}
    </div>
  );
}

export function DayCell({
  day,
  isToday,
  isSelected,
  hidden,
  onClick,
  label,
  title,
  dimmed,
  marker,
  children,
}: {
  day: number;
  isToday: boolean;
  isSelected: boolean;
  hidden: boolean;
  onClick: () => void;
  label?: string;
  title?: string;
  /** Fade the day number (Sundays, future days, …). */
  dimmed?: boolean;
  /** Small indicator rendered top-right, next to the day number. */
  marker?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={label}
      aria-pressed={isSelected}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "relative h-14 w-full min-w-0 flex-col items-start gap-1 p-1.5 text-left transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:h-24 sm:p-2",
        hidden ? "hidden lg:flex" : "flex",
        isSelected ? "bg-accent" : "bg-card hover:bg-muted",
      )}
    >
      <span className="flex w-full items-start justify-between gap-1">
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium tabular-nums",
            isToday && "bg-primary font-semibold text-primary-foreground",
            isSelected && !isToday && "ring-1 ring-foreground/40",
            dimmed && !isToday && "text-muted-foreground/60",
          )}
        >
          {day}
        </span>
        {marker}
      </span>
      {children && <span className="flex w-full min-w-0 flex-col gap-0.5">{children}</span>}
    </button>
  );
}

/** Leading/trailing day from the neighbouring month: shown, not interactive. */
export function OutsideDay({ year, month, dayNum, hidden }: { year: number; month: number; dayNum: number; hidden: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("h-14 bg-card p-1.5 sm:h-24 sm:p-2", hidden ? "hidden lg:block" : "block")}
    >
      <span className="grid size-6 place-items-center text-xs tabular-nums text-muted-foreground/40">
        {new Date(year, month, dayNum).getDate()}
      </span>
    </div>
  );
}

export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("block truncate rounded px-1.5 py-0.5 text-[10px] leading-tight font-medium", className)}>
      {children}
    </span>
  );
}
