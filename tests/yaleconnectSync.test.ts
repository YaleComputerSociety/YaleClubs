/**
 * @jest-environment node
 */
import { syncYaleConnectEvents } from "@/lib/yaleconnectSync";

const bulkWrite = jest.fn();
const deleteMany = jest.fn();
const updateMany = jest.fn();

jest.mock("@/lib/mongodb", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/models/Event", () => ({
  __esModule: true,
  EventSource: { YaleClubs: "yaleclubs", YaleConnect: "yaleconnect" },
  EventStatus: { Active: "active", Ended: "ended" },
  EventLocationType: { OnCampus: "On-Campus", OffCampus: "Off-Campus", Virtual: "Virtual" },
  Tag: {},
  default: {
    bulkWrite: (...a: unknown[]) => bulkWrite(...a),
    deleteMany: (...a: unknown[]) => deleteMany(...a),
    updateMany: (...a: unknown[]) => updateMany(...a),
  },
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
  bulkWrite.mock.calls[0][0].map(
    (op: { updateOne: { filter: { externalId: string } } }) => op.updateOne.filter.externalId,
  );

describe("syncYaleConnectEvents", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ["setTimeout", "clearTimeout", "nextTick", "setImmediate"] });
    delete process.env.YALECONNECT_COOKIE;
    bulkWrite.mockReset().mockResolvedValue({ upsertedCount: 1, matchedCount: 0 });
    deleteMany.mockReset().mockResolvedValue({ deletedCount: 3 });
    updateMany.mockReset().mockResolvedValue({ modifiedCount: 5 });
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

  it("deletes YaleConnect events that left the feed without having ended", async () => {
    mockFeed(feed(item("a", hoursFromNow(5)), item("old", hoursFromNow(-10), hoursFromNow(-9))));

    await syncYaleConnectEvents();

    expect(deleteMany).toHaveBeenCalledWith({
      source: "yaleconnect",
      externalId: { $nin: ["a"] },
      status: { $ne: "ended" },
    });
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

  describe("full vs title-only checks", () => {
    const opFor = (id: string) =>
      bulkWrite.mock.calls[0][0].find(
        (op: { updateOne: { filter: { externalId: string } } }) => op.updateOne.filter.externalId === id,
      ).updateOne.update;

    beforeEach(() => {
      mockFeed(
        feed(
          item("soon", hoursFromNow(24 * 10), hoursFromNow(24 * 10 + 2)), // 10 days out
          item("ongoing", hoursFromNow(-24 * 60), hoursFromNow(24 * 60)), // started 2 months ago
          item("far", hoursFromNow(24 * 45), hoursFromNow(24 * 45 + 2)), // 45 days out
        ),
      );
    });

    it("updates every field of events within 30 days and of ongoing events", async () => {
      const result = await syncYaleConnectEvents();
      for (const id of ["soon", "ongoing"]) {
        const update = opFor(id);
        expect(update.$set).toMatchObject({ name: `Event ${id}`, location: "Somewhere" });
        expect(update.$set.start).toBeInstanceOf(Date);
      }
      expect(result.fullyChecked).toBe(2);
    });

    it("only updates the title and start of events more than 30 days out", async () => {
      const result = await syncYaleConnectEvents();
      const update = opFor("far");
      expect(Object.keys(update.$set).sort()).toEqual(["lastSyncedAt", "name", "start", "status"]);
      expect(update.$set.name).toBe("Event far");
      expect(update.$set.start).toEqual(hoursFromNow(24 * 45));
      expect(update.$unset).toBeUndefined();
      expect(result.titleOnlyChecked).toBe(1);
    });

    it("still adds a new far-off event with all its fields", async () => {
      await syncYaleConnectEvents();
      const update = opFor("far");
      expect(update.$setOnInsert).toMatchObject({ location: "Somewhere", createdBy: "yaleconnect-sync" });
      expect(update.$setOnInsert.end).toBeInstanceOf(Date);
      // Mongo rejects an update that names a field in both $set and $setOnInsert.
      expect(Object.keys(update.$setOnInsert).filter((k) => k in update.$set)).toEqual([]);
    });

    it("keeps far-off events on the page (they are not deleted)", async () => {
      await syncYaleConnectEvents();
      expect(deleteMany.mock.calls[0][0].externalId.$nin).toEqual(["soon", "ongoing", "far"]);
    });
  });

  describe("ended events", () => {
    it("marks events that are over as ended instead of deleting them", async () => {
      mockFeed(feed(item("a", hoursFromNow(5))));
      const result = await syncYaleConnectEvents();

      const [filter, update] = updateMany.mock.calls[0];
      expect(update).toEqual({ $set: { status: "ended" } });
      expect(filter.status).toEqual({ $ne: "ended" });
      expect(filter.start).toEqual({ $lt: NOW }); // only events that have started
      expect(filter.source).toBeUndefined(); // YaleClubs events too
      expect(result.markedEnded).toBe(5);
    });

    it("marks ended before deleting, and only deletes events that hadn't ended", async () => {
      mockFeed(feed(item("a", hoursFromNow(5))));
      await syncYaleConnectEvents();

      expect(updateMany.mock.invocationCallOrder[0]).toBeLessThan(deleteMany.mock.invocationCallOrder[0]);
      expect(deleteMany.mock.calls[0][0].status).toEqual({ $ne: "ended" });
    });

    it("sets events it writes back to active (e.g. a moved event)", async () => {
      mockFeed(feed(item("soon", hoursFromNow(5)), item("far", hoursFromNow(24 * 45))));
      await syncYaleConnectEvents();
      for (const op of bulkWrite.mock.calls[0][0]) expect(op.updateOne.update.$set.status).toBe("active");
    });

    it("changes nothing when the feed is broken", async () => {
      mockFeed(feed());
      await expect(syncYaleConnectEvents()).rejects.toThrow();
      expect(updateMany).not.toHaveBeenCalled();
    });
  });
});
