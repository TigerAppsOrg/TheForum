"use client";

import { Users, Zap } from "lucide-react";
import { FilterChip } from "~/components/common/filter-chip";
import type { ActivityFilterKey, SharedEventFilters } from "~/lib/event-filters";

interface ActivityFilterPillsProps {
  filters: SharedEventFilters;
  onToggle: (key: ActivityFilterKey) => void;
}

/*
 * "Events You're Attending" was dropped: map events don't carry the viewer's
 * RSVP state, so the pill could never filter anything. Friends Going filters
 * on friends' RSVPs.
 */
const PILLS: { key: ActivityFilterKey; label: string; icon: typeof Users }[] = [
  { key: "friends", label: "Friends Going", icon: Users },
  { key: "now", label: "Happening Now", icon: Zap },
];

/**
 * Friends Going / Happening Now, shared by the Map and Explore. Their state is
 * the shared `EventFiltersProvider` state, so toggling one on either page
 * toggles it on both.
 */
export function ActivityFilterPills({ filters, onToggle }: ActivityFilterPillsProps) {
  // Scrolls sideways on phones rather than wrapping into stacked rows.
  return (
    <fieldset className="scrollbar-cerulean flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-start sm:overflow-visible sm:pb-0">
      <legend className="sr-only">Filter by activity</legend>
      {PILLS.map(({ key, label, icon: Icon }) => (
        <FilterChip
          key={key}
          active={key === "friends" ? filters.friendsGoing : filters.happeningNow}
          onClick={() => onToggle(key)}
          // A backdrop of their own, so they read over the map as well as on Explore.
          className="shadow-sm aria-[pressed=false]:bg-white/95 aria-[pressed=false]:backdrop-blur-sm"
        >
          <Icon aria-hidden />
          {label}
        </FilterChip>
      ))}
    </fieldset>
  );
}

/** The filters with one activity toggle flipped. */
export function toggleActivityFilter(
  filters: SharedEventFilters,
  key: ActivityFilterKey,
): SharedEventFilters {
  return key === "friends"
    ? { ...filters, friendsGoing: !filters.friendsGoing }
    : { ...filters, happeningNow: !filters.happeningNow };
}
