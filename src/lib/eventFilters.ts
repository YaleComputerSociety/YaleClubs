// Type-only import: keeps mongoose (from the model file) out of client bundles that use this.
import type { IEvent } from "@/lib/models/Event";
import { sameZonedDay, zonedDate, zonedDayAfter, zonedParts } from "@/lib/eventTime";

/** Sorting and filtering for the Events page. Pure functions so they can be unit-tested. */

export const SORT_OPTIONS = {
  soonest: "Soonest first",
  latest: "Latest first",
  recent: "Recently added",
  name: "Name (A–Z)",
} as const;
export type SortOption = keyof typeof SORT_OPTIONS;

export const DATE_OPTIONS = {
  any: "Any date",
  today: "Today",
  week: "This week",
  weekend: "This weekend",
  month: "Next 30 days",
} as const;
export type DateOption = keyof typeof DATE_OPTIONS;

export const SOURCE_OPTIONS = {
  all: "All sources",
  yaleclubs: "YaleClubs",
  yaleconnect: "YaleConnect",
} as const;
export type SourceOption = keyof typeof SOURCE_OPTIONS;

export const WHERE_OPTIONS = ["On-Campus", "Off-Campus", "Virtual"] as const;
export const WHERE_LABELS: Record<(typeof WHERE_OPTIONS)[number], string> = {
  "On-Campus": "On campus",
  "Off-Campus": "Off campus",
  Virtual: "Virtual",
};

export interface EventFilterOptions {
  date: DateOption;
  source: SourceOption;
  /** Values from WHERE_OPTIONS; empty means any. */
  where: string[];
  /** Event types (e.g. "Social"); empty means any. */
  eventTypes: string[];
}

export const DEFAULT_FILTERS: EventFilterOptions = { date: "any", source: "all", where: [], eventTypes: [] };

type FilterableEvent = Pick<IEvent, "name" | "start" | "source" | "locationType" | "eventType"> & {
  end?: Date | string | undefined;
  createdAt?: Date | string;
};

type TimedEvent = { start: Date | string; end?: Date | string | null | undefined };

/** When an event finishes: its end time when valid and not before the start, else its start. */
export function eventEndTime(event: TimedEvent): number {
  const start = new Date(event.start).getTime();
  const end = event.end ? new Date(event.end).getTime() : NaN;
  return Number.isFinite(end) && end >= start ? end : start;
}

/**
 * MongoDB filter for events that are over: the same rule as hasEnded. An event with no end,
 * or an end before its start, is over once it has started.
 */
export function endedEventsQuery(now: Date = new Date()) {
  return {
    start: { $lt: now },
    $or: [{ end: { $exists: false } }, { end: null }, { end: { $lt: now } }, { $expr: { $lt: ["$end", "$start"] } }],
  };
}

/** MongoDB filter for events that are still on (not marked ended, and not over yet). */
export function currentEventsQuery(now: Date = new Date()) {
  return {
    status: { $ne: "ended" },
    $or: [{ start: { $gte: now } }, { $and: [{ end: { $gte: now } }, { $expr: { $gte: ["$end", "$start"] } }] }],
  };
}

/** True while an event is happening: it has started and hasn't ended yet. */
export function isLive(event: TimedEvent, now: Date = new Date()): boolean {
  return new Date(event.start).getTime() <= now.getTime() && !hasEnded(event, now);
}

/**
 * True for an event that spans more than one day (New Haven time), e.g. Aug 29, 9:00 AM –
 * Dec 19, 12:00 PM, or a play running Dec 3 – Dec 6, 8:00 – 10:00 PM. These meet in daily
 * sessions from the start's time of day to the end's, and are only live during a session.
 */
export function isSeries(event: TimedEvent): boolean {
  const start = new Date(event.start);
  const end = event.end ? new Date(event.end) : null;
  return !!end && !isNaN(end.getTime()) && end > start && !sameZonedDay(start, end);
}

/**
 * One session of a series. `live` is true while it is happening. `hasHours` is false when the
 * series starts and ends at the same time of day (e.g. 1:00 PM – 1:00 PM): then only the start
 * time is known, and the session is never shown as live.
 */
export type Session = { start: Date; end: Date; live: boolean; hasHours: boolean };

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/**
 * Days of the week a series meets on, when its title says so: "Mondays", "every Saturday",
 * "Tuesdays & Thursdays", "weekly on Friday". Returns null when the title names no day,
 * meaning the series is treated as meeting every day. A bare "Sunday" ("Sunday Brunch")
 * isn't enough; it has to be plural or follow "every"/"each"/"on".
 */
