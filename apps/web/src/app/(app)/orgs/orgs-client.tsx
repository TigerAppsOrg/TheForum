"use client";

import { Check, Eye, EyeOff, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type HiddenOrg,
  type OrgCursor,
  type OrgListItem,
  type OrgPage,
  setOrgFollow,
  toggleFollowOrg,
  unblockOrg,
} from "~/actions/orgs";
import { FilterChip, FilterChipGroup } from "~/components/common/filter-chip";
import { OrgAvatar } from "~/components/common/org-avatar";
import { SearchInput } from "~/components/common/search-input";
import { EmptyState } from "~/components/common/states";
import { Button } from "~/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { formatTimeAgo } from "~/lib/date-format";
import { cn } from "~/lib/utils";

const ORG_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "career", label: "Career" },
  { id: "affinity", label: "Affinity" },
  { id: "performing arts", label: "Performing Arts" },
  { id: "academics", label: "Academics" },
  { id: "athletics", label: "Athletics" },
  { id: "social event", label: "Social" },
  { id: "culture", label: "Culture" },
  { id: "religion", label: "Religion" },
  { id: "politics", label: "Politics" },
  { id: "community service", label: "Service" },
];

/** Pseudo-category: the orgs the viewer hid from their feed. */
const HIDDEN = "hidden";

/** "find": the searchable directory. "followed": every org the viewer follows. */
export type OrgsTab = "find" | "followed";

const byName = (a: OrgListItem, b: OrgListItem) => a.name.localeCompare(b.name);

const tabFromParam = (value: string | null): OrgsTab =>
  value === "followed" ? "followed" : "find";

interface OrgsClientProps {
  initialOrgs: OrgPage;
  initialSearch: string;
  initialCategory: string;
  initialSort: "name" | "members" | "newest";
  initialOrder: "asc" | "desc";
  recommendedOrgs: OrgListItem[];
  /** Orgs the viewer hid, most recent first. */
  initialHidden: HiddenOrg[];
  /** Open on the Hidden filter (`/orgs?view=hidden`). */
  showHidden?: boolean;
  /** Every org the viewer follows, by name. */
  initialFollowed: OrgListItem[];
}

