"use server";

import {
  events,
  type OrganizationSort,
  and,
  campusLocations,
  db,
  desc,
  eq,
  eventTags,
  ilike,
  inArray,
  loadOrganizationPage,
  or,
  orgBlocks,
  orgFollowers,
  orgMembers,
  organizations,
  sql,
  userInterests,
  users,
} from "@the-forum/database";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "~/auth";
import { formatEventDateTime } from "~/lib/date-format";
import { formatEventLocation } from "~/lib/event-location";
import { eventVisibleTo } from "~/lib/event-visibility";
import { clearFollowing, clearHidden, setFollowing, setHidden } from "~/lib/org-preferences";
import { enforceRateLimit } from "~/lib/rate-limit";
import { loadFriendIds } from "~/lib/social-graph";
import { containsPattern } from "~/lib/sql-helpers";
import { idSchema, orgCategorySchema, parseInput } from "~/lib/validation";

export interface OrgListItem {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  category: string;
  followerCount: number;
  /** Imported membership count; independent of Forum followers. */
  memberCount?: number | null;
  isFollowing: boolean;
  /** The viewer hid this org's events from their feed. */
  isHidden: boolean;
}

export interface OrgPerson {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface OrgDetail {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  category: string;
  creatorId: string | null;
  /** 'myprincetonu' for official groups imported via InboxEngine, 'manual' for legacy Forum-created groups. */
  source: string;
  acronym: string | null;
  tagline: string | null;
  groupType: string | null;
  /** MyPrincetonU id ("mpu:70043") for imported groups — keys their emails in InboxEngine. */
  externalId: string | null;
  /** The group's MyPrincetonU page. */
  groupUrl: string | null;
  website: string | null;
  contactEmail: string | null;
  socials: Record<string, string>;
  /** Membership count reported by MyPrincetonU. */
  memberCount: number | null;
  followerCount: number;
  isFollowing: boolean;
  /** The viewer hid this org's events from their feed (its page still lists them). */
  isHidden: boolean;
  isOwner: boolean;
  /** The viewer's friends who follow this org (social proof; never the full follower list). */
  friendsFollowing: OrgPerson[];
  /** Forum officers, shown only for legacy Forum-created orgs (official rosters live on MyPrincetonU). */
  team: (OrgPerson & { role: string })[];
  upcomingEvents: {
    id: string;
    title: string;
    datetime: string;
    locationName: string;
    locationText: string | null;
    flyerUrl: string | null;
    tags: string[];
    /** Only owners/officers (and creators) ever receive drafts or private events here. */
    status: "draft" | "published";
    isPublic: boolean;
  }[];
}

const getOrgsSchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.union([orgCategorySchema, z.literal("")]).optional(),
  sort: z.enum(["name", "members", "newest"]).default("name"),
  order: z.enum(["asc", "desc"]).optional(),
  cursor: z
    .object({
      id: idSchema,
      direction: z.enum(["next", "previous"]),
      value: z.union([z.string().max(255), z.number().finite()]),
    })
    .optional(),
});

export interface OrgCursor {
  id: string;
  value: string | number;
  direction: "next" | "previous";
}

export interface OrgPage {
  items: OrgListItem[];
  total: number;
  rangeStart: number;
  rangeEnd: number;
  previousCursor: OrgCursor | null;
  nextCursor: OrgCursor | null;
  hasCursor: boolean;
}

export async function getOrgs(params?: {
  search?: string;
  category?: string;
  sort?: OrganizationSort;
  order?: "asc" | "desc";
  cursor?: OrgCursor;
}): Promise<OrgPage> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = session.user.id;
  const input = parseInput(getOrgsSchema, params ?? {});
  const page = await loadOrganizationPage({ ...input, category: input.category || undefined });
  if (page.items.length === 0) return { ...page, items: [] };

  // Enrich only the rows on this page, never the full directory.
  const orgIds = page.items.map((o) => o.id);
  const [countRows, myFollows, myHidden] = await Promise.all([
    db
      .select({ orgId: orgFollowers.orgId, count: sql<number>`count(*)::int` })
      .from(orgFollowers)
      .where(inArray(orgFollowers.orgId, orgIds))
      .groupBy(orgFollowers.orgId),
    db
      .select({ orgId: orgFollowers.orgId })
      .from(orgFollowers)
      .where(and(eq(orgFollowers.userId, userId), inArray(orgFollowers.orgId, orgIds))),
    db
      .select({ orgId: orgBlocks.orgId })
      .from(orgBlocks)
      .where(and(eq(orgBlocks.userId, userId), inArray(orgBlocks.orgId, orgIds))),
  ]);
  const countByOrg = new Map(countRows.map((r) => [r.orgId, r.count]));
  const followed = new Set(myFollows.map((r) => r.orgId));
  const hidden = new Set(myHidden.map((r) => r.orgId));
  return {
    ...page,
    items: page.items.map((org) => ({
      ...org,
      followerCount: countByOrg.get(org.id) ?? 0,
      isFollowing: followed.has(org.id),
      isHidden: hidden.has(org.id),
    })),
  };
}

