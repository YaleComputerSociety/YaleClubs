import { render, screen, fireEvent } from "@testing-library/react";
import EventClubNames from "@/components/events/EventClubNames";
import { IClub } from "@/lib/models/Club";

const club = (name: string) => ({ _id: name, name }) as unknown as IClub;

describe("EventClubNames", () => {
  const clubsByName = new Map([["Yale Debate Association", club("Yale Debate Association")]]);

  it("makes a name that matches a club clickable and opens that club", () => {
    const onClubClick = jest.fn();
    render(
      <EventClubNames
        names={["Yale Debate Association", "Some YaleConnect Group"]}
        clubsByName={clubsByName}
        onClubClick={onClubClick}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Yale Debate Association" }));
    expect(onClubClick).toHaveBeenCalledWith(clubsByName.get("Yale Debate Association"));
  });

  it("leaves names that aren't clubs on YaleClubs as plain text", () => {
    render(<EventClubNames names={["Some YaleConnect Group"]} clubsByName={clubsByName} onClubClick={jest.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Some YaleConnect Group")).toBeInTheDocument();
  });

  it("doesn't also open the event when a club name is clicked", () => {
    const onEventClick = jest.fn();
    render(
      <div onClick={onEventClick}>
        <EventClubNames names={["Yale Debate Association"]} clubsByName={clubsByName} onClubClick={jest.fn()} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onEventClick).not.toHaveBeenCalled();
  });

  it("joins several clubs with x and handles no clubs", () => {
    const { rerender } = render(<EventClubNames names={["A", "B"]} />);
    expect(screen.getByText(/A/).parentElement?.textContent).toBe("A x B");
    rerender(<EventClubNames names={[]} />);
    expect(screen.getByText("No clubs listed")).toBeInTheDocument();
  });
});
