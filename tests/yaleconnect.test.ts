/**
 * @jest-environment node
 */
import {
  HIDDEN_LOCATION_TEXT,
  htmlToPlainText,
  fetchYaleConnectRss,
  isHiddenLocation,
  isPublicEvent,
  mapTags,
  mapYaleConnectItem,
  mergeSignedInLocations,
  pickCoverImage,
  findSharedImages,
  type YaleConnectRssItem,
  isUsableImageUrl,
  parseYaleConnectRss,
} from "@/lib/yaleconnect";
import { EventLocationType, Tag } from "@/lib/models/Event";

const item = (fields: string) => `<item>
  <eventId>2328015</eventId>
  <groupId>37808</groupId>
  <group>Urban Resources Initiative</group>
  <groupType>Yale School of the Environment</groupType>
  <cohostingGroupIds>74323,32717</cohostingGroupIds>
  <cohostingGroupNames>Office of Educational Opportunity,FGLI Thrive</cohostingGroupNames>
  <locationType>Off-Campus</locationType>
  <foodProvided>1</foodProvided>
  <eventPhotoAltText>volunteers in Kensington Playground</eventPhotoAltText>
  <iCalLink>https://yaleconnect.yale.edu/vcal?source=rss_feed&amp;type=ical&amp;school=yale&amp;uid=abc</iCalLink>
  <title>New Haven Greenspace &amp; Volunteering</title>
  <fullDescription>&lt;p&gt;Weeding &amp;amp; planting.&lt;br&gt;Bring water.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Hats&lt;/li&gt;&lt;/ul&gt;</fullDescription>
  <eventStartDateTime>2026-08-29T09:00:00.0000000-04:00</eventStartDateTime>
  <eventEndDateTime>2026-08-29T12:00:00.0000000-04:00</eventEndDateTime>
  <eventLocation>Kensington Playground</eventLocation>
  <eventPhotoFullUrl>https://yaleconnect.yale.edu/upload/photo.jpeg</eventPhotoFullUrl>
  <eventFlyerFullUrl></eventFlyerFullUrl>
  <eventLink>https://yaleconnect.yale.edu/URI/rsvp?id=2328015</eventLink>
  <eventExternalRegistrationLink>tinyurl.com/NHVgreenspace</eventExternalRegistrationLink>
  <eventType>Commmunity Service &amp; Volunteer</eventType>
  <eventTopicsSeparated><eventTopic>Community</eventTopic><eventTopic>Free Food </eventTopic><eventTopic></eventTopic></eventTopicsSeparated>
  <privacyLevel>0</privacyLevel>
  <approvalStatus>1</approvalStatus>
  <eventDelete>0</eventDelete>
  ${fields}
</item>`;

