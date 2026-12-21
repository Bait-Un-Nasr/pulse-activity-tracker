"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/src/lib/utils";
import { CalendarWeekToggle } from "@/src/components/calendar-week-toggle";
import { useCollapsibleCalendar } from "@/src/hooks/use-collapsible-calendar";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const ARROW_DAYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** Column in a Monday-first week: 0 = Monday … 6 = Sunday. */
export const mondayIndex = (d: Date) => (d.getDay() + 6) % 7;

const ctrl =
  "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export type DayInfo = {
  /** Status read after the full date by screen readers, e.g. "Logged, 7h 30m". */
  label: string;
  title?: string;
  /** Fade the day number (Sundays, future days, …). */
  dimmed?: boolean;
  /** Small indicator rendered top-right, next to the day number. */
  marker?: ReactNode;
  content?: ReactNode;
};

// Month calendar shared by the timesheet, backlog and holiday pages: header
// with navigation, Monday-first ARIA grid with one tab stop (arrow keys,
// Home/End, PageUp/PageDown, T for today), and the mobile week/month collapse.
// Callers only describe each day through `day`.
export function CalendarShell({
  year,
  month,
  selected,
  today,
  onSelect,
  onStepMonth,
  onToday,
  hint,
  footer,
  sticky,
  day,
}: {
  year: number;
  month: number;
  selected: string;
  today: string;
  /** May be called with a date in the neighbouring month (keyboard); the view is stepped first. */
  onSelect: (iso: string) => void;
  onStepMonth: (dir: number) => void;
  onToday: () => void;
  hint?: string;
  footer?: ReactNode;
  /** Pin to the viewport on desktop; scrolls inside itself if taller than the screen. */
  sticky?: boolean;
  day: (iso: string, date: Date) => DayInfo;
}) {
  const titleId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const { expanded, setExpanded, isDesktop, focusRow, isRowHidden, handleStep, clearWeekAnchor } =
    useCollapsibleCalendar({ viewYear: year, viewMonth: month, selected, today, onStepMonth });

  const startCol = mondayIndex(new Date(year, month, 1));
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((startCol + daysInMonth) / 7) * 7 }, (_, i) => {
    const date = new Date(year, month, i - startCol + 1);
    return { i, date, iso: toISO(date), inMonth: date.getMonth() === month };
  });
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));

  // Roving tabindex: the selected day, else today, else the 1st — but never a
  // row the collapsed mobile view is hiding.
  const prefix = `${year}-${pad(month + 1)}`;
  const preferred = selected.startsWith(prefix) ? selected : today.startsWith(prefix) ? today : `${prefix}-01`;
  const preferredCell = cells.find((c) => c.iso === preferred)!;
  const tabIso = isRowHidden(preferredCell.i)
    ? cells.find((c) => c.inMonth && !isRowHidden(c.i))!.iso
    : preferred;

  const week = rows[focusRow] ?? rows[0];
  const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  const byWeek = !isDesktop && !expanded;

  // Move focus after the render that shows the newly selected day (it may be in another month).
  useEffect(() => {
    if (!pendingFocus.current) return;
    const el = gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${pendingFocus.current}"]`);
    if (el) {
      el.focus();
      pendingFocus.current = null;
    }
  });

  const select = (iso: string, focus = false) => {
    clearWeekAnchor();
    const d = parseISO(iso);
    const delta = (d.getFullYear() - year) * 12 + d.getMonth() - month;
    if (delta) onStepMonth(Math.sign(delta));
    onSelect(iso);
    if (focus) pendingFocus.current = iso;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const from = parseISO((e.target as HTMLElement).dataset.iso ?? tabIso);
    const [y, m, d] = [from.getFullYear(), from.getMonth(), from.getDate()];
    let next: Date | null = null;
    if (e.key in ARROW_DAYS) next = new Date(y, m, d + ARROW_DAYS[e.key]);
    else if (e.key === "Home") next = new Date(y, m, d - mondayIndex(from));
    else if (e.key === "End") next = new Date(y, m, d + 6 - mondayIndex(from));
    else if (e.key === "PageUp" || e.key === "PageDown") {
      const target = m + (e.key === "PageDown" ? 1 : -1);
      next = new Date(y, target, Math.min(d, new Date(y, target + 1, 0).getDate()));
    } else if (e.key === "t" || e.key === "T") {
      e.preventDefault();
      clearWeekAnchor();
      onToday();
      pendingFocus.current = today;
      return;
    }
    if (!next) return;
    e.preventDefault();
    select(toISO(next), true);
  };

  return (
    <div
      className={cn(
        "rounded-4xl border border-border bg-card ring-1 ring-foreground/5 dark:ring-foreground/10",
        sticky
          ? "overflow-x-hidden lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto"
          : "overflow-hidden",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <CalendarDays className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 id={titleId} className="font-semibold" aria-live="polite">
              {MONTHS[month]} {year}
              {!expanded && (
                <span className="font-normal text-muted-foreground lg:hidden">
                  {" · "}{short(week[0].date)} – {short(week[6].date)}
                </span>
              )}
            </h3>
            {hint && <p className="hidden truncate text-xs text-muted-foreground sm:block">{hint}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { clearWeekAnchor(); onToday(); }}
            aria-keyshortcuts="T"
            className={cn("h-9 rounded-lg border border-border px-3 text-sm font-medium pointer-coarse:h-11", ctrl)}
          >
            Today
          </button>
          <div className="flex rounded-lg border border-border">
            <button
              type="button"
              aria-label={byWeek ? "Previous week" : "Previous month"}
              onClick={() => handleStep(-1)}
              className={cn("grid size-9 place-items-center rounded-l-lg pointer-coarse:size-11", ctrl)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={byWeek ? "Next week" : "Next month"}
              onClick={() => handleStep(1)}
              className={cn("grid size-9 place-items-center rounded-r-lg border-l border-border pointer-coarse:size-11", ctrl)}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <div ref={gridRef} role="grid" aria-labelledby={titleId} onKeyDown={onKeyDown}>
        <div
          role="row"
          className="grid grid-cols-7 border-b border-border text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
        >
          {WEEKDAYS.map((w) => (
            <div key={w} role="columnheader" aria-label={w} className="py-2">
              <span aria-hidden className="sm:hidden">{w[0]}</span>
              <span aria-hidden className="hidden sm:inline">{w.slice(0, 3)}</span>
            </div>
          ))}
        </div>

        {/* gap-px over bg-border draws the hairlines; every cell paints bg-card. */}
        <div role="rowgroup" className="grid grid-cols-7 gap-px bg-border">
          {rows.map((row, r) => (
            <div key={r} role="row" className="contents">
              {row.map((c) => {
                const hidden = isRowHidden(c.i);
                if (!c.inMonth) {
                  return (
                    <div
                      key={c.iso}
                      role="gridcell"
                      className={cn("h-14 bg-card p-1.5 sm:h-20 sm:p-2", hidden ? "hidden lg:block" : "block")}
                    >
                      <span aria-hidden className="grid size-6 place-items-center text-xs tabular-nums text-muted-foreground/60">
                        {c.date.getDate()}
                      </span>
                    </div>
                  );
                }
                const info = day(c.iso, c.date);
                const isSel = c.iso === selected;
                const isToday = c.iso === today;
                return (
                  <div
                    key={c.iso}
                    role="gridcell"
                    aria-selected={isSel}
                    className={cn("bg-card", hidden ? "hidden lg:block" : "block")}
                  >
                    <button
                      type="button"
                      data-iso={c.iso}
                      tabIndex={c.iso === tabIso ? 0 : -1}
                      title={info.title}
                      aria-label={`${WEEKDAYS[mondayIndex(c.date)]} ${c.date.getDate()} ${MONTHS[month]} ${year}${isToday ? ", today" : ""}, ${info.label}`}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => select(c.iso)}
                      className={cn(
                        "relative flex h-14 w-full min-w-0 flex-col items-start gap-1 overflow-hidden p-1.5 text-left transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:h-20 sm:p-2",
                        isSel ? "ring-2 ring-foreground ring-inset dark:ring-primary" : "hover:bg-muted/60",
                      )}
                    >
                      <span className="flex w-full items-start justify-between gap-1">
                        <span
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium tabular-nums",
                            isToday
                              ? "bg-primary font-semibold text-primary-foreground"
                              : info.dimmed ? "text-muted-foreground" : "text-foreground",
                          )}
                        >
                          {c.date.getDate()}
                        </span>
                        {info.marker}
                      </span>
                      {info.content && <span className="flex w-full min-w-0 flex-col gap-0.5">{info.content}</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="px-3 pb-3 lg:hidden">
        <CalendarWeekToggle expanded={expanded} onToggle={() => setExpanded(!expanded)} />
      </div>
      {footer}
    </div>
  );
}

export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("block truncate rounded px-1.5 py-0.5 text-[10px] leading-tight font-medium sm:text-[11px]", className)}>
      {children}
    </span>
  );
}
