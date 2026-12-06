/**
 * One-run import: fills the Events page with the public events on YaleConnect.
 *
 *   npm run populate-events              # fetch YaleConnect and write to the DB in .env.dev
 *   npm run populate-events -- --dry-run # fetch and map only, print a sample, write nothing
 *   npm run populate-events -- --file feed.xml   # use a saved copy of the feed instead
 *
 * Only the existing Event fields are filled (name, description, clubs, start, location,
 * registrationLink, flyer, tags, createdBy), plus yaleConnectUrl, the event's YaleConnect page.
 * Re-running is safe: it replaces the events it imported last time (createdBy below) and
 * never touches events clubs posted themselves.
 */
import fs from "node:fs";
import mongoose from "mongoose";
import { parseStringPromise } from "xml2js";

const BASE = "https://yaleconnect.yale.edu";
const FEED_URL = `${BASE}/rss_events`;
const IMPORTER = "yaleconnect-import";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : undefined;

// ---------- small text helpers ----------

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  hellip: "…",
};

function decode(text = "") {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function htmlToText(html = "") {
  const text = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<\/\s*(p|div|h[1-6]|ul|ol|tr)\s*>/gi, "\n")
    .replace(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>/gi, "");
  return decode(text)
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function url(value) {
  const v = (value ?? "").trim();
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith("/")) return BASE + v;
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(v)) return `https://${v}`; // "tinyurl.com/abc"
  return undefined;
}

function date(value) {
  const d = value ? new Date(value) : undefined;
  return d && !isNaN(d.getTime()) ? d : undefined;
}

// ---------- field mapping ----------

const isPublic = (it) => it.privacyLevel === "0" && it.approvalStatus === "1" && it.eventDelete !== "1";

