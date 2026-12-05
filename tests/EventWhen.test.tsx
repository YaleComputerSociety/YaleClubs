import { render, screen } from "@testing-library/react";
import EventWhen from "@/components/events/EventWhen";
import { currentSession, isLive, meetingDaysFromTitle } from "@/lib/eventFilters";

// Dec 5, 2026 is a Saturday.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

// Like New Haven Greenspace Volunteering: Aug 29, 9:00 AM – Dec 19, 12:00 PM
const greenspace = { name: "New Haven Greenspace Volunteering", start: new Date(2026, 7, 29, 9), end: at(19, 12) };

describe("EventWhen for a series", () => {
  it("shows LIVE and the hours during today's session", () => {
    render(<EventWhen event={greenspace} now={at(5, 10, 30)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("shows today's date and hours before today's session", () => {
    render(<EventWhen event={greenspace} now={at(5, 7)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Today, Dec 5, 9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("moves to tomorrow once today's session has ended", () => {
    render(<EventWhen event={greenspace} now={at(5, 13)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Tomorrow, Dec 6, 9:00 AM – 12:00 PM")).toBeInTheDocument();
  });

  it("keeps the full series dates in the hover text", () => {
    render(<EventWhen event={greenspace} now={at(5, 13)} />);
    expect(screen.getByTitle("Aug 29, 9:00 AM – Dec 19, 12:00 PM")).toBeInTheDocument();
  });

  it("only counts the days a series' title names", () => {
    // "Practicing the Buddhist Path (Sundays)": Sep 6, 7:00 PM – Dec 7, 8:00 PM
    const buddhist = {
      name: "Practicing the Buddhist Path (Sundays)",
      start: new Date(2026, 8, 6, 19),
      end: at(7, 20),
    };
    render(<EventWhen event={buddhist} now={at(1, 12)} />); // Tuesday Dec 1
    expect(screen.getByText("Sun, Dec 6, 7:00 PM – 8:00 PM")).toBeInTheDocument();
  });
});

describe("EventWhen for other events", () => {
  it("shows LIVE and the hours for a one-day event happening now", () => {
    render(<EventWhen event={{ start: at(5, 10), end: at(5, 11) }} now={at(5, 10, 30)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("10:00 AM – 11:00 AM")).toBeInTheDocument();
  });

  it("shows the dates for an event that hasn't started", () => {
    render(<EventWhen event={{ start: at(8, 18), end: at(8, 20) }} now={at(5, 10)} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Dec 8, 2026, 6:00 PM – 8:00 PM")).toBeInTheDocument();
  });

  it("treats a weekend event as one continuous event, LIVE overnight too", () => {
    // A hackathon, Fri Dec 4, 6:00 PM – Sun Dec 6, 5:00 PM, at 3 AM Saturday
    render(<EventWhen event={{ name: "Hackathon", start: at(4, 18), end: at(6, 17) }} now={at(5, 3)} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
  });
});

describe("currentSession", () => {
  it("handles sessions that run past midnight", () => {
    // 7:00 PM – 1:00 AM nightly, Nov 1 – Dec 20
    const lateNight = { start: new Date(2026, 10, 1, 19), end: at(20, 1) };
    expect(currentSession(lateNight, at(6, 0, 30))).toEqual({ start: at(5, 19), end: at(6, 1), live: true });
    expect(currentSession(lateNight, at(6, 2))).toEqual({ start: at(6, 19), end: at(7, 1), live: false });
  });

  it("ends with the series' last session", () => {
    expect(currentSession(greenspace, at(19, 10))?.live).toBe(true);
    expect(currentSession(greenspace, at(19, 12, 30))).toBeNull();
  });

  it("is null before a series starts and for short events", () => {
    expect(currentSession(greenspace, new Date(2026, 7, 1))).toBeNull();
    expect(currentSession({ start: at(4, 18), end: at(6, 17) }, at(5, 3))).toBeNull();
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
    expect(isLive({ start: at(5, 10), end: at(5, 11) }, at(5, 10, 30))).toBe(true);
    expect(isLive({ start: at(5, 11), end: at(5, 12) }, at(5, 10, 30))).toBe(false);
  });
});
