import { buildPreferenceScorer } from "@/lib/clubPreferences";

describe("club preference scoring", () => {
  it("ranks clubs by their similarity to followed clubs", () => {
    const score = buildPreferenceScorer([{ categories: ["Music"] }, { categories: ["Music", "Academic"] }])!;

    expect(score({ categories: ["Music"] })).toBeGreaterThan(score({ categories: ["Academic"] }));
    expect(score({ categories: ["Academic"] })).toBeGreaterThan(score({ categories: ["Sports"] }));
    expect(score({ categories: ["Music", "Academic"] })).toBeCloseTo(0.9238795);
  });

  it("normalizes followed clubs and ignores duplicate tags", () => {
    const score = buildPreferenceScorer([
      { categories: ["Music", "Music"] },
      { categories: ["Academic", "Sports", "Service", "Arts"] },
    ])!;

    expect(score({ categories: ["Music"] })).toBeGreaterThan(score({ categories: ["Academic"] }));
    expect(score({ categories: ["Music", "Music"] })).toBeCloseTo(score({ categories: ["Music"] }));
  });

  it("uses opened clubs as a weaker preference signal than follows", () => {
    const score = buildPreferenceScorer([{ categories: ["Music"] }], [{ categories: ["Sports"] }])!;
    expect(score({ categories: ["Music"] })).toBeGreaterThan(score({ categories: ["Sports"] }));
    expect(score({ categories: ["Sports"] })).toBeGreaterThan(0);
    expect(score({ categories: ["Sports"] }) / score({ categories: ["Music"] })).toBeCloseTo(0.25);
  });

  it("can score from opens when there are no follows", () => {
    expect(buildPreferenceScorer([], [{ categories: ["Music"] }])!({ categories: ["Music"] })).toBeCloseTo(1);
  });

  it("separates category and affiliation dimensions and handles missing features", () => {
    const score = buildPreferenceScorer([{ categories: ["Music"] }])!;
    expect(score({ affiliations: ["Music"] })).toBe(0);
    expect(score({})).toBe(0);
    expect(buildPreferenceScorer([])).toBeNull();
    expect(buildPreferenceScorer([{}])).toBeNull();
  });
});
