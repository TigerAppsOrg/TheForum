export type TimeGroup = "now" | "soon" | "later-today" | "tomorrow" | "this-week";

export interface RelativeLabel {
  label: string;
  urgency: TimeGroup;
}

/** An inclusive range of Princeton calendar dates, as "YYYY-MM-DD" keys. */
export interface DateRange {
  start: string;
  end: string;
}
