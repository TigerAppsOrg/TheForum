import {
  addDaysToDateKey,
  formatTime,
  formatWeekdayTime,
  toZonedDateKey,
  zonedDayDiff,
} from "~/lib/date-format";
import { isHappeningNow } from "~/lib/happening-now";
import type { RelativeLabel, TimeGroup } from "./map-types";

/* ═══ Tag colors ═══ */
export const TAG_COLORS: Record<string, { dot: string; bg: string; text: string }> = {
  "free food": { dot: "#ea580c", bg: "#fff7ed", text: "#c2410c" },
  "performing arts": { dot: "#db2777", bg: "#fdf2f8", text: "#be185d" },
  "speaker event": { dot: "#0891b2", bg: "#ecfeff", text: "#0e7490" },
  "social event": { dot: "#e11d48", bg: "#fff1f2", text: "#be123c" },
  career: { dot: "#059669", bg: "#ecfdf5", text: "#047857" },
  athletics: { dot: "#16a34a", bg: "#f0fdf4", text: "#15803d" },
  music: { dot: "#9333ea", bg: "#faf5ff", text: "#7e22ce" },
  "visual arts": { dot: "#ec4899", bg: "#fdf2f8", text: "#db2777" },
  academics: { dot: "#2563eb", bg: "#eff6ff", text: "#1d4ed8" },
  culture: { dot: "#ca8a04", bg: "#fefce8", text: "#a16207" },
  "community service": { dot: "#0d9488", bg: "#f0fdfa", text: "#0f766e" },
  religion: { dot: "#7c3aed", bg: "#f5f3ff", text: "#6d28d9" },
  politics: { dot: "#dc2626", bg: "#fef2f2", text: "#b91c1c" },
  tech: { dot: "#4f46e5", bg: "#eef2ff", text: "#4338ca" },
  gaming: { dot: "#65a30d", bg: "#f7fee7", text: "#4d7c0f" },
  outdoors: { dot: "#059669", bg: "#ecfdf5", text: "#047857" },
  wellness: { dot: "#d97706", bg: "#fffbeb", text: "#b45309" },
  research: { dot: "#0369a1", bg: "#f0f9ff", text: "#075985" },
  entrepreneurship: { dot: "#c026d3", bg: "#fdf4ff", text: "#a21caf" },
  literature: { dot: "#92400e", bg: "#fffbeb", text: "#78350f" },
  sustainability: { dot: "#15803d", bg: "#f0fdf4", text: "#166534" },
  stem: { dot: "#155e75", bg: "#ecfeff", text: "#164e63" },
};
const DEFAULT_TAG = { dot: "#64748b", bg: "#f8fafc", text: "#475569" };

export function getEventColor(tags: string[]) {
  for (const tag of tags) {
    const c = TAG_COLORS[tag];
    if (c) return c;
  }
  return DEFAULT_TAG;
}

/* ═══ Time helpers ═══ */
/*
 * Day comparisons use Princeton calendar days (America/New_York). The old
 * `setHours(0, 0, 0, 0)` bucketing used the viewer's local zone, so the same
 * event could read "Tomorrow" on one laptop and "Later Today" on another.
 */
export function getTimeGroup(rawDatetime: string, rawEndDatetime?: string | null): TimeGroup {
  const eventDate = new Date(rawDatetime);
  const diffMs = eventDate.getTime() - Date.now();
  const diffH = diffMs / (1000 * 60 * 60);

  // Started and not yet ended — the same rule Explore's "Happening Now" uses.
  if (isHappeningNow(rawDatetime, rawEndDatetime)) return "now";
  if (diffH <= 0) return "later-today";
  if (diffH <= 3) return "soon";

  const dayDiff = zonedDayDiff(eventDate);
  if (dayDiff === 0) return "later-today";
  if (dayDiff === 1) return "tomorrow";
  return "this-week";
}

export function getRelativeLabel(rawDatetime: string): RelativeLabel {
  const eventTime = new Date(rawDatetime);
  const diffMs = eventTime.getTime() - Date.now();
  const diffMin = Math.round(diffMs / (1000 * 60));
  const diffH = Math.round(diffMs / (1000 * 60 * 60));
  const group = getTimeGroup(rawDatetime);

  if (group === "now") return { label: "NOW", urgency: "now" };
  if (diffMin > 0 && diffMin < 60) return { label: `${diffMin}m`, urgency: "soon" };
  if (diffH > 0 && diffH <= 3) return { label: `${diffH}h`, urgency: "soon" };

  const dayDiff = zonedDayDiff(eventTime);
  if (dayDiff === 0) return { label: formatTime(eventTime), urgency: "later-today" };
  if (dayDiff === 1) return { label: `Tmrw ${formatTime(eventTime)}`, urgency: "tomorrow" };
  return { label: formatWeekdayTime(eventTime), urgency: "this-week" };
}

export const GROUP_LABELS: Record<TimeGroup, string> = {
  now: "Happening Now",
  soon: "Starting Soon",
  "later-today": "Later Today",
  tomorrow: "Tomorrow",
  "this-week": "This Week",
};

export const GROUP_ORDER: TimeGroup[] = ["now", "soon", "later-today", "tomorrow", "this-week"];

export const URGENCY_STYLES: Record<TimeGroup, { badge: string; text: string }> = {
  now: { badge: "bg-[rgba(255,156,133,0.25)] text-[#FF7151]", text: "text-[#FF7151]" },
  soon: { badge: "bg-[rgba(254,232,130,0.5)] text-[#854d0e]", text: "text-[#854d0e]" },
  "later-today": { badge: "bg-[rgba(162,239,240,0.2)] text-[#0A9CD5]", text: "text-[#0A9CD5]" },
  tomorrow: { badge: "bg-forum-medium-gray text-forum-dark-gray", text: "text-[#585858]" },
  "this-week": { badge: "bg-forum-medium-gray text-forum-light-gray", text: "text-[#767676]" },
};

/* ═══ Date helpers ═══ */
/**
 * Princeton calendar day ("YYYY-MM-DD") an event's ISO timestamp falls on.
 * Slicing the ISO string gave the UTC date, which moved every event after
 * 8pm Eastern onto the next day of the timeline.
 */
export function eventDateKey(rawDatetime: string): string {
  return toZonedDateKey(new Date(rawDatetime));
}

/**
 * The timeline day an event counts toward: its Princeton start date, or today
 * for one that began earlier and is still on the map (a multi-day event in
 * progress). Matches how Explore's date filter treats in-progress events.
 */
export function effectiveDateKey(rawDatetime: string, todayKey: string): string {
  const key = eventDateKey(rawDatetime);
  return key < todayKey ? todayKey : key;
}

export function getTimelineDays(days: number): {
  dateStr: string;
  dayName: string;
  /** "03/24" — the timeline's date label. */
  mmdd: string;
  isToday: boolean;
  /** Mondays get a larger node, marking each week on the timeline. */
  isWeekStart: boolean;
}[] {
  const todayKey = toZonedDateKey(new Date());
  return Array.from({ length: days }, (_, i) => {
    const dateStr = addDaysToDateKey(todayKey, i);
    // Noon UTC on a date is that same calendar date — a safe anchor for labels.
    const anchor = new Date(`${dateStr}T12:00:00Z`);
    const [, month, day] = dateStr.split("-");
    return {
      dateStr,
      dayName: anchor.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" }),
      mmdd: `${month}/${day}`,
      isToday: i === 0,
      isWeekStart: anchor.getUTCDay() === 1,
    };
  });
}
