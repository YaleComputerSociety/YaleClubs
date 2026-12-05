"use client";

import { useEffect, useState } from "react";
import { currentSession, isLive, isSeries } from "@/lib/eventFilters";
import { formatEventDateRange, formatEventHours } from "@/lib/utils";
import {
  formatZonedDay,
  formatZonedTime,
  formatZonedWeekday,
  sameZonedDay,
  zonedDayAfter,
  zonedDate,
} from "@/lib/eventTime";

type EventWhenProps = {
  event: { start: Date | string; end?: Date | string | undefined; name?: string | undefined };
  className?: string | undefined;
  /** For tests: a fixed time instead of the clock. */
  now?: Date | undefined;
};

/** "Today, Dec 5", "Tomorrow, Dec 6" or "Sun, Dec 13" (New Haven calendar). */
function dayLabel(day: Date, now: Date): string {
  const date = formatZonedDay(day);
  const next = zonedDayAfter(now, 1);
  if (sameZonedDay(day, now)) return `Today, ${date}`;
  if (sameZonedDay(day, zonedDate(next.year, next.month, next.day, 12))) return `Tomorrow, ${date}`;
  return `${formatZonedWeekday(day)}, ${date}`;
}

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 shrink-0 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" aria-hidden />
      Live
    </span>
  );
}

/**
 * When an event happens, for cards, in New Haven time.
 * - An event over several days (e.g. Aug 29, 9:00 AM – Dec 19, 12:00 PM) shows its current or
 *   next daily session: "LIVE 9:00 AM – 12:00 PM" only while the time is within those hours,
 *   otherwise "Today, Dec 5, 9:00 AM – 12:00 PM", then "Tomorrow, ..." once today's has ended.
 *   If it starts and ends at the same time of day it is never live: "Today, Dec 5, 1:00 PM".
 * - A one-day event shows "LIVE" and its hours while it's on, otherwise its date and time.
 * The full date range stays in the hover text and the event popup.
 */
export default function EventWhen({ event, className = "", now: fixedNow }: EventWhenProps) {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (fixedNow) return;
    const timer = setInterval(() => setClock(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, [fixedNow]);
  const now = fixedNow ?? clock;

  const fullRange = formatEventDateRange(event.start, event.end, now);
  const session = currentSession(event, now);

  if (session) {
    // Same start and end time (e.g. 1:00 PM – 1:00 PM): only the start time is known.
    const hours = session.hasHours ? formatEventHours(session.start, session.end) : formatZonedTime(session.start);
    return (
      <div className={`flex items-center gap-2 min-w-0 ${className}`} title={fullRange}>
        {session.live && <LiveBadge />}
        <span className="truncate">{session.live ? hours : `${dayLabel(session.start, now)}, ${hours}`}</span>
      </div>
    );
  }

  // An event (not a series) happening now. A series with no session found keeps its dates.
  if (!isSeries(event) && isLive(event, now)) {
    return (
      <div className={`flex items-center gap-2 min-w-0 ${className}`} title={fullRange}>
        <LiveBadge />
        <span className="truncate">{formatEventHours(event.start, event.end)}</span>
      </div>
    );
  }

  return <div className={`truncate ${className}`}>{fullRange}</div>;
}