const feed = (...items: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>yale Events</title>${items.join(
    "",
  )}</channel></rss>`;

describe("YaleConnect feed", () => {
  it("parses a feed with a single item", async () => {
    const items = await parseYaleConnectRss(feed(item("")));
    expect(items).toHaveLength(1);
    expect(items[0].eventId).toBe("2328015");
  });

  it("returns no items for an empty channel", async () => {
    expect(await parseYaleConnectRss(feed())).toEqual([]);
  });

  it("maps an item onto the Event shape", async () => {
    const [raw] = await parseYaleConnectRss(feed(item("")));
    const mapped = mapYaleConnectItem(raw, new Map([[37808, "URI (YaleClubs name)"]]));

    expect(mapped).toMatchObject({
      externalId: "2328015",
      name: "New Haven Greenspace & Volunteering",
      clubs: ["URI (YaleClubs name)", "Office of Educational Opportunity", "FGLI Thrive"],
      location: "Kensington Playground",
      registrationLink: "https://tinyurl.com/NHVgreenspace",
      externalLink: "https://yaleconnect.yale.edu/URI/rsvp?id=2328015",
      flyer: "https://yaleconnect.yale.edu/upload/photo.jpeg",
      topics: ["Community", "Free Food"],
    });
    expect(mapped?.start.toISOString()).toBe("2026-08-29T13:00:00.000Z");
    expect(mapped?.end?.toISOString()).toBe("2026-08-29T16:00:00.000Z");
    expect(mapped?.description).toBe("Weeding & planting.\nBring water.\n\n• Hats");
    expect(mapped?.tags).toEqual(expect.arrayContaining([Tag.CommunityService, Tag.FreeFood]));
  });

  it("lists host and co-hosts, using our club names where they match", async () => {
    const [raw] = await parseYaleConnectRss(feed(item("")));
    expect(mapYaleConnectItem(raw)?.clubs).toEqual([
      "Urban Resources Initiative",
      "Office of Educational Opportunity",
      "FGLI Thrive",
    ]);
    expect(mapYaleConnectItem(raw, new Map([[32717, "FGLI on YaleClubs"]]))?.clubs).toEqual([
      "Urban Resources Initiative",
      "Office of Educational Opportunity",
      "FGLI on YaleClubs",
    ]);
  });

  it("keeps the extra YaleConnect details", async () => {
    const [raw] = await parseYaleConnectRss(feed(item("")));
    expect(mapYaleConnectItem(raw)).toMatchObject({
      eventType: "Community Service & Volunteer", // YaleConnect spells it "Commmunity"
      locationType: EventLocationType.OffCampus,
      hostCategory: "Yale School of the Environment",
      foodProvided: true,
      imageAlt: "volunteers in Kensington Playground",
      icalLink: "https://yaleconnect.yale.edu/vcal?source=rss_feed&type=ical&school=yale&uid=abc",
    });
  });

  it("only uses a real sign-up link as the registration link", async () => {
    const [raw] = await parseYaleConnectRss(
      feed(item("")).replace(/<eventExternalRegistrationLink>.*<\/eventExternalRegistrationLink>/, ""),
    );
    const mapped = mapYaleConnectItem(raw);
    expect(mapped?.registrationLink).toBeUndefined();
    expect(mapped?.externalLink).toBe("https://yaleconnect.yale.edu/URI/rsvp?id=2328015");
  });

  it("tags events with food provided as Free Food", () => {
    expect(mapTags("Group Meeting", [], true)).toEqual([Tag.FreeFood]);
  });

  it("keeps real locations visible", async () => {
    const [raw] = await parseYaleConnectRss(feed(item("")));
    expect(mapYaleConnectItem(raw)).toMatchObject({ location: "Kensington Playground", locationHidden: false });
  });

  it("replaces hidden locations with a YaleConnect link placeholder", async () => {
    const xml = feed(item("")).replace(
      "<eventLocation>Kensington Playground</eventLocation>",
      "<eventLocation>Private Location (sign in to display)</eventLocation>",
    );
    const [raw] = await parseYaleConnectRss(xml);
    expect(mapYaleConnectItem(raw)).toMatchObject({
      location: HIDDEN_LOCATION_TEXT,
      locationHidden: true,
      externalLink: "https://yaleconnect.yale.edu/URI/rsvp?id=2328015",
    });
  });

  it("detects YaleConnect's hidden-location placeholders", () => {
    expect(isHiddenLocation("Private Location (sign in to display)")).toBe(true);
    expect(isHiddenLocation("Private Location (register to display)")).toBe(true);
    expect(isHiddenLocation("")).toBe(true);
    expect(isHiddenLocation(undefined)).toBe(true);
    expect(isHiddenLocation("Online Event")).toBe(false);
    expect(isHiddenLocation("Battell Chapel, 400 College Street")).toBe(false);
  });

  it("uses a cookie only for the optional signed-in request", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      text: async () => "<rss/>",
    } as Response);
    try {
      await fetchYaleConnectRss();
      await fetchYaleConnectRss("https://yaleconnect.yale.edu/rss_events", 1000, "session=abc");
      expect(fetchMock.mock.calls[0][1]?.headers).not.toHaveProperty("Cookie");
      expect(fetchMock.mock.calls[1][1]?.headers).toHaveProperty("Cookie", "session=abc");
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("reveals only sign-in locations for events in the public feed", () => {
    const publicItems = [
      { eventId: "1", privacyLevel: "0", approvalStatus: "1", eventLocation: "Private Location (sign in to display)" },
      { eventId: "2", privacyLevel: "0", approvalStatus: "1", eventLocation: "Private Location (register to display)" },
      { eventId: "3", privacyLevel: "0", approvalStatus: "1", eventLocation: "Public Hall" },
    ];
    const signedInItems = [
      { eventId: "1", privacyLevel: "0", approvalStatus: "1", eventLocation: "Room 101" },
      { eventId: "2", privacyLevel: "0", approvalStatus: "1", eventLocation: "Room 202" },
      { eventId: "3", privacyLevel: "0", approvalStatus: "1", eventLocation: "Other Hall" },
      { eventId: "4", privacyLevel: "13", approvalStatus: "1", eventLocation: "Private Club Room" },
    ];
    const merged = mergeSignedInLocations(publicItems, signedInItems);
    expect(merged.revealedLocations).toBe(1);
    expect(merged.items.map((event) => event.eventLocation)).toEqual([
      "Room 101",
      "Private Location (register to display)",
      "Public Hall",
    ]);
    expect(publicItems[0].eventLocation).toBe("Private Location (sign in to display)");
  });

  it("rejects items without a start time", () => {
    expect(mapYaleConnectItem({ eventId: "1", title: "x" })).toBeNull();
  });

  it("only treats public, approved, non-deleted events as public", () => {
    expect(isPublicEvent({ privacyLevel: "0", approvalStatus: "1", eventDelete: "0" })).toBe(true);
    expect(isPublicEvent({ privacyLevel: "13", approvalStatus: "1", eventDelete: "0" })).toBe(false);
    expect(isPublicEvent({ privacyLevel: "0", approvalStatus: "0", eventDelete: "0" })).toBe(false);
    expect(isPublicEvent({ privacyLevel: "0", approvalStatus: "1", eventDelete: "1" })).toBe(false);
  });

  it("maps event types to tags", () => {
    expect(mapTags("Lecture, Talk, or Panel", [])).toEqual([Tag.Speaker]);
    expect(mapTags("Group Meeting", [])).toEqual([]);
  });

  it("strips HTML and decodes entities", () => {
    expect(htmlToPlainText("<p>Hi&nbsp;there &#8212; <strong>all</strong></p>")).toBe("Hi there — all");
    expect(htmlToPlainText("Use this link: < tinyurl.com/x > to sign up<!-- note -->")).toBe(
      "Use this link: < tinyurl.com/x > to sign up",
    );
  });
});

describe("event cover image", () => {
  const YC = "https://yaleconnect.yale.edu";

  // Real values from the feed (Yale Forest Forum and Confluence, Nov 2026).
  it("uses the uncropped original photo over YaleConnect's cropped copy", () => {
    expect(
      pickCoverImage({
        eventPhotoFullUrl: `${YC}/upload/yale/2026/e3_image_upload_5171756_Fall26_YC_Header2jpg_8dc4320b_611155422.jpeg`,
        eventOriginalPhotoFullUrl: `${YC}/upload/yale/2026/image_upload_5171756_Fall26_YC_Header2jpg_8dc4320b_611155422.jpeg`,
        eventFlyerFullUrl: "",
        eventOriginalFlyerFullUrl: "",
      }),
    ).toBe(`${YC}/upload/yale/2026/image_upload_5171756_Fall26_YC_Header2jpg_8dc4320b_611155422.jpeg`);
  });

  it("prefers the original photo over an original flyer", () => {
    expect(
      pickCoverImage({
        eventPhotoFullUrl: `${YC}/upload/yale/2026/e3_image_upload_4862825_Confluence_Poster_11415746.png`,
        eventOriginalPhotoFullUrl: `${YC}/upload/yale/2026/image_upload_4862825_Confluence_Poster_11415746.png`,
        eventFlyerFullUrl: `${YC}/upload/yale/2026/e3_image_upload_5174191_PHOTO.jpeg`,
        eventOriginalFlyerFullUrl: `${YC}/upload/yale/2026/image_upload_5174191_PHOTO.jpeg`,
      }),
    ).toBe(`${YC}/upload/yale/2026/image_upload_4862825_Confluence_Poster_11415746.png`);
  });

  it("uses the original flyer when there is no photo", () => {
    expect(
      pickCoverImage({
        eventFlyerFullUrl: `${YC}/upload/yale/2026/e3_image_upload_1_f.jpg`,
        eventOriginalFlyerFullUrl: `${YC}/upload/yale/2026/image_upload_1_f.jpg`,
      }),
    ).toBe(`${YC}/upload/yale/2026/image_upload_1_f.jpg`);
  });

  it("falls back to the cropped copy when the original isn't an image", () => {
    expect(
      pickCoverImage({
        eventOriginalPhotoFullUrl: `${YC}/upload/yale/2026/image_upload_2_scan.pdf`,
        eventPhotoFullUrl: `${YC}/upload/yale/2026/e3_image_upload_2_scan.jpg`,
      }),
    ).toBe(`${YC}/upload/yale/2026/e3_image_upload_2_scan.jpg`);
  });

  it("uses the event photo", () => {
    expect(pickCoverImage({ eventPhotoFullUrl: `${YC}/upload/yale/2026/photo.jpg` })).toBe(
      `${YC}/upload/yale/2026/photo.jpg`,
    );
  });

  it("prefers the photo over an image flyer", () => {
    expect(
      pickCoverImage({ eventPhotoFullUrl: `${YC}/upload/a.png`, eventFlyerFullUrl: `${YC}/upload/flyer.png` }),
    ).toBe(`${YC}/upload/a.png`);
  });

  it("falls back to the flyer when there is no photo", () => {
    expect(pickCoverImage({ eventFlyerFullUrl: `${YC}/upload/flyer.png` })).toBe(`${YC}/upload/flyer.png`);
  });

  it("skips a PDF flyer", () => {
    expect(pickCoverImage({ eventFlyerFullUrl: `${YC}/upload/flyer.pdf` })).toBeUndefined();
    expect(
      pickCoverImage({ eventPhotoFullUrl: `${YC}/images/default_event.png`, eventFlyerFullUrl: `${YC}/upload/f.pdf` }),
    ).toBeUndefined();
  });

  it("skips YaleConnect's stock placeholder images", () => {
    expect(isUsableImageUrl(`${YC}/images/listing-default.png`)).toBe(false); // the one YaleConnect's listing uses
    expect(isUsableImageUrl(`${YC}/images/default_event.png`)).toBe(false);
    expect(isUsableImageUrl(`${YC}/upload/yale/default-event-photo.jpg`)).toBe(false);
    expect(pickCoverImage({ eventPhotoFullUrl: `${YC}/images/default_event.png` })).toBeUndefined();
  });

  it("resolves relative upload paths", () => {
    expect(pickCoverImage({ eventPhotoFullUrl: "/upload/yale/p.jpeg" })).toBe(`${YC}/upload/yale/p.jpeg`);
  });

  it("accepts images on other hosts", () => {
    expect(isUsableImageUrl("https://images.example-cdn.com/abc123")).toBe(true);
    expect(isUsableImageUrl("not a url")).toBe(false);
  });

  it("maps the cover and drops alt text when there is no image", () => {
    const base = {
      eventId: "1",
      title: "T",
      eventStartDateTime: "2026-12-01T10:00:00-05:00",
      eventPhotoAltText: "people",
    };
    expect(mapYaleConnectItem({ ...base, eventPhotoFullUrl: `${YC}/upload/p.jpg` })).toMatchObject({
      flyer: `${YC}/upload/p.jpg`,
      imageAlt: "people",
    });
    const none = mapYaleConnectItem({ ...base, eventFlyerFullUrl: `${YC}/upload/f.pdf` });
    expect(none?.flyer).toBeUndefined();
    expect(none?.imageAlt).toBeUndefined();
  });
});

describe("cropped-copy fallback", () => {
  // Imported from the component file; it only uses plain string logic.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { yaleConnectCroppedCopy } = require("@/components/events/EventCoverImage");

  it("points an original upload at YaleConnect's cropped copy", () => {
    expect(yaleConnectCroppedCopy("https://yaleconnect.yale.edu/upload/yale/2026/image_upload_1_a.jpeg")).toBe(
      "https://yaleconnect.yale.edu/upload/yale/2026/e3_image_upload_1_a.jpeg",
    );
  });

  it("stops after the cropped copy and ignores other hosts", () => {
    expect(yaleConnectCroppedCopy("https://yaleconnect.yale.edu/upload/yale/2026/e3_image_upload_1_a.jpeg")).toBeNull();
    expect(yaleConnectCroppedCopy("https://example.com/upload/image_upload_1.jpg")).toBeNull();
  });
});

describe("stand-in images shared across groups", () => {
  const YC = "https://yaleconnect.yale.edu/upload/yale/2026";
  const STAND_IN = `${YC}/image_upload_campus_banner.jpg`;
  const ev = (eventId: string, groupId: string, photo?: string): YaleConnectRssItem => ({
    eventId,
    groupId,
    title: `Event ${eventId}`,
    eventStartDateTime: "2026-12-01T18:00:00-05:00",
    ...(photo ? { eventOriginalPhotoFullUrl: photo } : {}),
  });

  const items = [
    ev("1", "eli-whitney", STAND_IN),
    ev("2", "yris", STAND_IN),
    ev("3", "ypu", STAND_IN),
    ev("4", "forest-school", `${YC}/image_upload_yse_banner.jpg`),
    ev("5", "forest-school", `${YC}/image_upload_yse_banner.jpg`),
    ev("6", "forest-school", `${YC}/image_upload_yse_banner.jpg`),
    ev("7", "zotero", `${YC}/image_upload_zotero.jpg`),
    ev("8", "no-photo"),
  ];

  it("flags an image used by events from three or more groups", () => {
    expect(findSharedImages(items)).toEqual(new Set([STAND_IN]));
  });

  it("keeps a banner one group reuses for many of its own events", () => {
    expect(findSharedImages(items).has(`${YC}/image_upload_yse_banner.jpg`)).toBe(false);
  });

  it("doesn't flag an image shared by only two groups", () => {
    expect(findSharedImages(items.slice(0, 2)).size).toBe(0);
  });

  it("gives events using a stand-in no cover, so the page shows our default", () => {
    const shared = findSharedImages(items);
    expect(mapYaleConnectItem(items[0]!, new Map(), shared)?.flyer).toBeUndefined();
    expect(mapYaleConnectItem(items[6]!, new Map(), shared)?.flyer).toBe(`${YC}/image_upload_zotero.jpg`);
  });
});