/**
 * Every org the viewer follows, by name, in the same shape as the directory
 * rows — the Organizations page's "Followed Organizations" tab. Never hidden:
 * following an org unhides it.
 */
export async function getFollowedOrgs(): Promise<OrgListItem[]> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const rows = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      description: organizations.description,
      logoUrl: organizations.logoUrl,
      category: organizations.category,
      memberCount: organizations.memberCount,
    })
    .from(orgFollowers)
    .innerJoin(organizations, eq(orgFollowers.orgId, organizations.id))
    .where(eq(orgFollowers.userId, session.user.id))
    .orderBy(organizations.name);
  if (rows.length === 0) return [];

  const countRows = await db
    .select({ orgId: orgFollowers.orgId, count: sql<number>`count(*)::int` })
    .from(orgFollowers)
    .where(
      inArray(
        orgFollowers.orgId,
        rows.map((r) => r.id),
      ),
    )
    .groupBy(orgFollowers.orgId);
  const countByOrg = new Map(countRows.map((r) => [r.orgId, r.count]));

  return rows.map((org) => ({
    ...org,
    followerCount: countByOrg.get(org.id) ?? 0,
    isFollowing: true,
    isHidden: false,
  }));
}

export async function getOrg(orgId: string): Promise<OrgDetail | null> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;

  // Not a well-formed id → not found (rather than a Postgres cast error).
  if (!idSchema.safeParse(orgId).success) return null;

  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);

  if (!org) return null;

  const friendIds = await loadFriendIds(userId);
  const [[countResult], [following], [hidden], friendsFollowing, team] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(orgFollowers)
      .where(eq(orgFollowers.orgId, orgId)),
    db
      .select({ userId: orgFollowers.userId })
      .from(orgFollowers)
      .where(and(eq(orgFollowers.orgId, orgId), eq(orgFollowers.userId, userId)))
      .limit(1),
    db
      .select({ userId: orgBlocks.userId })
      .from(orgBlocks)
      .where(and(eq(orgBlocks.orgId, orgId), eq(orgBlocks.userId, userId)))
      .limit(1),
    friendIds.length === 0
      ? Promise.resolve([] as OrgPerson[])
      : db
          .select({ id: users.id, displayName: users.displayName, avatarUrl: users.avatarUrl })
          .from(orgFollowers)
          .innerJoin(users, eq(orgFollowers.userId, users.id))
          .where(and(eq(orgFollowers.orgId, orgId), inArray(orgFollowers.userId, friendIds)))
          .orderBy(users.displayName)
          .limit(12),
    org.source === "myprincetonu"
      ? Promise.resolve([] as (OrgPerson & { role: string })[])
      : db
          .select({
            id: users.id,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
            role: orgMembers.role,
          })
          .from(orgMembers)
          .innerJoin(users, eq(orgMembers.userId, users.id))
          .where(and(eq(orgMembers.orgId, orgId), inArray(orgMembers.role, ["owner", "officer"]))),
  ]);

  // Upcoming events
  const upcomingEventsRaw = await db
    .select({
      id: events.id,
      title: events.title,
      datetime: events.datetime,
      locationId: events.locationId,
      locationName: campusLocations.name,
      locationDetail: events.locationDetail,
      locationText: events.locationText,
      flyerUrl: events.flyerUrl,
      status: events.status,
      isPublic: events.isPublic,
    })
    .from(events)
    .leftJoin(campusLocations, eq(events.locationId, campusLocations.id))
    .where(
      and(
        eq(events.orgId, orgId),
        sql`${events.datetime} > now()`,
        // Drafts/private events only for the org's owners/officers (and creators).
        eventVisibleTo(userId),
      ),
    )
    .orderBy(events.datetime)
    .limit(20);

  // One query for every event's tags rather than one per event.
  const tagRows =
    upcomingEventsRaw.length === 0
      ? []
      : await db
          .select({ eventId: eventTags.eventId, tag: eventTags.tag })
          .from(eventTags)
          .where(
            inArray(
              eventTags.eventId,
              upcomingEventsRaw.map((e) => e.id),
            ),
          );
  const tagsByEvent = new Map<string, string[]>();
  for (const row of tagRows) {
    const list = tagsByEvent.get(row.eventId);
    if (list) list.push(row.tag);
    else tagsByEvent.set(row.eventId, [row.tag]);
  }

  const upcomingEvents = upcomingEventsRaw.map((e) => ({
    id: e.id,
    title: e.title,
    datetime: formatEventDateTime(e.datetime),
    locationName: formatEventLocation(e),
    locationText: e.locationText,
    flyerUrl: e.flyerUrl,
    tags: tagsByEvent.get(e.id) ?? [],
    status: e.status,
    isPublic: e.isPublic,
  }));

  return {
    id: org.id,
    name: org.name,
    description: org.description,
    logoUrl: org.logoUrl,
    category: org.category,
    creatorId: org.creatorId,
    source: org.source,
    acronym: org.acronym,
    tagline: org.tagline,
    groupType: org.groupType,
    externalId: org.externalId,
    groupUrl: org.groupUrl,
    website: org.website,
    contactEmail: org.contactEmail,
    socials: org.socials ?? {},
    memberCount: org.memberCount,
    followerCount: countResult?.count ?? 0,
    isFollowing: !!following,
    isHidden: !!hidden,
    isOwner: !!org.creatorId && org.creatorId === userId,
    friendsFollowing,
    team,
    upcomingEvents,
  };
}

