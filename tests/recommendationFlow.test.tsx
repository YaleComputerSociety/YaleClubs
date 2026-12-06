import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SearchControl from "@/components/search/SearchControl";
import FollowButton from "@/components/catalog/FollowButton";
import { IClub, School } from "@/lib/models/Club";
import { trackRecommendationOpen } from "@/lib/recommendationAnalytics";

jest.mock("@/lib/models/Club", () => ({ School: { COLLEGE: "Yale College" } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true }) }));
jest.mock("@/components/catalog/DisplayHeader", () => () => null);
jest.mock("@/components/search/SearchBar", () => () => null);
jest.mock("@/components/search/FilterModal", () => () => null);

const clubs = [
  { _id: "music", name: "Music", categories: ["Music"], school: [School.COLLEGE], followers: 1 },
  { _id: "sport", name: "Sport", categories: ["Sport"], school: [School.COLLEGE], followers: 100 },
] as unknown as IClub[];

describe("recommendation integration", () => {
  it("keeps ranks stable across follow changes until the preference snapshot refreshes", () => {
    const setCurrentClubs = jest.fn();
    const props = {
      clubs,
      resultCount: clubs.length,
      children: null,
      openedClubIds: [],
      setCurrentClubs,
      setIsPersonalized: jest.fn(),
      setIsLoading: jest.fn(),
      setSelectedClub: jest.fn(),
    };
    const snapshot = ["music"];
    const { rerender } = render(
      <SearchControl {...props} followedClubs={snapshot} preferenceFollowedClubs={snapshot} />,
    );
    const order = () => setCurrentClubs.mock.lastCall[0].map((club: IClub) => club.name);
    expect(order()).toEqual(["Music", "Sport"]);
    rerender(<SearchControl {...props} followedClubs={["sport"]} preferenceFollowedClubs={snapshot} />);
    expect(order()).toEqual(["Music", "Sport"]);
    rerender(<SearchControl {...props} followedClubs={["sport"]} preferenceFollowedClubs={["sport"]} />);
    expect(order()).toEqual(["Sport", "Music"]);
  });

  it("ranks by combined follows and opens and marks personalized results", async () => {
    const setCurrentClubs = jest.fn();
    const setIsPersonalized = jest.fn();
    render(
      <SearchControl
        clubs={clubs}
        resultCount={clubs.length}
        children={null}
        followedClubs={["music"]}
        preferenceFollowedClubs={["music"]}
        openedClubIds={["sport", "sport"]}
        setCurrentClubs={setCurrentClubs}
        setIsPersonalized={setIsPersonalized}
        setIsLoading={jest.fn()}
        setSelectedClub={jest.fn()}
      />,
    );
    await waitFor(() => expect(setCurrentClubs).toHaveBeenCalled());
    expect(setCurrentClubs.mock.lastCall[0].map((club: IClub) => club.name)).toEqual(["Music", "Sport"]);
    expect(setIsPersonalized.mock.lastCall[0]).toBe(true);
  });

  it("does not attribute a cold-start catalog to recommendations", async () => {
    const setCurrentClubs = jest.fn();
    const setIsPersonalized = jest.fn();
    render(
      <SearchControl
        clubs={clubs}
        resultCount={clubs.length}
        children={null}
        followedClubs={[]}
        preferenceFollowedClubs={[]}
        openedClubIds={[]}
        setCurrentClubs={setCurrentClubs}
        setIsPersonalized={setIsPersonalized}
        setIsLoading={jest.fn()}
        setSelectedClub={jest.fn()}
      />,
    );
    await waitFor(() => expect(setCurrentClubs).toHaveBeenCalled());
    expect(setCurrentClubs.mock.lastCall[0].map((club: IClub) => club.name)).toEqual(["Sport", "Music"]);
    expect(setIsPersonalized.mock.lastCall[0]).toBe(false);
  });

  it("sends an open event without extra metadata", () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;
    trackRecommendationOpen("music");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      clubId: "music",
      eventType: "recommendation_open",
    });
  });

  it("sends follows without recommendation attribution", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;
    render(<FollowButton clubId="music" isFollowing={false} followedClubs={[]} setFollowedClubs={jest.fn()} />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ clubId: "music", isFollowing: true });
  });

  it("rolls back the optimistic follow after a failed request", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false });
    const setFollowedClubs = jest.fn();
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<FollowButton clubId="music" isFollowing={false} followedClubs={[]} setFollowedClubs={setFollowedClubs} />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(setFollowedClubs).toHaveBeenLastCalledWith([]));
    expect(setFollowedClubs).toHaveBeenNthCalledWith(1, ["music"]);
    log.mockRestore();
  });
});
