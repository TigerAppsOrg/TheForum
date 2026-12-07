import { SessionProvider } from "next-auth/react";
import { cookies } from "next/headers";
import { AppChrome } from "~/components/layout/app-chrome";
import { EventFiltersProvider } from "~/components/providers/event-filters-provider";
import { EVENT_FILTERS_COOKIE, parseEventFilters } from "~/lib/event-filters";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Seed the shared Map/Explore filters from their session cookie, so a reload
  // keeps them and the first server render already reflects them.
  const initialFilters = parseEventFilters((await cookies()).get(EVENT_FILTERS_COOKIE)?.value);

  return (
    <SessionProvider>
      <EventFiltersProvider initialFilters={initialFilters}>
        <AppChrome>{children}</AppChrome>
      </EventFiltersProvider>
    </SessionProvider>
  );
}