/**
 * Follow or unfollow. Following hoists the org's events in the feed and
 * clears a hide (the two are mutually exclusive — see ~/lib/org-preferences).
 */
export async function toggleFollowOrg(orgId: string): Promise<{ following: boolean }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;
  const id = parseInput(idSchema, orgId);
  enforceRateLimit("orgPreference", userId);
  await assertOrgExists(id);

  const [existing] = await db
    .select({ orgId: orgFollowers.orgId })
    .from(orgFollowers)
    .where(and(eq(orgFollowers.orgId, id), eq(orgFollowers.userId, userId)))
    .limit(1);

  // Idempotent either way, so a double-click can't throw on the primary key.
  if (existing) await clearFollowing(userId, id);
  else await setFollowing(userId, id);

  revalidatePath(`/orgs/${id}`);
  revalidatePath("/orgs");

  return { following: !existing };
}

/**
 * Follow or unfollow outright rather than toggling — for Unfollow and its Undo,
 * where the screen states the intent and a toggle could flip the wrong way if
 * it were out of step with the server. Idempotent.
 */
export async function setOrgFollow(
  orgId: string,
  following: boolean,
): Promise<{ following: boolean }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;
  const id = parseInput(idSchema, orgId);
  const want = parseInput(z.boolean(), following);
  enforceRateLimit("orgPreference", userId);
  await assertOrgExists(id);

  if (want) await setFollowing(userId, id);
  else await clearFollowing(userId, id);

  revalidatePath(`/orgs/${id}`);
  revalidatePath("/orgs");

  return { following: want };
}

async function assertOrgExists(orgId: string) {
  const [org] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);
  if (!org) throw new Error("Organization not found");
}

/**
 * Hide an org's events from discovery — Explore (every sort and search), the
 * map, similar events and friends' activity. Its own page and direct event
 * links still work. Hiding unfollows; `unfollowed` tells the caller whether
 * Undo should restore the follow. Idempotent.
 */
export async function blockOrg(orgId: string): Promise<{ hidden: true; unfollowed: boolean }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;
  const id = parseInput(idSchema, orgId);
  enforceRateLimit("orgPreference", userId);
  await assertOrgExists(id);

  const { unfollowed } = await setHidden(userId, id);

  revalidatePath(`/orgs/${id}`);
  revalidatePath("/orgs");

  return { hidden: true, unfollowed };
}

const unblockOrgSchema = z.object({
  orgId: idSchema,
  /** Undo of a hide that unfollowed: follow again. */
  refollow: z.boolean().default(false),
});

/** Show a hidden org's events again (optionally re-following it, for Undo). Idempotent. */
export async function unblockOrg(
  orgId: string,
  opts?: { refollow?: boolean },
): Promise<{ hidden: false; following: boolean }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;
  const input = parseInput(unblockOrgSchema, { orgId, refollow: opts?.refollow });
  enforceRateLimit("orgPreference", userId);

  if (input.refollow) {
    await assertOrgExists(input.orgId);
    await setFollowing(userId, input.orgId);
  } else {
    await clearHidden(userId, input.orgId);
  }

  revalidatePath(`/orgs/${input.orgId}`);
  revalidatePath("/orgs");

  return { hidden: false, following: input.refollow };
}

export interface HiddenOrg {
  id: string;
  name: string;
  logoUrl: string | null;
  category: string;
  /** ISO timestamp the viewer hid it. */
  hiddenAt: string;
}

