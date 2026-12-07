import { FILTER_WINDOW_DAYS } from "~/lib/event-filters";

/** MapBox uses [longitude, latitude] — the opposite of Leaflet's [lat, lng]. */
export const PRINCETON_CENTER = { lng: -74.6554, lat: 40.3473 } as const;

/** Southwest / Northeast corners in [lng, lat] for MapBox maxBounds — tighter campus area. */
export const CAMPUS_BOUNDS: [[number, number], [number, number]] = [
  [-74.669, 40.338],
  [-74.645, 40.356],
];

export const DEFAULT_ZOOM = 16;
export const MIN_ZOOM = 15;
export const MAX_ZOOM = 18;

/**
 * Princeton campus map style from campusmap.princeton.edu.
 * Uses the applied-information-group account's public token + custom tilesets.
 * Token and style are loaded from env vars (NEXT_PUBLIC_CAMPUS_MAP_TOKEN,
 * NEXT_PUBLIC_CAMPUS_MAP_STYLE) to avoid GitHub push protection flags.
 */

/** Pin colors matching Figma design */
export const NOW_COLOR = "#FF7151";
export const FUTURE_COLOR = "#0A9CD5";

/**
 * Days on the map timeline: today plus two weeks, ending on the same weekday.
 * The page fetches this window; it's the shared date filter's window, so the
 * timeline and Explore's date picker always agree.
 */
export const TIMELINE_DAYS = FILTER_WINDOW_DAYS;
