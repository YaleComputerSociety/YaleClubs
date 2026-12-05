"use client";

import { useEffect, useState } from "react";
import { currentSession, isLive, isSeries } from "@/lib/eventFilters";
import { formatEventDateRange, formatEventHours } from "@/lib/utils";

type EventWhenProps = {
  event: { start: Date | string; end?: Date | string | undefined; name?: string | undefined };
  className?: string | undefined;
  /** For tests: a fixed time instead of the clock. */
  now?: Date | undefined;
};

/** "Today, Dec 5", "Tomorrow, Dec 6" or "Sun, Dec 13". */
function dayLabel(day: Date, now: Date): string {
  const date = day.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (day.toDateString() === now.toDateString()) return `Today, ${date}`;
  if (day.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${date}`;
  return `${day.toLocaleDateString(undefined, { weekday: "short" })}, ${date}`;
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
 * When an event happens, for cards.
 * - A series (e.g. Aug 29, 9:00 AM – Dec 19, 12:00 PM) shows its current or next session:
 *   "LIVE 9:00 AM – 12:00 PM" while a session is on, otherwise "Today, Dec 5, 9:00 AM –
 *   12:00 PM", moving to "Tomorrow, ..." once today's session ends.
 * - Any other event shows "LIVE" and its hours while it's on, otherwise its dates.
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
    const hours = formatEventHours(session.start, session.end);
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
