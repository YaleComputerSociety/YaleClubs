import { render, screen } from "@testing-library/react";
import EventWhen from "@/components/events/EventWhen";
import { currentSession, isLive, meetingDaysFromTitle } from "@/lib/eventFilters";
import { zonedDate } from "@/lib/eventTime";

// Times are New Haven times, whatever time zone the tests run in. Dec 5, 2026 is a Saturday.
const et = (month: number, day: number, hour: number, minute = 0, year = 2026) =>
  zonedDate(year, month, day, hour, minute);
const dec = (day: number, hour: number, minute = 0) => et(12, day, hour, minute);

// New Haven Greenspace Volunteering: Aug 29, 9:00 AM – Dec 19, 12:00 PM
const greenspace = { name: "New Haven Greenspace Volunteering", start: et(8, 29, 9), end: dec(19, 12) };
// Uncle Vanya: a run of nights, Dec 3 – Dec 6, 8:00 – 10:00 PM
const uncleVanya = { name: "Uncle Vanya", start: dec(3, 20), end: dec(6, 22) };
// The Towers at Towers Lane: same start and end time, 1:00 PM – 1:00 PM
const towers = { name: "The Towers at Towers Lane", start: et(9, 12, 13), end: dec(12, 13) };

describe("EventWhen for events over several days", () => {
  it("shows LIVE and the hours during today's session", () => {
    render(<EventWhen event={greenspace} now={dec(5, 10, 30)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("shows today's date and hours before today's session", () => {
    render(<EventWhen event={greenspace} now={dec(5, 7)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Today, Dec 5, 9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("moves to tomorrow once today's session has ended", () => {
    render(<EventWhen event={greenspace} now={dec(5, 13)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Tomorrow, Dec 6, 9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("is not live in the morning for an evening run (Uncle Vanya at 10:47 AM)", () => {
    render(<EventWhen event={uncleVanya} now={dec(5, 10, 47)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Today, Dec 5, 8:00 PM – 10:00 PM")).toBeInTheDocument();
  });

  it("is live for an evening run during the show", () => {
    render(<EventWhen event={uncleVanya} now={dec(5, 21)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("8:00 PM – 10:00 PM")).toBeInTheDocument();
  });

  it("never shows LIVE when start and end are the same time, just the date and start", () => {
    render(<EventWhen event={towers} now={dec(5, 10, 46)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Today, Dec 5, 1:00 PM")).toBeInTheDocument();
  });

  it("moves a same-time event to tomorrow once its start time passes", () => {
    render(<EventWhen event={towers} now={dec(5, 13, 1)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Tomorrow, Dec 6, 1:00 PM")).toBeInTheDocument();
  });

  it("keeps the full dates in the hover text", () => {
    render(<EventWhen event={greenspace} now={dec(5, 13)} />);
    expect(screen.getByTitle("Aug 29, 9:00 AM – Dec 19, 12:00 PM")).toBeInTheDocument();
  });

  it("only counts the days a title names", () => {
    // "Practicing the Buddhist Path (Sundays)": Sep 6, 7:00 PM – Dec 7, 8:00 PM
    const buddhist = { name: "Practicing the Buddhist Path (Sundays)", start: et(9, 6, 19), end: dec(7, 20) };
    render(<EventWhen event={buddhist} now={dec(1, 12)} />); // Tuesday Dec 1
    expect(screen.getByText("Sun, Dec 6, 7:00 PM – 8:00 PM")).toBeInTheDocument();
  });
});

describe("EventWhen for one-day events", () => {
  it("shows LIVE and the hours while it's happening", () => {
    render(<EventWhen event={{ start: dec(5, 10), end: dec(5, 11) }} now={dec(5, 10, 30)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("10:00 AM – 11:00 AM")).toBeInTheDocument();
  });

  it("shows its date and time before it starts", () => {
    render(<EventWhen event={{ start: dec(8, 18), end: dec(8, 20) }} now={dec(5, 10)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Dec 8, 2026, 6:00 PM – 8:00 PM")).toBeInTheDocument();
  });

  it("is not live later the same day before it starts", () => {
    render(<EventWhen event={{ start: dec(5, 20), end: dec(5, 22) }} now={dec(5, 10, 47)} />);
    expect(screen.queryByText("Live")).toBeNull();
  });
});

describe("currentSession", () => {
  it("handles sessions that run past midnight", () => {
    // 7:00 PM – 1:00 AM nightly, Nov 1 – Dec 20
    const lateNight = { start: et(11, 1, 19), end: dec(20, 1) };
    expect(currentSession(lateNight, dec(6, 0, 30))).toMatchObject({ start: dec(5, 19), end: dec(6, 1), live: true });
    expect(currentSession(lateNight, dec(6, 2))).toMatchObject({ start: dec(6, 19), end: dec(7, 1), live: false });
  });

  it("ends with the last session", () => {
    expect(currentSession(greenspace, dec(19, 10))?.live).toBe(true);
    expect(currentSession(greenspace, dec(19, 12, 30))).toBeNull();
  });

  it("is null before a series starts and for one-day events", () => {
    expect(currentSession(greenspace, et(8, 1, 9))).toBeNull();
    expect(currentSession({ start: dec(5, 10), end: dec(5, 11) }, dec(5, 10, 30))).toBeNull();
  });
});

describe("meetingDaysFromTitle", () => {
  it("reads plural days and every/each/on", () => {
    expect(meetingDaysFromTitle("Practicing the Buddhist Path (Sundays)")).toEqual(new Set([0]));
    expect(meetingDaysFromTitle("Office Hours: Tuesdays & Thursdays")).toEqual(new Set([2, 4]));
    expect(meetingDaysFromTitle("Run Club, every Saturday")).toEqual(new Set([6]));
  });

  it("ignores a single day name", () => {
    expect(meetingDaysFromTitle("Sunday Brunch Social")).toBeNull();
    expect(meetingDaysFromTitle("New Haven Greenspace Volunteering")).toBeNull();
  });
});

describe("isLive", () => {
  it("is true only between start and end", () => {
    expect(isLive({ start: dec(5, 10), end: dec(5, 11) }, dec(5, 10, 30))).toBe(true);
    expect(isLive({ start: dec(5, 11), end: dec(5, 12) }, dec(5, 10, 30))).toBe(false);
  });
});
