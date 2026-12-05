import connectToDatabase from "@/lib/mongodb";
import Event, { EventSource, EventStatus } from "@/lib/models/Event";
import Club from "@/lib/models/Club";
import {
  fetchYaleConnectRss,
  findSharedImages,
  isPublicEvent,
  mapYaleConnectItem,
  mergeSignedInLocations,
  parseYaleConnectRss,
  YALECONNECT_RSS_URL,
  YALECONNECT_SYNC_USER,
} from "@/lib/yaleconnect";
import { endedEventsQuery, hasEnded } from "@/lib/eventFilters";

/** Events starting within this many days (and ongoing ones) get every field refreshed. */
export const FULL_REFRESH_DAYS = 30;

/**
 * Fields re-checked on existing events that start further out than FULL_REFRESH_DAYS: the
 * title, and the start date so a moved event is listed on the right day. Their other fields
 * are left as they are until the event comes within the window. Add a field here to keep it
 * up to date for far-off events too.
 */
export const FAR_EVENT_FIELDS = ["name", "start"] as const;

export interface YaleConnectSyncResult {
  feedItems: number;
  publicItems: number;
  authenticatedLocations: number;
  skippedInvalid: number;
  /** Feed items left out because they have already ended. */
  skippedEnded: number;
  matchedToClub: number;
  /** Images shared across several groups (YaleConnect stand-ins); those events use our default. */
  sharedImages: string[];
  inserted: number;
  /** Existing events re-written by this run (every run refreshes lastSyncedAt). */
  refreshed: number;
  /** Events within FULL_REFRESH_DAYS (or ongoing): every field updated. */
  fullyChecked: number;
  /** Events further out: only FAR_EVENT_FIELDS (title, start) updated; new ones are added in full. */
  titleOnlyChecked: number;
  /** Events marked "ended" this run (from YaleConnect and YaleClubs). They stay in the database. */
  markedEnded: number;
  /** YaleConnect events deleted because YaleConnect cancelled them or made them private. */
  removed: number;
  durationMs: number;
}

/**
 * Pulls YaleConnect's public event feed and upserts it into the Event collection.
 *
 * - Events are keyed on (source = "yaleconnect", externalId = YaleConnect eventId),
 *   so running the sync repeatedly is safe.
 * - Events starting within FULL_REFRESH_DAYS (and ongoing ones) get every field refreshed.
 *   Existing events further out only have FAR_EVENT_FIELDS (the title) refreshed; new ones
 *   are added with all their fields, so every listed event appears on the page.
 * - Events that have ended (from either source) are marked status "ended" and kept in the
 *   database; the Events page leaves them off. YaleConnect events that disappear from the feed
 *   before ending were cancelled or made private, and are deleted. Every run removes YaleConnect
 *   events that have ended, and any that disappeared from the feed (cancelled,
 *   deleted or made private).
 * - Events created on YaleClubs itself are never touched.
 */