export function OrgsClient({
  initialOrgs,
  initialSearch,
  initialCategory,
  initialSort,
  initialOrder,
  recommendedOrgs,
  initialHidden,
  showHidden = false,
  initialFollowed,
}: OrgsClientProps) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [orgs, setOrgs] = useState(initialOrgs.items);
  const [hidden, setHidden] = useState(initialHidden);
  const [followed, setFollowed] = useState(initialFollowed);
  /*
   * The tab lives only in the URL (`?tab=followed`), read from the live URL.
   * Coming Back from an org page can restore this page from the router cache
   * with props rendered before the tab was switched, but the URL is the one
   * `handleTabChange` wrote, so Back returns to the tab the org was opened from.
   */
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<OrgsTab>(() => tabFromParam(searchParams.get("tab")));
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [activeCategory, setActiveCategory] = useState(
    showHidden ? HIDDEN : initialCategory || "all",
  );
  const viewingHidden = activeCategory === HIDDEN;
  const hiddenChipRef = useRef<HTMLButtonElement>(null);

  /*
   * Arriving on /orgs?view=hidden: scroll the chip row (not the page — which
   * scrollIntoView would also move) to its end, where the Hidden chip sits.
   */
  useEffect(() => {
    const row = hiddenChipRef.current?.parentElement;
    if (showHidden && row) row.scrollLeft = row.scrollWidth;
  }, [showHidden]);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(null);
  const resultsRef = useRef<HTMLOutputElement>(null);
  const movingPage = useRef(false);

  useEffect(() => {
    setOrgs(initialOrgs.items);
    setHidden(initialHidden);
    setFollowed(initialFollowed);
    setActiveCategory(showHidden ? HIDDEN : initialCategory || "all");
    // Preserve newer typing while a debounced search is still waiting to submit.
    if (!searchTimeout.current) setSearchQuery(initialSearch);
    if (movingPage.current) {
      resultsRef.current?.focus({ preventScroll: true });
      resultsRef.current?.scrollIntoView({ block: "start" });
      movingPage.current = false;
    }
  }, [initialOrgs, initialHidden, initialFollowed, initialCategory, initialSearch, showHidden]);

  useEffect(
    () => () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    },
    [],
  );

  const navigate = (
    search: string,
    category: string,
    sort = initialSort,
    cursor?: OrgCursor,
    order = initialOrder,
  ) => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = null;
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (category === HIDDEN) params.set("view", HIDDEN);
    else if (category !== "all") params.set("category", category);
    if (sort !== "name") params.set("sort", sort);
    params.set("order", order);
    if (cursor) {
      params.set("direction", cursor.direction);
      params.set("after_id", cursor.id);
      const valueParam =
        sort === "name"
          ? "after_name"
          : sort === "members"
            ? "after_member_count"
            : "after_created_at";
      params.set(
        valueParam,
        sort === "newest" ? String(cursor.value).replace(" ", "T") : String(cursor.value),
      );
    }
    movingPage.current = Boolean(cursor);
    startTransition(() => {
      router.push(`/orgs${params.size ? `?${params}` : ""}`, { scroll: false });
    });
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    const category = viewingHidden ? "all" : activeCategory;
    if (viewingHidden) setActiveCategory("all");
    searchTimeout.current = setTimeout(() => navigate(query, category), 300);
  };

  const handleCategoryChange = (category: string) => {
    navigate(searchQuery, category);
  };
  const handleUnhide = (org: HiddenOrg) => {
    setHidden((prev) => prev.filter((o) => o.id !== org.id));
    setOrgs((prev) => prev.map((o) => (o.id === org.id ? { ...o, isHidden: false } : o)));
    startTransition(async () => {
      try {
        await unblockOrg(org.id);
        toast(`Events from ${org.name} will show in your feed again`);
      } catch {
        setHidden((prev) => [org, ...prev]);
        setOrgs((prev) => prev.map((o) => (o.id === org.id ? { ...o, isHidden: true } : o)));
        toast.error("Couldn't unhide that organization. Please try again.");
      }
    });
  };

  const handleToggleFollow = (orgId: string) => {
    const flip = (o: OrgListItem) =>
      o.id === orgId
        ? {
            ...o,
            isFollowing: !o.isFollowing,
            followerCount: o.isFollowing ? o.followerCount - 1 : o.followerCount + 1,
          }
        : o;
    const before = orgs.find((o) => o.id === orgId);
    const hiddenBefore = hidden;
    const followedBefore = followed;
    setOrgs((prev) => prev.map(flip));
    // Keep the Followed tab in step.
    if (before) {
      setFollowed((prev) =>
        before.isFollowing
          ? prev.filter((o) => o.id !== orgId)
          : [...prev, { ...flip(before), isHidden: false }].sort(byName),
      );
    }
    // Following unhides.
    if (before && !before.isFollowing && before.isHidden) {
      setOrgs((prev) => prev.map((o) => (o.id === orgId ? { ...o, isHidden: false } : o)));
      setHidden((prev) => prev.filter((o) => o.id !== orgId));
    }
    startTransition(async () => {
      try {
        await toggleFollowOrg(orgId);
      } catch {
        setOrgs((prev) => prev.map((o) => (o.id === orgId && before ? { ...before } : o)));
        setHidden(hiddenBefore);
        setFollowed(followedBefore);
        toast.error("Couldn't update that follow. Please try again.");
      }
    });
  };

  /** Mirror a follow change made on the Followed tab onto the directory rows. */
  const markFollowing = (orgId: string, following: boolean) =>
    setOrgs((prev) =>
      prev.map((o) =>
        o.id === orgId && o.isFollowing !== following
          ? {
              ...o,
              isFollowing: following,
              isHidden: following ? false : o.isHidden,
              followerCount: o.followerCount + (following ? 1 : -1),
            }
          : o,
      ),
    );

  /** Followed tab: the row leaves at once, with Undo in the toast. */
  const handleUnfollow = (org: OrgListItem) => {
    const restore = () => {
      setFollowed((prev) =>
        prev.some((o) => o.id === org.id) ? prev : [...prev, org].sort(byName),
      );
      markFollowing(org.id, true);
    };
    setFollowed((prev) => prev.filter((o) => o.id !== org.id));
    markFollowing(org.id, false);
    startTransition(async () => {
      try {
        await setOrgFollow(org.id, false);
      } catch {
        restore();
        toast.error(`Couldn't unfollow ${org.name}. Please try again.`);
        return;
      }
      toast(`Unfollowed ${org.name}`, {
        action: {
          label: "Undo",
          onClick: async () => {
            restore();
            try {
              await setOrgFollow(org.id, true);
            } catch {
              setFollowed((prev) => prev.filter((o) => o.id !== org.id));
              markFollowing(org.id, false);
              toast.error(`Couldn't follow ${org.name} again. Please try again.`);
            }
          },
        },
      });
    });
  };

  /** Switch tabs in place, keeping the choice in the URL (`?tab=followed`). */
  const handleTabChange = (next: OrgsTab) => {
    setActiveTab(next);
    const url = new URL(window.location.href);
    if (next === "followed") url.searchParams.set("tab", "followed");
    else url.searchParams.delete("tab");
    window.history.replaceState(window.history.state, "", url);
  };

  const tabs = [
    { id: "find" as const, label: "Find Organizations" },
    { id: "followed" as const, label: "Followed Organizations", count: followed.length },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Tabs value={activeTab} onValueChange={(value) => handleTabChange(value as OrgsTab)}>
        <TabsList
          variant="line"
          className="h-auto w-full justify-start gap-4 border-b border-forum-border"
        >
          {tabs.map(({ id, label, count }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="flex-none px-0.5 py-2 font-dm-sans text-[13px] font-semibold text-forum-light-gray after:bottom-[-1px] after:h-0.5 after:bg-forum-cerulean data-[state=active]:text-black"
            >
              {label}
              {count !== undefined && (
                <span className="ml-1 font-normal text-forum-light-gray">{count}</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {activeTab === "followed" ? (
        <FollowedOrgList
          orgs={followed}
          onUnfollow={handleUnfollow}
          onFind={() => handleTabChange("find")}
        />
      ) : (
        <>
          <div className="flex items-center gap-2">
            <SearchInput
              label="Search organizations"
              placeholder="Search organizations…"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="flex-1"
              maxLength={100}
            />
          </div>

          <FilterChipGroup label="Filter organizations by category" className="gap-1.5">
            {ORG_CATEGORIES.map(({ id, label }) => (
              <FilterChip
                key={id}
                active={activeCategory === id}
                onClick={() => handleCategoryChange(id)}
              >
                {label}
              </FilterChip>
            ))}
            {/* Only once something is hidden — or while viewing the list, so unhiding the last one doesn't yank it away. */}
            {(hidden.length > 0 || viewingHidden) && (
              <FilterChip
                ref={hiddenChipRef}
                active={viewingHidden}
                onClick={() => handleCategoryChange(HIDDEN)}
              >
                <EyeOff aria-hidden />
                Hidden
                <span className="text-forum-light-gray">{hidden.length}</span>
              </FilterChip>
            )}
          </FilterChipGroup>

          {viewingHidden ? (
            <HiddenOrgList orgs={hidden} onUnhide={handleUnhide} />
          ) : (
            <>
              {!initialOrgs.previousCursor &&
                orgs.length > 0 &&
                !initialSearch &&
                !initialCategory &&
                recommendedOrgs.length > 0 && (
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-dm-sans text-[12px] text-forum-light-gray">
                    <span className="font-semibold uppercase tracking-[0.08em] text-[11px]">
                      Suggested
                    </span>
                    {recommendedOrgs.map((org, i) => (
                      <span key={org.id}>
                        <Link
                          href={`/orgs/${org.id}`}
                          className="font-medium text-forum-cerulean hover:underline"
                        >
                          {org.name}
                        </Link>
                        {i < recommendedOrgs.length - 1 && <span aria-hidden> · </span>}
                      </span>
                    ))}
                  </p>
                )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <output
                  ref={resultsRef}
                  tabIndex={-1}
                  className="order-last ml-auto text-right text-sm text-forum-light-gray scroll-mt-4"
                  aria-live="polite"
                >
                  {isPending
                    ? "Loading organizations…"
                    : `${initialOrgs.rangeStart}–${initialOrgs.rangeEnd} of ${initialOrgs.total} organizations`}
                </output>
                <Select
                  value={initialSort}
                  onValueChange={(value) =>
                    navigate(
                      searchQuery,
                      activeCategory,
                      value as typeof initialSort,
                      undefined,
                      value === "name" ? "asc" : "desc",
                    )
                  }
                  disabled={isPending}
                >
                  <SelectTrigger aria-label="Sort organizations">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="members">Member count</SelectItem>
                    <SelectItem value="newest">Date created</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={initialOrder}
                  disabled={isPending}
                  onValueChange={(value) =>
                    navigate(
                      searchQuery,
                      activeCategory,
                      initialSort,
                      undefined,
                      value as typeof initialOrder,
                    )
                  }
                >
                  <SelectTrigger aria-label="Sort direction">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc">Ascending</SelectItem>
                    <SelectItem value="desc">Descending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {orgs.length > 0 ? (
                <ul
                  aria-busy={isPending}
                  className={cn(
                    "divide-y divide-forum-border overflow-hidden rounded-[20px] border border-forum-border bg-white",
                    isPending && "opacity-70 transition-opacity",
                  )}
                >
                  {orgs.map((org) => (
                    <OrgRow
                      key={org.id}
                      org={org}
                      showMembers={initialSort === "members"}
                      action={
                        <Button
                          variant={org.isFollowing ? "soft" : "outline"}
                          size="xs"
                          aria-pressed={org.isFollowing}
                          aria-label={`${org.isFollowing ? "Unfollow" : "Follow"} ${org.name}`}
                          onClick={() => handleToggleFollow(org.id)}
                          className={cn(ORG_ROW_BUTTON, org.isFollowing && "text-forum-cerulean")}
                        >
                          {org.isFollowing && <Check />}
                          {org.isFollowing ? "Following" : "Follow"}
                        </Button>
                      }
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={Users}
                  action={
                    initialOrgs.hasCursor && initialOrgs.total > 0 ? (
                      <Button
                        variant="outline"
                        disabled={isPending || searchQuery.trim() !== initialSearch}
                        onClick={() => navigate(initialSearch, activeCategory)}
                      >
                        Back to first page
                      </Button>
                    ) : undefined
                  }
                  title={
                    initialOrgs.hasCursor && initialOrgs.total > 0
                      ? "This page is no longer available"
                      : "No organizations found"
                  }
                  description={
                    initialOrgs.hasCursor && initialOrgs.total > 0
                      ? "This page is no longer available. Return to the first page to browse organizations."
                      : searchQuery || activeCategory !== "all"
                        ? "Try adjusting your search or filters."
                        : "Campus organizations will appear here as they are synced."
                  }
                />
              )}
              <nav aria-label="Organization pages" className="flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={
                    isPending || searchQuery.trim() !== initialSearch || !initialOrgs.hasCursor
                  }
                  onClick={() => navigate(initialSearch, activeCategory)}
                >
                  First
                </Button>
                <Button
                  variant="outline"
                  disabled={
                    isPending || searchQuery.trim() !== initialSearch || !initialOrgs.previousCursor
                  }
                  onClick={() =>
                    navigate(
                      initialSearch,
                      activeCategory,
                      initialSort,
                      initialOrgs.previousCursor ?? undefined,
                    )
                  }
                >
                  Previous
                </Button>

                <Button
                  variant="outline"
                  disabled={
                    isPending || searchQuery.trim() !== initialSearch || !initialOrgs.nextCursor
                  }
                  onClick={() =>
                    navigate(
                      initialSearch,
                      activeCategory,
                      initialSort,
                      initialOrgs.nextCursor ?? undefined,
                    )
                  }
                >
                  Next
                </Button>
              </nav>
              {(initialSearch || initialCategory) && (
                <Button variant="ghost" onClick={() => navigate("", "all")} disabled={isPending}>
                  Clear search and filters
                </Button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

const ORG_ROW =
  "relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-forum-turquoise/10 sm:px-5";
const ORG_ROW_BUTTON = "relative z-10 h-7 shrink-0 rounded-full px-3 text-[12px]";
const ORG_LIST =
  "divide-y divide-forum-border overflow-hidden rounded-[20px] border border-forum-border bg-white";

/**
 * One organization in a list: logo, name (the whole row links to its page),
 * category · followers (or members) · description, and an action button.
 */
function OrgRow({
  org,
  action,
  showMembers = false,
}: {
  org: OrgListItem;
  action: React.ReactNode;
  /** Show the imported member count instead of Forum followers (the Members sort). */
  showMembers?: boolean;
}) {
  return (
    <li className={ORG_ROW}>
      <OrgAvatar name={org.name} logoUrl={org.logoUrl} size={36} />
      <div className="min-w-0 flex-1 font-dm-sans">
        <Link
          href={`/orgs/${org.id}`}
          className="block truncate text-[14px] font-semibold text-black after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean"
        >
          {org.name}
        </Link>
        <p className="truncate text-[12px] text-forum-light-gray">
          {org.isHidden && <span className="font-medium text-forum-dark-gray">Hidden · </span>}
          <span className="capitalize">{org.category}</span> ·{" "}
          {showMembers
            ? org.memberCount == null
              ? "Members unknown"
              : `${org.memberCount} ${org.memberCount === 1 ? "member" : "members"}`
            : `${org.followerCount} ${org.followerCount === 1 ? "follower" : "followers"}`}
          {org.description && <span className="hidden sm:inline"> · {org.description}</span>}
        </p>
      </div>
      {action}
    </li>
  );
}

/** The Followed Organizations tab: every org the viewer follows, with Unfollow. */
function FollowedOrgList({
  orgs,
  onUnfollow,
  onFind,
}: {
  orgs: OrgListItem[];
  onUnfollow: (org: OrgListItem) => void;
  onFind: () => void;
}) {
  if (orgs.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="You're not following any organizations"
        description="Follow organizations to see them here and their events on Explore."
        action={
          <Button variant="outline" onClick={onFind}>
            Find organizations
          </Button>
        }
      />
    );
  }
  return (
    <>
      <p className="text-right text-sm text-forum-light-gray">
        {orgs.length} {orgs.length === 1 ? "organization" : "organizations"}
      </p>
      <ul className={ORG_LIST}>
        {orgs.map((org) => (
          <OrgRow
            key={org.id}
            org={org}
            action={
              <Button
                variant="outline"
                size="xs"
                aria-label={`Unfollow ${org.name}`}
                onClick={() => onUnfollow(org)}
                className={ORG_ROW_BUTTON}
              >
                Unfollow
              </Button>
            }
          />
        ))}
      </ul>
    </>
  );
}

/** The Hidden filter: orgs whose events you removed from your feed, with Unhide. */
function HiddenOrgList({
  orgs,
  onUnhide,
}: {
  orgs: HiddenOrg[];
  onUnhide: (org: HiddenOrg) => void;
}) {
  if (orgs.length === 0) {
    return (
      <EmptyState
        icon={EyeOff}
        title="No hidden organizations"
        description="Hide an organization from an event's ⋯ menu or its page, and it shows up here."
      />
    );
  }
  return (
    <>
      <p className="font-dm-sans text-[12px] text-forum-light-gray">
        Their events are left out of Home, the map and suggestions. Their pages and event links
        still work.
      </p>
      <ul className="divide-y divide-forum-border overflow-hidden rounded-[20px] border border-forum-border bg-white">
        {orgs.map((org) => (
          <li
            key={org.id}
            className="relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-forum-turquoise/10 sm:px-5"
          >
            <OrgAvatar name={org.name} logoUrl={org.logoUrl} size={36} />
            <div className="min-w-0 flex-1 font-dm-sans">
              <Link
                href={`/orgs/${org.id}`}
                className="block truncate text-[14px] font-semibold text-black after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean"
              >
                {org.name}
              </Link>
              <p className="truncate text-[12px] text-forum-light-gray">
                <span className="capitalize">{org.category}</span> · hidden{" "}
                {formatTimeAgo(new Date(org.hiddenAt))}
              </p>
            </div>
            <Button
              variant="outline"
              size="xs"
              aria-label={`Unhide ${org.name}`}
              onClick={() => onUnhide(org)}
              className="relative z-10 h-7 shrink-0 rounded-full px-3 text-[12px]"
            >
              <Eye />
              Unhide
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
