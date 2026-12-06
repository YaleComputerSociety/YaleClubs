import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import SearchBar from "@/components/search/SearchBar";
import SearchPalette from "@/components/search/SearchPalette";
import { useScrolledSearch } from "@/components/search/useScrolledSearch";

// jsdom has neither IntersectionObserver nor modal dialogs; stand in for both.
let reportIntersection: (visible: boolean) => void = () => {};
beforeAll(() => {
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      reportIntersection = (visible) => callback([{ isIntersecting: visible }]);
    }
    observe() {}
    disconnect() {}
  };
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

function Page() {
  const [query, setQuery] = useState("");
  const { searchRowRef, mainSearchVisible, setOverlayQuery, paletteOpen, setPaletteOpen } = useScrolledSearch({
    setQuery,
    getResults: () => null,
  });
  return (
    <>
      <header className="nav">
        <SearchBar
          collapsible
          concealed={mainSearchVisible}
          disableShortcut={mainSearchVisible}
          searchQuery={query}
          setSearchQuery={setOverlayQuery}
          placeholder="Search Events"
          label="Search events"
        />
      </header>
      <SearchPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        query={query}
        onQueryChange={setOverlayQuery}
        placeholder="Search Events"
        label="Search events"
      />
      <div ref={searchRowRef}>
        <SearchBar searchQuery={query} setSearchQuery={setQuery} disableShortcut={!mainSearchVisible} />
      </div>
      <output data-testid="query">{query}</output>
    </>
  );
}

const pressCmdK = () => fireEvent.keyDown(document, { key: "k", metaKey: true });

describe("search once the in-page bar scrolls away", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
  });

  it("hides the header search toggle until the in-page search scrolls under the header", () => {
    const { container } = render(<Page />);
    const headerSearch = container.querySelector(".header-search")!;
    expect(headerSearch).toHaveClass("concealed");
    act(() => reportIntersection(false));
    expect(headerSearch).not.toHaveClass("concealed");
  });

  it("⌘K focuses the in-page search while it is visible", () => {
    render(<Page />);
    pressCmdK();
    expect(document.activeElement).toHaveAttribute("placeholder", "Find your community");
    expect(document.querySelector(".search-palette[open]")).toBeNull();
  });

  it("⌘K opens the centered palette on desktop once scrolled, and Esc closes it keeping the query", () => {
    render(<Page />);
    act(() => reportIntersection(false));
    pressCmdK();
    expect(document.querySelector(".search-palette[open]")).not.toBeNull();
    fireEvent.change(document.querySelector(".search-palette input")!, { target: { value: "concert" } });
    expect(screen.getByTestId("query")).toHaveTextContent("concert");
    fireEvent.keyDown(document.querySelector(".search-palette input")!, { key: "Escape" });
    expect(document.querySelector(".search-palette[open]")).toBeNull();
    expect(screen.getByTestId("query")).toHaveTextContent("concert");
  });

  it("closes the palette on a backdrop click", () => {
    render(<Page />);
    act(() => reportIntersection(false));
    pressCmdK();
    const dialog = document.querySelector(".search-palette")!;
    fireEvent.click(dialog);
    expect(document.querySelector(".search-palette[open]")).toBeNull();
  });

  it("leaves ⌘K to the mobile header search on small screens", () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    render(<Page />);
    act(() => reportIntersection(false));
    pressCmdK();
    expect(document.querySelector(".search-palette[open]")).toBeNull();
    expect(screen.getByRole("button", { name: "Close search" })).toHaveAttribute("aria-expanded", "true");
  });
});
