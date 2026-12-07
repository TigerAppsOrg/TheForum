import { describe, expect, test } from "bun:test";
import {
  NO_EVENT_FILTERS,
  clampRange,
  filterWindow,
  parseEventFilters,
  serializeEventFilters,
  sharedFeedParams,
} from "./event-filters";

// 1 Dec 2026, 3 AM UTC = 30 Nov, 10 PM in Princeton (EST, UTC−5).
const LATE_EVENING_EST = new Date("2026-12-01T03:00:00Z");
// 30 Nov 2026, noon in Princeton.
const NOON_EST = new Date("2026-11-30T17:00:00Z");

describe("filterWindow", () => {
  test("is 15 Princeton days starting today, not UTC's today", () => {
    expect(filterWindow(LATE_EVENING_EST)).toEqual({ first: "2026-11-30", last: "2026-12-14" });
  });
});

describe("clampRange", () => {
  test("keeps a range inside the window", () => {
    const range = { start: "2026-12-01", end: "2026-12-03" };
    expect(clampRange(range, NOON_EST)).toEqual(range);
  });

  test("moves a start that has passed up to today", () => {
    expect(clampRange({ start: "2026-11-28", end: "2026-12-03" }, NOON_EST)).toEqual({
      start: "2026-11-30",
      end: "2026-12-03",
    });
  });

  test("cuts an end past the window", () => {
    expect(clampRange({ start: "2026-12-10", end: "2026-12-31" }, NOON_EST)).toEqual({
      start: "2026-12-10",
      end: "2026-12-14",
    });
  });

  test("a range wholly in the past, or the whole window, means all dates", () => {
    expect(clampRange({ start: "2026-11-01", end: "2026-11-05" }, NOON_EST)).toBeNull();
    expect(clampRange({ start: "2026-11-30", end: "2026-12-14" }, NOON_EST)).toBeNull();
  });
});

describe("cookie round trip", () => {
  test("serialize → parse returns the same filters", () => {
    const filters = {
      range: { start: "2026-12-01", end: "2026-12-04" },
      friendsGoing: true,
      happeningNow: false,
    };
    expect(parseEventFilters(serializeEventFilters(filters), NOON_EST)).toEqual(filters);
  });

  test("missing or malformed cookies fall back to no filters", () => {
    expect(parseEventFilters(undefined)).toEqual(NO_EVENT_FILTERS);
    expect(parseEventFilters("not json")).toEqual(NO_EVENT_FILTERS);
    expect(parseEventFilters(encodeURIComponent('{"r":["12/1","x"],"f":"yes"}'))).toEqual(
      NO_EVENT_FILTERS,
    );
  });
});

describe("sharedFeedParams", () => {
  test("only sends what's set", () => {
    expect(sharedFeedParams(NO_EVENT_FILTERS)).toEqual({
      from: undefined,
      to: undefined,
      friendsGoing: undefined,
      happeningNow: undefined,
    });
    expect(
      sharedFeedParams({
        range: { start: "2026-12-01", end: "2026-12-02" },
        friendsGoing: false,
        happeningNow: true,
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-02",
      friendsGoing: undefined,
      happeningNow: true,
    });
  });
});