export function meetingDaysFromTitle(title: string | undefined): Set<number> | null {
  if (!title) return null;
  const days = new Set<number>();
  const lower = title.toLowerCase();
  WEEKDAYS.forEach((day, index) => {
    const plural = new RegExp(`\\b${day}s\\b`);
    const every = new RegExp(`\\b(every|each|on)\\s+${day}\\b`);
    if (plural.test(lower) || every.test(lower)) days.add(index);
  });
  return days.size ? days : null;
}

/**
 * For a series (see isSeries), the session happening now or the next one, in New Haven time:
 * each meeting day from the start's time of day to the end's (past midnight if the end time is
 * earlier). Meeting days come from the title when it names them, otherwise every day. A series
 * whose start and end times are the same gets sessions with no length: its start time is shown
 * until it passes, then the next day's.
 *
 * Returns null when the event isn't a series, hasn't started yet, or has no sessions left.
 */
export function currentSession(
  event: TimedEvent & { name?: string | undefined },
  now: Date = new Date(),
): Session | null {
  if (!isSeries(event)) return null;
  const seriesStart = new Date(event.start);
  const seriesEnd = new Date(event.end!);
  if (now < seriesStart || now >= seriesEnd) return null;

  const from = zonedParts(seriesStart);
  const to = zonedParts(seriesEnd);
  let length = to.hour * 60 + to.minute - (from.hour * 60 + from.minute);
  if (length < 0) length += 24 * 60; // e.g. 7:00 PM – 1:00 AM
  const hasHours = length > 0;
  const meetingDays = meetingDaysFromTitle(event.name);

  // Look from yesterday (a session that runs past midnight) through the next week.
  for (let offset = -1; offset <= 7; offset++) {
    const day = zonedDayAfter(now, offset);
    const sessionStart = zonedDate(day.year, day.month, day.day, from.hour, from.minute);
    const sessionEnd = new Date(sessionStart.getTime() + length * 60 * 1000);

    if (sessionStart < seriesStart || sessionEnd > seriesEnd) continue;
    if (meetingDays && !meetingDays.has(zonedParts(sessionStart).weekday)) continue;
    // A session with hours is over once it ends; one without hours once its start time passes.
    if (hasHours ? sessionEnd <= now : sessionStart < now) continue;

    return { start: sessionStart, end: sessionEnd, live: hasHours && sessionStart <= now, hasHours };
  }
  return null;
}

