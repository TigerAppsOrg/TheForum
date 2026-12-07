import { describe, expect, test } from "bun:test";

import {
  type MappableEngineEvent,
  engineEventDescription,
  legacyEngineEventDescription,
  locationChanged,
  mapEngineEvent,
} from "./map-engine-event";

const event = (location: MappableEngineEvent["location"]): MappableEngineEvent => ({
  title: "Office hours",
  summary: null,
  startsAt: "2026-11-02T15:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  location,
  source: { kind: "listserv", url: "https://example.com/event" },
  announcements: { emails: 1 },
});

const context = {
  botId: "bot-id",
  orgByExternal: new Map(),
  locationContext: {
    campusLocations: [{ id: "mccosh", name: "McCosh Hall" }],
    locationAliases: [],
    gazetteer: [],
  },
};

describe("mapEngineEvent", () => {
  test("writes source text, parsed room, and the resolver result", () => {
    expect(mapEngineEvent(event({ text: "McCosh Hall, Room 50" }), context)).toMatchObject({
      locationId: "mccosh",
      locationDetail: "Room 50",
      locationText: "McCosh Hall, Room 50",
      locationResolution: "fuzzy",
    });
  });

  test("keeps all location fields from a manual correction", () => {
    expect(
      mapEngineEvent(event({ text: "McCosh Hall, Room 50" }), {
        ...context,
        existingLocation: {
          locationId: "manual-location",
          locationDetail: "Atrium",
          locationText: "Hand-corrected location",
          locationResolution: "manual",
        },
      }),
    ).toMatchObject({
      locationId: "manual-location",
      locationDetail: "Atrium",
      locationText: "Hand-corrected location",
      locationResolution: "manual",
    });
  });

  test("identifies only meaningful location-result changes", () => {
    const existing = {
      locationId: "mccosh",
      locationDetail: "Room 50",
      locationText: "McCosh Hall, Room 50",
      locationResolution: "fuzzy" as const,
    };
    expect(locationChanged(existing, existing)).toBe(false);
    expect(locationChanged(existing, { ...existing, locationResolution: "alias" })).toBe(true);
  });

  test("uses the InboxEngine update timestamp", () => {
    expect(mapEngineEvent(event({ text: "McCosh Hall" }), context).updatedAt).toEqual(
      new Date("2026-11-01T12:00:00.000Z"),
    );
    expect(mapEngineEvent(event({ text: "McCosh Hall" }), context).sourceUpdatedAt).toEqual(
      new Date("2026-11-01T12:00:00.000Z"),
    );
  });

  test("backfills missing source text without changing a legacy manual venue", () => {
    expect(
      mapEngineEvent(event({ text: "McCosh Hall" }), {
        ...context,
        existingLocation: {
          locationId: "manual-location",
          locationDetail: null,
          locationText: null,
          locationResolution: "manual",
        },
      }),
    ).toMatchObject({
      locationId: "manual-location",
      locationText: "McCosh Hall",
      locationResolution: "manual",
    });
  });
});

describe("engineEventDescription", () => {
  const base = { title: "Dinner with Professor Link" };

  test("prefers the full description over the short summary", () => {
    const summary = "TLDR: Dinner with Professor Link @ the CJL.";
    const description = `${summary}\n\nCome chat about his work and learn a thing or two... or more!`;
    expect(engineEventDescription({ ...base, summary, description })).toBe(description);
    expect(
      mapEngineEvent({ ...event({ text: "McCosh Hall" }), summary, description }, context)
        .description,
    ).toBe(description);
  });

  test("falls back to the summary, then the title", () => {
    expect(engineEventDescription({ ...base, summary: "Short", description: "" })).toBe("Short");
    expect(engineEventDescription({ ...base, summary: null })).toBe(base.title);
  });

  test("keeps up to the Forum's 20,000-character limit", () => {
    const long = "x".repeat(25_000);
    expect(engineEventDescription({ ...base, description: long })).toHaveLength(20_000);
    expect(legacyEngineEventDescription({ ...base, summary: long })).toHaveLength(5000);
  });
});
