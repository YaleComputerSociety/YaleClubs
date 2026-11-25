import {
  dateWindow,
  DEFAULT_PAGE_STATE,
  EventPageState,
  pageStateToQuery,
  queryToPageState,
  DEFAULT_FILTERS,
  eventTypesIn,
  filterEvents,
  sortEvents,
  hasEnded,
  eventEndTime,
} from "@/lib/eventFilters";

// Wednesday, Nov 11 2026, 3:00 PM local time
const now = new Date(2026, 10, 11, 15, 0);
const at = (day: number, hour = 12) => new Date(2026, 10, day, hour, 0);

const ev = (name: string, start: Date, extra: Record<string, unknown> = {}) => ({ name, start, ...extra }) as any;

const events = [
  ev("Today talk", at(11, 18), {
    source: "yaleconnect",
    eventType: "Lecture, Talk, or Panel",
    locationType: "On-Campus",
  }),
  ev("Friday social", at(13, 20), { source: "yaleconnect", eventType: "Social", locationType: "Off-Campus" }),
  ev("Saturday game", at(14), { source: "yaleclubs" }),
  ev("Sunday webinar", at(15), {
    source: "yaleconnect",
    eventType: "Lecture, Talk, or Panel",
    locationType: "Virtual",
  }),
  ev("Next week meeting", at(18), {}), // older YaleClubs event with no source field
  ev("December show", new Date(2026, 11, 20, 19, 0), { source: "yaleconnect", eventType: "Performance" }),
];
const names = (list: any[]) => list.map((e) => e.name);

describe("dateWindow", () => {
  it("covers today, the rest of this week, and the weekend", () => {
    expect(dateWindow("today", now)).toEqual([at(11, 0), at(12, 0)]);
    expect(dateWindow("week", now)).toEqual([at(11, 0), at(16, 0)]); // through Sunday
    expect(dateWindow("weekend", now)).toEqual([at(14, 0), at(16, 0)]); // Sat + Sun
    expect(dateWindow("any", now)).toBeNull();
  });

  it("treats Sunday as part of the current weekend and week", () => {
    const sunday = at(15, 10);
    expect(dateWindow("weekend", sunday)).toEqual([at(15, 0), at(16, 0)]);
    expect(dateWindow("week", sunday)).toEqual([at(15, 0), at(16, 0)]);
  });
});

describe("filterEvents", () => {
  const f = (overrides: Partial<typeof DEFAULT_FILTERS>) =>
    names(filterEvents(events, { ...DEFAULT_FILTERS, ...overrides }, now));

  it("returns everything with default filters", () => {
    expect(f({})).toHaveLength(events.length);
  });

  it("filters by date", () => {
    expect(f({ date: "today" })).toEqual(["Today talk"]);
    expect(f({ date: "weekend" })).toEqual(["Saturday game", "Sunday webinar"]);
    expect(f({ date: "week" })).toEqual(["Today talk", "Friday social", "Saturday game", "Sunday webinar"]);
    expect(f({ date: "month" })).not.toContain("December show");
  });

  it("filters by source, treating events without one as YaleClubs", () => {
    expect(f({ source: "yaleclubs" })).toEqual(["Saturday game", "Next week meeting"]);
    expect(f({ source: "yaleconnect" })).toHaveLength(4);
  });

  it("filters by where and type, combined with other filters", () => {
    expect(f({ where: ["Virtual", "Off-Campus"] })).toEqual(["Friday social", "Sunday webinar"]);
    expect(f({ eventTypes: ["Lecture, Talk, or Panel"] })).toEqual(["Today talk", "Sunday webinar"]);
    expect(f({ eventTypes: ["Lecture, Talk, or Panel"], date: "weekend" })).toEqual(["Sunday webinar"]);
  });
});