export async function syncYaleConnectEvents(): Promise<YaleConnectSyncResult> {
  const startedAt = Date.now();
  const now = new Date();

  const xml = await fetchYaleConnectRss();
  const items = await parseYaleConnectRss(xml);
  let publicItems = items.filter(isPublicEvent);

  // Guard against wiping our copy if YaleConnect returns an empty or broken feed.
  if (publicItems.length === 0) {
    throw new Error(`YaleConnect feed returned no public events (${items.length} items total); aborting sync.`);
  }

  // A YaleConnect session may expose locations marked "sign in to display".
  // Keep the anonymous feed as the event allowlist and preserve registration-only
  // and member-only restrictions even when this session can see more.
  let authenticatedLocations = 0;
  const cookie = process.env.YALECONNECT_COOKIE?.trim();
  if (cookie) {
    try {
      const signedInXml = await fetchYaleConnectRss(YALECONNECT_RSS_URL, 60_000, cookie);
      const signedInItems = await parseYaleConnectRss(signedInXml);
      const merged = mergeSignedInLocations(publicItems, signedInItems);
      publicItems = merged.items;
      authenticatedLocations = merged.revealedLocations;
    } catch {
      // An expired session should not prevent the public event sync.
      console.warn("YaleConnect authenticated feed unavailable; using public locations.");
    }
  }

  await connectToDatabase();

  // Map YaleConnect groupIds onto our clubs via Club.yaleConnectId.
  const groupIds = Array.from(new Set(publicItems.map((i) => Number(i.groupId)).filter(Number.isFinite)));
  const clubs = await Club.find({ yaleConnectId: { $in: groupIds } }, { name: 1, yaleConnectId: 1 }).lean<
    { name: string; yaleConnectId: number }[]
  >();
  const clubNameByYaleConnectId = new Map(clubs.map((c) => [c.yaleConnectId, c.name]));

  const sharedImages = findSharedImages(publicItems);
  const fullRefreshUntil = new Date(now.getTime() + FULL_REFRESH_DAYS * 24 * 60 * 60 * 1000);
  let fullyChecked = 0;
  let titleOnlyChecked = 0;
  let skippedInvalid = 0;
  let skippedEnded = 0;
  let matchedToClub = 0;
  const seenIds: string[] = [];
  const operations = [];

  for (const item of publicItems) {
    const mapped = mapYaleConnectItem(item, clubNameByYaleConnectId, sharedImages);
    if (!mapped) {
      skippedInvalid++;
      continue;
    }
    if (hasEnded(mapped, now)) {
      skippedEnded++;
      continue;
    }
    if (clubNameByYaleConnectId.has(Number(item.groupId))) matchedToClub++;
    seenIds.push(mapped.externalId);

    const { externalId, ...fields } = mapped;
    const filter = { source: EventSource.YaleConnect, externalId };

    if (mapped.start <= fullRefreshUntil) {
      // Within the window (or already ongoing): update every field.
      fullyChecked++;
      const $set: Record<string, unknown> = { lastSyncedAt: now, status: EventStatus.Active };
      const $unset: Record<string, ""> = {};
      for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) $unset[key] = "";
        else $set[key] = value;
      }
      operations.push({
        updateOne: {
          filter,
          update: {
            $set,
            ...(Object.keys($unset).length ? { $unset } : {}),
            $setOnInsert: { createdBy: YALECONNECT_SYNC_USER },
          },
          upsert: true,
        },
      });
    } else {
      // Further out: refresh only the main fields on existing events. A new event is
      // inserted with all its fields ($setOnInsert only applies when the event is created).
      titleOnlyChecked++;
      const $set: Record<string, unknown> = { lastSyncedAt: now, status: EventStatus.Active };
      const $setOnInsert: Record<string, unknown> = { createdBy: YALECONNECT_SYNC_USER };
      for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) continue;
        if ((FAR_EVENT_FIELDS as readonly string[]).includes(key)) $set[key] = value;
        else $setOnInsert[key] = value;
      }
      operations.push({ updateOne: { filter, update: { $set, $setOnInsert }, upsert: true } });
    }
  }

  // The delete below removes everything not in seenIds, so never run it on an empty list.
  if (seenIds.length === 0) {
    throw new Error(
      `YaleConnect feed had no current or upcoming public events (${skippedInvalid} invalid, ${skippedEnded} ended); aborting sync.`,
    );
  }

  const writeResult = await Event.bulkWrite(operations, { ordered: false });

  // Mark every event that is over as ended, whichever source it came from. They stay in the
  // database (history, and the per-club monthly limit) but leave the Events page.
  const { modifiedCount: markedEnded } = await Event.updateMany(
    { status: { $ne: EventStatus.Ended }, ...endedEventsQuery(now) },
    { $set: { status: EventStatus.Ended } },
  );

  // A YaleConnect event that left the feed without ending was cancelled or made private:
  // delete it. (The empty-feed guard above keeps a broken feed from emptying this list.)
  const { deletedCount } = await Event.deleteMany({
    source: EventSource.YaleConnect,
    externalId: { $nin: seenIds },
    status: { $ne: EventStatus.Ended },
  });

  return {
    feedItems: items.length,
    publicItems: publicItems.length,
    authenticatedLocations,
    skippedInvalid,
    skippedEnded,
    matchedToClub,
    sharedImages: Array.from(sharedImages),
    inserted: writeResult.upsertedCount ?? 0,
    refreshed: writeResult.matchedCount ?? 0,
    fullyChecked,
    titleOnlyChecked,
    markedEnded: markedEnded ?? 0,
    removed: deletedCount ?? 0,
    durationMs: Date.now() - startedAt,
  };
}