/** Orgs the viewer has hidden, most recently hidden first. */
export async function getBlockedOrgs(): Promise<HiddenOrg[]> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const rows = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      logoUrl: organizations.logoUrl,
      category: organizations.category,
      hiddenAt: orgBlocks.createdAt,
    })
    .from(orgBlocks)
    .innerJoin(organizations, eq(orgBlocks.orgId, organizations.id))
    .where(eq(orgBlocks.userId, session.user.id))
    .orderBy(desc(orgBlocks.createdAt), organizations.name);

  return rows.map((r) => ({ ...r, hiddenAt: r.hiddenAt.toISOString() }));
}

const officerSchema = z.object({ orgId: idSchema, userId: idSchema });

async function assertOrgCreator(orgId: string, callerId: string, message: string) {
  const [org] = await db
    .select({ creatorId: organizations.creatorId })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);

  if (!org || org.creatorId !== callerId) throw new Error(message);
}

/** Idempotent: adding an existing officer is a no-op; a plain member is promoted. */
export async function addOfficer(orgId: string, userId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const input = parseInput(officerSchema, { orgId, userId });
  await assertOrgCreator(input.orgId, session.user.id, "Only the org owner can add officers");

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, input.userId))
    .limit(1);
  if (!target) throw new Error("User not found");

  await db
    .insert(orgMembers)
    .values({ orgId: input.orgId, userId: input.userId, role: "officer" })
    .onConflictDoNothing();
  await db
    .update(orgMembers)
    .set({ role: "officer" })
    .where(
      and(
        eq(orgMembers.orgId, input.orgId),
        eq(orgMembers.userId, input.userId),
        eq(orgMembers.role, "member"),
      ),
    );

  revalidatePath(`/orgs/${input.orgId}`);
}

export async function removeOfficer(orgId: string, userId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const input = parseInput(officerSchema, { orgId, userId });
  await assertOrgCreator(input.orgId, session.user.id, "Only the org owner can remove officers");

  // Officers only — never the owner row, so an org can't be left ownerless.
  await db
    .delete(orgMembers)
    .where(
      and(
        eq(orgMembers.orgId, input.orgId),
        eq(orgMembers.userId, input.userId),
        eq(orgMembers.role, "officer"),
      ),
    );

  revalidatePath(`/orgs/${input.orgId}`);
}

export async function getOrgOptions(): Promise<{ id: string; name: string }[]> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  return db
    .select({ id: organizations.id, name: organizations.name })
    .from(organizations)
    .orderBy(organizations.name);
}

export async function getRecommendedOrgs(): Promise<OrgListItem[]> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const userId = session.user.id;

  // Get user's interest tags
  const interests = await db
    .select({ tag: userInterests.tag })
    .from(userInterests)
    .where(eq(userInterests.userId, userId));

  if (interests.length === 0) return [];

  const interestTags = interests.map((i) => i.tag);

  // Get orgs the user already follows
  const followedOrgs = await db
    .select({ orgId: orgFollowers.orgId })
    .from(orgFollowers)
    .where(eq(orgFollowers.userId, userId));

  // Hidden orgs are never suggested either.
  const hiddenOrgs = await db
    .select({ orgId: orgBlocks.orgId })
    .from(orgBlocks)
    .where(eq(orgBlocks.userId, userId));

  const excludedOrgIds = [...followedOrgs, ...hiddenOrgs].map((f) => f.orgId);

  // Find orgs whose events have matching tags, ranked by overlap count
  const recommended = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      description: organizations.description,
      logoUrl: organizations.logoUrl,
      category: organizations.category,
      overlapCount: sql<number>`count(distinct ${eventTags.tag})::int`.as("overlap_count"),
    })
    .from(organizations)
    .innerJoin(events, eq(events.orgId, organizations.id))
    .innerJoin(eventTags, eq(eventTags.eventId, events.id))
    .where(
      and(
        inArray(eventTags.tag, interestTags),
        // Only publicly listed events count as evidence of what an org hosts.
        eq(events.status, "published"),
        eq(events.isPublic, true),
        excludedOrgIds.length > 0
          ? sql`${organizations.id} NOT IN (${sql.join(
              excludedOrgIds.map((id) => sql`${id}`),
              sql`, `,
            )})`
          : undefined,
      ),
    )
    .groupBy(
      organizations.id,
      organizations.name,
      organizations.description,
      organizations.logoUrl,
      organizations.category,
    )
    .orderBy(desc(sql`overlap_count`))
    // The Organizations page's "Suggested" line shows the top three.
    .limit(3);

  return recommended.map((org) => ({
    id: org.id,
    name: org.name,
    description: org.description,
    logoUrl: org.logoUrl,
    category: org.category,
    followerCount: 0,
    isFollowing: false,
    isHidden: false,
  }));
}
