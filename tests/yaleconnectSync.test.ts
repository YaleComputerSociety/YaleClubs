/**
 * @jest-environment node
 */
import { syncYaleConnectEvents } from "@/lib/yaleconnectSync";

const bulkWrite = jest.fn();
const deleteMany = jest.fn();

jest.mock("@/lib/mongodb", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/models/Event", () => ({
  __esModule: true,
  EventSource: { YaleClubs: "yaleclubs", YaleConnect: "yaleconnect" },
  EventLocationType: { OnCampus: "On-Campus", OffCampus: "Off-Campus", Virtual: "Virtual" },
  Tag: {},
  default: { bulkWrite: (...a: unknown[]) => bulkWrite(...a), deleteMany: (...a: unknown[]) => deleteMany(...a) },
}));
jest.mock("@/lib/models/Club", () => ({
  __esModule: true,
  default: { find: () => ({ lean: async () => [] }) },
}));

const NOW = new Date("2026-11-25T18:00:00Z");
const iso = (d: Date) => d.toISOString();
const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3600_000);

const item = (id: string, start: Date, end?: Date, extra = "") => `<item>
  <eventId>${id}</eventId><groupId>1</groupId><group>Sample Group</group><title>Event ${id}</title>
  <eventStartDateTime>${iso(start)}</eventStartDateTime>
  ${end ? `<eventEndDateTime>${iso(end)}</eventEndDateTime>` : ""}
  <eventLocation>Somewhere</eventLocation>
  <privacyLevel>0</privacyLevel><approvalStatus>1</approvalStatus><eventDelete>0</eventDelete>${extra}
</item>`;
const feed = (...items: string[]) => `<rss version="2.0"><channel>${items.join("")}</channel></rss>`;

function mockFeed(xml: string) {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => xml })) as unknown as typeof fetch;
}

const writtenIds = () =>
  bulkWrite.mock.calls[0][0].map((op: { updateOne: { filter: { externalId: string } } }) => op.updateOne.filter.externalId);

describe("syncYaleConnectEvents", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ["setTimeout", "clearTimeout", "nextTick", "setImmediate"] });
    delete process.env.YALECONNECT_COOKIE;
    bulkWrite.mockReset().mockResolvedValue({ upsertedCount: 1, matchedCount: 0 });
    deleteMany.mockReset().mockResolvedValue({ deletedCount: 3 });
  });
  afterEach(() => jest.useRealTimers());

  it("keeps upcoming and ongoing events and skips ended ones", async () => {
    mockFeed(
      feed(
        item("upcoming", hoursFromNow(24), hoursFromNow(26)),
        item("ongoing", hoursFromNow(-24 * 80), hoursFromNow(24 * 20)), // e.g. Aug 29 - Dec 19
        item("in-progress", hoursFromNow(-1), hoursFromNow(1)),
        item("ended", hoursFromNow(-5), hoursFromNow(-3)),
        item("ended-no-end", hoursFromNow(-2)),
      ),
    );

    const result = await syncYaleConnectEvents();

    expect(writtenIds()).toEqual(["upcoming", "ongoing", "in-progress"]);
    expect(result.skippedEnded).toBe(2);
    expect(result.removed).toBe(3);
  });

  it("removes every YaleConnect event that was not just written, ended or not", async () => {
    mockFeed(feed(item("a", hoursFromNow(5)), item("old", hoursFromNow(-10), hoursFromNow(-9))));

    await syncYaleConnectEvents();

    expect(deleteMany).toHaveBeenCalledWith({ source: "yaleconnect", externalId: { $nin: ["a"] } });
  });

  it("never deletes when nothing current is left to keep", async () => {
    mockFeed(feed(item("ended", hoursFromNow(-5), hoursFromNow(-3))));

    await expect(syncYaleConnectEvents()).rejects.toThrow(/no current or upcoming/);
    expect(bulkWrite).not.toHaveBeenCalled();
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it("still refuses an empty feed", async () => {
    mockFeed(feed());

    await expect(syncYaleConnectEvents()).rejects.toThrow(/no public events/);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
