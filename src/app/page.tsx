"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from "@heroui/react";
import { Check } from "lucide-react";
import Catalog from "../components/catalog/Catalog";
import { IClub } from "@/lib/models/Club";
import SearchControl from "@/components/search/SearchControl";
import { useAuth } from "@/contexts/AuthContext";
import "./display.css";

const SORT_STORAGE_KEY = "yaleclubs-club-sort";
type SortMode = "recommended" | "alphabetical" | "followers";

function isSortMode(value: unknown): value is SortMode {
  return value === "recommended" || value === "alphabetical" || value === "followers";
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(true);
  const [clubs, setClubs] = useState<IClub[]>([]);

  const [sortMode, setSortMode] = useState<SortMode>("alphabetical");
  useEffect(() => {
    try {
      const savedSort = localStorage.getItem(SORT_STORAGE_KEY);
      if (isSortMode(savedSort)) setSortMode(savedSort);
    } catch {
      // Keep the default when browser storage is unavailable.
    }
  }, []);

  const changeSort = (value: unknown) => {
    if (!isSortMode(value)) return;
    if (value === "recommended" && sortMode !== "recommended") {
      setPreferenceFollowedClubs([...followedClubs]);
    }
    setSortMode(value);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, value);
    } catch {
      // Sorting still works when the browser blocks persistent storage.
    }
  };
  const [openedClubIds, setOpenedClubIds] = useState<string[]>([]);
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [currentClubs, setCurrentClubs] = useState<IClub[]>([]);
  const [followedClubs, setFollowedClubs] = useState<string[]>([]);
  const [preferenceFollowedClubs, setPreferenceFollowedClubs] = useState<string[]>([]);
  const [selectedClub, setSelectedClub] = useState<IClub | null>(null);
  const { user } = useAuth();
  const netid = user?.netid;
  useEffect(() => {
    const fetchApiMessage = async () => {
      try {
        const clubsResponse = await axios.get<IClub[]>("/api/clubs");

        setClubs(clubsResponse.data);
      } catch (error) {
        console.error("Error fetching API data:", error);
      } finally {
        setTimeout(() => setIsLoading(false), 2); // delay because setClubs is async
      }
    };

    fetchApiMessage();
  }, [setFollowedClubs, setClubs, setIsLoading]);

  useEffect(() => {
    let cancelled = false;
    setFollowedClubs([]);
    setPreferenceFollowedClubs([]);
    if (!netid) return;
    const fetchUser = async () => {
      try {
        // get /users&netid
        const response = await axios.get("/api/users", {
          params: { netid: netid },
        });

        if (cancelled) return;
        setFollowedClubs(response.data.user.followedClubs);
        setPreferenceFollowedClubs(response.data.user.followedClubs);
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 500) {
          console.error("Server error:", error);
        }
      }
    };

    fetchUser();
    return () => {
      cancelled = true;
    };
  }, [netid]);

  useEffect(() => {
    setOpenedClubIds([]);
    if (!netid) return;
    const controller = new AbortController();
    fetch("/api/analytics/recommendation-opens", { signal: controller.signal })
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error("Could not load recommendation opens")),
      )
      .then((data) => setOpenedClubIds(data.clubIds))
      .catch((error) => {
        if (error.name !== "AbortError") console.error(error);
      });
    return () => controller.abort();
  }, [netid]);

  const displayedClubs = [...currentClubs];
  if (sortMode !== "recommended") {
    displayedClubs.sort((a, b) => {
      if (sortMode === "followers") {
        const difference = (b.followers ?? 0) - (a.followers ?? 0);
        if (difference !== 0) return difference;
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
  }

  return (
    <main className="club-display discover-page flex flex-col min-h-screen">
      <div className="flex-grow">
        <SearchControl
          clubs={clubs}
          resultCount={currentClubs.length}
          openedClubIds={openedClubIds}
          setIsPersonalized={setIsPersonalized}
          setCurrentClubs={setCurrentClubs}
          setIsLoading={setIsLoading}
          followedClubs={followedClubs}
          preferenceFollowedClubs={preferenceFollowedClubs}
          setSelectedClub={setSelectedClub}
        >
          <div className="display-catalog">
            <div className="meta-row">
              <span>
                Showing {currentClubs.length} of {clubs.length} clubs
              </span>
              <div className="sort">
                <Dropdown placement="bottom-end" classNames={{ content: "club-sort-popover" }}>
                  <DropdownTrigger>
                    <button
                      className="club-sort-trigger"
                      aria-label={`Sort by: ${sortMode === "alphabetical" ? "A to Z" : sortMode === "followers" ? "Followers" : "Recommended"}`}
                    >
                      <span>
                        Sort:{" "}
                        {sortMode === "alphabetical"
                          ? "A to Z"
                          : sortMode === "followers"
                            ? "Followers"
                            : "Recommended"}
                      </span>
                      <span className="club-sort-arrow" aria-hidden="true">
                        ↓
                      </span>
                    </button>
                  </DropdownTrigger>
                  <DropdownMenu
                    aria-label="Sort clubs"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={new Set([sortMode])}
                    onAction={changeSort}
                    className="club-sort-menu"
                    itemClasses={{ base: "club-sort-option", title: "club-sort-option-title" }}
                    hideSelectedIcon
                  >
                    {[
                      { key: "recommended", label: "Recommended" },
                      { key: "alphabetical", label: "A to Z" },
                      { key: "followers", label: "Followers" },
                    ].map((option) => (
                      <DropdownItem
                        key={option.key}
                        textValue={option.label}
                        endContent={
                          <Check
                            size={15}
                            aria-hidden="true"
                            style={{ visibility: sortMode === option.key ? "visible" : "hidden" }}
                          />
                        }
                      >
                        {option.label}
                      </DropdownItem>
                    ))}
                  </DropdownMenu>
                </Dropdown>
              </div>
            </div>
            <Catalog
              clubs={displayedClubs}
              isPersonalized={isPersonalized && sortMode === "recommended"}
              isLoading={isLoading}
              followedClubs={followedClubs}
              setFollowedClubs={setFollowedClubs}
              selectedClub={selectedClub}
              setSelectedClub={setSelectedClub}
            />
          </div>
        </SearchControl>
      </div>
    </main>
  );
}
