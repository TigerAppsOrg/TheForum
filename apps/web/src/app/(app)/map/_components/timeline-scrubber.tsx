"use client";

import { type KeyboardEvent, type PointerEvent, useMemo, useRef } from "react";
import type { DateRange } from "~/lib/event-filters";
import { cn } from "~/lib/utils";
import { getTimelineDays } from "../_lib/map-helpers";
import { MapLegend } from "./map-legend";

interface TimelineScrubberProps {
  days: number;
  eventCountByDate: Map<string, number>;
  /** Inclusive range of date keys; `null` means the whole timeline. */
  range: DateRange | null;
  onRangeChange: (range: DateRange | null) => void;
}

type Handle = "start" | "end";

/**
 * The bar beneath the map: the pin legend, then one node per day on a thick
 * track. The turquoise stretch is the date range the map shows — every day in
 * it, not just the last one.
 *
 * - Click a day to end the range there (or start it there, if it's before the
 *   current start).
 * - Drag either end of the turquoise stretch to move it.
 * - With an end focused, ← / → move that end a day.
 *
 * Today and each Monday get a larger node to mark the weeks.
 */
export function TimelineScrubber({
  days,
  eventCountByDate,
  range,
  onRangeChange,
}: TimelineScrubberProps) {
  const timelineDays = useMemo(() => getTimelineDays(days), [days]);
  const count = timelineDays.length;
  const last = count - 1;

  const indexOf = (key: string, fallback: number) => {
    const i = timelineDays.findIndex((d) => d.dateStr === key);
    return i === -1 ? fallback : i;
  };
  const start = range ? indexOf(range.start, 0) : 0;
  const end = range ? indexOf(range.end, last) : last;

  const rowRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ handle: Handle; moved: boolean } | null>(null);
  /** Set when a drag finishes, so the click the browser fires after it is ignored. */
  const suppressClick = useRef(false);

  const commit = (s: number, e: number) => {
    const lo = Math.max(0, Math.min(s, e));
    const hi = Math.min(last, Math.max(s, e));
    if (lo === start && hi === end) return;
    const loDay = timelineDays[lo];
    const hiDay = timelineDays[hi];
    if (!loDay || !hiDay) return;
    // The full timeline is the default — report it as "no filter".
    onRangeChange(lo === 0 && hi === last ? null : { start: loDay.dateStr, end: hiDay.dateStr });
  };

  const moveHandle = (handle: Handle, to: number) => {
    // An end can't cross the other one; it stops on the same day.
    if (handle === "start") commit(Math.min(to, end), end);
    else commit(start, Math.max(to, start));
  };

  const indexAtX = (clientX: number) => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const i = Math.floor(((clientX - rect.left) / rect.width) * count);
    return Math.max(0, Math.min(last, i));
  };

  const handleOf = (i: number): Handle | null => {
    if (i === start) return "start";
    if (i === end) return "end";
    return null;
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, i: number) => {
    const handle = handleOf(i);
    if (!handle || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { handle, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    const i = indexAtX(e.clientX);
    if (i === null) return;
    // A one-day range has both ends on one dot: the first step picks which
    // end you're dragging, so it can grow either way.
    if (!drag.current.moved && start === end) {
      if (i === start) return;
      drag.current.handle = i < start ? "start" : "end";
    }
    const current = drag.current.handle === "start" ? start : end;
    if (i === current) return;
    drag.current.moved = true;
    moveHandle(drag.current.handle, i);
  };

  const onPointerUp = () => {
    if (drag.current?.moved) suppressClick.current = true;
    drag.current = null;
  };

  const onClick = (i: number) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (i < start) commit(i, end);
    else commit(start, i);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const handle = handleOf(i);
    if (!handle || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const to = Math.max(0, Math.min(last, i + (e.key === "ArrowLeft" ? -1 : 1)));
    moveHandle(handle, to);
    // Keep focus on the end being moved, which is now a different button.
    const target = handle === "start" ? Math.min(to, end) : Math.max(to, start);
    buttonRefs.current[target]?.focus();
  };

  // Every day gets an equal-width cell, so node centres sit at the middle of
  // each cell: the track runs from the first centre to the last, and the fill
  // from the start's centre to the end's.
  const cell = 100 / count;
  const isFiltered = range !== null;
  const startDay = timelineDays[start];
  const endDay = timelineDays[end];

  return (
    <div className="flex items-center gap-6 bg-white px-3 py-5 sm:px-6 md:px-10 md:py-8">
      {/* Hidden on phones, where the horizontal room matters more */}
      <MapLegend className="hidden shrink-0 sm:flex" />

      <div className="scrollbar-hide min-w-0 flex-1 overflow-x-auto">
        <div ref={rowRef} className="relative mx-auto flex w-full min-w-max max-w-[1290px]">
          {/* Track — vertically centred on the 42px node row */}
          <div
            aria-hidden
            className="absolute top-[14.5px] h-[13px] rounded-[10px] bg-forum-medium-gray"
            style={{ left: `${cell / 2}%`, right: `${cell / 2}%` }}
          />
          {end > start && (
            <div
              aria-hidden
              className="absolute top-[14.5px] h-[13px] rounded-[10px] bg-forum-turquoise transition-[left,width] duration-150 ease-out"
              style={{ left: `${(start + 0.5) * cell}%`, width: `${(end - start) * cell}%` }}
            />
          )}

          {timelineDays.map((day, i) => {
            const events = eventCountByDate.get(day.dateStr) ?? 0;
            const inRange = i >= start && i <= end;
            const handle = handleOf(i);
            const isLarge = day.isToday || day.isWeekStart;
            const name = day.isToday ? "Today" : day.dayName;

            return (
              <button
                key={day.dateStr}
                ref={(el) => {
                  buttonRefs.current[i] = el;
                }}
                type="button"
                aria-pressed={inRange}
                aria-label={`${name} ${day.mmdd}, ${events} ${events === 1 ? "event" : "events"}${
                  handle
                    ? `. ${handle === "start" ? "Start" : "End"} of range; use arrow keys to move`
                    : ""
                }`}
                onClick={() => onClick(i)}
                onPointerDown={(e) => onPointerDown(e, i)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={cn(
                  "group flex min-w-16 flex-1 select-none flex-col items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean",
                  // Ends are draggable; stop touch-drags from scrolling the row.
                  handle && "cursor-grab touch-none active:cursor-grabbing",
                )}
              >
                {/* Node */}
                <span className="relative flex h-[42px] items-center justify-center">
                  <span
                    className={cn(
                      "rounded-full bg-white transition-all",
                      isLarge ? "size-[42px] border-[7px]" : "size-[27px] border-[5px]",
                      inRange
                        ? "border-forum-turquoise"
                        : "border-forum-medium-gray group-hover:border-forum-turquoise/60",
                      // The draggable ends are filled so they read as handles.
                      handle && isFiltered && "bg-forum-turquoise shadow-md",
                    )}
                  />
                </span>

                {/* Labels */}
                <span className="mt-2 font-dm-sans text-[14px] font-bold uppercase leading-tight text-forum-dark-gray">
                  {name}
                </span>
                <span className="font-dm-sans text-[14px] font-bold leading-tight text-forum-cerulean">
                  {day.mmdd}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-1 flex h-5 items-center justify-center">
          {/* Announces the current range to screen readers as it changes. */}
          <output aria-live="polite" className="sr-only">
            {isFiltered && startDay && endDay
              ? `Showing events from ${startDay.dayName} ${startDay.mmdd} to ${endDay.dayName} ${endDay.mmdd}`
              : "Showing events on all dates"}
          </output>
          {isFiltered && (
            <button
              type="button"
              onClick={() => onRangeChange(null)}
              className="rounded font-dm-sans text-[12px] font-medium text-forum-cerulean hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean"
            >
              Show all dates
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
