import React, { useCallback, useEffect, useState } from "react";

const headerHeight = () => document.querySelector(".nav")?.getBoundingClientRect().height ?? 56;

/**
 * Search controls for when the page's own search bar has scrolled under the header:
 * - `mainSearchVisible` drives the mobile header search (shown only once the bar is gone);
 * - on desktop, ⌘K / Ctrl+K opens a centered search palette instead of jumping back up;
 * - `setOverlayQuery` updates the query from either overlay and brings the results up under the header.
 */
export function useScrolledSearch({
  setQuery,
  getResults,
}: {
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  getResults: () => HTMLElement | null | undefined;
}) {
  // A callback ref, so pages that render the search bar after loading are still observed.
  const [searchRow, searchRowRef] = useState<HTMLElement | null>(null);
  const [mainSearchVisible, setMainSearchVisible] = useState(true);
  useEffect(() => {
    if (!searchRow || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setMainSearchVisible(entry.isIntersecting), {
      rootMargin: `-${Math.round(headerHeight())}px 0px 0px 0px`,
    });
    observer.observe(searchRow);
    return () => {
      observer.disconnect();
      setMainSearchVisible(true);
    };
  }, [searchRow]);

  const setOverlayQuery: React.Dispatch<React.SetStateAction<string>> = useCallback(
    (value) => {
      setQuery(value);
      const results = getResults();
      if (!results) return;
      const target = window.scrollY + results.getBoundingClientRect().top - headerHeight();
      if (window.scrollY > target) window.scrollTo({ top: target, behavior: "instant" });
    },
    [setQuery, getResults],
  );

  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    if (mainSearchVisible) return;
    const openPalette = (event: KeyboardEvent) => {
      if (window.innerWidth <= 700 || document.querySelector("dialog[open]")) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener("keydown", openPalette);
    return () => document.removeEventListener("keydown", openPalette);
  }, [mainSearchVisible]);

  return { searchRowRef, mainSearchVisible, setOverlayQuery, paletteOpen, setPaletteOpen };
}
