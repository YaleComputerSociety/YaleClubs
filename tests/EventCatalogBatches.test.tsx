import { act, render, screen } from "@testing-library/react";

// The catalog only needs types from the models; keep mongoose out of jsdom.
jest.mock("@/lib/models/Event", () => ({ Tag: {} }));
jest.mock("@/lib/models/Club", () => ({}));
jest.mock("@/components/events/catalog/EventModal", () => () => null);
import Catalog from "@/components/events/catalog/Catalog";
import { IEvent } from "@/lib/models/Event";

// jsdom has no IntersectionObserver: record observers so the test can bring the sentinel into view.
let observers: { callback: (entries: { isIntersecting: boolean }[]) => void; disconnected: boolean }[] = [];
beforeEach(() => {
  observers = [];
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    record: (typeof observers)[number];
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      this.record = { callback, disconnected: false };
      observers.push(this.record);
    }
    observe() {}
    disconnect() {
      this.record.disconnected = true;
    }
  };
});
const scrollToSentinel = () =>
  act(() => observers.filter((o) => !o.disconnected).forEach((o) => o.callback([{ isIntersecting: true }])));

const makeEvents = (count: number, prefix: string) =>
  Array.from({ length: count }, (_, i) => ({
    _id: `${prefix}-${i}`,
    name: `${prefix} event ${i}`,
    clubs: ["Club"],
    start: new Date(),
    tags: [],
  })) as unknown as IEvent[];

const renderCatalog = (upcoming: IEvent[], past: IEvent[]) =>
  render(
    <Catalog
      clubs={[]}
      upcomingEvents={upcoming}
      pastEvents={past}
      featuredEvents={[]}
      isLoading={false}
      showFeatured={false}
      skeletonCount={0}
      isMobile={false}
      selectedEvent={null}
      setSelectedEvent={() => {}}
    />,
  );

const cards = () => screen.queryAllByText(/ event \d+$/);

describe("event catalog batches", () => {
  it("shows 24 upcoming events, then more as the end of the list scrolls into view", () => {
    renderCatalog(makeEvents(60, "Upcoming"), makeEvents(5, "Past"));
    expect(cards()).toHaveLength(24);
    expect(screen.queryByText("Past Events")).toBeNull();

    scrollToSentinel();
    expect(cards()).toHaveLength(48);
    scrollToSentinel();
    expect(cards()).toHaveLength(60 + 5);
    expect(screen.getByText("Past Events")).toBeInTheDocument();
  });

  it("starts over when the list changes, e.g. after a search", () => {
    const { rerender } = renderCatalog(makeEvents(60, "Upcoming"), []);
    scrollToSentinel();
    expect(cards()).toHaveLength(48);
    rerender(
      <Catalog
        clubs={[]}
        upcomingEvents={makeEvents(30, "Match")}
        pastEvents={[]}
        featuredEvents={[]}
        isLoading={false}
        showFeatured={false}
        skeletonCount={0}
        isMobile={false}
        selectedEvent={null}
        setSelectedEvent={() => {}}
      />,
    );
    expect(cards()).toHaveLength(24);
  });

  it("shows short lists in full", () => {
    renderCatalog(makeEvents(10, "Upcoming"), makeEvents(3, "Past"));
    expect(cards()).toHaveLength(13);
  });
});
