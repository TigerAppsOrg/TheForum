import type { Metadata } from "next";
import { getFriends, getPendingRequests } from "~/actions/friends";
import { PageHeading, PageShell } from "~/components/layout/page-shell";
import { FriendsClient } from "./friends-client";

export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab = tab === "requests" ? "requests" : "friends";
  const [friends, pending] = await Promise.all([getFriends(), getPendingRequests()]);

  return (
    <PageShell>
      <PageHeading>Friends</PageHeading>
      {/* Keyed so a notification click while already here remounts with fresh data. */}
      <FriendsClient
        key={initialTab}
        initialFriends={friends}
        initialPending={pending}
        initialTab={initialTab}
      />
    </PageShell>
  );
}
