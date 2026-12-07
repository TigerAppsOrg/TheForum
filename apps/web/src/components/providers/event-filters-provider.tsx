"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  EVENT_FILTERS_COOKIE,
  NO_EVENT_FILTERS,
  type SharedEventFilters,
  hasActiveEventFilters,
  serializeEventFilters,
} from "~/lib/event-filters";

interface EventFiltersContextValue {
  filters: SharedEventFilters;
  setFilters: (next: SharedEventFilters) => void;
  resetFilters: () => void;
}

const EventFiltersContext = createContext<EventFiltersContextValue | null>(null);

function writeCookie(filters: SharedEventFilters) {
  // A session cookie (no Max-Age): it lasts until the browser closes, and the
  // CAS login/logout routes clear it, so every visit to the app starts unfiltered.
  document.cookie = hasActiveEventFilters(filters)
    ? `${EVENT_FILTERS_COOKIE}=${serializeEventFilters(filters)}; Path=/; SameSite=Lax`
    : `${EVENT_FILTERS_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`;
}

/**
 * Holds the filters the Map and Explore share (date range, Friends Going,
 * Happening Now). Mounted in the app layout, which stays put across client-side
 * navigation, and seeded from the cookie so a reload — or the server render of
 * Explore's first page — starts from the same filters.
 */
export function EventFiltersProvider({
  initialFilters,
  children,
}: {
  initialFilters: SharedEventFilters;
  children: React.ReactNode;
}) {
  const [filters, setFiltersState] = useState(initialFilters);

  // Mirror changes into the cookie; the initial value already came from it.
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    writeCookie(filters);
  }, [filters]);

  const setFilters = useCallback((next: SharedEventFilters) => setFiltersState(next), []);
  const resetFilters = useCallback(() => setFiltersState(NO_EVENT_FILTERS), []);

  const value = useMemo(
    () => ({ filters, setFilters, resetFilters }),
    [filters, setFilters, resetFilters],
  );
  return <EventFiltersContext.Provider value={value}>{children}</EventFiltersContext.Provider>;
}

export function useEventFilters(): EventFiltersContextValue {
  const ctx = useContext(EventFiltersContext);
  if (!ctx) throw new Error("useEventFilters must be used inside <EventFiltersProvider>");
  return ctx;
}
