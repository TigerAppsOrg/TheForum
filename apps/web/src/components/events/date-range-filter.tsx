"use client";

import { format } from "date-fns";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import type { DateRange as DayPickerRange } from "react-day-picker";
import { FilterChip } from "~/components/common/filter-chip";
import { Calendar } from "~/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import { addDaysToDateKey } from "~/lib/date-format";
import { type DateRange, clampRange, filterWindow } from "~/lib/event-filters";

/*
 * The calendar works in local `Date`s, the filter in Princeton "YYYY-MM-DD"
 * keys. Converting through the local calendar date (not an instant) keeps a
 * picked day the same day whatever zone the browser is in.
 */
function keyToLocalDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}
const localDateToKey = (date: Date) => format(date, "yyyy-MM-dd");

/** "Tue 12/1" */
function shortLabel(key: string): string {
  const anchor = new Date(`${key}T12:00:00Z`);
  const weekday = anchor.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" });
  return `${weekday} ${anchor.getUTCMonth() + 1}/${anchor.getUTCDate()}`;
}

export function describeRange(range: DateRange | null): string {
  if (!range) return "All dates";
  if (range.start === range.end) return shortLabel(range.start);
  return `${shortLabel(range.start)} – ${shortLabel(range.end)}`;
}

/** Days until Sunday (Sunday itself → 0): "this week" runs through the weekend. */
function daysToSunday(key: string): number {
  return (7 - new Date(`${key}T12:00:00Z`).getUTCDay()) % 7;
}

/**
 * Explore's date filter: a chip that opens a range calendar limited to the
 * shared window (today plus two weeks — the Map timeline's days), with a few
 * quick picks. The range is the one the Map's timeline shows.
 */
export function DateRangeFilter({
  range,
  onChange,
}: {
  range: DateRange | null;
  onChange: (range: DateRange | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const { first, last } = filterWindow();
  // Whole window = "all dates"; clampRange normalises that (and stale ranges) to null.
  const commit = (start: string, end: string) => onChange(clampRange({ start, end }));

  const presets = [
    { label: "Today", start: first, end: first },
    { label: "This week", start: first, end: addDaysToDateKey(first, daysToSunday(first)) },
    { label: "Next 7 days", start: first, end: addDaysToDateKey(first, 6) },
  ];

  const selected: DayPickerRange | undefined = range
    ? { from: keyToLocalDate(range.start), to: keyToLocalDate(range.end) }
    : undefined;

  return (
    <div className="flex items-center gap-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <FilterChip active={range !== null} aria-label={`Dates: ${describeRange(range)}`}>
            <CalendarDays aria-hidden />
            {describeRange(range)}
            <ChevronDown aria-hidden />
          </FilterChip>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <div className="flex flex-wrap gap-1.5 border-b border-forum-border p-3">
            {presets.map((p) => (
              <FilterChip
                key={p.label}
                active={range?.start === p.start && range?.end === p.end}
                onClick={() => {
                  commit(p.start, p.end);
                  setOpen(false);
                }}
              >
                {p.label}
              </FilterChip>
            ))}
            <FilterChip
              active={range === null}
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              All dates
            </FilterChip>
          </div>
          <Calendar
            mode="range"
            selected={selected}
            defaultMonth={keyToLocalDate(range?.start ?? first)}
            numberOfMonths={1}
            disabled={[{ before: keyToLocalDate(first) }, { after: keyToLocalDate(last) }]}
            onSelect={(next) => {
              if (!next?.from) return onChange(null);
              const start = localDateToKey(next.from);
              commit(start, next.to ? localDateToKey(next.to) : start);
            }}
          />
          <p className="px-3 pb-3 font-dm-sans text-[11px] text-forum-light-gray">
            Pick a start and end date — up to two weeks ahead.
          </p>
        </PopoverContent>
      </Popover>
      {range && (
        <button
          type="button"
          aria-label="Clear date filter"
          onClick={() => onChange(null)}
          className="flex size-6 items-center justify-center rounded-full text-forum-dark-gray hover:bg-forum-turquoise/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}
