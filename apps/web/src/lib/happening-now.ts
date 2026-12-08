/**
 * "Happening Now": the event has started and hasn't ended yet.
 *
 * Compares absolute instants (event times are stored in UTC), so it's correct
 * whatever time zone the server or the viewer's browser is in. Events without
 * an end time count as running for HAPPENING_NOW_FALLBACK_MS after they start.
 *
 * The Explore feed applies the same rule in SQL — see `loadRankedFeed` in
 * ~/lib/feed. Keep the two in step.
 */

export const HAPPENING_NOW_FALLBACK_MS = 2 * 60 * 60 * 1000;

export function isHappeningNow(
  start: Date | string,
  end: Date | string | null | undefined,
  now: number = Date.now(),
): boolean {
  const startsAt = new Date(start).getTime();
  const endsAt = end ? new Date(end).getTime() : startsAt + HAPPENING_NOW_FALLBACK_MS;
  return startsAt <= now && now < endsAt;
}
