import { fireEvent, render, screen } from "@testing-library/react";
import ClubCard from "@/components/catalog/ClubCard";
import type { IClub } from "@/lib/models/Club";

jest.mock(
  "next/image",
  () =>
    function MockImage() {
      return null;
    },
);
jest.mock(
  "@/components/catalog/FollowButton",
  () =>
    function MockFollow() {
      return null;
    },
);
jest.mock("@/components/catalog/LabelList", () => ({ LabelList: () => null }));

const club = {
  _id: "club1",
  name: "Chess Club",
  description: "Play chess",
  followers: 0,
  applicationWindows: [{ opensAt: "2026-11-10T14:00:00Z", closesAt: "2026-11-20T22:00:00Z" }],
} as unknown as IClub;

it("shows an actionable banner only during the form's opening window", () => {
  const onClick = jest.fn();
  const props = { club, followedClubs: [], setFollowedClubs: jest.fn(), initialFollowing: false, onClick };
  const { rerender } = render(<ClubCard {...props} now={new Date("2026-11-15T00:00:00Z").getTime()} />);
  fireEvent.click(screen.getByText("Applications open · Apply now"));
  expect(onClick).toHaveBeenCalledTimes(1);
  rerender(<ClubCard {...props} now={new Date("2026-11-20T22:00:00Z").getTime()} />);
  expect(screen.queryByText("Applications open · Apply now")).not.toBeInTheDocument();
  rerender(<ClubCard {...props} now={new Date("2026-11-01T00:00:00Z").getTime()} />);
  expect(screen.queryByText("Applications open · Apply now")).not.toBeInTheDocument();
});
