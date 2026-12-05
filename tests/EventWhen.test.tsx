import { render, screen } from "@testing-library/react";
import EventWhen from "@/components/events/EventWhen";
import { isLive } from "@/lib/eventFilters";

const now = new Date(2026, 11, 5, 10, 30); // Dec 5, 2026, 10:30 AM

describe("EventWhen", () => {
  it("shows LIVE and just the hours for a series that is running", () => {
    // Like New Haven Greenspace Volunteering: Aug 29, 9:00 AM – Dec 19, 12:00 PM
    render(<EventWhen event={{ start: new Date(2026, 7, 29, 9), end: new Date(2026, 11, 19, 12) }} now={now} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("9:00 AM – 12:00 PM")).toBeInTheDocument();
    expect(screen.queryByText(/Aug 29/)).toBeNull();
  });

  it("keeps the full dates in the hover text", () => {
    render(<EventWhen event={{ start: new Date(2026, 7, 29, 9), end: new Date(2026, 11, 19, 12) }} now={now} />);
    expect(screen.getByTitle("Aug 29, 9:00 AM – Dec 19, 12:00 PM")).toBeInTheDocument();
  });

  it("shows LIVE for a one-day event happening right now", () => {
    render(<EventWhen event={{ start: new Date(2026, 11, 5, 10), end: new Date(2026, 11, 5, 11) }} now={now} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("10:00 AM – 11:00 AM")).toBeInTheDocument();
  });

  it("shows dates, not LIVE, for an event that hasn't started", () => {
    render(<EventWhen event={{ start: new Date(2026, 11, 8, 18), end: new Date(2026, 11, 8, 20) }} now={now} />);
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Dec 8, 2026, 6:00 PM – 8:00 PM")).toBeInTheDocument();
  });
});

describe("isLive", () => {
  it("is true only between start and end", () => {
    expect(isLive({ start: new Date(2026, 11, 5, 10), end: new Date(2026, 11, 5, 11) }, now)).toBe(true);
    expect(isLive({ start: new Date(2026, 11, 5, 11), end: new Date(2026, 11, 5, 12) }, now)).toBe(false);
    expect(isLive({ start: new Date(2026, 11, 5, 8), end: new Date(2026, 11, 5, 9) }, now)).toBe(false);
  });

  it("is false for an event with no end once it has started", () => {
    expect(isLive({ start: new Date(2026, 11, 5, 10) }, now)).toBe(false);
  });
});