describe("sortEvents", () => {
  const sample = [
    ev("b", at(14), { createdAt: at(1) }),
    ev("A", at(12), { createdAt: at(3) }),
    ev("c", at(13), { createdAt: at(2) }),
  ];

  it("sorts upcoming events", () => {
    expect(names(sortEvents(sample, "soonest"))).toEqual(["A", "c", "b"]);
    expect(names(sortEvents(sample, "latest"))).toEqual(["b", "c", "A"]);
    expect(names(sortEvents(sample, "recent"))).toEqual(["A", "c", "b"]);
    expect(names(sortEvents(sample, "name"))).toEqual(["A", "b", "c"]);
  });

  it("shows the most recent past events first by default", () => {
    expect(names(sortEvents(sample, "soonest", true))).toEqual(["b", "c", "A"]);
    expect(names(sortEvents(sample, "latest", true))).toEqual(["A", "c", "b"]);
  });

  it("does not modify the input", () => {
    const copy = [...sample];
    sortEvents(sample, "name");
    expect(sample).toEqual(copy);
  });
});

it("lists distinct event types", () => {
  expect(eventTypesIn(events)).toEqual(["Lecture, Talk, or Panel", "Performance", "Social"]);
});

describe("saving filters in the page address", () => {
  it("leaves the address clean when nothing is filtered", () => {
    expect(pageStateToQuery(DEFAULT_PAGE_STATE)).toBe("");
    expect(queryToPageState("")).toEqual(DEFAULT_PAGE_STATE);
  });

  it("round-trips every control, including names with commas and spaces", () => {
    const state: EventPageState = {
      search: "trivia night",
      sort: "name",
      date: "week",
      source: "yaleconnect",
      where: ["On campus", "Virtual"],
      types: ["Social", "Lecture, Talk, or Panel"],
      clubs: ["Yale Postgraduate Association (YPGA)", "Dwight Hall"],
      tags: ["Free Food"],
    };
    const query = pageStateToQuery(state);
    expect(query).toContain("date=week");
    expect(query).toContain("type=Lecture%2C+Talk%2C+or+Panel");
    expect(queryToPageState(query)).toEqual(state);
  });

  it("ignores invalid values from a hand-edited address", () => {
    expect(queryToPageState("?sort=bogus&date=yesterday&source=x&where=Mars&type=Social")).toEqual({
      ...DEFAULT_PAGE_STATE,
      types: ["Social"],
    });
  });
});

describe("ongoing and ended events", () => {
  it("counts an event as ended only after its end time", () => {
    expect(hasEnded({ start: at(1), end: at(20) }, now)).toBe(false); // started, still running
    expect(hasEnded({ start: at(10), end: at(10, 13) }, now)).toBe(true);
    expect(hasEnded({ start: at(11, 14), end: at(11, 16) }, now)).toBe(false); // in progress now
    expect(hasEnded({ start: at(12) }, now)).toBe(false);
  });

  it("falls back to the start time without a usable end", () => {
    expect(hasEnded({ start: at(11, 14) }, now)).toBe(true);
    expect(eventEndTime({ start: at(5), end: at(4) })).toBe(at(5).getTime()); // end before start
    expect(eventEndTime({ start: at(5), end: "not a date" })).toBe(at(5).getTime());
  });

  it("includes ongoing events in date windows they overlap", () => {
    const series = ev("Sep-Dec series", new Date(2026, 8, 6, 19), { end: new Date(2026, 11, 6, 20) });
    const finished = ev("Finished last week", at(2), { end: at(4) });
    const later = ev("Starts next month", new Date(2026, 11, 5), { end: new Date(2026, 11, 9) });
    const list = [series, finished, later];
    const f = (date: any) => names(filterEvents(list, { ...DEFAULT_FILTERS, date }, now));
    expect(f("today")).toEqual(["Sep-Dec series"]);
    expect(f("week")).toEqual(["Sep-Dec series"]);
    expect(f("month")).toEqual(["Sep-Dec series", "Starts next month"]);
  });
});
