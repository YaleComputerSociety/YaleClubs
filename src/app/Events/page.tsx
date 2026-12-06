"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext";

import BackToTop from "@/components/BackToTop";
import { HeaderSlot } from "@/components/catalog/HeaderSlots";
import SignInRequired from "@/components/SignInRequired";
import "@/app/display.css";
import "./events-top.css";
import SearchControlEvent from "@/components/events/catalog/SearchControlEvents";
import SearchBar from "@/components/search/SearchBar";
import SearchPalette from "@/components/search/SearchPalette";
import { useScrolledSearch } from "@/components/search/useScrolledSearch";
import Catalog from "@/components/events/catalog/Catalog";
import EventsResultsBar, { EventSort } from "@/components/events/catalog/EventsResultsBar";
import EventFilters from "@/components/events/catalog/EventFilters";

import { IEvent, Tag } from "@/lib/models/Event";
import { IClub } from "@/lib/models/Club";

const useSkeletonCount = () => {
  const [skeletonCount, setSkeletonCount] = useState(8);

  useEffect(() => {
    const calculateSkeletons = () => {
      const containerWidth = window.innerWidth - 40;
      let itemsPerRow;
      if (containerWidth < 640) itemsPerRow = 1;
      else if (containerWidth < 768) itemsPerRow = 2;
      else if (containerWidth < 1024) itemsPerRow = 3;
      else itemsPerRow = 4;

      const itemHeight = 256;
      const viewportHeight = window.innerHeight;
      const rowsThatFit = Math.ceil(viewportHeight / itemHeight);
      const rowsToShow = rowsThatFit + 1;

      setSkeletonCount(itemsPerRow * rowsToShow);
    };

    calculateSkeletons();
    window.addEventListener("resize", calculateSkeletons);
    return () => window.removeEventListener("resize", calculateSkeletons);
  }, []);

  return skeletonCount;
};

function getRandomThree(array: IEvent[]) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 3);
}

export default function EventsPage() {
  const [events, setEvents] = useState<IEvent[]>([]);
  const [clubs, setClubs] = useState<IClub[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const [currentUpcomingEvents, setCurrentUpcomingEvents] = useState<IEvent[]>([]);
  const [currentPastEvents, setCurrentPastEvents] = useState<IEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [featuredEvents, setFeaturedEvents] = useState<IEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<IEvent | null>(null);
  // Search and filters give upcoming events soonest first and past events latest first; A to Z re-sorts both.
  const [sort, setSort] = useState<EventSort>("soonest");
  const [selectedTag, setSelectedTag] = useState<Tag | null>(null);
  const [sortedUpcoming, sortedPast] = useMemo(() => {
    if (sort !== "alphabetical") return [currentUpcomingEvents, currentPastEvents];
    const byName = (a: IEvent, b: IEvent) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    return [[...currentUpcomingEvents].sort(byName), [...currentPastEvents].sort(byName)];
  }, [sort, currentUpcomingEvents, currentPastEvents]);
  const { isLoggedIn } = useAuth();
  const skeletonCount = useSkeletonCount();

  // Shared with the header search (mobile) and ⌘K palette (desktop) once the in-page search scrolls away.
  const [searchQuery, setSearchQuery] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const { searchRowRef, mainSearchVisible, setOverlayQuery, paletteOpen, setPaletteOpen } = useScrolledSearch({
    setQuery: setSearchQuery,
    getResults: useCallback(() => resultsRef.current, []),
  });

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);

    // Set the initial value
    updateIsMobile();

    // Add event listener for changes
    mediaQuery.addEventListener("change", updateIsMobile);

    return () => mediaQuery.removeEventListener("change", updateIsMobile);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsInitialLoading(true);
        setError(null);
        const [eventsResponse, clubsResponse] = await Promise.all([
          axios.get<IEvent[]>("/api/events/", {
            headers: {
              "Content-Type": "application/json",
            },
          }),
          axios.get<IClub[]>("/api/clubs"),
        ]);

        const yaleCollegeClubs = clubsResponse.data
          .filter((club) => club.school === "Yale College")
          .sort((a, b) => a.name.localeCompare(b.name));

        setEvents(eventsResponse.data);
        setClubs(yaleCollegeClubs);

        // Split and sort events
        const now = new Date();
        const upcoming = eventsResponse.data
          .filter((event) => new Date(event.start) >= now)
          .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

        const past = eventsResponse.data
          .filter((event) => new Date(event.start) < now)
          .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());

        setCurrentUpcomingEvents(upcoming);
        setCurrentPastEvents(past);
        setFeaturedEvents(getRandomThree(upcoming));
      } catch (error) {
        console.error("Error fetching data:", error);
        setError("Failed to load events. Please try reloading the page.");
      } finally {
        setIsInitialLoading(false);
      }
    };

    // Events are only served to signed-in users; skip the request (and its 401) until then.
    if (isLoggedIn) fetchData();
  }, [isLoggedIn]);

  if (!isLoggedIn) {
    return (
      <SignInRequired
        title="Sign in to see events"
        description="Discover and join events happening around campus. Events are only visible to Yale students."
      />
    );
  }

  return (
    <>
      <main className="club-display events-page flex flex-col min-h-screen bg-white">
        <HeaderSlot name="actions">
          <SearchBar
            collapsible
            concealed={mainSearchVisible}
            disableShortcut={mainSearchVisible}
            searchQuery={searchQuery}
            setSearchQuery={setOverlayQuery}
            placeholder="Search Events"
            label="Search events"
          />
        </HeaderSlot>
        <SearchPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          query={searchQuery}
          onQueryChange={setOverlayQuery}
          placeholder="Search Events"
          label="Search events"
        />
        <div className="flex-grow">
          <div className="flex flex-col w-full px-5 md:px-20">
            <section className="events-top" aria-label="Find events">
              <div className="browse-intro">
                <h1>Events</h1>
                <p>Finding upcoming campus events has never been easier</p>
              </div>
              <SearchControlEvent
                clubsForFilter={clubs}
                events={events}
                setCurrentUpcomingEvents={setCurrentUpcomingEvents}
                setCurrentPastEvents={setCurrentPastEvents}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                searchRowRef={searchRowRef}
                disableShortcut={!mainSearchVisible}
                selectedTag={selectedTag}
                onLucky={() => {
                  const now = Date.now();
                  const upcoming = events.filter((event) => new Date(event.start).getTime() >= now);
                  const candidates = upcoming.length ? upcoming : events;
                  if (candidates.length) setSelectedEvent(candidates[Math.floor(Math.random() * candidates.length)]);
                }}
              />
            </section>

            {error && <div className="w-full p-4 mb-4 text-red-700 bg-red-100 rounded-lg">{error}</div>}

            <div ref={resultsRef} className="w-full">
              <Catalog
                clubs={clubs}
                featuredEvents={featuredEvents}
                upcomingEvents={sortedUpcoming}
                pastEvents={sortedPast}
                isLoading={isInitialLoading}
                showFeatured={currentUpcomingEvents.length + currentPastEvents.length === events.length}
                skeletonCount={skeletonCount}
                isMobile={isMobile}
                selectedEvent={selectedEvent}
                setSelectedEvent={setSelectedEvent}
                upcomingControls={
                  <>
                    <EventFilters selectedTag={selectedTag} setSelectedTag={setSelectedTag} />
                    <EventsResultsBar
                      shown={currentUpcomingEvents.length + currentPastEvents.length}
                      total={events.length}
                      sort={sort}
                      setSort={setSort}
                    />
                  </>
                }
              />
            </div>
          </div>
        </div>
        <BackToTop />
      </main>
    </>
  );
}
