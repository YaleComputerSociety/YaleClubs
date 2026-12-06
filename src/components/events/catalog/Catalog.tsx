import { useEffect, useState } from "react";
import EventCard from "./EventCard";
import FeaturedEventCard from "./FeaturedEventCard";
import { IEvent } from "@/lib/models/Event";
import EventModal from "./EventModal";
import { IClub } from "@/lib/models/Club";
import Carousel from "./Carousel";

interface EventCatalogProps {
  clubs: IClub[];
  upcomingEvents: IEvent[];
  pastEvents: IEvent[];
  featuredEvents: IEvent[];
  isLoading: boolean;
  showFeatured: boolean;
  skeletonCount: number;
  isMobile: boolean;
}

const BATCH_SIZE = 24;

/**
 * Shows a long list in batches: the first BATCH_SIZE items, then another batch each time
 * the returned sentinel element nears the viewport. Starts over when the list changes.
 */
function useBatches<T>(items: T[]) {
  const [count, setCount] = useState(BATCH_SIZE);
  const [sentinel, sentinelRef] = useState<HTMLElement | null>(null);
  useEffect(() => setCount(BATCH_SIZE), [items]);
  useEffect(() => {
    if (!sentinel) return;
    if (typeof IntersectionObserver === "undefined") {
      setCount(Infinity);
      return;
    }
    // Re-created after every batch, so a sentinel that is still on screen loads the next one too.
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setCount((current) => current + BATCH_SIZE),
      { rootMargin: "800px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel, count]);
  const shown = items.slice(0, count);
  return { shown, done: shown.length >= items.length, sentinelRef };
}

const SkeletonCard = () => (
  <div className="bg-white/5 rounded-lg p-4 h-64 animate-pulse">
    <div className="w-full h-32 bg-gray-300/20 rounded-lg mb-4"></div>
    <div className="h-4 bg-gray-300/20 rounded w-3/4 mb-2"></div>
    <div className="h-4 bg-gray-300/20 rounded w-1/2 mb-4"></div>
    <div className="flex gap-2">
      <div className="h-6 bg-gray-300/20 rounded w-24"></div>
      <div className="h-6 bg-gray-300/20 rounded w-24"></div>
    </div>
  </div>
);

const SkeletonFeatured = () => (
  <div className="bg-white/5 rounded-lg p-6 h-96 animate-pulse">
    <div className="w-full h-48 bg-gray-300/20 rounded-lg mb-4"></div>
    <div className="h-6 bg-gray-300/20 rounded w-3/4 mb-3"></div>
    <div className="h-4 bg-gray-300/20 rounded w-1/2 mb-4"></div>
    <div className="flex gap-3">
      <div className="h-8 bg-gray-300/20 rounded w-32"></div>
      <div className="h-8 bg-gray-300/20 rounded w-32"></div>
    </div>
  </div>
);

const Catalog = ({
  upcomingEvents,
  pastEvents,
  featuredEvents,
  clubs,
  isLoading,
  showFeatured,
  skeletonCount,
  isMobile,
}: EventCatalogProps) => {
  const [selectedEvent, setSelectedEvent] = useState<IEvent | null>(null);
  const upcoming = useBatches(upcomingEvents);
  const past = useBatches(pastEvents);

  const handleClickEvent = (event: IEvent) => setSelectedEvent(event);
  const handleCloseModal = () => setSelectedEvent(null);

  if (isLoading) {
    return (
      <div className="events-catalog">
        <div className="flex flex-col gap-8">
          {showFeatured && (
            <div className="w-full">
              <SkeletonFeatured />
            </div>
          )}
          <div>
            <h2 className="events-section-title">Upcoming Events</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[...Array(skeletonCount)].map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          </div>
          <div>
            <h2 className="events-section-title">Past Events</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[...Array(skeletonCount)].map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="events-catalog">
      <div className="flex flex-col gap-8">
        {upcomingEvents.length > 0 ? (
          <>
            {showFeatured && !isMobile && (
              <Carousel items={featuredEvents} ItemComponent={FeaturedEventCard} onItemClick={handleClickEvent} />
            )}

            <div>
              <h2 className="events-section-title">Upcoming Events</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {upcoming.shown.map((event) => (
                  <EventCard key={event._id.toString()} event={event} onClick={() => handleClickEvent(event)} />
                ))}
              </div>
              {!upcoming.done && <div ref={upcoming.sentinelRef} aria-hidden="true" />}
            </div>
          </>
        ) : (
          <div>
            <h2 className="events-section-title">Upcoming Events</h2>
            <p className="events-empty-message">
              No upcoming events found -- if you are a club officer, click the{" "}
              <a href="/CreateUpdateEvent">Create Event</a> button!
            </p>
          </div>
        )}

        {/* Past events come after every upcoming one, so wait until those have all loaded. */}
        {!upcoming.done ? null : pastEvents.length > 0 ? (
          <div>
            <h2 className="events-section-title">Past Events</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 opacity-60">
              {past.shown.map((event) => (
                <EventCard key={event._id.toString()} event={event} onClick={() => handleClickEvent(event)} />
              ))}
            </div>
            {!past.done && <div ref={past.sentinelRef} aria-hidden="true" />}
          </div>
        ) : (
          <div>
            <h2 className="events-section-title">Past Events</h2>

            <p className="events-empty-message">No past events found.</p>
          </div>
        )}

        {selectedEvent && (
          <EventModal
            associatedClubLeaders={clubs
              .filter((club) => selectedEvent.clubs?.includes(club.name))
              .flatMap((club) => club.leaders)}
            event={selectedEvent}
            onClose={handleCloseModal}
            associatedClubs={clubs.filter((club) => selectedEvent.clubs?.includes(club.name))}
          />
        )}
      </div>
    </div>
  );
};

export default Catalog;
