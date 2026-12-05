/**
 * Event times are shown and compared in Yale's time zone (New Haven), whatever the viewer's
 * own clock is set to: "live", "today" and "tomorrow" all mean New Haven time.
 */
export const EVENT_TIME_ZONE = "America/New_York";

export type ZonedParts = {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
};

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: EVENT_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  weekday: "short",
});
const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** The date and time a moment shows on a New Haven clock. */
export function zonedParts(date: Date): ZonedParts {
  const parts: Record<string, string> = {};
  for (const part of partsFormat.formatToParts(date)) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    weekday: WEEKDAY_INDEX[parts.weekday ?? "Sun"] ?? 0,
  };
}

/** The moment a New Haven clock reads the given date and time (handles daylight saving). */
export function zonedDate(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wanted;
  // Adjust by the difference between what New Haven reads at `guess` and what we want.
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess));
    const reads = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    if (reads === wanted) break;
    guess += wanted - reads;
  }
  return new Date(guess);
}

/** True when two moments fall on the same New Haven calendar day. */
export function sameZonedDay(a: Date, b: Date): boolean {
  const x = zonedParts(a);
  const y = zonedParts(b);
  return x.year === y.year && x.month === y.month && x.day === y.day;
}

/** The New Haven calendar day `offset` days after the day of `date`, as year/month/day. */
export function zonedDayAfter(date: Date, offset: number): { year: number; month: number; day: number } {
  const p = zonedParts(date);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + offset));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** "9:00 AM", New Haven time. */
export const formatZonedTime = (date: Date) =>
  date.toLocaleTimeString("en-US", { timeZone: EVENT_TIME_ZONE, hour: "numeric", minute: "2-digit" });

/** "Dec 5" or "Dec 5, 2026", New Haven time. */
export const formatZonedDay = (date: Date, withYear = false) =>
  date.toLocaleDateString("en-US", {
    timeZone: EVENT_TIME_ZONE,
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });

/** "Sun", New Haven time. */
export const formatZonedWeekday = (date: Date) =>
  date.toLocaleDateString("en-US", { timeZone: EVENT_TIME_ZONE, weekday: "short" });