/** True once an event is over. Events that started but haven't ended (ongoing) are not. */
export function hasEnded(event: TimedEvent, now: Date = new Date()): boolean {
  return eventEndTime(event) < now.getTime();
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * The [from, to) window for a date option, in the viewer's local time.
 * "This week" runs through Sunday; "This weekend" is the coming (or current) Saturday and Sunday.
 */
export function dateWindow(option: DateOption, now: Date = new Date()): [Date, Date] | null {
  const today = startOfDay(now);
  switch (option) {
    case "today":
      return [today, addDays(today, 1)];
    case "week": {
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7; // getDay(): 0 = Sunday
      return [today, addDays(today, daysUntilMonday)];
    }
    case "weekend": {
      const day = today.getDay();
      const saturday = day === 0 ? addDays(today, -1) : addDays(today, 6 - day);
      return [day === 0 ? today : saturday, addDays(saturday, 2)];
    }
    case "month":
      return [today, addDays(today, 31)];
    default:
      return null;
  }
}

/** Events created on YaleClubs have no source (older documents) or "yaleclubs". */
const sourceOf = (event: FilterableEvent) => event.source ?? "yaleclubs";

export function filterEvents<T extends FilterableEvent>(
  events: T[],
  options: EventFilterOptions,
  now: Date = new Date(),
): T[] {
  const window = dateWindow(options.date, now);
  return events.filter((event) => {
    if (options.source !== "all" && sourceOf(event) !== options.source) return false;
    if (options.where.length && !(event.locationType && options.where.includes(event.locationType))) return false;
    if (options.eventTypes.length && !(event.eventType && options.eventTypes.includes(event.eventType))) return false;
    if (window) {
      // Match when the event's [start, end] overlaps the window, so an ongoing event
      // (e.g. a weekly series running Sep–Dec) counts as happening "this week".
      const start = new Date(event.start).getTime();
      if (start >= window[1].getTime() || eventEndTime(event) < window[0].getTime()) return false;
    }
    return true;
  });
}

const time = (d?: Date | string) => (d ? new Date(d).getTime() : 0);

/**
 * Sorts a list of events. For past events, "soonest" means most recent first,
 * which matches how the past list was ordered before sorting existed.
 */
export function sortEvents<T extends FilterableEvent>(events: T[], sort: SortOption, past = false): T[] {
  const sorted = [...events];
  switch (sort) {
    case "latest":
      return sorted.sort((a, b) => (past ? time(a.start) - time(b.start) : time(b.start) - time(a.start)));
    case "recent":
      return sorted.sort((a, b) => time(b.createdAt) - time(a.createdAt));
    case "name":
      return sorted.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    default:
      return sorted.sort((a, b) => (past ? time(b.start) - time(a.start) : time(a.start) - time(b.start)));
  }
}

/** Distinct, sorted event types present in the data, for the "Type" filter. */
export function eventTypesIn(events: FilterableEvent[]): string[] {
  const types = new Set(events.map((e) => e.eventType).filter((t): t is string => Boolean(t)));
  return Array.from(types).sort((a, b) => a.localeCompare(b));
}

/** Everything the Events page's search bar controls, as saved in the page address. */
export interface EventPageState {
  search: string;
  sort: SortOption;
  date: DateOption;
  source: SourceOption;
  /** "Where" labels as shown, e.g. "On campus". */
  where: string[];
  types: string[];
  clubs: string[];
  tags: string[];
}

export const DEFAULT_PAGE_STATE: EventPageState = {
  search: "",
  sort: "soonest",
  date: "any",
  source: "all",
  where: [],
  types: [],
  clubs: [],
  tags: [],
};

const isKey = <T extends object>(options: T, value: string | null): value is Extract<keyof T, string> =>
  value !== null && Object.prototype.hasOwnProperty.call(options, value);

/**
 * Page state -> query string, e.g. "?date=week&type=Social&sort=name".
 * Defaults are left out; lists repeat their key (club names can contain commas).
 */
export function pageStateToQuery(state: EventPageState): string {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set("q", state.search.trim());
  if (state.sort !== DEFAULT_PAGE_STATE.sort) params.set("sort", state.sort);
  if (state.date !== DEFAULT_PAGE_STATE.date) params.set("date", state.date);
  if (state.source !== DEFAULT_PAGE_STATE.source) params.set("source", state.source);
  state.where.forEach((v) => params.append("where", v));
  state.types.forEach((v) => params.append("type", v));
  state.clubs.forEach((v) => params.append("club", v));
  state.tags.forEach((v) => params.append("tag", v));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Query string -> page state. Unknown or invalid values fall back to the defaults. */
export function queryToPageState(query: string): EventPageState {
  const params = new URLSearchParams(query);
  const sort = params.get("sort");
  const date = params.get("date");
  const source = params.get("source");
  const whereLabels: string[] = Object.values(WHERE_LABELS);
  const unique = (values: string[]) => Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)));
  return {
    search: params.get("q") ?? "",
    sort: isKey(SORT_OPTIONS, sort) ? sort : DEFAULT_PAGE_STATE.sort,
    date: isKey(DATE_OPTIONS, date) ? date : DEFAULT_PAGE_STATE.date,
    source: isKey(SOURCE_OPTIONS, source) ? source : DEFAULT_PAGE_STATE.source,
    where: unique(params.getAll("where")).filter((v) => whereLabels.includes(v)),
    types: unique(params.getAll("type")),
    clubs: unique(params.getAll("club")),
    tags: unique(params.getAll("tag")),
  };
}

/** The featured carousel picks from events taking place within this many days. */
export const FEATURED_WINDOW_DAYS = 30;

/**
 * Picks `count` events at random for the featured carousel, from events that haven't ended and
 * start within the next FEATURED_WINDOW_DAYS (so series already running count too). If fewer
 * than `count` qualify, the soonest later events fill the remaining spots.
 */
export function pickFeaturedEvents<T extends TimedEvent>(
  events: T[],
  now: Date = new Date(),
  count = 3,
  random: () => number = Math.random,
): T[] {
  const windowEnd = now.getTime() + FEATURED_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const current = events.filter((event) => !hasEnded(event, now));
  const pool = current.filter((event) => new Date(event.start).getTime() <= windowEnd);

  // Fisher-Yates shuffle, then take the first `count`.
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const picked = shuffled.slice(0, count);

  if (picked.length < count) {
    const later = current
      .filter((event) => !pool.includes(event))
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    picked.push(...later.slice(0, count - picked.length));
  }
  return picked;
}
