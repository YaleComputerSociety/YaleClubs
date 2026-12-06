import React, { useEffect, useState } from "react";
import { Compass, Sparkles, Utensils, type LucideIcon } from "lucide-react";
import { IClub } from "@/lib/models/Club";
import { IEvent, Tag } from "@/lib/models/Event";
import Trie from "@/components/search/Trie";
import SearchBar from "@/components/search/SearchBar";

/** The filters under the search bar: All, or events with one tag. */
const FILTERS: { tag: Tag | null; label: string; Icon: LucideIcon }[] = [
  { tag: null, label: "All", Icon: Compass },
  { tag: Tag.FreeFood, label: "Free Food", Icon: Utensils },
  { tag: Tag.Showcase, label: "Showcase", Icon: Sparkles },
];

interface SearchControlProps {
  clubsForFilter: IClub[];
  events: IEvent[];
  setCurrentUpcomingEvents: React.Dispatch<React.SetStateAction<IEvent[]>>;
  setCurrentPastEvents: React.Dispatch<React.SetStateAction<IEvent[]>>;
  /** Controlled query, so the page can share it with the header search. Uncontrolled when omitted. */
  searchQuery?: string;
  setSearchQuery?: React.Dispatch<React.SetStateAction<string>>;
  /** Receives the search row so the page can tell when it scrolls under the header. */
  searchRowRef?: React.Ref<HTMLDivElement>;
  /** Leave ⌘K to another search (the page's palette once this bar is off screen). */
  disableShortcut?: boolean;
  /** "I'm feeling lucky": open a random upcoming event. */
  onLucky: () => void;
}

const SearchControlEvent = ({
  events,
  clubsForFilter,
  setCurrentUpcomingEvents,
  setCurrentPastEvents,
  searchQuery: controlledQuery,
  setSearchQuery: setControlledQuery,
  searchRowRef,
  disableShortcut = false,
  onLucky,
}: SearchControlProps) => {
  const [ownQuery, setOwnQuery] = useState("");
  const searchQuery = controlledQuery ?? ownQuery;
  const setSearchQuery = setControlledQuery ?? setOwnQuery;
  const [selectedTag, setSelectedTag] = useState<Tag | null>(null);
  const [trie, setTrie] = useState<Trie | null>(null);
  const [, setIsSearching] = useState(false);

  // Search covers event names, club names, and club aliases.
  useEffect(() => {
    const newTrie = new Trie();
    events.forEach((event) => newTrie.insert(event.name, event.name));
    clubsForFilter.forEach((club) => {
      if (typeof club.name === "string") {
        const clubNameLower = club.name.toLowerCase().trim();
        newTrie.insert(clubNameLower, clubNameLower);
      }
      club.aliases?.forEach((alias) => {
        if (typeof alias === "string") newTrie.insert(alias, alias);
      });
    });
    setTrie(newTrie);
  }, [events, clubsForFilter]);

  // Filter events by the search query and the selected tag
  useEffect(() => {
    if (!trie || events.length === 0) return;

    setIsSearching(true);
    const now = new Date();
    // Filter by search query
    let filteredBySearch = events;
    if (searchQuery.trim() !== "") {
      const queryWords = searchQuery
        .toLowerCase()
        .split(" ")
        .filter((word) => word.trim() !== "");

      let matchingNames = trie.getWordsWithPrefixes(queryWords, [
        ...events.map((event) => event.name).filter((name): name is string => name !== undefined),
        ...clubsForFilter.map((club) => club.name).filter((name): name is string => name !== undefined),
        ...clubsForFilter
          .flatMap((club) => club?.aliases ?? [])
          .filter((alias): alias is string => alias !== undefined),
      ]);

      matchingNames = matchingNames
        .filter((name) => name !== undefined && name !== null)
        .map((name) => name.toLowerCase());

      filteredBySearch = events.filter((event) => {
        const eventNameMatch = matchingNames.includes(event.name.toLowerCase().trim());
        const clubNameMatch = event.clubs?.some((clubName) => {
          // Check direct club name match
          if (matchingNames.includes(clubName.toLowerCase().trim())) return true;

          // Check aliases for each club
          const club = clubsForFilter.find((c) => c.name === clubName);
          return club?.aliases?.some((alias) => matchingNames.includes(alias.toLowerCase().trim())) || false;
        });
        return eventNameMatch || clubNameMatch;
      });
    }

    const filteredEvents = selectedTag
      ? filteredBySearch.filter((event) => event.tags?.includes(selectedTag))
      : filteredBySearch;

    // Split filtered events into upcoming and past
    const upcoming = filteredEvents
      .filter((event) => new Date(event.start) >= now)
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

    const past = filteredEvents
      .filter((event) => new Date(event.start) < now)
      .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());

    setCurrentUpcomingEvents(upcoming);
    setCurrentPastEvents(past);
    setIsSearching(false);
  }, [searchQuery, selectedTag, trie, setCurrentUpcomingEvents, setCurrentPastEvents, events, clubsForFilter]);

  return (
    <div className="events-search-controls">
      <div ref={searchRowRef} className="search-control flex flex-wrap items-center w-full">
        <SearchBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          disableShortcut={disableShortcut}
          placeholder="Search events"
          label="Search events"
        />
        <div className="search-actions">
          <button className="lucky" disabled={events.length === 0} onClick={onLucky}>
            I&apos;m feeling lucky
          </button>
        </div>
      </div>
      <div className="events-filters" role="group" aria-label="Filter events">
        {FILTERS.map(({ tag, label, Icon }) => (
          <button
            key={label}
            type="button"
            className="events-filter"
            aria-pressed={selectedTag === tag}
            onClick={() => setSelectedTag(tag)}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default SearchControlEvent;
