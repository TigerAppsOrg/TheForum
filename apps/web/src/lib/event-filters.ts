import { addDaysToDateKey, toZonedDateKey } from "~/lib/date-format";

/**
 * Event filters shared by the Map and Explore: the date range plus the
 * Friends Going / Happening Now toggles. They live in a session cookie (see
 * `EventFiltersProvider`), so they survive navigating and reloading, reset when
 * the browser closes, and are cleared at login and logout.
 *
 * Plain module — used by server components (to read the cookie) and the client.
 */

/** Days the date filter can cover: today plus two weeks. The Map's timeline shows exactly these. */
export const FILTER_WINDOW_DAYS = 15;

export const EVENT_FILTERS_COOKIE = "forum-event-filters";

/** An inclusive range of Princeton calendar dates, as "YYYY-MM-DD" keys. */
export interface DateRange {
  start: string;
  end: string;
}

export type ActivityFilterKey = "friends" | "now";

export interface SharedEventFilters {
  /** `null` means every date in the window. */
  range: DateRange | null;
  friendsGoing: boolean;
  happeningNow: boolean;
}

export const NO_EVENT_FILTERS: SharedEventFilters = {
  range: null,
  friendsGoing: false,
  happeningNow: false,
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: unknown): value is string {
  return typeof value === "string" && DATE_KEY.test(value);
}

/** First and last Princeton dates the filter can select. */
export function filterWindow(now = new Date()): { first: string; last: string } {
  const first = toZonedDateKey(now);
  return { first, last: addDaysToDateKey(first, FILTER_WINDOW_DAYS - 1) };
}

/**
 * Fit a range to the current window: a start that has passed (a tab left open
 * overnight) moves up to today, an end past the window is cut to it. A range
 * that no longer overlaps — or that covers the whole window — means "all dates".
 */
export function clampRange(range: DateRange | null, now = new Date()): DateRange | null {
  if (!range) return null;
  const { first, last } = filterWindow(now);
  const start = range.start < first ? first : range.start;
  const end = range.end > last ? last : range.end;
  if (start > end) return null;
  if (start === first && end === last) return null;
  return { start, end };
}

export function hasActiveEventFilters(filters: SharedEventFilters): boolean {
  return filters.range !== null || filters.friendsGoing || filters.happeningNow;
}

/** The shared filters as `getFeedEvents` parameters (Explore). */
export function sharedFeedParams(filters: SharedEventFilters): {
  from?: string;
  to?: string;
  friendsGoing?: boolean;
  happeningNow?: boolean;
} {
  return {
    from: filters.range?.start,
    to: filters.range?.end,
    friendsGoing: filters.friendsGoing || undefined,
    happeningNow: filters.happeningNow || undefined,
  };
}

/** Cookie value → filters. Anything malformed falls back to no filters. */
export function parseEventFilters(raw: string | undefined, now = new Date()): SharedEventFilters {
  if (!raw) return NO_EVENT_FILTERS;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(raw));
    if (typeof data !== "object" || data === null) return NO_EVENT_FILTERS;
    const { r, f, n } = data as { r?: unknown; f?: unknown; n?: unknown };
    const range =
      Array.isArray(r) && isDateKey(r[0]) && isDateKey(r[1]) ? { start: r[0], end: r[1] } : null;
    return { range: clampRange(range, now), friendsGoing: f === 1, happeningNow: n === 1 };
  } catch {
    return NO_EVENT_FILTERS;
  }
}

/** Filters → cookie value (compact JSON, URI-encoded). */
export function serializeEventFilters(filters: SharedEventFilters): string {
  return encodeURIComponent(
    JSON.stringify({
      r: filters.range ? [filters.range.start, filters.range.end] : null,
      f: filters.friendsGoing ? 1 : 0,
      n: filters.happeningNow ? 1 : 0,
    }),
  );
}
