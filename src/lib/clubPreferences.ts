type ClubFeatures = {
  categories?: readonly string[];
  affiliations?: readonly string[];
};

function features(club: ClubFeatures): string[] {
  return Array.from(
    new Set([
      ...(club.categories ?? []).map((value) => `category:${value}`),
      ...(club.affiliations ?? []).map((value) => `affiliation:${value}`),
    ]),
  );
}

/** Combine normalized club vectors, giving an opened club one quarter the weight of a follow. */
export function buildPreferenceScorer(
  followedClubs: ClubFeatures[],
  openedClubs: ClubFeatures[] = [],
): ((club: ClubFeatures) => number) | null {
  const preferences = new Map<string, number>();

  for (const { club, signalWeight } of [
    ...followedClubs.map((club) => ({ club, signalWeight: 1 })),
    ...openedClubs.map((club) => ({ club, signalWeight: 0.25 })),
  ]) {
    const clubFeatures = features(club);
    if (clubFeatures.length === 0) continue;
    const weight = signalWeight / Math.sqrt(clubFeatures.length);
    for (const feature of clubFeatures) {
      preferences.set(feature, (preferences.get(feature) ?? 0) + weight);
    }
  }

  const magnitude = Math.hypot(...preferences.values());
  if (magnitude === 0) return null;

  return (club) => {
    const clubFeatures = features(club);
    if (clubFeatures.length === 0) return 0;
    const dotProduct = clubFeatures.reduce((sum, feature) => sum + (preferences.get(feature) ?? 0), 0);
    return dotProduct / (magnitude * Math.sqrt(clubFeatures.length));
  };
}
