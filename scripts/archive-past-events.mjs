/**
 * Moves events that have already started out of `events` and into `events_archive`, a separate
 * collection in the same database, so the Events page only lists what's coming up. Nothing is
 * thrown away: each event keeps its _id and fields, plus an `archivedAt` date.
 *
 *   npm run archive-past-events -- --dry-run    # report only (uses .env.dev)
 *   npm run archive-past-events                 # archive in the .env.dev database
 *   npx dotenv -e .env.prod -- node scripts/archive-past-events.mjs --dry-run   # prod
 *
 * --dry-run also lists the fields stored on events, to check against what other
 * scripts (like populate-events) write.
 *
 * To restore an event, copy it from events_archive back into events (drop archivedAt).
 */
import mongoose from "mongoose";

const dryRun = process.argv.includes("--dry-run");

// The fields the Event model defines (src/lib/models/Event.ts), plus Mongo/Mongoose bookkeeping.
const MODEL_FIELDS = [
  "_id",
  "name",
  "description",
  "clubs",
  "start",
  "location",
  "registrationLink",
  "yaleConnectUrl",
  "flyer",
  "tags",
  "createdBy",
  "createdAt",
  "updatedAt",
  "__v",
];

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set (run it through dotenv).");
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const events = db.collection("events");
  const archive = db.collection("events_archive");

  const all = await events.find().toArray();
  const now = new Date();
  const past = all.filter((e) => e.start instanceof Date && e.start < now);

  // Which fields the stored events actually have, and how many events have each.
  const fieldCounts = {};
  for (const e of all) for (const key of Object.keys(e)) fieldCounts[key] = (fieldCounts[key] ?? 0) + 1;
  const report = {
    database: db.databaseName,
    events: all.length,
    toArchive: past.length,
    upcoming: all.filter((e) => e.start instanceof Date && e.start >= now).length,
    kept: all.length - past.length,
    alreadyArchived: await archive.countDocuments(),
    importedFromYaleConnect: all.filter((e) => e.createdBy === "yaleconnect-import").length,
    postedByClubs: all.filter((e) => e.createdBy !== "yaleconnect-import").length,
    fieldCounts,
    fieldsNotInModel: Object.keys(fieldCounts).filter((key) => !MODEL_FIELDS.includes(key)),
    eventsWithoutStartDate: all.filter((e) => !(e.start instanceof Date)).length,
  };

  if (dryRun || past.length === 0) {
    console.log(
      JSON.stringify(
        { ...report, sample: past.slice(0, 5).map((e) => ({ name: e.name, start: e.start })), wrote: false },
        null,
        2,
      ),
    );
    return;
  }

  // Copy first (upsert by _id, so a re-run after a failure can't duplicate), then delete only what was copied.
  const archivedAt = new Date();
  await archive.bulkWrite(
    past.map((e) => ({ replaceOne: { filter: { _id: e._id }, replacement: { ...e, archivedAt }, upsert: true } })),
  );
  const ids = past.map((e) => e._id);
  const copied = await archive.countDocuments({ _id: { $in: ids } });
  if (copied !== ids.length)
    throw new Error(`Only ${copied} of ${ids.length} events reached the archive; deleted nothing.`);
  const { deletedCount } = await events.deleteMany({ _id: { $in: ids } });

  console.log(JSON.stringify({ ...report, archived: copied, deletedFromEvents: deletedCount, wrote: true }, null, 2));
}

main()
  .catch((err) => {
    console.error("archive-events failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
