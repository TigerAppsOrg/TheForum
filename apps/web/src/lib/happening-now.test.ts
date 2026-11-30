import { describe, expect, test } from "bun:test";
import { isHappeningNow } from "./happening-now";

const at = (iso: string) => new Date(iso).getTime();

describe("isHappeningNow", () => {
  // 4:30–6:00 PM Eastern on 2 Dec 2026, stored in UTC.
  const start = "2026-12-02T21:30:00.000Z";
  const end = "2026-12-02T23:00:00.000Z";

  test("true between start and end", () => {
    expect(isHappeningNow(start, end, at("2026-12-02T21:30:00Z"))).toBe(true);
    expect(isHappeningNow(start, end, at("2026-12-02T22:59:59Z"))).toBe(true);
  });

  test("false before it starts and once it has ended", () => {
    expect(isHappeningNow(start, end, at("2026-12-02T21:29:59Z"))).toBe(false);
    expect(isHappeningNow(start, end, at("2026-12-02T23:00:00Z"))).toBe(false);
  });

  test("uses the real end time, not a fixed 2 hours", () => {
    const allDayEnd = "2026-12-03T03:00:00.000Z"; // 10 PM Eastern
    expect(isHappeningNow(start, allDayEnd, at("2026-12-03T01:00:00Z"))).toBe(true);
  });

  test("with no end time, counts as running for 2 hours", () => {
    expect(isHappeningNow(start, null, at("2026-12-02T23:29:00Z"))).toBe(true);
    expect(isHappeningNow(start, null, at("2026-12-02T23:31:00Z"))).toBe(false);
  });
});
