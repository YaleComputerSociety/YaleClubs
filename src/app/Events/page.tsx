"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { casSignInHref } from "@/lib/devLogin";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchControlEvent from "@/components/events/catalog/SearchControlEvents";
import Catalog from "@/components/events/catalog/Catalog";

import { MdLockOutline } from "react-icons/md";

import { IEvent } from "@/lib/models/Event";
import { hasEnded, pickFeaturedEvents } from "@/lib/eventFilters";
import { IClub } from "@/lib/models/Club";
import CreateEventButton from "@/components/events/update/CreateEventButton";
import ClubModal from "@/components/catalog/ClubModal";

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

export default function EventsPage() {
  const [events, setEvents] = useState<IEvent[]>([]);
  const [clubs, setClubs] = useState<IClub[]>([]);
  // Every club, not just Yale College ones, so any host club's name can open its info.
  const [allClubs, setAllClubs] = useState<IClub[]>([]);
  const [selectedClub, setSelectedClub] = useState<IClub | null>(null);
  const [followedClubs, setFollowedClubs] = useState<string[]>([]);
  // Clubs followed when the page loaded, so a club's follower count updates correctly.
  const [initialFollowedClubs, setInitialFollowedClubs] = useState<string[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const [currentUpcomingEvents, setCurrentUpcomingEvents] = useState<IEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [featuredEvents, setFeaturedEvents] = useState<IEvent[]>([]);
  const { isLoggedIn, user } = useAuth();
  const netid = user?.netid;

  // Which clubs the user follows, for the Follow button in a club's popup.
  useEffect(() => {
    if (!netid) return;
    axios
      .get("/api/users", { params: { netid } })
      .then((response) => {
        const followed: string[] = response.data?.user?.followedClubs ?? [];
        setFollowedClubs(followed);
        setInitialFollowedClubs(followed);
      })
      .catch((error) => console.error("Error fetching followed clubs:", error));
  }, [netid]);
  const pathname = usePathname();
  const skeletonCount = useSkeletonCount();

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
          // Only events that are still on: ended ones stay in the database but not on this page.
          axios.get<IEvent[]>("/api/events/?current=true", {
            headers: {
              "Content-Type": "application/json",
            },
          }),
          axios.get<IClub[]>("/api/clubs"),
        ]);

        const yaleCollegeClubs = clubsResponse.data
          .filter((club) => club.school === "Yale College")
          .sort((a, b) => a.name.localeCompare(b.name));

        // Drop anything that ended since the last sync marked it (the sync runs once a day).
        const now = new Date();
        const upcoming = eventsResponse.data
          .filter((event) => !hasEnded(event, now))
          .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

        setEvents(upcoming);
        setClubs(yaleCollegeClubs);
        setAllClubs(clubsResponse.data);
        setCurrentUpcomingEvents(upcoming);
        // Three at random from events in the next 30 days.
        setFeaturedEvents(pickFeaturedEvents(upcoming, now));
      } catch (error) {
        console.error("Error fetching data:", error);
        setError("Failed to load events. Please try reloading the page.");
      } finally {
        setIsInitialLoading(false);
      }
    };

    fetchData();
  }, []);

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen">
        {/* <Header /> */}
        <main className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] px-4">
          <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-lg">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-3 bg-violet-100 rounded-full">
                <MdLockOutline className="w-8 h-8 text-violet-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Welcome to YaleClubs Events</h1>
              <p className="text-lg text-gray-600">Discover and join exciting events happening around our campus</p>
            </div>
            <div className="p-4 rounded-md text-center">
              <p className="text-gray-700">
                Please{" "}
                <a
                  href={casSignInHref(pathname)}
                  className="inline-flex items-center font-semibold text-violet-600 hover:text-violet-500 transition-colors"
                >
                  log in
                  <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                  </svg>
                </a>{" "}
                to view and participate in events
              </p>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <>
      <main className="flex flex-col min-h-screen">
        <Header />
        <div className="flex-grow">
          <div className="flex flex-col w-full px-5 md:px-20">
            <div className="mt-20 md:mt-24"></div>

            <div className="flex flex-col md:flex-row items-center justify-between w-full gap-4 md:gap-0">
              <div className="flex-1 text-center md:text-left w-full">
                <h1 className="text-3xl font-bold text-black">Discover Events</h1>
                <h2 className="text-xl mb-0 md:mb-4">Finding Upcoming Campus Events has Never Been Easier.</h2>
              </div>
              <div className="flex items-center mb-4 md:mb-0">
                <CreateEventButton />
              </div>
            </div>

            <div className="flex flex-col md:flex-row lg:flex-row items-center justify-between mb-0 md:mb-6">
              <SearchControlEvent
                clubsForFilter={clubs}
                events={events}
                setCurrentUpcomingEvents={setCurrentUpcomingEvents}
              />
            </div>

            {error && <div className="w-full p-4 mb-4 text-red-700 bg-red-100 rounded-lg">{error}</div>}

            <div className="w-full">
              <Catalog
                clubs={allClubs}
                onClubClick={setSelectedClub}
                featuredEvents={featuredEvents}
                upcomingEvents={currentUpcomingEvents}
                isLoading={isInitialLoading}
                showFeatured={currentUpcomingEvents.length === events.length}
                skeletonCount={skeletonCount}
                isMobile={isMobile}
              />
              {selectedClub && (
                <ClubModal
                  club={selectedClub}
                  onClose={() => setSelectedClub(null)}
                  followedClubs={followedClubs}
                  setFollowedClubs={setFollowedClubs}
                  initialFollowing={initialFollowedClubs.includes(selectedClub._id.toString())}
                />
              )}
            </div>
          </div>
        </div>
        <Footer />
      </main>
    </>
  );
}