/** A cover we can show in <Image>: not a PDF flyer and not a YaleConnect site asset. */
function cover(it) {
  const candidates = [
    it.eventOriginalPhotoFullUrl,
    it.eventPhotoFullUrl,
    it.eventOriginalFlyerFullUrl,
    it.eventFlyerFullUrl,
  ]
    .map(url)
    .filter((u) => {
      if (!u) return false;
      try {
        const { hostname, pathname } = new URL(u);
        if (/\.(pdf|docx?|pptx?|xlsx?|txt|zip)$/i.test(pathname)) return false;
        if (/(^|\.)yaleconnect\.yale\.edu$/i.test(hostname) && !/^\/upload\//i.test(pathname)) return false;
        return !/(^|[/_-])(default|placeholder|no[-_]?image)([/_.-]|$)/i.test(pathname);
      } catch {
        return false;
      }
    });
  return candidates.find((u) => /\.(jpe?g|png|gif|webp|avif)$/i.test(new URL(u).pathname)) ?? candidates[0];
}

function topics(it) {
  const sep = it.eventTopicsSeparated;
  const raw =
    sep && typeof sep === "object" && sep.eventTopic ? [].concat(sep.eventTopic) : (it.eventTopics ?? "").split(",");
  return raw.map((t) => (typeof t === "string" ? decode(t).trim() : "")).filter(Boolean);
}

// YaleConnect event types / topics -> our existing Tag values (must match the Tag enum exactly).
const TAG_RULES = [
  [/community service|volunteer/i, "Community Service"],
  [/performance|concert|recital/i, "Performance"],
  [/^social$/i, "Social"],
  [/lecture|talk|panel|speaker/i, "Speaker"],
  [/sport|recreation|athletic/i, "Athletics"],
  [/exhibition|showcase/i, "Showcase"],
  [/free food/i, "Free Food"],
  [/career|professional development|networking/i, "Professional Development"],
];

function hostNames(it, clubByYcId) {
  const name = (id, fallback) => clubByYcId.get(Number(id)) ?? (decode(fallback ?? "").trim() || undefined);
  const ids = (it.cohostingGroupIds ?? "").split(",").map((s) => s.trim());
  const names = (it.cohostingGroupNames ?? "").split(",");
  const all = [name(it.groupId, it.group), ...ids.map((id, i) => (id ? name(id, names[i]) : undefined))];
  return [...new Set(all.filter(Boolean))];
}

function mapItem(it, clubByYcId, sharedImages) {
  const name = decode(it.title ?? "").trim();
  const start = date(it.eventStartDateTime);
  if (!it.eventId || !name || !start) return null;

  const end = date(it.eventEndDateTime) ?? start;
  if (end < new Date()) return null; // already over

  const location = (it.eventLocation ?? "").trim();
  const hidden = !location || /^private location\b/i.test(location);
  const signUp = url(it.eventExternalRegistrationLink);
  const pic = cover(it);
  const labels = [it.eventType ?? "", ...topics(it)];

  const tags = new Set(TAG_RULES.filter(([re]) => labels.some((l) => re.test(l))).map(([, t]) => t));
  if (it.foodProvided === "1") tags.add("Free Food");
  if (signUp) tags.add("Registration Required");

  const clubs = hostNames(it, clubByYcId);
  return {
    name,
    description: htmlToText(it.fullDescription || it.description) || "See YaleConnect for details.",
    clubs: clubs.length ? clubs : ["YaleConnect"],
    start,
    location: hidden ? "See YaleConnect for location" : location,
    // Only a real sign-up link: the Events page shows "Register for Event" whenever one is set.
    registrationLink: signUp,
    // The event's YaleConnect page: more details, and the location when YaleConnect hides it.
    yaleConnectUrl: url(it.eventLink),
    flyer: pic && !sharedImages.has(pic) ? pic : undefined,
    tags: [...tags],
    createdBy: IMPORTER,
  };
}

// ---------- run ----------

async function main() {
  const xml = fileArg
    ? fs.readFileSync(fileArg, "utf8")
    : await fetch(FEED_URL, { signal: AbortSignal.timeout(90_000) }).then((r) => {
        if (!r.ok) throw new Error(`YaleConnect feed: ${r.status} ${r.statusText}`);
        return r.text();
      });

  const parsed = await parseStringPromise(xml, { explicitArray: false, trim: true });
  const items = [].concat(parsed?.rss?.channel?.item ?? []).filter(isPublic);
  if (!items.length) throw new Error("No public events in the feed; nothing changed.");

  // A picture used by 3+ different groups is YaleConnect's generic stand-in banner.
  const groupsByImage = new Map();
  for (const it of items) {
    const pic = cover(it);
    if (pic && it.groupId) groupsByImage.set(pic, (groupsByImage.get(pic) ?? new Set()).add(it.groupId));
  }
  const sharedImages = new Set([...groupsByImage].filter(([, g]) => g.size >= 3).map(([u]) => u));

  if (!dryRun && !process.env.MONGODB_URI)
    throw new Error("MONGODB_URI is not set (run it with npm run populate-events).");
  if (!dryRun) await mongoose.connect(process.env.MONGODB_URI);
  const db = dryRun ? null : mongoose.connection.db;

  // Use our club names for groups that are linked to a YaleClubs club.
  const clubByYcId = new Map();
  if (db) {
    const linked = await db
      .collection("clubs")
      .find({ yaleConnectId: { $exists: true } }, { projection: { name: 1, yaleConnectId: 1 } })
      .toArray();
    for (const c of linked) clubByYcId.set(Number(c.yaleConnectId), c.name);
  }

  const events = items.map((it) => mapItem(it, clubByYcId, sharedImages)).filter(Boolean);
  const stats = {
    feedPublic: items.length,
    toImport: events.length,
    withPicture: events.filter((e) => e.flyer).length,
    withHiddenLocation: events.filter((e) => e.location === "See YaleConnect for location").length,
    linkedClubs: clubByYcId.size,
  };

  if (dryRun) {
    console.log(JSON.stringify({ ...stats, sample: events.slice(0, 3) }, null, 2));
    return;
  }

  const now = new Date();
  const col = db.collection("events");
  const { deletedCount } = await col.deleteMany({ createdBy: IMPORTER });
  // ignoreUndefined: leave out empty fields (no link, no picture) rather than storing null, like events posted on the site.
  const { insertedCount } = await col.insertMany(
    events.map((e) => ({ ...e, createdAt: now, updatedAt: now, __v: 0 })),
    { ignoreUndefined: true },
  );
  console.log(JSON.stringify({ ...stats, replacedPrevious: deletedCount, inserted: insertedCount }, null, 2));
}

main()
  .catch((err) => {
    console.error("populate-events failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
