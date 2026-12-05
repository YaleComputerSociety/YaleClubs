import { isLive } from "@/lib/eventFilters";
import { formatEventDateRange, formatEventHours } from "@/lib/utils";

type EventWhenProps = {
  event: { start: Date | string; end?: Date | string | undefined };
  className?: string | undefined;
  /** For tests; defaults to the current time. */
  now?: Date | undefined;
};

/**
 * When an event happens, for cards. A live event (started, not ended) shows a LIVE badge and
 * just its hours, e.g. "LIVE 9:00 AM – 12:00 PM"; any other event shows its dates, e.g.
 * "Dec 1, 2026, 6:00 PM – 8:00 PM". The full date range stays in the hover text and the popup.
 */
export default function EventWhen({ event, className = "", now = new Date() }: EventWhenProps) {
  const fullRange = formatEventDateRange(event.start, event.end, now);

  if (!isLive(event, now)) return <div className={`truncate ${className}`}>{fullRange}</div>;

  return (
    <div className={`flex items-center gap-2 min-w-0 ${className}`} title={fullRange}>
      <span className="inline-flex items-center gap-1 shrink-0 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" aria-hidden />
        Live
      </span>
      <span className="truncate">{formatEventHours(event.start, event.end)}</span>
    </div>
  );
}
